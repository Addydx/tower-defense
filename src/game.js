import { createWorld, removeEntity, query, entityExists } from 'bitecs';
import { STARTING_LIVES, TOWER_TYPES, TOWER_TYPE_BY_ID, ENEMY_TYPES, ENEMY_TYPE_BY_ID } from './constants.js';
import { Enemy, Position, Tower } from './components.js';
import { createEnemy, createTower } from './entities.js';
import { buildLevel, parseWave, tileKey } from './levels.js';
import { updateMovement } from './systems/movementSystem.js';
import { updateTowers } from './systems/combatSystem.js';
import { updateProjectiles, updatePoison, updateRegen } from './systems/projectileSystem.js';
import { updateDeaths } from './systems/deathSystem.js';
import { computeTowerStats, getSellValue, getSpecialization, getUpgradeCost } from './towerStats.js';

const STEP = 1 / 60;

/** Reglas de una partida. No sabe nada del DOM ni del dibujo: avisa lo que pasa con `emit`. */
export class Game {
  constructor(level, { emit = () => {}, random = Math.random } = {}) {
    this.level = buildLevel(level);
    this.emit = emit;
    this.random = random;
    this.world = createWorld();
    this.towers = new Map();
    this.effects = new Map();
    this.gold = level.gold;
    this.lives = STARTING_LIVES;
    this.wave = 0;
    this.kills = 0;
    this.leaks = {};
    this.time = 0;
    this.carry = 0;
    this.waveActive = false;
    this.queue = [];
    this.endless = false;
    this.state = 'playing';
  }

  // ── Oleadas ──

  get totalWaves() {
    return this.level.waves.length;
  }

  /** Enemigos de la siguiente oleada. Se guarda para que el anuncio coincida con lo que sale. */
  nextWave() {
    if (this.upcoming?.wave !== this.wave) {
      const extra = this.wave - this.totalWaves;
      const entries = extra < 0 ? parseWave(this.level.waves[this.wave]) : this._endlessWave(extra + 1);
      this.upcoming = { wave: this.wave, entries };
    }
    return this.upcoming.entries;
  }

  _endlessWave(n) {
    const entries = Array.from({ length: 16 + n * 3 }, () => {
      const roll = this.random();
      const type = roll < 0.4 ? 'normal' : roll < 0.72 ? 'fast' : 'tank';
      return { type, delay: 0.5, regenHps: this.random() < 0.12 ? 8 : 0 };
    });
    for (let i = 0; i < Math.floor(n / 2); i++) entries.push({ type: 'boss', delay: 2 });
    return entries;
  }

  startWave() {
    if (this.waveActive || this.state !== 'playing') return false;
    this.queue = this.nextWave().map((entry, i) => ({ ...entry, delay: i ? entry.delay : 0.2, route: i % this.level.routes.length }));
    this.wave++;
    this.waveActive = true;
    this.emit('wave');
    return true;
  }

  // ── Torres ──

  towerAt(c, r) {
    return this.towers.get(tileKey(c, r));
  }

  canBuildAt(c, r) {
    return this.level.buildable(c, r) && !this.towers.has(tileKey(c, r));
  }

  build(c, r, type) {
    const { cost } = TOWER_TYPES[type];
    if (this.gold < cost || !this.canBuildAt(c, r)) return null;
    this.gold -= cost;
    const eid = createTower(this.world, c, r, type, { builtAt: this.time });
    this.towers.set(tileKey(c, r), eid);
    this.emit('build', { eid, c, r, type });
    return eid;
  }

  describe(eid) {
    const type = TOWER_TYPE_BY_ID[Tower.towerType[eid]];
    const level = Tower.level[eid];
    const spec = getSpecialization(type, Tower.specialization[eid]);
    return { type, level, spec, upgradeCost: getUpgradeCost(level + 1), sellValue: getSellValue(type, level, Tower.specialization[eid]) };
  }

  _improve(eid, cost, level, specialization) {
    if (cost === null || this.gold < cost) return false;
    this.gold -= cost;
    Tower.level[eid] = level;
    Tower.specialization[eid] = specialization;
    const stats = computeTowerStats(TOWER_TYPE_BY_ID[Tower.towerType[eid]], level, specialization);
    for (const key in stats) Tower[key][eid] = stats[key];
    this.emit('upgrade', { eid });
    return true;
  }

  upgrade(eid) {
    return this._improve(eid, getUpgradeCost(Tower.level[eid] + 1), Tower.level[eid] + 1, 0);
  }

  specialize(eid, id) {
    if (Tower.level[eid] < 3 || Tower.specialization[eid]) return false;
    const spec = getSpecialization(TOWER_TYPE_BY_ID[Tower.towerType[eid]], id);
    return spec ? this._improve(eid, spec.cost, 3, id) : false;
  }

  sell(eid) {
    this.gold += this.describe(eid).sellValue;
    this.towers.delete(tileKey(Tower.gridX[eid], Tower.gridY[eid]));
    removeEntity(this.world, eid);
    this.emit('sell');
  }

  // ── Tiempo ──

  update(dt) {
    this.carry += dt;
    while (this.carry >= STEP && this.state === 'playing') {
      this.carry -= STEP;
      this._step(STEP);
    }
  }

  _step(dt) {
    this.time += dt;
    if (!this.waveActive) return;

    if (this.queue.length) {
      this.queue[0].delay -= dt;
      if (this.queue[0].delay <= 0) {
        const { type, route, regenHps } = this.queue.shift();
        const extra = Math.max(0, this.wave - this.totalWaves);
        const hpMult = this.level.hp * (1 + (this.wave - 1) * 0.06) * 1.08 ** extra;
        createEnemy(this.world, type, this.level.routes[route].points[0], { hpMult, regenHps, route });
        this.emit('spawn', { type });
      }
    }

    for (const eid of updateMovement(this.world, this.level.routes, dt)) {
      const type = ENEMY_TYPE_BY_ID[Enemy.enemyType[eid]];
      const { leak } = ENEMY_TYPES[type];
      removeEntity(this.world, eid);
      this.lives = Math.max(0, this.lives - leak);
      this.leaks[type] = (this.leaks[type] ?? 0) + 1;
      this.emit('leak', { leak, type });
      if (this.lives === 0) return this._finish(false);
    }

    updateTowers(this.world, {
      dt,
      time: this.time,
      projectileEffects: this.effects,
      onShoot: (type) => this.emit('shoot', { type }),
      onFlame: (eid, angle) => this.emit('flame', { eid, angle }),
    });
    updateProjectiles(this.world, dt, {
      projectileEffects: this.effects,
      time: this.time,
      onImpact: (x, y, type, splash) => this.emit('impact', { x, y, type: TOWER_TYPE_BY_ID[type], splash }),
    });
    updatePoison(this.world, dt);
    updateRegen(this.world, dt);
    updateDeaths(this.world, ({ gold, x, y, type }) => {
      this.gold += gold;
      this.kills++;
      this.emit('kill', { gold, x, y, type: ENEMY_TYPE_BY_ID[type] });
    });

    if (this.queue.length || query(this.world, [Position, Enemy]).length) return;
    this.waveActive = false;
    const bonus = 30 + this.wave * 5;
    this.gold += bonus;
    if (this.wave >= this.totalWaves && !this.endless) this._finish(true);
    else this.emit('waveEnd', { bonus });
  }

  _finish(won) {
    this.state = won ? 'won' : 'lost';
    this.waveActive = false;
    this.emit('end', { won, stars: won ? this.stars : 0, score: this.score });
  }

  get stars() {
    return this.lives >= 18 ? 3 : this.lives >= 10 ? 2 : 1;
  }

  get score() {
    return this.kills * 10 + this.lives * 50 + this.gold * 2;
  }

  continueEndless() {
    this.endless = true;
    this.state = 'playing';
  }

  // ── Guardado (solo entre oleadas) ──

  save() {
    return {
      level: this.level.id, gold: this.gold, lives: this.lives, wave: this.wave, kills: this.kills, endless: this.endless,
      towers: [...this.towers.values()].filter((eid) => entityExists(this.world, eid)).map((eid) => [
        Tower.gridX[eid], Tower.gridY[eid], TOWER_TYPE_BY_ID[Tower.towerType[eid]], Tower.level[eid], Tower.specialization[eid],
      ]),
    };
  }

  load(saved) {
    for (const key of ['gold', 'lives', 'wave', 'kills', 'endless']) this[key] = saved[key];
    for (const [c, r, type, level, specialization] of saved.towers) {
      this.towers.set(tileKey(c, r), createTower(this.world, c, r, type, { level, specialization }));
    }
    return this;
  }
}


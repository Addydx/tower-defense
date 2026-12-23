import { query, hasComponent } from 'bitecs';
import { Enemy, Health, Poison, Position, Projectile, Slow, Tower } from '../components.js';
import { ENEMY_TYPE_BY_ID, GRID_SIZE, MAP_COLS as COLS, MAP_ROWS as ROWS, TOWER_TYPES, TOWER_TYPE_BY_ID } from '../constants.js';
import { tileKey } from '../levels.js';
import { clamp, createBrush, shade } from './iso.js';
import { castProp, drawCastle, drawEnemy, drawGate, drawProp, drawTower } from './models.js';

const toTile = (value) => value / GRID_SIZE - 0.5;
const LIQUID = { water: { dark: '#2f6f9f', light: '#bfe3f5', glow: null }, lava: { dark: '#e8502a', light: '#ffb08a', glow: '#ff6a2a' } };

/** Dibuja el suelo de un nivel. Lo usan la partida y las maquetas del menú. */
function drawGround(b, level, { age = 10, lamps = [], hover = null, time = 0 }) {
  const { dark, ctx } = b;
  const [a, z, road] = level.colors[dark ? 'dark' : 'light'];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      // El tablero se arma casilla por casilla, de izquierda a derecha.
      const t = clamp((age - (c * 0.05 + Math.abs(r - 4.5) * 0.03)) / 0.55);
      if (t === 0) continue;
      const settle = 1 - (1 - t) ** 3;
      const key = tileKey(c, r);
      const onPath = level.path.has(key);
      const liquid = LIQUID[level.blocks.get(key)];
      const lifted = hover && hover.c === c && hover.r === r;
      const wave = liquid ? Math.sin(time * 1.6 + c * 1.1 + r * 0.7) * 0.025 - 0.13 : 0;
      const top = (onPath ? -0.07 : 0) + wave + (lifted ? 0.1 : 0) - (1 - settle) * 0.9;
      const color = liquid ? liquid[dark ? 'dark' : 'light'] : onPath ? road : (c + r) % 2 ? a : z;
      let light = 1;
      if (dark) {
        light = liquid?.glow ? 1.05 + wave : 0.6;
        for (const lamp of lamps) {
          const d2 = (lamp.c - c) ** 2 + (lamp.r - r) ** 2;
          if (d2 < lamp.reach * 5) light += lamp.power * Math.exp(-d2 / lamp.reach);
        }
        light = Math.min(light, 1.35);
      }
      if (settle < 1) ctx.globalAlpha = settle;
      b.box(c, r, top - 0.3, 0.485, 0.3, color, light);
      ctx.globalAlpha = 1;
    }
  }
}

const liquidLamps = (level) =>
  [...level.blocks].filter(([, kind]) => LIQUID[kind]?.glow).map(([key]) => ({ c: key % COLS, r: Math.floor(key / COLS), power: 0.28, reach: 1.6 }));

/** Maqueta fija de un nivel, para el menú. */
export function drawDiorama(canvas, level, dark) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tw = Math.min(width / 13.4, height / 7.9);
  const b = createBrush(ctx, { tw, ox: width / 2 - 1.5 * tw, oy: (height - 6.5 * tw) / 2 + tw * 0.7 }, dark);
  const { castle } = level;
  const lamps = [...liquidLamps(level), { ...castle, power: 0.7, reach: 5 }, ...level.routes.map(({ corners: [[c, r]] }) => ({ c, r, power: 0.4, reach: 3 }))];
  if (!dark) boardShadow(b, 1);
  drawGround(b, level, { lamps });
  drawStanding(b, level, [], 1, 0, 0);
}

function boardShadow(b, alpha) {
  const { ctx, iso, view } = b;
  ctx.save();
  if ('filter' in ctx) ctx.filter = `blur(${view.tw * 0.22}px)`;
  ctx.globalAlpha = alpha * ('filter' in ctx ? 1 : 0.4);
  b.poly('rgb(24 28 48 / 20%)', iso(-0.4, -0.4, -0.6), iso(COLS - 0.4, -0.4, -0.6), iso(COLS - 0.4, ROWS - 0.4, -0.6), iso(-0.4, ROWS - 0.4, -0.6));
  ctx.restore();
}

/** Todo lo que se levanta del suelo, ordenado de atrás hacia adelante. */
function drawStanding(b, level, movers, stand, time, hit) {
  const things = [...movers];
  for (const [key, kind] of level.blocks) {
    const c = key % COLS;
    const r = Math.floor(key / COLS);
    castProp(b, kind, c, r, stand);
    things.push({ depth: c + r, paint: () => drawProp(b, kind, c, r, stand, time) });
  }
  const { castle } = level;
  b.cast(castle.c, castle.r, 0.34, 0.9 * stand);
  things.push({ depth: castle.c + castle.r, paint: () => drawCastle(b, castle.c, castle.r, { stand, hit, time }) });
  for (const { corners } of level.routes) things.push({ depth: corners[0][0] + corners[0][1] - 0.3, paint: () => drawGate(b, corners[0][0], corners[0][1], time) });
  things.sort((one, two) => one.depth - two.depth).forEach((thing) => thing.paint());
}

/** Tablero de la partida: cámara, dibujo y efectos. Solo lee el estado del juego. */
export class Board {
  constructor(canvas, minTile = 52) {
    this.canvas = canvas;
    this.minTile = minTile;
    this.ctx = canvas.getContext('2d');
    this.view = { ox: 0, oy: 0, tw: 60 };
    this.insets = { top: 70, bottom: 96 };
    this.cursor = null;
    this.preview = null; // { c, r, type } o { eid }: muestra el alcance
    this.hint = null; // casilla que señala el tutorial
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
  }

  open(game) {
    this.game = game;
    this.lava = liquidLamps(game.level);
    this.bursts = [];
    this.texts = [];
    this.flames = [];
    this.castleHit = 0;
    this.age = this.calm.matches ? 10 : 0;
    this.cursor = this.preview = this.hint = null;
    this.measure(true);
  }

  measure(reset = false) {
    const { canvas, insets } = this;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.width = canvas.clientWidth;
    this.height = canvas.clientHeight;
    canvas.width = this.width * this.dpr;
    canvas.height = this.height * this.dpr;
    const room = this.height - insets.top - insets.bottom;
    const fit = Math.min(this.width / 13.4, room / 7.9, 110);
    // En pantallas chicas las casillas conservan un tamaño que se pueda tocar y el tablero se arrastra.
    this.view.tw = Math.max(fit, this.minTile);
    this.pannable = fit < this.minTile;
    if (reset || !this.pannable) {
      const { tw } = this.view;
      this.view.ox = this.width / 2 - 1.5 * tw;
      this.view.oy = insets.top + tw * 1.2 + Math.max(0, (room - 7.9 * tw) / 2);
      if (this.pannable) this.lookAt(5, 5);
    }
    this.clampView();
  }

  lookAt(c, r) {
    const { tw } = this.view;
    this.view.ox = this.width / 2 - ((c - r) * tw) / 2;
    this.view.oy = this.insets.top + (this.height - this.insets.top - this.insets.bottom) / 2 - ((c + r) * tw) / 4;
    this.clampView();
  }

  pan(dx, dy) {
    if (!this.pannable) return;
    this.view.ox += dx;
    this.view.oy += dy;
    this.clampView();
  }

  clampView() {
    const { view, width, height, insets } = this;
    const { tw } = view;
    const limit = (value, low, high) => (low > high ? (low + high) / 2 : clamp(value, low, high));
    view.ox = limit(view.ox, width - 8.1 * tw, 5.1 * tw);
    view.oy = limit(view.oy, height - insets.bottom - 6.6 * tw, insets.top + 1.3 * tw);
  }

  toScreen(c, r, z = 0) {
    const { ox, oy, tw } = this.view;
    return [ox + ((c - r) * tw) / 2, oy + ((c + r) * tw) / 4 - z * tw];
  }

  /** Casilla bajo un punto. Las torres se levantan, así que tocarlas arriba también cuenta. */
  pick(x, y) {
    const { ox, oy, tw } = this.view;
    let best = null;
    for (const eid of this.game?.towers.values() ?? []) {
      const c = Tower.gridX[eid];
      const r = Tower.gridY[eid];
      const [tx, ty] = this.toScreen(c, r);
      if (Math.abs(x - tx) < tw * 0.22 && y < ty && y > ty - tw * 0.95 && (!best || c + r > best.c + best.r)) best = { c, r };
    }
    if (best) return best;
    const dx = (x - ox) / (tw / 2);
    const dy = (y - oy) / (tw / 4);
    return { c: Math.round((dx + dy) / 2), r: Math.round((dy - dx) / 2) };
  }

  // ── Efectos que avisa el juego ──

  onEvent(type, data) {
    if (type === 'impact') this.bursts.push({ c: toTile(data.x), r: toTile(data.y), color: TOWER_TYPES[data.type].color, age: 0, size: data.splash ? 1.3 : 0.55 });
    else if (type === 'kill') {
      const c = toTile(data.x);
      const r = toTile(data.y);
      this.bursts.push({ c, r, color: '#a8d870', age: 0, size: data.type.includes('boss') ? 2.2 : 0.9 });
      this.texts.push({ c, r, text: `+${data.gold}`, age: 0 });
    } else if (type === 'leak') this.castleHit = 1;
    else if (type === 'build' || type === 'upgrade') {
      const { eid } = data;
      this.bursts.push({ c: Tower.gridX[eid], r: Tower.gridY[eid], color: type === 'build' ? '#c49a6c' : '#f0c040', age: 0, size: 1.1 });
    } else if (type === 'flame' && Math.random() < 0.5) {
      const spread = data.angle + (Math.random() - 0.5) * 0.7;
      this.flames.push({ c: Tower.gridX[data.eid], r: Tower.gridY[data.eid], dc: Math.cos(spread), dr: Math.sin(spread), age: 0 });
    }
  }

  _advance(dt) {
    this.age += dt;
    this.castleHit = Math.max(0, this.castleHit - dt * 2);
    const fade = (list, rate) => {
      for (const item of list) item.age += dt * rate;
      return list.filter((item) => item.age < 1);
    };
    this.bursts = fade(this.bursts, 2.4);
    this.texts = fade(this.texts, 1.1);
    this.flames = fade(this.flames, 2.6);
  }

  draw(now, dt, dark) {
    const { ctx, game, dpr, width, height } = this;
    if (!game) return;
    this._advance(dt);
    const { level, world, time } = game;
    const calm = this.calm.matches;
    const beat = calm ? 0 : now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const b = createBrush(ctx, this.view, dark);
    const { iso } = b;

    const shots = query(world, [Position, Projectile]).map((eid) => {
      const c = toTile(Position.x[eid]);
      const r = toTile(Position.y[eid]);
      const left = Math.hypot(Projectile.targetX[eid] - Position.x[eid], Projectile.targetY[eid] - Position.y[eid]);
      const done = Math.hypot(Position.x[eid] - Projectile.fromX[eid], Position.y[eid] - Projectile.fromY[eid]);
      const t = done / (done + left || 1);
      const type = TOWER_TYPE_BY_ID[Projectile.fromTowerType[eid]];
      return { c, r, z: 0.95 - 0.72 * t + (type === 'CANNON' ? Math.sin(t * Math.PI) * 0.5 : 0), type };
    });

    if (!dark) boardShadow(b, clamp(this.age - 0.4));
    const target = this.cursor && game.canBuildAt(this.cursor.c, this.cursor.r) ? this.cursor : null;
    const lamps = dark
      ? [
          ...this.lava,
          ...[...game.towers.values()].map((eid) => ({ c: Tower.gridX[eid], r: Tower.gridY[eid], power: 0.5, reach: 3.5 })),
          ...shots.slice(0, 24).map(({ c, r }) => ({ c, r, power: 0.5, reach: 1.4 })),
          ...this.bursts.slice(-16).map((burst) => ({ c: burst.c, r: burst.r, power: 1.2 * (1 - burst.age), reach: 2 })),
          { ...level.castle, power: 0.7, reach: 5 },
        ]
      : [];
    drawGround(b, level, { age: this.age, lamps, hover: target, time: beat });

    const stand = clamp((this.age - 0.9) / 0.5);
    if (stand === 0) return;

    if (!game.waveActive && game.state === 'playing') this._drawRoute(b, now, calm);
    if (target) this._outline(b, target.c, target.r, 0.1, dark ? '#ffffff' : '#111111');
    if (this.preview) this._drawRange(b, this.preview, dark);

    const movers = [];
    // Con muchas torres cada una brilla menos, para que el tablero no se queme.
    const shine = Math.min(1, 9 / game.towers.size);
    for (const eid of game.towers.values()) {
      const c = Tower.gridX[eid];
      const r = Tower.gridY[eid];
      const grow = calm ? 1 : clamp((time - Tower.builtAt[eid]) / 0.35);
      const rise = stand * (1 + Math.sin(grow * Math.PI) * 0.25) * (0.3 + 0.7 * grow);
      const recoil = clamp(1 - (time - Tower.lastFireTime[eid]) / 0.22);
      b.cast(c, r, 0.24, (0.95 + Tower.level[eid] * 0.15) * rise);
      movers.push({
        depth: c + r,
        paint: () => drawTower(b, c, r, TOWER_TYPE_BY_ID[Tower.towerType[eid]], { level: Tower.level[eid], spec: Tower.specialization[eid], rise, recoil, aim: Tower.aim[eid], time: beat, shine }),
      });
    }
    const bars = [];
    for (const eid of query(world, [Position, Enemy])) {
      const c = toTile(Position.x[eid]);
      const r = toTile(Position.y[eid]);
      const type = ENEMY_TYPE_BY_ID[Enemy.enemyType[eid]];
      const { points } = level.routes[Enemy.route[eid]];
      const at = points[Enemy.pathIndex[eid]];
      const next = points[Enemy.pathIndex[eid] + 1] ?? at;
      const dir = [Math.sign(next.x - at.x), Math.sign(next.y - at.y)];
      const slow = hasComponent(world, eid, Slow);
      const tint = time - Health.hitAt[eid] < 0.07 ? '#ffffff' : slow ? '#6bc4e8' : hasComponent(world, eid, Poison) ? '#4f9a3a' : null;
      b.cast(c, r, 0.13, 0.4);
      movers.push({ depth: c + r, paint: () => drawEnemy(b, c, r, type, { walk: calm ? 0 : c + r + time * 0.6, tint, dir }) });
      if (Health.current[eid] < Health.max[eid]) bars.push({ c, r, type, left: clamp(Health.current[eid] / Health.max[eid]) });
    }
    drawStanding(b, level, movers, stand, beat, calm ? 0 : this.castleHit);

    const { tw } = this.view;
    for (const { c, r, type, left } of bars) {
      const boss = type.includes('boss');
      const w = tw * (boss ? 0.8 : 0.42);
      const [x, y] = iso(c, r, { normal: 0.55, fast: 0.5, tank: 0.68, boss: 0.95, megaboss: 1.2 }[type]);
      ctx.fillStyle = dark ? 'rgb(255 255 255 / 25%)' : 'rgb(0 0 0 / 16%)';
      ctx.fillRect(x - w / 2, y, w, boss ? 5 : 3);
      ctx.fillStyle = left > 0.5 ? '#5fae3a' : left > 0.25 ? '#e8a020' : '#d43f1e';
      ctx.fillRect(x - w / 2, y, w * left, boss ? 5 : 3);
    }
    for (const { c, r, z, type } of shots) {
      const { color } = TOWER_TYPES[type];
      const [x, y] = iso(c, r, z);
      b.glow(c, r, z, 0.45, color, 0.9);
      ctx.fillStyle = dark ? '#ffffff' : type === 'CANNON' ? '#4a4a55' : shade(color, 0.85);
      ctx.beginPath();
      ctx.arc(x, y, tw * (type === 'CANNON' ? 0.075 : 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const { c, r, dc, dr, age } of this.flames) {
      const [x, y] = iso(c + dc * (0.4 + age * 1.5), r + dr * (0.4 + age * 1.5), 0.55 - age * 0.3);
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = age < 0.35 ? '#ffd46a' : age < 0.7 ? '#f58a34' : '#c43a1a';
      ctx.beginPath();
      ctx.arc(x, y, tw * (0.05 + age * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const burst of this.bursts) this._drawBurst(b, burst, dark);
    ctx.font = `700 ${Math.round(clamp(tw * 0.22, 13, 20))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (const { c, r, text, age } of this.texts) {
      const [x, y] = iso(c, r, 0.6 + age * 0.5);
      ctx.globalAlpha = 1 - age ** 3;
      ctx.fillStyle = dark ? '#ffd968' : '#8a5a00';
      ctx.fillText(text, x, y);
    }
    ctx.globalAlpha = 1;
    if (this.hint) {
      const pulse = calm ? 0 : (now % 1.4) / 1.4;
      const { c, r } = this.hint;
      b.glow(c, r, 0.1, 1.1, '#f0c040', 0.6);
      this._outline(b, c, r, 0.02, dark ? '#ffd968' : '#c47a00', 3);
      ctx.globalAlpha = 1 - pulse;
      b.ring(c, r, 0.02, 0.6 + pulse * 0.7, dark ? '#ffd968' : '#c47a00', 3);
      ctx.globalAlpha = 1;
    }
  }

  _outline({ ctx, iso }, c, r, z, stroke, lineWidth = 2) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dc, dr], i) => {
      const [x, y] = iso(c + dc * 0.42, r + dr * 0.42, z);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }

  /** Flechas que recorren el camino entre oleadas: enseñan por dónde vienen. */
  _drawRoute(b, now, calm) {
    const { ctx, iso } = b;
    const flow = calm ? 0 : (now * 0.8) % 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, this.view.tw * 0.05);
    for (const { points, prefix, length } of this.game.level.routes) {
      const total = length / GRID_SIZE;
      let i = 0;
      for (let d = flow; d < total - 0.6; d += 1) {
        const walked = d * GRID_SIZE;
        while (prefix[i + 1] < walked) i++;
        const t = (walked - prefix[i]) / (prefix[i + 1] - prefix[i]);
        const dx = points[i + 1].x - points[i].x;
        const dy = points[i + 1].y - points[i].y;
        const c = toTile(points[i].x + dx * t);
        const r = toTile(points[i].y + dy * t);
        const [ux, uy] = [Math.sign(dx) * 0.13, Math.sign(dy) * 0.13];
        ctx.strokeStyle = b.dark ? '#ffe6b0' : '#8a6a3c';
        ctx.globalAlpha = 0.55 * clamp(d) * clamp(total - 0.6 - d);
        ctx.beginPath();
        ctx.moveTo(...iso(c - ux - uy, r - uy - ux, -0.06));
        ctx.lineTo(...iso(c + ux, r + uy, -0.06));
        ctx.lineTo(...iso(c - ux + uy, r - uy + ux, -0.06));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  _drawRange(b, { c, r, range, color }, dark) {
    const { ctx } = b;
    const radius = range / GRID_SIZE;
    const [x, y] = b.iso(c, r, 0.01);
    ctx.fillStyle = color;
    ctx.globalAlpha = dark ? 0.14 : 0.2;
    ctx.beginPath();
    ctx.ellipse(x, y, (radius * this.view.tw) / Math.SQRT2, (radius * this.view.tw) / Math.SQRT2 / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    b.ring(c, r, 0.01, radius, color);
    ctx.globalAlpha = 1;
    this._outline(b, c, r, 0.02, color, 3);
  }

  /** Trozos que salen volando: papel picado en claro, chispas en oscuro. */
  _drawBurst(b, { c, r, color, age, size }, dark) {
    b.glow(c, r, 0.2, size * (0.4 + age), color, 1 - age);
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + c;
      const reach = size * 0.6 * age;
      const [x, y] = b.iso(c + Math.cos(angle) * reach, r + Math.sin(angle) * reach, 0.2 + Math.sin(age * Math.PI) * 0.35);
      const side = this.view.tw * 0.07 * (1 - age);
      b.ctx.fillStyle = dark ? color : shade(color, 0.7 + (i % 3) * 0.2);
      b.ctx.fillRect(x - side / 2, y - side / 2, side, side);
    }
  }
}

/** Icono de torre o enemigo para botones y tarjetas. */
export function drawIcon(canvas, kind, type, dark, options) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const size = Number(canvas.dataset.size);
  canvas.width = canvas.height = size * dpr;
  canvas.style.width = canvas.style.height = `${size}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const big = type.includes('boss');
  const tw = size * (kind === 'tower' ? 0.72 : type === 'megaboss' ? 0.56 : big ? 0.72 : 1.25);
  const b = createBrush(ctx, { tw, ox: size / 2, oy: size * (kind === 'tower' ? 0.8 : 0.72) }, dark);
  if (kind === 'tower') drawTower(b, 0, 0, type, options);
  else drawEnemy(b, 0, 0, type, options);
}

import { addComponent, addEntity } from 'bitecs';
import { Position, Health, Enemy, Tower, Projectile, Regen } from './components.js';
import { ENEMY_TYPES, ENEMY_TYPE_IDS, TOWER_TYPE_IDS, GRID_SIZE, PROJECTILE_SPEED } from './constants.js';
import { computeTowerStats } from './towerStats.js';

function add(world, eid, component, values) {
  addComponent(world, eid, component);
  for (const key in values) component[key][eid] = values[key];
}

/** Crea un enemigo al inicio de su camino. */
export function createEnemy(world, type, start, { hpMult = 1, speedMult = 1, regenHps = 0, route = 0 } = {}) {
  const stats = ENEMY_TYPES[type];
  const hp = Math.round(stats.hp * hpMult);
  const eid = addEntity(world);
  add(world, eid, Position, { x: start.x, y: start.y });
  add(world, eid, Health, { current: hp, max: hp, hitAt: -10 });
  add(world, eid, Enemy, {
    speed: stats.speed * speedMult,
    goldReward: stats.gold,
    armor: stats.armor,
    pathProgress: 0,
    pathIndex: 0,
    route,
    enemyType: ENEMY_TYPE_IDS[type],
  });
  if (regenHps) add(world, eid, Regen, { hps: regenHps });
  return eid;
}

/** Crea una torre centrada en la casilla indicada. */
export function createTower(world, gridX, gridY, type, { level = 1, specialization = 0, builtAt = -10 } = {}) {
  const eid = addEntity(world);
  add(world, eid, Position, { x: (gridX + 0.5) * GRID_SIZE, y: (gridY + 0.5) * GRID_SIZE });
  add(world, eid, Tower, {
    ...computeTowerStats(type, level, specialization),
    lastFireTime: -10,
    level,
    specialization,
    towerType: TOWER_TYPE_IDS[type],
    gridX,
    gridY,
    aim: 0.8,
    builtAt,
  });
  return eid;
}

/** Crea un proyectil que persigue al enemigo objetivo. */
export function createProjectile(world, towerEid, targetEid, damage) {
  const eid = addEntity(world);
  const x = Position.x[towerEid];
  const y = Position.y[towerEid];
  add(world, eid, Position, { x, y });
  add(world, eid, Projectile, {
    speed: PROJECTILE_SPEED,
    damage,
    targetX: Position.x[targetEid],
    targetY: Position.y[targetEid],
    fromX: x,
    fromY: y,
    targetEid,
    fromTowerType: Tower.towerType[towerEid],
  });
  return eid;
}

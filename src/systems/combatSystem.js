import { query } from 'bitecs';
import { Position, Tower, Enemy, Health } from '../components.js';
import { TOWER_TYPE_BY_ID, TOWER_TYPES } from '../constants.js';
import { getSpecialization } from '../towerStats.js';
import { createProjectile } from '../entities.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Elige el enemigo dentro de rango con mayor pathProgress (el más
 * avanzado hacia la salida), que es el criterio estándar para no dejar
 * pasar fugas.
 */
export function acquireTarget(world, towerEid) {
  const enemies = query(world, [Position, Enemy, Health]);
  const tx = Position.x[towerEid];
  const ty = Position.y[towerEid];
  const range = Tower.range[towerEid];

  let best = -1;
  let bestProgress = -Infinity;
  for (const eid of enemies) {
    if (Health.current[eid] <= 0) continue;
    const d = distance(tx, ty, Position.x[eid], Position.y[eid]);
    if (d > range) continue;
    if (Enemy.pathProgress[eid] > bestProgress) {
      bestProgress = Enemy.pathProgress[eid];
      best = eid;
    }
  }
  return best === -1 ? null : best;
}

/**
 * Actualiza el targeting y disparo de todas las torres. La configuración extra
 * de cada proyectil (área, veneno, congelación...) queda en `projectileEffects`
 * para que projectileSystem la use al impactar.
 */
export function updateTowers(world, { dt, time, projectileEffects, onShoot, onFlame }) {
  for (const eid of query(world, [Position, Tower])) {
    const type = TOWER_TYPE_BY_ID[Tower.towerType[eid]];
    const base = TOWER_TYPES[type];
    const spec = getSpecialization(type, Tower.specialization[eid]);
    const target = acquireTarget(world, eid);
    if (target === null) continue;

    const angle = Math.atan2(Position.y[target] - Position.y[eid], Position.x[target] - Position.x[eid]);
    Tower.aim[eid] = angle;

    if (spec?.flamethrower) {
      applyConeDamage(world, eid, angle, spec, dt, time);
      onFlame?.(eid, angle);
      continue;
    }

    if (time - Tower.lastFireTime[eid] < 1 / Tower.fireRate[eid]) continue;
    Tower.lastFireTime[eid] = time;

    const effects = { splashRadius: spec?.splashRadius ?? base.splashRadius, poison: spec?.poison };
    if (spec?.freezeChance) {
      effects.freezeChance = spec.freezeChance;
      effects.freezeDuration = spec.freezeDuration;
    }
    if (base.slowFactor) effects.baseSlow = { factor: base.slowFactor, duration: base.slowDuration };
    if (spec?.aoeSlowRadius) effects.aoeSlowRadius = spec.aoeSlowRadius;

    for (let i = 0; i < (spec?.multishot ?? 1); i++) {
      const shot = createProjectile(world, eid, target, Tower.damage[eid] * (spec?.shotDamageMult ?? 1));
      projectileEffects.set(shot, effects);
    }
    onShoot?.(type, eid);
  }
}

function applyConeDamage(world, towerEid, angle, spec, dt, time) {
  const enemies = query(world, [Position, Enemy, Health]);
  const tx = Position.x[towerEid];
  const ty = Position.y[towerEid];
  const range = Tower.range[towerEid] * (spec.coneRangeMult ?? 0.75);
  const halfAngle = ((spec.coneAngleDeg ?? 50) * Math.PI) / 180 / 2;
  const dps = Tower.damage[towerEid];

  for (const eid of enemies) {
    if (Health.current[eid] <= 0) continue;
    const dx = Position.x[eid] - tx;
    const dy = Position.y[eid] - ty;
    const d = Math.hypot(dx, dy);
    if (d > range) continue;
    const angleTo = Math.atan2(dy, dx);
    let diff = Math.abs(angleTo - angle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff > halfAngle) continue;
    Health.current[eid] -= dps * dt;
    Health.hitAt[eid] = time;
  }
}

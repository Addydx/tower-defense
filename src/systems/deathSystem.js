import { query, removeEntity } from 'bitecs';
import { Health, Enemy, Position } from '../components.js';

/** Retira a los enemigos sin vida y avisa para dar la recompensa. */
export function updateDeaths(world, onDeath) {
  for (const eid of query(world, [Health, Enemy])) {
    if (Health.current[eid] > 0) continue;
    onDeath({ gold: Enemy.goldReward[eid], x: Position.x[eid], y: Position.y[eid], type: Enemy.enemyType[eid] });
    removeEntity(world, eid);
  }
}

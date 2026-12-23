import { query, hasComponent, removeComponent } from 'bitecs';
import { Position, Enemy, Slow } from '../components.js';

/**
 * Avanza a cada enemigo por su camino, sin depender de los cuadros por segundo.
 * @param {{points: {x:number,y:number}[], prefix: number[], length: number}[]} routes
 * @returns {number[]} enemigos que llegaron al castillo en este paso.
 */
export function updateMovement(world, routes, dt) {
  const escaped = [];
  for (const eid of query(world, [Position, Enemy])) {
    const { points, prefix, length } = routes[Enemy.route[eid]];
    let left = Enemy.speed[eid] * dt;
    if (hasComponent(world, eid, Slow)) {
      left *= Slow.factor[eid];
      Slow.remaining[eid] -= dt;
      if (Slow.remaining[eid] <= 0) removeComponent(world, eid, Slow);
    }

    let index = Enemy.pathIndex[eid];
    while (left > 0 && index < points.length - 1) {
      const dx = points[index + 1].x - Position.x[eid];
      const dy = points[index + 1].y - Position.y[eid];
      const distance = Math.hypot(dx, dy);
      const ratio = distance <= left ? 1 : left / distance;
      Position.x[eid] += dx * ratio;
      Position.y[eid] += dy * ratio;
      left -= distance;
      if (ratio === 1) index++;
    }
    Enemy.pathIndex[eid] = index;
    const walked = prefix[index] + Math.hypot(Position.x[eid] - points[index].x, Position.y[eid] - points[index].y);
    // Se mide lo que falta, no lo recorrido: así se comparan bien caminos de distinto largo.
    Enemy.pathProgress[eid] = walked - length;
    if (index >= points.length - 1) escaped.push(eid);
  }
  return escaped;
}

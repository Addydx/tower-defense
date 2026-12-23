import { Tower } from '../src/components.js';
import { GRID_SIZE, MAP_COLS, MAP_ROWS, TOWER_TYPES } from '../src/constants.js';
import { Game } from '../src/game.js';

/** Jugador automático sencillo: cubre el camino, alterna torres y luego mejora. */
export function play(level, { order = ['ARROW', 'ARROW', 'CANNON', 'ICE', 'CANNON', 'ARROW'], maxTowers = 12, build = true } = {}) {
  let seed = 7;
  const game = new Game(level, { random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
  const cover = (c, r, range) => {
    let near = 0;
    for (const key of game.level.path) {
      const d = Math.hypot((key % MAP_COLS) - c, Math.floor(key / MAP_COLS) - r) * GRID_SIZE;
      if (d <= range) near++;
    }
    return near;
  };
  const spend = () => {
    for (;;) {
      if (game.towers.size < maxTowers) {
        const type = order[game.towers.size % order.length];
        if (game.gold < TOWER_TYPES[type].cost) return;
        let best = null;
        for (let r = 0; r < MAP_ROWS; r++) for (let c = 0; c < MAP_COLS; c++) {
          if (!game.canBuildAt(c, r)) continue;
          const value = cover(c, r, TOWER_TYPES[type].range);
          if (!best || value > best.value) best = { c, r, value };
        }
        game.build(best.c, best.r, type);
      } else {
        const next = [...game.towers.values()].sort((a, b) => Tower.level[a] - Tower.level[b]);
        const ok = next.some((eid) => (Tower.level[eid] < 3 ? game.upgrade(eid) : game.specialize(eid, 1)));
        if (!ok) return;
      }
    }
  };
  for (let t = 0; t < 3000 && game.state === 'playing'; t += 0.5) {
    if (!game.waveActive) {
      if (build) spend();
      game.startWave();
    }
    game.update(0.5);
  }
  return game;
}

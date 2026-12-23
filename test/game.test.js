import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_COLS, MAP_ROWS } from '../src/constants.js';
import { Game } from '../src/game.js';
import { LEVELS, buildLevel, countWave, parseWave, tileKey } from '../src/levels.js';
import { damageAfterArmor } from '../src/systems/projectileSystem.js';
import { play } from './bot.js';

for (const level of LEVELS) {
  test(`${level.name}: el mapa está bien formado`, () => {
    const built = buildLevel(level);
    const castle = level.routes[0].at(-1);
    for (const route of level.routes) {
      assert.deepEqual(route.at(-1), castle, 'todos los caminos llegan al mismo castillo');
      for (let i = 1; i < route.length; i++) {
        const [a, b] = [route[i - 1], route[i]];
        assert.ok((a[0] === b[0]) !== (a[1] === b[1]), 'los tramos son rectos');
      }
    }
    for (const key of built.blocks.keys()) assert.ok(!built.path.has(key), 'ningún adorno tapa el camino');
    for (const [c, r] of Object.values(level.blocks).flat()) assert.ok(c >= 0 && c < MAP_COLS && r >= 0 && r < MAP_ROWS);
    for (const wave of level.waves) assert.ok(parseWave(wave).every(({ type, delay }) => type && delay > 0));
  });

  test(`${level.name}: se gana combinando torres`, () => {
    assert.equal(play(level).state, 'won');
  });

  test(`${level.name}: se pierde sin torres`, () => {
    assert.equal(play(level, { build: false }).state, 'lost');
  });
}

test('las oleadas se leen como están escritas', () => {
  assert.deepEqual(countWave(parseWave('n5 f3 b1')), { normal: 5, fast: 3, boss: 1 });
});

test('la armadura frena golpes chicos, pero nunca los anula', () => {
  assert.equal(damageAfterArmor(50, 8), 42);
  assert.equal(damageAfterArmor(5, 8), 1);
});

test('no se construye en el camino, sobre otra torre ni sin oro', () => {
  const game = new Game(LEVELS[0]);
  const [c, r] = [6, 7];
  assert.equal(game.build(0, 4, 'ARROW'), null);
  assert.notEqual(game.build(c, r, 'ARROW'), null);
  assert.equal(game.build(c, r, 'ARROW'), null);
  game.gold = 0;
  assert.equal(game.build(9, 7, 'CANNON'), null);
  assert.equal(game.towers.size, 1);
});

test('vender devuelve parte del oro y libera la casilla', () => {
  const game = new Game(LEVELS[0]);
  const eid = game.build(6, 7, 'ARROW');
  const before = game.gold;
  game.sell(eid);
  assert.ok(game.gold > before && game.gold < LEVELS[0].gold);
  assert.ok(game.canBuildAt(6, 7));
});

test('una partida guardada vuelve igual', () => {
  const game = new Game(LEVELS[0]);
  game.gold = 1000;
  game.upgrade(game.build(6, 7, 'ARROW'));
  game.build(9, 7, 'CANNON');
  const saved = JSON.parse(JSON.stringify(game.save()));
  const copy = new Game(LEVELS[0]).load(saved);
  assert.deepEqual(copy.save(), saved);
  assert.ok(copy.towers.has(tileKey(6, 7)));
});

test('la oleada anunciada es la que sale, también en el modo sin fin', () => {
  const game = new Game(LEVELS[0]);
  game.wave = game.totalWaves;
  game.continueEndless();
  const announced = countWave(game.nextWave());
  game.startWave();
  assert.deepEqual(countWave(game.queue), announced);
});

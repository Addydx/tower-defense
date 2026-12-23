import { GRID_SIZE, MAP_COLS, MAP_ROWS } from './constants.js';

/**
 * Cada nivel define sus caminos por esquinas [columna, fila]; el último punto es el castillo.
 * Oleadas: letra del enemigo + cantidad, en orden de salida. n goblin, f lobo, t gólem, b dragón, m rey dragón.
 * blocks: casillas con adorno o terreno donde no se construye.
 */
export const LEVELS = [
  {
    id: 'pradera',
    name: 'Pradera',
    lesson: 'Aprende lo básico',
    gold: 200,
    hp: 1.1,
    routes: [[[0, 4], [5, 4], [5, 8], [10, 8], [10, 1], [15, 1]]],
    waves: ['n5', 'n8', 'n6 f3', 'n8 f5', 'f6 t2 n6', 'n10 t2 b1'],
    blocks: { tree: [[1, 1], [2, 0], [3, 7], [1, 8], [7, 1], [8, 0], [13, 5], [14, 7], [12, 9], [0, 6], [6, 2], [13, 8], [2, 9], [15, 4]] },
    colors: { dark: ['#2f5136', '#2a4a34', '#7a5a38'], light: ['#ffffff', '#fafbfa', '#e9dcc6'] },
  },
  {
    id: 'canon',
    name: 'Cañón',
    lesson: 'Los gólems rebotan flechas',
    gold: 220,
    hp: 1.8,
    routes: [[[0, 1], [12, 1], [12, 5], [3, 5], [3, 8], [15, 8]]],
    waves: ['n8', 'n6 t2', 'f10', 't4 n8', 'n10 f8', 't6 f6', 'n10 t5 b1'],
    blocks: { cactus: [[1, 3], [7, 3], [14, 2], [1, 6], [9, 9], [14, 5], [5, 9], [10, 6]], rock: [[15, 0], [0, 9], [6, 7], [13, 9], [9, 0]] },
    colors: { dark: ['#6b4a2e', '#604229', '#a07a4c'], light: ['#fffaf2', '#fdf6ea', '#ecd2a8'] },
  },
  {
    id: 'nevada',
    name: 'Nevada',
    lesson: 'Llegan manadas de lobos',
    gold: 240,
    hp: 1.85,
    routes: [[[0, 8], [4, 8], [4, 2], [8, 2], [8, 7], [12, 7], [12, 3], [15, 3]]],
    waves: ['n10', 'f10', 'n8 t3', 'f18', 't5 n10', 'f14 t4', 'n12 f12 t4', 'f12 b2'],
    blocks: { pine: [[1, 1], [2, 4], [6, 5], [6, 9], [10, 1], [14, 1], [14, 6], [10, 9], [0, 3], [15, 8], [2, 0]], rock: [[6, 0], [13, 9], [0, 5]] },
    colors: { dark: ['#4a6078', '#43586f', '#7f8da0'], light: ['#ffffff', '#f7fafd', '#d5e0ec'] },
  },
  {
    id: 'costa',
    name: 'Costa',
    lesson: 'Poco espacio: elige bien dónde',
    gold: 260,
    hp: 1.9,
    routes: [[[0, 2], [6, 2], [6, 6], [2, 6], [2, 8], [13, 8], [13, 4], [10, 4], [10, 1], [15, 1]]],
    waves: ['n12', 'f12 n6', 't5 n8', 'n16 f8', 't8', 'f20 t3', 'n14 t6 b1', 'f16 t8', 'n12 t6 b2'],
    blocks: {
      water: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [15, 3], [15, 4], [15, 5], [15, 6], [15, 7], [15, 8], [15, 9], [14, 5], [14, 6], [14, 7], [14, 8], [14, 9], [13, 9], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [1, 9], [2, 9], [1, 7], [8, 4], [8, 5], [9, 5], [9, 6]],
      palm: [[4, 4], [12, 6], [8, 0], [1, 4], [12, 3]],
    },
    colors: { dark: ['#8a744a', '#7f6a43', '#b89a66'], light: ['#fffdf5', '#fdf9ec', '#efdcb2'] },
  },
  {
    id: 'volcan',
    name: 'Volcán',
    lesson: 'Dos entradas a la vez',
    gold: 320,
    hp: 1.45,
    routes: [
      [[0, 1], [5, 1], [5, 5], [11, 5], [11, 2], [15, 2]],
      [[0, 8], [5, 8], [5, 5], [11, 5], [11, 2], [15, 2]],
    ],
    waves: ['n14', 'f16', 'n10 t5', 'f14 n14', 't10', 'n14 b1', 'f24 t4', 't12 n10', 'f16 b2', 'n16 t10 b2'],
    blocks: { lava: [[1, 4], [2, 4], [2, 5], [1, 5], [8, 8], [9, 8], [9, 7], [13, 6], [14, 6], [14, 5], [8, 1], [8, 2]], rock: [[3, 3], [7, 9], [13, 8], [0, 3], [7, 0], [15, 9], [13, 0], [3, 6]] },
    colors: { dark: ['#453a40', '#3d3339', '#7d5a50'], light: ['#fbf8f8', '#f6f1f1', '#e2c4b8'] },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    lesson: 'La batalla final contra el rey dragón',
    gold: 360,
    hp: 1.3,
    routes: [
      [[0, 1], [7, 1], [7, 4], [15, 4]],
      [[0, 8], [10, 8], [10, 4], [15, 4]],
    ],
    waves: ['n16', 'f18', 't8 n8', 'n14 f14', 'b2 n8', 't12', 'f30', 'n16 t10', 'b3 f12', 't14 f16', 'n18 b3', 't10 b2 m1'],
    blocks: { crystal: [[2, 3], [4, 6], [9, 2], [13, 2], [13, 7], [6, 9], [1, 5], [12, 9], [14, 0]], pine: [[3, 0], [10, 0], [15, 7], [8, 6], [0, 6], [5, 3], [15, 1], [14, 9]] },
    colors: { dark: ['#2b3f5e', '#263854', '#5d6f96'], light: ['#fdfdff', '#f6f7fd', '#d3d9ef'] },
  },
];

const LETTERS = { n: 'normal', f: 'fast', t: 'tank', b: 'boss', m: 'megaboss' };
const GAPS = { normal: 0.75, fast: 0.5, tank: 1.3, boss: 3, megaboss: 3 };

/** 'n5 f3' → [{ type, delay }], con delay en segundos desde el enemigo anterior. */
export function parseWave(text) {
  return text.split(' ').flatMap((group) => {
    const type = LETTERS[group[0]];
    return Array.from({ length: Number(group.slice(1)) }, () => ({ type, delay: GAPS[type] }));
  });
}

/** Cuántos enemigos de cada tipo trae una oleada: { normal: 5, fast: 3 }. */
export function countWave(entries) {
  const counts = {};
  for (const { type } of entries) counts[type] = (counts[type] ?? 0) + 1;
  return counts;
}

export const tileKey = (c, r) => r * MAP_COLS + c;

/** Calcula caminos, casillas ocupadas y castillo de un nivel. */
export function buildLevel(level) {
  const path = new Set();
  const routes = level.routes.map((corners) => {
    for (let i = 1; i < corners.length; i++) {
      const [c0, r0] = corners[i - 1];
      const [c1, r1] = corners[i];
      const steps = Math.abs(c1 - c0) + Math.abs(r1 - r0);
      for (let s = 0; s <= steps; s++) path.add(tileKey(c0 + (Math.sign(c1 - c0) * s), r0 + Math.sign(r1 - r0) * s));
    }
    const points = corners.map(([c, r]) => ({ x: (c + 0.5) * GRID_SIZE, y: (r + 0.5) * GRID_SIZE }));
    points[0].x -= GRID_SIZE * 0.6;
    const prefix = [0];
    for (let i = 1; i < points.length; i++) prefix.push(prefix[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    return { corners, points, prefix, length: prefix.at(-1) };
  });
  const blocks = new Map();
  for (const kind in level.blocks) for (const [c, r] of level.blocks[kind]) blocks.set(tileKey(c, r), kind);
  const [c, r] = level.routes[0].at(-1);
  const buildable = (x, y) => x >= 0 && y >= 0 && x < MAP_COLS && y < MAP_ROWS && !path.has(tileKey(x, y)) && !blocks.has(tileKey(x, y));
  return { ...level, routes, path, blocks, castle: { c, r }, buildable };
}

export const GRID_SIZE = 64;
export const MAP_COLS = 16;
export const MAP_ROWS = 10;

// fireRate son disparos por segundo; damage y range, por impacto y en píxeles del mundo.
export const TOWER_TYPES = {
  ARROW: {
    name: 'Arquera',
    hint: 'Rápida y barata. Buena contra lobos y goblins.',
    cost: 50,
    range: 170,
    damage: 14,
    fireRate: 1.6,
    color: '#f0c040',
  },
  CANNON: {
    name: 'Cañón',
    hint: 'Lento, pero pega a varios y rompe armaduras.',
    cost: 100,
    range: 150,
    damage: 42,
    fireRate: 0.6,
    splashRadius: 60,
    color: '#e87830',
  },
  ICE: {
    name: 'Hielo',
    hint: 'Casi no daña. Frena a los que pasan.',
    cost: 75,
    range: 150,
    damage: 8,
    fireRate: 1,
    slowFactor: 0.5,
    slowDuration: 2,
    color: '#6bc4e8',
  },
};

// armor se resta a cada impacto; leak son las vidas que quita al llegar al castillo.
export const ENEMY_TYPES = {
  normal: { name: 'Goblin', hint: 'El de siempre. Cualquier torre lo detiene.', speed: 80, hp: 60, gold: 9, armor: 0, leak: 1, radius: 18 },
  fast: { name: 'Lobo', hint: 'Corre mucho y aguanta poco. Frénalo con hielo.', speed: 150, hp: 42, gold: 9, armor: 0, leak: 1, radius: 16 },
  tank: { name: 'Gólem', hint: 'Su armadura rebota flechas. Usa cañones.', speed: 50, hp: 210, gold: 20, armor: 8, leak: 2, radius: 24 },
  boss: { name: 'Dragón', hint: 'Mucha vida: junta varias torres en su camino.', speed: 46, hp: 900, gold: 80, armor: 3, leak: 5, radius: 30 },
  megaboss: { name: 'Rey dragón', hint: 'El último de todos. Mejora tus torres antes de que llegue.', speed: 40, hp: 2600, gold: 200, armor: 5, leak: 10, radius: 38 },
};

export const ENEMY_TYPE_BY_ID = ['normal', 'fast', 'tank', 'boss', 'megaboss'];
export const ENEMY_TYPE_IDS = Object.fromEntries(ENEMY_TYPE_BY_ID.map((type, id) => [type, id]));
export const TOWER_TYPE_BY_ID = ['ARROW', 'CANNON', 'ICE'];
export const TOWER_TYPE_IDS = Object.fromEntries(TOWER_TYPE_BY_ID.map((type, id) => [type, id]));

export const STARTING_LIVES = 20;
export const PROJECTILE_SPEED = 420;
export const PROJECTILE_HIT_DISTANCE = 10;
export const TOWER_UPGRADE_COST = { 2: 80, 3: 140 };
export const SPECIALIZATION_COST = 200;

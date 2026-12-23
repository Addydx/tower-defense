// Componentes bitECS 0.4: arrays indexados por id de entidad (Structure of Arrays).

export const Position = { x: [], y: [] };
export const Health = { current: [], max: [], hitAt: [] };

// route: índice del camino que sigue, para niveles con más de una entrada.
export const Enemy = { speed: [], goldReward: [], armor: [], pathProgress: [], pathIndex: [], route: [], enemyType: [] };

// specialization: 0 = ninguna, 1 = primera rama, 2 = segunda rama. aim: ángulo del último disparo.
export const Tower = {
  range: [], damage: [], fireRate: [], lastFireTime: [], level: [], towerType: [],
  specialization: [], gridX: [], gridY: [], aim: [], builtAt: [],
};

// targetEid: enemigo perseguido, para que el proyectil lo siga aunque se mueva.
export const Projectile = { speed: [], damage: [], targetX: [], targetY: [], fromX: [], fromY: [], targetEid: [], fromTowerType: [] };

export const Slow = { factor: [], remaining: [] };
export const Poison = { dps: [], remaining: [] };
export const Regen = { hps: [] };

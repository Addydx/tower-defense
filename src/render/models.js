import { TOWER_TYPES } from '../constants.js';
import { clamp } from './iso.js';


/** Torre. rise 0-1 la hace crecer al construir; recoil 0-1 es el retroceso del disparo. */
export function drawTower(b, c, r, type, { level = 1, spec = 0, rise = 1, recoil = 0, aim = 0.8, time = 0, shine = 1 } = {}) {
  const { dark } = b;
  const ambient = dark ? 0.62 : 1;
  const { color } = TOWER_TYPES[type];
  const tall = (0.38 + level * 0.12) * rise;
  const wood = dark ? '#8b5a2b' : '#c49a6c';
  const stone = dark ? '#8a8a94' : '#d5d5db';
  const trim = level > 1 ? '#e9c767' : '#6b3a1f';
  b.box(c, r, 0, 0.32, 0.12 * rise, stone, ambient);

  if (type === 'ARROW') {
    b.box(c, r, 0.12 * rise, 0.2, tall, wood, ambient);
    if (level === 3) b.box(c, r, 0.12 * rise + tall * 0.45, 0.22, 0.06, trim, dark ? 0.9 : 1.05);
    b.box(c, r, 0.12 * rise + tall, 0.27, 0.12 * rise, trim, dark ? 0.9 : 1.1);
    const top = 0.24 * rise + tall - recoil * 0.05;
    if (spec === 1) b.box(c, r, top, 0.13, 0.26, wood, ambient);
    b.roof(c, r, top + (spec === 1 ? 0.26 : 0), spec === 1 ? 0.2 : 0.27, (0.36 + level * 0.05) * rise, spec === 2 ? '#7bc44a' : color, dark ? 1.15 : 1);
  } else if (type === 'CANNON') {
    b.box(c, r, 0.12 * rise, 0.27, tall * 0.62, stone, ambient);
    b.box(c, r, 0.12 * rise + tall * 0.62, 0.31, 0.09 * rise, trim, dark ? 0.9 : 1.1);
    const top = 0.21 * rise + tall * 0.62;
    b.box(c, r, top, 0.17, 0.14 * rise, color, dark ? 1.1 : 1);
    const reach = (0.42 + level * 0.04 + (spec === 1 ? 0.1 : 0) - recoil * 0.16) * rise;
    const from = b.iso(c, r, top + 0.13);
    const to = b.iso(c + Math.cos(aim) * reach, r + Math.sin(aim) * reach, top + 0.2);
    b.ctx.lineCap = 'round';
    b.ctx.lineWidth = b.view.tw * (spec === 1 ? 0.18 : 0.13);
    b.ctx.strokeStyle = spec === 2 ? '#a83a1c' : dark ? '#3a3a44' : '#5c5c68';
    b.ctx.beginPath();
    b.ctx.moveTo(...from);
    b.ctx.lineTo(...to);
    b.ctx.stroke();
    if (recoil > 0.5) b.glow(c + Math.cos(aim) * reach, r + Math.sin(aim) * reach, top + 0.2, 0.7, '#ffb066', recoil);
  } else {
    b.box(c, r, 0.12 * rise, 0.22, tall * 0.4, stone, ambient);
    b.box(c, r, 0.12 * rise + tall * 0.4, 0.26, 0.06 * rise, trim, dark ? 0.9 : 1.1);
    const size = (0.13 + level * 0.025) * rise;
    const z = 0.42 + tall * 0.45 + Math.sin(time * 2 + c) * 0.03 + recoil * 0.05;
    const light = dark ? 1.15 : 1;
    b.point(c, r, z, size, 0.2 * rise, color, light);
    b.roof(c, r, z, size, 0.36 * rise, color, light);
    if (spec) for (let i = 0; i < 3; i++) {
      const angle = time * 1.4 + (i * Math.PI * 2) / 3;
      const x = c + Math.cos(angle) * 0.3;
      const y = r + Math.sin(angle) * 0.3;
      b.point(x, y, z + 0.05, 0.05, 0.08, spec === 1 ? '#ffffff' : '#bfe6fa', light);
      b.roof(x, y, z + 0.05, 0.05, 0.12, spec === 1 ? '#ffffff' : '#bfe6fa', light);
    }
  }
  b.glow(c, r, 0.45 + tall * 0.6, 0.75 + level * 0.12, color, (0.28 + level * 0.06 + recoil * 0.5) * rise * shine);
}

const eye = (b, c, r, z, size = 1) => {
  const [x, y] = b.iso(c, r, z);
  const u = b.view.tw;
  b.ctx.fillStyle = b.dark ? '#fff3b0' : '#1a1208';
  b.ctx.fillRect(x - u * 0.018 * size, y - u * 0.03 * size, u * 0.036 * size, u * 0.06 * size);
};

/** Enemigo. `walk` es lo recorrido, para el brinco; dir es [dc, dr] de su marcha. */
export function drawEnemy(b, c, r, type, { walk = 0, tint = null, dir = [1, 0] } = {}) {
  const light = b.dark ? 0.95 : 1;
  const along = Math.abs(dir[0]) >= Math.abs(dir[1]);
  const [dc, dr] = dir;
  const swing = Math.abs(Math.sin(walk * 5));
  if (type === 'normal') {
    const z = swing * 0.12 - 0.05;
    const body = tint ?? '#7bc44a';
    b.box(c, r, z, 0.15, 0.27, body, light);
    b.roof(c - 0.1, r - 0.1, z + 0.27, 0.05, 0.1, body, light);
    b.roof(c + 0.1, r + 0.1, z + 0.27, 0.05, 0.1, body, light);
    eye(b, c + 0.15, r - 0.07, z + 0.18);
    eye(b, c + 0.15, r + 0.07, z + 0.18);
  } else if (type === 'fast') {
    const z = swing * 0.09;
    const body = tint ?? (b.dark ? '#a78bda' : '#8f7ae5');
    const head = tint ?? (b.dark ? '#bba4e8' : '#a594ec');
    const paint = [
      () => b.slab(c - dc * 0.05, r - dr * 0.05, z, along ? 0.2 : 0.08, along ? 0.08 : 0.2, 0.15, body, light),
      () => {
        b.box(c + dc * 0.2, r + dr * 0.2, z + 0.08, 0.085, 0.15, head, light);
        b.roof(c + dc * 0.2, r + dr * 0.2, z + 0.23, 0.05, 0.1, head, light);
        eye(b, c + dc * 0.2 + 0.085, r + dr * 0.2, z + 0.17);
      },
    ];
    (dc + dr < 0 ? paint.reverse() : paint).forEach((step) => step());
  } else if (type === 'tank') {
    const body = tint ?? (b.dark ? '#9a9aa8' : '#b4b4c0');
    const sway = Math.sin(walk * 5) * 0.03;
    b.box(c - 0.02, r - 0.26, 0.04 + sway, 0.08, 0.26, body, light * 0.85);
    b.box(c, r, -0.05, 0.21, 0.38, body, light);
    b.box(c, r, 0.33, 0.13, 0.15, body, light * 1.05);
    b.box(c + 0.02, r + 0.26, 0.04 - sway, 0.08, 0.26, body, light * 0.95);
    eye(b, c + 0.13, r, 0.42, 1.6);
  } else {
    const king = type === 'megaboss';
    const k = king ? 1.3 : 1;
    const body = tint ?? (king ? '#c43a1a' : '#8a5ac4');
    const wing = tint ?? (king ? '#f0963c' : '#b592e6');
    const z = 0.2 + Math.sin(walk * 3) * 0.05;
    const flap = 0.12 + Math.sin(walk * 6) * 0.2;
    // f: hacia adelante; s: hacia un lado, según la marcha.
    const at = (f, s, h) => b.iso(c + (dc * f - dr * s) * k, r + (dr * f + dc * s) * k, z + h * k);
    const wingAt = (side) => {
      b.poly(wing, at(0.16, side * 0.08, 0.24), at(0.1, side * 0.5, 0.3 + flap), at(-0.16, side * 0.78, 0.2 + flap * 1.5), at(-0.12, side * 0.42, 0.2 + flap * 0.6), at(-0.24, side * 0.08, 0.22));
    };
    const part = (f, w, d, low, h, color, light2) => b.slab(c + dc * f * k, r + dr * f * k, z + low * k, (along ? w : d) * k, (along ? d : w) * k, h * k, color, light2);
    const parts = [
      () => part(-0.42, 0.16, 0.04, 0.06, 0.07, body, light),
      () => part(0, 0.25, 0.12, 0, 0.24, body, light),
      () => part(0.28, 0.07, 0.07, 0.12, 0.26, body, light * 1.03),
      () => {
        part(0.38, 0.13, 0.09, 0.32, 0.15, body, light * 1.08);
        if (king) for (const s of [-0.05, 0.05]) b.roof(c + (dc * 0.3 - dr * s) * k, r + (dr * 0.3 + dc * s) * k, z + 0.47 * k, 0.045, 0.16, '#f0c040', 1.1);
        eye(b, c + dc * 0.38 * k + (along ? 0.05 : 0.09) * k, r + dr * 0.38 * k + (along ? 0.09 : 0.05) * k, z + 0.42 * k, 1.3 * k);
      },
    ];
    const near = along ? dc : -dr;
    wingAt(-near);
    (dc + dr < 0 ? parts.reverse() : parts).forEach((step) => step());
    wingAt(near);
    b.glow(c, r, 0.3, k, king ? '#ff7a30' : '#a97fdb', 0.45);
  }
}

export function drawCastle(b, c, r, { stand = 1, hit = 0, time = 0 } = {}) {
  const x = c + Math.sin(time * 50) * hit * 0.05;
  const stone = hit > 0.4 ? '#e8a090' : b.dark ? '#b8b8c4' : '#dcdce2';
  const light = b.dark ? 0.9 : 1;
  b.box(x, r, -0.05, 0.38, 0.62 * stand, stone, light);
  for (const [dc, dr] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) b.box(x + dc, r + dr, 0.57 * stand, 0.1, 0.16 * stand, stone, light);
  b.box(x, r, 0.57 * stand, 0.16, 0.3 * stand, stone, light);
  b.roof(x, r, 0.86 * stand, 0.22, 0.34 * stand, '#c43a1a', b.dark ? 1.1 : 1);
}

/** Cueva por donde salen los enemigos. */
export function drawGate(b, c, r, time = 0) {
  const stone = b.dark ? '#6a5a80' : '#cfc8dd';
  const light = b.dark ? 0.8 : 1;
  b.box(c - 0.3, r - 0.38, -0.05, 0.1, 0.72, stone, light);
  b.box(c - 0.3, r + 0.38, -0.05, 0.1, 0.72, stone, light);
  b.slab(c - 0.3, r, 0.6, 0.12, 0.5, 0.14, stone, light * 1.05);
  b.glow(c - 0.2, r, 0.3, 0.7, '#a97fdb', 0.5 + Math.sin(time * 2) * 0.12);
}

const LIFT = { rock: 0.5, crystal: 0.6, cactus: 0.45, palm: 0.7 };

export function castProp(b, kind, c, r, stand) {
  if (kind !== 'water' && kind !== 'lava') b.cast(c, r, 0.13, (LIFT[kind] ?? 0.75) * stand);
}

/** Adornos de cada mapa: marcan las casillas donde no se construye. */
export function drawProp(b, kind, c, r, stand = 1, time = 0) {
  const { dark } = b;
  const ambient = dark ? 0.62 : 1;
  if (kind === 'tree' || kind === 'pine') {
    const [low, high] = kind === 'pine' ? (dark ? ['#4f7a86', '#c9dbe8'] : ['#b9d8dc', '#eef5fa']) : dark ? ['#3f7a34', '#4a8c2a'] : ['#a8d870', '#b9e285'];
    const light = kind === 'pine' && dark ? 0.95 : ambient;
    b.box(c, r, 0, 0.07, 0.16 * stand, '#8b5a2b', ambient);
    b.roof(c, r, 0.14 * stand, 0.3, 0.42 * stand, low, light);
    b.roof(c, r, 0.34 * stand, 0.22, 0.38 * stand, high, light);
  } else if (kind === 'cactus') {
    const green = dark ? '#5a8c3a' : '#9ccf74';
    b.box(c, r - 0.2, 0.2 * stand, 0.05, 0.22 * stand, green, ambient);
    b.box(c, r, 0, 0.09, 0.62 * stand, green, ambient);
    b.slab(c, r + 0.14, 0.14 * stand, 0.05, 0.09, 0.08 * stand, green, ambient);
    b.box(c, r + 0.2, 0.14 * stand, 0.05, 0.28 * stand, green, ambient);
  } else if (kind === 'rock') {
    const stone = dark ? '#8a8a94' : '#d8d8de';
    b.box(c - 0.08, r - 0.05, 0, 0.22, 0.24 * stand, stone, ambient);
    b.box(c + 0.27, r - 0.02, 0, 0.12, 0.14 * stand, stone, ambient * 0.95);
  } else if (kind === 'palm') {
    const green = dark ? '#4a8c2a' : '#a8d870';
    for (let i = 0; i < 4; i++) b.box(c + i * 0.02, r, i * 0.15 * stand, 0.06 - i * 0.005, 0.15 * stand, '#a9753f', ambient);
    for (const [dc, dr] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      const z = 0.62 * stand;
      b.poly(dc + dr > 0 ? green : dark ? '#376b20' : '#8fc258', b.iso(c + 0.06, r, z), b.iso(c + 0.06 + dc * 0.24 + dr * 0.12, r + dr * 0.24 - dc * 0.12, z + 0.08), b.iso(c + 0.06 + dc * 0.44, r + dr * 0.44, z - 0.12), b.iso(c + 0.06 + dc * 0.24 - dr * 0.12, r + dr * 0.24 + dc * 0.12, z + 0.04));
    }
  } else if (kind === 'crystal') {
    const colors = ['#4fd8a4', '#a97fdb', '#6bc4e8'];
    const color = colors[(c + r) % 3];
    const light = dark ? 1 : 1.12;
    b.roof(c - 0.1, r - 0.1, 0, 0.13, 0.66 * stand, color, light);
    b.roof(c + 0.14, r + 0.1, 0, 0.1, 0.4 * stand, color, light);
    b.glow(c, r, 0.25, 0.9, color, 0.4 + Math.sin(time * 1.3 + c) * 0.12);
  }
}


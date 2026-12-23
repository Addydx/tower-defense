const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function shade(hex, factor) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift) => Math.round(clamp(((value >> shift) & 255) * factor, 0, 255));
  return `rgb(${channel(16)} ${channel(8)} ${channel(0)})`;
}

/**
 * Pincel isométrico. `view` es { ox, oy, tw }: origen y ancho de una casilla en píxeles.
 * Las posiciones van en casillas (columna, fila, altura).
 */
export function createBrush(ctx, view, dark) {
  // Brillo de las caras izquierda y derecha: el papel blanco casi no se oscurece.
  const faces = dark ? [0.72, 0.52] : [0.9, 0.79];
  const slopes = dark ? [0.85, 0.6] : [1, 0.78];
  const iso = (c, r, z = 0) => [view.ox + ((c - r) * view.tw) / 2, view.oy + ((c + r) * view.tw) / 4 - z * view.tw];
  const poly = (fill, ...points) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  /** Prisma de semiancho w (columnas) por d (filas). */
  const slab = (c, r, z, w, d, h, color, light = 1) => {
    poly(shade(color, faces[0] * light), iso(c - w, r + d, z), iso(c + w, r + d, z), iso(c + w, r + d, z + h), iso(c - w, r + d, z + h));
    poly(shade(color, faces[1] * light), iso(c + w, r + d, z), iso(c + w, r - d, z), iso(c + w, r - d, z + h), iso(c + w, r + d, z + h));
    poly(shade(color, light), iso(c - w, r - d, z + h), iso(c + w, r - d, z + h), iso(c + w, r + d, z + h), iso(c - w, r + d, z + h));
  };
  const box = (c, r, z, w, h, color, light) => slab(c, r, z, w, w, h, color, light);
  const roof = (c, r, z, w, h, color, light = 1) => {
    const tip = iso(c, r, z + h);
    poly(shade(color, slopes[0] * light), iso(c - w, r + w, z), iso(c + w, r + w, z), tip);
    poly(shade(color, slopes[1] * light), iso(c + w, r + w, z), iso(c + w, r - w, z), tip);
  };
  /** Pirámide invertida: la mitad de abajo de un cristal. */
  const point = (c, r, z, w, h, color, light = 1) => {
    const tip = iso(c, r, z - h);
    poly(shade(color, slopes[0] * 0.85 * light), iso(c - w, r + w, z), iso(c + w, r + w, z), tip);
    poly(shade(color, slopes[1] * 0.85 * light), iso(c + w, r + w, z), iso(c + w, r - w, z), tip);
  };
  const glow = (c, r, z, radius, color, alpha) => {
    if (!dark || alpha <= 0) return;
    const [x, y] = iso(c, r, z);
    const size = radius * view.tw;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color}00`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
  /** Sombra larga del modo claro. */
  const cast = (c, r, w, length) => {
    if (dark) return;
    poly('rgb(24 28 48 / 11%)', iso(c - w, r + w), iso(c - w, r - w), iso(c + length, r - w + length * 0.35), iso(c + length, r + w + length * 0.35));
  };
  const ring = (c, r, z, radius, stroke, lineWidth = 2) => {
    const [x, y] = iso(c, r, z);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.ellipse(x, y, (radius * view.tw) / Math.SQRT2, (radius * view.tw) / Math.SQRT2 / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  return { ctx, view, dark, iso, poly, slab, box, roof, point, glow, cast, ring };
}

export { clamp };

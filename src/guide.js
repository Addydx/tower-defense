/** Guía de la primera partida. Cada paso avanza cuando el jugador hace lo que pide. */
export const GUIDE = [
  { text: 'Los goblins salen de la cueva y siguen las flechas hasta tu castillo. No los dejes llegar.', button: 'Siguiente', look: [5, 6] },
  { text: 'Toca la casilla que brilla para poner tu primera torre.', until: 'select', hint: { c: 6, r: 7 } },
  { text: 'Elige la Arquera. El círculo muestra hasta dónde alcanza.', until: 'build', target: '[data-build="ARROW"]' },
  { text: 'Una sola no basta. Pon un Cañón en la otra curva: pega a varios a la vez.', until: 'build', hint: { c: 9, r: 7 } },
  { text: 'Listo. Empieza la oleada cuando quieras.', until: 'wave', target: '#start' },
  { text: 'Tus torres disparan solas. Cada goblin que cae te da oro.', until: 'waveEnd' },
  { text: 'Con ese oro puedes mejorar. Toca una de tus torres.', until: 'tower', hintTower: true },
  { text: 'Mejorarla sube su daño y su alcance. Tú decides: mejorar una o poner otra.', until: 'wave', button: 'Entendido' },
];

/** Consejo tras perder, según quién se coló más. */
export function adviceFor(leaks) {
  const worst = Object.entries(leaks).sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    normal: 'Se te colaron muchos goblins. Pon más torres en las curvas: ahí disparan más tiempo.',
    fast: 'Se te colaron los lobos. Una torre de Hielo al inicio los frena para que las Arqueras los alcancen.',
    tank: 'Los gólems resistieron. Las flechas casi no les hacen nada: prueba con más Cañones.',
    boss: 'El dragón pasó. Mejora tus torres antes de su oleada y frénalo con Hielo.',
    megaboss: 'El rey dragón pasó. Lleva varias torres al nivel 3 y frénalo con Hielo.',
  }[worst];
}

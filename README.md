# Tower Defense

Juego de defensa de torres para el navegador. Coloca torres junto al camino y no dejes que lleguen al castillo.

**[Jugar en línea](https://addydx.github.io/tower-defense/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/juego-oscuro.png">
  <img src="docs/juego-claro.png" alt="Partida en Pradera: torres a la orilla del camino, goblins avanzando y el castillo al final">
</picture>

## Mapas

Seis mapas, cada uno con algo nuevo que aprender. Al ganar uno se abre el siguiente, y después puedes seguir sin fin.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/mapas-oscuro.png">
  <img src="docs/mapas-claro.png" alt="Los seis mapas: Pradera, Cañón, Nevada, Costa, Volcán y Aurora">
</picture>

## Cómo se juega

1. Toca una casilla junto al camino y elige una torre.
2. Empieza la oleada. Las torres disparan solas y cada enemigo que cae da oro.
3. Con ese oro, pon más torres o toca una para mejorarla. En el nivel 3 eliges su especialidad.

La primera partida trae una guía paso a paso.

| Torre | Para qué sirve | Especialidades |
|---|---|---|
| Arquera | Rápida y barata, contra goblins y lobos | Francotirador, Guardabosques |
| Cañón | Pega a varios y rompe la armadura de los gólems | Artillería, Lanzallamas |
| Hielo | Frena a los que pasan | Congelación, Ventisca |

Con teclado: `1` `2` `3` eligen torre, `Espacio` empieza la oleada, `P` pausa y `Esc` cierra.

## Desarrollo

Necesitas Node.js 22.

```bash
npm ci
npm run dev
npm test
npm run build
```

`npm test` juega cada mapa completo con un jugador automático: comprueba que se gana combinando torres y que se pierde sin ellas.

## Cómo está hecho

- **Reglas** en `src/game.js`, `src/levels.js` y `src/systems/`, con [bitECS](https://github.com/NateTheGreatt/bitECS). No dependen de la pantalla, por eso se pueden probar solas.
- **Dibujo** en `src/render/`: vista isométrica en Canvas 2D, sin imágenes. En oscuro, las torres iluminan el tablero; en claro, es una maqueta de papel con sombras.
- **Interfaz** en `src/main.js`, con HTML y CSS.
- **Partidas** guardadas en tu navegador. No hay servidor ni cuentas.

Para agregar un mapa basta con describir su camino, sus oleadas y sus colores en `src/levels.js`.

## Licencia

[ISC](LICENSE)

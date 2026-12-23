import { Tower } from './components.js';
import { ENEMY_TYPES, TOWER_TYPES, TOWER_TYPE_BY_ID } from './constants.js';
import { Game } from './game.js';
import { GUIDE, adviceFor } from './guide.js';
import { LEVELS, buildLevel, countWave } from './levels.js';
import { Board, drawDiorama, drawIcon } from './render/board.js';
import { SoundManager } from './sound.js';
import { clearSave, progress, readSave, storeProgress, storeSave } from './storage.js';
import { SPECIALIZATIONS, computeTowerStats } from './towerStats.js';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const isDark = () => root.dataset.theme === 'dark';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sound = new SoundManager();
const board = new Board($('#board'));
const demo = new Board($('#demo'), 0);
demo.insets = { top: 0, bottom: 0 };

let game = null;
let demoGame = null;
let paused = false;
let fast = false;
let selected = null; // { c, r } de la casilla con el panel abierto
let step = -1; // paso de la guía; -1 es sin guía
let pending = null; // casilla construible elegida, para las teclas 1-3

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const icon = (kind, type, size, options = {}) => {
  const canvas = el('canvas', { ariaHidden: 'true' });
  Object.assign(canvas.dataset, { size, kind, type, options: JSON.stringify(options) });
  drawIcon(canvas, kind, type, isDark(), options);
  return canvas;
};
const button = (label, onclick, className = '') => el('button', { type: 'button', className, onclick }, label);
const starsText = (n) => `${n} de 3 estrellas`;
const stars = (n) => {
  const row = el('span', { className: 'stars', role: 'img', ariaLabel: starsText(n) });
  row.innerHTML = [1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z"/></svg>`).join('');
  return row;
};

// ── Inicio y mapas ──

const isOpen = (i) => i === 0 || progress.stars[LEVELS[i - 1].id] > 0 || progress.stars[LEVELS[i].id] > 0;

function showHome() {
  game = null;
  sound.stopMusic();
  closePanel();
  endGuide();
  $('#play').hidden = true;
  $('#home').hidden = false;
  document.body.classList.remove('playing');
  const save = readSave();
  const saved = save && LEVELS.find((level) => level.id === save.level);
  const nextIndex = LEVELS.findIndex((level, i) => isOpen(i) && !progress.stars[level.id]);
  const next = LEVELS[nextIndex < 0 ? 0 : nextIndex];
  const main = $('#play-next');
  main.textContent = saved ? `Continuar en ${saved.name}` : nextIndex > 0 ? `Jugar ${next.name}` : 'Jugar';
  main.onclick = () => (saved ? startLevel(saved, save) : startLevel(next));

  $('#maps').replaceChildren(
    ...LEVELS.map((level, i) => {
      const open = isOpen(i);
      const won = progress.stars[level.id] ?? 0;
      const canvas = el('canvas', { ariaHidden: 'true' });
      const card = el('button', { type: 'button', disabled: !open, onclick: () => startLevel(level) }, canvas,
        el('strong', {}, level.name),
        el('span', {}, open ? level.lesson : `Gana ${LEVELS[i - 1].name} para abrirlo`));
      if (won) card.append(stars(won));
      return el('li', {}, card);
    }),
  );
  startDemo();
  paintScenes();
}

/** Partida de muestra: juega sola en la portada. */
function startDemo() {
  demoGame = new Game({ ...LEVELS[0], hp: 1.1 }, { emit: (type, data) => demo.onEvent(type, data) });
  demo.open(demoGame);
  demoGame.gold = 1e6;
  demoGame.lives = 1e9;
  demoGame.endless = true;
  for (const [c, r, type] of [[4, 5, 'ARROW'], [6, 7, 'CANNON'], [9, 7, 'ICE'], [11, 5, 'ARROW'], [9, 3, 'CANNON'], [12, 2, 'ARROW']]) demoGame.build(c, r, type);
}

function paintScenes() {
  document.querySelectorAll('#maps canvas').forEach((canvas, i) => drawDiorama(canvas, buildLevel(LEVELS[i]), isDark()));
  document.querySelectorAll('canvas[data-kind]').forEach((canvas) => {
    const { kind, type, options } = canvas.dataset;
    drawIcon(canvas, kind, type, isDark(), JSON.parse(options));
  });
}

// ── Partida ──

function startLevel(level, save) {
  demoGame = null;
  clearSave();
  game = new Game(level, { emit: onEvent });
  if (save) {
    game.load(save);
    storeSave(save);
  }
  fast = false;
  $('#home').hidden = true;
  $('#play').hidden = false;
  document.body.classList.add('playing');
  $('#map-name').textContent = level.name;
  setPressed('#speed', false);
  board.insets = { top: 68, bottom: $('.dock').offsetHeight + 8 };
  board.open(game);
  closePanel();
  sound.unlock();
  togglePause(false);
  canvas.focus({ preventScroll: true });
  refresh();
  if (level === LEVELS[0] && !progress.guided && !save) startGuide();
  else presentEnemy();
}

function onEvent(type, data) {
  board.onEvent(type, data);
  if (type === 'shoot') sound.playShoot(data.type);
  else if (type === 'impact') sound.playImpact();
  else if (type === 'kill') sound.playDeath();
  else if (type === 'leak') {
    sound.playLeak();
    bump('#lives-stat');
  } else if (type === 'build') sound.playBuild();
  else if (type === 'upgrade') sound.playUpgrade();
  else if (type === 'wave') {
    sound.playWaveStart();
    hideCoach();
  } else if (type === 'waveEnd') {
    toast(`Oleada superada: +${data.bonus} de oro`);
    storeSave(game.save());
    presentEnemy();
  } else if (type === 'end') finish(data);
  if (type !== 'shoot' && type !== 'impact' && type !== 'flame') refresh();
  guideEvent(type);
}

function startWave() {
  if (!game || paused) return;
  closePanel();
  game.startWave();
}

function refresh() {
  if (!game) return;
  $('#gold').textContent = game.gold;
  $('#lives').textContent = game.lives;
  $('#wave-label').textContent = game.endless ? `Sin fin, oleada ${game.wave}` : `Oleada ${game.waveActive ? game.wave : Math.min(game.wave + 1, game.totalWaves)} de ${game.totalWaves}`;
  const start = $('#start');
  start.disabled = game.waveActive || game.state !== 'playing';
  start.textContent = game.waveActive ? 'Defiende el castillo' : 'Empezar oleada';
  const upcoming = $('#next-wave');
  if (game.waveActive || game.state !== 'playing') upcoming.replaceChildren();
  else upcoming.replaceChildren(el('span', {}, 'Vienen'), ...Object.entries(countWave(game.nextWave())).map(([type, count]) => el('span', { className: 'foe', title: ENEMY_TYPES[type].name }, icon('enemy', type, 34), el('span', { className: 'sr' }, ENEMY_TYPES[type].name), `${count}`)));
  $('#panel').querySelectorAll('[data-cost]').forEach((node) => (node.disabled = game.gold < Number(node.dataset.cost)));
}

function finish({ won, stars: earned, score }) {
  clearSave();
  closePanel();
  hideCoach();
  sound.stopMusic();
  won ? sound.playVictory() : sound.playDefeat();
  const { level } = game;
  const index = LEVELS.findIndex(({ id }) => id === level.id);
  const record = (won || game.endless) && score > (progress.best[level.id] ?? 0);
  if (record) progress.best[level.id] = score;
  if (won) progress.stars[level.id] = Math.max(earned, progress.stars[level.id] ?? 0);
  storeProgress();
  const next = LEVELS[index + 1];
  const go = (action) => () => {
    $('#result').close();
    action();
  };
  const actions = el('div', { className: 'actions' });
  if (won && next) actions.append(button(`Ir a ${next.name}`, go(() => startLevel(next)), 'primary'));
  actions.append(button(won ? 'Repetir' : 'Intentar otra vez', go(() => startLevel(LEVELS[index])), won ? '' : 'primary'));
  if (won) actions.append(button('Seguir sin fin', go(() => {
    game.continueEndless();
    storeSave(game.save());
    sound.startMusic();
    refresh();
  })));
  actions.append(button('Ver mapas', go(showHome), 'quiet'));
  const title = won ? (next ? 'Castillo a salvo' : 'Venciste al rey dragón') : 'Cayó el castillo';
  $('#result').replaceChildren(
    ...(won ? [stars(earned)] : []),
    el('h2', { id: 'result-title' }, title),
    el('p', {}, won ? (earned === 3 ? 'Casi nadie pasó. Perfecto.' : `Quedaron ${game.lives} vidas. Termina con 18 o más para las 3 estrellas.`) : `${game.endless ? `Llegaste a la oleada ${game.wave}. ` : ''}${adviceFor(game.leaks)}`),
    el('p', { className: 'score' }, `${game.kills} enemigos, ${score.toLocaleString('es-MX')} puntos${record ? '. Es tu mejor marca' : ''}`),
    actions,
  );
  setTimeout(() => game?.state !== 'playing' && $('#result').showModal(), calm.matches ? 0 : 700);
}

// ── Panel de torres ──

const rangeOf = (c, r, type, level = 1, spec = 0) => ({ c, r, range: computeTowerStats(type, level, spec).range, color: TOWER_TYPES[type].color });

function selectTile(c, r) {
  const eid = game.towerAt(c, r);
  if (eid === undefined && !game.canBuildAt(c, r)) return closePanel();
  if (selected && selected.c === c && selected.r === r) return closePanel();
  selected = { c, r };
  sound.playClick();
  eid === undefined ? openBuild(c, r) : openTower(eid);
  if (board.pannable) board.lookAt(c + 1, r + 1);
  guideEvent(eid === undefined ? 'select' : 'tower');
}

function openPanel(...content) {
  const panel = $('#panel');
  panel.replaceChildren(button('Cerrar', closePanel, 'quiet close'), ...content);
  panel.hidden = false;
  document.body.classList.add('choosing');
  refresh();
  placePanel();
}

/** En pantallas anchas el panel queda junto a la casilla; en chicas es una hoja inferior (CSS). */
function placePanel() {
  const panel = $('#panel');
  if (!selected || matchMedia('(max-width: 759px), (max-height: 519px)').matches) return panel.removeAttribute('style');
  const [x, y] = board.toScreen(selected.c, selected.r);
  const { offsetWidth: w, offsetHeight: h } = panel;
  const gap = board.view.tw * 0.7;
  const left = x + gap + w < innerWidth - 12 ? x + gap : x - gap - w;
  panel.style.left = `${Math.max(12, left)}px`;
  panel.style.top = `${Math.min(Math.max(72, y - h / 2), innerHeight - h - 100)}px`;
}

function closePanel() {
  selected = pending = board.preview = null;
  $('#panel').hidden = true;
  document.body.classList.remove('choosing');
}

const meter = (label, value, max, now) => {
  const row = el('div', { className: 'meter' }, el('span', {}, label), el('i'));
  row.lastChild.style.setProperty('--v', Math.min(1, value / max));
  if (now) row.lastChild.style.setProperty('--now', Math.min(1, now / max));
  return row;
};
const meters = (type, level, spec) => {
  const stats = computeTowerStats(type, level, spec);
  return el('div', { className: 'meters' }, meter('Daño', stats.damage, 180), meter('Alcance', stats.range, 440), meter('Rapidez', stats.fireRate, 1.7));
};

function openBuild(c, r) {
  pending = { c, r };
  board.preview = rangeOf(c, r, 'ARROW');
  const choices = Object.entries(TOWER_TYPES).map(([type, tower]) => {
    const choice = el('button', { type: 'button', className: 'choice', onclick: () => buildHere(type) },
      icon('tower', type, 64),
      el('span', {}, el('strong', {}, tower.name), el('small', {}, tower.hint)),
      el('b', { className: 'cost' }, `${tower.cost}`));
    choice.dataset.build = type;
    choice.dataset.cost = tower.cost;
    const peek = () => (board.preview = rangeOf(c, r, type));
    choice.addEventListener('pointerenter', peek);
    choice.addEventListener('focus', peek);
    return choice;
  });
  openPanel(el('h2', {}, 'Elige una torre'), ...choices);
}

function buildHere(type) {
  if (!pending) return;
  if (game.build(pending.c, pending.r, type) === null) return toast('Te falta oro para esa torre');
  closePanel();
}

function openTower(eid) {
  const { type, level, spec, upgradeCost, sellValue } = game.describe(eid);
  const [c, r] = [Tower.gridX[eid], Tower.gridY[eid]];
  const specId = Tower.specialization[eid];
  board.preview = rangeOf(c, r, type, level, specId);
  const act = (action) => () => action() && openTower(eid);
  const content = [
    el('div', { className: 'tower-head' }, icon('tower', type, 72, { level, spec: specId }), el('div', {}, el('h2', {}, spec?.name ?? TOWER_TYPES[type].name), el('p', {}, spec ? spec.hint : `Nivel ${level} de 3`))),
    meters(type, level, specId),
  ];
  const withCost = (node, cost) => {
    node.dataset.cost = cost;
    node.append(el('b', { className: 'cost' }, `${cost}`));
    return node;
  };
  if (upgradeCost !== null) {
    const improve = withCost(button('Mejorar a nivel ' + (level + 1), act(() => game.upgrade(eid)), 'primary wide'), upgradeCost);
    const peek = (on) => () => (board.preview = rangeOf(c, r, type, on ? level + 1 : level, specId));
    improve.addEventListener('pointerenter', peek(true));
    improve.addEventListener('pointerleave', peek(false));
    content.push(improve);
  } else if (!spec) {
    content.push(el('p', {}, 'Elige su especialidad. No se puede cambiar.'));
    for (const option of Object.values(SPECIALIZATIONS[type])) {
      content.push(withCost(el('button', { type: 'button', className: 'choice', onclick: act(() => game.specialize(eid, option.id)) },
        icon('tower', type, 56, { level: 3, spec: option.id }),
        el('span', {}, el('strong', {}, option.name), el('small', {}, option.hint))), option.cost));
    }
  }
  content.push(button(`Vender por ${sellValue}`, () => {
    game.sell(eid);
    closePanel();
  }, 'wide'));
  openPanel(...content);
}

// ── Guía y avisos ──

function showCoach(text, { next = null, skip = false, enemy = null } = {}) {
  $('#coach-text').textContent = text;
  $('#coach-next').hidden = !next;
  $('#coach-next').textContent = next ?? '';
  $('#coach-skip').hidden = !skip;
  const picture = $('#coach-icon');
  picture.hidden = !enemy;
  if (enemy) {
    Object.assign(picture.dataset, { kind: 'enemy', type: enemy, options: '{}' });
    drawIcon(picture, 'enemy', enemy, isDark(), {});
  }
  $('#coach').hidden = false;
}

function hideCoach() {
  $('#coach').hidden = true;
}

function startGuide() {
  step = -1;
  advanceGuide();
}

function advanceGuide() {
  mark(null);
  step++;
  const current = GUIDE[step];
  if (!current) return endGuide(true);
  showCoach(current.text, { next: current.button, skip: true });
  board.hint = current.hint ?? null;
  if (current.hintTower) {
    const eid = [...game.towers.values()][0];
    if (eid !== undefined) board.hint = { c: Tower.gridX[eid], r: Tower.gridY[eid] };
  }
  const focus = board.hint ? [board.hint.c, board.hint.r] : current.look;
  if (focus && board.pannable) board.lookAt(...focus);
  if (current.target) mark(current.target);
}

function mark(target) {
  document.querySelectorAll('.marked').forEach((node) => node.classList.remove('marked'));
  if (target) $(target)?.classList.add('marked');
}

function guideEvent(type) {
  if (step < 0) return;
  // Si el jugador se adelanta, la guía lo alcanza en vez de estorbar.
  const found = GUIDE.findIndex((item, i) => i >= step && item.until === type);
  if (found < 0) return;
  step = found;
  advanceGuide();
}

function endGuide(done = false) {
  if (step < 0) return;
  step = -1;
  board.hint = null;
  mark(null);
  hideCoach();
  progress.guided = true;
  storeProgress();
  if (done) presentEnemy();
}

/** La primera vez que aparece un enemigo, se explica antes de su oleada. */
function presentEnemy() {
  if (step >= 0 || !game || game.waveActive || game.state !== 'playing') return;
  const type = Object.keys(countWave(game.nextWave())).find((name) => name !== 'normal' && !progress.seen.includes(name));
  if (!type) return;
  progress.seen.push(type);
  storeProgress();
  showCoach(`Viene alguien nuevo: ${ENEMY_TYPES[type].name}. ${ENEMY_TYPES[type].hint}`, { next: 'Entendido', enemy: type });
}

let toastTimer = 0;
function toast(text) {
  const node = $('#toast');
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('on'), 2200);
}

function bump(selector) {
  if (calm.matches) return;
  $(selector).animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
}

// ── Controles ──

const setPressed = (selector, on) => $(selector).setAttribute('aria-pressed', on);

function togglePause(on = !paused) {
  paused = on;
  setPressed('#pause', paused);
  $('#pause').textContent = paused ? 'Seguir' : 'Pausa';
  paused ? sound.stopMusic() : sound.startMusic();
}

$('#leave').onclick = showHome;
$('#start').onclick = startWave;
$('#pause').onclick = () => togglePause();
$('#speed').onclick = () => setPressed('#speed', (fast = !fast));
const setSound = (on) => {
  sound.setMuted(!on);
  localStorage.setItem('td_sound', on ? '1' : '0');
  setPressed('#sound', on);
};
$('#sound').onclick = () => setSound(sound.muted);
setSound(localStorage.getItem('td_sound') !== '0');
$('#coach-next').onclick = () => (step >= 0 ? advanceGuide() : hideCoach());
$('#coach-skip').onclick = () => endGuide(true);
$('#help-close').onclick = () => $('#help').close();
$('#replay-guide').onclick = () => {
  $('#help').close();
  progress.guided = false;
  startLevel(LEVELS[0]);
};
document.querySelectorAll('[data-help]').forEach((node) => (node.onclick = () => $('#help').showModal()));
$('#result').addEventListener('cancel', (event) => event.preventDefault());

const themeLabel = () => document.querySelectorAll('[data-theme-toggle]').forEach((node) => (node.textContent = isDark() ? 'Modo claro' : 'Modo oscuro'));
document.querySelectorAll('[data-theme-toggle]').forEach((node) => (node.onclick = () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  localStorage.setItem('td_theme', root.dataset.theme);
  themeLabel();
  paintScenes();
}));
themeLabel();

const guideRow = (kind, type, { name, hint }) => el('li', {}, icon(kind, type, 64), el('span', {}, el('strong', {}, name), hint));
$('#guide-towers').append(...Object.entries(TOWER_TYPES).map(([type, tower]) => guideRow('tower', type, tower)));
$('#guide-enemies').append(...Object.entries(ENEMY_TYPES).map(([type, enemy]) => guideRow('enemy', type, enemy)));

let drag = null;
const canvas = board.canvas;
const at = (event) => {
  const bounds = canvas.getBoundingClientRect();
  return [event.clientX - bounds.left, event.clientY - bounds.top];
};
canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, moved: false };
});
canvas.addEventListener('pointermove', (event) => {
  if (drag) {
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 9) return;
    board.pan(dx, dy);
    drag = { x: event.clientX, y: event.clientY, moved: true };
  } else if (event.pointerType !== 'touch') {
    board.cursor = board.pick(...at(event));
    const { c, r } = board.cursor;
    canvas.style.cursor = game?.canBuildAt(c, r) || game?.towerAt(c, r) !== undefined ? 'pointer' : 'default';
  }
});
canvas.addEventListener('pointerup', (event) => {
  const tap = drag && !drag.moved;
  drag = null;
  if (!tap || !game || game.state !== 'playing') return;
  const { c, r } = board.pick(...at(event));
  selectTile(c, r);
});
canvas.addEventListener('pointercancel', () => (drag = null));
canvas.addEventListener('pointerleave', () => (board.cursor = null));

// Tras usar un botón con el puntero, el teclado vuelve al tablero (si no, Espacio repetiría el botón).
$('#play').addEventListener('click', (event) => {
  if (event.detail && event.target.closest('button') && !$('dialog[open]')) canvas.focus({ preventScroll: true });
});

addEventListener('keydown', (event) => {
  if (!game || $('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
  const inControl = event.target.closest?.('button, a');
  const move = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
  if (move && !inControl) {
    const { c, r } = board.cursor ?? { c: 6, r: 6 };
    board.cursor = { c: Math.min(15, Math.max(0, c + move[0])), r: Math.min(9, Math.max(0, r + move[1])) };
    if (board.pannable) board.lookAt(board.cursor.c, board.cursor.r);
  } else if (event.key === 'Enter' && !inControl && board.cursor) selectTile(board.cursor.c, board.cursor.r);
  else if (event.key === ' ' && !inControl) startWave();
  else if (event.key === 'Escape') {
    closePanel();
    canvas.focus();
  } else if (event.key.toLowerCase() === 'p') togglePause();
  else if (pending && '123'.includes(event.key)) buildHere(TOWER_TYPE_BY_ID[event.key - 1]);
  else return;
  event.preventDefault();
});

addEventListener('resize', () => {
  if (game) {
    board.insets.bottom = $('.dock').offsetHeight + 8;
    board.measure(true);
    placePanel();
  } else {
    demo.measure(true);
    paintScenes();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game?.waveActive) togglePause(true);
});

let last = performance.now();
let demoSeen = true;
new IntersectionObserver(([entry]) => (demoSeen = entry.isIntersecting)).observe(demo.canvas);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const halted = paused || Boolean($('dialog[open]'));
  if (game) {
    if (!halted) game.update(dt * (fast ? 2 : 1));
    if (game) board.draw(now / 1000, halted ? 0 : dt, isDark());
  } else if (demoGame && demoSeen) {
    if (!calm.matches) {
      if (!demoGame.waveActive) demoGame.startWave();
      demoGame.wave = 3;
      demoGame.update(dt);
    }
    demo.draw(now / 1000, dt, isDark());
  }
}

showHome();
requestAnimationFrame(frame);

// Solo en desarrollo: para revisar mapas y estados desde la consola.
if (import.meta.env.DEV) window.td = { board, startLevel, LEVELS, isDark, get game() { return game; } };

// Ember Banner — game shell: input, turn flow, enemy phase sequencing, screens.
// Rules live in engine.js, painting in render.js; this file wires them together.

import { CHAPTERS, HEROES } from './data.js';
import {
  newBattle, movementRange, threatTiles, targetsFrom, resolveCombat, resolveHeal,
  beginPhase, planEnemyMove, alive, unitAt, checkEnd, key,
} from './engine.js';
import { draw, buttonsFor, TILE, BX, BY } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

const campaign = { chapterIdx: 0, difficulty: 'normal', heroLevels: {} };
for (const h of HEROES) campaign.heroLevels[h.id] = { hp: 0, atk: 0, def: 0 };

let state = newBattle(0, campaign.difficulty, seed, campaign.heroLevels);
const ui = {
  screen: 'title', difficulty: 'normal', mode: 'idle',
  selected: null, hoverUnit: null, hover: { x: -1, y: -1 }, mouse: null,
  moveTiles: null, threatTiles: null, targets: null, pathPreview: null,
  pending: null, origin: null, showHelp: false,
};
let enemyQueue = [];
let enemyTimer = 0;
let overTimer = -1;

function clearSelection() {
  ui.selected = null; ui.moveTiles = null; ui.threatTiles = null;
  ui.targets = null; ui.pathPreview = null; ui.pending = null; ui.origin = null;
  ui.mode = 'idle';
}

function startChapter(idx) {
  campaign.chapterIdx = idx;
  state = newBattle(idx, campaign.difficulty, seed, campaign.heroLevels);
  clearSelection();
  ui.screen = 'intro';
  enemyQueue = [];
  overTimer = -1;
}

function beginBattle() {
  ui.screen = 'battle';
  beginPhase(state, 'player');
  sfx.turn();
}

function selectHero(unit) {
  ui.selected = unit;
  ui.mode = 'move';
  ui.moveTiles = movementRange(state, unit);
  ui.threatTiles = threatTiles(state, unit);
  ui.targets = null; ui.pending = null; ui.origin = null;
  sfx.select();
}

function inspectEnemy(unit) {
  clearSelection();
  ui.hoverUnit = unit;
  ui.threatTiles = threatTiles(state, unit);
  sfx.select();
}

function afterAction(unit) {
  unit.acted = true;
  unit.moved = true;
  clearSelection();
  checkEnd(state);
  if (state.phase === 'won' || state.phase === 'lost') { overTimer = 1.4; return; }
  if (state.phase === 'player' && alive(state, 'player').every(u => u.acted)) {
    state.log.push('All heroes have acted — enemy phase.');
    startEnemyPhase();
  }
}

function moveSelectedTo(node) {
  const unit = ui.selected;
  ui.origin = { x: unit.x, y: unit.y };
  unit.movedTiles = node.path.length - 1;
  unit.x = node.x; unit.y = node.y;
  unit.moved = true;
  ui.moveTiles = null; ui.threatTiles = null; ui.pathPreview = null;
  ui.targets = targetsFrom(state, unit, unit.x, unit.y);
  ui.mode = 'target';
  sfx.move();
  if (!ui.targets.length) afterAction(unit);
}

function confirmPending() {
  const { unit, target, fromX, fromY } = ui.pending;
  if (unit.weapon.heal) {
    resolveHeal(state, unit, target);
    sfx.heal();
  } else {
    const before = target.hp;
    resolveCombat(state, unit, target, fromX, fromY);
    if (!target.alive || !unit.alive) sfx.death();
    else if (target.hp === before) sfx.miss();
    else sfx.hit();
  }
  afterAction(unit);
}

function startEnemyPhase() {
  clearSelection();
  beginPhase(state, 'enemy');
  sfx.enemyTurn();
  enemyQueue = alive(state, 'enemy').slice();
  enemyTimer = 0.9;
}

function stepEnemy() {
  const unit = enemyQueue.shift();
  if (!unit || !unit.alive) return;
  if (state.phase !== 'enemy') { enemyQueue = []; return; }
  const plan = planEnemyMove(state, unit);
  if (plan) {
    unit.movedTiles = plan.node.path.length - 1;
    unit.x = plan.node.x; unit.y = plan.node.y;
    if (plan.target && plan.target.alive) {
      const before = plan.target.hp;
      resolveCombat(state, unit, plan.target, unit.x, unit.y);
      if (!plan.target.alive || !unit.alive) sfx.death();
      else if (plan.target.hp === before) sfx.miss();
      else sfx.hit();
    }
  }
  unit.acted = true;
  checkEnd(state);
  if (state.phase === 'won' || state.phase === 'lost') { overTimer = 1.4; enemyQueue = []; return; }
  if (!enemyQueue.length) {
    state.turn++;
    beginPhase(state, 'player');
    sfx.turn();
  }
}

function levelUpHeroes() {
  for (const h of HEROES) {
    const lv = campaign.heroLevels[h.id];
    lv.hp += 3; lv.atk += 1;
    if (campaign.chapterIdx % 2 === 0) lv.def += 1;
  }
}

function handleButton(id) {
  if (id.startsWith('diff:')) { ui.difficulty = id.slice(5); campaign.difficulty = ui.difficulty; sfx.select(); return; }
  switch (id) {
    case 'start':
      for (const h of HEROES) campaign.heroLevels[h.id] = { hp: 0, atk: 0, def: 0 };
      startChapter(0);
      break;
    case 'begin': beginBattle(); break;
    case 'endturn':
      if (state.phase === 'player' && ui.mode === 'idle') startEnemyPhase();
      break;
    case 'help': ui.showHelp = !ui.showHelp; break;
    case 'confirm': confirmPending(); break;
    case 'wait': if (ui.selected) afterAction(ui.selected); break;
    case 'cancel':
      if (ui.mode === 'forecast') { ui.pending = null; ui.mode = 'target'; }
      else if (ui.mode === 'target' && ui.selected && ui.origin) {
        const unit = ui.selected;
        unit.x = ui.origin.x; unit.y = ui.origin.y;
        unit.moved = false; unit.movedTiles = 0;
        selectHero(unit);
      } else clearSelection();
      break;
    case 'next': levelUpHeroes(); startChapter(campaign.chapterIdx + 1); break;
    case 'retry': startChapter(campaign.chapterIdx); break;
    case 'again':
      for (const h of HEROES) campaign.heroLevels[h.id] = { hp: 0, atk: 0, def: 0 };
      ui.screen = 'title';
      break;
  }
}

function clickTile(x, y) {
  if (ui.screen !== 'battle' || state.phase !== 'player') return;
  const clicked = unitAt(state, x, y);
  if (ui.mode === 'forecast') return;
  if (ui.mode === 'target') {
    const target = (ui.targets || []).find(t => t.x === x && t.y === y);
    if (target) {
      ui.pending = { unit: ui.selected, target, fromX: ui.selected.x, fromY: ui.selected.y };
      ui.mode = 'forecast';
      sfx.select();
    }
    return;
  }
  if (ui.mode === 'move' && ui.selected) {
    const node = ui.moveTiles.get(key(x, y));
    if (node && !(x === ui.selected.x && y === ui.selected.y)) { moveSelectedTo(node); return; }
    if (clicked === ui.selected) {
      // Act from the current tile without moving.
      ui.origin = { x, y };
      ui.moveTiles = null; ui.threatTiles = null; ui.pathPreview = null;
      ui.targets = targetsFrom(state, ui.selected, x, y);
      ui.mode = 'target';
      if (!ui.targets.length) afterAction(ui.selected);
      return;
    }
  }
  if (clicked && clicked.team === 'player' && !clicked.acted) selectHero(clicked);
  else if (clicked && clicked.team === 'enemy') inspectEnemy(clicked);
  else clearSelection();
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (canvas.width / rect.width),
    y: (evt.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', evt => {
  const p = canvasPos(evt);
  ui.mouse = p;
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx >= 0 && tx < 12 && ty >= 0 && ty < 9) {
    ui.hover = { x: tx, y: ty };
    ui.hoverUnit = unitAt(state, tx, ty) || (ui.selected && ui.selected.team === 'enemy' ? ui.selected : ui.hoverUnit);
    if (ui.mode === 'move' && ui.moveTiles) {
      const node = ui.moveTiles.get(key(tx, ty));
      ui.pathPreview = node ? node.path : null;
    }
  } else {
    ui.hover = { x: -1, y: -1 };
    ui.pathPreview = null;
  }
});

canvas.addEventListener('click', evt => {
  const p = canvasPos(evt);
  for (const b of buttonsFor(state, ui)) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx >= 0 && tx < 12 && ty >= 0 && ty < 9) clickTile(tx, ty);
});

window.addEventListener('keydown', evt => {
  const k = evt.key.toLowerCase();
  if (k === 'm') { sfx.toggleMute(); return; }
  if (k === 'h' && ui.screen === 'battle') { ui.showHelp = !ui.showHelp; return; }
  if (k === 'escape') {
    if (ui.showHelp) ui.showHelp = false;
    else if (ui.mode === 'forecast' || ui.mode === 'target') handleButton('cancel');
    else clearSelection();
    return;
  }
  if (k === 'e' && ui.screen === 'battle' && state.phase === 'player' && ui.mode === 'idle') startEnemyPhase();
  if (k === 'enter') {
    if (ui.screen === 'title') handleButton('start');
    else if (ui.screen === 'intro') handleButton('begin');
    else if (ui.mode === 'forecast') confirmPending();
  }
});

// Staged scenes for screenshots: ?scene=title|battle|forecast|victory&seed=7
function stageScene(name) {
  if (name === 'title') { ui.screen = 'title'; return; }
  if (name === 'victory') {
    campaign.heroLevels = Object.fromEntries(HEROES.map(h => [h.id, { hp: 6, atk: 2, def: 1 }]));
    state = newBattle(2, 'normal', seed, campaign.heroLevels);
    for (const u of state.units) {
      if (u.team === 'enemy') { u.alive = false; u.hp = 0; }
      else { u.hp = Math.max(6, u.maxHp - 7); }
    }
    state.turn = 9; state.kills = 8; state.losses = 1;
    state.phase = 'won';
    state.log.push('Kael fells Brakka!', 'The field is yours. The Ember Banner still flies.');
    ui.screen = 'over';
    return;
  }
  state = newBattle(0, 'normal', seed, campaign.heroLevels);
  ui.screen = 'battle';
  state.phase = 'player';
  state.turn = 3;
  const byName = n => state.units.find(u => u.name === n);
  // Mid-battle at the ford: heroes crossing, raiders closing in, some wounds taken.
  const place = (n, x, y, hpLoss = 0) => {
    const u = byName(n);
    u.x = x; u.y = y; u.px = x; u.py = y;
    u.hp = Math.max(1, u.hp - hpLoss);
    return u;
  };
  place('Bruna', 5, 4, 5); place('Kael', 6, 4, 3); place('Tova', 4, 5);
  place('Sylvi', 3, 5); place('Orun', 3, 3); place('Mira', 4, 4, 2);
  place('Ghor', 8, 4, 9); place('Pike', 9, 3); place('Rusk', 9, 5, 6);
  place('Vex', 10, 2); place('Marn', 10, 6); place('Sable', 11, 4);
  state.log = [
    'Chapter I — The Ford at Dusk — Rout the ash raiders.',
    'Sylvi hits Ghor for 9.',
    'Bruna hits Rusk for 7. Rusk counters for 2.',
    'Mira mends Bruna for 5.',
    'TURN 3 — YOUR MOVE',
  ];
  if (name === 'forecast') {
    const kael = byName('Kael'), ghor = byName('Ghor');
    place('Kael', 7, 4);
    ui.selected = kael;
    ui.mode = 'forecast';
    ui.targets = [ghor];
    ui.pending = { unit: kael, target: ghor, fromX: 7, fromY: 4 };
    ui.hover = { x: 8, y: 4 };
    ui.hoverUnit = ghor;
  } else {
    const tova = byName('Tova');
    selectHero(tova);
    ui.hover = { x: 8, y: 5 };
    const node = ui.moveTiles.get(key(8, 5));
    ui.pathPreview = node ? node.path : null;
    ui.hoverUnit = tova;
  }
  state.banner = null;
}
if (params.get('scene')) stageScene(params.get('scene'));

// Main loop: ease sprites toward their tiles, age effects, run the enemy queue.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const u of state.units) {
    const speed = 7 * dt;
    u.px += Math.max(-speed, Math.min(speed, u.x - u.px));
    u.py += Math.max(-speed, Math.min(speed, u.y - u.py));
    u.flash = Math.max(0, u.flash - dt * 3);
    u.lunge = Math.max(0, u.lunge - dt * 2.4);
  }
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter(f => f.t < 1.2);
  for (const p of state.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
  }
  state.particles = state.particles.filter(p => p.t < 0.75);
  if (state.banner) state.bannerT += dt;
  if (enemyQueue.length && state.phase === 'enemy') {
    enemyTimer -= dt;
    if (enemyTimer <= 0) { stepEnemy(); enemyTimer = 0.85; }
  }
  if (overTimer > 0) {
    overTimer -= dt;
    if (overTimer <= 0) {
      ui.screen = 'over';
      if (state.phase === 'won') sfx.victory(); else sfx.defeat();
    }
  }
  draw(ctx, state, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for smoke tests and curious tacticians.
window.__ember = { get state() { return state; }, ui, clickTile, handleButton, CHAPTERS };

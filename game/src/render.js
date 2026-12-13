// Ember Banner — canvas renderer: painted board, unit sprites, side panel, screens.
// One 1280x720 canvas; the board is 12x9 tiles of 64px with a tactics panel at right.

import { COLS, ROWS, CLASSES, CHAPTERS, DIFFICULTIES } from './data.js';
import { terrainAt, alive, key, forecast } from './engine.js';

export const TILE = 64;
export const BX = 24, BY = 84;              // board origin
export const PX = 812, PW = 444;            // side panel
export const tileCX = x => BX + x * TILE + TILE / 2;
export const tileCY = y => BY + y * TILE + TILE / 2;

const INK = '#f3e9d2', DIM = '#cdbb96', GOLD = '#ffd98a', EMBER = '#ff8a3d';
const PANEL = 'rgba(28,20,40,0.92)', PANEL_EDGE = 'rgba(243,201,105,0.45)';

// Small deterministic hash so tile texture is stable between frames and runs.
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, str, x, y, size = 16, colour = INK, align = 'left', weight = 'normal') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Buttons the current screen offers; main.js hit-tests clicks against this list.
export function buttonsFor(state, ui) {
  const btns = [];
  if (ui.screen === 'title') {
    Object.keys(DIFFICULTIES).forEach((d, i) => {
      btns.push({ id: 'diff:' + d, x: 440, y: 430 + i * 58, w: 400, h: 46,
        label: `${DIFFICULTIES[d].label} — ${DIFFICULTIES[d].blurb}`, active: ui.difficulty === d });
    });
    btns.push({ id: 'start', x: 490, y: 612, w: 300, h: 54, label: 'Raise the Banner', primary: true });
  } else if (ui.screen === 'intro') {
    btns.push({ id: 'begin', x: 490, y: 560, w: 300, h: 54, label: 'To Battle', primary: true });
  } else if (ui.screen === 'battle') {
    const y = 596;
    if (ui.mode === 'forecast' && ui.pending) {
      const heal = ui.pending.unit.weapon.heal;
      btns.push({ id: 'confirm', x: PX + 16, y, w: 200, h: 48, label: heal ? 'Heal' : 'Strike!', primary: true });
      btns.push({ id: 'cancel', x: PX + 228, y, w: 200, h: 48, label: 'Back' });
    } else if (ui.mode === 'target') {
      btns.push({ id: 'wait', x: PX + 16, y, w: 200, h: 48, label: 'Wait Here' });
      btns.push({ id: 'cancel', x: PX + 228, y, w: 200, h: 48, label: 'Undo Move' });
    } else {
      btns.push({ id: 'endturn', x: PX + 16, y, w: 200, h: 48, label: 'End Turn  (E)', primary: state.phase === 'player' });
      btns.push({ id: 'help', x: PX + 228, y, w: 200, h: 48, label: ui.showHelp ? 'Hide Help' : 'How to Play' });
    }
  } else if (ui.screen === 'over') {
    if (state.phase === 'won' && state.chapterIdx < CHAPTERS.length - 1) {
      btns.push({ id: 'next', x: 490, y: 540, w: 300, h: 54, label: 'Next Chapter', primary: true });
    } else if (state.phase === 'won') {
      btns.push({ id: 'again', x: 490, y: 540, w: 300, h: 54, label: 'Play Again', primary: true });
    } else {
      btns.push({ id: 'retry', x: 490, y: 540, w: 300, h: 54, label: 'Retry Chapter', primary: true });
    }
  }
  return btns;
}

function drawButtons(ctx, state, ui) {
  for (const b of buttonsFor(state, ui)) {
    const hover = ui.mouse && ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w && ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h;
    ctx.fillStyle = b.primary ? (hover ? '#c9541e' : '#a63f14') : b.active ? '#4a3566' : (hover ? '#3a2a52' : '#2c2044');
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = b.active || b.primary ? GOLD : PANEL_EDGE;
    ctx.lineWidth = b.active || b.primary ? 2 : 1.2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 50 ? 20 : 16, b.primary ? '#fff3da' : INK, 'center', 'bold');
  }
}

// ---------- terrain painting ----------
function drawTile(ctx, state, x, y, time) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const glyph = state.chapter.map[y][x];
  const v = hash(x, y, 1);
  // Base grass with a dusk gradient and mown variation.
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  const base = glyph === 'w' ? ['#2e5f7a', '#1d4258'] : glyph === 'F' ? ['#7a7268', '#5d564c']
    : ['#5d7a3a', '#47612c'];
  g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);
  if (glyph !== 'w' && glyph !== 'F') {
    ctx.fillStyle = `rgba(255,240,190,${0.03 + v * 0.05})`;
    ctx.fillRect(px, py, TILE, TILE / 2);
    // Grass tufts.
    ctx.strokeStyle = 'rgba(30,50,20,0.5)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x, y, 10 + i) * 48, gy = py + 12 + hash(x, y, 20 + i) * 44;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
  }
  if (glyph === 'r' || glyph === 'b') {
    ctx.fillStyle = glyph === 'r' ? '#a8895c' : '#8a6a44';
    ctx.fillRect(px, py + 18, TILE, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    if (glyph === 'b') { for (let i = 0; i < 4; i++) ctx.fillRect(px + i * 16, py + 18, 2, 28); }
    else { ctx.fillRect(px, py + 18, TILE, 3); ctx.fillRect(px, py + 43, TILE, 3); }
  }
  if (glyph === 'w') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18, off = Math.sin(time / 700 + x + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 52 + off, wy + 4, px + 58 + off, wy);
      ctx.stroke();
    }
  }
  if (glyph === 'f') {
    for (const [ox, oy, s] of [[20, 30, 1], [42, 22, 0.8], [34, 44, 0.9]]) {
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(px + ox - 2, py + oy + 8 * s, 4, 10 * s);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#2e5c2e', '#38703a', '#458a44'][i];
        ctx.beginPath();
        const wHalf = (16 - i * 4) * s, top = py + oy - 22 * s + i * 9 * s;
        ctx.moveTo(px + ox - wHalf, top + 16 * s);
        ctx.lineTo(px + ox, top);
        ctx.lineTo(px + ox + wHalf, top + 16 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  if (glyph === 'h') {
    ctx.fillStyle = '#8a7a52';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 52); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 58, py + 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8925f';
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 14); ctx.lineTo(px + 44, py + 34); ctx.lineTo(px + 32, py + 40); ctx.lineTo(px + 22, py + 32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 24); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 38, py + 24); ctx.lineTo(px + 32, py + 28);
    ctx.closePath(); ctx.fill();
  }
  if (glyph === 'F') {
    ctx.fillStyle = '#6e665c'; ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 4, py + 4 + i * 14); ctx.lineTo(px + TILE - 4, py + 4 + i * 14); ctx.stroke();
    }
    ctx.fillStyle = '#857c6e';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 15, py + 2, 9, 9);
    ctx.fillStyle = '#b83a2e';
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 8); ctx.lineTo(px + 46, py + 13); ctx.lineTo(px + 32, py + 18);
    ctx.closePath(); ctx.fill();
  }
  if (glyph === 'v') {
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px + 14, py + 30, 36, 24);
    ctx.fillStyle = '#a34a2e';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 32); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 54, py + 32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3d24'; ctx.fillRect(px + 28, py + 40, 9, 14);
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(px + 18, py + 38, 7, 7); ctx.fillRect(px + 40, py + 38, 7, 7);
  }
  ctx.strokeStyle = 'rgba(20,14,30,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- unit sprites ----------
function drawUnit(ctx, u, time, selected) {
  const c = CLASSES[u.cls];
  const cx = tileCX(u.px) + (u.lunge > 0 ? u.lungeDir[0] * 14 * Math.sin(u.lunge * Math.PI) : 0);
  const cy = tileCY(u.py) + (u.lunge > 0 ? u.lungeDir[1] * 14 * Math.sin(u.lunge * Math.PI) : 0);
  const bob = Math.sin(time / 450 + u.id * 1.7) * 1.6;
  const done = u.team === 'player' && u.acted;
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // Shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.team === 'player' ? '#ffd23d' : '#ff5040';
  ctx.lineWidth = selected ? 3.5 : 2.2;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 21, 7, 0, 0, Math.PI * 2); ctx.stroke();
  if (selected) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 23, 25 + Math.sin(time / 160) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const flash = u.flash > 0;
  const cloak = flash ? '#ffffff' : c.cloak;
  const trim = flash ? '#ffe9b0' : c.trim;
  const skin = flash ? '#ffffff' : c.skin;
  const mounted = u.cls === 'rider' || u.cls === 'wolfrider';
  const big = c.boss ? 1.18 : u.cls === 'brute' ? 1.1 : 1;
  ctx.translate(cx, cy + bob);
  ctx.scale(big, big);
  if (mounted) {
    // Horse / wolf body under the rider.
    const beast = u.cls === 'rider' ? '#7a5230' : '#5a5a63';
    ctx.fillStyle = flash ? '#fff' : beast;
    ctx.beginPath(); ctx.ellipse(0, 14, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, 4, 10, 7, -0.5, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillRect(-18, 18, 5, 12); ctx.fillRect(12, 18, 5, 12);                    // legs
    ctx.strokeStyle = flash ? '#fff' : beast; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-23, 10); ctx.quadraticCurveTo(-32, 18, -28, 28); ctx.stroke(); // tail
    if (u.cls === 'wolfrider') { // ears + fangs
      ctx.fillStyle = beast;
      ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(19, -12); ctx.lineTo(22, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(28, 8, 3, 5);
    }
    ctx.translate(0, -14);
  }
  // Cloak / body.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 22); ctx.quadraticCurveTo(-15, -4, -8, -12);
  ctx.lineTo(8, -12); ctx.quadraticCurveTo(15, -4, 13, 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = trim; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-13, 22); ctx.lineTo(13, 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 22); ctx.stroke();
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -19, 8.5, 0, Math.PI * 2); ctx.fill();
  // Eyes.
  ctx.fillStyle = '#241a12';
  ctx.fillRect(-4.5, -20, 2.4, 2.4); ctx.fillRect(2.2, -20, 2.4, 2.4);
  // Class headgear + weapon.
  ctx.lineCap = 'round';
  if (u.cls === 'knight' || u.cls === 'spearman') {
    ctx.fillStyle = '#b9c6d4';
    ctx.beginPath(); ctx.arc(0, -21, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -22, 19, 3);
    if (u.cls === 'knight') { // plume + shield
      ctx.strokeStyle = '#b83a2e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(-8, -36, -13, -28); ctx.stroke();
      ctx.fillStyle = '#3f5f8a';
      ctx.beginPath(); ctx.moveTo(-20, -4); ctx.lineTo(-8, -4); ctx.lineTo(-8, 10);
      ctx.quadraticCurveTo(-14, 18, -20, 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.strokeStyle = '#d7e3f2'; ctx.lineWidth = 3; // lance
    ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(20, -26); ctx.stroke();
    ctx.fillStyle = '#eef4fb';
    ctx.beginPath(); ctx.moveTo(17, -22); ctx.lineTo(21, -32); ctx.lineTo(23, -21); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'mage' || u.cls === 'hexer') {
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(2, -44); ctx.lineTo(13, -24); ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, -26, 30, 4);
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3.4; // staff
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(17, -24); ctx.stroke();
    ctx.fillStyle = u.cls === 'mage' ? EMBER : '#7ee0c3';
    ctx.beginPath(); ctx.arc(17, -28, 5 + Math.sin(time / 200 + u.id) * 1.2, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'archer' || u.cls === 'bowfiend') {
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.arc(0, -21, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); // hood
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; // bow
    ctx.beginPath(); ctx.arc(14, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(14 + 17 * Math.cos(-1.25), -2 + 17 * Math.sin(-1.25));
    ctx.lineTo(14 + 17 * Math.cos(1.25), -2 + 17 * Math.sin(1.25));
    ctx.stroke();
  } else if (u.cls === 'cleric') {
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -20, 11, Math.PI, 0); ctx.stroke(); // halo band
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3.4; // staff with cross
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(15, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -16); ctx.lineTo(21, -16); ctx.stroke();
  } else if (u.cls === 'brute' || u.cls === 'warlord') {
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 3.6; // horns
    ctx.beginPath(); ctx.moveTo(-7, -25); ctx.quadraticCurveTo(-16, -30, -15, -38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -25); ctx.quadraticCurveTo(16, -30, 15, -38); ctx.stroke();
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; // axe / maul haft
    ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(20, -18); ctx.stroke();
    ctx.fillStyle = '#b9c6d4';
    if (u.cls === 'warlord') ctx.fillRect(13, -30, 15, 13);
    else { ctx.beginPath(); ctx.moveTo(18, -24); ctx.lineTo(30, -14); ctx.lineTo(19, -6); ctx.closePath(); ctx.fill(); }
    if (u.cls === 'warlord') { // ember crown
      ctx.fillStyle = EMBER;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 7 - 3, -27); ctx.lineTo(i * 7, -38); ctx.lineTo(i * 7 + 3, -27);
        ctx.closePath(); ctx.fill();
      }
    }
  } else { // swordmaster, rider, wolfrider: blade
    ctx.strokeStyle = u.cls === 'swordmaster' ? '#ffb35c' : '#d7e3f2';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(24, -20); ctx.stroke();
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 10); ctx.lineTo(12, 3); ctx.stroke();
    if (u.cls === 'swordmaster') { // hair sweep
      ctx.fillStyle = '#3a2418';
      ctx.beginPath(); ctx.arc(0, -22, 9, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
      ctx.fillRect(-11, -24, 5, 16);
    }
    if (u.cls === 'rider') { // banner pole
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 14); ctx.lineTo(-15, -34); ctx.stroke();
      ctx.fillStyle = EMBER;
      ctx.beginPath(); ctx.moveTo(-15, -34); ctx.lineTo(2, -29); ctx.lineTo(-15, -23); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // Name + HP bar above the sprite.
  const bw = 46, bx = cx - bw / 2, by = cy - (mounted ? 66 : 52);
  ctx.fillStyle = 'rgba(10,6,18,0.72)';
  rr(ctx, bx - 3, by - 15, bw + 6, 26, 6); ctx.fill();
  text(ctx, u.name, cx, by - 8, 11.5, u.team === 'player' ? '#ffe9b0' : '#ffb0a0', 'center', 'bold');
  ctx.fillStyle = '#3a2a2a'; ctx.fillRect(bx, by, bw, 6);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5fc95f' : frac > 0.25 ? '#e8b93d' : '#e84a3d';
  ctx.fillRect(bx, by, bw * frac, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, 6);
}

// ---------- side panel ----------
function unitCard(ctx, state, u, y) {
  const c = CLASSES[u.cls];
  panel(ctx, PX, y, PW, 196);
  text(ctx, `${u.name} — ${c.label}`, PX + 18, y + 26, 21, u.team === 'player' ? GOLD : '#ffb0a0', 'left', 'bold');
  text(ctx, u.team === 'player' ? (u.acted ? 'Done for this turn' : 'Ready') : 'Enemy', PX + PW - 18, y + 26, 14, DIM, 'right');
  // HP bar.
  ctx.fillStyle = '#3a2a2a'; rr(ctx, PX + 18, y + 44, PW - 36, 16, 8); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5fc95f' : frac > 0.25 ? '#e8b93d' : '#e84a3d';
  if (frac > 0) { rr(ctx, PX + 18, y + 44, (PW - 36) * frac, 16, 8); ctx.fill(); }
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, PX + PW / 2, y + 52, 14, '#fff', 'center', 'bold');
  const stats = [['ATK', u.atk], ['DEF', u.def], ['RES', u.res], ['SPD', u.spd], ['SKL', u.skl], ['MOV', u.mov]];
  stats.forEach(([label, val], i) => {
    const sx = PX + 18 + (i % 3) * 142, sy = y + 84 + Math.floor(i / 3) * 34;
    text(ctx, label, sx, sy, 14, DIM);
    text(ctx, String(val), sx + 52, sy, 19, INK, 'left', 'bold');
  });
  const w = u.weapon;
  const range = w.min === w.max ? `${w.min}` : `${w.min}–${w.max}`;
  text(ctx, `${w.name}  ·  Mt ${w.might}  Hit ${w.hit}  Crit ${w.crit}  Rng ${range}`,
    PX + 18, y + 158, 15.5, '#ffe9b0');
  text(ctx, c.skill, PX + 18, y + 180, 14.5, '#a8d8b8');
  return y + 196;
}

function forecastPanel(ctx, state, ui, y) {
  const { unit, target, fromX, fromY } = ui.pending;
  panel(ctx, PX, y, PW, 196);
  if (unit.weapon.heal) {
    text(ctx, 'Mend', PX + 18, y + 28, 21, GOLD, 'left', 'bold');
    text(ctx, `${unit.name} restores ${Math.min(unit.weapon.heal, target.maxHp - target.hp)} HP to ${target.name}.`,
      PX + 18, y + 66, 17, INK);
    text(ctx, `${target.name}: ${target.hp} → ${Math.min(target.maxHp, target.hp + unit.weapon.heal)} HP`,
      PX + 18, y + 100, 17, '#a8d8b8');
    return;
  }
  const f = forecast(state, unit, target, fromX, fromY);
  text(ctx, 'Combat Forecast', PX + 18, y + 28, 21, GOLD, 'left', 'bold');
  const col = (x, u, s, foeHp) => {
    text(ctx, u.name, x, y + 62, 18, u.team === 'player' ? '#ffe9b0' : '#ffb0a0', 'left', 'bold');
    text(ctx, `HP ${u.hp}`, x, y + 88, 15, DIM);
    text(ctx, `DMG ${s.damage}${s.doubles ? ' ×2' : ''}`, x, y + 114, 19, INK, 'left', 'bold');
    text(ctx, `HIT ${s.hit}%`, x, y + 140, 16, INK);
    text(ctx, `CRIT ${s.crit}%`, x, y + 164, 16, s.crit >= 20 ? '#ffd23d' : INK);
    if (foeHp !== null) text(ctx, `→ foe ${foeHp} HP`, x, y + 186, 13.5, DIM);
  };
  const foeAfter = Math.max(0, target.hp - f.atk.damage * (f.atk.doubles ? 2 : 1));
  col(PX + 18, unit, f.atk, foeAfter);
  text(ctx, '⚔', PX + PW / 2, y + 110, 30, EMBER, 'center');
  if (f.counter.inRange) col(PX + 258, target, f.counter, null);
  else {
    text(ctx, target.name, PX + 258, y + 62, 18, '#ffb0a0', 'left', 'bold');
    text(ctx, `HP ${target.hp}`, PX + 258, y + 88, 15, DIM);
    text(ctx, 'No counter', PX + 258, y + 114, 17, '#a8d8b8', 'left', 'bold');
    text(ctx, '(out of range)', PX + 258, y + 140, 14, DIM);
  }
}

function drawPanel(ctx, state, ui, time) {
  // Turn order strip: fastest first, spent units dimmed.
  panel(ctx, PX, BY, PW, 74);
  text(ctx, 'TURN ORDER', PX + 16, BY + 18, 12.5, DIM, 'left', 'bold');
  const order = state.units.filter(u => u.alive).sort((a, b) => b.spd - a.spd || a.id - b.id);
  order.slice(0, 14).forEach((u, i) => {
    const x = PX + 30 + i * 30, y = BY + 48;
    ctx.globalAlpha = u.acted && u.team === 'player' ? 0.35 : 1;
    ctx.fillStyle = CLASSES[u.cls].cloak;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.team === 'player' ? '#ffd23d' : '#ff5040'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, u.name[0], x, y + 1, 12, '#fff', 'center', 'bold');
    ctx.globalAlpha = 1;
  });
  let y = BY + 86;
  if (ui.mode === 'forecast' && ui.pending) {
    forecastPanel(ctx, state, ui, y);
  } else {
    const focus = ui.selected || ui.hoverUnit;
    if (focus && focus.alive) unitCard(ctx, state, focus, y);
    else {
      panel(ctx, PX, y, PW, 196);
      text(ctx, state.chapter.objective, PX + 18, y + 34, 18, GOLD, 'left', 'bold');
      const lines = [
        `Heroes standing: ${alive(state, 'player').length} / 6`,
        `Foes remaining: ${alive(state, 'enemy').length}`,
        '',
        'Click a hero to see movement (blue)',
        'and attack range (red). Forest, hills',
        'and forts grant defence and avoid.',
        'Sword beats axe, axe beats lance,',
        'lance beats sword.',
      ];
      lines.forEach((l, i) => text(ctx, l, PX + 18, y + 68 + i * 17, 15, i < 2 ? INK : DIM));
    }
  }
  y += 208;
  // Terrain readout for the hovered tile.
  panel(ctx, PX, y, PW, 52);
  if (ui.hover && ui.hover.x >= 0) {
    const t = terrainAt(state, ui.hover.x, ui.hover.y);
    text(ctx, t.name, PX + 16, y + 26, 17, GOLD, 'left', 'bold');
    text(ctx, t.blurb, PX + 118, y + 26, 15, INK);
  } else {
    text(ctx, 'Hover a tile for terrain', PX + 16, y + 26, 15, DIM);
  }
  y += 64;
  // Battle log.
  panel(ctx, PX, y, PW, 118);
  text(ctx, 'BATTLE LOG', PX + 16, y + 18, 12.5, DIM, 'left', 'bold');
  state.log.slice(-5).forEach((line, i) => {
    text(ctx, line, PX + 16, y + 42 + i * 17, 14.5, i === Math.min(4, state.log.length - 1) ? INK : DIM);
  });
  drawButtons(ctx, state, ui);
  if (ui.showHelp) drawHelp(ctx);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,6,18,0.88)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 90, 700, 540);
  text(ctx, 'How to Play', 640, 140, 34, GOLD, 'center', 'bold');
  const lines = [
    'Each turn, every hero may move once and act once.',
    'Click a hero: blue tiles are movement, red tiles are',
    'where their weapon can reach. Click a blue tile to move,',
    'then click a foe in range to see the combat forecast.',
    '',
    'Forecast shows damage, hit and crit for both sides.',
    'A defender in range counterattacks; a unit 4+ speed',
    'faster strikes twice. Crits deal triple damage.',
    '',
    'Terrain matters: forest +20 avoid, hills +2 defence,',
    'forts +3 defence and heal. Rivers block movement —',
    'hold the bridge. Mira mends allies; Tova charges far;',
    'Bruna shields neighbours; Orun burns through resistance.',
    '',
    'Rout every foe to win the chapter. Heroes who fall',
    'are lost for the chapter and return, scarred, next one.',
    'Keys: E end turn · Esc cancel · M mute · H help',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 190 + i * 24, 18, INK, 'center'));
}

// ---------- screens ----------
function backdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#241733'); g.addColorStop(0.6, '#1c1428'); g.addColorStop(1, '#120c1e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // Ember particles drifting up.
  for (let i = 0; i < 60; i++) {
    const x = hash(i, 3, 7) * 1280;
    const y = 720 - ((hash(i, 5, 9) * 720 + time / (14 + hash(i, 1, 2) * 22)) % 760);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(hash(i, 2, 4) * 80)},60,${0.25 + hash(i, 6, 8) * 0.5})`;
    ctx.beginPath(); ctx.arc(x + Math.sin(time / 900 + i) * 12, y, 1.6 + hash(i, 4, 6) * 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTitle(ctx, state, ui, time) {
  backdrop(ctx, time);
  // A painted ridge + banner behind the title.
  ctx.fillStyle = '#2e2138';
  ctx.beginPath();
  ctx.moveTo(0, 520); ctx.lineTo(220, 380); ctx.lineTo(430, 500); ctx.lineTo(660, 360);
  ctx.lineTo(900, 500); ctx.lineTo(1100, 400); ctx.lineTo(1280, 510); ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(640, 430); ctx.lineTo(640, 250); ctx.stroke();
  const wave = Math.sin(time / 300) * 8;
  ctx.fillStyle = '#b83a2e';
  ctx.beginPath();
  ctx.moveTo(640, 252); ctx.quadraticCurveTo(700, 262 + wave, 762, 252 + wave);
  ctx.lineTo(762, 312 + wave); ctx.quadraticCurveTo(700, 322 + wave, 640, 312);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(700, 282 + wave / 2, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b83a2e';
  ctx.beginPath(); ctx.arc(700, 282 + wave / 2, 8, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EMBER BANNER', 640, 128, 84, GOLD, 'center', 'bold');
  text(ctx, 'A turn-based tactics campaign in three chapters', 640, 182, 24, INK, 'center');
  text(ctx, 'Six heroes · grid movement · terrain · weapon triangle · enemy AI', 640, 216, 17, DIM, 'center');
  // Hero roster chips.
  const heroes = ['Kael · Swordmaster', 'Bruna · Knight', 'Sylvi · Archer', 'Orun · Pyromancer', 'Mira · Cleric', 'Tova · Banner Rider'];
  heroes.forEach((h, i) => {
    const x = 190 + (i % 3) * 310, y = 352 + Math.floor(i / 3) * 40;
    ctx.fillStyle = 'rgba(28,20,40,0.85)';
    rr(ctx, x, y, 290, 32, 16); ctx.fill();
    ctx.strokeStyle = PANEL_EDGE; ctx.stroke();
    text(ctx, h, x + 145, y + 17, 15.5, INK, 'center');
  });
  drawButtons(ctx, state, ui);
}

function drawIntro(ctx, state, ui, time) {
  backdrop(ctx, time);
  panel(ctx, 240, 120, 800, 400);
  text(ctx, state.chapter.title, 640, 190, 40, GOLD, 'center', 'bold');
  const wrap = (str, y, size, colour) => {
    const words = str.split(' '); let line = '', yy = y;
    for (const w of words) {
      if ((line + ' ' + w).length > 62) { text(ctx, line, 640, yy, size, colour, 'center'); line = w; yy += size + 10; }
      else line = line ? line + ' ' + w : w;
    }
    text(ctx, line, 640, yy, size, colour, 'center');
    return yy;
  };
  wrap(state.chapter.intro, 262, 21, INK);
  text(ctx, `Objective: ${state.chapter.objective}`, 640, 380, 20, '#a8d8b8', 'center', 'bold');
  text(ctx, `${alive(state, 'enemy').length} foes await · ${DIFFICULTIES[state.difficulty].label} difficulty`, 640, 424, 17, DIM, 'center');
  drawButtons(ctx, state, ui);
}

function drawOver(ctx, state, ui, time) {
  drawBattle(ctx, state, ui, time);
  ctx.fillStyle = 'rgba(10,6,18,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const won = state.phase === 'won';
  text(ctx, won ? 'VICTORY' : 'DEFEAT', 640, 220, 92, won ? GOLD : '#ff7060', 'center', 'bold');
  const final = won && state.chapterIdx === CHAPTERS.length - 1;
  text(ctx, final ? 'Brakka falls. The valley breathes again — the Ember Banner flies free.'
    : won ? `${state.chapter.title} is won. The heroes level up and march on.`
    : 'The banner falls in the ash. Rally and try the chapter again.',
    640, 292, 21, INK, 'center');
  panel(ctx, 440, 340, 400, 150);
  const rows = [
    ['Turns taken', state.turn],
    ['Foes felled', state.kills],
    ['Heroes fallen', state.losses],
    ['Heroes standing', `${alive(state, 'player').length} / 6`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 480, 372 + i * 32, 18, DIM);
    text(ctx, String(v), 800, 372 + i * 32, 18, INK, 'right', 'bold');
  });
  drawButtons(ctx, state, ui);
}

// ---------- battle ----------
function drawBattle(ctx, state, ui, time) {
  backdrop(ctx, time);
  // Top bar.
  panel(ctx, 16, 12, 1248, 58);
  text(ctx, '⚑ EMBER BANNER', 36, 42, 24, GOLD, 'left', 'bold');
  text(ctx, state.chapter.title, 330, 42, 19, INK);
  const phaseLabel = state.phase === 'player' ? `Turn ${state.turn} · Your move`
    : state.phase === 'enemy' ? `Turn ${state.turn} · Enemy phase` : state.phase.toUpperCase();
  text(ctx, phaseLabel, 1244, 42, 19, state.phase === 'player' ? '#a8d8b8' : '#ffb0a0', 'right', 'bold');
  // Board frame + tiles.
  ctx.fillStyle = '#171021';
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.5; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y, time);
  // Movement overlay (blue) and attack reach from reachable tiles (red rim).
  if (ui.moveTiles) {
    for (const node of ui.moveTiles.values()) {
      ctx.fillStyle = 'rgba(70,140,255,0.42)';
      ctx.fillRect(BX + node.x * TILE + 2, BY + node.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.75)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(BX + node.x * TILE + 2.5, BY + node.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (ui.threatTiles) {
    for (const k of ui.threatTiles) {
      const [x, y] = k.split(',').map(Number);
      if (ui.moveTiles && ui.moveTiles.has(k)) continue;
      ctx.fillStyle = 'rgba(255,70,50,0.30)';
      ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // Path preview to the hovered reachable tile.
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const cx = tileCX(p.x), cy = tileCY(p.y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    const end = ui.pathPreview[ui.pathPreview.length - 1];
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(tileCX(end.x), tileCY(end.y), 7, 0, Math.PI * 2); ctx.fill();
  }
  // Target markers.
  if (ui.targets) {
    for (const t of ui.targets) {
      const pulse = 3 + Math.sin(time / 150) * 2;
      ctx.strokeStyle = t.team === 'player' ? '#7ee08a' : '#ff5040';
      ctx.lineWidth = 3;
      const x = BX + t.x * TILE, y = BY + t.y * TILE;
      for (const [cx, cy, dx, dy] of [[x + 4, y + 4, 1, 1], [x + TILE - 4, y + 4, -1, 1], [x + 4, y + TILE - 4, 1, -1], [x + TILE - 4, y + TILE - 4, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * (12 + pulse), cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * (12 + pulse));
        ctx.stroke();
      }
    }
  }
  // Hover cursor.
  if (ui.hover && ui.hover.x >= 0 && ui.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(BX + ui.hover.x * TILE + 1.5, BY + ui.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  // Units, back rows first.
  const sorted = state.units.filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, time, ui.selected === u);
  // Particles + floating combat text.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / 0.7);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(tileCX(p.x), tileCY(p.y) - 10, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const rise = f.t * 46;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(10,6,18,0.9)'; ctx.lineWidth = 4;
    const fx = tileCX(f.x), fy = tileCY(f.y) - 44 - rise;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  drawPanel(ctx, state, ui, time);
  // Phase banner sweep.
  if (state.banner && state.bannerT < 1.6) {
    const t = state.bannerT;
    const alpha = t < 0.25 ? t / 0.25 : t > 1.25 ? Math.max(0, (1.6 - t) / 0.35) : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(16,10,26,0.82)';
    ctx.fillRect(0, 318, 1280, 84);
    ctx.fillStyle = GOLD; ctx.fillRect(0, 318, 1280, 2); ctx.fillRect(0, 400, 1280, 2);
    text(ctx, state.banner, 640, 361, 44, GOLD, 'center', 'bold');
    ctx.globalAlpha = 1;
  }
}

export function draw(ctx, state, ui, time) {
  ctx.clearRect(0, 0, 1280, 720);
  if (ui.screen === 'title') drawTitle(ctx, state, ui, time);
  else if (ui.screen === 'intro') drawIntro(ctx, state, ui, time);
  else if (ui.screen === 'over') drawOver(ctx, state, ui, time);
  else drawBattle(ctx, state, ui, time);
}

export { key };

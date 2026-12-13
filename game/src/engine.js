// Ember Banner — rules engine: movement, combat forecasts, resolution and enemy AI.
// Pure logic with no DOM, so the same code drives play, the AI and the staged screenshots.

import { COLS, ROWS, TERRAIN, WEAPONS, CLASSES, BEATS, HEROES, CHAPTERS, DIFFICULTIES } from './data.js';

// Deterministic RNG so ?seed=N replays a battle exactly (and screenshots are stable).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(spec, team, diff, levelBonus) {
  const c = CLASSES[spec.cls];
  const hp = c.hp + (team === 'enemy' ? diff.enemyHp : 0) + (levelBonus ? levelBonus.hp : 0);
  return {
    id: nextId++, name: spec.name, cls: spec.cls, team,
    x: spec.x, y: spec.y, px: spec.x, py: spec.y,
    maxHp: hp, hp,
    atk: c.atk + (team === 'enemy' ? diff.enemyAtk : 0) + (levelBonus ? levelBonus.atk : 0),
    def: c.def + (levelBonus ? levelBonus.def : 0),
    res: c.res, spd: c.spd, skl: c.skl, mov: c.mov,
    weapon: WEAPONS[c.weapon], moved: false, acted: false, alive: true,
    movedTiles: 0, flash: 0, lunge: 0, lungeDir: [0, 0],
  };
}

// A fresh battle state for a chapter. Heroes keep their level bonuses across chapters.
export function newBattle(chapterIdx, difficulty, seed, heroLevels) {
  const ch = CHAPTERS[chapterIdx];
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  const units = [];
  for (const h of HEROES) units.push(makeUnit(h, 'player', diff, heroLevels[h.id]));
  for (const e of ch.enemies) units.push(makeUnit(e, 'enemy', diff, null));
  return {
    chapterIdx, chapter: ch, difficulty, seed,
    rng: makeRng(seed + chapterIdx * 7919),
    units, turn: 1, phase: 'player', // player | enemy | won | lost
    log: [`${ch.title} — ${ch.objective}`],
    floaters: [], particles: [], banner: null, bannerT: 0,
    kills: 0, losses: 0,
  };
}

export const terrainAt = (state, x, y) => TERRAIN[state.chapter.map[y][x]] || TERRAIN['.'];
export const unitAt = (state, x, y) => state.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const alive = (state, team) => state.units.filter(u => u.alive && u.team === team);

// Dijkstra over terrain costs. Allies can be passed through, enemies block, nobody
// may stop on an occupied tile. Returns Map key -> {x, y, cost, path:[{x,y}...]}.
export function movementRange(state, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.team !== unit.team) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.mov) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  // Drop tiles another unit stands on (the mover's own start tile stays).
  for (const [k, node] of [...best]) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

// Every tile the unit could strike from any tile it can reach (for the red overlay),
// plus the enemies it could hit after moving.
export function threatTiles(state, unit) {
  const tiles = new Set();
  const w = unit.weapon;
  for (const node of movementRange(state, unit).values()) {
    for (let dx = -w.max; dx <= w.max; dx++) {
      for (let dy = -w.max; dy <= w.max; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < w.min || d > w.max) continue;
        const x = node.x + dx, y = node.y + dy;
        if (inBounds(x, y)) tiles.add(key(x, y));
      }
    }
  }
  return tiles;
}

// Enemies (or allies, for a staff) the unit can act on from a given tile.
export function targetsFrom(state, unit, x, y) {
  const w = unit.weapon;
  return state.units.filter(u => {
    if (!u.alive || u === unit) return false;
    const wantAlly = !!w.heal;
    if (wantAlly ? u.team !== unit.team : u.team === unit.team) return false;
    if (wantAlly && u.hp >= u.maxHp) return false;
    const d = Math.abs(u.x - x) + Math.abs(u.y - y);
    return d >= w.min && d <= w.max;
  });
}

function bulwarkBonus(state, unit) {
  // Bruna's Bulwark: a knight beside you lends +2 defence.
  return state.units.some(u => u.alive && u !== unit && u.team === unit.team &&
    u.cls === 'knight' && dist(u, unit) === 1) ? 2 : 0;
}

function dreadPenalty(state, unit) {
  return state.units.some(u => u.alive && u.team !== unit.team &&
    CLASSES[u.cls].boss && dist(u, unit) <= 2) ? 10 : 0;
}

// One strike's numbers: damage, hit chance, crit chance, and whether it doubles.
export function strikeForecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const w = attacker.weapon;
  const d = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  const inRange = d >= w.min && d <= w.max && !w.heal;
  const terrain = terrainAt(state, defender.x, defender.y);
  let might = w.might;
  let hit = w.hit + attacker.skl * 2;
  let crit = w.crit + Math.floor(attacker.skl / 2);
  const foeKind = defender.weapon.kind;
  if (BEATS[w.kind] === foeKind) { might += 1; hit += 15; }
  if (BEATS[foeKind] === w.kind) { might -= 1; hit -= 15; }
  if (attacker.cls === 'swordmaster' && d === 1) crit += 15;
  if (attacker.cls === 'archer' && d === 3) hit += 10;
  if (attacker.cls === 'rider' && attacker.movedTiles >= 4) might += 3;
  hit -= dreadPenalty(state, attacker);
  const avo = defender.spd * 2 + terrain.avo;
  hit = Math.max(0, Math.min(100, hit - avo));
  crit = Math.max(0, Math.min(100, crit - Math.floor(defender.spd / 2)));
  let guard = w.magic ? defender.res : defender.def + terrain.def + bulwarkBonus(state, defender);
  if (attacker.cls === 'mage' && w.magic) guard = Math.floor(guard / 2);
  const damage = Math.max(0, attacker.atk + might - guard);
  const doubles = attacker.spd - defender.spd >= 4;
  return { inRange, damage, hit, crit, doubles, range: d };
}

// Full exchange forecast shown before the player commits: strike, counter, follow-up.
export function forecast(state, attacker, defender, fromX, fromY) {
  const atk = strikeForecast(state, attacker, defender, fromX, fromY);
  const counter = strikeForecast(state, defender, attacker, defender.x, defender.y);
  // The counter is measured from the defender's tile to the attacker's new tile.
  const cd = Math.abs(fromX - defender.x) + Math.abs(fromY - defender.y);
  counter.inRange = cd >= defender.weapon.min && cd <= defender.weapon.max && !defender.weapon.heal;
  return { atk, counter };
}

function addFloater(state, x, y, text, colour) {
  state.floaters.push({ x, y, text, colour, t: 0 });
}

export function burst(state, x, y, colour, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2, sp = 0.6 + state.rng() * 2.2;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, t: 0, colour });
  }
}

// Resolve one strike. Returns a log line; mutates hp/alive and spawns feedback.
function resolveStrike(state, attacker, defender, fromX, fromY) {
  const f = strikeForecast(state, attacker, defender, fromX, fromY);
  attacker.lunge = 1;
  attacker.lungeDir = [Math.sign(defender.x - fromX), Math.sign(defender.y - fromY)];
  if (state.rng() * 100 >= f.hit) {
    addFloater(state, defender.x, defender.y, 'MISS', '#cfd8e8');
    return `${attacker.name} misses ${defender.name}.`;
  }
  const crit = state.rng() * 100 < f.crit;
  const dmg = crit ? f.damage * 3 : f.damage;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 1;
  addFloater(state, defender.x, defender.y, crit ? `${dmg} CRIT!` : `${dmg}`, crit ? '#ffd23d' : '#ffffff');
  burst(state, defender.x, defender.y, crit ? '#ffd23d' : '#ff8a3d', crit ? 26 : 14);
  if (defender.hp <= 0) {
    defender.alive = false;
    burst(state, defender.x, defender.y, '#e8e0cc', 30);
    if (defender.team === 'enemy') state.kills++; else state.losses++;
    return `${attacker.name} ${crit ? 'crits and fells' : 'fells'} ${defender.name}!`;
  }
  return `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`;
}

// A full combat: attacker strikes, defender counters if able, faster side doubles.
export function resolveCombat(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const lines = [];
  lines.push(resolveStrike(state, attacker, defender, fromX, fromY));
  const f = forecast(state, attacker, defender, fromX, fromY);
  if (defender.alive && f.counter.inRange) {
    lines.push(resolveStrike(state, defender, attacker, defender.x, defender.y));
  }
  if (attacker.alive && defender.alive && f.atk.doubles) {
    lines.push(resolveStrike(state, attacker, defender, fromX, fromY));
  } else if (attacker.alive && defender.alive && f.counter.doubles && f.counter.inRange) {
    lines.push(resolveStrike(state, defender, attacker, defender.x, defender.y));
  }
  for (const line of lines) state.log.push(line);
  checkEnd(state);
  return lines;
}

export function resolveHeal(state, healer, ally) {
  const amount = Math.min(healer.weapon.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  addFloater(state, ally.x, ally.y, `+${amount}`, '#7ee08a');
  burst(state, ally.x, ally.y, '#7ee08a', 16);
  state.log.push(`${healer.name} mends ${ally.name} for ${amount}.`);
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  if (alive(state, 'enemy').length === 0) {
    state.phase = 'won';
    state.banner = 'VICTORY';
    state.bannerT = 0;
    state.log.push('The field is yours. The Ember Banner still flies.');
  } else if (alive(state, 'player').length === 0) {
    state.phase = 'lost';
    state.banner = 'DEFEAT';
    state.bannerT = 0;
    state.log.push('The banner falls in the ash.');
  }
}

// Start-of-phase upkeep: fort/village healing, fresh move/act flags.
export function beginPhase(state, team) {
  state.phase = team;
  for (const u of alive(state, team)) {
    u.moved = false; u.acted = false; u.movedTiles = 0;
    const t = terrainAt(state, u.x, u.y);
    const heal = state.chapter.map[u.y][u.x] === 'F' ? 4 : state.chapter.map[u.y][u.x] === 'v' ? 3 : 0;
    if (heal && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + heal);
      addFloater(state, u.x, u.y, `+${heal}`, '#7ee08a');
    }
    void t;
  }
  state.banner = team === 'player' ? `TURN ${state.turn} — YOUR MOVE` : 'ENEMY PHASE';
  state.bannerT = 0;
}

// Enemy AI: for each enemy, score every reachable tile + target by expected damage,
// kill bonus and safety, then take the best. Hexers keep their distance; the
// warlord holds the fort until a hero comes within reach.
export function planEnemyMove(state, unit) {
  const range = movementRange(state, unit);
  const heroes = alive(state, 'player');
  let best = null;
  for (const node of range.values()) {
    const targets = targetsFrom(state, unit, node.x, node.y);
    const terrain = terrainAt(state, node.x, node.y);
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    for (const target of targets) {
      const f = forecast(state, unit, target, node.x, node.y);
      let score = f.atk.damage * (f.atk.hit / 100) * (f.atk.doubles ? 1.8 : 1);
      if (f.atk.damage >= target.hp) score += 40;                    // secure the kill
      score += (target.maxHp - target.hp) * 0.35;                    // finish the wounded
      if (target.cls === 'cleric') score += 6;                       // hunt the healer
      if (f.counter.inRange) score -= f.counter.damage * (f.counter.hit / 100) * 0.8;
      score += terrain.def * 1.5 + terrain.avo / 25;                 // prefer cover
      if (unit.weapon.max >= 2 && nearest <= 1) score -= 8;          // ranged units keep back
      if (!best || score > best.score) best = { score, node, target };
    }
    // No target from here: value closing the distance, holding cover.
    const advance = -nearest * 2 + terrain.def * 1.2 + terrain.avo / 30;
    if (!best || advance > best.score) {
      if (!targets.length) best = { score: advance, node, target: null };
    }
  }
  return best;
}

// Ember Banner — data: terrain, weapons, unit classes and the three chapters.
// Everything here is original: names, maps and numbers were written for this game.

export const COLS = 12;
export const ROWS = 9;

// Terrain: move cost to enter, defence and avoid granted to a unit standing on it.
export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, avo: 0,  blurb: 'Open ground.' },
  'r': { name: 'Road',   cost: 1, def: 0, avo: 5,  blurb: 'Firm footing, +5 avoid.' },
  'f': { name: 'Forest', cost: 2, def: 1, avo: 20, blurb: 'Cover: +1 def, +20 avoid.' },
  'h': { name: 'Hill',   cost: 2, def: 2, avo: 15, blurb: 'High ground: +2 def, +15 avoid.' },
  'w': { name: 'River',  cost: 99, def: 0, avo: 0, blurb: 'Impassable water.' },
  'b': { name: 'Bridge', cost: 1, def: 0, avo: 0,  blurb: 'The only way across.' },
  'F': { name: 'Fort',   cost: 2, def: 3, avo: 20, blurb: 'Walls: +3 def, +20 avoid, heals 4/turn.' },
  'v': { name: 'Village', cost: 1, def: 1, avo: 10, blurb: 'Shelter: +1 def, +10 avoid, heals 3/turn.' },
};

// Weapon triangle: sword > axe > lance > sword. Tomes and bows stand outside it.
export const BEATS = { sword: 'axe', axe: 'lance', lance: 'sword' };

export const WEAPONS = {
  ironSword:  { name: 'Iron Sword',  kind: 'sword', might: 6,  hit: 90, crit: 5,  min: 1, max: 1 },
  emberBlade: { name: 'Ember Blade', kind: 'sword', might: 9,  hit: 85, crit: 15, min: 1, max: 1 },
  ironLance:  { name: 'Iron Lance',  kind: 'lance', might: 8,  hit: 80, crit: 0,  min: 1, max: 1 },
  longbow:    { name: 'Longbow',     kind: 'bow',   might: 7,  hit: 85, crit: 5,  min: 2, max: 3 },
  shortbow:   { name: 'Shortbow',    kind: 'bow',   might: 6,  hit: 90, crit: 0,  min: 2, max: 2 },
  fireTome:   { name: 'Fire Tome',   kind: 'tome',  might: 8,  hit: 85, crit: 5,  min: 1, max: 2, magic: true },
  hexTome:    { name: 'Hex Tome',    kind: 'tome',  might: 7,  hit: 80, crit: 10, min: 1, max: 2, magic: true },
  warAxe:     { name: 'War Axe',     kind: 'axe',   might: 9,  hit: 70, crit: 0,  min: 1, max: 1 },
  maul:       { name: 'Ogre Maul',   kind: 'axe',   might: 12, hit: 60, crit: 0,  min: 1, max: 1 },
  healStaff:  { name: 'Mend Staff',  kind: 'staff', might: 0,  hit: 100, crit: 0, min: 1, max: 1, heal: 12 },
};

// Unit classes: base stats, movement, weapon, passive skill, paint colours.
export const CLASSES = {
  swordmaster: { label: 'Swordmaster', hp: 24, atk: 8, def: 5, res: 4, spd: 11, skl: 12, mov: 5,
    weapon: 'emberBlade', skill: 'Duelist: +15 crit vs adjacent foes', cloak: '#b83a2e', trim: '#ffd98a', skin: '#f2c49b' },
  knight: { label: 'Knight', hp: 32, atk: 9, def: 11, res: 3, spd: 4, skl: 7, mov: 4,
    weapon: 'ironLance', skill: 'Bulwark: adjacent allies +2 def', cloak: '#3f5f8a', trim: '#d7e3f2', skin: '#e8b58c' },
  archer: { label: 'Archer', hp: 22, atk: 8, def: 4, res: 4, spd: 9, skl: 13, mov: 5,
    weapon: 'longbow', skill: 'Deadeye: +10 hit at range 3', cloak: '#3d7a4a', trim: '#ffe9b0', skin: '#c98a5e' },
  mage: { label: 'Pyromancer', hp: 20, atk: 11, def: 3, res: 8, spd: 8, skl: 9, mov: 5,
    weapon: 'fireTome', skill: 'Kindle: tome damage ignores half res', cloak: '#6b3fa0', trim: '#ffb35c', skin: '#f2c49b' },
  cleric: { label: 'Cleric', hp: 21, atk: 6, def: 4, res: 10, spd: 7, skl: 8, mov: 5,
    weapon: 'healStaff', skill: 'Mend: heal an ally for 12', cloak: '#e8e0cc', trim: '#c9a227', skin: '#8a5a3b' },
  rider: { label: 'Banner Rider', hp: 27, atk: 8, def: 6, res: 5, spd: 10, skl: 9, mov: 7,
    weapon: 'ironSword', skill: 'Charge: +3 damage after moving 4+', cloak: '#1f7a72', trim: '#ffd98a', skin: '#e8b58c' },
  brute: { label: 'Ash Brute', hp: 30, atk: 10, def: 6, res: 2, spd: 5, skl: 6, mov: 4,
    weapon: 'warAxe', skill: '—', cloak: '#5a4632', trim: '#a33b2e', skin: '#7fae6a' },
  spearman: { label: 'Pikeman', hp: 26, atk: 8, def: 7, res: 3, spd: 6, skl: 8, mov: 5,
    weapon: 'ironLance', skill: '—', cloak: '#4a4a55', trim: '#b83a2e', skin: '#c98a5e' },
  bowfiend: { label: 'Bowfiend', hp: 21, atk: 7, def: 3, res: 4, spd: 8, skl: 10, mov: 5,
    weapon: 'shortbow', skill: '—', cloak: '#33302e', trim: '#8a2e4a', skin: '#9db38a' },
  hexer: { label: 'Hexer', hp: 20, atk: 10, def: 2, res: 7, spd: 7, skl: 8, mov: 5,
    weapon: 'hexTome', skill: '—', cloak: '#2e2440', trim: '#7ee0c3', skin: '#d8c8e8' },
  wolfrider: { label: 'Wolf Rider', hp: 25, atk: 9, def: 5, res: 3, spd: 11, skl: 8, mov: 7,
    weapon: 'ironSword', skill: '—', cloak: '#6e3b2a', trim: '#e8e0cc', skin: '#7fae6a' },
  warlord: { label: 'Ash Warlord', hp: 42, atk: 13, def: 10, res: 6, spd: 8, skl: 11, mov: 4,
    weapon: 'maul', skill: 'Dread: foes in 2 tiles −10 hit', cloak: '#26202e', trim: '#ff8a3d', skin: '#8fae7a', boss: true },
};

// The five heroes who carry the Ember Banner through all three chapters.
export const HEROES = [
  { id: 'kael',  name: 'Kael',  cls: 'swordmaster', x: 1, y: 4 },
  { id: 'bruna', name: 'Bruna', cls: 'knight',      x: 1, y: 3 },
  { id: 'sylvi', name: 'Sylvi', cls: 'archer',      x: 0, y: 5 },
  { id: 'orun',  name: 'Orun',  cls: 'mage',        x: 0, y: 3 },
  { id: 'mira',  name: 'Mira',  cls: 'cleric',      x: 0, y: 4 },
  { id: 'tova',  name: 'Tova',  cls: 'rider',       x: 1, y: 5 },
];

// Chapters: a 12x9 map of terrain glyphs, the enemy force, and the story beat.
export const CHAPTERS = [
  {
    title: 'Chapter I — The Ford at Dusk',
    objective: 'Rout the ash raiders holding the ford.',
    intro: 'Raiders burned the toll-house and hold the bridge. Cross the river and break them before dark.',
    map: [
      '....ffw.f...',
      '..f...w..h..',
      '....h.w...f.',
      '.v...fw.....',
      '..rrrrbrr...',
      '....f.w...f.',
      '.f....w..h..',
      '...h..w...v.',
      '....ffw.f...',
    ],
    enemies: [
      { cls: 'brute',    name: 'Ghor',  x: 8, y: 4 },
      { cls: 'spearman', name: 'Pike',  x: 9, y: 3 },
      { cls: 'spearman', name: 'Rusk',  x: 9, y: 5 },
      { cls: 'bowfiend', name: 'Vex',   x: 10, y: 2 },
      { cls: 'brute',    name: 'Marn',  x: 10, y: 6 },
      { cls: 'hexer',    name: 'Sable', x: 11, y: 4 },
    ],
  },
  {
    title: 'Chapter II — Wolves of the Pinewood',
    objective: 'Rout the wolf riders in the pines.',
    intro: 'The pinewood road is ambushed nightly. Wolf riders circle fast — hold the clearings and the village.',
    map: [
      'ff..f....ff.',
      'f....hh...f.',
      '..ff....f...',
      '.f..vv...ff.',
      '....rrrf....',
      '..f.rr....h.',
      '.ff...ff....',
      'f....h...ff.',
      '.ff....f..f.',
    ],
    enemies: [
      { cls: 'wolfrider', name: 'Fen',   x: 9, y: 1 },
      { cls: 'wolfrider', name: 'Skarr', x: 10, y: 4 },
      { cls: 'wolfrider', name: 'Ylva',  x: 9, y: 7 },
      { cls: 'bowfiend',  name: 'Vex',   x: 11, y: 2 },
      { cls: 'bowfiend',  name: 'Nix',   x: 11, y: 6 },
      { cls: 'brute',     name: 'Ghor',  x: 8, y: 4 },
      { cls: 'hexer',     name: 'Sable', x: 11, y: 4 },
    ],
  },
  {
    title: 'Chapter III — The Ashen Fort',
    objective: 'Defeat Warlord Brakka and rout the garrison.',
    intro: 'Brakka holds the old fort above the valley. Storm the walls, silence the hexers, end the burning.',
    map: [
      '..f...hh....',
      '....f....f..',
      '.h....FF....',
      '....f.FF.h..',
      '..rrrfFF....',
      '....f....f..',
      '.f....hh....',
      '...v....v...',
      '....f.......',
    ],
    enemies: [
      { cls: 'warlord',  name: 'Brakka', x: 7, y: 4 },
      { cls: 'spearman', name: 'Pike',   x: 6, y: 3 },
      { cls: 'spearman', name: 'Rusk',   x: 6, y: 5 },
      { cls: 'brute',    name: 'Marn',   x: 8, y: 3 },
      { cls: 'brute',    name: 'Ghor',   x: 8, y: 5 },
      { cls: 'hexer',    name: 'Sable',  x: 9, y: 2 },
      { cls: 'hexer',    name: 'Morvain', x: 9, y: 6 },
      { cls: 'bowfiend', name: 'Nix',    x: 10, y: 4 },
    ],
  },
];

export const DIFFICULTIES = {
  story:  { label: 'Story',  enemyHp: -4, enemyAtk: -1, blurb: 'A gentler war. Foes hit softer.' },
  normal: { label: 'Normal', enemyHp: 0,  enemyAtk: 0,  blurb: 'The intended campaign.' },
  hard:   { label: 'Hard',   enemyHp: 4,  enemyAtk: 2,  blurb: 'For tacticians. Foes are tougher.' },
};

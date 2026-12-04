/* ================================================================
   Data tables: classes, enemies, symbols, cores, auras, waves (balance)
   ================================================================ */
const SYM_NAMES = ['SWORD', 'SHIELD', 'SKULL', 'STAR', 'COIN', 'STONE', 'RUNE', 'KEY'];
const SYM_SPR = ['sym_sword', 'sym_shield', 'sym_skull', 'sym_star', 'sym_coin', 'sym_blank_stone', 'sym_blank_rune', 'sym_blank_key'];
const SYM_W = [4, 4, 4, 3, 4, 2, 2, 1];
const SYM_ICON = ['icon_atk', 'icon_shield', 'icon_kills', 'icon_star', 'icon_gold', 'icon_heart', 'icon_heart', 'icon_heart'];
const S_SWORD = 0, S_SHIELD = 1, S_SKULL = 2, S_STAR = 3, S_COIN = 4;

const CLASSES = {
  wanderer: { title: 'WANDERER', dmg: 10, cd: 0.62, range: 20, arc: 120, fx: 'fx_smear_w', spd: 72, hp: 100 },
  blademaster: { title: 'BLADEMASTER', dmg: 14, cd: 0.62 / 1.25, range: 25, arc: 160, fx: 'fx_smear_r', spd: 76, hp: 110 },
  warden: { title: 'WARDEN', dmg: 13, cd: 0.7, range: 21, arc: 140, fx: 'fx_smear_b', spd: 68, hp: 140 },
  reaper: { title: 'REAPER', dmg: 13, cd: 0.64, range: 24, arc: 200, fx: 'fx_smear_g', spd: 72, hp: 110 },
  starseer: { title: 'STARSEER', dmg: 10, cd: 0.6, range: 19, arc: 110, fx: 'fx_smear_v', spd: 72, hp: 105 },
};
const CLASS_IDS = ['wanderer', 'blademaster', 'warden', 'reaper', 'starseer'];
const CLASS_BY_SYM = ['blademaster', 'warden', 'reaper', 'starseer'];
const CLASS_LINES = {
  blademaster: ['WIDE CLEAVE', 'DASH STRIKE', '+25% ATK SPD'],
  warden: ['SHOCKWAVE BASH', 'THORNS', '-40% DMG SHIELDED'],
  reaper: ['200 SCYTHE ARC', 'LIFESTEAL 15%', 'SKULL AURA'],
  starseer: ['HOMING STARS', 'SLOW FIELD', 'EVERY 1.2S'],
};

// enemy types (base stats at wave 1)
const ET = [
  { id: 'goblin', hp: 16, spd: 38, dmg: 7, r: 5, atkR: 11, atkCd: 1.1, gold: 1, sh: 'shadow_s', h: 12, deb: [C.G1, C.G2, C.BR1] },
  { id: 'bat', hp: 9, spd: 54, dmg: 5, r: 5, atkR: 10, atkCd: 1.0, gold: 1, fly: 1, sh: 'shadow_s', h: 10, deb: [C.P1, C.P2, C.R3] },
  { id: 'skeleton', hp: 28, spd: 28, dmg: 10, r: 5, atkR: 12, atkCd: 1.3, gold: 2, sh: 'shadow_s', h: 14, deb: [C.L1, C.L2, C.CR] },
  { id: 'slime', hp: 24, spd: 23, dmg: 7, r: 6, atkR: 11, atkCd: 1.2, gold: 1, sh: 'shadow_m', h: 8, deb: [C.B1, C.B2, C.B3] },
  { id: 'wraith', hp: 20, spd: 32, dmg: 6, r: 5, atkR: 74, atkCd: 3.0, gold: 2, ranged: 1, sh: 'shadow_s', h: 14, deb: [C.P2, C.P3, C.B3] },
  { id: 'elite_a', hp: 300, spd: 30, dmg: 17, r: 9, atkR: 20, atkCd: 2.3, gold: 12, elite: 1, sh: 'shadow_m', h: 20, deb: [C.R1, C.R2, C.SV] },
  { id: 'elite_b', hp: 300, spd: 30, dmg: 17, r: 9, atkR: 20, atkCd: 2.3, gold: 12, elite: 1, sh: 'shadow_m', h: 20, deb: [C.B0, C.B1, C.SV] },
  { id: 'boss', hp: 6500, spd: 24, dmg: 32, r: 14, atkR: 28, atkCd: 2.0, gold: 40, boss: 1, sh: 'shadow_xl', h: 34, deb: [C.D3, C.P1, C.OR] },
];
const T_ELITE_A = 5, T_ELITE_B = 6, T_BOSS = 7;

// absorbed abilities -> orbital auras
const AB = [
  { id: 'flame', name: 'FLAME RING', col: 'o' },
  { id: 'ice', name: 'ICE SHARDS', col: 'c' },
  { id: 'bolt', name: 'CHAIN BOLT', col: 'y' },
  { id: 'poison', name: 'POISON CLOUD', col: 'g' },
  { id: 'bone', name: 'BONE SENTRY', col: 'w' },
  { id: 'void', name: 'VOID PULL', col: 'p' },
];
// card text: max 2 lines, max 8 chars (47px) per line so it fits the 58px card
const AB_DESC = [['3 FLAMES', 'ORBIT'], ['2 SHARDS', '+SLOW'], ['ZAP X3', '1.4S CD'], ['TOXIC', 'CLOUD'], ['SKULL', 'TURRET'], ['PULL IN', '+CRUSH']];

// cores (passives, stack to 3)
const CORES = [
  { id: 'atk', name: 'SHARPEN', l: ['+8% ATK'] },
  { id: 'mom', name: 'SURGE', l: ['+1 SPIN', 'MAX'] },
  { id: 'echo', name: 'ECHO', l: ['REPEATS', 'SLOT 50%'] },
  { id: 'vamp', name: 'VAMPIRE', l: ['KILLS', 'HEAL 2'] },
  { id: 'crit', name: 'KEEN EYE', l: ['+10%', 'CRIT'] },
  { id: 'ember', name: 'EMBER', l: ['DASH', 'BURNS'] },
  { id: 'swift', name: 'SWIFT', l: ['+15%', 'MOVE'] },
  { id: 'midas', name: 'MIDAS', l: ['GOLD =', 'SCORE'] },
];
const CO_ATK = 0, CO_MOM = 1, CO_ECHO = 2, CO_VAMP = 3, CO_CRIT = 4, CO_EMBER = 5, CO_SWIFT = 6, CO_MIDAS = 7;
const ECHO_CH = [0, 0.4, 0.65, 0.9];

// waves: n small enemies, weights [goblin, bat, skeleton, slime, wraith], elites, boss
const WAVES = [
  { n: 20, w: [5, 3, 0, 0, 0] },
  { n: 26, w: [5, 3, 3, 0, 0] },
  { n: 26, w: [4, 3, 3, 3, 0] },
  { n: 30, w: [4, 3, 3, 3, 2] },
  { n: 34, w: [3, 3, 3, 3, 3] },
  { n: 22, w: [3, 2, 2, 2, 2], el: [T_ELITE_A, T_ELITE_B] },
  { n: 40, w: [3, 3, 3, 3, 3] },
  { n: 44, w: [2, 3, 3, 4, 3] },
  { n: 40, w: [2, 3, 3, 3, 3], el: [T_ELITE_A] },
  { n: 50, w: [2, 3, 3, 3, 4] },
  { n: 46, w: [2, 3, 3, 3, 4], el: [T_ELITE_A, T_ELITE_B] },
  { n: 30, w: [3, 3, 2, 2, 2], el: [T_ELITE_A, T_ELITE_B], boss: 1 },
];
const WAVE_COUNT = WAVES.length;
function waveHpM(w) { return 1 + 0.36 * (w - 1); }
function waveDmgM(w) { return 1 + 0.20 * (w - 1); }
function waveSpdM(w) { return 1 + 0.02 * (w - 1); }

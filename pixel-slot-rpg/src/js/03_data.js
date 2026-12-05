/* ================================================================
   Data tables: classes, enemies, symbols, cores, auras, waves (balance)
   ================================================================ */
const SYM_NAMES = ['검', '방패', '해골', '별', '금화', '공백', '공백', '공백'];
const SYM_SPR = ['sym_sword', 'sym_shield', 'sym_skull', 'sym_star', 'sym_coin', 'sym_blank_stone', 'sym_blank_rune', 'sym_blank_key'];
const SYM_W = [4, 4, 4, 3, 4, 2, 2, 1];
const SYM_ICON = ['icon_atk', 'icon_shield', 'icon_kills', 'icon_star', 'icon_gold', 'icon_heart', 'icon_heart', 'icon_heart'];
const S_SWORD = 0, S_SHIELD = 1, S_SKULL = 2, S_STAR = 3, S_COIN = 4;

const CLASSES = {
  wanderer: { title: '떠돌이', dmg: 3, cd: 0.62, range: 20, arc: 120, fx: 'fx_smear_w', spd: 72, hp: 100 },
  blademaster: { title: '검성', dmg: 4.2, cd: 0.62 / 1.25, range: 25, arc: 160, fx: 'fx_smear_r', spd: 76, hp: 110 },
  warden: { title: '수호자', dmg: 3.9, cd: 0.7, range: 21, arc: 140, fx: 'fx_smear_b', spd: 68, hp: 140 },
  reaper: { title: '사신', dmg: 3.9, cd: 0.64, range: 24, arc: 200, fx: 'fx_smear_g', spd: 72, hp: 110 },
  starseer: { title: '성수', dmg: 3, cd: 0.6, range: 19, arc: 110, fx: 'fx_smear_v', spd: 72, hp: 105 },
};
const CLASS_IDS = ['wanderer', 'blademaster', 'warden', 'reaper', 'starseer'];
const CLASS_BY_SYM = ['blademaster', 'warden', 'reaper', 'starseer'];
const CLASS_LINES = {
  blademaster: ['넓은 베기', '돌진 참격', '공격 속도 +25%'],
  warden: ['충격파 강타', '가시 반사', '방어막 중 피해 -40%'],
  reaper: ['200° 낫 휘두르기', '흡혈 15%', '해골 오라'],
  starseer: ['유도 별', '둔화 장판', '1.2초마다 발사'],
};

// enemy types (base stats at wave 1). R7: radius -10% (the zoomed arena is smaller), the hero's basic hit is 3:
// basic attacks only pump the spin gauge; the slot does the killing
const ET = [
  { id: 'goblin', hp: 16, spd: 38, dmg: 7, r: 4.5, atkR: 11, atkCd: 1.1, gold: 1, sh: 'shadow_s', h: 12, deb: [C.G1, C.G2, C.BR1] },
  { id: 'bat', hp: 9, spd: 54, dmg: 5, r: 4.5, atkR: 10, atkCd: 1.0, gold: 1, fly: 1, sh: 'shadow_s', h: 10, deb: [C.P1, C.P2, C.R3] },
  { id: 'skeleton', hp: 28, spd: 28, dmg: 10, r: 4.5, atkR: 12, atkCd: 1.3, gold: 2, sh: 'shadow_s', h: 14, deb: [C.L1, C.L2, C.CR] },
  { id: 'slime', hp: 24, spd: 23, dmg: 7, r: 5.4, atkR: 11, atkCd: 1.2, gold: 1, sh: 'shadow_m', h: 8, deb: [C.B1, C.B2, C.B3] },
  { id: 'wraith', hp: 20, spd: 32, dmg: 5, r: 4.5, atkR: 74, atkCd: 3.0, gold: 2, ranged: 1, sh: 'shadow_s', h: 14, deb: [C.P2, C.P3, C.B3] },
  { id: 'elite_a', hp: 240, spd: 30, dmg: 13, r: 8, atkR: 20, atkCd: 2.3, gold: 12, elite: 1, sh: 'shadow_m', h: 20, deb: [C.R1, C.R2, C.SV] },
  { id: 'elite_b', hp: 240, spd: 30, dmg: 13, r: 8, atkR: 20, atkCd: 2.3, gold: 12, elite: 1, sh: 'shadow_m', h: 20, deb: [C.B0, C.B1, C.SV] },
  { id: 'boss', hp: 5000, spd: 24, dmg: 24, r: 14, atkR: 28, atkCd: 2.0, gold: 40, boss: 1, sh: 'shadow_xl', h: 34, deb: [C.D3, C.P1, C.OR] },
];
const T_ELITE_A = 5, T_ELITE_B = 6, T_BOSS = 7;

// absorbed abilities -> orbital auras
const AB = [
  { id: 'flame', name: '불꽃 오라', col: 'o' },
  { id: 'ice', name: '얼음 파편', col: 'c' },
  { id: 'bolt', name: '연쇄 번개', col: 'y' },
  { id: 'poison', name: '독안개', col: 'g' },
  { id: 'bone', name: '해골 포탑', col: 'w' },
  { id: 'void', name: '공허 흡인', col: 'p' },
];
// card text: max 2 lines, max 8 chars (47px) per line so it fits the 58px card
const AB_DESC = [['불꽃 3개가', '주위를 돈다'], ['얼음 파편 2개', '맞은 적 둔화'], ['적 3명에게 번개', '1.4초마다'], ['독 구름이', '적을 녹인다'], ['해골 포탑이', '자동 사격'], ['적을 끌어당겨', '한데 분쇄']];

// cores (passives, stack to 3)
const CORES = [
  { id: 'atk', name: '관통 참격', l: ['공격력 +8%', '중첩 3회'] },
  { id: 'mom', name: '운명 충전', l: ['최대 스핀 +1', '즉시 1회 충전'] },
  { id: 'echo', name: '메아리', l: ['슬롯 효과가', '절반 위력으로 반복'] },
  { id: 'vamp', name: '흡혈', l: ['처치할 때마다', '체력 2 회복'] },
  { id: 'crit', name: '운명의 눈', l: ['치명타 확률', '+10%'] },
  { id: 'ember', name: '잿불 질주', l: ['회피한 자리에', '불길이 남는다'] },
  { id: 'swift', name: '질풍', l: ['이동 속도', '+15%'] },
  { id: 'midas', name: '미다스', l: ['금화가', '점수로 바뀐다'] },
];
const CO_ATK = 0, CO_MOM = 1, CO_ECHO = 2, CO_VAMP = 3, CO_CRIT = 4, CO_EMBER = 5, CO_SWIFT = 6, CO_MIDAS = 7;
const ECHO_CH = [0, 0.4, 0.65, 0.9];

// waves (R7): continuous 20 s waves, no pause between them. w = type weights [goblin, bat, skeleton, slime, wraith],
// el = elites that join at the wave start, boss = the tyrant (wave 12 lasts until it falls)
const WAVES = [
  { w: [5, 3, 0, 0, 0] },
  { w: [5, 3, 3, 0, 0] },
  { w: [4, 3, 3, 3, 0] },
  { w: [4, 3, 3, 3, 2] },
  { w: [3, 3, 3, 3, 3] },
  { w: [3, 2, 2, 2, 2], el: [T_ELITE_A] },
  { w: [3, 3, 3, 3, 3] },
  { w: [2, 3, 3, 4, 3] },
  { w: [2, 3, 3, 3, 3], el: [T_ELITE_A] },
  { w: [2, 3, 3, 3, 4] },
  { w: [2, 3, 3, 3, 4], el: [T_ELITE_A, T_ELITE_B] },
  { w: [3, 3, 2, 2, 2], el: [T_ELITE_A], boss: 1 },
];
const WAVE_COUNT = WAVES.length;
const WAVE_T = 20;                                   // seconds per wave
// average enemy HP E(w) = 18 x 1.18^(w-1) (design 1-4); the slot unit U is that number
function waveHpM(w) { return Math.pow(1.18, w - 1) * (1 + HP_GROW * (w - 1)); }   // R7: enemies outgrow U by 9%/wave (U = unitHp)
function unitHp(w) { return 18 * Math.pow(1.18, (w | 0) - 1); }
function spawnRate(w) { return 0.75 + 0.1 * (w - 1); }   // R10: enemies per second (was 1.3 + 0.22/wave: too busy to follow)
// R10: a wave is a fixed number of enemies (the HUD counts them down); clearing it gives a 3 s breather
const WAVE_N = [8, 9, 10, 12, 14, 15, 18, 20, 22, 24, 26, 30];   // R10-2: gentler first rooms
function waveCap(w) { return Math.min(14, 5 + w); }       // enemies on the field at once
const WAVE_BREAK = 3;
// R10-3 final balance: one smooth curve (the old one jumped x2 between waves 6 and 7 — the wall). Tuned by bot runs (tests/r10c_sim.js).
const DMG_CURVE = [1, 0.521, 0.769, 0.93, 1.116, 1.314, 1.55, 1.786, 2.009, 2.158, 2.108, 2.046, 2.356];
// the tension director: from wave 3, damage taken leans on the HP you have (full HP x1.45 · half x1.0 · 20% x0.75),
// so a strong build still has to fight and a beaten one still has a chance — every run ends close
// the tyrant: its blow = 15% of the hero's max HP · it takes at most 6% of its HP per second (bursts beyond that at 5%)
// · healing is halved in its room · at 15% HP its last stand drives the hero to the brink (20% max HP; a shield soaks 10%)
let BOSS_SHIELD = 0.1, BOSS_LAST_AT = 0.15, BOSS_BRINK = 0.2, BOSS_LAST = 0.3, BOSS_FR = 0.15, BOSS_CAP = 0.06, BOSS_OVER = 0.05, BOSS_HEAL = 0.5;
let TENSION = [0.55, 0.9, 3, 1.45, 0.55, 0.9, 1.45];   // [base, slope, from wave, max] + the same three for the tyrant's room
function tensionMul(hpR, w) { if (w < TENSION[2]) return 1; const b = w >= 12 ? 4 : 0; return clamp(TENSION[b] + TENSION[b + 1] * hpR, 0.75, TENSION[b === 4 ? 6 : 3]); }
function waveDmgM(w) { return DMG_CURVE[clamp(w | 0, 1, 12)]; }
let HP_GROW = 0.09;
function waveSpdM(w) { return 1 + 0.02 * (w - 1); }

// R11 dash: no cooldown. Invulnerability of a lone dash, and the window in which a follow-up dash gets travel-only cover
const DASH_IF = 0.22, DASH_CHAIN = 0.8;
// R11 keeper: the plain bolt (x hero damage)
const KEEP_BOLT = 3.0, KEEP_ICPT = 3.2;

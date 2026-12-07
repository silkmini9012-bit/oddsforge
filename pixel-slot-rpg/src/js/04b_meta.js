/* ================================================================
   Meta (R6, save v2): permanent growth with four simple tracks
   - 운명검 (blade tier 1..5), 생명 단련 (+20 max HP / lv), 수호 각인 (-8% dmg taken / lv)
   - 유물 3종 (ore), 운명의 릴 3개 (one featured symbol + level per reel)
   plus codex, extraction/descent, offline refinery.
   ================================================================ */
const ST_FORGE = 5, ST_CODEX = 6, ST_DECIDE = 7, ST_DUMMY = 8; // 6/8 are legacy: they fall back to the forge
const META_KEY = 'fatefoundry.meta', META_V = 3;

// ---- blade tiers (index = tier) ----
// R16: one smooth curve (was 20/28/38/48/58 range and 30-200 deg arc: too short at tier 1, an automatic near-circle
// at tier 5). Higher tiers no longer widen the swing much; they make the dash strike (sk = x damage) stronger.
const BLADE = [null,
  { arc: 60, range: 34, hits: 2, proj: 0, sk: 3, hs: 0.05, kb: 18, col: C.L1, ring: 0, d: '60° 참격 · 강타 ×3' },
  { arc: 75, range: 36, hits: 2, proj: 0, sk: 3.5, hs: 0.06, kb: 22, col: C.L1, ring: C.L1, d: '75° 참격 · 강타 ×3.5' },
  { arc: 90, range: 38, hits: 3, proj: 1, sk: 4, hs: 0.07, kb: 28, col: C.YL, ring: C.YL, d: '검기 1개 · 강타 ×4' },
  { arc: 120, range: 40, hits: 4, proj: 2, sk: 4.5, hs: 0.08, kb: 34, col: C.OR, ring: C.OR, d: '검기 2개 · 강타 ×4.5' },
  { arc: 150, range: 44, hits: 5, proj: 3, sk: 5, hs: 0.05, kb: 40, col: C.V2, ring: C.V2, d: '검기 3개 · 강타 ×5' },
];
const BLADE_COST = [0, 0, 180, 900, 2200, 4500];
const SYM_COST = [150, 600, 1600, 3600];
const SYM_CAP0 = 3, SYM_CAP_MAX = 7;   // R19: 문양 연마 1..4 (cap 4..7)
const CLASS_BONUS = { wanderer: [0, 0], blademaster: [30, 4], warden: [15, 1], reaper: [45, 3], starseer: [0, -1] };

// ---- body tracks (souls) ----
const LIFE_COST = [40, 80, 140, 220, 320, 450, 600, 800];   // index = current level
const WARD_COST = [80, 180, 340, 560, 850];
const LIFE_MAX = LIFE_COST.length, WARD_MAX = WARD_COST.length;
function wardMul() { return Math.pow(bal().ward, MS.ward | 0); }

// ---- relics (ore) ----
const RELICS = [
  { id: 'fate', name: '운명의 손', icon: 'icon_star', max: 3, cost: [40, 120, 300], d: ['한 번 쓰러져도 체력 1로 버틴다', '부활 시 체력 20%', '부활 시 체력 40%'] },
  { id: 'breath', name: '마지막 숨결', icon: 'icon_heart', max: 3, cost: [30, 90, 240], d: ['체력 25% 아래 공격력 +20%', '체력 25% 아래 공격력 +35%', '체력 25% 아래 공격력 +50%'] },
  { id: 'furnace', name: '제련의 화로', icon: 'icon_gold', max: 3, cost: [30, 90, 270], d: ['쉬는 동안 시간당 광석 15', '쉬는 동안 시간당 광석 20', '쉬는 동안 시간당 광석 25'] },
];
const FATE_HP = [0, 0, 0.2, 0.4];
const BREATH_DMG = [1, 1.2, 1.35, 1.5];

// ---- fate reels: one featured symbol per reel, +6%p per level ----
const REEL_SYMS = [0, 1, 2, 3, 4, 5];           // 검 방패 해골 별 금화 공백
const REEL_SWAP = 60, REEL_UP = 120, REEL_MAX = 3;
const FEAT_BASE = 0.25, FEAT_STEP = 0.06;
const SYM_EFFECT = ['트리플: 칼날 폭풍 8방향', '트리플: 방어막과 충격파', '트리플: 흡수 폭발 · 체력 회복', '트리플: 전직 또는 운명 질주', '트리플: 영혼 대량 획득', '트리플: 작은 회복'];

// R21b: floor 2 was a copy of floor 1 (x1) while the hero walked in fully built. Now every floor is a real step up.
const DEPTH_HP = [1, 1, 3.5, 9, 20], DEPTH_DMG = [1, 1, 1.8, 2.8, 4.2];
// R17 endless: past floor 4 the floors keep getting harder (no cap)
function depthHp(d) { d = d || 1; return d <= 4 ? DEPTH_HP[d] : DEPTH_HP[4] * Math.pow(2, d - 4); }
function depthDmg(d) { d = d || 1; return d <= 4 ? DEPTH_DMG[d] : DEPTH_DMG[4] * Math.pow(1.4, d - 4); }
// the wave number the player sees: it never resets (floor 2 starts at wave 13)
function waveNo() { return (G.wave | 0) + ((G.depth || 1) - 1) * WAVE_COUNT; }
const DEPTH_MOD = ['', '', '가속된 적', '폭발하는 적', '심연의 적'];
function depthIdx(d) { return Math.min(4, d); }

// ---- codex ----
const FOE_NAMES = ['고블린', '박쥐', '해골 병사', '슬라임', '망령'];
const FOE_DESC = ['가장 흔한 졸개', '빠르게 날아든다', '단단한 근접 병사', '느리지만 질기다', '멀리서 불덩이를 쏜다'];
const VAR_NAMES = ['', '황금', '공허'];
const VAR_DESC = ['', '체력 3배 · 희귀 코어를 떨군다', '맥동하며 도박 보석을 떨군다'];
const CODEX = [];
for (let t = 0; t < 5; t++) for (let v = 0; v < 3; v++) CODEX.push({ k: 'foe_' + t + '_' + v, g: 0, t: t, v: v, n: (v ? VAR_NAMES[v] + ' ' : '') + FOE_NAMES[t], d: [FOE_DESC[t], v ? VAR_DESC[v] : '처치하면 영혼 1'] });
CODEX.push({ k: 'elite_5', g: 0, t: 5, v: 0, n: '붉은 정예', d: ['불꽃·번개·공허 오라', '처치하면 오라를 떨군다'] }, { k: 'elite_6', g: 0, t: 6, v: 0, n: '푸른 정예', d: ['얼음·독·해골 오라', '처치하면 오라를 떨군다'] });
CODEX.push({ k: 'boss', g: 0, t: 7, v: 0, n: '심연의 폭군', d: ['12웨이브마다 나타난다', '오래 끌면 격노한다'] }, { k: 'boss_deep', g: 0, t: 7, v: 0, n: '깊은 폭군', deep: 1, d: ['심연 2층 이하의 폭군', '쓰러뜨리면 히든 해금'] });
for (let i = 0; i < 6; i++) CODEX.push({ k: 'aura_' + i, g: 1, i: i, n: AB[i].name, d: AB_DESC[i] });
for (let i = 0; i < 8; i++) CODEX.push({ k: 'core_' + i, g: 2, i: i, n: CORES[i].name, d: CORES[i].l });
for (let i = 0; i < 5; i++) CODEX.push({ k: 'cls_' + CLASS_IDS[i], g: 3, c: CLASS_IDS[i], n: CLASSES[CLASS_IDS[i]].title, d: i ? CLASS_LINES[CLASS_IDS[i]].slice(0, 2) : ['모든 여정의 시작', '숙련을 채우면 전직'] });
// R20: 문양 조합 — three different symbols (0 검 1 방패 2 해골 3 별 4 금화), k = the sorted symbols
const COMBOS = [
  { s: [0, 1, 2], n: '철의 맹세', d: '주변 적 기절' },
  { s: [0, 1, 3], n: '수호검', d: '강타 + 보호막' },
  { s: [0, 1, 4], n: '용병 계약', d: '슬롯 게이지 ↑' },
  { s: [0, 2, 3], n: '망령의 칼', d: '해골 병사 ↑' },
  { s: [0, 2, 4], n: '흡혼', d: '처치마다 회복' },
  { s: [0, 3, 4], n: '행운의 칼날', d: '치명타 ↑' },
  { s: [1, 2, 3], n: '불사', d: '체력 회복' },
  { s: [1, 2, 4], n: '성채', d: '무적 + 보호막' },
  { s: [1, 3, 4], n: '축복', d: '다음 슬롯 위력 ↑' },
  { s: [2, 3, 4], n: '별빛 수확', d: '운명 칸 ↑' }];
const COMBO_SYM = ['검', '방패', '해골', '별', '금화'];
for (let i = 0; i < COMBOS.length; i++) { const c = COMBOS[i]; c.k = c.s.join(''); CODEX.push({ k: 'combo_' + i, g: 4, i: i, n: c.n, d: [c.s.map(function (x) { return COMBO_SYM[x]; }).join(' · '), c.d] }); }
const HIDDEN = [
  { id: 'gild', n: '황금손', base: 'wanderer', hint: '한 판에 금화 트리플 세 번', d: ['금화 트리플 세 번으로 해금', '운명이 금빛으로 갚는다'] },
  { id: 'voidr', n: '공허 사신', base: 'reaper', hint: '사신으로 더 깊이 내려가라', d: ['사신으로 심연 2층 도달', '공허를 걷는 낫'] },
  { id: 'breaker', n: '폭군 파괴자', base: 'blademaster', hint: '폭군에게는 더 깊은 모습이 있다', d: ['심연 2층 폭군 처치', '폭군을 끝내는 자'] },
];
const CODEX_TOTAL = CODEX.length + HIDDEN.length;

function defaultMeta() {
  return {
    v: META_V, souls: 0, ore: 0, blade: 1, life: 0, ward: 0, symc: 0, zoom: 1, bond: 0, secrets: {},
    relics: { fate: 0, breath: 0, furnace: 0 },
    reels: [{ s: 0, l: 0 }, { s: 0, l: 0 }, { s: 0, l: 0 }],
    codex: {}, hidden: { gild: 0, voidr: 0, breaker: 0 }, mythic: {},
    stats: { runs: 0, clears: 0, extracts: 0, deepest: 1, earned: 0, bestWave: 0 },
    lastSeen: 0,
    // v3 (R7): unlock tree progress, loot pity, daily challenge
    prog: { triples: 0, skullT: 0, coinT: 0, fevers: 0, bossKills: 0 },
    unl: {}, pityH: 0, pityL: 0, chestPity: 0, dailyDone: '',
    nem: null,   // R18 숙적 (filled and checked by NM())
    cnt: {}, ach: {}, achSeen: {}, title: '', q: null,   // R23 임무 (checked by questMeta())
    heard: {}, heardN: 0, lore: {},   // R24 동료 어록 (checked by loreMeta() once the banks are in)
    inv: [], eq: {}, stone: 0, uid: 1, gearSeen: {}, skills: {}, skEq: ['', '', '', ''], cls2: {},   // R27 gear / skills / 2nd class
    lastCurse: '',   // R26: the last run's curse (the next run never repeats it)
    recs: {}, recStreak: 0,   // R28: best per first class { wave, floor, kills }, extracts in a row
    hui: { sort: 'grade', exclUp: true },   // R29: the bag's sort and the 일괄 분해 '▲ 제외' toggle
    today: null,   // R25 { d: dayIndex, n: runs finished today, lose: falls since the last return }
  };
}
const V1_RELIC_COST = { whet: [20, 45, 90, 180, 360], heart: [20, 45, 90, 180, 360], coil: [40, 120], sieve: [30, 90, 270], socket: [60] };
function oreSpent(id, lv) { let n = 0; const c = V1_RELIC_COST[id] || []; for (let i = 0; i < lv && i < c.length; i++) n += c[i]; return n; }
// v1 (R4/R5: cell reels, 7 relics) -> v2. Nothing paid for is lost: removed relics are refunded as ore,
// iron heart becomes 생명 단련, each v1 reel becomes its strongest symbol with a level from its upgrades.
function migrateV1(raw, m) {
  const r = raw.relics || {};
  const heart = clamp(r.heart | 0, 0, 5);
  m.life = Math.min(LIFE_MAX, Math.ceil(heart / 2));
  m.relics.fate = clamp(r.fate | 0, 0, 1);
  m.relics.furnace = clamp(r.gear | 0, 0, 3);
  m.ore += oreSpent('whet', r.whet | 0) + oreSpent('coil', r.coil | 0) + oreSpent('sieve', r.sieve | 0) + oreSpent('socket', r.socket | 0) + (heart % 2 ? 20 : 0);
  if (Array.isArray(raw.reels) && raw.reels.length === 3) {
    m.reels = raw.reels.map(function (reel) {
      const w = [0, 0, 0, 0, 0, 0], ups = [0, 0, 0, 0, 0, 0];
      if (Array.isArray(reel)) for (const c of reel) { if (!c || !(c.s >= 0 && c.s < 5)) continue; const l = clamp(c.l | 0, 1, 5); w[c.s] += 1 + 0.35 * (l - 1); ups[c.s] += l - 1; }
      let best = 0; for (let s = 1; s < 5; s++) if (w[s] > w[best]) best = s;
      return { s: best, l: Math.min(REEL_MAX, ups[best]) };
    });
  }
}
function validReels(r) {
  if (!Array.isArray(r) || r.length !== 3) return false;
  for (const c of r) if (!c || typeof c !== 'object' || Array.isArray(c) || !(c.s >= 0 && c.s <= 5) || !(c.l >= 0 && c.l <= REEL_MAX)) return false;
  return true;
}
function migrateMeta(raw) {
  const d = defaultMeta();
  if (!raw || typeof raw !== 'object' || !raw.v) return d;   // v0 had no meta object
  const m = Object.assign(d, raw);
  m.relics = defaultMeta().relics;
  m.hidden = Object.assign(defaultMeta().hidden, raw.hidden || {});
  m.stats = Object.assign(defaultMeta().stats, raw.stats || {});
  m.codex = raw.codex && typeof raw.codex === 'object' ? raw.codex : {};
  m.mythic = raw.mythic && typeof raw.mythic === 'object' ? raw.mythic : {};
  m.souls = Math.max(0, fin(+m.souls, 0) | 0); m.ore = Math.max(0, fin(+m.ore, 0) | 0);
  m.blade = clamp(m.blade | 0, 1, 5);
  m.symc = clamp(raw.symc | 0, 0, SYM_CAP_MAX - SYM_CAP0);   // R19: 문양 연마
  m.zoom = clamp(raw.zoom === undefined ? 1 : raw.zoom | 0, 0, ZOOMS.length - 1);   // R21: 화면 크기
  m.bond = clamp(fin(+raw.bond, 0) | 0, 0, 999);   // R21: bond with the companion
  if (!m.secrets || typeof m.secrets !== 'object') m.secrets = {};   // R21: hidden gimmicks found
  if (raw.v === 1) { m.life = 0; m.ward = 0; m.reels = defaultMeta().reels; migrateV1(raw, m); }
  else {
    const r = raw.relics || {};
    for (const R of RELICS) m.relics[R.id] = clamp(r[R.id] | 0, 0, R.max);
    m.life = clamp(m.life | 0, 0, LIFE_MAX); m.ward = clamp(m.ward | 0, 0, WARD_MAX);
    if (!validReels(m.reels)) m.reels = defaultMeta().reels;
  }
  delete m.equip; delete m.dummy;
  // v2 -> v3: new fields only (nothing paid for changes)
  m.prog = Object.assign(defaultMeta().prog, raw.prog && typeof raw.prog === 'object' ? raw.prog : {});
  for (const k in m.prog) m.prog[k] = Math.max(0, fin(+m.prog[k], 0) | 0);
  m.unl = raw.unl && typeof raw.unl === 'object' && !Array.isArray(raw.unl) ? raw.unl : {};
  m.pityH = Math.max(0, raw.pityH | 0); m.pityL = Math.max(0, raw.pityL | 0); m.chestPity = Math.max(0, raw.chestPity | 0);
  m.dailyDone = typeof raw.dailyDone === 'string' ? raw.dailyDone : '';
  m.nem = raw.nem && typeof raw.nem === 'object' ? raw.nem : null;   // R18: checked by NM() on first use
  if (raw.v < 3) { if ((m.stats.runs | 0) >= 2) m.unl.chest = 1; if ((m.stats.bestWave | 0) >= 6) m.unl.daily = 1; for (const k in m.unl) m.unl[k] = 2; } // already earned: no first-time cut-in
  // R28: new fields only
  m.recs = raw.recs && typeof raw.recs === 'object' && !Array.isArray(raw.recs) ? raw.recs : {};
  for (const k in m.recs) { const R = m.recs[k]; if (!CLASSES[k] || !R || typeof R !== 'object') { delete m.recs[k]; continue; } m.recs[k] = { wave: Math.max(0, R.wave | 0), floor: Math.max(0, R.floor | 0), kills: Math.max(0, R.kills | 0) }; }
  m.recStreak = Math.max(0, raw.recStreak | 0);
  // R29: new field only
  { const H = raw.hui && typeof raw.hui === 'object' && !Array.isArray(raw.hui) ? raw.hui : {}; m.hui = { sort: ['grade', 'score', 'new', 'slot'].indexOf(H.sort) >= 0 ? H.sort : 'grade', exclUp: H.exclUp === undefined ? true : !!H.exclUp }; }
  m.v = META_V;
  return m;
}
function loadMeta() {
  let raw = null, txt = null;
  try { txt = localStorage.getItem(META_KEY); raw = txt ? JSON.parse(txt) : null; } catch (e) { try { if (txt) localStorage.setItem(META_KEY + '.bak', txt); } catch (e2) { /* ignore */ } raw = null; }
  const m = migrateMeta(raw);
  GEAR_OLD_SAVE = !!raw && !m.st30;   // R30: an older save gets the starter kit once (empty slots only)
  return m;
}
let MS = loadMeta();
BATTLE_ZOOM = ZOOMS[MS.zoom | 0] || 1.15;   // R21
function saveMeta() { MS.lastSeen = Date.now(); lsSet(META_KEY, MS); }
function codexHas(k) { return !!MS.codex[k]; }
function codexCount() { let n = 0; for (const c of CODEX) if (MS.codex[c.k]) n++; for (const h of HIDDEN) if (MS.hidden[h.id]) n++; return n; }
function codexPct() { return Math.round(codexCount() / CODEX_TOTAL * 100); }
function codexAdd(k, label) {
  if (MS.codex[k]) return;
  MS.codex[k] = 1;
  if (G.state === ST_FORGE || G.state === ST_CODEX) toast('도감 등록 · ' + label, 'c', 'icon_gem');   // R10: no codex toasts in battle (the result screen lists them)
  saveMeta();
}
function unlockHidden(id) {
  if (MS.hidden[id]) return;
  MS.hidden[id] = 1;
  const h = HIDDEN.find(function (x) { return x.id === id; });
  banner('히든 해금', 'p', h.n, 'y', 2.2, 'icon_star');
  sfx('evolve');
  saveMeta();
}

/* ---------------- run-side state ---------------- */
function metaResetRun() {
  G.depth = 1; G.souls = 0; G.oreRun = 0; G.fateUsed = false; G.fateAlign = 0; G.slowT = 0;
  G.noHitT = 0; G.lowT = 0; G.ease = false; G.pressWave = 0; G.lastHit = 'swarm'; G.coinTriples = 0; G.heartT = 0;
  G.descended = false; G.summary = null; G.extracted = false; G.dec = null; G.clearHp = -1; G.prevBest = MS.stats.bestWave | 0;
  G.recF0 = MS.stats.deepest | 0; G.recW0 = MS.stats.bestWave | 0; G.recFDone = false; G.recWDone = false;   // R24: the records to beat this run
  G.daily = G.dailyNext || null; G.dailyNext = null; G.newUnl = null; G.progLines = null;
  H.mhp = heroMaxHpBase(H.cls); H.hp = H.mhp;
  G.sf = 1; G.asc = 0; G.rush = false; G.rushN = 0; G.rushEnd = null; G.rushMsg = '';   // R30.1 (set for real at the end of resetRun)
  G.lastSrc = null; nemRunStart();   // R18: the nemeses you left alone grew
}
function heroMaxHpBase(cls) { return Math.round(gHp(CLASSES[cls].hp * bal().hp + bal().life * (MS.life | 0))) + gearHp() + (G.funHp | 0); }   // R27: weaker start, gear
function bladeT() { return clamp(MS.blade | 0, 1, 5); }
function heroArc() { return BLADE[bladeT()].arc + (CLASS_BONUS[H.cls] || [0, 0])[0]; }
function heroRange() { return BLADE[bladeT()].range + (CLASS_BONUS[H.cls] || [0, 0])[1]; }
function metaDmgMult() { return lastStand() ? BREATH_DMG[MS.relics.breath | 0] : 1; }
function lastStand() { return H.hp > 0 && H.hp < H.mhp * 0.25 && G.state === ST_RUN; }
function soulMul() { return Math.pow(2, G.depth - 1); }
function addSouls(n) { G.souls += n; }

// called from killEnemy
function metaOnKill(e) {
  const d = e.def;
  const s = d.boss ? 60 : d.elite ? 15 : e.vr ? 5 : 1;
  addSouls(s * soulMul());
  if (d.elite) G.oreRun += 2;
  if (d.boss) G.oreRun += 15 * G.depth;
  if (d.boss) {
    G.clearHp = H.hp / H.mhp;
    ascOnBoss();                                  // R30.1: the grade record of this class
    codexAdd('boss', '심연의 폭군');
    if (G.depth >= 2) { codexAdd('boss_deep', '깊은 폭군'); unlockHidden('breaker'); }
  } else if (d.elite) codexAdd('elite_' + e.t, e.t === T_ELITE_A ? '붉은 정예' : '푸른 정예');
  else codexAdd('foe_' + e.t + '_' + e.vr, (e.vr ? VAR_NAMES[e.vr] + ' ' : '') + FOE_NAMES[e.t]);
}

/* ---------------- fate reels ---------------- */
function reelP(k, s) { const R = MS.reels[k]; const f = FEAT_BASE + FEAT_STEP * R.l; return s === R.s ? f : (1 - f) / 5; }
function rollReel(k) { let x = Math.random(); for (let s = 0; s < 6; s++) { x -= reelP(k, s); if (x < 0) return s; } return 5; }
const COPY1 = 0.3, COPY2 = 0.25;   // reels lean toward matching (luck-first slot)
// fills SLOT.res; forceTriple picks the symbol most featured on the reels
function metaRoll(forceTriple) {
  const r = SLOT.res;
  if (forceTriple) {
    let best = 0, bw = -1;
    for (let s = 0; s < 5; s++) { const w = reelP(0, s) * reelP(1, s) * reelP(2, s) * (0.6 + Math.random() * 0.8); if (w > bw) { bw = w; best = s; } }
    r[0] = r[1] = r[2] = best;
    return;
  }
  r[0] = rollReel(0);
  r[1] = Math.random() < COPY1 ? r[0] : rollReel(1);
  r[2] = (r[0] === r[1] && Math.random() < COPY2) ? r[0] : rollReel(2);
}
// exact chance of a non-blank triple per spin (pity excluded)
function tripleChance() {
  let t = 0;
  for (let s = 0; s < 5; s++) t += reelP(0, s) * (COPY1 + (1 - COPY1) * reelP(1, s)) * (COPY2 + (1 - COPY2) * reelP(2, s));
  return t;
}
function oddsTable() { return { any: tripleChance() }; }

/* ---------------- last stand / pressure / fate ---------------- */
function metaUpdateRun(dt) {
  const T = bladeT();
  if (T >= 2 && H.st !== H_DEAD) { G.glowAcc = (G.glowAcc || 0) + dt * (T - 1) * 2; while (G.glowAcc >= 1) { G.glowAcc -= 1; particle(H.x + H.face * 5 + rnd(-2, 2), H.y - 9 + rnd(-2, 2), rnd(-6, 6), rnd(-18, -6), 0, 0.4, BLADE[T].col, 1); } }
  if (lastStand() && (MS.relics.breath | 0) && COMP.on && sitReady('breath_on')) sayKey('breath_on', { p: Math.round((BREATH_DMG[MS.relics.breath | 0] - 1) * 100) }, 'cheer');   // R24 (once a run: cap)
  if (lastStand()) { G.heartT -= dt; if (G.heartT <= 0) { G.heartT = 0.8; sfx('heart'); } } else G.heartT = 0;
  if (G.state === ST_RUN && H.st !== H_DEAD) {
    G.noHitT += dt;
    if (G.noHitT >= 45 && G.pressWave !== G.wave + G.depth * 100 && G.wave < WAVE_COUNT) {
      G.pressWave = G.wave + G.depth * 100; G.noHitT = 0;
      const q = TMPQ; edgePoint(q);
      const e = spawnEnemy(Math.random() < 0.5 ? T_ELITE_A : T_ELITE_B, q.x, q.y, 0);
      if (e) { banner('압박 상승', 'r', '오래 안 맞아서 정예가 합류합니다', 'w', 1.6, 'icon_kills'); sayKey('press', null, 'worry'); }
    }
    if (H.hp < H.mhp * 0.15) G.lowT += dt; else G.lowT = 0;
    G.ease = G.lowT >= 20;
  }
}
const TMPQ = { t: 0, x: 0, y: 0, vr: 0 };
function tryFateIntervention() {
  if (!MS.relics.fate || G.fateUsed) return false;
  G.fateUsed = true;
  H.hp = Math.max(1, Math.round(H.mhp * FATE_HP[MS.relics.fate])); H.iT = 1.6; G.slowT = 1.5;
  G.flashFull = true; flash(C.CR, 0.7); shake(0.9); sfx('fate');
  banner('운명 개입', 'y', '한 번 더', 'w', 1.6, 'icon_star');
  sayKey('revive', { p: Math.round(H.hp / H.mhp * 100) }, 'worry');   // R24
  ring(H.x, H.y - 6, 4, 120, 0.6, C.CR, 0);
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i]; if (!e.on || e.st === E_DIE) continue;
    const dx = e.x - H.x, dy = e.y - H.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    e.kx += dx / l * (e.def.boss ? 30 : 260); e.ky += dy / l * (e.def.boss ? 30 : 260);
  }
  for (let k = 0; k < 40; k++) particle(rnd(0, VW), rnd(ARENA_TOP, ARENA_BOT), rnd(-200, 200), rnd(-30, 30), 0, 0.4, C.CR, 2);
  return true;
}
function metaOnBossHit(e) {
  if (e.def.boss && !e.fateA && e.hp > 0 && e.hp <= e.mhp * 0.2) {
    e.fateA = true; G.fateAlign = 1;
    banner('운명 정렬', 'y', '다음 스핀은 트리플', 'w', 1.4, 'icon_star');
    if (SLOT.mom <= 0) { SLOT.mom = 1; SLOT.gauge = 0; }
  }
}

/* ---------------- combat power (전투력) ---------------- */
const BLADE_OFF = [0, 1, 1.6, 2.6, 4.2, 6.5];
function metaPowerOf(m) {
  const off = BLADE_OFF[clamp(m.blade | 0, 1, 5)] * (1 + 0.08 * (m.relics.breath | 0)) * (1 + 0.06 * (m.symc | 0));
  const def = (100 + 20 * (m.life | 0)) / 100 / Math.pow(0.92, m.ward | 0) * (1 + 0.06 * (m.relics.fate | 0));
  return Math.round(100 * off * def);
}
function metaPower() { return metaPowerOf(MS); }

/* ---------------- run end: death summary / extraction / descent ---------------- */
function needTier(w) { return G.depth >= 2 ? 4 : w >= 10 ? 4 : w >= 7 ? 3 : w >= 4 ? 2 : 1; }
// one line: "6웨이브 정예 — 운명검 3단계나 방패 트리플이 필요했습니다."
function deathAdvice() {
  const w = G.wave, nt = needTier(w), t = bladeT();
  const who = G.lastHit === 'boss' ? '폭군' : G.lastHit === 'elite' ? '정예' : G.lastHit === 'ranged' ? '망령의 불덩이' : '몰려드는 적';
  const head = waveNo() + '웨이브 ' + who;
  let need, tab = 1;
  if (t < nt && t < 5) need = '운명검 ' + (t + 1) + '단계나 방패 트리플이';
  else if (G.lastHit === 'elite' || G.lastHit === 'boss') {
    if (!MS.relics.fate) need = '운명의 손 각인 유물이나 해골 트리플이';
    else if (MS.life < LIFE_MAX) need = '생명 단련 ' + (MS.life + 1) + '단계나 해골 트리플이';
    else need = '수호 각인이나 방패 트리플이';
  } else if (G.lastHit === 'ranged') need = (MS.ward < WARD_MAX ? '수호 각인 ' + (MS.ward + 1) + '단계나 ' : '') + '대시 회피가';
  else if (t < 5) need = '운명검 ' + (t + 1) + '단계나 검 트리플이';
  else { need = '검 릴 강화가'; tab = 2; }
  return { head: head, need: need, text: head + ' — ' + need + ' 필요했습니다.', tab: tab };
}
function bankRun(extracted) {
  const st0 = MS.stone | 0;
  gearRunEnd();
  ascBankStones(st0);   // R30.1: 강화석 +6% a grade   // R27: the run's gear and skill books go into the bag
  const before = UNLOCKS.map(function (u) { return u.cur(); });   // R7 unlock progress is measured from before this run counted
  let kept;
  if (extracted) kept = Math.round(G.souls * (1 + 0.1 * G.depth));
  else if (!G.descended) kept = G.souls;                               // the shallows are safe
  else kept = Math.round(G.souls * 0.35);
  kept = Math.round(kept * gSoul());   // R27: 영혼 획득
  kept = ascBankSouls(kept);           // R30.1: +6% a grade
  const ore = G.oreRun;
  MS.souls += kept; MS.ore += ore;
  MS.stats.runs++; MS.stats.earned += kept; cntAdd('run', 1); achCheck('deep');
  if (extracted) { MS.stats.extracts++; MS.stats.clears++; }
  MS.stats.deepest = Math.max(MS.stats.deepest, G.depth);
  const reach = G.wave + (G.depth - 1) * WAVE_COUNT;
  const newRec = reach > (MS.stats.bestWave | 0);
  if (newRec) MS.stats.bestWave = reach;
  if (G.coinTriples >= 3) unlockHidden('gild');
  // R7 unlock tree progress
  const P = MS.prog;
  P.triples += G.stats.triples | 0; P.skullT += G.stats.skullT | 0; P.coinT += G.coinTriples | 0; P.fevers += G.stats.fevers | 0;
  if (G.clearHp >= 0 || extracted) P.bossKills++;
  let dailyBonus = 0;
  if (G.daily && MS.dailyDone !== todayKey()) { MS.dailyDone = todayKey(); dailyBonus = kept; MS.souls += kept; }
  if (G.daily) restoreRandom();
  G.progLines = [];
  G.newUnl = null;
  for (let i = 0; i < UNLOCKS.length; i++) {
    const u = UNLOCKS[i], b = before[i], a = u.cur();
    if (MS.unl[u.id]) continue;
    if (a > b && G.progLines.length < 2) G.progLines.push({ i: i, b: Math.min(b, u.need), a: Math.min(a, u.need) });
    if (a >= u.need && u.ready) { MS.unl[u.id] = 1; if (!G.newUnl) G.newUnl = u; }
  }
  if (!G.progLines.length) { const nu = nextUnlock(); if (nu) { const i = UNLOCKS.indexOf(nu); G.progLines.push({ i: i, b: Math.min(nu.cur(), nu.need), a: Math.min(nu.cur(), nu.need) }); } }
  G.summary = { earned: G.souls, kept: kept, lost: G.souls - kept, ore: ore, newRec: newRec, adv: extracted ? null : deathAdvice(), daily: dailyBonus };
  exitNote(extracted, newRec);   // R25: 오늘 n번째 판 + the run's title
  recNote(extracted, reach);   // R28: the class board, extracts in a row
  resVoice(extracted);   // R28: the keeper's line under the result title
  saveMeta();
}
function recNote(extracted, reach) {
  if (!MS.recs || typeof MS.recs !== 'object') MS.recs = {};
  const c = H.cls in CLASSES ? H.cls : 'wanderer', R = MS.recs[c] || (MS.recs[c] = { wave: 0, floor: 0, kills: 0 });
  R.wave = Math.max(R.wave | 0, reach); R.floor = Math.max(R.floor | 0, G.depth || 1); R.kills = Math.max(R.kills | 0, G.kills | 0);
  MS.recStreak = extracted ? (MS.recStreak | 0) + 1 : 0;
}

/* ---------------- R7 unlock tree (10 nodes; 1 and 2 are playable in this build) ---------------- */
const UNLOCKS = [
  { id: 'chest', n: '유물 상자 뽑기', c: '출정 2회 마치기', need: 2, cur: function () { return MS.stats.runs | 0; }, ready: true, ico: 'icon_gem', go: 1, d: '광석 100으로 상자를 열어 영혼과 유물을 얻습니다' },
  { id: 'daily', n: '일일 도전', c: '6웨이브 돌파', need: 6, cur: function () { return MS.stats.bestWave | 0; }, ready: true, ico: 'icon_star', go: 4, d: '하루 한 번, 오늘의 규칙으로 영혼 2배' },
  { id: 'knight', n: '소환수 · 해골 기사', c: '해골 트리플 누적', need: 10, cur: function () { return MS.prog.skullT | 0; }, ico: 'icon_kills' },
  { id: 'forge', n: '각인석 합성', c: '트리플 누적', need: 40, cur: function () { return MS.prog.triples | 0; }, ico: 'icon_mom' },
  { id: 'rush', n: '보스 러시', c: '폭군 처치', need: 1, cur: function () { return MS.prog.bossKills | 0; }, ico: 'icon_kills' },
  { id: 'toad', n: '소환수 · 황금 두꺼비', c: '금화 트리플 누적', need: 15, cur: function () { return MS.prog.coinT | 0; }, ico: 'icon_gold' },
  { id: 'wake1', n: '릴 각성 1', c: '트리플 누적', need: 60, cur: function () { return MS.prog.triples | 0; }, ico: 'icon_star', ready: true, d: '모든 릴 효과 +10% · 변신 연출과 함께 각성' },
  { id: 'abyss', n: '무한 심연', c: '폭군 처치', need: 3, cur: function () { return MS.prog.bossKills | 0; }, ico: 'icon_kills' },
  { id: 'spirit', n: '소환수 · 별의 정령', c: '피버 누적', need: 10, cur: function () { return MS.prog.fevers | 0; }, ico: 'icon_star' },
  { id: 'wake2', n: '릴 각성 2', c: '트리플 누적', need: 150, cur: function () { return MS.prog.triples | 0; }, ico: 'icon_star', ready: true, d: '모든 릴 효과 +10% 추가 · 2단계 각성' },
];
function nextUnlock() {
  let best = null, bp = -1;
  for (const u of UNLOCKS) { if (MS.unl[u.id]) continue; const p = Math.min(1, u.cur() / u.need) + (u.ready ? 1 : 0); if (p > bp) { bp = p; best = u; } }
  return best;
}
function unlocked(id) { return !!MS.unl[id]; }
// meta chest (node 1): ore 100 -> graded souls; hero+ also gives a free relic level; legend guaranteed every 50
const CHEST_COST = 100, CHEST_SOULS = [60, 120, 250, 500, 1000, 2500];
function chestPull() {
  if (!unlocked('chest')) return false;
  if (MS.ore < CHEST_COST) { toast('광석 ' + (CHEST_COST - MS.ore) + ' 부족', 'r'); sfx('miss'); return false; }
  MS.ore -= CHEST_COST; MS.chestPity = (MS.chestPity | 0) + 1;
  let g = 0, x = Math.random();
  for (let i = 0; i < 6; i++) { x -= GRADE_P[i]; if (x < 0) { g = i; break; } }
  if (MS.chestPity >= 50 && g < 4) g = 4;
  if (g >= 4) MS.chestPity = 0;
  MS.souls += CHEST_SOULS[g];
  let extra = '';
  if (g >= 3) { const R = RELICS.find(function (r) { return MS.relics[r.id] < r.max; }); if (R) { MS.relics[R.id]++; extra = ' · ' + R.name + ' +1'; } }
  saveMeta(); uiDirty();
  // R25: the souls are banked now; the grade shows at its reveal (revealFx), '여는 중…' until then
  const cr = { g: g, t: 0, s: GRADES[g].n + ' 상자 · 영혼 +' + CHEST_SOULS[g] + extra, wait: true };
  UI.chestRes = cr;
  revealFx(g, 'fchest', { onReveal: function () { cr.wait = false; uiDirty(); uiFlash('chest'); } });
  return g;
}
// daily challenge (node 2): one rule per day, seeded run, first clear of the day doubles the souls
const DAILY = [
  { id: 0, n: '공백 없는 릴', d: '릴에 공백이 없다 · 적 체력 1.5배' },
  { id: 1, n: '황금의 날', d: '금화 3배 · 전리품 자주 · 적 피해 1.3배' },
  { id: 2, n: '광폭', d: '적이 25% 빠르다 · 스핀 게이지 1.3배' },
];
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function dayIndex() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000); }
function dailyRule() { return DAILY[dayIndex() % DAILY.length]; }
let _rnd0 = null;
function seededRandom(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function restoreRandom() { if (_rnd0) { Math.random = _rnd0; _rnd0 = null; } }
function startDaily() {
  if (!unlocked('daily')) return false;
  restoreRandom(); _rnd0 = Math.random; Math.random = seededRandom(dayIndex() * 7919 + 13);
  G.dailyNext = dailyRule();
  resetRun();
  banner('일일 도전', 'y', G.daily.n, 'w', 1.8, 'icon_star');
  return true;
}
function openDecide() {
  G.state = ST_DECIDE; G.decT = 0; if (!(G.clearHp >= 0)) G.clearHp = H.hp / H.mhp;
  clearPool(PROJ);
  const bank = Math.round(G.souls * (1 + 0.1 * G.depth));
  const keep = Math.round(G.souls * 0.35);
  G.dec = { bank: bank, keep: keep };
  decideVoice();   // R28
  musicSet(true, false);
  hint('decide');
}
function doExtract() {
  if (G.state !== ST_DECIDE) return false;
  bankRun(true);
  revCancel();   // R25
  curseClear();   // R26
  G.extracted = true;
  G.state = ST_GAMEOVER; G.goT = 0; G.victory = true;
  G.banner.t = 99;   // R25
  const cur = { wave: G.wave, kills: G.kills, gold: G.gold, score: G.score, cls: H.cls, win: true };
  if (!G.best || cur.score > G.best.score) { G.best = cur; G.newBest = true; lsSet('fatefoundry.best', cur); }
  sfx('jackpot');
  return true;
}
// R17 endless: the tyrant falls -> straight down to a new floor (a new map), the waves keep counting. The run ends only when the hero falls.
function nextFloor() {
  if (G.state !== ST_RUN) return false;
  revFlush();   // R25
  G.depth++;
  MS.stats.deepest = Math.max(MS.stats.deepest, G.depth); MS.stats.clears++;
  if (H.cls === 'reaper') unlockHidden('voidr');
  clearPool(ENEMIES); clearPool(PROJ); clearPool(ORBS); clearPool(HAZ); G.bossRef = null; G.victoryT = 0; G.bossDie = 0; G.clearHp = -1;
  const rr = G.rr; worldReset(); G.rr = rr;     // a new map; the smith's run relics stay
  const cage = OBJ.find(function (o) { return o.k === 'cage'; });
  if (cage && (COMP.on || KEEP.st !== 'alone')) OBJ.splice(OBJ.indexOf(cage), 1); else KEEP.cage = cage || null;
  msgReset(); G.banner.t = 99; G.toast.t = 99; G.noHitT = 0; G.lowT = 0;   // the old floor's messages and timers do not follow you down
  H.x = arenaCX(); H.y = arenaCY() + 20; camSnap();
  if (COMP.on) { COMP.x = H.x - 14; COMP.y = H.y + 4; }
  healHero(H.mhp * 0.5, true);
  lifeFloor();   // R22
  cntAdd('floor', 1); achCheck('deep');   // R23
  startWave(1); G.spawnT = 2;
  banner('심연 ' + G.depth + '층', 'r', waveNo() + ' 웨이브 · ' + (DEPTH_MOD[depthIdx(G.depth)] || '더 강한 적'), 'w', 1.8, 'icon_kills');
  sfx('boss'); shake(0.5);
  saveMeta();
  return true;
}
function doDescend() {
  if (G.state !== ST_DECIDE) return false;
  G.depth++; G.descended = true;
  MS.stats.deepest = Math.max(MS.stats.deepest, G.depth);
  if (H.cls === 'reaper') unlockHidden('voidr');
  clearPool(ENEMIES); clearPool(PROJ); clearPool(ORBS); G.bossRef = null; G.victoryT = 0; G.bossDie = 0;
  healHero(H.mhp * 0.5, true);
  lifeFloor();   // R22
  cntAdd('floor', 1); achCheck('deep');   // R23
  startWave(8);
  G.state = ST_RUN; G.spawnT = 2;
  banner('심연 ' + G.depth + '층', 'r', DEPTH_MOD[depthIdx(G.depth)], 'w', 1.8, 'icon_kills');
  sfx('boss'); shake(0.5);
  saveMeta();
  return true;
}

/* ---------------- offline refinery ---------------- */
function refineRate() { return 10 + 5 * MS.relics.furnace; }
function refineCapH() { return 10 + 2 * MS.relics.furnace; }
function computeOffline(now) {
  if (!MS.lastSeen) return null;
  const ms = Math.max(0, now - MS.lastSeen);
  if (ms < 5 * 60 * 1000) return null;
  const h = Math.min(refineCapH(), ms / 3600000);
  const ore = Math.floor(h * refineRate());
  return ore > 0 ? { mins: Math.round(ms / 60000), capped: ms / 3600000 > refineCapH(), ore: ore } : null;
}
G.offline = computeOffline(Date.now());
function claimOffline() {
  if (!G.offline) return false;
  MS.ore += G.offline.ore;
  toast('광석 +' + G.offline.ore + ' 수령', 'y', 'icon_gold');
  G.offline = null; sfx('coin'); sfx('buy');
  saveMeta(); uiDirty();
  return true;
}
setInterval(function () { if (!G.offline) { MS.lastSeen = Date.now(); lsSet(META_KEY, MS); } }, 30000);
window.addEventListener('pagehide', function () { if (!G.offline) saveMeta(); });
document.addEventListener('visibilitychange', function () { if (document.hidden && !G.offline) saveMeta(); });

/* ---------------- upgrades (탭2 강화 / 탭3 운명의 릴) ---------------- */
// every option: {id, name, lv, max, cost, cur ('S' souls / 'O' ore), apply()}
function upOptions() {
  const o = [];
  const t = bladeT();
  o.push({ id: 'blade', name: '운명검', lv: t, max: 5, cost: t < 5 ? BLADE_COST[t + 1] : 0, cur: 'S', apply: function () { MS.blade = t + 1; } });
  const sc = MS.symc | 0;   // R19: 문양 연마 lifts every symbol's top level (3 -> 7)
  o.push({ id: 'sym', name: '문양 연마', lv: sc, max: SYM_CAP_MAX - SYM_CAP0, cost: SYM_COST[sc] || 0, cur: 'S', apply: function () { MS.symc = sc + 1; } });
  o.push({ id: 'life', name: '생명', lv: MS.life, max: LIFE_MAX, cost: LIFE_COST[MS.life] || 0, cur: 'S', apply: function () { MS.life++; } });
  o.push({ id: 'ward', name: '수호', lv: MS.ward, max: WARD_MAX, cost: WARD_COST[MS.ward] || 0, cur: 'S', apply: function () { MS.ward++; } });
  for (const R of RELICS) { const lv = MS.relics[R.id]; o.push({ id: R.id, name: R.name, lv: lv, max: R.max, cost: R.cost[lv] || 0, cur: 'O', apply: function () { MS.relics[R.id] = lv + 1; } }); }
  for (const op of o) op.cost = Math.round(op.cost * (op.cur === 'S' ? bal().cost : bal().ore));   // R27: growth costs more
  return o;
}
function canPay(op) { return op.lv < op.max && (op.cur === 'S' ? MS.souls : MS.ore) >= op.cost; }
function pay(op) { if (op.cur === 'S') MS.souls -= op.cost; else MS.ore -= op.cost; }
// value of a purchase: combat power gained per soul (ore counts 3 souls); relics without power get a floor
function upValue(op) {
  const m = JSON.parse(JSON.stringify(MS)); const save = MS; MS = m; op.apply(); const p1 = metaPowerOf(m); MS = save;
  const gain = Math.max(p1 - metaPower(), op.id === 'furnace' ? 8 : 4);
  return gain / (op.cost * (op.cur === 'O' ? 3 : 1));
}
function upgradeLabel(op, before) {
  if (op.id === 'blade') return '운명검 ' + (before + 1) + '단계';
  if (op.id === 'life') return '생명 단련 ' + (before + 1) + '단계';
  if (op.id === 'ward') return '수호 각인 ' + (before + 1) + '단계';
  return op.name + ' ' + (before + 1) + '단계';
}
function buyUpgrade(id, quiet) {
  const op = upOptions().find(function (x) { return x.id === id; });
  if (!op) return false;
  if (op.lv >= op.max) { if (!quiet) toast('이미 최고 단계', 'd'); return false; }
  if (!canPay(op)) { if (!quiet) { toast((op.cur === 'S' ? '영혼 ' : '광석 ') + (op.cost - (op.cur === 'S' ? MS.souls : MS.ore)) + ' 부족', 'r'); sfx('miss'); } return false; }
  const before = op.lv;
  pay(op); op.apply(); saveMeta(); sfx('buy');
  if (!quiet) { toast(upgradeLabel(op, before) + '!', 'y', 'icon_star'); uiFlash(id); }
  uiDirty();
  return { id: id, from: before, to: before + 1 };
}
function bestUpgrade() {
  let best = null, bv = -1;
  for (const op of upOptions()) { if (!canPay(op)) continue; const v = upValue(op); if (v > bv) { bv = v; best = op; } }
  return best;
}
function buyBest() { // [한 번에 강화] — R29: one summary toast (what, from → to, what it cost)
  const op = bestUpgrade();
  if (!op) { toast('살 수 있는 강화가 없습니다', 'd'); sfx('miss'); return false; }
  const cost = op.cost, cur = op.cur, r = buyUpgrade(op.id, true);
  if (r) { toast('한 번에 강화 · ' + UP_SHORT[r.id] + ' ' + r.from + '→' + r.to + ' · ' + (cur === 'S' ? '영혼' : '광석') + ' -' + fmt(cost), 'y', 'icon_star'); uiFlash(r.id); }
  return r;
}
const UP_SHORT = { sym: '문양', blade: '운명검', life: '생명', ward: '수호', fate: '운명의 손', breath: '숨결', furnace: '화로' };
function buyAll() { // [전부 강화]
  const from = {}, to = {};
  for (let guard = 0; guard < 60; guard++) {
    const op = bestUpgrade(); if (!op) break;
    const r = buyUpgrade(op.id, true); if (!r) break;
    if (!(r.id in from)) from[r.id] = r.from;
    to[r.id] = r.to;
  }
  const keys = Object.keys(to);
  if (!keys.length) { toast('살 수 있는 강화가 없습니다', 'd'); sfx('miss'); return ''; }
  const s = keys.map(function (k) { return UP_SHORT[k] + ' ' + from[k] + '→' + to[k]; }).join(', ');
  toast(s, 'y', 'icon_star'); uiFlash('all');
  return s;
}
function reelSwap(k, s) {
  const R = MS.reels[k]; if (!R || !(s >= 0 && s <= 5)) return false;
  if (R.s === s) return true;
  if (MS.souls < REEL_SWAP) { toast('영혼 ' + (REEL_SWAP - MS.souls) + ' 부족', 'r'); sfx('miss'); return false; }
  MS.souls -= REEL_SWAP; R.s = s; saveMeta(); sfx('buy');
  toast((k + 1) + '번 릴 · ' + SYM_NAMES[s] + ' 각인', 'y', 'icon_star'); uiDirty();
  return true;
}
function reelUp(k) {
  const R = MS.reels[k]; if (!R) return false;
  if (R.l >= REEL_MAX) { toast('이미 최고 단계', 'd'); return false; }
  if (MS.souls < REEL_UP) { toast('영혼 ' + (REEL_UP - MS.souls) + ' 부족', 'r'); sfx('miss'); return false; }
  MS.souls -= REEL_UP; R.l++; saveMeta(); sfx('buy');
  toast((k + 1) + '번 릴 ' + SYM_NAMES[R.s] + ' 확률 ' + Math.round(reelP(k, R.s) * 100) + '%', 'y', 'icon_star'); uiDirty();
  return true;
}

function enterForge() {
  restoreRandom();
  revFlush();   // R25
  curseClear();   // R26
  G.state = ST_FORGE; G.paused = false; TUT.on = false; tfReset(); COMP.on = false;
  KB.goDone = false;   // R28: the 출정 tab picks its line again
  G.runEq = null; G.lootMom = []; G.pills = []; gearStarter();   // R30
  clearPool(ENEMIES); clearPool(PROJ); clearPool(PARTS); clearPool(NUMS); clearPool(ORBS); clearPool(FX); clearPool(RINGS);
  musicSet(false, false);
  uiDirty();
}
function startRunFromForge() { resetRun(); }

// states entered without their data (forced from the console / a stale save) fall back to the forge
function metaStateGuard() {
  if ((G.state === ST_DECIDE && !G.dec) || G.state === ST_DUMMY || G.state === ST_CODEX) enterForge();
  else if (G.state === ST_EVOLVE && (!G.evo || !CLASSES[G.evo.cls])) G.state = ST_RUN;
  else if (G.state === ST_GAMEOVER && !G.summary && !G.victory) { G.summary = { earned: G.souls | 0, kept: G.souls | 0, lost: 0, ore: 0, newRec: false, adv: deathAdvice() }; }
}

/* ================================================================
   R4 meta: permanent save, forged reels, blade tiers, relics, codex,
   extraction/descent, last stand, pressure, offline refinery, dummy room.
   (numbers: META_DESIGN.md)
   ================================================================ */
const ST_FORGE = 5, ST_CODEX = 6, ST_DECIDE = 7, ST_DUMMY = 8;
const META_KEY = 'fatefoundry.meta', META_V = 1;

// ---- blade tiers (index = tier) ----
const BLADE = [null,
  { arc: 30, range: 20, hits: 1, proj: 0, hs: 0.05, kb: 18, col: C.L1, ring: 0 },
  { arc: 45, range: 28, hits: 2, proj: 0, hs: 0.06, kb: 22, col: C.L1, ring: C.L1 },
  { arc: 90, range: 38, hits: 3, proj: 1, hs: 0.07, kb: 28, col: C.YL, ring: C.YL },
  { arc: 180, range: 48, hits: 5, proj: 3, hs: 0.08, kb: 34, col: C.OR, ring: C.OR },
  { arc: 200, range: 58, hits: 8, proj: 5, hs: 0.05, kb: 40, col: C.V2, ring: C.V2 },
];
const BLADE_COST = [0, 0, 150, 340, 1200, 3000];
const BLADE_TCOL = ['w', 'w', 'w', 'y', 'o', 'p'];
const CLASS_BONUS = { wanderer: [0, 0], blademaster: [30, 4], warden: [15, 1], reaper: [45, 3], starseer: [0, -1] };

// ---- reels ----
const CELL_UP = [0, 50, 120, 260, 520];      // cost to go from level L to L+1 (index L)
const ENGRAVE_COST = 60, ADD_CELL = [300, 600];
const MAX_CELLS = 8;
function cellW(c) { return 1 + 0.35 * (c.l - 1); }

// ---- relics ----
const RELICS = [
  { id: 'whet', name: 'WHETSTONE', icon: 'icon_atk', max: 5, cost: [20, 45, 90, 180, 360], d: '+5% DMG' },
  { id: 'heart', name: 'IRON HEART', icon: 'icon_heart', max: 5, cost: [20, 45, 90, 180, 360], d: '+10 MAX HP' },
  { id: 'coil', name: 'SPRING COIL', icon: 'icon_mom', max: 2, cost: [40, 120], d: '+1 START SPIN' },
  { id: 'sieve', name: 'SOUL SIEVE', icon: 'icon_gem', max: 3, cost: [30, 90, 270], d: '+10% KEPT DEEP' },
  { id: 'fate', name: 'FATE HAND', icon: 'icon_star', max: 1, cost: [40], d: 'SURVIVE 1 DEATH' },
  { id: 'socket', name: 'SOUL SOCKET', icon: 'icon_echo', max: 1, cost: [60], d: 'START W/ AURA' },
  { id: 'gear', name: 'REFINERY', icon: 'icon_gold', max: 3, cost: [30, 90, 270], d: '+5 ORE/H +2H' },
];
const DEPTH_HP = [1, 1, 2.2, 4.0, 7.0], DEPTH_DMG = [1, 1, 1.4, 1.8, 2.3];
const DEPTH_MOD = ['', '', 'HASTED', 'VOLATILE', 'ABYSS'];
function depthIdx(d) { return Math.min(4, d); }

// ---- codex ----
const FOE_NAMES = ['GOBLIN', 'BAT', 'SKELETON', 'SLIME', 'WRAITH'];
const VAR_NAMES = ['', 'GOLD', 'VOID'];
const CODEX = [];
for (let t = 0; t < 5; t++) for (let v = 0; v < 3; v++) CODEX.push({ k: 'foe_' + t + '_' + v, g: 0, t: t, v: v, n: FOE_NAMES[t] + (v ? ' ' + VAR_NAMES[v] : '') });
CODEX.push({ k: 'elite_5', g: 0, t: 5, v: 0, n: 'RED ELITE' }, { k: 'elite_6', g: 0, t: 6, v: 0, n: 'BLUE ELITE' });
CODEX.push({ k: 'boss', g: 0, t: 7, v: 0, n: 'TYRANT' }, { k: 'boss_deep', g: 0, t: 7, v: 0, n: 'DEEP TYRANT', deep: 1 });
for (let i = 0; i < 6; i++) CODEX.push({ k: 'aura_' + i, g: 1, i: i, n: AB[i].name });
for (let i = 0; i < 8; i++) CODEX.push({ k: 'core_' + i, g: 2, i: i, n: CORES[i].name });
for (let i = 0; i < 5; i++) CODEX.push({ k: 'cls_' + CLASS_IDS[i], g: 3, c: CLASS_IDS[i], n: CLASSES[CLASS_IDS[i]].title });
const HIDDEN = [
  { id: 'gild', n: 'GILDED HAND', base: 'wanderer', hint: ['FATE PAYS THOSE WHO', 'SPIN GOLD THRICE'], how: '3 COIN TRIPLES IN 1 RUN' },
  { id: 'voidr', n: 'VOID REAPER', base: 'reaper', hint: ['A REAPER WHO', 'GOES DEEPER'], how: 'REACH DEPTH 2 AS REAPER' },
  { id: 'breaker', n: 'TYRANT BREAKER', base: 'blademaster', hint: ['THE TYRANT HAS', 'A DEEPER FORM'], how: 'SLAY A DEPTH 2+ TYRANT' },
];
const CODEX_TOTAL = CODEX.length + HIDDEN.length;

function defaultReel() { const r = []; for (let s = 0; s < 6; s++) r.push({ s: s, l: 1 }); return r; }
function defaultMeta() {
  return {
    v: META_V, souls: 0, ore: 0, blade: 1,
    reels: [defaultReel(), defaultReel(), defaultReel()],
    relics: { whet: 0, heart: 0, coil: 0, sieve: 0, fate: 0, socket: 0, gear: 0 },
    equip: -1, codex: {}, hidden: { gild: 0, voidr: 0, breaker: 0 },
    dummy: { dps: 0, kills: 0, tier: 0 },
    stats: { runs: 0, clears: 0, extracts: 0, deepest: 1, earned: 0 },
    lastSeen: 0,
  };
}
function validMeta(m) {
  if (!m || typeof m !== 'object' || !Array.isArray(m.reels) || m.reels.length !== 3) return false;
  for (const r of m.reels) { if (!Array.isArray(r) || r.length < 1 || r.length > MAX_CELLS) return false; for (const c of r) if (!c || !(c.s >= 0 && c.s < 8) || !(c.l >= 1 && c.l <= 5)) return false; }
  return true;
}
function migrateMeta(raw) {
  const d = defaultMeta();
  if (!raw || typeof raw !== 'object') return d;
  // v0 had no meta object: nothing to carry except the best record (kept under its own key)
  if (!raw.v) return d;
  const m = Object.assign(d, raw);
  m.relics = Object.assign(defaultMeta().relics, raw.relics || {});
  m.hidden = Object.assign(defaultMeta().hidden, raw.hidden || {});
  m.stats = Object.assign(defaultMeta().stats, raw.stats || {});
  m.dummy = Object.assign(defaultMeta().dummy, raw.dummy || {});
  m.codex = raw.codex && typeof raw.codex === 'object' ? raw.codex : {};
  m.souls = Math.max(0, fin(+m.souls, 0) | 0); m.ore = Math.max(0, fin(+m.ore, 0) | 0);
  m.blade = clamp(m.blade | 0, 1, 5);
  if (!validMeta(m)) m.reels = defaultMeta().reels;
  m.v = META_V;
  return m;
}
function loadMeta() {
  let raw = null, txt = null;
  try { txt = localStorage.getItem(META_KEY); raw = txt ? JSON.parse(txt) : null; } catch (e) { try { if (txt) localStorage.setItem(META_KEY + '.bak', txt); } catch (e2) { /* ignore */ } raw = null; }
  return migrateMeta(raw);
}
let MS = loadMeta();
function saveMeta() { MS.lastSeen = Date.now(); lsSet(META_KEY, MS); }
function codexHas(k) { return !!MS.codex[k]; }
function codexCount() { let n = 0; for (const c of CODEX) if (MS.codex[c.k]) n++; for (const h of HIDDEN) if (MS.hidden[h.id]) n++; return n; }
function codexPct() { return Math.round(codexCount() / CODEX_TOTAL * 100); }
function codexAdd(k, label) {
  if (MS.codex[k]) return;
  MS.codex[k] = 1;
  if (G.state !== ST_DUMMY) toast('CODEX + ' + label, 'c', 'icon_gem');
  saveMeta();
}
function unlockHidden(id) {
  if (MS.hidden[id]) return;
  MS.hidden[id] = 1;
  const h = HIDDEN.find(function (x) { return x.id === id; });
  banner('HIDDEN UNLOCKED', 'p', h.n, 'y', 2.2, 'icon_star');
  sfx('evolve');
  saveMeta();
}

/* ---------------- run-side state ---------------- */
// G.depth, G.souls (unbanked), G.oreRun, G.fateUsed, G.fateAlign, G.slowT, G.noHitT, G.lowT, G.pressT, G.lastHit, G.coinTriples
function metaResetRun() {
  G.depth = 1; G.souls = 0; G.oreRun = 0; G.fateUsed = false; G.fateAlign = 0; G.slowT = 0;
  G.noHitT = 0; G.lowT = 0; G.ease = false; G.pressWave = 0; G.lastHit = 'swarm'; G.coinTriples = 0; G.heartT = 0;
  G.descended = false; G.summary = null; G.extracted = false; G.dec = null; G.clearHp = -1;
  H.mhp = H.def.hp + 10 * MS.relics.heart; H.hp = H.mhp;
  SLOT.mom = 3 + MS.relics.coil;
  if (MS.relics.socket && MS.equip >= 0 && codexHas('aura_' + MS.equip)) { addAura(MS.equip); }
}
function heroMaxHpBase(cls) { return CLASSES[cls].hp + 10 * MS.relics.heart; }
function bladeT() { return clamp(MS.blade | 0, 1, 5); }
function heroArc() { return BLADE[bladeT()].arc + (CLASS_BONUS[H.cls] || [0, 0])[0]; }
function heroRange() { return BLADE[bladeT()].range + (CLASS_BONUS[H.cls] || [0, 0])[1]; }
function metaDmgMult() {
  return (1 + 0.05 * MS.relics.whet) * (lastStand() ? 1.2 : 1);
}
function lastStand() { return H.hp > 0 && H.hp < H.mhp * 0.25 && (G.state === ST_RUN || G.state === ST_WAVE_CLEAR); }
function soulMul() { return Math.pow(2, G.depth - 1); }
function addSouls(n) { G.souls += n; }

// called from killEnemy
function metaOnKill(e) {
  if (G.state === ST_DUMMY) return;
  const d = e.def;
  let s = d.boss ? 60 : d.elite ? 15 : e.vr ? 8 : 1;
  addSouls(s * soulMul());
  if (d.elite) G.oreRun += 2;
  if (d.boss) G.oreRun += 15 * G.depth;
  if (d.boss) {
    G.clearHp = H.hp / H.mhp;
    codexAdd('boss', 'TYRANT');
    if (G.depth >= 2) { codexAdd('boss_deep', 'DEEP TYRANT'); unlockHidden('breaker'); }
  } else if (d.elite) codexAdd('elite_' + e.t, e.t === T_ELITE_A ? 'RED ELITE' : 'BLUE ELITE');
  else codexAdd('foe_' + e.t + '_' + e.vr, FOE_NAMES[e.t] + (e.vr ? ' ' + VAR_NAMES[e.vr] : ''));
}

/* ---------------- forged slot ---------------- */
function reelTot(k) { let t = 0; const r = MS.reels[k]; for (let i = 0; i < r.length; i++) t += cellW(r[i]); return t; }
function rollCell(k) {
  const r = MS.reels[k]; let x = Math.random() * reelTot(k);
  for (let i = 0; i < r.length; i++) { x -= cellW(r[i]); if (x < 0) return i; }
  return r.length - 1;
}
function cellOf(k, s) { // weighted pick among cells showing symbol s, -1 if none
  const r = MS.reels[k]; let t = 0;
  for (let i = 0; i < r.length; i++) if (r[i].s === s) t += cellW(r[i]);
  if (t <= 0) return -1;
  let x = Math.random() * t;
  for (let i = 0; i < r.length; i++) if (r[i].s === s) { x -= cellW(r[i]); if (x < 0) return i; }
  return -1;
}
function commonSyms() { const out = []; for (let s = 0; s < 5; s++) if (cellOf(0, s) >= 0 && cellOf(1, s) >= 0 && cellOf(2, s) >= 0) out.push(s); return out; }
// fills SLOT.res (symbols) and SLOT.cl (levels of the cells that produced them)
function metaRoll(forceTriple) {
  const r = SLOT.res, cl = SLOT.cl, cells = [0, 0, 0];
  if (forceTriple) {
    const cs = commonSyms();
    if (cs.length) {
      const s = cs[(Math.random() * cs.length) | 0];
      for (let k = 0; k < 3; k++) { cells[k] = cellOf(k, s); }
    } else forceTriple = false;
  }
  if (!forceTriple) {
    cells[0] = rollCell(0);
    const s0 = MS.reels[0][cells[0]].s;
    let c1 = Math.random() < 0.34 ? cellOf(1, s0) : -1; if (c1 < 0) c1 = rollCell(1);
    cells[1] = c1;
    const s1 = MS.reels[1][c1].s;
    let c2 = -1;
    if (s0 === s1) { if (Math.random() < 0.3) c2 = cellOf(2, s0); }
    else if (Math.random() < 0.2) c2 = cellOf(2, Math.random() < 0.5 ? s0 : s1);
    if (c2 < 0) c2 = rollCell(2);
    cells[2] = c2;
  }
  for (let k = 0; k < 3; k++) { const c = MS.reels[k][cells[k]]; r[k] = c.s; cl[k] = c.l; }
}
function slotLevelMul(r) { // effect bonus from the levels of the matching cells
  const a = r[0], b = r[1], c = r[2], cl = SLOT.cl;
  let sum = 0, n = 0;
  for (let k = 0; k < 3; k++) { const s = r[k]; if ((s === a) + (s === b) + (s === c) >= 2) { sum += cl[k]; n++; } }
  return n ? 1 + 0.08 * (sum / n - 1) : 1;
}
// exact odds by enumerating the reel model (pity excluded)
function oddsTable() {
  const p = [new Float64Array(8), new Float64Array(8), new Float64Array(8)], has = [[], [], []];
  for (let k = 0; k < 3; k++) { const t = reelTot(k); for (const c of MS.reels[k]) { p[k][c.s] += cellW(c) / t; has[k][c.s] = true; } }
  const tri = new Float64Array(8); let any = 0;
  for (let s0 = 0; s0 < 8; s0++) {
    if (!p[0][s0]) continue;
    for (let s1 = 0; s1 < 8; s1++) {
      const q1 = (has[1][s0] ? (s1 === s0 ? 0.34 : 0) + 0.66 * p[1][s1] : p[1][s1]);
      if (!q1) continue;
      const s2 = s0;
      let q2;
      if (s0 === s1) q2 = has[2][s0] ? 0.3 + 0.7 * p[2][s2] : p[2][s2];
      else continue;
      tri[s0] += p[0][s0] * q1 * q2;
    }
  }
  for (let s = 0; s < 8; s++) any += tri[s];
  return { tri: tri, any: any, p: p };
}

/* ---------------- last stand / pressure / fate ---------------- */
function metaUpdateRun(dt) {
  // weapon glow by tier (hand sparks)
  const T = bladeT();
  if (T >= 2 && H.st !== H_DEAD) { G.glowAcc = (G.glowAcc || 0) + dt * (T - 1) * 2; while (G.glowAcc >= 1) { G.glowAcc -= 1; particle(H.x + H.face * 5 + rnd(-2, 2), H.y - 9 + rnd(-2, 2), rnd(-6, 6), rnd(-18, -6), 0, 0.4, BLADE[T].col, 1); } }
  // last stand heartbeat
  if (lastStand()) { G.heartT -= dt; if (G.heartT <= 0) { G.heartT = 0.8; sfx('heart'); } } else G.heartT = 0;
  // pressure: 45 s without a hit -> one elite joins (once per wave)
  if (G.state === ST_RUN && H.st !== H_DEAD) {
    G.noHitT += dt;
    if (G.noHitT >= 45 && G.pressWave !== G.wave + G.depth * 100 && G.wave < WAVE_COUNT) {
      G.pressWave = G.wave + G.depth * 100; G.noHitT = 0;
      const q = TMPQ; edgePoint(q);
      const e = spawnEnemy(Math.random() < 0.5 ? T_ELITE_A : T_ELITE_B, q.x, q.y, 0);
      if (e) banner('PRESSURE RISES', 'r', 'AN ELITE JOINS', 'w', 1.2, 'icon_kills');
    }
    if (H.hp < H.mhp * 0.15) G.lowT += dt; else G.lowT = 0;
    G.ease = G.lowT >= 20;
  }
}
const TMPQ = { t: 0, x: 0, y: 0, vr: 0 };
function pressure01() { return clamp(G.noHitT / 45, 0, 1); }
// returns true when the lethal hit was negated
function tryFateIntervention() {
  if (!MS.relics.fate || G.fateUsed) return false;
  G.fateUsed = true;
  H.hp = 1; H.iT = 1.6; G.slowT = 1.5;
  G.flashFull = true; flash(C.CR, 0.7); shake(0.9); sfx('fate');
  banner('FATE INTERVENES', 'y', 'ONE MORE CHANCE', 'w', 1.6, 'icon_star');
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
    banner('FATE ALIGNS', 'y', 'NEXT SPIN = TRIPLE', 'w', 1.4, 'icon_star');
    if (SLOT.mom <= 0) SLOT.mom = 1;
  }
}

/* ---------------- run end: death summary / extraction / descent ---------------- */
function needTier(w) { return G.depth >= 2 ? 4 : w >= 10 ? 4 : w >= 7 ? 3 : w >= 4 ? 2 : 1; }
function deathAdvice() {
  const w = G.wave, nt = needTier(w), t = bladeT();
  const who = G.lastHit === 'boss' ? 'TYRANT' : G.lastHit === 'elite' ? 'ELITE' : G.lastHit === 'ranged' ? 'WRAITH FIRE' : 'THE SWARM';
  const l1 = 'W' + w + (G.depth > 1 ? ' D' + G.depth : '') + ' ' + who + ' GOT YOU';
  if (t < nt && t < 5) return { l1: l1, l2: 'NEED BLADE T' + (t + 1), cost: BLADE_COST[t + 1], cur: 'S' };
  if (G.lastHit === 'elite' || G.lastHit === 'boss') {
    if (!MS.relics.fate) return { l1: l1, l2: 'NEED FATE HAND RELIC', cost: RELICS[4].cost[0], cur: 'O' };
    if (MS.relics.heart < 5) return { l1: l1, l2: 'NEED IRON HEART ' + (MS.relics.heart + 1), cost: RELICS[1].cost[MS.relics.heart], cur: 'O' };
    return { l1: l1, l2: 'ENGRAVE SHIELD CELLS', cost: ENGRAVE_COST, cur: 'S' };
  }
  if (G.lastHit === 'ranged') return { l1: l1, l2: 'DASH THE SKULLS: SHIELD CELLS', cost: ENGRAVE_COST, cur: 'S' };
  if (t < 5) return { l1: l1, l2: 'NEED WIDER ARC: BLADE T' + (t + 1), cost: BLADE_COST[t + 1], cur: 'S' };
  return { l1: l1, l2: 'UPGRADE SWORD CELLS', cost: CELL_UP[1], cur: 'S' };
}
function bankRun(extracted) {
  let kept;
  if (extracted) kept = Math.round(G.souls * (1 + 0.1 * G.depth));
  else if (!G.descended) kept = G.souls;                               // the shallows are safe
  else kept = Math.round(G.souls * Math.min(0.55, 0.25 + 0.1 * MS.relics.sieve));
  const ore = G.oreRun;
  MS.souls += kept; MS.ore += ore;
  MS.stats.runs++; MS.stats.earned += kept;
  if (extracted) { MS.stats.extracts++; MS.stats.clears++; }
  MS.stats.deepest = Math.max(MS.stats.deepest, G.depth);
  if (G.coinTriples >= 3) unlockHidden('gild');
  G.summary = { earned: G.souls, kept: kept, lost: G.souls - kept, ore: ore, adv: extracted ? null : deathAdvice() };
  saveMeta();
}
function openDecide() {
  G.state = ST_DECIDE; G.decT = 0; if (!(G.clearHp >= 0)) G.clearHp = H.hp / H.mhp;
  clearPool(PROJ);
  const bank = Math.round(G.souls * (1 + 0.1 * G.depth));
  const keep = Math.round(G.souls * Math.min(0.55, 0.25 + 0.1 * MS.relics.sieve));
  const est = Math.round((G.souls + 900 * Math.pow(2, G.depth)) * (1 + 0.1 * (G.depth + 1)));
  G.dec = { bank: bank, keep: keep, est: est };
  musicSet(true, false);
}
function doExtract() {
  if (G.state !== ST_DECIDE) return false;
  bankRun(true);
  G.extracted = true;
  G.state = ST_GAMEOVER; G.goT = 0; G.victory = true;
  const cur = { wave: G.wave, kills: G.kills, gold: G.gold, score: G.score, cls: H.cls, win: true };
  if (!G.best || cur.score > G.best.score) { G.best = cur; G.newBest = true; lsSet('fatefoundry.best', cur); }
  sfx('jackpot');
  return true;
}
function doDescend() {
  if (G.state !== ST_DECIDE) return false;
  G.depth++; G.descended = true;
  MS.stats.deepest = Math.max(MS.stats.deepest, G.depth);
  if (H.cls === 'reaper') unlockHidden('voidr');
  clearPool(ENEMIES); clearPool(PROJ); clearPool(ORBS); G.bossRef = null; G.victoryT = 0; G.bossDie = 0;
  healHero(H.mhp * 0.5, true);
  startWave(8);
  G.state = ST_RUN; G.spawnT = 2;
  banner('DEPTH ' + G.depth, 'r', DEPTH_MOD[depthIdx(G.depth)] + ' FOES', 'w', 1.8, 'icon_kills');
  sfx('boss'); shake(0.5);
  saveMeta();
  return true;
}

/* ---------------- offline refinery ---------------- */
function refineRate() { return 10 + 5 * MS.relics.gear; }
function refineCapH() { return 10 + 2 * MS.relics.gear; }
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
  MS.ore += G.offline.ore; G.claimT = 1.2; G.claimN = G.offline.ore;
  G.offline = null; sfx('coin'); sfx('buy');
  saveMeta();
  return true;
}
setInterval(function () { if (G.state !== ST_TITLE || !G.offline) { MS.lastSeen = Date.now(); lsSet(META_KEY, MS); } }, 30000);
window.addEventListener('pagehide', function () { if (!G.offline) saveMeta(); });
document.addEventListener('visibilitychange', function () { if (document.hidden && !G.offline) saveMeta(); });

/* ---------------- forge actions ---------------- */
const FG = { sel: [0, 0], relic: -1, msg: '', msgCol: 'w', msgT: 0, tryHint: 0, view: 0 };
function forgeMsg(s, col) { FG.msg = s; FG.msgCol = col || 'w'; FG.msgT = 2; }
function spend(cur, n) {
  if (cur === 'S') { if (MS.souls < n) { forgeMsg('NEED ' + n + ' SOULS', 'r'); sfx('miss'); return false; } MS.souls -= n; }
  else { if (MS.ore < n) { forgeMsg('NEED ' + n + ' ORE', 'r'); sfx('miss'); return false; } MS.ore -= n; }
  sfx('buy'); return true;
}
function forgeUpgradeCell() {
  const c = MS.reels[FG.sel[0]][FG.sel[1]]; if (!c) return false;
  if (c.l >= 5) { forgeMsg('CELL AT MAX LEVEL', 'd'); return false; }
  if (!spend('S', CELL_UP[c.l])) return false;
  c.l++; forgeMsg(SYM_NAMES[c.s] + ' CELL L' + c.l, 'y'); saveMeta(); return true;
}
function forgeEngrave(s) {
  const c = MS.reels[FG.sel[0]][FG.sel[1]]; if (!c) return false;
  if (c.s === s) { forgeMsg('ALREADY ' + SYM_NAMES[s], 'd'); return false; }
  if (!spend('S', ENGRAVE_COST)) return false;
  c.s = s; c.l = 1; forgeMsg('ENGRAVED ' + SYM_NAMES[s], 'y'); saveMeta(); return true;
}
function forgeAddCell(k) {
  const r = MS.reels[k]; if (r.length >= MAX_CELLS) return false;
  if (!spend('S', ADD_CELL[r.length - 6])) return false;
  r.push({ s: 5, l: 1 }); FG.sel = [k, r.length - 1]; forgeMsg('NEW CELL: ENGRAVE IT', 'y'); saveMeta(); return true;
}
function forgeBlade() {
  const t = bladeT(); if (t >= 5) { forgeMsg('BLADE AT T5', 'd'); return false; }
  if (!spend('S', BLADE_COST[t + 1])) return false;
  MS.blade = t + 1; FG.tryHint = 1; forgeMsg('BLADE T' + MS.blade + '! TRY TRAINING', 'y'); flash(BLADE[MS.blade].col, 0.3); saveMeta(); return true;
}
function forgeRelic(i) {
  const R = RELICS[i], lv = MS.relics[R.id];
  if (lv >= R.max) { forgeMsg(R.name + ' MAXED', 'd'); return false; }
  if (!spend('O', R.cost[lv])) return false;
  MS.relics[R.id] = lv + 1; forgeMsg(R.name + ' ' + (lv + 1), 'y'); saveMeta(); return true;
}
function cycleEquip() {
  const got = []; for (let i = 0; i < 6; i++) if (codexHas('aura_' + i)) got.push(i);
  if (!got.length) { forgeMsg('ABSORB AN AURA FIRST', 'd'); return; }
  const at = got.indexOf(MS.equip);
  MS.equip = at < 0 ? got[0] : at + 1 < got.length ? got[at + 1] : -1;
  forgeMsg(MS.equip < 0 ? 'SOCKET EMPTY' : 'SOCKET: ' + AB[MS.equip].name, 'c'); saveMeta();
}
function enterForge() {
  setKo('', '', 0);
  G.state = ST_FORGE; FG.relic = -1;
  clearPool(ENEMIES); clearPool(PROJ); clearPool(PARTS); clearPool(NUMS); clearPool(ORBS); clearPool(FX); clearPool(RINGS);
  musicSet(false, false);
}
function startRunFromForge() { resetRun(); }
function nextGoal() {
  for (const h of HIDDEN) if (!MS.hidden[h.id]) return h;
  return null;
}

/* ---------------- training dummy room ---------------- */
const DUMMY_POS = [[70, 186], [84, 180], [98, 178], [112, 180], [126, 186], [76, 198], [90, 194], [104, 194], [118, 198], [97, 208]];
function enterDummy() {
  clearPool(ENEMIES); clearPool(PROJ); clearPool(PARTS); clearPool(NUMS); clearPool(FX); clearPool(RINGS); clearPool(ORBS);
  H.cls = 'wanderer'; H.def = CLASSES.wanderer; H.mhp = heroMaxHpBase('wanderer'); H.hp = H.mhp;
  H.x = 97; H.y = 236; H.st = H_IDLE; H.at = 0; H.atkCd = 0.3; H.iT = 0; H.dashT = 0; H.face = 1; H.dir = 2;
  H.auras.length = 0; H.auraLv.fill(0); H.cores.fill(0); H.buffDmgT = 0; H.buffCritT = 0; H.rushT = 0; H.evolved = false;
  G.wave = 1; G.depth = 1;
  G.dum = { t: 0, dmg: 0, best: 0, swing: 0, before: { dps: MS.dummy.dps, kills: MS.dummy.kills, tier: MS.dummy.tier }, done: false };
  for (let i = 0; i < DUMMY_POS.length; i++) spawnDummy(i);
  G.state = ST_DUMMY;
}
function spawnDummy(i) {
  const e = spawnEnemy(0, DUMMY_POS[i][0], DUMMY_POS[i][1], 0);
  if (!e) return;
  e.hp = e.mhp = Math.round(ET[0].hp * waveHpM(3)); e.st = E_MOVE; e.face = 1; e.dummy = i; e.spd = 0;
}
function updateDummy(dt) {
  const D = G.dum;
  if (!D.done) {
    D.t += dt;
    input.mx = 0; input.my = 0;
    updateHero(dt);
    updateProjectiles(dt);
    if (D.t >= 5) {
      D.done = true;
      const dps = Math.round(D.dmg / 5);
      MS.dummy = { dps: dps, kills: D.best, tier: bladeT() };
      FG.tryHint = 0; saveMeta();
    }
  }
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i]; if (!e.on) continue;
    if (e.flash > 0) e.flash -= dt;
    e.kx *= 0.8; e.ky *= 0.8; e.at += dt;
    if (e.st === E_DIE && e.at > 0.35) { const k = e.dummy; e.on = false; if (!D.done) spawnDummy(k); }
    else if (e.st === E_HURT && e.at > 0.15) { e.st = E_MOVE; e.at = 0; }
  }
  updateMisc(dt);
}

// states entered without their data (forced from the console / a stale save) fall back to the forge
function metaStateGuard() {
  if ((G.state === ST_DECIDE && !G.dec) || (G.state === ST_DUMMY && (!G.dum || !G.dum.before))) enterForge();
  else if (G.state === ST_EVOLVE && (!G.evo || !CLASSES[G.evo.cls])) G.state = ST_RUN;
  else if (G.state === ST_WAVE_CLEAR && G.wc === 1 && (!G.rack || !SHOP.offers)) { if (!G.rack) G.rack = []; }
}

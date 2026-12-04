/* ================================================================
   Simulation: pools, hero, enemies, slot, waves, cards, evolution
   ================================================================ */
const ST_TITLE = 0, ST_RUN = 1, ST_WAVE_CLEAR = 2, ST_GAMEOVER = 3, ST_EVOLVE = 4;
const STATE_NAMES = ['TITLE', 'RUN', 'WAVE_CLEAR', 'GAMEOVER', 'EVOLVE', 'FORGE', 'CODEX', 'DECIDE', 'DUMMY'];
// enemy states
const E_SPAWN = 0, E_MOVE = 1, E_ATK = 2, E_HURT = 3, E_DIE = 4, E_CAST = 5, E_WIND = 6, E_CHARGE = 7;
// hero anim states
const H_IDLE = 0, H_RUN = 1, H_ATK = 2, H_HURT = 3, H_DEAD = 4;

/* ---------------- pools (preallocated; no allocation in the hot loop) ---------------- */
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(i); return a; }
const ENEMIES = pool(64, function (i) {
  return {
    on: false, id: 0, t: 0, def: null, vr: 0, m: null, x: 0, y: 0, kx: 0, ky: 0, hp: 1, mhp: 1, dmg: 0, spd: 0,
    st: 0, at: 0, cd: 0, struck: false, flash: 0, face: 1, slowT: 0, auraCd: new Float32Array(6), dashHit: -1,
    wob: 0, pulse: 0, ab: 0, ph: 1, tA: 0, tB: 0, chx: 0, chy: 0, tx: 0, ty: 0, hitHero: false, spark: 0
  };
});
const PROJ = pool(128, function () { return { on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, dmg: 0, m: null, hits: new Int32Array(10), hn: 0, tgt: null, ang: 0 }; });
const PARTS = pool(256, function () { return { on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 0, life: 0, col: 0, sz: 1 }; });
const NUMS = pool(48, function () { return { on: false, x: 0, y: 0, vy: 0, t: 0, s: '', col: 'w', sc: 1 }; });
const ORBS = pool(96, function () { return { on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, val: 0, ab: 0, t: 0, life: 0 }; });
const FX = pool(48, function () { return { on: false, m: null, x: 0, y: 0, ang: 0, sc: 1, t: 0, flip: false, follow: false, ox: 0, oy: 0 }; });
const RINGS = pool(32, function () { return { on: false, x: 0, y: 0, r0: 0, r1: 0, t: 0, dur: 0, col: 0, k: 0 }; });
const BOLTS = pool(24, function () { return { on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0 }; });
const HAZ = pool(48, function () { return { on: false, x: 0, y: 0, t: 0, life: 0, tick: 0, dmg: 0 }; });
const GHOSTS = pool(8, function () { return { on: false, x: 0, y: 0, m: null, fi: 0, flip: false, t: 0 }; });
const SORT = new Array(80);
let sortN = 0;

function grab(p) { for (let i = 0; i < p.length; i++) if (!p[i].on) { p[i].on = true; return p[i]; } return null; }
function clearPool(p) { for (let i = 0; i < p.length; i++) p[i].on = false; }

/* ---------------- run state ---------------- */
const G = {
  state: ST_TITLE, time: 0, wave: 1, kills: 0, gold: 0, score: 0, hitstop: 0, trauma: 0, flash: 0, flashCol: C.CR,
  spawnT: 0, queue: pool(64, function () { return { t: 0, x: 0, y: 0, vr: 0 }; }), qLen: 0, qIdx: 0, maxAlive: 12,
  wc: 0, wcT: 0, cards: pool(3, function () { return { kind: 0, id: 0 }; }), cardPick: -1, cardT: 0,
  evo: { t: 0, cls: '' }, banner: { s: '', sub: '', col: 'y', scol: 'w', t: 0, dur: 0, icon: 'icon_star' },
  toast: { s: '', col: 'p', t: 0, icon: 'icon_gem' }, bossDie: 0, flashFull: false, burst: 0, deadT: 0, victory: false, victoryT: 0, goT: 0, debug: false,
  eid: 1, dashId: 1, alive: 0, best: lsGet('fatefoundry.best', null), newBest: false, bossRef: null,
  echoT: 0, echo: new Int8Array(3), stats: { spins: 0, triples: 0, jackpots: 0 }
};
const H = {
  x: 97, y: 200, cls: 'wanderer', def: CLASSES.wanderer, hp: 100, mhp: 100, shield: 0, face: 1, dir: 0, moving: false,
  st: H_IDLE, at: 0, atkCd: 0, atkAng: 0, struck: false, iT: 0, flash: 0, dashT: 0, dashCd: 0, dx: 1, dy: 0,
  ghostT: 0, fireT: 0, starT: 0, skullT: 0, swings: 0, buffDmgT: 0, buffCritT: 0, rushT: 0, magnetT: 0, absorbT: 0,
  charges: 0, evolved: false, auras: [], auraLv: new Int8Array(6), auraT: new Float32Array(6), auraPh: 0,
  cores: new Int8Array(8), mvx: 0, mvy: 0, counts: new Int16Array(8)
};
const SLOT = {
  spinning: false, t: 0, mom: 3, killC: 0, pity: 0, combo: 0, res: new Int8Array(3), next: new Int8Array(3), cl: new Int8Array(3),
  strips: [new Int8Array(16), new Int8Array(16), new Int8Array(16)],
  pos: new Float32Array(3), from: new Float32Array(3), to: new Float32Array(3), dur: new Float32Array([0.45, 0.6, 0.75]),
  stopped: new Uint8Array(3), lastCell: new Int16Array(3), resolveT: 0, glow: 0, lastLabel: ''
};
function maxMom() { return 3 + H.cores[CO_MOM]; }

/* ---------------- meta lookups (resolved after sheet load) ---------------- */
const HM = {}; // HM[cls] = {idle,run,runD,runU,attack,hurt,death}
const EM = []; // EM[t][vr] = {run,attack,hurt,death,idle,cast}
const M = {};  // misc metas
let EMB2 = null; // boss phase-2 (cracked) metas
function resolveMetas() {
  for (let i = 0; i < CLASS_IDS.length; i++) {
    const c = CLASS_IDS[i], p = 'hero_' + c + '_';
    HM[c] = { idle: META[p + 'idle'], run: META[p + 'run'], runD: META[p + 'runD'], runU: META[p + 'runU'], attack: META[p + 'attack'], hurt: META[p + 'hurt'], death: META[p + 'death'] };
  }
  for (let t = 0; t < ET.length; t++) {
    EM[t] = [];
    for (let vr = 0; vr < 3; vr++) {
      const base = ET[t].id + (t < 5 ? ['', '_gold', '_void'][vr] : '') + '_';
      EM[t][vr] = {
        run: META[base + 'run'], attack: META[base + 'attack'], hurt: META[base + 'hurt'], death: META[base + 'death'],
        idle: META[base + 'idle'] || META[base + 'run'], cast: META[base + 'cast'] || META[base + 'attack']
      };
    }
  }
  EMB2 = { run: META.boss_p2_run, attack: META.boss_p2_attack, hurt: META.boss_p2_hurt, death: META.boss_p2_death, idle: META.boss_p2_idle, cast: META.boss_p2_cast };
  const names = Object.keys(META);
  for (let i = 0; i < names.length; i++) M[names[i]] = META[names[i]];
}

/* ---------------- spawning helpers ---------------- */
function particle(x, y, vx, vy, g, life, col, sz) {
  const p = grab(PARTS); if (!p) return;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.g = g; p.t = 0; p.life = life; p.col = col; p.sz = sz || 1;
}
function burst(x, y, n, cols, spd, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = spd * (0.4 + Math.random() * 0.8);
    particle(x, y, Math.cos(a) * s, Math.sin(a) * s - spd * 0.3, 160, life * (0.6 + Math.random() * 0.6), cols[i % cols.length], Math.random() < 0.3 ? 2 : 1);
  }
}
function num(x, y, val, col, sc) {
  const n = grab(NUMS); if (!n) return;
  n.x = x + rnd(-3, 3); n.y = y; n.vy = -24; n.t = 0; n.s = (col === 'g' ? '+' : '') + Math.max(0, Math.round(val)); n.col = col === 'g' ? 'w' : col; n.sc = 1;
}
function numS(x, y, s, col) { const n = grab(NUMS); if (!n) return; n.x = x; n.y = y; n.vy = -26; n.t = 0; n.s = s; n.col = col; n.sc = 1; }
function fx(name, x, y, ang, sc, flip, follow) {
  const f = grab(FX); if (!f) return;
  f.m = M[name]; f.x = x; f.y = y; f.ang = ang || 0; f.sc = sc || 1; f.t = 0; f.flip = !!flip; f.follow = !!follow;
  f.ox = x - H.x; f.oy = y - H.y;
}
function ring(x, y, r0, r1, dur, col, k) {
  const r = grab(RINGS); if (!r) return;
  r.x = x; r.y = y; r.r0 = r0; r.r1 = r1; r.t = 0; r.dur = dur; r.col = col; r.k = k || 0;
}
function orb(k, x, y, val, ab) {
  const o = grab(ORBS); if (!o) return null;
  const a = Math.random() * 6.283, s = rnd(15, 45);
  o.k = k; o.x = x; o.y = y; o.vx = Math.cos(a) * s; o.vy = Math.sin(a) * s * 0.6; o.z = 0; o.vz = rnd(40, 70);
  o.val = val; o.ab = ab | 0; o.t = 0; o.life = k === 4 ? 999 : (k >= 2 ? 40 : 18);
  return o;
}
function banner(s, col, sub, scol, dur, icon) {
  const b = G.banner; b.s = s; b.col = col || 'y'; b.sub = sub || ''; b.scol = scol || 'w'; b.t = 0;
  b.dur = clamp(dur || 1.1, 1.0, 2.2); b.icon = icon || 'icon_star'; b.id = (b.id | 0) + 1;
}
function toast(s, col, icon) { G.toast.s = s; G.toast.col = col || 'p'; G.toast.t = 0; G.toast.icon = icon || 'icon_gem'; G.toast.id = (G.toast.id | 0) + 1; }
function shake(a) { G.trauma = Math.min(1, G.trauma + a); }
function flash(col, a) { G.flash = Math.max(G.flash, a || 0.25); G.flashCol = col; }

/* ---------------- hero stats ---------------- */
function heroDmgMult() {
  return metaDmgMult() * (1 + 0.025 * (G.wave - 1)) * (1 + 0.08 * H.cores[CO_ATK]) * (H.buffDmgT > 0 ? 1.2 : 1) * (H.rushT > 0 ? 2 : 1);
}
function critChance() { return 0.05 + 0.1 * H.cores[CO_CRIT] + (H.buffCritT > 0 ? 0.25 : 0); }
function heroSpeed() { return H.def.spd * (1 + 0.15 * H.cores[CO_SWIFT]); }
function enemyTimeScale() { return H.rushT > 0 ? 0.6 : 1; }

const BOSS_ENRAGE_T = 45, BOSS_POW_EXP = 0.15, BOSS_REST_HEAL = 0.12;
// R6: the tyrant's HP follows forge combat power, so a strong forge cannot burst it in seconds
function bossPowerScale() { return Math.pow(Math.max(1, metaPower() / 100), BOSS_POW_EXP); }

function setClass(cls) {
  const ratio = H.hp / H.mhp;
  H.cls = cls; H.def = CLASSES[cls];
  H.mhp = heroMaxHpBase(cls); H.hp = Math.max(1, Math.round(H.mhp * Math.max(ratio, 0.6)));
  codexAdd('cls_' + cls, H.def.title);
}

/* ---------------- run lifecycle ---------------- */
function resetRun() {
  clearPool(ENEMIES); clearPool(PROJ); clearPool(PARTS); clearPool(NUMS); clearPool(ORBS);
  clearPool(FX); clearPool(RINGS); clearPool(BOLTS); clearPool(HAZ); clearPool(GHOSTS);
  G.time = 0; G.wave = 1; G.kills = 0; G.gold = 0; G.score = 0; G.hitstop = 0; G.trauma = 0; G.flash = 0;
  G.deadT = 0; G.victory = false; G.victoryT = 0; G.bossDie = 0; G.flashFull = false; G.burst = 0; G.goT = 0; G.newBest = false; G.bossRef = null; G.echoT = 0;
  G.banner.t = 99; G.toast.t = 99; G.stats.spins = 0; G.stats.triples = 0; G.stats.jackpots = 0;
  H.x = 97; H.y = 200; H.cls = 'wanderer'; H.def = CLASSES.wanderer; H.mhp = H.def.hp; H.hp = H.mhp; H.shield = 0;
  H.face = 1; H.dir = 0; H.st = H_IDLE; H.at = 0; H.atkCd = 0.4; H.iT = 0; H.flash = 0; H.dashT = 0; H.dashCd = 0;
  H.buffDmgT = 0; H.buffCritT = 0; H.rushT = 0; H.magnetT = 0; H.absorbT = 0; H.charges = 0; H.evolved = false;
  H.auras.length = 0; H.auraLv.fill(0); H.auraT.fill(0); H.cores.fill(0); H.counts.fill(0); H.swings = 0; H.starT = 0; H.skullT = 0;
  SLOT.spinning = false; SLOT.mom = 3; SLOT.killC = 0; SLOT.pity = 0; SLOT.combo = 0; SLOT.resolveT = 0; SLOT.glow = 0; SLOT.lastLabel = '';
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 16; i++) SLOT.strips[r][i] = i % 3 === 0 ? MS.reels[r].s : rollReel(r);
    SLOT.pos[r] = rndi(0, 15); SLOT.stopped[r] = 1;
  }
  sigilResetRun();
  metaResetRun();
  prepNext(); SLOT.res[0] = SLOT.next[0]; SLOT.res[1] = SLOT.next[1]; SLOT.res[2] = SLOT.next[2];
  codexAdd('cls_wanderer', '떠돌이');
  startWave(1);
  G.state = ST_RUN;
  musicSet(true, false);
  powerBump();
}

function rollSym() {
  let tot = 0; for (let i = 0; i < 8; i++) tot += SYM_W[i];
  let r = Math.random() * tot;
  for (let i = 0; i < 8; i++) { r -= SYM_W[i]; if (r < 0) return i; }
  return 0;
}

function edgePoint(q) {
  for (let tries = 0; tries < 8; tries++) {
    const side = rndi(0, 3);
    let x, y;
    if (side === 0) { x = rnd(SAR.x0, SAR.x1); y = SAR.y0; }
    else if (side === 1) { x = rnd(SAR.x0, SAR.x1); y = SAR.y1; }
    else if (side === 2) { x = SAR.x0; y = rnd(SAR.y0 + 6, SAR.y1 - 6); }
    else { x = SAR.x1; y = rnd(SAR.y0 + 6, SAR.y1 - 6); }
    q.x = x; q.y = y;
    const dx = x - H.x, dy = y - H.y;
    if (dx * dx + dy * dy > 70 * 70) return;
  }
}

function startWave(w) {
  w = w | 0;
  const W = WAVES[w - 1];
  if (!W) { if (w > WAVE_COUNT) { G.wave = WAVE_COUNT; endRun(true); } return; }
  G.wave = clamp(w, 1, WAVE_COUNT);
  G.qLen = 0; G.qIdx = 0;
  if (W.boss) { const q = G.queue[G.qLen++]; q.t = T_BOSS; q.x = 97; q.y = AR.y0 + 30; q.vr = 0; }
  if (W.el) for (let i = 0; i < W.el.length; i++) { const q = G.queue[G.qLen++]; q.t = W.el[i]; edgePoint(q); q.vr = 0; }
  let tot = 0; for (let i = 0; i < 5; i++) tot += W.w[i];
  for (let i = 0; i < W.n && G.qLen < 64; i++) {
    const q = G.queue[G.qLen++];
    let r = Math.random() * tot, t = 0;
    for (let k = 0; k < 5; k++) { r -= W.w[k]; if (r < 0) { t = k; break; } }
    q.t = t; edgePoint(q);
    const vr = Math.random();
    const vc = (G.depth || 1) >= 3 ? 0.075 : 0.025;
    q.vr = vr < vc ? 1 : vr < vc * 2 ? 2 : 0; // 5% variant (2.5% gold / 2.5% void); 15% from depth 3
  }
  G.maxAlive = Math.min(40, 12 + (w - 1) * 4); // 12 on wave 1 -> 40 by wave 8
  G.spawnT = 0.3; G.burst = Math.min(10, G.maxAlive - 2);
  if (W.boss) musicSet(true, true); else musicSet(true, false);
}

function spawnEnemy(t, x, y, vr) {
  const e = grab(ENEMIES); if (!e) return null;
  const d = ET[t], w = G.wave;
  e.id = G.eid++; e.t = t; e.def = d; e.vr = vr; e.m = EM[t][vr];
  e.x = x; e.y = y; e.kx = 0; e.ky = 0;
  const di = depthIdx(G.depth || 1);
  let hp = (d.boss ? d.hp * bossPowerScale() : d.hp * waveHpM(w)) * DEPTH_HP[di];
  if (vr === 1) hp *= 3;
  e.hp = e.mhp = Math.round(hp);
  e.dmg = (d.boss ? d.dmg : d.dmg * waveDmgM(w)) * DEPTH_DMG[di];
  e.spd = d.spd * waveSpdM(w) * (vr === 2 ? 0.85 : 1) * (di >= 2 ? 1.15 : 1);
  e.fateA = false; e.bt = 0; e.enr = 0; e.dmg0 = e.dmg;
  e.st = E_SPAWN; e.at = 0; e.cd = rnd(0.3, 1); e.struck = false; e.flash = 0; e.face = x < H.x ? 1 : -1;
  e.slowT = 0; e.auraCd.fill(0); e.dashHit = -1; e.wob = Math.random() * 6.28; e.pulse = 2.2; e.ph = 1;
  e.tA = d.boss ? 5 : 0; e.tB = 0; e.hitHero = false; e.spark = 0;
  e.ab = t === T_ELITE_A ? [0, 2, 5][rndi(0, 2)] : t === T_ELITE_B ? [1, 3, 4][rndi(0, 2)] : rndi(0, 5);
  if (vr) {
    flash(vr === 1 ? C.YL : C.V2, 0.3);
    toast(vr === 1 ? '황금 변종 출현!' : '공허 변종 출현!', vr === 1 ? 'y' : 'p');
    sfx('variant');
  }
  if (d.boss) { G.bossRef = e; banner(G.depth > 1 ? '깊은 폭군' : '심연의 폭군', 'r', G.depth > 1 ? '심연 ' + G.depth + '층' : '마지막 웨이브', 'w', 2); sfx('boss'); shake(0.5); }
  else if (d.elite) toast('정예 출현 · ' + AB[e.ab].name, 'o');
  return e;
}

/* ---------------- damage ---------------- */
function damageEnemy(e, dmg, crit, kx, ky, melee) {
  if (!e.on || e.st === E_DIE || e.st === E_SPAWN) return false;
  dmg = fin(dmg, 0);
  e.hp -= dmg; e.flash = 0.05;
  const kb = e.def.boss ? 0.05 : e.def.elite ? 0.3 : 1;
  e.kx += kx * kb; e.ky += ky * kb;
  const hy = e.y - e.def.h * 0.6;
  if (crit) { num(e.x, hy - 4, dmg, 'y', 2); burst(e.x, hy, 6, [C.YL, C.CR, C.OR], 60, 0.35); fx('fx_spark', e.x, hy, 0, 1.5); }
  else { num(e.x, hy, dmg, 'w', 1); fx('fx_spark', e.x + rnd(-2, 2), hy + rnd(-2, 2)); }
  if (melee && H.cls === 'reaper') healHero(dmg * 0.15, false);
  if (e.hp <= 0) killEnemy(e);
  else if (e.def.boss) metaOnBossHit(e);
  if (e.hp <= 0) { /* dead */ } else if (!e.def.elite && !e.def.boss && e.st !== E_ATK) { e.st = E_HURT; e.at = 0; }
  return true;
}

function killEnemy(e) {
  e.st = E_DIE; e.at = 0; e.hp = 0;
  const d = e.def, hy = e.y - d.h * 0.5;
  const ns = d.boss ? 30 : d.elite ? 10 : rndi(4, 6);
  for (let s = 0; s < ns; s++) { const a = Math.random() * 6.283, sp = rnd(30, 80); particle(e.x, hy, Math.cos(a) * sp, Math.sin(a) * sp - 40, 220, rnd(0.35, 0.6), d.deb[s % 3], 2); }
  particle(e.x, hy - 2, rnd(-4, 4), -22, -6, 0.9, e.vr === 2 ? C.PK : C.B3, 2); // soul wisp
  if (d.boss) { G.bossDie = 0.0001; }
  metaOnKill(e);
  sfx('kill');
  G.kills++;
  G.score += d.boss ? 1000 : d.elite ? 100 : 10;
  shake(d.boss ? 0.8 : d.elite ? 0.4 : 0.06);
  // drops
  mythicOnKill(e);
  let g = d.gold * (e.vr === 1 ? 2 : 1) * mythicGoldMul();
  const coins = Math.min(g, 8);
  for (let i = 0; i < coins; i++) orb(0, e.x, e.y - 2, Math.ceil(g / coins), 0);
  if (Math.random() < 0.03) orb(1, e.x, e.y - 2, 4, 0); // R6: heal drop 8 -> 4
  if (e.vr === 1) orb(2, e.x, e.y - 2, 0, 0);
  if (e.vr === 2) orb(3, e.x, e.y - 2, 0, 0);
  if (d.elite || d.boss) { const o = orb(4, e.x, e.y - 4, 0, e.ab); if (o) { o.vx *= 0.3; o.vy *= 0.3; } }
  if (d.boss) { G.victoryT = 2.6; banner('폭군 격파', 'y', '귀환 또는 돌파', 'w', 2.4); }
  // momentum refill: 1 per 8 kills
  SLOT.killC++;
  if (SLOT.killC >= 8) { SLOT.killC = 0; if (SLOT.mom < maxMom()) { SLOT.mom++; G.spinPop = 0.5; } }
  if (H.cores[CO_VAMP] && G.vampPool > 0) { const hh = Math.min(G.vampPool, 2 * H.cores[CO_VAMP]); G.vampPool -= hh; healHero(hh, false); }
}

function healHero(a, show) {
  if (H.st === H_DEAD) return;
  const before = H.hp;
  H.hp = Math.min(H.mhp, H.hp + fin(a, 0));
  if (show && H.hp - before >= 1) num(H.x, H.y - 24, H.hp - before, 'g', 1);
}

function hurtHero(dmg, src, fx_, fy_) {
  if (H.st === H_DEAD || H.iT > 0 || H.dashT > 0 || G.state !== ST_RUN) return;
  dmg = fin(dmg, 0);
  const orig = dmg;
  if (H.shield > 0) {
    if (H.cls === 'warden') dmg *= 0.6;
    const ab = Math.min(H.shield, dmg); H.shield -= ab; dmg -= ab;
    if (ab > 0) numS(H.x, H.y - 28, '-' + Math.round(ab), 'w');
  }
  dmg *= mythicDmgTaken() * wardMul();
  G.lastHit = src && src.def ? (src.def.boss ? 'boss' : src.def.elite ? 'elite' : src.def.ranged ? 'ranged' : 'swarm') : (fx_ !== undefined ? 'ranged' : G.lastHit);
  if (dmg > 0) G.noHitT = 0;
  H.hp -= dmg; H.iT = 0.6; H.flash = 0.08;
  { // 3px recoil away from the source
    const sx = src ? src.x : fx_, sy = src ? src.y : fy_;
    if (sx === sx && sx !== undefined) {
      const ddx = H.x - sx, ddy = H.y - sy, l = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      H.x = clamp(H.x + ddx / l * 3, HAR.x0, HAR.x1); H.y = clamp(H.y + ddy / l * 3, HAR.y0, HAR.y1);
    }
  }
  if (H.st !== H_ATK) { H.st = H_HURT; H.at = 0; }
  shake(0.35); sfx('hurt');
  if (dmg >= 1) num(H.x, H.y - 20, dmg, 'r', 1);
  if (H.cls === 'warden' && src && src.on) {
    const dx = src.x - H.x, dy = src.y - H.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    damageEnemy(src, orig * 0.6 * heroDmgMult(), false, dx / l * 80, dy / l * 80, false);
  }
  if (H.hp <= 0 && tryFateIntervention()) return;
  if (H.hp <= 0) {
    H.hp = 0; H.st = H_DEAD; H.at = 0; G.deadT = 0;
    banner('쓰러졌다', 'r', G.wave + ' 웨이브', 'w', 2);
    shake(0.8);
  }
}

/* ---------------- hero update ---------------- */
function nearestEnemy(x, y, maxD, exclude) {
  let best = null, bd = maxD * maxD;
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN || e === exclude) continue;
    const dx = e.x - x, dy = (e.y - e.def.h * 0.4) - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function heroStrike() {
  const d = H.def, mult = heroDmgMult(), T = bladeT(), B = BLADE[T];
  const cx = H.x, cy = H.y - 7, range = heroRange(), arc = heroArc();
  const half = arc * Math.PI / 360;
  let any = false, anyCrit = false, kills0 = G.kills;
  // visible tier: one smear per hit fanned across the arc, gold (T3) / violet (T5) outer layer
  const sc = range / 16, n = Math.min(B.hits, 5);
  for (let k = 0; k < n; k++) {
    const off = n > 1 ? (k / (n - 1) - 0.5) * Math.min(half * 1.2, 1.6) : 0;
    fx(d.fx, cx, cy, H.atkAng + off, sc * (1 - k * 0.04), k & 1, true);
  }
  if (T >= 3) fx(T >= 5 ? 'fx_smear_p' : 'fx_smear_y', cx, cy, H.atkAng, sc * 1.15, false, true);
  if (T >= 4) fx('fx_smear_y', cx, cy, H.atkAng + Math.PI, sc, true, true);
  if (T >= 3) { ring(cx, H.y - 3, 4, 20 + (T - 3) * 8, 0.25, B.col, 0); const gh = grab(GHOSTS); if (gh) { const m = heroMeta(); gh.x = H.x - Math.cos(H.atkAng) * 4; gh.y = H.y; gh.m = m; gh.fi = animFrame(m, H.at); gh.flip = H.face < 0; gh.t = 0; } }
  if (T >= 3) for (let k = 0; k < 4; k++) particle(H.x + rnd(-5, 5), H.y, rnd(-30, 30), rnd(-20, -5), 60, 0.3, C.P2, 1); // ground scuff
  sfx('swing');
  H.swings++;
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
    const dx = e.x - cx, dy = (e.y - e.def.h * 0.4) - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > range + e.def.r) continue;
    let da = Math.atan2(dy, dx) - H.atkAng;
    while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
    if (Math.abs(da) > half && dist > e.def.r + 4) continue;
    const crit = Math.random() < critChance();
    const dmg = d.dmg * B.hits * mult * (crit ? 2 : 1) * rnd(0.9, 1.1);
    const l = dist || 1;
    damageEnemy(e, dmg, crit, dx / l * B.kb, dy / l * B.kb, true);
    const np = (T >= 2 ? 6 : 3) + (crit ? 2 : 0);
    for (let s = 0; s < np; s++) particle(e.x - dx / l * 3, e.y - e.def.h * 0.45, rnd(-50, 50), rnd(-60, 10), 120, 0.25, s & 1 ? C.CR : (T >= 3 ? C.YL : C.L2), 1);
    any = true; if (crit) anyCrit = true;
  }
  // blade waves (T3: 1, T4: 3, T5: 5)
  for (let k = 0; k < B.proj; k++) {
    const pr = grab(PROJ); if (!pr) break;
    const ang = H.atkAng + (B.proj > 1 ? (k / (B.proj - 1) - 0.5) * 0.9 : 0);
    pr.k = 1; pr.x = cx; pr.y = cy; pr.vx = Math.cos(ang) * 150; pr.vy = Math.sin(ang) * 150; pr.t = 0; pr.life = 0.45;
    pr.dmg = d.dmg * 1.2 * mult; pr.m = M.fx_slash; pr.hn = 0; pr.tgt = null;
  }
  if (H.cls === 'warden' && H.swings % 3 === 0) {
    ring(H.x, H.y - 4, 4, 32, 0.3, C.B3, 0);
    sfx('nova');
    areaDamage(H.x, H.y - 4, 32, d.dmg * mult * 0.6, 120, false);
  }
  if (any) {
    G.hitstop = Math.max(G.hitstop, anyCrit ? B.hs + 0.09 : B.hs);
    shake((anyCrit ? 0.35 : 0.15) + 0.04 * (T - 1));
    if (T >= 4) { G.lineT = 0.08; }
    sfx(anyCrit ? 'crit' : 'hit');
  }
}

function areaDamage(x, y, r, dmg, knock, melee) {
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
    const dx = e.x - x, dy = e.y - y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd > r + e.def.r) continue;
    const l = dd || 1;
    damageEnemy(e, dmg * rnd(0.9, 1.1), false, dx / l * knock, dy / l * knock, melee);
  }
}

function tryDash() {
  if (G.state !== ST_RUN || H.st === H_DEAD || H.dashCd > 0 || H.dashT > 0) return;
  let dx = H.mvx, dy = H.mvy;
  if (!dx && !dy) { dx = H.face; dy = 0; }
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  H.dx = dx / l; H.dy = dy / l;
  H.dashT = 0.18; H.dashCd = 1.4; H.iT = Math.max(H.iT, 0.3); G.dashId++;
  if (Math.abs(H.dx) > 0.2) H.face = H.dx > 0 ? 1 : -1;
  sfx('dash');
  fx(H.def.fx, H.x + H.dx * 4, H.y - 7 + H.dy * 4, Math.atan2(H.dy, H.dx), 0.8, false, true);
  burst(H.x, H.y - 2, 6, [C.L1, C.P3], 40, 0.3);
}

function updateHero(dt) {
  if (H.iT > 0) H.iT -= dt;
  if (H.flash > 0) H.flash -= dt;
  if (H.dashCd > 0) H.dashCd -= dt;
  if (H.buffDmgT > 0) H.buffDmgT -= dt;
  if (H.buffCritT > 0) H.buffCritT -= dt;
  if (H.rushT > 0) H.rushT -= dt;
  if (H.magnetT > 0) H.magnetT -= dt;
  if (H.absorbT > 0) H.absorbT -= dt;
  H.at += dt;
  if (H.st === H_DEAD) return;

  // movement (8 directions, constant speed)
  let mx = input.mx, my = input.my;
  if (mx || my) {
    const a = Math.round(Math.atan2(my, mx) / (Math.PI / 4)) * (Math.PI / 4);
    mx = Math.cos(a); my = Math.sin(a);
    if (Math.abs(mx) < 1e-6) mx = 0; if (Math.abs(my) < 1e-6) my = 0;
  }
  H.mvx = mx; H.mvy = my;
  H.moving = !!(mx || my);
  if (H.dashT > 0) {
    H.dashT -= dt;
    const sp = 210;
    H.x += H.dx * sp * dt; H.y += H.dy * sp * dt;
    H.ghostT -= dt;
    if (H.ghostT <= 0) {
      H.ghostT = 0.03;
      const gh = grab(GHOSTS);
      if (gh) { const m = heroMeta(); gh.x = H.x; gh.y = H.y; gh.m = m; gh.fi = animFrame(m, H.at); gh.flip = H.face < 0 && H.dir === 0; gh.t = 0; }
      else { for (let i = 0; i < GHOSTS.length; i++) if (GHOSTS[i].t > 0.15) GHOSTS[i].on = false; }
    }
    if (H.cores[CO_EMBER]) {
      H.fireT -= dt;
      if (H.fireT <= 0) { H.fireT = 0.04; const hz = grab(HAZ); if (hz) { hz.x = H.x; hz.y = H.y; hz.t = 0; hz.life = 2.2; hz.tick = 0; hz.dmg = 3 * H.cores[CO_EMBER]; } }
    }
    const bm = H.cls === 'blademaster';
    if (bm && Math.random() < 0.6) fx('fx_slash', H.x + rnd(-3, 3), H.y - 6 + rnd(-3, 3), Math.atan2(H.dy, H.dx), 2);
    for (let i = 0; i < ENEMIES.length; i++) {
      const e = ENEMIES[i];
      if (!e.on || e.st === E_DIE || e.st === E_SPAWN || e.dashHit === G.dashId) continue;
      const dx = e.x - H.x, dy = e.y - H.y, rr = (bm ? 14 : 10) + e.def.r;
      if (dx * dx + dy * dy < rr * rr) {
        e.dashHit = G.dashId;
        const crit = Math.random() < critChance();
        damageEnemy(e, H.def.dmg * heroDmgMult() * (bm ? 1.6 : 0.8) * (crit ? 2 : 1), crit, H.dx * 20, H.dy * 20, true);
      }
    }
  } else if (H.moving) {
    const sp = heroSpeed() * (H.st === H_ATK ? 0.75 : 1);
    H.x += mx * sp * dt; H.y += my * sp * dt;
  }
  H.x = clamp(fin(H.x, 97), HAR.x0, HAR.x1); H.y = clamp(fin(H.y, 200), HAR.y0, HAR.y1);

  // facing / direction for 8-dir animation
  if (H.st !== H_ATK && H.moving) {
    if (Math.abs(mx) > 0.1) H.face = mx > 0 ? 1 : -1;
    if (Math.abs(my) > 0.1 && Math.abs(mx) < 0.1) H.dir = my > 0 ? 1 : 2; else H.dir = 0;
  }

  // auto attack
  if (H.atkCd > 0) H.atkCd -= dt;
  if (H.st === H_ATK) {
    if (!H.struck && H.at >= 1 / 16) { H.struck = true; heroStrike(); }
    if (H.at >= animLen(HM[H.cls].attack)) { H.st = H.moving ? H_RUN : H_IDLE; H.at = 0; }
  } else if (H.st === H_HURT) {
    if (H.at >= 0.18) { H.st = H.moving ? H_RUN : H_IDLE; H.at = 0; }
  } else {
    const want = H.moving ? H_RUN : H_IDLE;
    if (H.st !== want) { H.st = want; H.at = 0; }
    if (H.atkCd <= 0 && H.dashT <= 0) {
      const t = nearestEnemy(H.x, H.y - 7, heroRange() + 10, null);
      if (t) {
        H.st = H_ATK; H.at = 0; H.struck = false; H.dir = 0;
        H.atkAng = Math.atan2((t.y - t.def.h * 0.4) - (H.y - 7), t.x - H.x);
        H.face = Math.cos(H.atkAng) >= 0 ? 1 : -1;
        H.atkCd = H.def.cd;
      }
    }
  }

  // class passives
  const mult = heroDmgMult();
  if (H.cls === 'starseer') {
    H.starT -= dt;
    if (H.starT <= 0) {
      const t = nearestEnemy(H.x, H.y - 8, 130, null);
      if (t) {
        H.starT = 1.2;
        const p = grab(PROJ);
        if (p) {
          p.k = 0; p.x = H.x; p.y = H.y - 14; const a = Math.atan2(t.y - p.y, t.x - p.x);
          p.vx = Math.cos(a) * 30; p.vy = -60; p.t = 0; p.life = 2.5; p.dmg = H.def.dmg * 1.5 * mult; p.m = M.fx_star; p.hn = 0; p.tgt = t;
        }
      } else H.starT = 0.2;
    }
  }
  if (H.cls === 'reaper') {
    H.skullT -= dt;
    if (H.skullT <= 0) { H.skullT = 0.6; areaDamage(H.x, H.y - 4, 22, H.def.dmg * 0.3 * mult, 10, true); }
  }
  updateAuras(dt, mult);
}

function heroMeta() {
  const hm = HM[H.cls];
  if (H.st === H_DEAD) return hm.death;
  if (H.st === H_ATK) return hm.attack;
  if (H.st === H_HURT) return hm.hurt;
  if (H.st === H_RUN || H.dashT > 0) return H.dir === 1 ? hm.runD : H.dir === 2 ? hm.runU : hm.run;
  return hm.idle;
}

/* ---------------- auras ---------------- */
function auraPos(k, i, n, out) {
  // returns orbit position for orbiter i of aura kind k (writes into out[0..1])
  const R = [20, 28, 12, 22, 16, 14][k];
  const spd = [3.2, -2.5, 4, 1.2, 2.2, -3][k];
  const a = H.auraPh * spd + i * 6.2832 / n + k;
  out[0] = H.x + Math.cos(a) * R; out[1] = H.y - 7 + Math.sin(a) * R * 0.8;
}
const _ap = new Float32Array(2);
const AURA_N = [3, 2, 1, 4, 1, 1];
function updateAuras(dt, mult) {
  H.auraPh += dt;
  for (let ai = 0; ai < H.auras.length; ai++) {
    const k = H.auras[ai], lv = H.auraLv[k], dm = mult * (1 + 0.5 * (lv - 1)) * (1 + 0.03 * (G.wave - 1));
    if (k === 0 || k === 1) { // contact orbiters
      const n = AURA_N[k];
      for (let o = 0; o < n; o++) {
        auraPos(k, o, n, _ap);
        for (let i = 0; i < ENEMIES.length; i++) {
          const e = ENEMIES[i];
          if (!e.on || e.st === E_DIE || e.st === E_SPAWN || e.auraCd[k] > 0) continue;
          const dx = e.x - _ap[0], dy = (e.y - e.def.h * 0.4) - _ap[1], rr = 6 + e.def.r;
          if (dx * dx + dy * dy < rr * rr) {
            e.auraCd[k] = k === 0 ? 0.4 : 0.5;
            damageEnemy(e, (k === 0 ? 7 : 6) * dm, false, dx * 3, dy * 3, false);
            if (k === 1) e.slowT = 1.5;
            if (k === 0) burst(_ap[0], _ap[1], 2, [C.OR, C.R3], 30, 0.25);
          }
        }
      }
    } else {
      H.auraT[k] -= dt;
      if (H.auraT[k] > 0) continue;
      if (k === 2) { // chain lightning
        H.auraT[k] = 1.4;
        let src = null, sx = H.x, sy = H.y - 10;
        let t = nearestEnemy(sx, sy, 75, null);
        for (let j = 0; j < 3 && t; j++) {
          const b = grab(BOLTS);
          const ty = t.y - t.def.h * 0.5;
          if (b) { b.x0 = sx; b.y0 = sy; b.x1 = t.x; b.y1 = ty; b.t = 0; }
          damageEnemy(t, 12 * dm, false, 0, 0, false);
          sx = t.x; sy = ty; src = t;
          t = nearestEnemy(sx, sy, 45, src);
        }
        if (src) sfx('stop');
      } else if (k === 3) { // poison cloud
        H.auraT[k] = 0.5;
        for (let i = 0; i < ENEMIES.length; i++) {
          const e = ENEMIES[i];
          if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
          const dx = e.x - H.x, dy = e.y - H.y;
          if (dx * dx + dy * dy < 28 * 28) damageEnemy(e, 3 * dm, false, 0, 0, false);
        }
        const f = grab(FX); if (f) { f.m = M.fx_puff; f.x = H.x + rnd(-20, 20); f.y = H.y - 4 + rnd(-14, 10); f.t = 0; f.ang = 0; f.sc = 1; f.flip = false; f.follow = false; }
      } else if (k === 4) { // bone sentry
        H.auraT[k] = 1.0;
        auraPos(4, 0, 1, _ap);
        const t = nearestEnemy(_ap[0], _ap[1], 100, null);
        if (t) {
          const p = grab(PROJ);
          if (p) {
            const a = Math.atan2((t.y - t.def.h * 0.4) - _ap[1], t.x - _ap[0]);
            p.k = 4; p.x = _ap[0]; p.y = _ap[1]; p.vx = Math.cos(a) * 140; p.vy = Math.sin(a) * 140; p.t = 0; p.life = 1; p.dmg = 11 * dm; p.m = M.fx_bone; p.hn = 0; p.tgt = null;
          }
        } else H.auraT[k] = 0.2;
      } else if (k === 5) { // void pull
        H.auraT[k] = 3;
        ring(H.x, H.y - 4, 55, 4, 0.45, C.V2, 2);
        for (let i = 0; i < ENEMIES.length; i++) {
          const e = ENEMIES[i];
          if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
          const dx = e.x - H.x, dy = e.y - H.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 55 + e.def.r) {
            const l = d || 1;
            e.kx -= dx / l * 110; e.ky -= dy / l * 110;
            damageEnemy(e, 8 * dm, false, 0, 0, false);
          }
        }
      }
    }
  }
}
function addAura(k) {
  if (H.auraLv[k] > 0) {
    H.auraLv[k] = Math.min(3, H.auraLv[k] + 1);
    banner(AB[k].name + ' 강화', AB[k].col, '오라 ' + H.auraLv[k] + '단계', 'w', 1.4);
  } else {
    if (H.auras.length >= 3) { const old = H.auras.shift(); H.auraLv[old] = 0; }
    H.auras.push(k); H.auraLv[k] = 1; H.auraT[k] = 0.5;
    codexAdd('aura_' + k, AB[k].name);
    banner(AB[k].name, AB[k].col, '오라 흡수', 'w', 1.4);
  }
}

/* ---------------- enemies ---------------- */
function enemyAttackHit(e, range) {
  const dx = H.x - e.x, dy = H.y - e.y;
  if (dx * dx + dy * dy < range * range) hurtHero(e.dmg, e);
}
function shootEnemy(x, y, ang, spd, dmg, m) {
  const p = grab(PROJ); if (!p) return;
  p.k = 2; p.x = x; p.y = y; p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd; p.t = 0; p.life = 3; p.dmg = dmg; p.m = m; p.hn = 0; p.tgt = null;
}

function updateEnemies(dtR) {
  const ts = enemyTimeScale();
  let alive = 0;
  const slowField = H.cls === 'starseer';
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on) continue;
    if (e.flash > 0) e.flash -= dtR;
    const dt = dtR * ts;
    e.at += dt;
    if (e.st === E_DIE) {
      if (e.at >= animLen(e.m.death) + 0.25) { e.on = false; if (e === G.bossRef) G.bossRef = null; }
      continue;
    }
    alive++;
    if (e.st === E_SPAWN) { if (e.at >= (e.def.boss ? 1.0 : 0.5)) { e.st = E_MOVE; e.at = 0; } continue; }
    for (let k = 0; k < 6; k++) if (e.auraCd[k] > 0) e.auraCd[k] -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.cd > 0) e.cd -= dt;
    const d = e.def;
    let sp = e.spd * (e.slowT > 0 ? 0.55 : 1);
    const dx = H.x - e.x, dy = H.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
    if (slowField && dist < 38) sp *= 0.55;
    // knockback integration
    e.x += e.kx * dt; e.y += e.ky * dt;
    const kd = Math.pow(0.0005, dt);
    e.kx *= kd; e.ky *= kd;

    if (e.vr === 2) { // void altar pulse
      e.pulse -= dt;
      if (e.pulse <= 0) {
        e.pulse = 2.2; ring(e.x, e.y - 4, 3, 26, 0.35, C.PK, 0);
        if (dist < 26) hurtHero(e.dmg * 0.7, null);
      }
    }
    if (e.vr === 1) { e.spark -= dt; if (e.spark <= 0) { e.spark = 0.25; particle(e.x + rnd(-6, 6), e.y - rnd(2, d.h), 0, -10, 0, 0.5, C.YL, 1); } }

    if (d.boss) { updateBoss(e, dt, dx, dy, dist, sp); }
    else if (e.st === E_MOVE) {
      if (Math.abs(dx) > 2) e.face = dx > 0 ? 1 : -1;
      const inRange = dist < d.atkR + 5;
      if (inRange && e.cd <= 0 && H.st !== H_DEAD) { e.st = E_ATK; e.at = 0; e.struck = false; e.tx = H.x; e.ty = H.y; }
      else if (!(d.ranged && dist < d.atkR * 0.7)) {
        let mx = dx / dist, my = dy / dist;
        if (d.fly) { e.wob += dt * 5; mx += Math.cos(e.wob) * 0.6; my += Math.sin(e.wob * 1.3) * 0.6; }
        if (e.t === 3) sp *= 0.6 + 0.8 * Math.max(0, Math.sin(e.at * 7)); // slime hop
        if (!inRange || d.ranged) { e.x += mx * sp * dt; e.y += my * sp * dt; }
      }
    } else if (e.st === E_ATK) {
      const m = e.m.attack;
      if (d.elite) {
        if (!e.struck && e.at >= 3 / m.fps) {
          e.struck = true;
          const ax = e.x + e.face * 10, ay = e.y;
          ring(ax, ay - 2, 4, 22, 0.3, C.OR, 0); shake(0.2);
          const ddx = H.x - ax, ddy = H.y - ay;
          if (ddx * ddx + ddy * ddy < 22 * 22) hurtHero(e.dmg, e);
          burst(ax, ay, 8, [C.L1, C.P3], 50, 0.4);
        }
      } else if (!e.struck && e.at >= 2 / m.fps) {
        e.struck = true;
        if (d.ranged) { const hy = e.y - 9; shootEnemy(e.x + e.face * 4, hy, Math.atan2((H.y - 7) - hy, H.x - e.x), 78, e.dmg, M.fx_skull); }
        else { enemyAttackHit(e, d.atkR + 6); if (e.t === 1) { e.kx += dx / dist * 60; e.ky += dy / dist * 60; } }
      }
      if (e.at >= animLen(m)) { e.st = E_MOVE; e.at = 0; e.cd = d.atkCd * rnd(0.85, 1.15); }
    } else if (e.st === E_HURT) {
      if (e.at >= 0.14) { e.st = E_MOVE; e.at = 0; }
    }
    e.x = clamp(fin(e.x, 97), AR.x0 - 4, AR.x1 + 4); e.y = clamp(fin(e.y, 150), AR.y0 - 6, AR.y1 + 4);
  }
  // separation (O(n^2), n<=64)
  for (let i = 0; i < ENEMIES.length; i++) {
    const a = ENEMIES[i];
    if (!a.on || a.st === E_DIE || a.st === E_SPAWN) continue;
    for (let j = i + 1; j < ENEMIES.length; j++) {
      const b = ENEMIES[j];
      if (!b.on || b.st === E_DIE || b.st === E_SPAWN) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.def.r + b.def.r;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2), push = (rr - d) * 0.5, nx = dx / d, ny = dy / d;
        const wa = a.def.boss ? 0.1 : a.def.elite ? 0.4 : 1, wb = b.def.boss ? 0.1 : b.def.elite ? 0.4 : 1;
        a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb;
      }
    }
  }
  G.alive = alive;
}

function updateBoss(e, dt, dx, dy, dist, sp) {
  const d = e.def;
  if (e.ph === 1 && e.hp < e.mhp * 0.5) {
    e.ph = 2; e.tA = 1.2; e.m = EMB2; banner('폭군 2단계', 'r', '주조장이 불탄다', 'o', 0.9, 'icon_kills'); sfx('boss'); shake(0.6); flash(C.R3, 0.35);
    summon(e, 4);
    // (R5) no free heal at phase 2: the comeback comes from LAST STAND / FATE ALIGNS / FATE HAND
  }
  // R6 enrage: from 45 s, +10% attack every 5 s
  e.bt += dt;
  if (e.bt >= BOSS_ENRAGE_T) {
    const n = 1 + Math.floor((e.bt - BOSS_ENRAGE_T) / 5);
    if (n !== e.enr) { e.enr = n; e.dmg = e.dmg0 * (1 + 0.1 * n); if (n === 1) { banner('격노', 'r', '폭군의 공격력이 오른다', 'o', 1.2, 'icon_kills'); sfx('boss'); flash(C.R2, 0.25); } }
  }
  e.tA -= dt;
  if (e.st === E_MOVE) {
    if (Math.abs(dx) > 3) e.face = dx > 0 ? 1 : -1;
    if (e.tA <= 0) {
      const r = Math.random();
      if (e.ph === 1) { e.st = E_CAST; e.at = 0; e.tB = 0; e.struck = false; }
      else if (r < 0.4) { e.st = E_WIND; e.at = 0; const l = dist || 1; e.chx = dx / l; e.chy = dy / l; }
      else if (r < 0.7) { e.st = E_CAST; e.at = 0; e.tB = 1; e.struck = false; }
      else { e.st = E_CAST; e.at = 0; e.tB = 0; e.struck = false; }
      return;
    }
    if (dist < d.atkR + 4 && e.cd <= 0) { e.st = E_ATK; e.at = 0; e.struck = false; return; }
    e.x += dx / dist * sp * dt; e.y += dy / dist * sp * dt;
  } else if (e.st === E_ATK) {
    const m = e.m.attack;
    if (!e.struck && e.at >= 4 / m.fps) {
      e.struck = true;
      const ax = e.x + e.face * 14, ay = e.y;
      ring(ax, ay, 4, 30, 0.35, C.OR, 0); shake(0.5); sfx('nova');
      burst(ax, ay, 14, [C.OR, C.YL, C.P3], 80, 0.5);
      const ddx = H.x - ax, ddy = H.y - ay;
      if (ddx * ddx + ddy * ddy < 30 * 30) hurtHero(e.dmg, null);
    }
    if (e.at >= animLen(m)) { e.st = E_MOVE; e.at = 0; e.cd = e.ph === 2 ? 1.4 : 2.0; }
  } else if (e.st === E_CAST) {
    if (!e.struck && e.at >= (e.ph === 2 ? 0.55 : 0.8)) {
      e.struck = true;
      if (e.tB === 1) { summon(e, 4); }
      else { // ring slam: radial bolts
        const n = e.ph === 2 ? 20 : 16, off = Math.random();
        for (let k = 0; k < n; k++) shootEnemy(e.x, e.y - 14, (k + off) / n * 6.2832, 64, e.dmg * 0.2, M.fx_bolt_e);
        if (e.ph === 2) for (let k = 0; k < n; k++) shootEnemy(e.x, e.y - 14, (k + off + 0.5) / n * 6.2832, 40, e.dmg * 0.15, M.fx_bolt_e);
        ring(e.x, e.y - 4, 6, 40, 0.4, C.R3, 0); shake(0.4); sfx('nova');
      }
    }
    if (e.at >= (e.ph === 2 ? 0.9 : 1.2)) { e.st = E_MOVE; e.at = 0; e.tA = e.ph === 2 ? rnd(1.8, 2.6) : rnd(3, 4); }
  } else if (e.st === E_WIND) {
    if (e.at >= 0.7) { e.st = E_CHARGE; e.at = 0; e.hitHero = false; sfx('dash'); }
  } else if (e.st === E_CHARGE) {
    e.x += e.chx * 150 * dt; e.y += e.chy * 150 * dt;
    if (Math.random() < 0.5) particle(e.x, e.y - 2, rnd(-20, 20), rnd(-30, -5), 60, 0.4, C.OR, 2);
    if (!e.hitHero && dist < d.r + 8) { e.hitHero = true; hurtHero(e.dmg, null); }
    if (e.at >= 0.55 || e.x <= AR.x0 || e.x >= AR.x1 || e.y <= AR.y0 || e.y >= AR.y1) {
      e.st = E_MOVE; e.at = 0; e.tA = rnd(2.5, 4); shake(0.4);
    }
  }
}
function summon(e, n) {
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.2832;
    const s = spawnEnemy(Math.random() < 0.5 ? 0 : 1, clamp(e.x + Math.cos(a) * 26, AR.x0, AR.x1), clamp(e.y + Math.sin(a) * 20, AR.y0, AR.y1), 0);
    if (!s) break;
  }
}

/* ---------------- projectiles, orbs, misc ---------------- */
function updateProjectiles(dt) {
  const ts = enemyTimeScale();
  for (let i = 0; i < PROJ.length; i++) {
    const p = PROJ[i];
    if (!p.on) continue;
    const enemy = p.k === 2;
    const pdt = enemy ? dt * ts : dt;
    p.t += pdt;
    if (p.k === 0) { // homing star
      const t = p.tgt;
      if (t && t.on && t.st !== E_DIE) {
        const ax = t.x - p.x, ay = (t.y - t.def.h * 0.5) - p.y, l = Math.sqrt(ax * ax + ay * ay) || 1;
        p.vx += ax / l * 420 * pdt; p.vy += ay / l * 420 * pdt;
      } else p.tgt = nearestEnemy(p.x, p.y, 90, null);
      const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sp > 120) { p.vx *= 120 / sp; p.vy *= 120 / sp; }
      if (Math.random() < 0.4) particle(p.x, p.y, 0, 0, 0, 0.25, C.YL, 1);
    }
    p.x += p.vx * pdt; p.y += p.vy * pdt;
    p.ang = Math.atan2(p.vy, p.vx);
    if (p.t > p.life || p.x < -10 || p.x > VW + 10 || p.y < ARENA_TOP - 10 || p.y > ARENA_BOT + 6 || !(p.x === p.x)) { p.on = false; continue; }
    if (enemy) {
      const dx = H.x - p.x, dy = (H.y - 7) - p.y;
      if (dx * dx + dy * dy < 7 * 7) { hurtHero(p.dmg, null, p.x - p.vx, p.y - p.vy); p.on = false; burst(p.x, p.y, 4, [C.B3, C.L2], 30, 0.3); }
      continue;
    }
    for (let j = 0; j < ENEMIES.length; j++) {
      const e = ENEMIES[j];
      if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
      const dx = e.x - p.x, dy = (e.y - e.def.h * 0.45) - p.y, rr = e.def.r + 4;
      if (dx * dx + dy * dy > rr * rr) continue;
      let seen = false;
      for (let h = 0; h < p.hn; h++) if (p.hits[h] === e.id) { seen = true; break; }
      if (seen) continue;
      if (p.hn < 10) p.hits[p.hn++] = e.id;
      const crit = Math.random() < critChance();
      damageEnemy(e, p.dmg * (crit ? 2 : 1), crit, p.vx * 0.5, p.vy * 0.5, false);
      if (p.k !== 1) { p.on = false; break; }
    }
  }
}

function collectOrb(o) {
  o.on = false;
  if (o.k === 0) {
    const g = o.val;
    G.gold += g; G.score += g + 5 * H.cores[CO_MIDAS] * g; sfx('coin');
  } else if (o.k === 1) { healHero(o.val, true); sfx('buff'); }
  else if (o.k === 2) { const c = randomCore(); if (c >= 0) { addCore(c); banner('희귀 코어', 'c', CORES[c].name, 'w', 1.3); } else { G.gold += 30; } sfx('card'); }
  else if (o.k === 3) { // gamble core
    const r = Math.random();
    if (r < 0.5) { const c = randomCore(); if (c >= 0) { addCore(c); banner('도박 성공', 'p', CORES[c].name, 'w', 1.3); } }
    else if (r < 0.8) { SLOT.mom = Math.min(maxMom(), SLOT.mom + 2); banner('도박 성공', 'p', '스핀 +2', 'w', 1.3); }
    else { H.hp = Math.max(1, H.hp - 15); banner('저주!', 'r', '체력 -15', 'r', 1.3); shake(0.3); }
    sfx('variant');
  } else if (o.k === 4) { // mote absorbed
    H.absorbT = 0.6; addAura(o.ab); sfx('absorb'); flash(C.V2, 0.2);
    ring(H.x, H.y - 7, 2, 30, 0.5, C.V2, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; particle(H.x + Math.cos(a) * 26, H.y - 7 + Math.sin(a) * 20, -Math.cos(a) * 50, -Math.sin(a) * 40, 0, 0.5, C.V2, 1); }
  }
}
function updateOrbs(dt) {
  const mag = H.magnetT > 0;
  for (let i = 0; i < ORBS.length; i++) {
    const o = ORBS[i];
    if (!o.on) continue;
    o.t += dt;
    if (o.t > o.life) { o.on = false; continue; }
    o.vz -= 260 * dt; o.z += o.vz * dt; if (o.z < 0) { o.z = 0; o.vz = -o.vz * 0.35; if (o.vz < 12) o.vz = 0; }
    o.x += o.vx * dt; o.y += o.vy * dt;
    const dr = Math.pow(0.02, dt); o.vx *= dr; o.vy *= dr;
    const dx = H.x - o.x, dy = (H.y - 4) - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const magR = o.k === 4 ? 8 : (mag && o.k === 0 ? 400 : 24);
    if (o.t > 0.35 && d < magR && H.st !== H_DEAD) {
      const s = o.k === 4 ? 40 : (mag ? 200 : 120);
      o.x += dx / d * s * dt; o.y += dy / d * s * dt;
    }
    if (o.t > 0.35 && d < 6 && H.st !== H_DEAD) collectOrb(o);
    o.x = clamp(fin(o.x, 97), AR.x0, AR.x1); o.y = clamp(fin(o.y, 200), AR.y0, AR.y1);
  }
}

function updateMisc(dt) {
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i]; if (!p.on) continue;
    p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = 0; i < NUMS.length; i++) {
    const n = NUMS[i]; if (!n.on) continue;
    n.t += dt; if (n.t > 0.5) { n.on = false; continue; }
    n.y += n.vy * dt;
  }
  for (let i = 0; i < FX.length; i++) {
    const f = FX[i]; if (!f.on) continue;
    f.t += dt;
    if (f.follow) { f.x = H.x + f.ox; f.y = H.y + f.oy; }
    if (!f.m || (!f.m.loop && animDone(f.m, f.t)) || f.t > 2) f.on = false;
  }
  for (let i = 0; i < RINGS.length; i++) { const r = RINGS[i]; if (!r.on) continue; r.t += dt; if (r.t >= r.dur) r.on = false; }
  for (let i = 0; i < BOLTS.length; i++) { const b = BOLTS[i]; if (!b.on) continue; b.t += dt; if (b.t > 0.18) b.on = false; }
  for (let i = 0; i < GHOSTS.length; i++) { const g = GHOSTS[i]; if (!g.on) continue; g.t += dt; if (g.t > 0.2) g.on = false; }
  for (let i = 0; i < HAZ.length; i++) {
    const h = HAZ[i]; if (!h.on) continue;
    h.t += dt; if (h.t > h.life) { h.on = false; continue; }
    h.tick -= dt;
    if (h.tick <= 0) {
      h.tick = 0.4;
      for (let j = 0; j < ENEMIES.length; j++) {
        const e = ENEMIES[j];
        if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
        const dx = e.x - h.x, dy = e.y - h.y;
        if (dx * dx + dy * dy < 64) damageEnemy(e, h.dmg * heroDmgMult(), false, 0, 0, false);
      }
    }
  }
  if (G.bossDie > 0) {
    const t0 = G.bossDie; G.bossDie += dt;
    for (let k = 0; k < 3; k++) { const at = k * 0.4; if (t0 < at && G.bossDie >= at) { G.flashFull = true; flash(C.CR, 0.18); shake(0.6); sfx('nova'); } }
    if (t0 < 1.2 && G.bossDie >= 1.2) { G.flashFull = true; flash(C.CR, 0.6); G.bossDie = 0; }
  }
  G.vampPool = Math.min(4 * H.cores[CO_VAMP], (G.vampPool || 0) + dt * 2.5 * H.cores[CO_VAMP]); // vampire heal is throttled per second
  if (G.banner.t < 99) G.banner.t += dt;
  if (G.toast.t < 99) G.toast.t += dt;
  if (G.flash > 0) G.flash -= dt;
  G.trauma = Math.max(0, G.trauma - dt * 1.6);
}

/* ---------------- slot machine ---------------- */
function trySpin() {
  if (G.state !== ST_RUN || H.st === H_DEAD) return false;
  if (SLOT.spinning || SLOT.resolveT > 0) return false;
  if (SLOT.mom <= 0) { toast('스핀 없음', 'r'); sfx('miss'); return false; }
  SLOT.mom--;
  G.stats.spins++;
  // decide result (luck-first: reels lean toward matching; pity guarantees a triple every 5 dry spins)
  // the result was rolled in advance and is shown on the spin button (다음 심볼 미리보기)
  const r = SLOT.res;
  if (G.fateAlign > 0) { G.fateAlign = 0; prepNext(); }
  r[0] = SLOT.next[0]; r[1] = SLOT.next[1]; r[2] = SLOT.next[2];
  for (let k = 0; k < 3; k++) {
    SLOT.from[k] = SLOT.pos[k];
    const target = Math.floor(SLOT.pos[k]) + 12 + k * 4;
    SLOT.to[k] = target;
    SLOT.strips[k][target % 16] = r[k];
    SLOT.stopped[k] = 0;
    SLOT.lastCell[k] = Math.floor(SLOT.pos[k]);
  }
  SLOT.spinning = true; SLOT.t = 0;
  sfx('spin');
  return true;
}
// roll the next spin now (pity >= 4 or FATE ALIGNS force a triple) so the HUD can preview it honestly
function prepNext() {
  metaRoll(G.fateAlign > 0 || SLOT.pity >= 4);
  SLOT.next[0] = SLOT.res[0]; SLOT.next[1] = SLOT.res[1]; SLOT.next[2] = SLOT.res[2];
}
function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function updateSlot(dt) {
  if (SLOT.glow > 0) SLOT.glow -= dt;
  if (G.echoT > 0) {
    G.echoT -= dt;
    if (G.echoT <= 0) { toast('메아리!', 'g'); applySlot(G.echo, 0.5, true); }
  }
  if (SLOT.resolveT > 0) { SLOT.resolveT -= dt; if (SLOT.resolveT <= 0) resolveSlot(); }
  if (!SLOT.spinning) return;
  SLOT.t += dt;
  let all = true;
  for (let k = 0; k < 3; k++) {
    if (SLOT.stopped[k]) continue;
    const u = Math.min(1, SLOT.t / SLOT.dur[k]);
    SLOT.pos[k] = SLOT.from[k] + (SLOT.to[k] - SLOT.from[k]) * easeInOut(u);
    const cell = Math.floor(SLOT.pos[k]);
    if (cell !== SLOT.lastCell[k]) { SLOT.lastCell[k] = cell; sfx('tick'); }
    if (u >= 1) { SLOT.stopped[k] = 1; SLOT.pos[k] = SLOT.to[k] % 16; sfx('stop'); shake(0.05); }
    else all = false;
  }
  if (all) { SLOT.spinning = false; SLOT.resolveT = 0.08; }
}
function resolveSlot() {
  const r = SLOT.res;
  const r0 = r[0], r1 = r[1], r2 = r[2];
  const matched = applySlot(r, 1, false);
  r[0] = r0; r[1] = r1; r[2] = r2;
  const sv0 = SLOT.res[0], sv1 = SLOT.res[1], sv2 = SLOT.res[2];
  prepNext();
  SLOT.res[0] = sv0; SLOT.res[1] = sv1; SLOT.res[2] = sv2;
  if (matched) SLOT.combo++; else SLOT.combo = 0;
  if (H.cores[CO_ECHO] && matched && Math.random() < ECHO_CH[H.cores[CO_ECHO]]) {
    G.echo[0] = r[0]; G.echo[1] = r[1]; G.echo[2] = r[2]; G.echoT = 0.6;
  }
}
// returns true when any match happened
function applySlot(r, powerMul, isEcho) {
  const a = r[0], b = r[1], c = r[2];
  const p = (1 + 0.1 * Math.min(SLOT.combo, 5)) * powerMul;
  const mult = heroDmgMult();
  SLOT.glow = 0.6;
  if (a === b && b === c) {
    if (!isEcho) { SLOT.pity = 0; G.stats.triples++; H.counts[a]++; if (a === S_COIN) G.coinTriples++; G.triT = 8; tryFusion(a); }
    let label = '';
    if (a === S_SWORD) {
      label = '칼날 폭풍';
      for (let k = 0; k < 8; k++) {
        const pr = grab(PROJ); if (!pr) break;
        const ang = k / 8 * 6.2832;
        pr.k = 1; pr.x = H.x; pr.y = H.y - 7; pr.vx = Math.cos(ang) * 115; pr.vy = Math.sin(ang) * 115; pr.t = 0; pr.life = 0.85;
        pr.dmg = H.def.dmg * 2.4 * mult * p; pr.m = M.fx_slash; pr.hn = 0; pr.tgt = null;
      }
      sfx('swing'); shake(0.3);
    } else if (a === S_SHIELD) {
      label = '방벽 강타';
      H.shield = Math.min(120, H.shield + 50 * p);
      ring(H.x, H.y - 6, 4, 50, 0.4, C.B3, 0);
      areaDamage(H.x, H.y - 6, 50, H.def.dmg * 1.5 * mult * p, 220, false);
      sfx('nova'); shake(0.35);
    } else if (a === S_SKULL) {
      label = '흡수 폭발';
      ring(H.x, H.y - 6, 60, 4, 0.5, C.G3, 2);
      ring(H.x, H.y - 6, 4, 60, 0.5, C.G2, 0);
      areaDamage(H.x, H.y - 6, 60, H.def.dmg * 3 * mult * p, 60, false);
      healHero(H.mhp * 0.12 * p, true); // R6: 20% -> 12%
      sfx('nova'); shake(0.35);
    } else if (a === S_STAR) {
      if (!isEcho && !H.evolved) {
        H.charges = 3; label = '운명의 별';
        startEvolve(r);
        return true;
      }
      label = '운명 질주';
      H.rushT = 6 * Math.max(0.5, powerMul);
      G.stats.jackpots++;
      flash(C.YL, 0.5); shake(0.5); sfx('jackpot');
      for (let k = 0; k < 24; k++) { const ang = k / 24 * 6.28; particle(H.x, H.y - 8, Math.cos(ang) * 90, Math.sin(ang) * 90, 0, 0.6, k % 2 ? C.YL : C.V2, 2); }
    } else if (a === S_COIN) {
      label = '영혼 폭발';
      const g = Math.round(30 * p);
      for (let k = 0; k < 12; k++) orb(0, H.x + rnd(-10, 10), H.y - 6, Math.ceil(g / 12), 0);
      addSouls(Math.round(4 * G.wave * soulMul() * p)); toast('영혼 +' + Math.round(4 * G.wave * soulMul() * p), 'p', 'icon_gem');
      H.magnetT = 4; sfx('coin');
    } else {
      label = '작은 운명'; healHero(15 * p, true); sfx('buff');
    }
    banner(label, a === S_STAR ? 'y' : a === S_SKULL ? 'g' : a === S_SHIELD ? 'c' : a === S_COIN ? 'y' : 'o', isEcho ? '메아리' : '트리플', 'w', 0.9, SYM_ICON[a]);
    if (a !== S_STAR || label !== '운명 질주') if (!isEcho) sfx('jackpot');
    // evolution charge
    if (!isEcho && !H.evolved) {
      H.charges = Math.min(3, H.charges + 1);
      if (H.charges >= 3) startEvolve(r);
    }
    return true;
  }
  let pair = -1;
  if (a === b || a === c) pair = a; else if (b === c) pair = b;
  if (pair >= 0) {
    if (!isEcho) SLOT.pity++;
    let label = '';
    if (pair === S_SWORD) { label = '공격력 +20% 5초'; H.buffDmgT = 5 * p; }
    else if (pair === S_SHIELD) { label = '방어막 +15'; H.shield = Math.min(120, H.shield + 15 * p); }
    else if (pair === S_SKULL) { label = '영혼 흡수'; healHero(6 * p, true); ring(H.x, H.y - 6, 4, 30, 0.3, C.G2, 0); areaDamage(H.x, H.y - 6, 30, H.def.dmg * mult * p, 60, false); }
    else if (pair === S_STAR) { label = '치명타 +25% 5초'; H.buffCritT = 5 * p; }
    else if (pair === S_COIN) { const sv = Math.round(G.wave * soulMul() * p); label = '영혼 +' + sv; addSouls(sv); G.gold += Math.round(10 * p); G.score += Math.round(10 * p); sfx('coin'); }
    else { label = '작은 회복'; healHero(8 * p, true); }
    banner(label, 'w', '', 'd', 0.9, SYM_ICON[pair]);
    sfx('buff');
    return true;
  }
  if (!isEcho) SLOT.pity++;
  G.gold += 2; banner('꽝 · 운명 +1', 'd', '', 'd', 0.9, 'icon_fate'); sfx('miss');
  return false;
}

/* ---------------- evolution ---------------- */
function startEvolve(r) {
  if (H.evolved) return;
  let dom = r[0];
  if (dom > S_STAR) { // COIN / blanks: pick the symbol fate favoured most so far
    let best = 0, bc = -1;
    for (let s = 0; s < 4; s++) if (H.counts[s] > bc) { bc = H.counts[s]; best = s; }
    dom = best;
  }
  const cls = CLASS_BY_SYM[dom];
  H.evolved = true; H.charges = 3;
  G.evo.t = 0; G.evo.cls = cls;
  setClass(cls);
  H.st = H_ATK; H.at = 0; H.struck = true;
  G.state = ST_EVOLVE;
  sfx('evolve'); flash(C.CR, 0.4);
}
function updateEvolve(dt) {
  G.evo.t += dt;
  H.at += dt;
  if (H.at >= animLen(HM[H.cls].attack) + 0.15) H.at = 0;
  if (G.evo.t >= 1.2) {
    G.state = ST_RUN; H.st = H_IDLE; H.at = 0; H.iT = 1;
    banner(CLASSES[H.cls].title, 'y', '전직 완료', 'w', 1.6);
    ring(H.x, H.y - 7, 4, 60, 0.5, C.YL, 0);
    areaDamage(H.x, H.y - 7, 60, H.def.dmg * 2 * heroDmgMult(), 200, false);
  }
}

/* ---------------- cores / cards ---------------- */
function randomCore() {
  let n = 0;
  for (let i = 0; i < 8; i++) if (H.cores[i] < 3) n++;
  if (!n) return -1;
  let k = rndi(0, n - 1);
  for (let i = 0; i < 8; i++) if (H.cores[i] < 3) { if (k-- === 0) return i; }
  return -1;
}
function addCore(i) {
  if (i < 0 || H.cores[i] >= 3) return;
  H.cores[i]++;
  if (i === CO_MOM) SLOT.mom = Math.min(maxMom(), SLOT.mom + 1);
}
function makeCards() {
  const c0 = G.cards[0], c1 = G.cards[1], c2 = G.cards[2];
  c0.kind = 0; c0.id = randomCore();
  if (c0.id < 0) { c0.kind = 2; c0.id = 1; }
  c1.kind = 1;
  let k = rndi(0, 5);
  for (let t = 0; t < 6 && H.auraLv[k] > 0 && H.auras.length < 3; t++) k = (k + 1) % 6;
  c1.id = k;
  c2.kind = 2; c2.id = 0;
}
function pickCard(i) {
  if (G.state !== ST_WAVE_CLEAR || G.wc !== 1) return false; // only once, only while cards are shown
  i = i | 0;
  if (i < 0 || i > 2) return false;
  if (G.wave >= WAVE_COUNT) return false;
  const c = G.cards[i];
  if (c.kind === 0) { addCore(c.id); codexAdd('core_' + c.id, CORES[c.id].name); banner(CORES[c.id].name, 'c', '코어 ' + H.cores[c.id] + '중첩', 'w', 1.2); }
  else if (c.kind === 1) addAura(c.id);
  else if (c.id === 1) { const sv = 15 * soulMul(); addSouls(sv); G.score += 60; banner('보물', 'y', '영혼 +' + sv, 'w', 1.2); }
  else { healHero(H.mhp * 0.35, true); G.gold += 25; G.score += 25; banner('회복', 'g', '체력 35% 회복', 'y', 1.2); }
  sfx('card');
  G.wc = 2; G.wcT = 0;
  G.cardPick = i;
  // telegraph next wave at the arena edge
  startWave(Math.min(WAVE_COUNT, G.wave + 1));
  G.spawnT = 3.0;
  if (G.wave === WAVE_COUNT) { healHero(H.mhp * BOSS_REST_HEAL, true); toast('폭군 앞 숨 고르기 · 체력 회복', 'g', 'icon_heart'); } // R6: enter the tyrant fight healthy, leave it razor-thin
  return true;
}

/* ---------------- waves ---------------- */
function updateWaves(dt) {
  if (G.state !== ST_RUN) return;
  if (G.qIdx < G.qLen) {
    G.spawnT -= dt;
    if (G.spawnT <= 0 && G.alive < G.maxAlive) {
      const q = G.queue[G.qIdx++];
      spawnEnemy(q.t, q.x, q.y, q.vr);
      G.spawnT = (G.burst > 0 ? 0.14 : Math.max(0.2, 0.7 - 0.04 * G.wave) * rnd(0.6, 1.2)) * (G.ease ? 1.15 : 1);
      if (G.burst > 0) G.burst--;
      if (ET[q.t].elite || ET[q.t].boss) G.spawnT = 1.2;
    }
  } else if (G.alive === 0 && G.victoryT <= 0 && H.st !== H_DEAD) {
    if (G.wave >= WAVE_COUNT) { if (!G.bossRef && G.victoryT <= 0 && G.state === ST_RUN) openDecide(); return; }
    // wave clear
    G.state = ST_WAVE_CLEAR; G.wc = 0; G.wcT = 0;
    G.score += 250;
    addSouls(7 * G.wave * soulMul());
    if (SLOT.mom < maxMom()) SLOT.mom++;
    banner(G.wave + ' 웨이브 완료', 'y', '스핀 +1', 'p', 1.2);
    sfx('wave');
    clearPool(PROJ);
  }
}
function updateWaveClear(dt) {
  G.wcT += dt;
  if (G.wc === 0) { if (G.wcT >= 1.1) { G.wc = 1; G.wcT = 0; makeCards(); G.cardPick = -1; } }
  else if (G.wc === 2) {
    // breather: hero can move/collect while next wave telegraphs
    if (G.wcT >= 3) { G.state = ST_RUN; G.spawnT = 0; banner(G.wave + ' 웨이브', 'r', G.wave === WAVE_COUNT ? '폭군이 깨어난다' : '', 'w', 1.2); }
  }
}

/* ---------------- top-level step ---------------- */
function endRun(victory) {
  if (G.state === ST_GAMEOVER || G.state === ST_DECIDE) return;
  if (victory) { openDecide(); return; }
  bankRun(false);
  G.state = ST_GAMEOVER; G.goT = 0; G.victory = victory;
  musicSet(true, false);
  const b = G.best;
  if (G.state === ST_GAMEOVER && G.goT > 0) return;
  G.wave = clamp(G.wave, 1, WAVE_COUNT);
  const cur = { wave: G.wave, kills: G.kills, gold: G.gold, score: G.score, cls: H.cls, win: victory };
  if (!b || cur.score > b.score) { G.best = cur; G.newBest = true; lsSet('fatefoundry.best', cur); }
}

function update(dt) {
  G.time += dt;
  updateSlotTitleFx(dt);
  metaStateGuard();
  if (G.slowT > 0) { G.slowT -= dt; dt *= 0.3; }
  if (G.spinPop > 0) G.spinPop -= dt;
  if (G.powerUpT > 0) G.powerUpT -= dt;
  if (G.lineT > 0) G.lineT -= dt;
  if (G.state === ST_TITLE || G.state === ST_FORGE || G.state === ST_CODEX) { updateMisc(dt); return; }
  if (G.state === ST_DECIDE) { G.decT += dt; updateMisc(dt); updateOrbs(dt); return; }
  if (G.state === ST_GAMEOVER) { G.goT += dt; updateMisc(dt); updateOrbs(dt); return; }
  if (G.state === ST_EVOLVE) { updateEvolve(dt); updateMisc(dt); return; }
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  if (G.state === ST_WAVE_CLEAR) {
    updateWaveClear(dt);
    if (G.wc !== 1) { updateHero(dt); updateOrbs(dt); updateEnemies(dt); }
    updateMisc(dt);
    return;
  }
  // RUN
  updateHero(dt);
  updateEnemies(dt);
  updateProjectiles(dt);
  updateOrbs(dt);
  updateSlot(dt);
  updateMisc(dt);
  updateWaves(dt);
  metaUpdateRun(dt);
  updateMythic(dt);
  if (G.triT > 0) G.triT -= dt;
  if (H.st === H_DEAD) { G.deadT += dt; if (G.deadT > 1.8) endRun(false); }
  if (G.victoryT > 0) { G.victoryT -= dt; if (G.victoryT <= 0) openDecide(); }
}
function updateSlotTitleFx(dt) { /* reserved for title idle animation timing */ }

/* ================================================================
   Simulation: pools, hero, enemies, slot, waves, cards, evolution
   ================================================================ */
const ST_TITLE = 0, ST_RUN = 1, ST_WAVE_CLEAR = 2, ST_GAMEOVER = 3, ST_EVOLVE = 4;
const STATE_NAMES = ['TITLE', 'RUN', 'WAVE_CLEAR', 'GAMEOVER', 'EVOLVE', 'FORGE', 'CODEX', 'DECIDE', 'DUMMY', 'EVENT']; // 2 (card pick) is gone in R7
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
    wob: 0, pulse: 0, ab: 0, ph: 1, tA: 0, tB: 0, chx: 0, chy: 0, tx: 0, ty: 0, hitHero: false, spark: 0, stunT: 0, gob: false, gobT: 0
  };
});
const PROJ = pool(128, function () { return { on: false, src: 2, k: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, dmg: 0, m: null, hits: new Int32Array(10), hn: 0, tgt: null, ang: 0 }; });
const PARTS = pool(256, function () { return { on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 0, life: 0, col: 0, sz: 1 }; });
const NUMS = pool(48, function () { return { on: false, x: 0, y: 0, vy: 0, t: 0, s: '', col: 'w', sc: 1 }; });
const ORBS = pool(128, function () { return { on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, val: 0, ab: 0, t: 0, life: 0 }; });
const FX = pool(48, function () { return { on: false, m: null, x: 0, y: 0, ang: 0, sc: 1, t: 0, flip: false, follow: false, ox: 0, oy: 0 }; });
const RINGS = pool(32, function () { return { on: false, x: 0, y: 0, r0: 0, r1: 0, t: 0, dur: 0, col: 0, k: 0 }; });
const BOLTS = pool(24, function () { return { on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0 }; });
const HAZ = pool(48, function () { return { on: false, x: 0, y: 0, t: 0, life: 0, tick: 0, dmg: 0 }; });
const GHOSTS = pool(8, function () { return { on: false, x: 0, y: 0, m: null, fi: 0, flip: false, t: 0, a: 1 }; });
const SORT = new Array(80);
let sortN = 0;

function grab(p) { for (let i = 0; i < p.length; i++) if (!p[i].on) { p[i].on = true; return p[i]; } return null; }
function grabP() { const p = grab(PROJ); if (p) p.src = 2; return p; }
function clearPool(p) { for (let i = 0; i < p.length; i++) p[i].on = false; }

/* ---------------- run state ---------------- */
const G = {
  state: ST_TITLE, time: 0, wave: 1, kills: 0, gold: 0, score: 0, hitstop: 0, trauma: 0, flash: 0, flashCol: C.CR, hc: 0, hcT: 0, hcGuard: 0, edge: 1.5, edgeKill: 0, hcKill: 0,
  spawnT: 0, queue: pool(64, function () { return { t: 0, x: 0, y: 0, vr: 0 }; }), qLen: 0, qIdx: 0, maxAlive: 12,
  wc: 0, wcT: 0, cards: pool(3, function () { return { kind: 0, id: 0 }; }), cardPick: -1, cardT: 0,
  evo: { t: 0, cls: '' }, banner: { s: '', sub: '', col: 'y', scol: 'w', t: 0, dur: 0, icon: 'icon_star' },
  toast: { s: '', col: 'p', t: 0, icon: 'icon_gem' }, bossDie: 0, flashFull: false, burst: 0, deadT: 0, victory: false, victoryT: 0, goT: 0, debug: false,
  eid: 1, dashId: 1, alive: 0, best: lsGet('fatefoundry.best', null), newBest: false, bossRef: null,
  echoT: 0, echo: new Int8Array(3), stats: null, waveT: 0, spawnAcc: 0, lastBoom: 0, lastSpinT: -1,
  dmg: new Float64Array(4), feverT: 0, feverAcc: 0, stormT: 0, chainT: 0, healKillT: 0, altarT: 0, riskT: 0, zoomT: 0, lootSlowT: 0, cards: [],
  pick: null, piece: null, pieceQ: 0, pieceNext: [], ev: null, evOrder: [0, 1, 2], evIdx: 0, absorbT: 0, combo: 0, comboT: 0
};
function newStats() { return { spins: 0, triples: 0, pairs: 0, jackpots: 0, tripleT: [], boomMax: 0, boomGaps: [], spinGap: 0, choices: 0, prompts: 0, pieces: 0, events: 0, evClosed: 0, fevers: 0, skullT: 0, loot: [0, 0, 0, 0, 0, 0] }; }
G.stats = newStats();
const H = {
  x: 97, y: 200, cls: 'wanderer', def: CLASSES.wanderer, hp: 100, mhp: 100, shield: 0, face: 1, dir: 0, moving: false,
  st: H_IDLE, at: 0, atkCd: 0, atkAng: 0, struck: false, iT: 0, flash: 0, dashT: 0, dashCd: 0, dx: 1, dy: 0,
  ghostT: 0, fireT: 0, starT: 0, skullT: 0, swings: 0, magnetT: 0, absorbT: 0,
  charges: 0, evolved: false, auras: [], auraLv: new Int8Array(6), auraT: new Float32Array(6), auraPh: 0,
  cores: new Int8Array(8), mvx: 0, mvy: 0, counts: new Int16Array(8)
};
const SLOT = {
  spinning: false, t: 0, mom: 3, killC: 0, pity: 0, combo: 0, res: new Int8Array(3), next: new Int8Array(3), cl: new Int8Array(3),
  strips: [new Int8Array(16), new Int8Array(16), new Int8Array(16)],
  pos: new Float32Array(3), from: new Float32Array(3), to: new Float32Array(3), dur: new Float32Array([0.45, 0.6, 0.75]),
  stopped: new Uint8Array(3), lastCell: new Int16Array(3), resolveT: 0, glow: 0, lastLabel: '',
  gauge: 0, mult: 1, bank: 0, forceSym: -1, forced: 0, near: false, pend: []
};
function maxMom() { return curseMaxMom(3 + H.cores[CO_MOM]); }   // R26: 과한 손 holds one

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
  const n = grab(NUMS); if (!n) return null;
  n.x = x + rnd(-3, 3); n.y = y; n.vy = -24; n.t = 0; n.s = (col === 'g' ? '+' : '') + Math.max(0, Math.round(val)); n.col = col === 'g' ? 'w' : col; n.sc = sc || 1; n.tri = -1;
  return n;
}
function numS(x, y, s, col) { const n = grab(NUMS); if (!n) return; n.x = x; n.y = y; n.vy = -26; n.t = 0; n.s = s; n.col = col; n.sc = 1; n.tri = -1; }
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
  o.val = val; o.ab = ab | 0; o.t = 0; o.life = k === 4 ? 999 : (k >= 2 ? 40 : 30);
  o.pull = false; o.fun = 0;
  return o;
}
// R10: banner / toast go through the one message channel (04i_msg.js); prio 1 flavor, 2 normal, 3 key, 4 answer to a tap
function banner(s, col, sub, scol, dur, icon, prio) { msgPush('ban', prio || 2, { s: s, col: col, sub: sub, scol: scol, dur: dur, icon: icon }); }
function toast(s, col, icon, prio, dur) { msgPush('toast', prio || 1, { s: s, col: col, icon: icon, dur: dur }); }
function bannerNow(s, col, sub, scol, dur, icon) {
  const b = G.banner; b.s = s; b.col = col || 'y'; b.sub = sub || ''; b.scol = scol || 'w'; b.t = 0;
  b.dur = clamp(dur || 1.1, 1.0, 2.2); b.icon = icon || 'icon_star'; b.id = (b.id | 0) + 1;
}
function toastNow(s, col, icon, dur) { G.toast.dur = dur || MSG_TOAST; G.toast.s = s; G.toast.col = col || 'p'; G.toast.t = 0; G.toast.icon = icon || 'icon_gem'; G.toast.id = (G.toast.id | 0) + 1; }
function shake(a) { G.trauma = Math.min(1, G.trauma + a); }
function flash(col, a) { G.flash = Math.max(G.flash, a || 0.25); G.flashCol = col; }

/* ---------------- hero stats ---------------- */
function heroDmgMult() {
  return metaDmgMult() * (1 + 0.08 * H.cores[CO_ATK]) * aiDmgMul() * rrDmg() * gearDmg() * funDmg() * gAtk();   // R27: permanent gear + skills
}
// R16: the sword grows with the wave (it used to stay flat while foes grew 1.18x a wave, fading to 1-5% of damage)
let SW_EXP = 0.75, STRIKE_WIN = 0.6;
function swordScale() { return Math.pow(Math.max(1, unitU() / 18), SW_EXP); }
function swordMult() { return basicMult() * swordScale(); }
// R29.5: the 3-hit combo (G.hc 0 -> 1 -> 2, reset after HC_RESET s without a basic hit; the 3rd hit x2, +40 deg, knockback x2,
// 30% less damage taken for 0.15 s) and the blade charge '검기' (G.edge 1.5 .. BLADE[T].sk, +(sk - 1.5)/3 per basic hit,
// a strike uses it and drops it to 1.5). G.combo stays the gold pickup combo. Legacy (older rounds' tests) = the R29 rules.
const HCP = [1, 1.12, 1.26];   // R29.5: hit 1 -> 3 rises in pitch (2 semitones a step)
const HC_RESET = 1.2, HC3_MUL = 2.0, HC3_ARC = 40, HC3_KB = 2, HC3_GUARD = 0.15, HC3_TAKEN = 0.7, EDGE0 = 1.5;
function newRules() { return !R27.legacy; }
function edgeMax() { return BLADE[bladeT()].sk; }
function edgePips() { const m = edgeMax(); return m > EDGE0 ? clamp(Math.round((G.edge - EDGE0) / (m - EDGE0) * 3), 0, 3) : 3; }
// R29.5: a kill by the combo's 3rd hit / by a full-charge strike (counted for the tests, spoken as flavour)
function swordKillVoice(dmg) {
  if (G.hcKill) { G.stats.hc3k = (G.stats.hc3k | 0) + 1; sayKey('combo3', null, 'joy'); }
  else if (G.edgeKill) { G.stats.edgek = (G.stats.edgek | 0) + 1; sayKey('edge_full', { n: Math.round(dmg) }, 'wow'); }
}
function edgeTake() { const k = G.edge; G.edge = EDGE0; return k; }
function critChance() { return 0.05 + 0.1 * H.cores[CO_CRIT] + lightCrit() + comboCrit() + gCrit(); }
function heroSpeed() { return H.def.spd * (1 + 0.15 * H.cores[CO_SWIFT]) * aiSpdMul() * rrSpd() * troSpd() * gSpd(); }

const BOSS_ENRAGE_T = 45, BOSS_POW_EXP = 0.15, BOSS_REST_HEAL = 0.05;
// R6: the tyrant's HP follows forge combat power, so a strong forge cannot burst it in seconds
function bossPowerScale() { return Math.pow(Math.max(1, metaPower() / 100), BOSS_POW_EXP); }

function setClass(cls) {
  const ratio = H.hp / H.mhp;
  H.cls = cls; H.def = CLASSES[cls];
  lifeClass(cls);   // R22
  H.mhp = heroMaxHpBase(cls); H.hp = Math.max(1, Math.round(H.mhp * Math.max(ratio, 0.6)));
  codexAdd('cls_' + cls, H.def.title);
}

/* ---------------- run lifecycle ---------------- */
function resetRun() {
  revFlush();   // R25
  clearPool(ENEMIES); clearPool(PROJ); clearPool(PARTS); clearPool(NUMS); clearPool(ORBS);
  clearPool(FX); clearPool(RINGS); clearPool(BOLTS); clearPool(HAZ); clearPool(GHOSTS);
  G.time = 0; G.wave = 1; G.kills = 0; G.gold = 0; G.score = 0; G.hitstop = 0; G.trauma = 0; G.flash = 0;
  G.deadT = 0; G.victory = false; G.victoryT = 0; G.bossDie = 0; G.flashFull = false; G.burst = 0; G.goT = 0; G.newBest = false; G.bossRef = null; G.echoT = 0;
  G.banner.t = 99; G.toast.t = 99; msgReset(); explReset(); G.focusT = 0; G.sres = null; G.breakT = 0; G.stats = newStats(); G.dmg.fill(0); G.spinAt = 0;
  G.waveT = 0; G.spawnAcc = 0; G.ct = 0; G.lastBoom = 0; G.lastTriT = 0; G.lastSpinT = -1; G.lastGSpin = -1; G.feverT = 0; G.feverAcc = 0; G.stormT = 0; G.stormN = 0; G.chainT = 0; G.healKillT = 0;
  G.altarT = 0; G.riskT = 0; G.zoomT = 0; G.lootSlowT = 0; G.slowT = 0; G.pick = null; G.piece = null; G.pieceQ = 0; G.pieceNext.length = 0; G.ev = null; partyReset(); gearReset(); clsReset(); cls2Reset(); G.clsPend = false; G.master = 0; G.masterFull = false;
  G.evOrder = shuffleEvents(); G.evIdx = 0; G.combo = 0; G.comboT = 0; G.hc = 0; G.hcT = 0; G.hcGuard = 0; G.edge = EDGE0; G.edgeKill = 0; G.gobPending = 0; G.raidT = 0; G.raidWarn = 0; G.lootShow = null; G.cards = []; LOOTM.ts = []; LOOTM.n = 0; LOOTM.last = -9; G.triBig = null; G.multPop = 0; G.nearT = 0; G.reelHi = null;
  clearPool(MINIONS);
  H.x = 97; H.y = 200; H.cls = 'wanderer'; H.def = CLASSES.wanderer; H.mhp = H.def.hp; H.hp = H.mhp; H.shield = 0;
  H.face = 1; H.dir = 0; H.st = H_IDLE; H.at = 0; H.atkCd = 0.4; H.iT = 0; H.flash = 0; H.dashT = 0; H.dashCd = 0; H.lastDash = -9; H.strikeT = 0; H.strikeSw = false; H.lunge = false; H.lungeHit = 0; H.strikeNow = false; H.dsk = 0;
  H.magnetT = 0; H.absorbT = 0; H.charges = 0; H.evolved = false; H.guardT = 0;
  H.auras.length = 0; H.auraLv.fill(0); H.auraT.fill(0); H.cores.fill(0); H.counts.fill(0); H.swings = 0; H.starT = 0; H.skullT = 0;
  SLOT.spinning = false; SLOT.killC = 0; SLOT.pity = 0; SLOT.combo = 0; SLOT.resolveT = 0; SLOT.glow = 0; SLOT.lastLabel = '';
  SLOT.gauge = 0; SLOT.mult = 1; SLOT.bank = 0; SLOT.forceSym = -1; SLOT.forced = 0; SLOT.near = false;
  for (let i = 0; i < SLOT.pend.length; i++) SLOT.pend[i].on = false;
  sigilResetRun();
  funReset();                                     // R23 (before the max HP is set)
  gearCalc();                                     // R27: the worn gear before the max HP is set
  metaResetRun();
  runInitReels(); symReset(); perfReset(); mindReset(); secReset(); lifeReset();
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 16; i++) SLOT.strips[r][i] = runRollReel(r);
    SLOT.pos[r] = rndi(0, 15); SLOT.stopped[r] = 1;
  }
  rollSpin(SLOT.res, false, -1);
  SLOT.mom = 1;                                   // start with one spin in hand
  worldReset();                                   // R10-2: a new route every run (camp -> forks -> rooms -> boss gate)
  H.x = arenaCX(); H.y = arenaCY() + 20; camSnap();
  codexAdd('cls_wanderer', '떠돌이');
  startWave(1);
  G.state = ST_RUN; G.paused = false; G.swipeDash = 0; G.dashReadyT = 0;
  musicSet(true, false);
  powerBump();
  tutStart();
  curseStart();   // R26: one curse per run (none in the tutorial)
  skReset(); G.loot27 = []; G.loot27Done = null; G.runEq = null; G.lootMom = []; G.pills = [];   // R27: gear stats + skills for this run
  aiReset(); tfReset(); tfQueueMeta(); G.hitN = 0;
  keeperStart();                                  // R11: alone at first; the cage / the reunion
  buffReset();                                    // R12: the effect chips start empty
  r30RunStart();                                  // R30.1: 심연 등급 + the start floor (wave 7 of floor f, the keeper at hand)
}

function rollSym() {
  let tot = 0; for (let i = 0; i < 8; i++) tot += SYM_W[i];
  let r = Math.random() * tot;
  for (let i = 0; i < 8; i++) { r -= SYM_W[i]; if (r < 0) return i; }
  return 0;
}

// R10-2: enemies come out inside the hero's current room (off-screen when the room allows it)
function edgePoint(q) { routePoint(q); }

function startWave(w) {
  w = w | 0;
  const W = WAVES[w - 1];
  if (!W) { if (w > WAVE_COUNT) { G.wave = WAVE_COUNT; nextFloor(); } return; }
  G.wave = clamp(w, 1, WAVE_COUNT); cleanStart();   // R20
  G.waveT = 0; G.pieceGiven = false; G.combatEv = false; G.waveSp = 0; G.waveN = WAVE_N[G.wave - 1]; G.breakT = 0; G.waveLeft = G.waveN; G.travel = false;
  if (G.wave === 2) explain('wave');
  if (w > 1 || G.depth > 1) skWave();   // R27: 수호의 빛 / 망령 소환
  masterCheck();                                  // R18: the class choice comes from 숙련 (earned), not from the wave number
  G.qLen = 0; G.qIdx = 0;
  if (W.boss) { const q = G.queue[G.qLen++]; q.t = T_BOSS; bossPoint(q); q.vr = 0; }
  if (W.el) for (let i = 0; i < W.el.length; i++) { const q = G.queue[G.qLen++]; q.t = W.el[i]; edgePoint(q); q.vr = 0; }
  G.maxAlive = W.boss ? 12 : waveCap(G.wave);
  G.spawnT = 0.3;
  if (G.riskT > 0 && G.wave > G.riskW) { G.riskT--; G.riskW = G.wave; }
  if (W.boss) musicSet(true, true); else musicSet(true, G.feverT > 0);
  r30Wave(G.wave);                                // R30.1: the rush stretch (waves 1..4) and 심연 등급 5's extra elite
}
function randomFoe() {
  const W = WAVES[G.wave - 1];
  let tot = 0; for (let i = 0; i < 5; i++) tot += W.w[i];
  let r = Math.random() * tot;
  for (let k = 0; k < 5; k++) { r -= W.w[k]; if (r < 0) return k; }
  return 0;
}
function randomVariant() { if ((G.wave | 0) < 4 && (G.depth || 1) < 2) return 0; const vr = Math.random(), vc = (G.depth || 1) >= 3 ? 0.075 : 0.025; return vr < vc ? 1 : vr < vc * 2 ? 2 : 0; }

function spawnEnemy(t, x, y, vr) {
  const e = grab(ENEMIES); if (!e) return null;
  const d = ET[t], w = G.wave;
  e.id = G.eid++; e.t = t; e.def = d; e.vr = vr; e.m = EM[t][vr];
  e.x = x; e.y = y; e.kx = 0; e.ky = 0;
  let hp = (d.boss ? d.hp * bossPowerScale() : d.hp * waveHpM(w)) * depthHp(G.depth);
  if (vr === 1) hp *= 3;
  if (G.riskT > 0 && !d.boss) hp *= 1.3;
  if (G.daily && G.daily.id === 0) hp *= 1.5;
  if (G.asc) hp *= ascHpMul();                    // R30.1: 심연 등급 +8% a grade
  e.hp = e.mhp = Math.round(hp);
  e.dmg = (d.boss ? Math.max(d.dmg, BOSS_FR * H.mhp) : d.dmg * waveDmgM(w)) * depthDmg(G.depth);   // R10-3: the tyrant's blow is a share of the hero's max HP (an HP stack does not trivialise it)
  e.spd = d.spd * waveSpdM(w) * (vr === 2 ? 0.85 : 1) * ((G.depth || 1) >= 2 ? 1.15 : 1);
  if (G.daily && G.daily.id === 1) e.dmg *= 1.3;
  if (G.asc) e.dmg *= ascDmgMul();                // R30.1: +5% a grade
  if (G.daily && G.daily.id === 2) e.spd *= 1.25;
  e.prac = false; e.fateA = false; e.lastS = 0; e.tauntT = 0; e.bt = 0; e.enr = 0; e.dmg0 = e.dmg; e.stunT = 0; e.gob = false; e.gobT = 0;
  e.st = E_SPAWN; e.at = 0; e.cd = rnd(0.3, 1); e.struck = false; e.flash = 0; e.face = x < H.x ? 1 : -1;
  e.chest = 0; e.skip = 0; e.nem = null; e.nemRage = false; e.thT = -9;   // R18: pooled objects must not keep a nemesis identity
  e.slowT = 0; e.auraCd.fill(0); e.dashHit = -1; e.icpt = false; e.bound = false; e.annc = false; e.cage = 0; e.slamCd = 0; e.burnT = 0; e.burnTick = 0;   // R11/R21 flags (pooled objects)
  e.wob = Math.random() * 6.28; e.pulse = 2.2; e.ph = 1;
  e.tA = d.boss ? 5 : 0; e.tB = 0; e.hitHero = false; e.spark = 0;
  e.ab = t === T_ELITE_A ? [0, 2, 5][rndi(0, 2)] : t === T_ELITE_B ? [1, 3, 4][rndi(0, 2)] : rndi(0, 5);
  if (G.bonusT <= 0) walkFix(e);                  // R10-2: never inside a wall
  if (vr) {
    flash(vr === 1 ? C.YL : C.V2, 0.3);
    if (!G.gobSpawn) explain(vr === 1 ? 'goldv' : 'voidv');   // the goblin explains itself, not as a golden variant
    if (!G.gobSpawn && !LIFE.seen['v' + vr]) { LIFE.seen['v' + vr] = 1; LIFE.foeQ.push({ k: vr === 1 ? 'foe_gold' : 'foe_void', t: 6 }); }   // R24
    sfx('variant');
  }
  if (d.boss) { explain('boss'); G.bossRef = e; banner(G.depth > 1 ? '깊은 폭군' : '심연의 폭군', 'r', '심연 ' + G.depth + '층 · ' + waveNo() + ' 웨이브', 'w', 2, undefined, 3); sfx('boss'); shake(0.5); aiEmit('boss', { phase: 'spawn' }); }
  else if (d.elite) { if (!explain('elite')) toast('정예 출현 · 쓰러뜨리면 ' + AB[e.ab].name + ' 오라', 'o', undefined, 2); }
  return e;
}

/* ---------------- damage ---------------- */
function damageEnemy(e, dmg, crit, kx, ky, melee) {
  if (!e.on || e.st === E_DIE || e.st === E_SPAWN) return false;
  dmg = fin(dmg, 0) * troDmg(DSRC);                   // R18: equipped trophies
  if (G.curse) { if (DASHHIT) dmg *= curseDashMul(); dmg *= curseAtkMul(); }   // R26: curses (no curse = untouched)
  if (gearOn()) { if (DASHHIT) dmg *= gDash(); dmg *= gFoe(e); }   // R27: dash / elite / execute (legacy = untouched)
  if (e.nem) dmg *= nemTake(e, DSRC);                 // R18: a nemesis resists the build that killed you
  if (e.def.boss && dmg > 0) {   // R10-3: the tyrant takes at most BOSS_CAP of its HP per second at full rate (the rest at BOSS_OVER) — no 6 s kills
    if (!(G.time - (e.capT || 0) < 1)) { e.capT = G.time; e.capD = 0; }
    const room = Math.max(0, BOSS_CAP * e.mhp - e.capD);
    if (dmg > room) dmg = room + Math.min((dmg - room) * BOSS_OVER, 0.02 * e.mhp);
    if (e.lastS !== 2) dmg = Math.min(dmg, Math.max(0, e.hp - e.mhp * (BOSS_LAST_AT - 0.01)));   // the last stand cannot be skipped
    e.capD += dmg;
  }
  G.dmg[DSRC] += Math.min(dmg, Math.max(0, e.hp));
  e.hp -= dmg; e.flash = 0.05;
  if (e.gob && dmg > 0 && Math.random() < 0.6) orb(0, e.x, e.y - 4, Math.max(1, G.wave), 0);
  const kb = e.def.boss ? 0.05 : e.def.elite ? 0.3 : 1;
  e.kx += kx * kb; e.ky += ky * kb;
  const hy = e.y - e.def.h * 0.6;
  // number hierarchy: slot damage = big gold, basic attack = small grey
  let nn = null;
  if (DSRC === 1) { nn = num(e.x, hy - 4, dmg, crit ? 'o' : 'y', 2); if (crit) burst(e.x, hy, 6, [C.YL, C.CR, C.OR], 60, 0.35); }
  else if (DSRC === 0 && H.strikeNow) { nn = num(e.x, hy - 2, dmg, 'o', 1.6); fx('fx_spark', e.x, hy, 0, 1.6); }   // R16: a dash strike = big orange
  else if (DSRC === 0) { nn = num(e.x, hy, dmg, 'd', 1); fx('fx_spark', e.x + rnd(-2, 2), hy + rnd(-2, 2)); }
  else { nn = num(e.x, hy, dmg, crit ? 'y' : 'w', 1); if (crit) fx('fx_spark', e.x, hy, 0, 1.5); }
  if (nn && DSRC !== 3) {   // R12: a buff that really raised this hit tints it (its colour, x1.15, a small up-triangle); a crit in the light = gold "!"
    const bd = buffNumTint(DSRC);
    if (bd) { nn.col = bd.num; nn.sc *= 1.15; nn.tri = bd.ci; }
    if (crit && BUFF_BY.light.on()) { nn.col = 'y'; nn.s += '!'; }
  }
  if (melee && H.cls === 'reaper') healHero(dmg * 0.15, false);
  if (e.hp <= 0) { killEnemy(e); if (DSRC === 0 && newRules()) swordKillVoice(dmg); }
  else if (e.def.boss) metaOnBossHit(e);
  else if (e.nem) nemHit(e, dmg, melee);
  if (e.hp <= 0) { /* dead */ } else if (!e.def.elite && !e.def.boss && e.st !== E_ATK) { e.st = E_HURT; e.at = 0; }
  return true;
}

function killEnemy(e) {
  if (DASHHIT && G.curse) curseDashKill();   // R26: 겁 없는 발 counts dash kills
  skKill(e);   // R27
  if (e.def.boss) gearDrop('boss', e.x, e.y, true); else if (e.gob) gearDrop('gob', e.x, e.y); else if (e.def.elite) gearDrop('elite', e.x, e.y);   // R27: gear + skill books
  e.st = E_DIE; e.at = 0; e.hp = 0;
  const d = e.def, hy = e.y - d.h * 0.5;
  const ns = d.boss ? 30 : d.elite ? 10 : rndi(4, 6);
  for (let s = 0; s < ns; s++) { const a = Math.random() * 6.283, sp = rnd(30, 80); particle(e.x, hy, Math.cos(a) * sp, Math.sin(a) * sp - 40, 220, rnd(0.35, 0.6), d.deb[s % 3], 2); }
  particle(e.x, hy - 2, rnd(-4, 4), -22, -6, 0.9, e.vr === 2 ? C.PK : C.B3, 2); // soul wisp
  if (d.boss) { G.bossDie = 0.0001; aiEmit('boss', { phase: 'kill' }); }
  else if (d.elite && !e.gob && COMP.on) sayKey('elitekill', null, 'cheer');   // R24
  cntAdd('kill', 1); if (d.elite) cntAdd('elite', 1); if (d.boss) cntAdd('boss', 1); if (e.gob) cntAdd('gob', 1);   // R23
  if (G.rr && G.rr.leech && H.st !== H_DEAD) H.hp = Math.min(H.mhp, H.hp + H.mhp * 0.01);
  metaOnKill(e); mindKill(); lifeKill(e);
  troOnKill(e);
  masterAdd(d.elite || d.boss ? 'elite' : 'kill');
  if (e.nem) nemKilled(e);
  sfx('kill');
  G.kills++;
  G.score += d.boss ? 1000 : d.elite ? 100 : 10;
  shake(d.boss ? 0.8 : d.elite ? 0.4 : 0.06);
  // drops
  mythicOnKill(e);
  if (e.gob) { lifeSay('gobkill', null, 'joy', 2); dropLoot(e.x, e.y - 4, Math.random() < 0.2 ? 3 : 1, 'chest'); banner('황금 고블린 처치', 'y', '스핀 게이지 가득', 'w', 1.4, 'icon_gold'); for (let i = 0; i < 8; i++) orb(0, e.x, e.y - 2, G.wave * 2, 0); }
  else rollDrop(e);
  if (e.vr === 1 && !e.gob) orb(2, e.x, e.y - 2, 0, 0);
  if (e.vr === 2) orb(3, e.x, e.y - 2, 0, 0);
  if (d.elite) { const o = orb(4, e.x, e.y - 4, 0, e.ab); if (o) { o.vx *= 0.3; o.vy *= 0.3; } }
  if (d.boss) { G.victoryT = 2.6; banner('폭군 격파', 'y', '심연 ' + (G.depth + 1) + '층으로 내려갑니다', 'w', 2.4, undefined, 3); }
  slotOnKill(e);
  if (H.cores[CO_VAMP] && G.vampPool > 0) { const hh = Math.min(G.vampPool, 2 * H.cores[CO_VAMP]); G.vampPool -= hh; healHero(hh, false); }
}

function healHero(a, show) {
  if (H.st === H_DEAD) return;
  const before = H.hp;
  if (G.wave >= WAVE_COUNT && G.bossRef) a *= BOSS_HEAL;   // R10-3: in the tyrant's room healing is halved (said on its banner)
  H.hp = Math.min(H.mhp, H.hp + fin(a, 0));
  if (show && H.hp - before >= 1) num(H.x, H.y - 24, H.hp - before, 'g', 1);
}

function hurtHero(dmg, src, fx_, fy_) {
  if (H.st === H_DEAD || G.state !== ST_RUN || tutHold() || G.bonusT > 0) return;
  if (H.iT > 0 || (H.dashT > 0 && H.dashInv !== false) || H.guardT > 0) { if (H.guardT <= 0) perfCheck(src, fx_ !== undefined); return; }   // R20: blocked by a fresh dash = 간발
  if (gearOn() && skDodge()) { H.iT = 0.3; return; }   // R27: 그림자 걸음
  dmg = fin(dmg, 0) * troTaken() * gTaken();   // R27: armour / skills
  if (G.hcGuard > 0 && newRules()) dmg *= HC3_TAKEN;   // R29.5: the 3rd hit's 0.15 s
  const orig = dmg;
  if (src && src.def) G.lastSrc = { t: src.t, nem: src.nem ? src.nem.id : 0 }; else if (fx_ !== undefined) G.lastSrc = { t: 4, nem: 0 };   // R18: who hit you last (a bolt = a wraith)
  dmg *= mythicDmgTaken() * wardMul() * rrTaken() * gearTaken() * tensionMul(H.hp / H.mhp, G.wave);   // R10-3: multipliers first, then the shield
  if (H.shield > 0) {
    if (H.cls === 'warden') dmg *= 0.6;
    const ab = Math.min(H.shield, dmg); H.shield -= ab; dmg -= ab;
    if (ab > 0) numS(H.x, H.y - 28, '-' + Math.round(ab), 'w');
  }
  G.lastHit = src && src.def ? (src.def.boss ? 'boss' : src.def.elite ? 'elite' : src.def.ranged ? 'ranged' : 'swarm') : (fx_ !== undefined ? 'ranged' : G.lastHit);
  if (dmg > 0) { mindHurt(G.lastHit); G.noHitT = 0; aiOnHurt(); G.hitN = (G.hitN | 0) + 1; troOnHurt(src); if (src && src.nem && src.nem.tr.indexOf('vp') >= 0 && src.on) src.hp = Math.min(src.mhp, src.hp + src.mhp * 0.06); }
  H.hp -= dmg; H.iT = 0.6; H.flash = 0.08;
  if (dmg > 0) lifeHurt(dmg);   // R22
  if (dmg > 0) skHurt(src, dmg);   // R27
  { // 3px recoil away from the source
    const sx = src ? src.x : fx_, sy = src ? src.y : fy_;
    if (sx === sx && sx !== undefined) {
      const ddx = H.x - sx, ddy = H.y - sy, l = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      H.x = clamp(H.x + ddx / l * 3, HAR.x0, HAR.x1); H.y = clamp(H.y + ddy / l * 3, HAR.y0, HAR.y1);
    }
  }
  if (H.st !== H_ATK) { H.st = H_HURT; H.at = 0; }
  shake(0.35); sfx('hurt');
  if (dmg >= 1) { if (cursed()) num(H.x, H.y - 22, dmg, 'p', 1.6); else num(H.x, H.y - 20, dmg, 'r', 1); }   // R12: cursed = violet and big
  if (H.cls === 'warden' && src && src.on) {
    const dx = src.x - H.x, dy = src.y - H.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    damageEnemy(src, orig * 0.6 * heroDmgMult(), false, dx / l * 80, dy / l * 80, false);
  }
  if (H.hp <= H.mhp * 0.2 && aiLowHp()) return;     // R9: the lantern keeper's one rescue
  if (H.hp <= 0 && skPhoenix()) return;   // R27: 불사조
  if (H.hp <= 0 && tryFateIntervention()) return;
  if (H.hp <= 0) {
    H.hp = 0; H.st = H_DEAD; H.at = 0; G.deadT = 0;
    revFlush();   // R25: no reveal (and no ducked BGM) outlives the hero
    banner('쓰러졌다', 'r', waveNo() + ' 웨이브', 'w', 2, undefined, 4);
    lifeDown();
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

// R21: a foe touched by a lone dash takes the strike at once (orange, big number, hitstop)
function dashCut(e, crit) {
  const B = BLADE[bladeT()], sk = newRules() ? (H.dsk || EDGE0) : B.sk;   // R29.5: the charge taken when the dash began
  H.strikeNow = true; DSRC = 0; DASHHIT = true; G.edgeKill = sk >= B.sk - 1e-6 ? 1 : 0;
  damageEnemy(e, H.def.dmg * swordMult() * sk * (crit ? gCritX() : 1) * rnd(0.9, 1.1), crit, H.dx * 140, H.dy * 140, true);
  DASHHIT = false; G.edgeKill = 0;
  dashBurn(e);
  H.strikeNow = false; DSRC = 2;
  gaugeAdd(GAUGE_HIT * 4);
  if (!H.lungeHit) { G.stats.strikes = (G.stats.strikes | 0) + 1; flash(C.CR, 0.1); }
  H.lungeHit++; G.stats.strikeHits = (G.stats.strikeHits | 0) + 1;
  G.hitstop = Math.max(G.hitstop, 0.07); shake(0.25);
  fx('fx_smear_y', e.x, e.y - e.def.h * 0.45, Math.atan2(H.dy, H.dx), 1.3, false, true);
  for (let s = 0; s < 6; s++) particle(e.x, e.y - e.def.h * 0.45, rnd(-60, 60), rnd(-60, 10), 120, 0.25, s & 1 ? C.CR : C.YL, 1);
  explain('strike');
}
// R21: the end of a lone dash: an instant strike swing along the dash direction (it may whiff: then it is spent)
function dashLunge() {
  H.atkAng = Math.atan2(H.dy, H.dx);
  const t = nearestEnemy(H.x, H.y - 7, heroRange() + 16, null);   // a light aim: the nearest foe ahead (within 70 degrees)
  if (t) { const a = Math.atan2((t.y - t.def.h * 0.4) - (H.y - 7), t.x - H.x); let da = a - H.atkAng; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832; if (Math.abs(da) < 1.22) H.atkAng = a; }
  H.face = Math.cos(H.atkAng) >= 0 ? 1 : -1;
  H.st = H_ATK; H.at = 0; H.struck = true; H.dir = 0; H.atkCd = H.def.cd / gAspd();
  H.strikeSw = true; DASHHIT = true; heroStrike(true); DASHHIT = false;
}
function heroStrike(lunge) {
  const d = H.def, T = bladeT(), B = BLADE[T], nr = newRules(), isS = !!H.strikeSw;
  // R29.5: a strike swing uses the blade charge (a dash's lunge: the charge taken at the dash), a basic swing walks the combo
  const sk = isS ? (nr ? (lunge ? (H.dsk || EDGE0) : edgeTake()) : B.sk) : 1;
  const third = nr && !isS && G.hc === 2, hcm = third ? HC3_MUL : 1, mult = swordMult() * sk * hcm;
  H.strikeSw = false; H.strikeNow = isS;
  DSRC = 0;
  const cx = H.x, cy = H.y - 7, range = heroRange() + (sk > 1 ? 8 : 0), arc = heroArc() + (sk > 1 ? 60 : 0) + (third ? HC3_ARC : 0);
  if (sk > 1) ring(cx, H.y - 3, 6, range + 4, 0.28, C.CR, 0);
  const half = arc * Math.PI / 360;
  secReflect(cx, cy, range, half);   // R21: a swing meets a bolt
  propArc(cx, cy, range, half);      // R21b: and whatever stands in the arc
  let any = false, anyCrit = false, kills0 = G.kills;
  // visible tier: one smear per hit fanned across the arc, gold (T3) / violet (T5) outer layer
  const sc = range / 16 * (bodyOn('atk') ? 1.15 : 1), n = Math.min(B.hits, 5);   // R12: the attack buff = a 15% bigger smear (visual only)
  for (let k = 0; k < n; k++) {
    const off = n > 1 ? (k / (n - 1) - 0.5) * Math.min(half * 1.2, 1.6) : 0;
    fx(d.fx, cx, cy, H.atkAng + off, sc * (1 - k * 0.04), k & 1, true);
  }
  buffSwing(d.fx, cx, cy, H.atkAng, sc / 1.15);   // R12: orange overlay + 2-3 embers while the attack buff is on
  if (T >= 3) fx(T >= 5 ? 'fx_smear_p' : 'fx_smear_y', cx, cy, H.atkAng, sc * 1.15, false, true);
  if (T >= 4) fx('fx_smear_y', cx, cy, H.atkAng + Math.PI, sc, true, true);
  if (T >= 3) { ring(cx, H.y - 3, 4, 20 + (T - 3) * 8, 0.25, B.col, 0); const gh = grab(GHOSTS); if (gh) { const m = heroMeta(); gh.x = H.x - Math.cos(H.atkAng) * 4; gh.y = H.y; gh.m = m; gh.fi = animFrame(m, H.at); gh.flip = H.face < 0; gh.t = 0; gh.a = 1; } }
  if (T >= 3) for (let k = 0; k < 4; k++) particle(H.x + rnd(-5, 5), H.y, rnd(-30, 30), rnd(-20, -5), 60, 0.3, C.P2, 1); // ground scuff
  sfx('swing', nr && !isS ? HCP[G.hc] : 1);
  H.swings++;
  G.edgeKill = isS && nr && sk >= B.sk - 1e-6 ? 1 : 0; G.hcKill = third ? 1 : 0;   // R29.5: who made the kill (voice)
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN || (lunge && e.dashHit === G.dashId)) continue;
    const dx = e.x - cx, dy = (e.y - e.def.h * 0.4) - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > range + e.def.r) continue;
    let da = Math.atan2(dy, dx) - H.atkAng;
    while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
    if (Math.abs(da) > half && dist > e.def.r + 4) continue;
    const crit = Math.random() < critChance();
    const dmg = d.dmg * mult * (crit ? gCritX() : 1) * rnd(0.9, 1.1);
    gaugeAdd(GAUGE_HIT * (sk > 1 ? 4 : 1));
    const l = dist || 1, kb = B.kb * (sk > 1 ? 4 : 1) * (third ? HC3_KB : 1);
    damageEnemy(e, dmg, crit, dx / l * kb, dy / l * kb, true);
    skHit(e, dmg);   // R27
    if (sk > 1) G.stats.strikeHits = (G.stats.strikeHits | 0) + 1;
    const np = (T >= 2 ? 6 : 3) + (crit ? 2 : 0);
    for (let s = 0; s < np; s++) particle(e.x - dx / l * 3, e.y - e.def.h * 0.45, rnd(-50, 50), rnd(-60, 10), 120, 0.25, s & 1 ? C.CR : (T >= 3 ? C.YL : C.L2), 1);
    any = true; if (crit) anyCrit = true;
  }
  // blade waves (T3: 1, T4: 3, T5: 5)
  for (let k = 0; k < B.proj; k++) {
    const pr = grabP(); if (!pr) break;
    const ang = H.atkAng + (B.proj > 1 ? (k / (B.proj - 1) - 0.5) * 0.9 : 0);
    pr.k = 1; pr.src = 0; pr.x = cx; pr.y = cy; pr.vx = Math.cos(ang) * 150; pr.vy = Math.sin(ang) * 150; pr.t = 0; pr.life = 0.45;
    pr.dmg = d.dmg * 0.8 * swordMult(); pr.m = M.fx_slash; pr.hn = 0; pr.tgt = null;
  }
  if (H.cls === 'warden' && H.swings % 3 === 0) {
    ring(H.x, H.y - 4, 4, 32, 0.3, C.B3, 0);
    sfx('nova');
    areaDamage(H.x, H.y - 4, 32, d.dmg * swordMult() * 0.6, 120, false);
  }
  if (any && sk > 1) { G.hitstop = Math.max(G.hitstop, 0.1); shake(0.3); explain('strike'); flash(C.CR, 0.12); if (!(lunge && H.lungeHit)) G.stats.strikes = (G.stats.strikes | 0) + 1; }
  H.strikeNow = false; G.edgeKill = 0; G.hcKill = 0;
  if (any && nr && !isS) {
    // R29.5: a basic hit: the combo steps, the blade charges; light hitstop / shake, the 3rd hit harder + a white flash
    G.hitstop = Math.max(G.hitstop, third ? 0.06 : 0.035);
    shake(third ? 0.10 : 0.04);
    if (third) { G.stats.hc3 = (G.stats.hc3 | 0) + 1; flash(C.CR, 0.14); G.hcGuard = HC3_GUARD; ring(cx, H.y - 3, 4, range + 6, 0.2, C.CR, 0); }
    if (T >= 4) { G.lineT = 0.08; }
    sfx(anyCrit ? 'crit' : 'hit', HCP[G.hc]);
    G.hc = (G.hc + 1) % 3; G.hcT = HC_RESET;
    G.edge = Math.min(B.sk, G.edge + (B.sk - EDGE0) / 3);
  } else if (any) {
    G.hitstop = Math.max(G.hitstop, anyCrit ? B.hs + 0.09 : B.hs);
    shake((anyCrit ? 0.35 : 0.15) + 0.04 * (T - 1));
    if (T >= 4) { G.lineT = 0.08; }
    sfx(anyCrit ? 'crit' : 'hit');
  }
  DSRC = 2;
}

function areaDamage(x, y, r, dmg, knock, melee) {
  propBlast(x, y, r);   // R21b: blasts break things
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
    const dx = e.x - x, dy = e.y - y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd > r + e.def.r) continue;
    const l = dd || 1;
    damageEnemy(e, dmg * rnd(0.9, 1.1), false, dx / l * knock, dy / l * knock, melee);
  }
}

function tryDash(sx, sy) {
  // R11: no cooldown — every flick dashes, even mid-dash (it re-aims). What keeps it honest is the invulnerability:
  // a lone dash gets DASH_IF; a dash within DASH_CHAIN s of the previous one only covers its own 0.18 s of travel.
  if (G.state !== ST_RUN || H.st === H_DEAD) return false;
  let dx = H.mvx, dy = H.mvy;
  if (sx || sy) { dx = sx; dy = sy; }            // swipe direction
  if (!dx && !dy) { dx = H.face; dy = 0; }
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  H.dx = dx / l; H.dy = dy / l;
  const chain = G.time - (H.lastDash === undefined ? -9 : H.lastDash) < DASH_CHAIN;
  H.lastDash = G.time; G.dashN = (G.dashN | 0) + 1; mindDash(H.dx, H.dy);   // R21
  // R21: the dash IS the strike. A lone dash cuts every foe it passes through and ends in a lunge slash ahead
  // (strike damage, wider + farther). No waiting window, no "first swing after". A chained dash only bumps (no strike).
  H.lunge = !chain; H.lungeHit = 0;
  if (H.lunge && newRules()) H.dsk = edgeTake();   // R29.5: a lone dash spends the blade charge (the cut and the lunge both use it)
  H.dashT = 0.18; H.dashCd = 0; H.dashInv = !chain && curseDashCover(); if (!chain) H.iT = Math.max(H.iT, curseDashIF(chain)); G.dashId++;   // R26: 겁 없는 발 = no cover   // a chained dash moves but gives no cover
  if (Math.abs(H.dx) > 0.2) H.face = H.dx > 0 ? 1 : -1;
  sfx('dash'); skDash();   // R27
  fx(H.def.fx, H.x + H.dx * 4, H.y - 7 + H.dy * 4, Math.atan2(H.dy, H.dx), 0.8, false, true);
  burst(H.x, H.y - 2, 6, [C.L1, C.P3], 40, 0.3);
  return true;
}

function updateHero(dt) {
  perfTick(dt);   // R20
  if (H.iT > 0) H.iT -= dt;
  if (H.strikeT > 0) H.strikeT -= dt;
  if (G.hcT > 0) { G.hcT -= dt; if (G.hcT <= 0) G.hc = 0; }   // R29.5: 1.2 s without a basic hit = back to hit 1
  if (G.hcGuard > 0) G.hcGuard -= dt;
  if (H.flash > 0) H.flash -= dt;
  if (H.magnetT > 0) H.magnetT -= dt;
  if (H.absorbT > 0) H.absorbT -= dt;
  H.at += dt;
  if (H.st === H_ATK) H.at += dt * (lightAs() - 1);   // R11: the keeper's light speeds the swing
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
      if (gh) { const m = heroMeta(); gh.x = H.x; gh.y = H.y; gh.m = m; gh.fi = animFrame(m, H.at); gh.flip = H.face < 0 && H.dir === 0; gh.t = 0; gh.a = 1; }
      else { for (let i = 0; i < GHOSTS.length; i++) if (GHOSTS[i].t > 0.15) GHOSTS[i].on = false; }
    }
    if (H.cores[CO_EMBER]) {
      H.fireT -= dt;
      if (H.fireT <= 0) { H.fireT = 0.04; const hz = grab(HAZ); if (hz) { hz.x = H.x; hz.y = H.y; hz.t = 0; hz.life = 2.2; hz.tick = 0; hz.dmg = 3 * H.cores[CO_EMBER]; hz.burn = 0; } }
    }
    if (H.lunge && Math.random() < 0.8) particle(H.x + rnd(-2, 2), H.y - 6 + rnd(-2, 2), -H.dx * 40, -H.dy * 40, 0, 0.22, Math.random() < 0.5 ? C.CR : C.YL, 1);   // R21: a striking dash trails orange
    const bm = H.cls === 'blademaster';
    if (bm && Math.random() < 0.6) fx('fx_slash', H.x + rnd(-3, 3), H.y - 6 + rnd(-3, 3), Math.atan2(H.dy, H.dx), 2);
    for (let i = 0; i < ENEMIES.length; i++) {
      const e = ENEMIES[i];
      if (!e.on || e.st === E_DIE || e.st === E_SPAWN || e.dashHit === G.dashId) continue;
      const dx = e.x - H.x, dy = e.y - H.y, rr = (bm ? 14 : 10) + e.def.r;
      if (dx * dx + dy * dy < (rr + (H.lunge ? 6 : 0)) * (rr + (H.lunge ? 6 : 0))) {
        e.dashHit = G.dashId;
        const crit = Math.random() < critChance();
        if (H.lunge) { dashCut(e, crit); continue; }   // R21: a lone dash cuts through = strike
        DSRC = 0; DASHHIT = true; damageEnemy(e, H.def.dmg * swordMult() * (bm ? 1.6 : 0.8) * (crit ? gCritX() : 1), crit, H.dx * 20, H.dy * 20, true); DSRC = 2; DASHHIT = false;
      }
    }
    if (H.dashT <= 0 && H.lunge) { H.lunge = false; dashLunge(); }   // R21: the dash ends in a slash ahead
  } else if (H.moving) {
    const sp = heroSpeed() * (H.st === H_ATK ? 0.75 : 1);
    H.x += mx * sp * dt; H.y += my * sp * dt;
  }
  const px_ = H.x, py_ = H.y;
  H.x = clamp(fin(H.x, arenaCX()), HAR.x0, HAR.x1); H.y = clamp(fin(H.y, arenaCY()), HAR.y0, HAR.y1);
  roomBlock(H, true);
  if (px_ === px_ && py_ === py_ && !(G.bonusT > 0)) secHeroWall(px_, py_);   // R21: a dash into a wall = 쿵

  // facing / direction for 8-dir animation
  if (H.st !== H_ATK && H.moving) {
    if (Math.abs(mx) > 0.1) H.face = mx > 0 ? 1 : -1;
    if (Math.abs(my) > 0.1 && Math.abs(mx) < 0.1) H.dir = my > 0 ? 1 : 2; else H.dir = 0;
  }

  // auto attack
  if (H.atkCd > 0) H.atkCd -= dt * lightAs();
  if (H.st === H_ATK) {
    if (!H.struck && H.at >= 1 / 16) { H.struck = true; heroStrike(); }
    if (H.at >= animLen(HM[H.cls].attack)) { H.st = H.moving ? H_RUN : H_IDLE; H.at = 0; }
  } else if (H.st === H_HURT) {
    if (H.at >= 0.18) { H.st = H.moving ? H_RUN : H_IDLE; H.at = 0; }
  } else {
    const want = H.moving ? H_RUN : H_IDLE;
    if (H.st !== want) { H.st = want; H.at = 0; }
    if (H.atkCd <= 0 && H.dashT <= 0) {
      const t = nearestEnemy(H.x, H.y - 7, heroRange() + (H.strikeT > 0 ? 16 : 10), null);
      if (t) {
        H.st = H_ATK; H.at = 0; H.struck = false; H.dir = 0;
        H.strikeSw = H.strikeT > 0; H.strikeT = 0;
        H.atkAng = Math.atan2((t.y - t.def.h * 0.4) - (H.y - 7), t.x - H.x);
        H.face = Math.cos(H.atkAng) >= 0 ? 1 : -1;
        H.atkCd = H.def.cd / gAspd();
        if (inLight()) FT.swIn++; else FT.swOut++;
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
        const p = grabP();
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
          const p = grabP();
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
  const p = grabP(); if (!p) return;
  p.k = 2; p.x = x; p.y = y; p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd; p.t = 0; p.life = 3; p.dmg = dmg; p.m = m; p.hn = 0; p.tgt = null;
}

function d0boss(e) { return e.def.boss || e === G.bossRef; }
function updateEnemies(dtR) {
  let alive = 0;
  const slowField = H.cls === 'starseer';
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on) continue;
    if (e.flash > 0) e.flash -= dtR;
    let dt = dtR;
    e.at += dt;
    if (e.st === E_DIE) {
      if (e.at >= animLen(e.m.death) + 0.25) { e.on = false; if (e === G.bossRef) G.bossRef = null; }
      continue;
    }
    alive++;
    if (e.nem && e.st !== E_SPAWN) nemTick(e, dt);   // R18
    // R9-2: off-screen enemies update every 3rd frame (with 3x dt)
    if (!d0boss(e) && !onScreen(e.x, e.y, 50)) { e.skip = ((e.skip | 0) + 1) % 3; if (e.skip) continue; dt *= 3; } else e.skip = 0;
    if (e.gob && e.st !== E_SPAWN) {
      e.gobT -= dt;
      if (e.gobT <= 0) { e.on = false; burst(e.x, e.y - 6, 12, [C.YL, C.BR3], 60, 0.5); toast('황금 고블린이 도망쳤다', 'd', undefined, 2); sayKey('gobflee', null, 'calm'); continue; }
      // R7: the goblin laps the arena (so it stays catchable and on screen) and only bolts when the hero is close
      const fx_ = e.x - H.x, fy_ = e.y - H.y, fl = Math.sqrt(fx_ * fx_ + fy_ * fy_) || 1;
      const ga = G.time * 0.9 + e.id, tx = visCX() + Math.cos(ga) * (VIS.x1 - VIS.x0) * 0.36, ty = visCY() + Math.sin(ga) * (VIS.y1 - VIS.y0) * 0.34;
      let mx = (tx - e.x) / 30, my = (ty - e.y) / 30;
      if (fl < 40) { mx += fx_ / fl * (40 - fl) / 14; my += fy_ / fl * (40 - fl) / 14; }
      if (e.x < AR.x0 + 12) mx += 1; if (e.x > AR.x1 - 12) mx -= 1; if (e.y < AR.y0 + 12) my += 1; if (e.y > AR.y1 - 12) my -= 1;
      const ml = Math.sqrt(mx * mx + my * my) || 1;
      e.x += mx / ml * e.spd * (e.slowT > 0 ? 0.55 : 1) * dt; e.y += my / ml * e.spd * dt; e.face = mx > 0 ? 1 : -1;
      e.x = clamp(e.x, AR.x0, AR.x1); e.y = clamp(e.y, AR.y0, AR.y1); roomBlock(e, false);   // R10-2: the goblin stays in the room too
      if (e.flash > 0) e.flash -= dt;
      e.spark -= dt; if (e.spark <= 0) { e.spark = 0.12; particle(e.x + rnd(-6, 6), e.y - rnd(2, 12), 0, -10, 0, 0.5, C.YL, 1); }
      continue;
    }
    if (e.stunT > 0) { e.stunT -= dt; e.x += e.kx * dt; e.y += e.ky * dt; const kd0 = Math.pow(0.0005, dt); e.kx *= kd0; e.ky *= kd0; e.x = clamp(e.x, AR.x0 - 4, AR.x1 + 4); e.y = clamp(e.y, AR.y0 - 6, AR.y1 + 4); roomBlock(e, false); continue; }
    if (e.st === E_SPAWN) { if (e.at >= (e.def.boss ? 1.0 : 0.5)) { e.st = E_MOVE; e.at = 0; } continue; }
    for (let k = 0; k < 6; k++) if (e.auraCd[k] > 0) e.auraCd[k] -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.cd > 0) e.cd -= dt;
    const d = e.def;
    let sp = e.spd * (e.slowT > 0 ? 0.55 : 1);
    let tgx = H.x, tgy = H.y;                 // R10-3: a taunted elite chases the keeper
    if (e.tauntT > 0) { e.tauntT -= dt; if (COMP.on) { tgx = COMP.x; tgy = COMP.y + 3; } }
    const dx = tgx - e.x, dy = tgy - e.y;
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
    e.x = clamp(fin(e.x, arenaCX()), AR.x0 - 4, AR.x1 + 4); e.y = clamp(fin(e.y, arenaCY()), AR.y0 - 6, AR.y1 + 4);
    roomBlock(e, false);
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
    e.ph = 2; e.tA = 1.2; e.m = EMB2; banner('폭군 2단계', 'r', '공격이 더 거세진다', 'o', 1.4, 'icon_kills', 3); sfx('boss'); shake(0.6); flash(C.R3, 0.35);
    summon(e, 4);
    LIFE.bossHalf = true; sayKey('boss_ph2', null, 'worry');   // R24 (the half-HP line is this one now)
    // (R5) no free heal at phase 2: the comeback comes from LAST STAND / FATE ALIGNS / FATE HAND
  }
  // R10-3 the last stand: at 15% HP the tyrant telegraphs one blow nobody dodges — 30% of max HP and at least down to 22% (the brink) (a shield breaks
  // on it and soaks a little), never lethal (it leaves at least 5%). Every clear passes through it: the finish is always close.
  if (!e.lastS && e.hp > 0 && e.hp < e.mhp * BOSS_LAST_AT) {
    e.lastS = 1; e.lastT = 1.4;
    banner('폭군의 최후 발악', 'r', '체력을 벼랑 끝까지 몰아붙인다 · 보호막이 조금 덜어 준다', 'o', 1.4, 'icon_kills', 3); sfx('boss'); shake(0.5);
    sayKey('boss_last', null, 'cheer');   // R24
  }
  if (e.lastS === 1) {
    e.lastT -= dt;
    if (Math.random() < 0.6) particle(e.x + rnd(-14, 14), e.y - rnd(0, 30), 0, -40, 0, 0.5, C.R3, 2);
    if (e.lastT <= 0) {
      e.lastS = 2;
      ring(e.x, e.y - 10, 6, 200, 0.7, C.R3, 0); flash(C.R3, 0.45); shake(1); sfx('thud');
      if (H.st !== H_DEAD) {
        let d = Math.max(BOSS_LAST * H.mhp, H.hp - BOSS_BRINK * H.mhp);   // to the brink: at most BOSS_BRINK of max HP is left (above the shield)
        const ab = Math.min(H.shield, d, BOSS_SHIELD * H.mhp); H.shield = 0; d -= ab;   // the shield breaks, soaking at most BOSS_SHIELD
        d = Math.min(d, Math.max(0, H.hp - H.mhp * 0.05));
        if (d > 0) { H.hp -= d; H.flash = 0.12; num(H.x, H.y - 24, d, cursed() ? 'p' : 'r', 2); G.lastHit = 'boss'; }
      }
    }
  }
  // R6 enrage: from 45 s, +10% attack every 5 s
  e.bt += dt;
  if (e.bt >= bossEnrageT()) {                    // R30.1: 심연 등급 10 -> from 30 s
    const n = 1 + Math.floor((e.bt - bossEnrageT()) / 5);
    if (n !== e.enr) { e.enr = n; e.dmg = e.dmg0 * (1 + 0.1 * n); if (n === 1) { banner('격노', 'r', '오래 끌수록 폭군이 강해진다', 'o', 1.4, 'icon_kills', 3); sfx('boss'); flash(C.R2, 0.25); sayKey('boss_enrage', null, 'worry'); } }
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
    if (e.at >= 0.55 || e.x <= AR.x0 || e.x >= AR.x1 || e.y <= AR.y0 || e.y >= AR.y1 || !walkIn(e.x, e.y)) {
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
  for (let i = 0; i < PROJ.length; i++) {
    const p = PROJ[i];
    if (!p.on) continue;
    const enemy = p.k === 2;
    const pdt = dt;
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
    if (p.t > p.life || p.x < AR.x0 - 16 || p.x > AR.x1 + 16 || p.y < ARENA_TOP - 10 || p.y > AR.y1 + 16 || !(p.x === p.x)) { p.on = false; p.src = 2; continue; }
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
      DSRC = p.src; damageEnemy(e, p.dmg * (crit ? gCritX() : 1), crit, p.vx * 0.5, p.vy * 0.5, false); DSRC = 2;
      if (p.k !== 1) { p.on = false; break; }
    }
  }
}

function collectOrb(o) {
  o.on = false;
  // absorb combo: each pickup within 0.5 s of the last climbs a semitone (12 steps = one octave)
  G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 0.5;
  if (o.k === 0) {
    const g = gGold(curseGold(o.val));   // R26: 탐욕의 저주 · R27: 금화 획득
    G.gold += g; G.score += g + 5 * H.cores[CO_MIDAS] * g; sfxCombo(G.combo); cntAdd('gold', g); if (o.fun) funCoin(o);
  } else if (o.k === 1) { healHero(o.val, true); sfx('buff'); }
  else if (o.k === 2) { explain('core'); const c = randomCore(); if (c >= 0) { addCore(c); codexAdd('core_' + c, CORES[c].name); banner('코어 획득 · ' + CORES[c].name, 'c', CORES[c].l.join(' '), 'w', 1.5); } else { G.gold += 30; } sfx('card'); }
  else if (o.k === 3) { // gamble core
    explain('gamble');
    const r = Math.random();
    if (r < 0.5) { const c = randomCore(); if (c >= 0) { addCore(c); banner('도박석 · 당첨', 'p', '코어 ' + CORES[c].name + ' · ' + CORES[c].l.join(' '), 'w', 1.6); } }
    else if (r < 0.8) { gaugeAdd(200); banner('도박석 · 당첨', 'p', '슬롯을 2번 더 돌릴 수 있습니다', 'w', 1.6); }
    else { H.hp = Math.max(1, H.hp - 15); banner('도박석 · 꽝', 'r', '체력 -15', 'r', 1.6); shake(0.3); }
    sfx('variant');
  } else if (o.k === 4) { // mote absorbed
    H.absorbT = 0.6; addAura(o.ab); sfx('absorb'); flash(C.V2, 0.2);
    ring(H.x, H.y - 7, 2, 30, 0.5, C.V2, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; particle(H.x + Math.cos(a) * 26, H.y - 7 + Math.sin(a) * 20, -Math.cos(a) * 50, -Math.sin(a) * 40, 0, 0.5, C.V2, 1); }
  } else if (o.k === 5) { gaugeAdd(100); toast('피버 구슬 · 슬롯 1번 더', 'p', 'icon_star'); sfx('variant'); }
  else if (o.k === 6) { lootGet(o.val, o.x, o.y); }
  else if (o.k === 7) { const g = Math.max(o.val, rollGrade(o.val)); lootGet(g, o.x, o.y, true); }
  else if (o.k === 8) { offerPiece(o.ab); }
  if (G.combo >= 3) G.comboShow = 0.6;
}
function absorbAll() { G.absorbT = 0.6; for (let i = 0; i < ORBS.length; i++) if (ORBS[i].on && ORBS[i].k !== 4) ORBS[i].pull = true; }
function updateOrbs(dt) {
  const mag = H.magnetT > 0, mr = magnetR();
  if (G.comboT > 0) G.comboT -= dt;
  if (G.comboShow > 0) G.comboShow -= dt;
  if (G.absorbT > 0) G.absorbT -= dt;
  for (let i = 0; i < ORBS.length; i++) {
    const o = ORBS[i];
    if (!o.on) continue;
    o.t += dt;
    if (o.t > o.life && !o.pull) { o.on = false; continue; }
    o.vz -= 260 * dt; o.z += o.vz * dt; if (o.z < 0) { o.z = 0; o.vz = -o.vz * 0.35; if (o.vz < 12) o.vz = 0; }
    o.x += o.vx * dt; o.y += o.vy * dt;
    const dr = Math.pow(0.02, dt); o.vx *= dr; o.vy *= dr;
    const dx = H.x - o.x, dy = (H.y - 4) - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    // R7: no manual pickup. 90 css px magnet for everything, whole field on wave end / coin magnet
    const big = o.k >= 6 && o.k <= 7 && o.val >= 3;
    const magR = o.k === 4 ? 8 : (o.pull || (mag && o.k !== 4)) ? 999 : mr;
    if (o.t > (big ? 0.9 : 0.3) && d < magR && H.st !== H_DEAD) {
      const s = o.pull ? 260 + o.t * 60 : (mag ? 200 : 150);
      o.x += dx / d * Math.min(d, s * dt); o.y += dy / d * Math.min(d, s * dt);
    }
    if (o.t > 0.3 && d < 7 && H.st !== H_DEAD) collectOrb(o);
    else { o.x = clamp(fin(o.x, H.x), AR.x0, AR.x1); o.y = clamp(fin(o.y, H.y), AR.y0, AR.y1); if (G.bonusT <= 0) walkFix(o); }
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
        if (dx * dx + dy * dy < 64) { damageEnemy(e, h.dmg * heroDmgMult(), false, 0, 0, false); hazBurn(h, e); }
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

/* ---------------- evolution ---------------- */
function startEvolve(r) {
  if (H.evolved) return;
  let dom = r[0];
  if (dom > S_STAR) { // COIN / blanks: pick the symbol fate favoured most so far
    let best = 0, bc = -1;
    for (let s = 0; s < 4; s++) if (H.counts[s] > bc) { bc = H.counts[s]; best = s; }
    dom = best;
  }
  evolveTo(CLASS_BY_SYM[dom]);
}
// R10-3: the class the player picked (the cut is the same as before)
function evolveTo(cls) {
  if (H.evolved || !CLASSES[cls]) return;
  H.evolved = true; H.charges = 3;
  G.evo.t = 0; G.evo.cls = cls;
  const old = H.cls;
  setClass(cls);
  // R9: the transformation cut (1.8 s, game at 0.3x) replaces the frozen evolve screen
  tfStart(tfEvolve(old, cls, function () {
    H.iT = Math.max(H.iT, 1);
    ring(H.x, H.y - 7, 4, 60, 0.5, C.YL, 0);
    areaDamage(H.x, H.y - 7, 60, H.def.dmg * 2 * heroDmgMult(), 200, false);
  }));
}
function updateEvolve(dt) {
  G.evo.t += dt;
  H.at += dt;
  if (H.at >= animLen(HM[H.cls].attack) + 0.15) H.at = 0;
  if (G.evo.t >= 1.2) {
    G.state = ST_RUN; H.st = H_IDLE; H.at = 0; H.iT = 1;
    banner(CLASSES[H.cls].title, 'y', '전직 완료', 'w', 1.6, undefined, 3);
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
/* ---------------- waves (R10: a fixed count of enemies per wave, then a 3 s breather) ---------------- */
// enemies that count toward "남은 적": not the goblin, not chest guardians
function waveFoesAlive() { let n = 0; for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (e.on && e.st !== E_DIE && !e.gob && !e.chest && !e.def.boss) n++; } return n; }
function updateWaves(dt) {
  if (G.state !== ST_RUN || tutHold() || G.bonusT > 0) return;
  if (G.travel) { routeTravel(); return; }        // R10-2: the path is open; the next wave starts in the next room
  const W = WAVES[G.wave - 1];
  if (G.breakT > 0) {                              // breather between waves: nothing spawns
    G.breakT -= dt;
    if (G.breakT <= 0) nextWave();
    return;
  }
  // elites / boss of this wave
  if (G.qIdx < G.qLen) {
    G.spawnT -= dt;
    if (G.spawnT <= 0 && G.alive < G.maxAlive) { const q = G.queue[G.qIdx++]; spawnEnemy(q.t, q.x, q.y, q.vr); G.spawnT = 1.0; }
  }
  // the stream of small enemies (stops once this wave's count has come out; the boss wave keeps a thin stream)
  const rate = (W.boss ? 0.9 : spawnRate(G.wave) * (G.ease ? 0.85 : 1)) * mindRate() * rushRate();   // R30.1: the rush stretch x1.8
  if (W.boss || G.waveSp < G.waveN) {
    G.spawnAcc += dt * rate;
    while (G.spawnAcc >= 1) {
      G.spawnAcc -= 1;
      if (G.alive >= G.maxAlive) { G.spawnAcc = Math.min(G.spawnAcc, 1); break; }
      const q = TMPQ; edgePoint(q); const ft = mindFoe(randomFoe(), q);   // R21: the director bends the stream
      if (spawnEnemy(ft, q.x, q.y, randomVariant())) { G.alive++; G.waveSp++; }
    }
  }
  G.waveT += dt;
  const alive = waveFoesAlive();
  G.waveLeft = W.boss ? alive : Math.max(0, G.waveN - G.waveSp) + alive;
  const half = G.waveSp >= G.waveN / 2;
  // mid-wave: a reel piece every wave + the combat event of this wave
  if (!G.pieceGiven && half) {
    G.pieceGiven = true;
    const o = orb(8, clamp(H.x + rnd(-20, 20), AR.x0 + 8, AR.x1 - 8), clamp(H.y - 16, AR.y0 + 8, AR.y1), 0, pieceSym());
    if (o) { o.life = 60; o.pull = true; o.vz = 80; }
  }
  if (!G.combatEv && half) {
    G.combatEv = true;
    if (G.wave === 4 || G.wave === 9) spawnGoblin();
    else if (G.wave === 6 || G.wave === 11) raidWarn();
  }
  if (W.boss) return;                             // wave 12 ends when the tyrant falls (killEnemy -> victoryT)
  if (G.waveSp >= G.waveN && G.qIdx >= G.qLen && alive === 0) waveEnd();
}
function waveEnd() {
  const w = G.wave;
  cleanEnd();   // R20
  G.score += 250;
  addSouls(5 * w * soulMul());
  absorbAll();
  troOnWaveEnd();
  masterAdd('clear');
  hint('absorb');
  sfx('wave');
  if (routeEnd(w)) { lifeClear(); cntAdd('room', 1); funRoom(); return; }     // R10-2: the room is cleared: its door opens, no countdown
  if (G.rush && w < RUSH_LAST) { G.breakT = 0.05; return; }   // R30.1: the rush stretch: no breather, straight on
  G.breakT = WAVE_BREAK;
  banner(waveNo() + ' 웨이브 클리어', 'g', w + 1 === WAVE_COUNT ? '다음은 폭군입니다 · 숨을 고르세요' : '3초 뒤 ' + (waveNo() + 1) + ' 웨이브', 'w', 1.6, 'icon_star', 3);
}
function nextWave() {
  const w = G.wave;
  startWave(w + 1);
  banner(waveNo() + ' 웨이브', G.wave === WAVE_COUNT ? 'r' : 'y', G.wave === WAVE_COUNT ? '폭군이 깨어난다 · 이 방에서는 회복 절반' : '적 ' + G.waveN + '마리', 'w', 1.2, undefined, 3);
  if (G.wave === WAVE_COUNT) { healHero(H.mhp * BOSS_REST_HEAL, true); }   // R10-2: forks / altars live on the map now (no stop events)
}

/* ---------------- top-level step ---------------- */
function endRun(victory) {
  if (G.state === ST_GAMEOVER || G.state === ST_DECIDE) return;
  if (victory) { nextFloor(); return; }
  revCancel();   // R25
  nemOnDeath();                                   // R18: the killer becomes (or grows as) a nemesis
  G.skill = skillRecord();                         // R20: the run's skill record against the bests
  bankRun(false);
  curseClear();   // R26: the run is over (its facts are in G.exitI)
  G.state = ST_GAMEOVER; G.goT = 0; G.victory = victory;
  G.banner.t = 99;   // R25: the exit screen comes at once; the fall banner must not sit on top of it
  musicSet(true, false);
  const b = G.best;
  if (G.state === ST_GAMEOVER && G.goT > 0) return;
  G.wave = clamp(G.wave, 1, WAVE_COUNT);
  const cur = { wave: waveNo(), kills: G.kills, gold: G.gold, score: G.score, cls: H.cls, win: victory };
  if (!b || cur.score > b.score) { G.best = cur; G.newBest = true; lsSet('fatefoundry.best', cur); }
}

function update(dt) {
  G.time += dt;
  const rdt = dt;
  revTick(rdt);   // R25: reveals run on real time
  msgUpdate(rdt);
  hintUpdate(rdt);
  tfUpdate(rdt);
  if (tfSlow()) dt *= 0.3;
  updateSlotTitleFx(dt);
  metaStateGuard();
  if (G.slowT > 0) { G.slowT -= dt; dt *= 0.3; }
  else if (G.lootSlowT > 0) { G.lootSlowT -= dt; dt *= 0.5; }
  const foc = G.focusT > 0;                 // R10 manual-spin focus: battle at 30%, the reels at full speed
  if (foc) { G.focusT -= rdt; dt *= FOCUS_SLOW; }
  if (G.sres) G.sres.t += rdt;
  for (let i = G.cards.length - 1; i >= 0; i--) { G.cards[i].t += rdt; if (G.cards[i].t > 1.2) G.cards.splice(i, 1); }
  if (G.triBig) { G.triBig.t += dt; if (G.triBig.t > 1.4) G.triBig = null; }
  if (G.state !== ST_RUN) buffUpdate(rdt);  // R12: effect chips / pickup fly-ins (real time); in a run: after the frame's logic, below
  if (G.spinPop > 0) G.spinPop -= dt;
  if (G.powerUpT > 0) G.powerUpT -= dt;
  if (G.lineT > 0) G.lineT -= dt;
  if (G.state === ST_TITLE || G.state === ST_FORGE || G.state === ST_CODEX) { updateMisc(dt); return; }
  lootTick(dt);   // R30
  camUpdate(rdt);
  if (G.state === ST_DECIDE) { G.decT += dt; updateMisc(dt); updateOrbs(dt); return; }
  if (G.state === ST_GAMEOVER) { G.goT += rdt; updateMisc(dt); updateOrbs(dt); return; }
  if (G.state === ST_EVOLVE) { updateEvolve(dt); updateMisc(dt); return; }
  if (G.state === ST_EVENT) { updateEvent(dt); updateMisc(dt); updateOrbs(dt); return; }
  if (G.state === ST_CLASS) { clsUpdate(rdt); return; }
  askUpdate(rdt); gearTick(rdt);
  if (G.clsPend && G.state === ST_RUN && !TF.on && !EXPL.cur && (G.travel || G.breakT > 0)) { G.clsPend = false; if (clsOpen()) return; }   // R18: once the room is cleared
  if (G.cls2Pend && G.state === ST_RUN && !TF.on && !EXPL.cur && (G.travel || G.breakT > 0)) { G.cls2Pend = false; if (cls2Open()) return; }   // R27: the second change
  if (G.hitstop > 0) { G.hitstop -= dt; buffUpdate(rdt); return; }
  // RUN (G.ct = combat clock: the 30 s triple promise and boom gaps are measured in fighting time)
  G.ct += dt;
  tutUpdate(dt);
  aiUpdate(dt);
  compUpdate(dt, rdt);
  partyUpdate(dt); partyTick(dt);
  brainUpdate(dt);
  mindUpdate(dt); secUpdate(dt); propsUpdate(dt);   // R21
  lifeUpdate(dt);   // R22
  funUpdate(dt);    // R23
  gaugeAdd(GAUGE_TIME * dt);
  updateHero(dt);
  worldUpdate(dt);
  keeperUpdate(dt, rdt);
  buffTick(dt);                                   // R12: hero expressions (particles, faint afterimages)
  if (!(G.bonusT > 0)) updateEnemies(dt);
  updateMinions(dt);
  updateProjectiles(dt);
  updateOrbs(dt);
  updateSlot(foc ? rdt : dt);
  updateSlotFx(dt);
  updateMisc(dt);
  updateWaves(dt);
  metaUpdateRun(dt);
  updateMythic(dt);
  skTick(dt);   // R27
  if (G.triT > 0) G.triT -= dt;
  if (H.st === H_DEAD) { G.deadT += rdt; if (G.deadT > 0.2) endRun(false); }   // R25: the exit screen within 0.35 s (real time)
  if (G.victoryT > 0) { G.victoryT -= dt; if (G.victoryT <= 0) nextFloor(); }   // R17 endless: no stop, straight to the next floor
  buffUpdate(rdt);                          // R12: after everything this frame switched on or off, so a chip never lags a frame
}
function updateSlotTitleFx(dt) { /* reserved for title idle animation timing */ }

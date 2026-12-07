/* ================================================================
   R7: the slot is the hero.
   - spin gauge (time + basic hits + kills), 3 stored spins, pity 6, 25 s boom watchdog
   - every reel fires on its own; a pair merges two reels into a stronger effect; a triple is a screen event
   - damage is measured in U = the HP of one ordinary enemy on this wave, so the slot keeps turning the tide
   - reel pieces (no-pause build), fate bank (blanks), fever, minions, blade storm
   - loot: 6 grades, light pillars, magnet + wave-end absorb, combo pitch
   - events: golden goblin / elite raid (in combat), crossroads / cursed altar / chest roulette (5 s auto)
   ================================================================ */
const GAUGE_TIME = 7, GAUGE_HIT = 0.3, GAUGE_KILL = 2, GAUGE_ELITE = 50, GAUGE_GOB = 100, GAUGE_BLANK = 15;   // R21b: time 10 -> 7, kill 3 -> 2 (the slot comes from fighting, slower)
const PITY_N = 6, BOOM_WATCH = 1e9;   // R10: no timer-forced triples; a triple is guaranteed only after 6 misses in a row
// R8: auto spin by default; one spin every ~6.5 s (mostly time-driven, so the rhythm is steady) that hits ~1.9x harder
const GAUGE_K = 1, SPIN_POW = 1.8, FEVER_GAP = 1.3;
// R10: the slot is the player's own move -> manual by default (auto is an option the player turns on)
function autoSpinOn() { return MS.autoSpin === true; }
const FOCUS_SLOW = 0.3;   // the battle runs at 30% while the reels of a manual spin turn
function setAutoSpin(on) { MS.autoSpin = !!on; saveMeta(); }
const SLOT_BLADE = [1, 1, 1.1, 1.2, 1.32, 1.5];
const CLASS_SYM = { blademaster: S_SWORD, warden: S_SHIELD, reaper: S_SKULL, starseer: S_STAR };
const MULT_MAX = 4;
const ST_EVENT = 9;
const SYM_LBL = ['검', '방패', '해골', '별', '금화', '공백'];
// damage source for the current hit: 0 basic attack, 1 slot (and everything the slot summons), 2 other (auras, cores, mythic)
let DSRC = 2;
let DASHHIT = false;   // R26: damage dealt by the dash (its cut, its bump, its closing slash)

// per-run reel probabilities (start from the forge reels, pieces reshape them)
const RUNP = [new Float32Array(6), new Float32Array(6), new Float32Array(6)];
function runInitReels() {
  for (let k = 0; k < 3; k++) {
    let t = 0;
    for (let s = 0; s < 6; s++) { RUNP[k][s] = reelP(k, s); }
    if (G.daily && G.daily.id === 0) { RUNP[k][5] = 0; }
    for (let s = 0; s < 6; s++) t += RUNP[k][s];
    for (let s = 0; s < 6; s++) RUNP[k][s] /= t;
  }
}
function runRollReel(k) { let x = Math.random(); for (let s = 0; s < 6; s++) { x -= RUNP[k][s]; if (x < 0) return s; } return 4; }
function runTripleChance() {
  let t = 0;
  for (let s = 0; s < 6; s++) t += RUNP[0][s] * (COPY1 + (1 - COPY1) * RUNP[1][s]) * (COPY2 + (1 - COPY2) * RUNP[2][s]);
  return t;
}
function bestTripleSym() {
  let best = 0, bw = -1;
  for (let s = 0; s < 5; s++) { const w = RUNP[0][s] * RUNP[1][s] * RUNP[2][s] * (0.6 + Math.random() * 0.8); if (w > bw) { bw = w; best = s; } }
  return best;
}
function rollSpin(r, force, sym) {
  if (force) { const s = sym >= 0 ? sym : bestTripleSym(); r[0] = r[1] = r[2] = s; return; }
  r[0] = runRollReel(0);
  r[1] = Math.random() < COPY1 ? r[0] : runRollReel(1);
  r[2] = (r[0] === r[1] && Math.random() < COPY2) ? r[0] : runRollReel(2);
}

/* ---------------- R19: symbol levels (문양 단계) ---------------- */
// The slot no longer starts at full power. Each symbol has a run level: 1 = an assist that cannot kill a fresh foe on
// its own (the sword finishes), 4 = the old full power, 5-7 beyond it. A reel piece (one every wave, rare loot) raises
// its symbol by one, up to the cap; the forge's 문양 연마 lifts the cap (3 -> 7). Power is the level, not the wave.
const SYM_POW = [0, 0.3, 0.5, 0.75, 1, 1.25, 1.5, 1.8];
function symCap() { return Math.min(SYM_CAP_MAX, SYM_CAP0 + (MS.symc | 0)); }
function symLv(s) { return s >= 0 && s <= 4 && G.syml ? clamp(G.syml[s] | 0, 1, SYM_CAP_MAX) : 1; }
function symPow(s) { return SYM_POW[symLv(s)]; }
function symSoft(s) { return 0.5 + 0.5 * symPow(s); }   // utility effects (shield size, star, gold) grow slower
function symReset() { G.syml = [1, 1, 1, 1, 1, 0]; }
function symUp(s) {
  if (!(s >= 0 && s <= 4)) return false;
  if (!G.syml) symReset();
  if (G.syml[s] >= symCap()) return false;
  G.syml[s]++; G.stats.symUps = (G.stats.symUps | 0) + 1;
  explain('symlv');
  return true;
}

/* ---------------- numbers ---------------- */
const DEPTH_FOLLOW = 0.55;   // R21b: slot + sword grow with the floor only partly (3.5x tougher foes on floor 2 -> x2 damage)
function unitU() { return unitHp(G.wave) * Math.pow(depthHp(G.depth), DEPTH_FOLLOW); }
function slotMul(sym) {
  let m = bal().slot * gSlot() * gAtk() * SPIN_POW * wakeMul() * rrSlot() * SLOT_BLADE[bladeT()] * metaDmgMult() * (1 + 0.08 * H.cores[CO_ATK]) * (G.altarT > 0 ? 2 : 1) * aiDmgMul();   // R13: the fountain's attack buff, once
  if (sym !== undefined && CLASS_SYM[H.cls] === sym) m *= 1.3;
  if (sym !== undefined) m *= symPow(sym);   // R19: the symbol's level
  return m;
}
let BASIC_K = 2.5, BASIC_K_OLD = 2.0;   // R19: the sword carries the first rooms (was 0.8). R29.5: 2.0 -> 2.5 with the 3-hit combo (legacy keeps 2.0)
function basicK() { return R27.legacy ? BASIC_K_OLD : BASIC_K; }
function basicMult() {
  const T = bladeT();
  return bal().atk * gAtk() * basicK() * Math.min(1.5, (1 + 0.1 * (T - 1)) * metaDmgMult() * (1 + 0.08 * H.cores[CO_ATK])) * aiDmgMul();   // R13: buff outside the 1.5 cap, once
}
function gaugeAdd(n) {
  if (G.state !== ST_RUN && G.state !== ST_EVOLVE) return;
  const mm = maxMom();
  const gk = n * GAUGE_K * (G.daily && G.daily.id === 2 ? 1.3 : 1) * (G.curse ? curseGaugeMul() : 1) * gGauge();   // R26 / R27: 과한 손 charges faster
  if (SLOT.mom >= mm) { if (G.curse) curseOverflow(gk); SLOT.gauge = 100; return; }
  SLOT.gauge += gk;
  while (SLOT.gauge >= 100 && SLOT.mom < mm) { SLOT.gauge -= 100; SLOT.mom++; G.spinPop = 0.5; sfx('tick'); if (!autoSpinOn() && !TUT.on) explain('spin'); }
  if (SLOT.mom >= mm) { if (G.curse && SLOT.gauge > 100) curseOverflow(SLOT.gauge - 100); SLOT.gauge = 100; }
}
function markBoom() {
  const gap = G.ct - G.lastBoom;
  if (gap > G.stats.boomMax) G.stats.boomMax = gap;
  G.stats.boomGaps.push(gap);
  G.lastBoom = G.ct;
}
function countChoice() { G.stats.choices++; }

/* ---------------- spinning ---------------- */
function trySpin(free) {
  if (G.state !== ST_RUN || H.st === H_DEAD) return false;
  if (SLOT.spinning || SLOT.resolveT > 0) return false;
  if (!free) {
    if (SLOT.mom <= 0) { toast('게이지가 아직 안 찼습니다 · 적을 잡으면 빨리 찹니다', 'r', undefined, 4); sfx('miss'); return false; }
    const full = SLOT.mom >= maxMom();
    SLOT.mom--;
    if (full) SLOT.gauge = 0;
  }
  G.stats.spins++; G.spinAt = G.time; cntAdd('spin', 1); if (G.curse) curseSpin(); skSpin();   // R26 / R27   // R11: the keeper's lantern burns on turned fate
  if (G.lastSpinT >= 0) G.stats.spinGap += G.ct - G.lastSpinT;
  G.lastSpinT = G.ct;
  if (!free && autoSpinOn() && (G.stats.gSpins | 0) >= 5) hint('auto');
  if (!free) { G.stats.gSpins = (G.stats.gSpins | 0) + 1; if (G.lastGSpin >= 0) G.stats.gGap = (G.stats.gGap || 0) + G.ct - G.lastGSpin; G.lastGSpin = G.ct; }
  const r = SLOT.res;
  const force = SLOT.forceSym >= 0 || G.fateAlign > 0 || SLOT.pity >= PITY_N;
  rollSpin(r, force, SLOT.forceSym);
  if (partyHoldApply(r)) SLOT.held = 1; else SLOT.held = 0;   // R10-3: the keeper's reel hold
  if (force) SLOT.forced = SLOT.forceSym >= 0 ? 2 : 1; else SLOT.forced = 0;
  SLOT.forceSym = -1; G.fateAlign = 0;
  const fast = G.feverT > 0;
  SLOT.near = r[0] === r[1];
  // R25: the result's grade decides how long reel 3 keeps you waiting (revealFx table): triple 희귀, pair / combo 고급, else 일반
  SLOT.grade = r[0] === r[1] && r[1] === r[2] ? 2 : (r[0] === r[1] || r[0] === r[2] || r[1] === r[2] || comboOf(r) >= 0) ? 1 : 0;
  SLOT.go3 = false;
  for (let k = 0; k < 3; k++) {
    SLOT.from[k] = SLOT.pos[k];
    const target = Math.floor(SLOT.pos[k]) + (fast ? 6 : 12) + k * (fast ? 2 : 4) + (k === 2 && SLOT.near && !fast ? 6 : 0);
    SLOT.to[k] = target;
    SLOT.strips[k][target % 16] = r[k];
    SLOT.stopped[k] = 0;
    SLOT.lastCell[k] = Math.floor(SLOT.pos[k]);
    SLOT.dur[k] = fast ? 0.18 + k * 0.08 : 0.42 + k * 0.15;
  }
  SLOT.dur[2] = SLOT.dur[1] + revT(SLOT.grade).total / 1000;   // nominal: reel 3 really lands when its reveal fires
  SLOT.spinning = true; SLOT.t = 0; G.sres = null;
  // R10 focus: a spin the player started slows the battle and dims it until the result lands
  if (!free && G.feverT <= 0) G.focusT = SLOT.dur[2] + 0.35;
  sfx('spin');
  return true;
}
// R25: reel 3 lands and the spin resolves in the very frame of its reveal (sound + picture together)
function slotLand() {
  if (!SLOT.spinning || SLOT.stopped[2]) return;
  SLOT.stopped[2] = 1; SLOT.pos[2] = SLOT.to[2] % 16; SLOT.go3 = true; shake(0.05);
  SLOT.spinning = false;
  if (G.state === ST_RUN) resolveSlot();
}
function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function updateSlot(dt) {
  if (SLOT.glow > 0) SLOT.glow -= dt;
  if (SLOT.resolveT > 0) { SLOT.resolveT -= dt; if (SLOT.resolveT <= 0) resolveSlot(); }
  if (SLOT.spinning) {
    SLOT.t += dt;
    let all = true;
    for (let k = 0; k < 3; k++) {
      if (SLOT.stopped[k]) continue;
      if (k === 2) {
        // R25: reel 3 spins on at an even speed and lands only when revealFx says so (slotLand) — never before
        SLOT.pos[2] = SLOT.from[2] + (SLOT.to[2] - SLOT.from[2]) * SLOT.t / SLOT.dur[2];
        const c3 = Math.floor(SLOT.pos[2]);
        if (c3 !== SLOT.lastCell[2]) { SLOT.lastCell[2] = c3; if (!DUCK.on) sfx('tick'); }
        all = false; continue;
      }
      const u = Math.min(1, SLOT.t / SLOT.dur[k]);
      SLOT.pos[k] = SLOT.from[k] + (SLOT.to[k] - SLOT.from[k]) * easeInOut(u);
      const cell = Math.floor(SLOT.pos[k]);
      if (cell !== SLOT.lastCell[k]) { SLOT.lastCell[k] = cell; sfx('tick'); }
      if (u >= 1) {
        SLOT.stopped[k] = 1; SLOT.pos[k] = SLOT.to[k] % 16; sfx('stop'); shake(0.05);
        if (k === 1) {
          // the trigger: from here the third reel's wait is the grade's own (the heartbeat only for a real triple)
          if (SLOT.grade >= 2 && G.feverT <= 0) { sfx('heart'); G.nearT = 0.6; }
          const g = SLOT.grade, a = SLOT.res[0];
          revealFx(g, g >= 2 ? 'slot3' : g === 1 ? 'slot2' : 'slot', { snd: g >= 2 ? ['thud', 'tri' + a] : 'stop', onReveal: slotLand });
        }
      } else all = false;
    }
  }
  // R8 auto spin: a full gauge spins by itself (manual mode keeps the button)
  if (autoSpinOn() && G.state === ST_RUN && G.feverT <= 0 && SLOT.mom > 0 && !SLOT.spinning && SLOT.resolveT <= 0 && H.st !== H_DEAD && !G.triBig) trySpin();
  // pending reel effects (the symbol flies from the reel to its target first)
  for (let i = 0; i < SLOT.pend.length; i++) {
    const p = SLOT.pend[i];
    if (!p.on) continue;
    p.t -= dt;
    if (p.t <= 0) { p.on = false; DSRC = 1; reelEffect(p.sym, p.kind, p.f, p.tg); DSRC = 2; }
  }
  // fever: free fast spins
  if (G.feverT > 0) {
    G.feverT -= dt;
    G.feverAcc -= dt;
    if (G.feverAcc <= 0 && !SLOT.spinning && SLOT.resolveT <= 0) { G.feverAcc = FEVER_GAP; trySpin(true); }
    if (G.feverT <= 0) { toast('피버 종료', 'p'); musicSet(true, !!G.bossRef); }
  }
  // fate bank: 5 blanks -> choose a guaranteed triple
}
// R10: every spin is read out in one line right above the reels ("what did I just get")
const SINGLE_DESC = ['가까운 적에 칼날', '보호막 + 주변 밀치기', '해골 병사', '다음 슬롯 위력 ↑', '금화 + 자석', '운명 칸 +1'];
const PAIR_DESC = ['앞쪽으로 칼날 부채', '큰 보호막 + 넓은 충격파', '해골 분대', '다음 슬롯 위력 크게 ↑', '금화 많이', '운명 칸 +3'];
const TRIPLE_DESC = ['2.4초 칼날 폭풍', '3초 무적 + 모든 적 기절', '해골 군단 + 회복', '피버(공짜 슬롯)', '금화 비 + 상자', '운명 칸 가득 → 다음 트리플 확정'];
function spinLine(r, p) {
  const a = r[0], b = r[1], c = r[2];
  const pw = p > 1.01 ? ' (위력 ×' + p.toFixed(1) + ')' : '';
  if (a === b && b === c) return { s: '트리플! ' + TRIPLE_NAME[a] + ' · ' + TRIPLE_DESC[a] + pw, k: 3 };
  let pair = -1, odd = -1;
  if (a === b) { pair = a; odd = c; } else if (a === c) { pair = a; odd = b; } else if (b === c) { pair = b; odd = a; }
  if (pair >= 0) return { s: '짝! ' + PAIR_NAME[pair] + '(' + PAIR_DESC[pair] + ') + ' + SINGLE_NAME[odd] + pw, k: 2 };
  const ci = comboOf(r);   // R20
  if (ci >= 0) return { s: '조합! ' + COMBOS[ci].n + ' · ' + COMBOS[ci].d + pw, k: 2 };
  return { s: SINGLE_NAME[a] + ' · ' + SINGLE_NAME[b] + ' · ' + SINGLE_NAME[c] + pw, k: 1 };
}
function resolveSlot() {
  const r = SLOT.res, p = SLOT.mult * (G.feverT > 0 ? 1.5 : 1);
  const ln = spinLine(r, p); G.sres = { s: ln.s, k: ln.k, t: 0, id: (G.sres ? G.sres.id : 0) + 1 };
  SLOT.mult = 1;
  applySpin(r, p);
  SLOT.glow = 0.7;
}
function addMult(n) {
  SLOT.mult = Math.min(MULT_MAX + (G.mythic >= 0 && MYTHICS[G.mythic].id === 'starfall' ? 2 : 0), SLOT.mult + n);
  G.multPop = 0.5;
}
function schedule(sym, kind, f, reel, tg) {
  let p = null;
  for (let i = 0; i < SLOT.pend.length; i++) if (!SLOT.pend[i].on) { p = SLOT.pend[i]; break; }
  if (!p) { p = { on: false }; SLOT.pend.push(p); }
  p.on = true; p.t = 0.22; p.sym = sym; p.kind = kind; p.f = f; p.tg = tg || null;
  const tx = tg ? tg.x : H.x, ty = tg ? tg.y - 8 : H.y - 10;
  uiFly(sym, reel, tx, ty, kind === 'p');
}
// R10: one explanation card per spin at most (the most important unseen one); plain symbols are only marked in the glossary
function explainSpin(r) {
  const a = r[0], b = r[1], c = r[2], tri = a === b && b === c, pair = !tri && (a === b || a === c || b === c);
  const ids = [];
  if (tri) ids.push('triple'); else if (pair) ids.push('pair');
  if (r.indexOf(S_STAR) >= 0) ids.push('star');
  if (r.indexOf(5) >= 0) ids.push('blank');
  for (const id of ids) if (!explSeen(id)) { explain(id); break; }
  const nm = ['sword', 'shield', 'skull', 'star', 'coin', 'blank'];
  for (let k = 0; k < 3; k++) if (r[k] <= 4 && r[k] !== S_STAR) explMark(nm[r[k]]);
}
function applySpin(r, p) {
  explainSpin(r);
  const a = r[0], b = r[1], c = r[2];
  if (a === b && b === c) {
    SLOT.pity = 0; masterAdd('triple'); skTriple(); G.stats.triples++; cntAdd('triple', 1); G.stats.tripleT.push(G.ct); H.counts[a]++; G.stats.triMax = Math.max(G.stats.triMax || 0, G.ct - G.lastTriT); G.lastTriT = G.ct;
    aiOnSpin(true, a);
    if (a === S_COIN) G.coinTriples++;
    if (a === S_SKULL) G.stats.skullT++;
    G.triT = 8;
    tryFusion(a);
    DSRC = 1; tripleEffect(a, p); DSRC = 2;
    markBoom();
    return;
  }
  SLOT.pity++;
  aiOnSpin(false, -1);
  let pair = -1, odd = -1, oddK = -1;
  if (a === b) { pair = a; odd = c; oddK = 2; } else if (a === c) { pair = a; odd = b; oddK = 1; } else if (b === c) { pair = b; odd = a; oddK = 0; }
  if (pair >= 0) {
    G.stats.pairs++;
    let fo = 1;
    if (pair === S_STAR) fo = 1.5;              // star pair powers up the other reel this spin
    queueReel(pair, 'p', p, oddK === 0 ? 1 : 0);
    queueReel(odd, 's', p * fo, oddK);
    shake(0.12);   // R25: the pair's sound is its 0.07 s landing (revealFx 'slot2')
  } else {
    for (let k = 0; k < 3; k++) queueReel(r[k], 's', p, k);
    comboSpin(r);   // R20: three different symbols = a named combo on top
  }
}
const PAIR_NAME = ['칼날 부채', '방벽 파동', '해골 분대', '별의 축복', '금화 주머니', '운명 적립 +3'];
const TRIPLE_NAME = ['칼날 폭풍', '철벽', '망자의 군단', '피버', '잭팟', '공허의 눈'];
const SINGLE_NAME = ['칼날 낙하', '방어막', '해골 병사', '별 강화', '금화', '운명 적립'];
// pick a target for the reel and send the symbol flying there
function queueReel(sym, kind, f, reel) {
  let tg = null;
  if (sym === S_SWORD) tg = nearestEnemy(H.x, H.y - 7, 400, null);
  schedule(sym, kind, f, reel, tg);
}
function bladeDrop(e, dmg) {
  if (!e || !e.on || e.st === E_DIE) return;
  for (let k = 0; k < 6; k++) particle(e.x + rnd(-2, 2), e.y - 40 + k * 6, 0, 220, 0, 0.12, k & 1 ? C.CR : C.YL, 2);
  fx('fx_spark', e.x, e.y - e.def.h * 0.5, 0, 2);
  damageEnemy(e, dmg, false, 0, -10, false);
}
const _tg = [null, null, null, null, null];
function nearestN(n, out) {
  for (let i = 0; i < n; i++) out[i] = null;
  for (let j = 0; j < n; j++) {
    let best = null, bd = 1e12;
    for (let i = 0; i < ENEMIES.length; i++) {
      const e = ENEMIES[i];
      if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
      let used = false; for (let q = 0; q < j; q++) if (out[q] === e) used = true;
      if (used) continue;
      const dx = e.x - H.x, dy = e.y - H.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    out[j] = best;
  }
  return out;
}
function reelEffect(sym, kind, f, tg) {
  const U = unitU(), SM = slotMul(sym) * f;
  if (kind === 's') {
    if (sym === S_SWORD) { const n = Math.min(5, symLv(sym)); nearestN(n, _tg); for (let i = 0; i < n; i++) bladeDrop(_tg[i], 1.2 * U * SM); sfx('swing'); }
    else if (sym === S_SHIELD) { H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * 0.12 * f * symSoft(sym)); ring(H.x, H.y - 6, 4, 42, 0.3, C.B3, 0); areaDamage(H.x, H.y - 6, 42, 0.6 * U * SM, 60, false); sfx('buff'); }
    else if (sym === S_SKULL) { summonMinions(symLv(sym) >= 5 ? 3 : symLv(sym) >= 3 ? 2 : 1, 7); }
    else if (sym === S_STAR) { addMult(0.5 * Math.min(2, f) * symSoft(sym)); sfx('variant'); }
    else if (sym === S_COIN) { goldGain(Math.round(3 * G.wave * f * symSoft(sym))); H.magnetT = Math.max(H.magnetT, 2); sfx('coin'); }
    else { SLOT.bank = Math.min(5, SLOT.bank + 1); gaugeAdd(GAUGE_BLANK); checkBank(); sfx('tick'); }
    return;
  }
  // pairs
  if (sym === S_SWORD) {
    const t = tg && tg.on ? tg : nearestEnemy(H.x, H.y - 7, 400, null);
    const base = t ? Math.atan2(t.y - t.def.h * 0.4 - (H.y - 7), t.x - H.x) : (H.face > 0 ? 0 : Math.PI);
    const nb = Math.min(12, 4 + 2 * symLv(sym));   // R19: 6 blades at level 1, 12 from level 4
    for (let k = 0; k < nb; k++) {
      const pr = grabP(); if (!pr) break;
      const ang = base + (k / (nb - 1) - 0.5) * 1.6;
      pr.k = 1; pr.src = 1; pr.x = H.x; pr.y = H.y - 7; pr.vx = Math.cos(ang) * 160; pr.vy = Math.sin(ang) * 160; pr.t = 0; pr.life = 0.75;
      pr.dmg = 1.5 * U * SM; pr.m = M.fx_slash; pr.hn = 0; pr.tgt = null;
    }
    sfx('swing'); shake(0.2);
  } else if (sym === S_SHIELD) {
    H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * 0.3 * symSoft(sym)); ring(H.x, H.y - 6, 4, 72, 0.4, C.B3, 0); ring(H.x, H.y - 6, 4, 60, 0.35, C.B2, 2);
    areaDamage(H.x, H.y - 6, 72, 1.5 * U * SM, 160, false); sfx('nova'); shake(0.25);
  } else if (sym === S_SKULL) { summonMinions(Math.min(6, 1 + symLv(sym)), 9); G.healKillT = 8; buffFrom('slot'); }
  else if (sym === S_STAR) { addMult(1.5 * symSoft(sym)); sfx('buff'); }
  else if (sym === S_COIN) { goldGain(Math.round(10 * G.wave * f * symSoft(sym))); if (Math.random() < 0.35) dropLoot(H.x + rnd(-14, 14), H.y - 4, 0, 'treasure'); sfx('coin'); }
  else { SLOT.bank = Math.min(5, SLOT.bank + 3); checkBank(); sfx('buff'); }
}
function tripleEffect(a, p) {
  const U = unitU(), SM = slotMul(a) * p;
  buffFrom('slot');   // R12: a chip this triple starts flies in from the reels
  // full-screen event: white flash 0.08 s, slow motion 0.3x 0.5 s, 6px shake, zoom 1.06, thud + arpeggio
  flash(C.CR, 0.35); G.flashFull = true; G.slowT = Math.max(G.slowT, 0.7); shake(1); G.zoomT = 0.5;
  // R25: thud + arpeggio are the reveal sound of revealFx('slot3') (played in this same frame)
  // the name is shown big across the reels (05b_ui #trib); the arena stays clear for the effect itself
  G.triBig = { sym: a, t: 0, id: (G.triBig ? G.triBig.id : 0) + 1 };
  if (a === S_SWORD) { G.stormT = 2.4; G.stormAcc = 0; G.stormDmg = 2 * U * SM; G.stormN = 60; }
  else if (a === S_SHIELD) {
    H.iT = Math.max(H.iT, 3); H.guardT = 3; H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * 0.3);
    ring(H.x, H.y - 6, 4, 140, 0.6, C.B3, 0);
    for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue; e.stunT = Math.max(e.stunT || 0, 2); damageEnemy(e, 2 * U * SM * rnd(0.9, 1.1), false, (e.x - H.x) * 2, (e.y - H.y) * 2, false); }
  } else if (a === S_SKULL) {
    summonMinions(Math.min(12, 4 + 2 * symLv(a)), 11); healHero(H.mhp * 0.1 * symSoft(a), true); G.chainT = 3; G.chainDmg = U * SM;
    ring(H.x, H.y - 6, 60, 4, 0.5, C.G3, 2);
  } else if (a === S_STAR) {
    explain('fever');
    G.feverT = 4 + symLv(a) + (G.mythic >= 0 && MYTHICS[G.mythic].id === 'starfall' ? 2 : 0); G.feverAcc = 0.5; G.stats.fevers++;
    musicSet(true, true);
  } else if (a === S_COIN) {
    goldGain(Math.round(50 * G.wave * symSoft(a)));
    for (let k = 0, n = 6 + 2 * symLv(a); k < Math.min(14, n); k++) orb(0, H.x + rnd(-24, 24), H.y - 6 + rnd(-10, 10), Math.max(1, G.wave), 0);
    dropLoot(H.x + rnd(-10, 10), H.y - 6, 1, 'chest');
    if (Math.random() < 0.5) G.gobPending = 1.2;
    H.magnetT = 4;
  } else {
    SLOT.bank = 5; checkBank();
    for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (e.on && e.st !== E_DIE) e.stunT = Math.max(e.stunT || 0, 2); }
    ring(H.x, H.y - 6, 4, 140, 0.6, C.V2, 0);
  }
}
function goldGain(n) { n = gGold(curseGold(n)); G.gold += n; G.score += n; }
function checkBank() {
  // R8: no prompt in combat; the bank picks the triple itself (low HP -> skull heal, else the class symbol / sword)
  if (SLOT.bank >= 5 && SLOT.forceSym < 0) { G.pick = { t: 0 }; sfx('fate'); fatePick(autoFateSym(), true); }
}
function autoFateSym() {
  if (H.hp < H.mhp * 0.4) return S_SKULL;
  const c = CLASS_SYM[H.cls]; return c !== undefined ? c : S_SWORD;
}
function fatePick(sym, auto) {
  if (!G.pick) return false;
  sym = clamp(sym | 0, 0, 4);
  G.pick = null; SLOT.bank = 0; SLOT.forceSym = sym;
  countChoice();
  toast('운명 확정 · 다음 스핀 ' + SYM_LBL[sym] + ' 트리플', 'y', SYM_ICON[sym]);
  sfx('buy');
  return true;
}

/* ---------------- reel pieces (the in-run build that replaced the 3-card pick) ---------------- */
// R8: no prompt in combat; the piece goes on by itself (the reel where that symbol is weakest, replacing a blank first)
function offerPiece(sym, quiet) {
  G.piece = { sym: sym, t: 0 };
  placePiece(-1, true, quiet);
  return G.lastPieceK;
}
// put the piece on reel k (-1 = automatic: the reel where it helps the most)
function placePiece(k, auto, quiet) {
  if (!G.piece) return false;
  const s = G.piece.sym;
  if (k < 0) { let best = 0, bv = 9; for (let i = 0; i < 3; i++) { const v = RUNP[i][s] + (RUNP[i][5] > 0.02 ? -0.05 : 0); if (v < bv) { bv = v; best = i; } } k = best; }
  k = clamp(k | 0, 0, 2);
  const P = RUNP[k];
  if (P[s] >= 4 / 6 - 1e-3) { toast((k + 1) + '번 릴은 ' + SYM_LBL[s] + '이 가득합니다', 'd'); if (!auto) return false; k = (k + 1) % 3; }
  const Q = RUNP[k];
  // donor: blank first, otherwise the largest other symbol
  let d = -1;
  if (Q[5] > 0.01 && s !== 5) d = 5;
  else { let bv = -1; for (let i = 0; i < 6; i++) if (i !== s && Q[i] > bv) { bv = Q[i]; d = i; } }
  const m = Math.min(1 / 6, Q[d], 4 / 6 - Q[s]);
  Q[d] -= m; Q[s] += m;
  G.piece = null; countChoice(); G.stats.pieces++; G.lastPieceK = k;
  G.reelHi = { k: k, t: 0.6 };
  const up = symUp(s); G.lastSymUp = up ? s : -1;   // R19: a piece also raises its symbol one level
  if (!quiet) toast(up ? SYM_LBL[s] + ' 문양 ' + symLv(s) + '단계 · ' + SYM_UP_FX[s](symLv(s)) : (k + 1) + '번 릴에 ' + SYM_LBL[s] + ' 조각 · 트리플 ' + Math.round(runTripleChance() * 100) + '%', up ? 'y' : 'c', SYM_ICON[s]);
  sfx('buy');
  return true;
}
// R19: what the new level does, in a few words (≤12 characters)
const SYM_UP_FX = [
  function (l) { return '칼날 ' + Math.min(5, l) + '개'; },
  function (l) { return '방패 위력 ↑'; },
  function (l) { return '해골 병사 ↑'; },
  function (l) { return '별 위력 ↑'; },
  function (l) { return '금화 ↑'; },
  function (l) { return ''; }];
function pieceSym() { // weighted toward what the player is building
  const w = [3, 2, 2, 2, 2, 0];
  for (let k = 0; k < 3; k++) for (let s = 0; s < 5; s++) w[s] += RUNP[k][s] * 3;
  let t = 0; for (let s = 0; s < 6; s++) t += w[s];
  let x = Math.random() * t; for (let s = 0; s < 6; s++) { x -= w[s]; if (x < 0) return s; }
  return 0;
}

/* ---------------- minions (skull) ---------------- */
const MINIONS = pool(20, function () { return { on: false, x: 0, y: 0, t: 0, life: 0, cd: 0, face: 1, at: 0, atk: false }; });
function summonMinions(n, life) {
  for (let i = 0; i < n; i++) {
    let m = grab(MINIONS);
    if (!m) { let old = MINIONS[0]; for (const q of MINIONS) if (q.life - q.t < old.life - old.t) old = q; m = old; m.on = true; }
    const a = Math.random() * 6.283;
    m.x = clamp(H.x + Math.cos(a) * 14, AR.x0, AR.x1); m.y = clamp(H.y + Math.sin(a) * 10, AR.y0, AR.y1); walkFix(m);
    m.t = 0; m.life = life; m.cd = 0.3; m.at = 0; m.atk = false;
    burst(m.x, m.y - 6, 6, [C.G2, C.G3, C.L2], 40, 0.35);
  }
  sfx('absorb');
}
function updateMinions(dt) {
  const U = unitU(), SM = slotMul(S_SKULL);
  for (let i = 0; i < MINIONS.length; i++) {
    const m = MINIONS[i]; if (!m.on) continue;
    m.t += dt; m.at += dt;
    if (m.t >= m.life) { m.on = false; burst(m.x, m.y - 6, 5, [C.G1, C.L1], 30, 0.3); continue; }
    if (m.cd > 0) m.cd -= dt;
    const e = nearestEnemy(m.x, m.y, 120, null);
    if (!e) { const dx = H.x - m.x, dy = H.y - m.y, d = Math.sqrt(dx * dx + dy * dy) || 1; if (d > 18) { m.x += dx / d * 50 * dt; m.y += dy / d * 50 * dt; } continue; }
    const dx = e.x - m.x, dy = e.y - m.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (Math.abs(dx) > 1) m.face = dx > 0 ? 1 : -1;
    if (d > 9 + e.def.r) { m.x += dx / d * 64 * dt; m.y += dy / d * 64 * dt; m.atk = false; }
    else if (m.cd <= 0) {
      m.cd = 0.5; m.atk = true; m.at = 0;
      DSRC = 1; damageEnemy(e, 0.25 * U * SM, false, dx / d * 20, dy / d * 20, false); DSRC = 2;
      particle(e.x, e.y - 6, rnd(-20, 20), -30, 80, 0.25, C.G3, 1);
    }
    m.x = clamp(m.x, AR.x0, AR.x1); m.y = clamp(m.y, AR.y0, AR.y1); walkFix(m);
  }
}

/* ---------------- storm / chain ---------------- */
function updateSlotFx(dt) {
  if (G.stormT > 0) {
    G.stormT -= dt; G.stormAcc -= dt;
    while (G.stormAcc <= 0 && G.stormN > 0) {
      G.stormAcc += 2.4 / 60; G.stormN--;
      let n = 0; for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (e.on && e.st !== E_DIE && e.st !== E_SPAWN) n++; }
      if (!n) break;
      let k = rndi(0, n - 1), tgt = null;
      for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (e.on && e.st !== E_DIE && e.st !== E_SPAWN) { if (k-- === 0) { tgt = e; break; } } }
      DSRC = 1; bladeDrop(tgt, G.stormDmg * rnd(0.9, 1.1)); DSRC = 2;
      if ((G.stormN & 3) === 0) sfx('swing');
    }
  }
  if (G.chainT > 0) G.chainT -= dt;
  if (G.healKillT > 0) G.healKillT -= dt;
  if (G.altarT > 0) G.altarT -= dt;
  if (G.nearT > 0) G.nearT -= dt;
  if (G.multPop > 0) G.multPop -= dt;
  if (G.zoomT > 0) G.zoomT -= dt;
  if (H.guardT > 0) H.guardT -= dt;
  if (G.reelHi && G.reelHi.t > 0) G.reelHi.t -= dt;
  if (G.gobPending > 0) { G.gobPending -= dt; if (G.gobPending <= 0) spawnGoblin(); }
  if (G.raidT > 0) { G.raidT -= dt; if (G.raidT <= 0) raidSpawn(); }
}
// called by killEnemy (slot-side reactions to a kill)
function slotOnKill(e) {
  const d = e.def;
  gaugeAdd(e.gob ? GAUGE_GOB : d.elite ? GAUGE_ELITE : d.boss ? 0 : GAUGE_KILL);
  if (G.healKillT > 0) healHero(H.mhp * 0.005, false);
  if (G.chainT > 0 && !d.boss) {
    ring(e.x, e.y - 4, 3, 20, 0.25, C.G3, 0);
    const sv = DSRC; DSRC = 1; G.chainDepth = (G.chainDepth | 0) + 1;
    if (G.chainDepth < 4) areaDamage(e.x, e.y - 4, 20, G.chainDmg, 50, false);
    G.chainDepth--; DSRC = sv;
  }
}

/* ---------------- loot: grades, drops, pillars ---------------- */
const GRADES = [
  { n: '일반', css: '#d8cfe0', pc: C.L2, h: 0, c: 'w' },
  { n: '고급', css: '#6ff2b0', pc: C.G3, h: 12, c: 'g' },
  { n: '희귀', css: '#4aa8ff', pc: C.B3, h: 24, c: 'c' },
  { n: '영웅', css: '#a68cff', pc: C.V2, h: 40, c: 'p' },
  { n: '전설', css: '#ffd166', pc: C.YL, h: 70, c: 'y' },
  { n: '신화', css: '#ff6b6b', pc: C.R3, h: 400, c: 'r' },
];
const GRADE_P = [0.52, 0.27, 0.13, 0.055, 0.02, 0.005];
// R18 pacing: waves 1-4 up to 희귀, the rest of floor 1 up to 영웅, 전설 from floor 2, 신화 from floor 3
function gradeCap() { const d = G.depth || 1; return d >= 3 ? 5 : d === 2 ? 4 : waveNo() <= 4 ? 2 : 3; }
function rollGrade(floor) {
  floor = floor | 0;
  const up = G.riskT > 0 ? 1 : 0;
  let g = 0, x = Math.random();
  for (let i = 0; i < 6; i++) { x -= GRADE_P[i]; if (x < 0) { g = i; break; } }
  g = Math.min(5, Math.max(g + up, floor));
  // pity (kept across runs): hero+ after 40 misses, legend+ after 60
  MS.pityH = (MS.pityH | 0) + 1; MS.pityL = (MS.pityL | 0) + 1;
  if (MS.pityL >= 60 && g < 4) g = 4;
  if (MS.pityH >= 40 && g < 3) g = 3;
  g = Math.max(Math.min(g, gradeCap()), floor);   // R18 pacing: random rolls and pity are capped by depth; a guaranteed floor (boss, goblin, ambush) is earned and kept
  if (g >= 3) MS.pityH = 0;
  if (g >= 4) MS.pityL = 0;
  return g;
}
// kind: 'loot' (graded spoils), 'chest' (opens into graded spoils), 'treasure' (coin pair)
function dropLoot(x, y, floor, kind) {
  const g = rollGrade(floor);
  const o = orb(kind === 'chest' ? 7 : 6, x, y, g, 0);
  if (kind === 'chest' && G.state === ST_RUN) gearDrop('chest', x, y);   // R27
  if (g >= 1 && G.state === ST_RUN) explain('loot');
  if (o) { o.life = 60; o.vz = rnd(60, 90); }
  // R10: the loot explanation card replaces the old 'loot' hint
  return o;
}
// what a graded spoil gives (applied on pickup)
// R8: every spoil has a name (what it is) and one line (what it did); shown on the floor and on pickup
const LOOT_N = ['영혼 조각', '영혼 결정', '릴 조각', '코어', '오라', '신화의 파편'];
const LOOT_ICO = ['icon_gem', 'icon_gem', 'icon_fate', 'gem_gamble', 'icon_star', 'gem_gamble'];
const CORE_FX = ['공격력 +8%', '최대 스핀 +1', '슬롯 효과 반복', '처치 시 체력 +2', '치명타 +10%', '회피 자리에 불길', '이동 속도 +15%', '금화가 점수로'];
const AURA_FX = ['주위를 도는 불꽃', '맞은 적 둔화', '적 3명 연쇄 번개', '적을 녹이는 독', '자동 사격 포탑', '적을 끌어당김'];
const LR = { n: '', e: '', ico: '' };
function lootReward(g) {
  const sm = soulMul(), so = function (n) { return '영혼 +' + Math.round(n * sm); };
  LR.ico = LOOT_ICO[g];
  if (g === 0) { addSouls(1 * sm); goldGain(5); LR.n = '영혼 조각'; LR.e = so(1) + ' · 금화 +5'; }
  else if (g === 1) { addSouls(3 * sm); goldGain(15); LR.n = '영혼 결정'; LR.e = so(3) + ' · 금화 +15'; }
  else if (g === 2) { const s = pieceSym(), k = offerPiece(s, true); addSouls(5 * sm); LR.n = SYM_LBL[s] + ' 릴 조각'; LR.e = G.lastSymUp === s ? SYM_LBL[s] + ' 문양 ' + symLv(s) + '단계' : (k + 1) + '번 릴 · 트리플 ' + Math.round(runTripleChance() * 100) + '%'; LR.ico = SYM_SPR[s]; }
  else if (g === 3) { const c = randomCore(); if (c >= 0) { addCore(c); codexAdd('core_' + c, CORES[c].name); LR.n = CORES[c].name; LR.e = '코어 · ' + CORE_FX[c]; LR.ico = 'icon_' + CORES[c].id; } else { addSouls(15 * sm); LR.n = '영혼 보따리'; LR.e = so(25); } addSouls(10 * sm); }
  else if (g === 4) { const k = rndi(0, 5); addAura(k); addSouls(20 * sm); G.oreRun += 5; LR.n = AB[k].name; LR.e = '오라 · ' + AURA_FX[k]; }
  else { const k = rndi(0, 5); addAura(k); addAura(k); const c = randomCore(); if (c >= 0) addCore(c); addSouls(40 * sm); G.oreRun += 20; LR.n = '신화의 파편'; LR.e = AB[k].name + ' 2단계 · 코어'; }
  if (!META[LR.ico]) LR.ico = 'icon_gem';
  G.stats.loot[g]++;
  return LR.n;
}
// pickup card above the slot bar: 1.2 s, at most 2 side by side (a third pushes the oldest out)
// R28.1: from the third 일반~희귀 card inside 1 s, one toast '전리품 ×n' stands in for the cards (rewards are already paid)
const LOOTM = { ts: [], n: 0, last: -9 };
function lootCard(g, n, e, ico, chest) {
  if (g <= 2) {
    const now = G.time;
    LOOTM.ts = LOOTM.ts.filter(function (t) { return now - t < 1; });
    if (now - LOOTM.last >= 1) LOOTM.n = 0;
    LOOTM.ts.push(now);
    if (LOOTM.ts.length >= 3) { LOOTM.n++; LOOTM.last = now; toastNow('전리품 ×' + LOOTM.n, 'p', 'icon_gem', 1.2); G.stats.lootMerged = (G.stats.lootMerged | 0) + 1; return; }
  }
  if (G.cards.length >= 2) G.cards.shift();
  G.cardId = (G.cardId | 0) + 1;
  G.cards.push({ g: g, n: n, e: e, ico: ico, chest: !!chest, t: 0, id: G.cardId });
}
function lootGet(g, x, y, chest) {
  lootReward(g);   // the reward itself is applied now; R25: what you see and hear of it comes at its reveal
  const n = LR.n, e = LR.e, ico = LR.ico;
  // R10-3: a hero+ spoil is also a weapon or armour piece; when it is worn its big 전 → 후 card replaces the small loot card
  const gc = g >= 3 ? gearGet(g, x, y) : null;
  if (g >= 3) markBoom();
  revealFx(g, chest ? 'chest' : 'loot', { onReveal: function () {
    if (gc && gc.show) gc.show(); else lootCard(g, n, e, ico, chest);
    if (g >= 4) aiEmit('legendary', { grade: g });
    if (g >= 3) {
      if (g >= 4) shake(0.45);
      if (g >= 5) { G.slowT = Math.max(G.slowT, 0.5); ring(x, y, 6, 70, 0.6, C.R3, 0); }   // R21b: no full-screen flash
      ring(x, y, 4, 40, 0.5, GRADES[g].pc, 0);
    }
    if (g >= 1) burst(x, y - 4, 6 + g * 3, [GRADES[g].pc, C.CR], 50, 0.4);
  } });
}
// enemy drop table (sums to 1): gold 62 / none 30 / heal 2 / spoils 3 / fever 1.5 / stone 1 / chest 0.4 / relic 0.1
function rollDrop(e) {
  const d = e.def;
  const daily1 = G.daily && G.daily.id === 1;
  if (d.boss) { dropLoot(e.x - 8, e.y - 4, 1, 'chest'); dropLoot(e.x + 8, e.y - 4, 3, 'chest'); return; }
  if (d.elite) {
    if (Math.random() < 0.6) dropLoot(e.x, e.y - 4, 0, 'loot');
    if (Math.random() < 0.25) dropLoot(e.x + 6, e.y - 4, 1, 'chest');
    if (Math.random() < 0.08) dropLoot(e.x - 6, e.y - 4, 2, 'loot');
    return;
  }
  const r = Math.random() / (daily1 ? 1.6 : 1);
  if (r < 0.62) { const g = d.gold * (e.vr === 1 ? 2 : 1) * mythicGoldMul() * (daily1 ? 3 : 1); orb(0, e.x, e.y - 2, g, 0); }
  else if (r < 0.90) { /* nothing */ }
  else if (r < 0.92) { /* nothing */ }
  else if (r < 0.94) orb(1, e.x, e.y - 2, Math.round(H.mhp * 0.04), 0);
  else if (r < 0.97) dropLoot(e.x, e.y - 2, 0, 'loot');
  else if (r < 0.985) orb(5, e.x, e.y - 2, 0, 0);
  else if (r < 0.995) dropLoot(e.x, e.y - 2, 0, 'loot');
  else if (r < 0.999) dropLoot(e.x, e.y - 2, 1, 'chest');
  else dropLoot(e.x, e.y - 2, 2, 'loot');
}
function magnetR() { return 90 / Math.max(1, BVIEW.s); }   // 90 css px

/* ---------------- events ---------------- */
// in combat: golden goblin (waves 2 and 8) and elite raid (waves 5 and 11), mid-wave
function spawnGoblin() {
  const q = TMPQ; edgePoint(q);
  G.gobSpawn = true; const e = spawnEnemy(0, q.x, q.y, 1); G.gobSpawn = false;
  if (!e) return;
  e.gob = true; e.gobT = 10; e.hp = e.mhp = Math.round(unitU() * 8); e.spd = 46; e.dmg = 0;
  if (!explain('goblin')) banner('황금 고블린 난입!', 'y', '화살표를 따라가 10초 안에 잡으세요', 'w', 1.8, 'icon_gold', 3);
  sfx('variant'); flash(C.YL, 0.25);
  markBoom(); G.stats.events++;
  lifeSay('gob', null, 'wow', 2);   // R22
}
function raidWarn() { G.raidT = 3; G.raidWarn = 3; banner('정예 습격', 'r', '3초 뒤 정예 둘', 'w', 1.5, 'icon_kills', 3); sfx('boss'); markBoom(); G.stats.events++; sayKey('raid', { s: Math.ceil(G.raidT) }, 'worry'); }
function raidSpawn() {
  for (let i = 0; i < 2; i++) { const q = TMPQ; edgePoint(q); spawnEnemy(i ? T_ELITE_B : T_ELITE_A, q.x, q.y, 0); }
  shake(0.5);
}
// stop events after waves 3/6/9: rotation without repeats
// R10: the chest roulette is gone (it only made the player wait for a random result)
const EVENTS = [
  { id: 'fork', n: '갈림길', d: '어느 길로 가겠습니까?' },
  { id: 'altar', n: '저주 제단', d: '피와 금으로 운명을 산다' },
];
function shuffleEvents() { return Math.random() < 0.5 ? [0, 1] : [1, 0]; }
function openEvent() {
  const id = EVENTS[G.evOrder[G.evIdx % EVENTS.length]].id; G.evIdx++;
  G.ev = { id: id, t: 0, idle: 0, touched: false, done: false, res: null, spins: 0, roul: -1, rt: 0 };
  G.state = ST_EVENT; G.stats.events++; G.stats.prompts++;
  sfx('card');
}
const ROUL = [0, 1, 0, 2, 1, 2, 0, 3];     // 8 cells: grade floors shown on the wheel
function eventAuto() {
  const E = G.ev; if (!E) return;
  if (E.id === 'fork') eventChoose(H.hp < H.mhp * 0.5 ? 1 : 0, true);
  else if (E.id === 'altar') eventChoose(2, true);
  else if (E.spins === 0) eventChoose(0, true);
  else eventChoose(9, true);
}
function eventChoose(i, auto) {
  const E = G.ev; if (!E || G.state !== ST_EVENT) return false;
  if (!auto) { E.touched = true; E.idle = 0; }
  if (E.done) { closeEvent(); return true; }
  if (E.id === 'fork') {
    if (i === 0) { G.riskT = 3; G.riskW = G.wave; dropLoot(H.x, H.y - 6, 1, 'chest'); LIFE.riskQ = true; E.res = '위험한 길 · 3웨이브 동안 적 체력 +30% · 전리품 등급 +1'; }
    else { healHero(H.mhp * 0.3, true); E.res = '안전한 길 · 체력 30% 회복'; }
    countChoice(); E.done = true; E.closeT = auto ? 0.9 : 1.2;
  } else if (E.id === 'altar') {
    if (i === 0) { H.hp = Math.max(1, H.hp - H.mhp * 0.3); G.altarT = 3 * WAVE_T; E.res = '피를 바쳤다 · 3웨이브 동안 슬롯 피해 2배'; shake(0.4); sfx('hurt'); }
    else if (i === 1) { const bet = G.gold; if (Math.random() < 0.5) { G.gold += bet; E.res = '도박 성공 · 금화 ' + bet + ' → ' + (bet * 2); sfx('jackpot'); } else { G.gold = 0; E.res = '도박 실패 · 금화를 모두 잃었다'; sfx('miss'); } }
    else E.res = '제단을 지나쳤다';
    countChoice(); E.done = true; E.closeT = auto ? 0.9 : 1.4;
  } else {
    if (i === 9) { E.done = true; E.closeT = 0.3; return true; }
    if (E.rt > 0) return false;
    if (E.spins >= 1) { if (G.gold < 30) { toast('금화 30 필요', 'r', undefined, 4); return false; } G.gold -= 30; }
    E.spins++;
    E.roul = rndi(0, 7); E.rt = 99;   // R25: the wheel turns until its reveal (revealFx): long only for a good chest
    const g = Math.max(ROUL[E.roul], rollGrade(0)), id = E.id;
    E.rt0 = performance.now(); E.rtd = revT(g).total / 1000;
    revealFx(g, 'event', { onReveal: function () {
      if (G.ev !== E || E.id !== id) return;
      E.rt = 0;
      dropLoot(H.x + rnd(-10, 10), H.y - 6, g, 'chest');
      E.res = GRADES[g].n + ' 상자 획득!';
      if (E.spins >= 2 || G.gold < 30) { E.done = true; E.closeT = 1.2; }
    } });
    countChoice();
  }
  return true;
}
function closeEvent() {
  G.ev = null; G.state = ST_RUN; G.stats.evClosed++;
  if (G.wave === WAVE_COUNT) { healHero(H.mhp * BOSS_REST_HEAL, true); toast('폭군 앞 숨 고르기 · 체력 회복', 'g', 'icon_heart'); }
}
function updateEvent(dt) {
  const E = G.ev; if (!E) { G.state = ST_RUN; return; }
  E.t += dt; E.idle += dt;
  if (E.rt > 0) return;   // R25: the wheel's reveal (revealFx 'event') ends the turn
  if (E.done) { E.closeT -= dt; if (E.closeT <= 0) closeEvent(); return; }
  // 5 s auto bar; a touch pauses it, 10 s of no input resumes the auto choice; 15 s hard cap
  if ((!E.touched && E.idle >= 5) || (E.touched && E.idle >= 10) || E.t >= 15) eventAuto();
}

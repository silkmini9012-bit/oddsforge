/* ================================================================
   Main: input wiring (registered once), fixed-timestep loop, boot
   ================================================================ */
// canvas input = the movement stick only (anywhere on the battlefield); every button is a DOM element (05b_ui.js)
function onDown(e) {
  sndInit();
  if (e.target !== canvas) return;
  if (e.cancelable) e.preventDefault();
  if (!spritesReady) return;
  if (G.state !== ST_RUN) return;
  const p = toView(e), x = p[0], y = p[1];
  if (input.stickId < 0) {
    input.stickId = e.pointerId; input.sx = x; input.sy = y; input.kx = 0; input.ky = 0;
    swipeStart(x, y, e.clientX, e.clientY, evT(e));
    try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
}
function onMove(e) {
  if (e.pointerId !== input.stickId) return;
  if (e.cancelable) e.preventDefault();
  // every coalesced sample counts (a fast flick can pack several finger positions into one event)
  const L = e.getCoalescedEvents ? e.getCoalescedEvents() : null, list = L && L.length ? L : [e];
  for (let i = 0; i < list.length; i++) {
    const q = list[i], p = toView(q);
    let dx = p[0] - input.sx, dy = p[1] - input.sy;
    const l = Math.sqrt(dx * dx + dy * dy), R = stickR();
    if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    input.kx = dx; input.ky = dy;
    swipeCheck(p[0], p[1], q.clientX, q.clientY, evT(q));
  }
}
function evT(e) { const t = e && e.timeStamp; return t > 0 && t < 1e12 ? t : performance.now(); }
/* R12 joystick dash = release flick (the 푸니콘 rule: swipe = move, flick + lift = dodge).
   ONE radius (stickR, view px) is both the judge and the ring drawStick draws; toView() already folds in the
   viewport scale and devicePixelRatio, so what the finger crosses is exactly what the eye sees.
   - while the finger is on the screen it only steers: inside or outside the ring, slow or fast, turning or not,
     NOTHING dashes. Speed alone never fires a dash.
   - the dash is judged once, at pointerup, from the last motion before the lift:
       the finger lifts outside the ring (distance from the touch origin > stickR)
       AND the finger was still moving when it lifted (last sample <= REST ms before the lift)
       AND the flick moved >= D css px, measured over the whole fast burst (the sample before it turned fast →
           the last sample; never one sample pair, which is only 8 ms of travel on a 120 Hz screen)
       AND it reached >= V css px/s (the fastest pair in the last WIN ms, or the burst average bd / burst time: on a
           120 Hz screen samples can land unevenly, so the average over the burst is what a flick reliably shows)
       AND that fast burst is short (<= BURST ms), or it started inside the ring (a flick from the centre out) and
           spent <= OUT ms outside the ring before the lift (a slow 560 px/s slide out of the ring keeps going: not a flick):
           a long fast drag around the screen that happens to end in a lift is steering, not a flick.
   - one touch (pointerdown..pointerup) = at most one dash. No cooldown: the next touch can flick at once. */
const STICK_R = 16;
function stickR() { return STICK_R; }
const SW = { pts: [], WIN: 80, V: 440, D: 16, VF: 40, BURST: 260, OUT: 180, REST: 90, fastT0: -1, outT0: -1, fastIn: false, lastIn: true, n: 0, fx: 0, gest: 0, gDash: 0, ups: 0, log: [], last: null };
function swipeStart(vx, vy, x, y, t) {
  SW.pts.length = 0; SW.pts.push([t, x, y, 1]); SW.fastT0 = -1; SW.outT0 = -1; SW.fastIn = false; SW.lastIn = true; SW.gest++; SW.gDash = 0;
}
// the speed of the recent motion: the fastest straight line from a sample inside the last w ms (or the first one
// just past it) to the newest sample. Works for dense real touch (8-16 ms) and sparse synthetic input alike.
const _rs = { v: 0, dx: 0, dy: 0, d: 0 };
function recentSpeed(P, w) {
  const e = P[P.length - 1]; _rs.v = 0; _rs.dx = 0; _rs.dy = 0; _rs.d = 0;
  for (let i = P.length - 2; i >= 0; i--) {
    const q = P[i], dt = e[0] - q[0];
    if (dt >= 8) { const dx = e[1] - q[1], dy = e[2] - q[2], d = Math.hypot(dx, dy), v = d / (dt / 1000); if (v > _rs.v) { _rs.v = v; _rs.dx = dx; _rs.dy = dy; _rs.d = d; } }
    if (dt >= w) break;
  }
  return _rs;
}
// a finger sample while the touch is held: track the motion only (no dash here, ever)
function swipeCheck(vx, vy, x, y, t) {
  const P = SW.pts;
  const ox = vx - input.sx, oy = vy - input.sy, R = stickR(), inside = ox * ox + oy * oy <= R * R;
  P.push([t, x, y, inside ? 1 : 0]);
  while (P.length > 2 && t - P[0][0] > 400) P.shift();
  // speed over the last VF ms (or since the oldest kept sample)
  const v = recentSpeed(P, SW.VF).v;
  if (v >= SW.V) { if (SW.fastT0 < 0) { SW.fastT0 = t; SW.fastIn = SW.lastIn || inside; } else if (inside) SW.fastIn = true; }
  else if (v < SW.V * 0.5) { SW.fastT0 = -1; SW.fastIn = false; }   // hysteresis: a turn inside a fast drag does not start a new burst
  // when the fast burst left the ring (the last inside → outside crossing inside this burst)
  if (SW.fastT0 < 0 || inside) SW.outT0 = -1; else if (SW.outT0 < 0) SW.outT0 = t;
  SW.lastIn = inside;
}
// the lift: the one place a dash can fire
function swipeRelease(vx, vy, x, y, t) {
  SW.ups++;
  if (SW.gDash) return false;
  const P = SW.pts;
  if (!P.length) return false;
  let lp = P[P.length - 1];
  if (Math.abs(lp[1] - x) > 0.5 || Math.abs(lp[2] - y) > 0.5) { swipeCheck(vx, vy, x, y, t); lp = P[P.length - 1]; }   // the lift moved: one more sample
  // the motion is measured up to the last finger sample; the lift must follow it closely (a rest, then a lift = no flick)
  const te = lp[0], rest = t - te;
  const ox = vx - input.sx, oy = vy - input.sy, R = stickR(), outside = ox * ox + oy * oy > R * R;
  const rs = recentSpeed(P, SW.WIN);
  const burst = SW.fastT0 >= 0 ? te - SW.fastT0 : -1;
  // the flick's length is the whole burst (the last sample before it turned fast → the last sample), not the
  // fastest pair: at 120 Hz one pair is only 8 ms of finger travel (a sure 1750 px/s flick = 14 px a pair)
  let bd = 0, bv = 0, bdx = 0, bdy = 0;
  if (burst >= 0) {
    let b = P[0];
    for (let i = P.length - 1; i >= 0; i--) if (P[i][0] < SW.fastT0) { b = P[i]; break; }
    bdx = lp[1] - b[1]; bdy = lp[2] - b[2]; bd = Math.hypot(bdx, bdy); bv = te > b[0] ? bd / ((te - b[0]) / 1000) : 0;
  }
  const d = Math.max(rs.d, bd), vel = Math.max(rs.v, bv);
  const dx = rs.d > 0 ? rs.dx : bdx, dy = rs.d > 0 ? rs.dy : bdy, dl = Math.hypot(dx, dy) || 1;
  const outT = SW.outT0 >= 0 ? te - SW.outT0 : 0;
  const pass = outside && rest <= SW.REST && d >= SW.D && vel >= SW.V && burst >= 0 && (burst <= SW.BURST || (SW.fastIn && outT <= SW.OUT));
  SW.last = { t: Math.round(t), rest: Math.round(rest), out: outside, d: Math.round(d), pd: Math.round(rs.d), bd: Math.round(bd), v: Math.round(vel), burst: Math.round(burst), outT: Math.round(outT), fromIn: SW.fastIn, pass: pass };
  if (pass && tryDash(dx, dy)) {
    SW.n++; SW.gDash++; G.swipeDash = (G.swipeDash | 0) + 1;
    SW.log.push({ t: Math.round(t), g: SW.gest, v: Math.round(vel), b: Math.round(burst) }); if (SW.log.length > 60) SW.log.shift();
    swipeFx(x, y, dx / dl, dy / dl);
    return true;
  }
  return false;
}
function swipeFx(x, y, ux, uy) {
  const box = document.getElementById('jfx'); if (!box) return;
  const ang = Math.atan2(uy, ux) * 180 / Math.PI;
  const r = document.createElement('div'); r.className = 'jring'; r.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  let ar = '<div class="ar" style="transform:rotate(' + ang.toFixed(1) + 'deg)">';
  ar += '<b style="left:22px"></b><i style="left:14px;width:14px;transform:translateY(-7px)"></i><i class="c" style="left:10px;width:18px"></i><i style="left:14px;width:14px;transform:translateY(7px)"></i>';
  r.innerHTML = '<div class="r1"></div><div class="r2"></div>' + ar + '</div>';
  // R20: no edge streak any more (a light at the screen edge in the dash direction read as something spawning there)
  box.appendChild(r); SW.fx++;
  setTimeout(function () { r.remove(); }, 400);
}
function onUp(e) {
  if (e.pointerId !== input.stickId) return;
  // a real lift judges the flick; a cancelled touch (system gesture, palm) never dashes
  if (e.type === 'pointerup' && G.state === ST_RUN) { const p = toView(e); swipeRelease(p[0], p[1], e.clientX, e.clientY, evT(e)); }
  input.stickId = -1; input.kx = 0; input.ky = 0;
}
function stickVector() {
  let mx = 0, my = 0;
  if (input.stickId >= 0) {
    const l = Math.sqrt(input.kx * input.kx + input.ky * input.ky);
    if (l > 3) { mx = input.kx / l; my = input.ky / l; }
  }
  const k = input.keys;
  if (k.ArrowLeft || k.KeyA) mx -= 1;
  if (k.ArrowRight || k.KeyD) mx += 1;
  if (k.ArrowUp || k.KeyW) my -= 1;
  if (k.ArrowDown || k.KeyS) my += 1;
  const l = Math.sqrt(mx * mx + my * my);
  input.mx = l > 0 ? mx / l : 0; input.my = l > 0 ? my / l : 0;
  if (input.bot) { input.mx = input.bx; input.my = input.by; }
}
function onKey(e) {
  const down = e.type === 'keydown';
  input.keys[e.code] = down;
  if (!down) return;
  if (e.code === 'F3' || e.code === 'Backquote') { G.debug = !G.debug; e.preventDefault(); return; }
  sndInit();
  if (e.code === 'KeyM') { setMute(!Snd.muted); return; }
  if (!spritesReady) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.paused) pauseClose(); else pauseOpen(); return; }
  if (G.paused) return;
  if (G.state === ST_TITLE && (e.code === 'Enter' || e.code === 'Space')) { titleTap(); return; }
  if (G.state === ST_FORGE && (e.code === 'Enter' || e.code === 'Space')) { startRunFromForge(); return; }
  if (G.state === ST_GAMEOVER && G.goT >= 0.25 && (e.code === 'Enter' || e.code === 'Space')) { enterForge(); return; }
  if (G.state === ST_DECIDE && e.code === 'Digit1') { doExtract(); return; }
  if (G.state === ST_DECIDE && e.code === 'Digit2') { doDescend(); return; }
  if (G.state === ST_EVENT && /^Digit[1-3]$/.test(e.code)) { eventChoose(+e.code.slice(5) - 1, false); return; }
  if (e.code === 'KeyA' && G.state === ST_RUN) { setAutoSpin(!autoSpinOn()); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!autoSpinOn()) { input.spinPressed = 0.12; trySpin(); } }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ') { input.dashPressed = 0.12; if (tryDash()) G.swipeDash = (G.swipeDash | 0) + 1; }
}

// listeners are registered exactly once for the lifetime of the page (restart never re-adds)
window.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
window.addEventListener('keydown', onKey);
window.addEventListener('keyup', onKey);
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
// R27: every scrollable list may scroll (the 강화 tab, the codex, quests, gear, skills, pause lists); the battlefield never pans
const SCROLL_SEL = '.cxGrid,.tp.scr,.loList,.bfl,.guide,.gsl,.scrl';
document.addEventListener('touchmove', function (e) { if (e.cancelable && !(e.target.closest && e.target.closest(SCROLL_SEL))) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) sndResume(); else revFlush(); });   // R25: a hidden tab never keeps the BGM ducked
window.addEventListener('blur', function () { input.keys = Object.create(null); input.stickId = -1; input.kx = input.ky = 0; SW.pts.length = 0; });

let acc = 0, lastTs = 0;
function frame(ts) {
  if (!lastTs) lastTs = ts;
  let d = ts - lastTs; lastTs = ts;
  if (d > 250) d = 250;
  if (d > 0) { lastFrameMs = d; fpsEMA += (1000 / d - fpsEMA) * 0.05; }
  const tb = G.turbo || 1;
  acc += d * tb;
  let steps = 0;
  while (acc >= STEP_MS && steps < 3 * tb) {
    stickVector();
    if (input.spinPressed > 0) input.spinPressed -= STEP_MS / 1000;
    if (input.dashPressed > 0) input.dashPressed -= STEP_MS / 1000;
    if (spritesReady && !G.paused && !EXPL.cur) update(STEP_MS / 1000);
    acc -= STEP_MS; steps++;
  }
  if (steps >= 3 * tb && acc > STEP_MS) acc = STEP_MS; // drop backlog (max 3 catch-up steps)
  if (spritesReady) explFrame(d);
  musicTick();
  render();
  requestAnimationFrame(frame);
}

sheet.onload = function () {
  prepareSheet();
  resolveMetas();
  buildStatic();
  G.state = ST_TITLE;
  musicSet(true, false);
};
sheet.src = SHEET_SRC;
if (/[?&]debug/.test(location.search)) G.debug = true;
resize();
requestAnimationFrame(frame);

// test / debug hook
window.__ff = {
  G: G, H: H, SLOT: SLOT, ENEMIES: ENEMIES, PARTS: PARTS, ORBS: ORBS, input: input, META: META,
  trySpin: trySpin, tryDash: tryDash, startWave: startWave, heroMeta: function () { const m = heroMeta(); return { name: Object.keys(META).find(function (k) { return META[k] === m; }), frame: animFrame(m, H.at) }; },
  start: function (tut) { KEEP.testJoin = !KEEP.testOff; CLS.testAuto = CLS.testAuto !== false; if (!tut) MS.tutDone = true; if (MS.explOff === undefined) MS.explOff = true; resetRun(); },   // tests skip the first-run tutorial unless asked, and the first-time cards unless explOff is set false
  MSG: MSG, EXPL: EXPL, EXPLS: EXPLS, explain: explain, explClose: explClose, msgPush: msgPush, OBJ: OBJ, WD: WD, CAM: CAM, VIS: VIS, WORLD: WORLD, objAct: objAct, RT: RT, ZONES: ZONES, routeGoal: routeGoal, forkPick: forkPick, enterRoom: enterRoom, roomAt: roomAt, walkIn: walkIn, AR: AR, cursed: cursed, rrTaken: rrTaken, smithBuy: smithBuy, bonusEnter: bonusEnter, camSnap: camSnap, TUT: TUT, HINT: HINT, SW: SW, TF: TF, COMP: COMP, AI: AI, BRAIN: BRAIN, tfStart: tfStart, tfBlade: tfBlade, tfEvolve: tfEvolve, tfMythic: tfMythic, tfWake: tfWake, tfSkip: tfSkip, startEvolve: startEvolve, compJoint: compJoint, pauseOpen: pauseOpen, tutEnd: tutEnd, hint: hint,
  spawnMany: function (n) {
    let c = 0;
    for (let i = 0; i < n; i++) { const e = spawnEnemy(i % 5, rnd(VIS.x0, VIS.x1), rnd(VIS.y0, Math.max(VIS.y0 + 20, VIS.y1 - 140)), 0); if (e) { e.st = E_MOVE; c++; } }
    return c;
  },
  fps: function () { return fpsEMA; },
  meta: function () { return MS; }, setMeta: function (m) { MS = migrateMeta(m); loreMeta(); saveMeta(); }, reloadMeta: function () { MS = loadMeta(); loreMeta(); },
  update: function (dt) { if (G.state === ST_CLASS && CLS.testAuto) clsPick(CLS.rec, true); update(dt); }, STEP: STEP_MS / 1000, enterForge: enterForge, doExtract: doExtract, doDescend: doDescend, openDecide: openDecide, nextFloor: nextFloor, waveNo: waveNo, NM: NM, NEM: NEM, NEM_TR: NEM_TR, TROPHY: TROPHY, nemOnDeath: nemOnDeath, nemPlace: nemPlace, nemEnter: nemEnter, nemById: nemById, COMBOS: COMBOS, MIND: MIND, SEC: SEC, SECRETS: SECRETS, mindRead: mindRead, secretsFound: secretsFound, comboOf: comboOf, comboSpin: comboSpin, perfCheck: perfCheck, skillRecord: skillRecord, combosFound: combosFound, trophyClaim: trophyClaim, trophyToggle: trophyToggle, tro: tro, nemSlots: nemSlots, depthHp: depthHp, depthDmg: depthDmg, codexPct: codexPct, oddsTable: oddsTable, claimOffline: claimOffline,
  fuse: fuse, power: powerValue, metaPower: metaPower, tripleChance: tripleChance,
  forge: { buy: buyUpgrade, best: buyBest, all: buyAll, options: function () { return upOptions().map(function (o) { return { id: o.id, lv: o.lv, max: o.max, cost: o.cost, cur: o.cur }; }); }, reelSwap: reelSwap, reelUp: reelUp },
  ui: UI, tab: function (i) { UI.tab = i; UI.sheet = -1; UI.cx = -1; uiDirty(); }, sheet: function (k) { UI.sheet = k; uiDirty(); },
  gfx: { view: view, render: render, scale: function () { return SCALE; }, viewport: VIEWP, VW: VW, VH: VH, ARENA_TOP: ARENA_TOP, ARENA_BOT: ARENA_BOT },
  sound: function () { return { started: Snd.started, state: Snd.ctx ? Snd.ctx.state : 'none', muted: Snd.muted }; },
  AR: AR, BVIEW: BVIEW, RUNP: RUNP, fatePick: fatePick, placePiece: placePiece, setAutoSpin: setAutoSpin, autoSpin: autoSpinOn, panelPx: panelPx, checkBank: checkBank, offerPiece: offerPiece, eventChoose: eventChoose, openEvent: openEvent, chestPull: chestPull, startDaily: startDaily,
  dropLoot: dropLoot, spawnGoblin: spawnGoblin, raidWarn: raidWarn, unlocks: function () { return UNLOCKS.map(function (u) { return { id: u.id, cur: u.cur(), need: u.need, ready: !!u.ready, unl: MS.unl[u.id] | 0 }; }); },
  stats: function () { return G.stats; }, dmg: function () { return G.dmg; }, tripleP: runTripleChance, worldToScreen: function (x, y) { return worldToScreen(x, y, [0, 0]); },
  KEEP: KEEP, FT: FT, SAY: SAY, keeperJoin: keeperJoin, keeperFree: keeperFree, oreHave: oreHave, compSay: compSay, keeperBind: keeperBind, torchLight: torchLight, inLight: inLight,
  BF: BF, BUFF_DEFS: BUFF_DEFS, BUFF_BY: BUFF_BY, buffList: buffList, buffChips: buffChips, bodyOn: bodyOn, buffNumTint: buffNumTint, fountainUse: fountainUse,
  ASK: ASK, askOpen: askOpen, askAnswer: askAnswer, askHold: askHold, askHealSave: askHealSave, PARTY: PARTY, compTaunt: compTaunt, partyScout: partyScout, gearGet: gearGet, gearEquip: gearEquip, lootGet: lootGet, CLS: CLS, clsOpen: clsOpen, clsPick: clsPick, evolveTo: evolveTo, heroDmgMult: heroDmgMult, spawnEnemy: spawnEnemy, hurtHero: hurtHero, ST_CLASS: ST_CLASS,
  revealFx: revealFx, revFlush: revFlush, REVEAL_T: REVEAL_T, REV: REV, DUCK: DUCK, duckStart: duckStart, duckRelease: duckRelease, duckReset: duckReset, duckLevel: duckLevel, setMute: setMute, Snd: Snd, sndInit: sndInit, exitTitle: exitTitle, todayRec: todayRec,   // R25
  curseForce: function (id) { CURSE_FORCE = id || null; if (G.state === ST_RUN) { if (id === 'none') G.curse = null; else if (CURSE_DEF[id]) { G.curse = null; const f = CURSE_FORCE; TUT.on = false; curseStart(); CURSE_FORCE = f; } } return G.curse; },   // R26
  curse: function () { return G.curse; }, CURSE_DEF: CURSE_DEF, SCR: SCR,
  scr: { on: function (x) { return scrDown(x || 100); }, drag: function (px) { return scrMove((SCR.downX || 0) + px); }, release: function () { return scrUp(); }, state: scrState },
  // R27: gear / skills / the 2nd class / the balance switch (legacy(true) = R26 numbers, no gear, no skills: older tests)
  R27: R27, legacy: function (on) { R27.legacy = on !== false; gearCalc(); if (G.state === ST_RUN || G.state === ST_CLASS) { const r = H.hp / H.mhp; H.mhp = heroMaxHpBase(H.cls); H.hp = Math.max(1, Math.round(H.mhp * r)); } return R27.legacy; },
  GEAR_CAT: GEAR_CAT, GSLOTS: GSLOTS, GSETS: GSETS, SKILLS: SKILLS, SK_IDS: SK_IDS, CLS2: CLS2, CLS2_BY: CLS2_BY, ENH_P: ENH_P, BAL27: BAL27,
  gearMake: gearMake, invAdd: invAdd, invGet: invGet, gearWear: gearWear, gearTakeOff: gearTakeOff, gearEnhance: gearEnhance, gearDismantle: gearDismantle, gearDismantleLow: gearDismantleLow, gearLock: gearLock,
  gearCalc: gearCalc, gearDrop: gearDrop, gearRunEnd: gearRunEnd, gearMain: gearMain, gearName: gearName, gearScore: gearScore, enhCost: enhCost, rollGearGrade: rollGearGrade, gearPower: gearPower,
  GS: function () { return GS; }, GSK: function () { return GSK; }, SKR: SKR, skBook: skBook, skEquip: skEquip, skUnequip: skUnequip, skLevelUp: skLevelUp, skSlotOpen: skSlotOpen, skSources: skSources,
  cls2Open: cls2Open, cls2Pick: cls2Pick, master2Add: master2Add, heroMaxHpBase: heroMaxHpBase,
  tune: function (code) { return eval(code); },   // balance runs (tests/r10c_sim.js) adjust numbers in place
  god: function (on) { H.mhp = on ? 1e6 : H.def.hp; H.hp = H.mhp; },
};
Object.defineProperty(window.__ff, 'BUFFS', { get: buffList });   // R12: the effect table, read by automatic QA


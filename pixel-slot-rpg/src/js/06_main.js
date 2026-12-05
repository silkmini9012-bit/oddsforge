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
/* R11 joystick dash. ONE radius (stickR, view px) is both the judge and the ring drawStick draws; toView() already
   folds in the viewport scale and devicePixelRatio, so what the finger crosses is exactly what the eye sees.
   - finger inside the ring: steering only. No speed, turn or spin there ever dashes (the first steps after the
     touch included).
   - a fast flick that ends outside the ring fires exactly one dash: from inside across the rim, or while already out.
     "Fast" = >= 360 css px/s over the last 70 ms with >= 14 css px of travel in that window (a sloppy real flick is
     1000+ px/s; slow steering outside the ring is under 300).
   - one flick = one dash: after a dash the gesture is spent until the finger lifts, comes back inside the ring, or
     slows below 200 px/s for 60 ms outside it. No cooldown: lift and flick again and it dashes again at once. */
const STICK_R = 16;
function stickR() { return STICK_R; }
const SW = { pts: [], WIN: 70, V: 360, D: 14, RE: 200, REt: 60, armed: true, out: false, slowT: 0, n: 0, fx: 0, lastT: 0, gest: 0, gDash: 0, log: [] };
function swipeStart(vx, vy, x, y, t) {
  SW.armed = true; SW.out = false; SW.slowT = 0; SW.pts.length = 0; SW.pts.push([t, x, y]); SW.lastT = t; SW.gest++; SW.gDash = 0;
}
function swipeCheck(vx, vy, x, y, t) {
  const P = SW.pts;
  if (P.length && t - P[P.length - 1][0] > SW.WIN) { const q = P[P.length - 1]; P.length = 0; P.push([t - 16, q[1], q[2]]); }   // the finger rested: start the window fresh
  P.push([t, x, y]);
  while (P.length > 2 && t - P[1][0] >= SW.WIN) P.shift();
  const ox = vx - input.sx, oy = vy - input.sy, R = stickR(), inside = ox * ox + oy * oy <= R * R;
  const prevT = SW.lastT; SW.lastT = t;
  if (inside) { SW.out = false; SW.armed = true; SW.slowT = 0; return; }       // inside the ring: pure steering, re-armed
  SW.out = true;
  if (P.length < 2) return;
  const a = P[0], dx = x - a[1], dy = y - a[2], dt = (t - a[0]) / 1000, d = Math.sqrt(dx * dx + dy * dy), vel = dt > 0 ? d / dt : 0;
  if (!SW.armed) {                                                            // spent: wait for a real pause outside
    if (vel < SW.RE) { SW.slowT += Math.max(0, t - prevT); if (SW.slowT >= SW.REt) SW.armed = true; } else SW.slowT = 0;
    return;
  }
  if (d >= SW.D && vel >= SW.V && tryDash(dx, dy)) {
    SW.n++; SW.gDash++; SW.armed = false; SW.slowT = 0; G.swipeDash = (G.swipeDash | 0) + 1;
    SW.log.push({ t: Math.round(t), g: SW.gest, v: Math.round(vel) }); if (SW.log.length > 60) SW.log.shift();
    swipeFx(x, y, dx / d, dy / d);
  }
}
function swipeFx(x, y, ux, uy) {
  const box = document.getElementById('jfx'); if (!box) return;
  const ang = Math.atan2(uy, ux) * 180 / Math.PI;
  const r = document.createElement('div'); r.className = 'jring'; r.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  let ar = '<div class="ar" style="transform:rotate(' + ang.toFixed(1) + 'deg)">';
  ar += '<b style="left:22px"></b><i style="left:14px;width:14px;transform:translateY(-7px)"></i><i class="c" style="left:10px;width:18px"></i><i style="left:14px;width:14px;transform:translateY(7px)"></i>';
  r.innerHTML = '<div class="r1"></div><div class="r2"></div>' + ar + '</div>';
  // edge streak: where the ray from the touch point leaves the screen (inset 10 px)
  const W = window.innerWidth, Hh = window.innerHeight, tx = ux > 0 ? (W - 10 - x) / ux : ux < 0 ? (10 - x) / ux : 1e9, ty = uy > 0 ? (Hh - 10 - y) / uy : uy < 0 ? (10 - y) / uy : 1e9, k = Math.min(tx, ty);
  const e = document.createElement('div'); e.className = 'jedge';
  e.style.transform = 'translate(' + Math.round(x + ux * k - ux * 24) + 'px,' + Math.round(y + uy * k - uy * 24) + 'px) rotate(' + ang.toFixed(1) + 'deg)';
  box.appendChild(r); box.appendChild(e); SW.fx++;
  setTimeout(function () { r.remove(); e.remove(); }, 400);
}
function onUp(e) {
  if (e.pointerId === input.stickId) { input.stickId = -1; input.kx = 0; input.ky = 0; SW.armed = true; SW.out = false; }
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
  if (G.state === ST_GAMEOVER && G.goT > 1 && (e.code === 'Enter' || e.code === 'Space')) { enterForge(); return; }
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
document.addEventListener('touchmove', function (e) { if (e.cancelable && !(e.target.closest && e.target.closest('.cxGrid'))) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) sndResume(); });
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
  meta: function () { return MS; }, setMeta: function (m) { MS = migrateMeta(m); saveMeta(); }, reloadMeta: function () { MS = loadMeta(); },
  update: function (dt) { if (G.state === ST_CLASS && CLS.testAuto) clsPick(CLS.rec, true); update(dt); }, STEP: STEP_MS / 1000, enterForge: enterForge, doExtract: doExtract, doDescend: doDescend, openDecide: openDecide, codexPct: codexPct, oddsTable: oddsTable, claimOffline: claimOffline,
  fuse: fuse, power: powerValue, metaPower: metaPower, tripleChance: tripleChance,
  forge: { buy: buyUpgrade, best: buyBest, all: buyAll, options: function () { return upOptions().map(function (o) { return { id: o.id, lv: o.lv, max: o.max, cost: o.cost, cur: o.cur }; }); }, reelSwap: reelSwap, reelUp: reelUp },
  ui: UI, tab: function (i) { UI.tab = i; UI.sheet = -1; UI.cx = -1; uiDirty(); }, sheet: function (k) { UI.sheet = k; uiDirty(); },
  gfx: { view: view, render: render, scale: function () { return SCALE; }, viewport: VIEWP, VW: VW, VH: VH, ARENA_TOP: ARENA_TOP, ARENA_BOT: ARENA_BOT },
  sound: function () { return { started: Snd.started, state: Snd.ctx ? Snd.ctx.state : 'none', muted: Snd.muted }; },
  AR: AR, BVIEW: BVIEW, RUNP: RUNP, fatePick: fatePick, placePiece: placePiece, setAutoSpin: setAutoSpin, autoSpin: autoSpinOn, panelPx: panelPx, checkBank: checkBank, offerPiece: offerPiece, eventChoose: eventChoose, openEvent: openEvent, chestPull: chestPull, startDaily: startDaily,
  dropLoot: dropLoot, spawnGoblin: spawnGoblin, raidWarn: raidWarn, unlocks: function () { return UNLOCKS.map(function (u) { return { id: u.id, cur: u.cur(), need: u.need, ready: !!u.ready, unl: MS.unl[u.id] | 0 }; }); },
  stats: function () { return G.stats; }, dmg: function () { return G.dmg; }, tripleP: runTripleChance, worldToScreen: function (x, y) { return worldToScreen(x, y, [0, 0]); },
  KEEP: KEEP, FT: FT, SAY: SAY, keeperJoin: keeperJoin, keeperFree: keeperFree, oreHave: oreHave, compSay: compSay, keeperBind: keeperBind, torchLight: torchLight, inLight: inLight,
  ASK: ASK, askOpen: askOpen, askAnswer: askAnswer, askHold: askHold, askHealSave: askHealSave, PARTY: PARTY, compTaunt: compTaunt, partyScout: partyScout, gearGet: gearGet, gearEquip: gearEquip, lootGet: lootGet, CLS: CLS, clsOpen: clsOpen, clsPick: clsPick, evolveTo: evolveTo, heroDmgMult: heroDmgMult, spawnEnemy: spawnEnemy, hurtHero: hurtHero, ST_CLASS: ST_CLASS,
  tune: function (code) { return eval(code); },   // balance runs (tests/r10c_sim.js) adjust numbers in place
  god: function (on) { H.mhp = on ? 1e6 : H.def.hp; H.hp = H.mhp; },
};

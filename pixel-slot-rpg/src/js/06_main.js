/* ================================================================
   Main: input wiring (registered once), fixed-timestep loop, boot
   ================================================================ */
function hitBtn(b, x, y) { const dx = x - b.x, dy = y - b.y; return dx * dx + dy * dy <= b.r * b.r; }

function onDown(e) {
  if (e.cancelable) e.preventDefault();
  sndInit();
  const p = toView(e), x = p[0], y = p[1];
  if (hitBtn(BTN_MUTE, x, y)) { setMute(!Snd.muted); return; }
  if (!spritesReady) return;
  if (G.state === ST_TITLE) { if (G.offline) { claimOffline(); return; } if (MS.stats.runs > 0) enterForge(); else resetRun(); return; }
  if (G.state === ST_GAMEOVER) { if (G.goT > 1) enterForge(); return; }
  if (G.state === ST_FORGE) { forgeTap(x, y); return; }
  if (G.state === ST_CODEX) { codexTap(x, y); return; }
  if (G.state === ST_DECIDE) { decideTap(x, y); return; }
  if (G.state === ST_DUMMY) { dummyTap(x, y); return; }
  if (G.state === ST_WAVE_CLEAR && G.wc === 1) {
    if (shopTap(x, y)) return;
    for (let i = 0; i < 3; i++) { const cx = 6 + i * 62; if (x >= cx && x < cx + 58 && y >= 118 && y < 212) { pickCard(i); return; } }
    return;
  }
  if (G.state !== ST_RUN && G.state !== ST_WAVE_CLEAR) return;
  if (hitBtn(BTN_SPIN, x, y)) { input.spinPressed = 0.12; trySpin(); return; }
  if (hitBtn(BTN_DASH, x, y)) { input.dashPressed = 0.12; tryDash(); return; }
  if (x < VW * 0.7 && input.stickId < 0) {
    input.stickId = e.pointerId; input.sx = x; input.sy = y; input.kx = 0; input.ky = 0;
    try { canvas.setPointerCapture && e.target === canvas && canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
}
function onMove(e) {
  if (e.pointerId !== input.stickId) return;
  if (e.cancelable) e.preventDefault();
  const p = toView(e);
  let dx = p[0] - input.sx, dy = p[1] - input.sy;
  const l = Math.sqrt(dx * dx + dy * dy), R = 16;
  if (l > R) { dx = dx / l * R; dy = dy / l * R; }
  input.kx = dx; input.ky = dy;
}
function onUp(e) {
  if (e.pointerId === input.stickId) { input.stickId = -1; input.kx = 0; input.ky = 0; }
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
  if (G.state === ST_TITLE && (e.code === 'Enter' || e.code === 'Space')) { if (G.offline) claimOffline(); else if (MS.stats.runs > 0) enterForge(); else resetRun(); return; }
  if (G.state === ST_FORGE && (e.code === 'Enter' || e.code === 'Space')) { startRunFromForge(); return; }
  if (G.state === ST_GAMEOVER && G.goT > 1 && (e.code === 'Enter' || e.code === 'Space')) { enterForge(); return; }
  if (G.state === ST_WAVE_CLEAR && G.wc === 1 && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) { pickCard(+e.code.slice(5) - 1); return; }
  if (e.code === 'Space') { input.spinPressed = 0.12; trySpin(); e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ') { input.dashPressed = 0.12; tryDash(); }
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
document.addEventListener('touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) sndResume(); });
window.addEventListener('blur', function () { input.keys = Object.create(null); input.stickId = -1; input.kx = input.ky = 0; });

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
    if (spritesReady) update(STEP_MS / 1000);
    acc -= STEP_MS; steps++;
  }
  if (steps >= 3 * tb && acc > STEP_MS) acc = STEP_MS; // drop backlog (max 3 catch-up steps)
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
  trySpin: trySpin, tryDash: tryDash, pickCard: pickCard, startWave: startWave, heroMeta: function () { const m = heroMeta(); return { name: Object.keys(META).find(function (k) { return META[k] === m; }), frame: animFrame(m, H.at) }; },
  start: function () { resetRun(); },
  spawnMany: function (n) {
    let c = 0;
    for (let i = 0; i < n; i++) { const e = spawnEnemy(i % 5, rnd(AR.x0, AR.x1), rnd(AR.y0, AR.y1 - 140), 0); if (e) { e.st = E_MOVE; c++; } }
    return c;
  },
  fps: function () { return fpsEMA; },
  meta: function () { return MS; }, setMeta: function (m) { MS = migrateMeta(m); saveMeta(); }, reloadMeta: function () { MS = loadMeta(); },
  update: update, STEP: STEP_MS / 1000, enterForge: enterForge, enterDummy: enterDummy, doExtract: doExtract, doDescend: doDescend, openDecide: openDecide, codexPct: codexPct, oddsTable: oddsTable, claimOffline: claimOffline,
  shop: { buy: shopBuy, reroll: shopReroll, move: rackMove, sell: rackSell, sel: function (i) { SHOP.rsel = i; }, offers: function () { return SHOP.offers; } }, rackValue: function (r) { return rackValue(r); }, SIGILS: SIGILS, fuse: fuse, power: powerValue,
  forge: { blade: forgeBlade, up: forgeUpgradeCell, engrave: forgeEngrave, relic: forgeRelic, sel: function (k, i) { FG.sel = [k, i]; }, addCell: forgeAddCell },
  gfx: { view: view, render: render, scale: function () { return SCALE; }, VW: VW, VH: VH, ARENA_TOP: ARENA_TOP, ARENA_BOT: ARENA_BOT },
  sound: function () { return { started: Snd.started, state: Snd.ctx ? Snd.ctx.state : 'none', muted: Snd.muted }; },
  god: function (on) { H.mhp = on ? 1e6 : H.def.hp; H.hp = H.mhp; },
};

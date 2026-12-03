/* ODDSFORGE — boot, fixed-timestep loop, pointer input, glue between Sim / Render / UI / Meta. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D, R = OF.Render, UI = OF.UI;
  const qs = new URLSearchParams((G.location && G.location.search) || '');
  const DEBUG = qs.get('debug') === '1';
  const BOT = qs.get('bot') === '1';

  const S = { mode: 'boot', sim: null, meta: null, paused: false, speed: 1, lastPhase: null, stake: 1, bot: null, errors: 0, fps: 60,
    resultShown: false, endT: 0 };
  OF.state = S;

  /* ---------------- error counters (hidden unless ?debug=1) */
  G.addEventListener('error', () => { S.errors++; updDebug(); });
  G.addEventListener('unhandledrejection', () => { S.errors++; updDebug(); });
  function updDebug() { const el = DEBUG && document.getElementById('dbg'); if (el) el.textContent = 'err ' + S.errors + ' · fps ' + Math.round(S.fps) + (S.sim ? ' · nan ' + S.sim.run.nan : ''); }

  let storage = null;
  try { storage = G.localStorage; storage.getItem('oddsforge.probe'); } catch (e) { storage = null; }

  /* ---------------- layout: fixed 390x844 logical grid, contain-fit inside safe area */
  const app = document.getElementById('app');
  const stage = document.getElementById('stage');
  const cv = document.getElementById('cv');
  const ui = document.getElementById('ui');
  function layout() {
    const r = app.getBoundingClientRect();
    const s = Math.min(r.width / U.W, r.height / U.H);
    const w = Math.floor(U.W * s), h = Math.floor(U.H * s);
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    ui.style.transform = 'scale(' + s + ')';
    // bottom safe area (home indicator): the stage reaches the screen edge, so lift the bottom HUD by the inset
    const probe = document.getElementById('safeprobe');
    const inset = probe ? probe.getBoundingClientRect().height : 0;
    const below = Math.max(0, r.bottom - stage.getBoundingClientRect().bottom);
    R.safeB = U.clamp(U.fin((inset - below) / s, 0), 0, 60);
    ui.style.setProperty('--sb', R.safeB + 'px');
    R.resize(w, h);
    S.scale = s;
  }

  /* ---------------- game flow */
  function toTitle() {
    S.mode = 'title'; S.sim = null; S.paused = false;
    UI.setTop(false);
    UI.title(S.meta);
  }
  function startRun(daily) {
    // 오늘의 운명: today's local date seeds the run (contract card, relic order, mutation order)
    S.daily = daily ? OF.Meta.daily(OF.Meta.dailyKey()) : null;
    S.sim = new OF.Sim(S.daily ? { meta: S.meta, contract: true, daily: S.daily, seed: S.daily.seed } : { meta: S.meta, contract: true });
    S.sim.start();
    S.mode = 'game'; S.paused = false; S.lastPhase = null; S.resultShown = false; S.endT = 0;
    R.parts = []; R.texts = []; R.rings = []; R.lines = []; R.banners = []; R.cut = null; R.trail = [];
    R.decalG.clearRect(0, 0, U.W, U.H);
    R.bgTheme = 0; R.bgFrom = null; R.eliteSeen = {}; R.eliteBan = null; R.themeBan = null;
    R.hints = !(S.meta.runs >= 2); R.hintT = 0; R.hintA = R.hints ? 1 : 0; R.used = {};
    if (BOT) S.bot = new OF.Bot(S.sim, 99, 'random');
    UI.hide();
    UI.setTop(true);
    handleEvents();
  }
  function endRun() {
    const sim = S.sim;
    const res = OF.Meta.applyRun(S.meta, sim.result);
    S.lastRes = res;
    OF.Meta.save(S.meta, storage);
    UI.setTop(false);
    UI.results(sim, res, S.meta);
    S.resultShown = true;
  }

  function handleEvents() {
    const sim = S.sim;
    const evs = sim.drain();
    for (const e of evs) {
      R.onEvent(e, sim);
      if (e.type === 'slotPrompt') UI.slotPrompt(sim, e);
      if (e.type === 'hit' && e.kind !== 'dot' && e.kind !== 'burn') OF.Audio.play(e.crit ? 'crit' : 'hit', { combo: sim.combo });
      if (e.type === 'swing') OF.Audio.play('swing', { combo: sim.combo });
      if (e.type === 'kill' && !e.silent) OF.Audio.play('kill', { combo: sim.combo });
    }
  }

  function syncPhaseUI() {
    const sim = S.sim;
    if (!sim) return;
    const ph = sim.phase;
    if (ph === S.lastPhase) return;
    const prev = S.lastPhase;
    S.lastPhase = ph;
    if (prev === 'contract') OF.Meta.save(S.meta, storage); // contract rank persists as soon as it is chosen
    if (ph === 'battle' && (prev === 'contract' || prev === 'slotPrompt' || prev === 'path' || prev === 'relic' || prev === 'shop' || prev === 'gamble')) UI.hide();
    if (ph === 'contract') UI.contract(sim);
    else if (ph === 'path') UI.path(sim);
    else if (ph === 'relic') UI.relic(sim);
    else if (ph === 'gamble') { S.stake = 1; UI.gamble(sim, S.stake); }
    else if (ph === 'shop') UI.shop(sim);
    else if (ph === 'dead' || ph === 'victory') S.endT = ph === 'victory' ? 1.2 : 0.6;
    UI.setTop(ph === 'battle' || ph === 'slotPrompt');
  }

  /* ---------------- UI handlers */
  UI.on('start', (arg) => { OF.Audio.init(); startRun(arg === 'daily' || (arg === 'again' && !!S.daily)); });
  UI.on('daily', () => { OF.Audio.init(); startRun(true); });
  UI.on('meta', () => UI.meta(S.meta));
  UI.on('upgradeGo', (id) => { // one tap: buy the cheapest upgrade, save, start the next run
    const c = OF.Meta.cheapest(S.meta);
    if (!c || c.id !== id || !OF.Meta.buy(S.meta, id)) { UI.meta(S.meta); return; }
    OF.Meta.save(S.meta, storage); OF.Audio.init(); OF.Audio.play('coin');
    S.lastUpgrade = { id, lv: S.meta.upg[id] };
    startRun();
  });
  UI.on('codex', () => UI.codex(S.meta, 'foe'));
  UI.on('codexTab', (t) => UI.codex(S.meta, t));
  UI.on('ach', () => UI.ach(S.meta));
  UI.on('back', () => (S.mode === 'game' && S.sim && S.resultShown && S.lastRes ? UI.results(S.sim, S.lastRes, S.meta) : toTitle()));
  UI.on('toTitle', () => toTitle());
  UI.on('buy', (id) => { if (OF.Meta.buy(S.meta, id)) { OF.Meta.save(S.meta, storage); OF.Audio.play('coin'); } UI.meta(S.meta); });
  UI.on('mute', () => {
    S.meta.mute = !S.meta.mute; OF.Audio.setMute(S.meta.mute); OF.Meta.save(S.meta, storage);
    if (UI.cur === 'pause') UI.pause(S.meta); else if (UI.cur === 'title') UI.title(S.meta);
  });
  UI.on('motion', () => { R.reduced = !R.reduced; UI.pause(S.meta); });
  UI.on('vibe', () => { R.vibe = !R.vibe; S.meta.vibe = R.vibe; OF.Meta.save(S.meta, storage); if (R.vibe) R.vibeFn(30); UI.pause(S.meta); });
  UI.on('slot', (k) => { if (S.sim && S.sim.slotDecide(k)) UI.hide(); });
  UI.on('path', (i) => { if (S.sim) S.sim.choosePath(+i); });
  UI.on('relic', (i) => { if (S.sim) S.sim.pickRelic(+i); });
  UI.on('stake', (v) => { S.stake = +v; UI.gamble(S.sim, S.stake); });
  UI.on('bet', (m) => { if (S.sim && S.sim.gambleBet(S.stake, +m)) UI.gamble(S.sim, S.stake); });
  UI.on('gambleLeave', () => { if (S.sim) S.sim.gambleLeave(); });
  UI.on('shop', (i) => { if (S.sim && S.sim.shopBuy(+i)) UI.shop(S.sim); });
  UI.on('shopLeave', () => { if (S.sim) S.sim.shopLeave(); });
  UI.on('pause', () => { if (S.mode === 'game' && S.sim && (S.sim.phase === 'battle')) { S.paused = true; cancelPointers(); UI.pause(S.meta); } });
  UI.on('resume', () => { S.paused = false; UI.hide(); });
  UI.on('controls', () => UI.controls());
  UI.on('contract', (i) => { if (S.sim) S.sim.pickContract(+i); });
  UI.on('pauseBack', () => UI.pause(S.meta));
  UI.on('giveupAsk', () => UI.confirmGiveup());
  UI.on('giveup', () => { S.paused = false; UI.hide(); if (S.sim) { S.sim.run.deathBy = 'giveup'; S.sim.finish(false); } });

  /* ---------------- input: pointer events (touch & mouse identical) */
  const ptrs = new Map();
  const HOLD = 0.2, DRAG = 12, FLICK = 1100;
  function toLogical(ev) {
    const r = stage.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * U.W, y: ((ev.clientY - r.top) / r.height) * U.H };
  }
  function cancelPointers() {
    for (const p of ptrs.values()) if (p.mode === 'charge' && S.sim) S.sim.cmd('chargeCancel');
    ptrs.clear();
  }
  function battleReady() { return S.mode === 'game' && S.sim && S.sim.phase === 'battle' && !S.paused && !S.bot; }
  cv.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    OF.Audio.init();
    if (S.mode === 'game' && S.sim && S.sim.purify && !S.paused) { S.sim.cmd('skip'); return; } // purification: tap to skip (after 2s)
    if (!battleReady()) return;
    try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    const L = toLogical(ev);
    // ultimate button
    if (S.sim.slot.state === 'idle' && U.dist(L.x, L.y, U.W - 54, R.ultY()) < 40) { S.sim.cmd('ult'); return; }
    const now = performance.now() / 1000;
    // two-finger tap → ultimate
    for (const p of ptrs.values()) {
      if (p.mode === 'pending' && now - p.t0 < 0.3) { p.mode = 'used'; S.sim.cmd('ult'); ptrs.set(ev.pointerId, { mode: 'used', x: L.x, y: L.y, t0: now, hist: [] }); return; }
    }
    ptrs.set(ev.pointerId, { mode: 'pending', x0: L.x, y0: L.y, x: L.x, y: L.y, t0: now, hist: [{ x: L.x, y: L.y, t: now }] });
  }, { passive: false });
  cv.addEventListener('pointermove', (ev) => {
    const p = ptrs.get(ev.pointerId);
    if (!p || !S.sim) return;
    ev.preventDefault();
    const L = toLogical(ev);
    const now = performance.now() / 1000;
    const dx = L.x - p.x, dy = L.y - p.y;
    p.x = L.x; p.y = L.y;
    p.hist.push({ x: L.x, y: L.y, t: now });
    while (p.hist.length > 2 && now - p.hist[0].t > 0.1) p.hist.shift();
    if (p.mode === 'pending' && U.dist(L.x, L.y, p.x0, p.y0) > DRAG) p.mode = 'drag';
    if ((p.mode === 'drag' || p.mode === 'charge') && battleReady()) S.sim.cmd('move', { dx: dx * 1.15, dy: dy * 1.15 });
  }, { passive: false });
  function up(ev) {
    const p = ptrs.get(ev.pointerId);
    ptrs.delete(ev.pointerId);
    if (!p || !S.sim) return;
    if (!battleReady()) { if (p.mode === 'charge') S.sim.cmd('chargeCancel'); return; }
    const now = performance.now() / 1000;
    if (p.mode === 'pending') S.sim.cmd('tap');
    else if (p.mode === 'charge') S.sim.cmd('chargeRelease');
    else if (p.mode === 'drag') {
      const h0 = p.hist[0];
      const dt = Math.max(0.016, now - h0.t);
      const vx = (p.x - h0.x) / dt, vy = (p.y - h0.y) / dt;
      if (Math.hypot(vx, vy) > FLICK && U.dist(p.x, p.y, h0.x, h0.y) > 26) S.sim.cmd('dash', { dx: vx, dy: vy });
    }
  }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', (ev) => { const p = ptrs.get(ev.pointerId); ptrs.delete(ev.pointerId); if (p && p.mode === 'charge' && S.sim) S.sim.cmd('chargeCancel'); });
  function checkHolds() {
    if (!battleReady()) return;
    const now = performance.now() / 1000;
    for (const p of ptrs.values()) if (p.mode === 'pending' && now - p.t0 >= HOLD) { p.mode = 'charge'; S.sim.cmd('chargeStart'); }
  }
  // keyboard (desktop convenience)
  const keys = {};
  G.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    keys[ev.code] = true;
    if (!battleReady()) { if (ev.code === 'Escape' && S.paused) UI.handlers.resume(); return; }
    if (ev.code === 'KeyJ' || ev.code === 'KeyZ') S.sim.cmd('tap');
    if (ev.code === 'KeyK' || ev.code === 'KeyX') S.sim.cmd('chargeStart');
    if (ev.code === 'KeyL' || ev.code === 'ShiftLeft') S.sim.cmd('dash', { dx: (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), dy: (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0) });
    if (ev.code === 'Space') { ev.preventDefault(); S.sim.cmd('ult'); }
    if (ev.code === 'Escape') UI.handlers.pause();
  });
  G.addEventListener('keyup', (ev) => {
    keys[ev.code] = false;
    if ((ev.code === 'KeyK' || ev.code === 'KeyX') && S.sim) S.sim.cmd('chargeRelease');
  });
  function keyMove() {
    if (!battleReady()) return;
    const dx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const dy = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (dx || dy) S.sim.cmd('move', { dx: dx * 6, dy: dy * 6 });
  }
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  G.addEventListener('blur', () => { if (S.mode === 'game' && S.sim && S.sim.phase === 'battle' && !BOT) UI.handlers.pause(); });

  /* ---------------- loop */
  let last = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0;
  // frame timing ring buffers (interval between frames, and our own CPU work per frame), for perf checks
  const PERF_N = 600;
  const perf = { iv: new Float32Array(PERF_N), work: new Float32Array(PERF_N), n: 0 };
  function frame(now) {
    const w0 = performance.now();
    if (now - last > 0) { perf.iv[perf.n % PERF_N] = now - last; }
    let dt = (now - last) / 1000;
    last = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.1);
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5) { S.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; updDebug(); }
    try {
      if (S.mode === 'game' && S.sim) {
        checkHolds(); keyMove();
        if (!S.paused) {
          acc += dt * S.speed;
          let n = 0;
          const maxN = 5 * Math.max(1, S.speed);
          while (acc >= U.STEP && n < maxN) {
            if (S.bot) S.bot.update(U.STEP);
            S.sim.step(U.STEP);
            handleEvents();
            acc -= U.STEP; n++;
          }
          if (n >= maxN) acc = 0;
          syncPhaseUI();
          if (S.botAuto && S.bot) autoUI();
          R.update(dt, S.sim);
          if (S.endT > 0 && !S.resultShown) { S.endT -= dt; if (S.endT <= 0) endRun(); }
          OF.Audio.tick(dt, { battle: S.sim.phase === 'battle', fever: S.sim.fever > 0, lowHp: S.sim.berserk() });
        }
        R.draw(S.sim, U.clamp01(acc / U.STEP), 'game');
      } else {
        R.update(dt, null);
        R.draw(null, 1, 'title');
      }
    } catch (err) {
      S.errors++;
      if (DEBUG) console.warn(err); // eslint-disable-line no-console
    }
    perf.work[perf.n % PERF_N] = performance.now() - w0;
    perf.n++;
    requestAnimationFrame(frame);
  }
  function autoUI() {
    const sim = S.sim;
    if (S.resultShown && S.botLoop) startRun();
    void sim;
  }

  /* ---------------- boot */
  function boot() {
    S.meta = OF.Meta.load(storage);
    OF.Audio.muted = S.meta.mute;
    R.vibe = S.meta.vibe !== false;
    R.init(cv);
    R.flashEl = document.getElementById('flash');
    UI.init(ui);
    layout();
    G.addEventListener('resize', layout);
    if (G.visualViewport) G.visualViewport.addEventListener('resize', layout);
    document.documentElement.style.setProperty('--paper', 'url(' + OF.Art.paperURL() + ')');
    if (DEBUG) { // debug overlay exists only with ?debug=1 (never in a normal build session)
      const d = document.createElement('div'); d.id = 'dbg'; d.style.display = 'block'; ui.appendChild(d);
    }
    OF.Art.load(() => {
      layout();
      toTitle();
      if (BOT) { S.botAuto = true; S.botLoop = qs.get('loop') === '1'; startRun(); S.speed = +(qs.get('speed') || 1); }
    });
    requestAnimationFrame(frame);
  }

  // test/e2e hooks
  G.__OF = {
    state: S, startRun, toTitle,
    setSpeed: (v) => (S.speed = U.clamp(+v || 1, 0.1, 16)),
    errors: () => S.errors,
    perf: (reset) => {
      if (reset) { perf.n = 0; return null; }
      const n = Math.min(perf.n, PERF_N);
      const q = (arr, k) => { const a = Array.from(arr.slice(0, n)).sort((x, y) => x - y); return a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(2) : 0; };
      return { frames: n, ivP50: q(perf.iv, 0.5), ivP95: q(perf.iv, 0.95), workP50: q(perf.work, 0.5), workP95: q(perf.work, 0.95), workMax: q(perf.work, 1) };
    },
    // deterministic jumps used by e2e screenshots (not reachable from the UI)
    cheat: {
      gauge: () => { S.sim.gauge = D.PLAYER.gaugeMax; },
      gold: (n) => { S.sim.gold += n; },
      god: () => { S.sim.p.invuln = 1e6; },
      ult: () => { S.sim.ult = D.PLAYER.ultMax; },
      nextSlot: (res) => { const orig = OF.Slot.roll; OF.Slot.roll = function () { OF.Slot.roll = orig; return res; }; },
      stage: (n) => { const s = S.sim; s.enemies = []; s.queue = []; s.shots = []; s.zones = []; s.startStage(n); },
      clear: () => { const s = S.sim; for (const e of s.enemies) { e.noReward = false; e.shield = 0; e.revive = 0; s.dealDamage(e, 1e9, { kind: 'ult', noCombo: true }); } s.queue = []; },
      die: () => { const s = S.sim; s.p.invuln = 0; s.hurtPlayer(1e6, { unblockable: true, src: 'test' }); },
      bot: (on) => { S.bot = on ? new OF.Bot(S.sim, 5, 'random') : null; },
      relic: (id, grade) => { S.sim.addRelic(id, grade | 0); },
      win: () => { S.sim.finish(true); S.endT = 0.05; },
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);

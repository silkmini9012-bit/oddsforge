// R12: the release-flick dash (푸니콘 rule) + buff/debuff visibility (one table: chips, pickup fly-in, body
// expressions, damage numbers, pause list). 390x844 DPR 2, real touch (CDP). Screenshots -> screenshots/r12.
// Usage: node tests/r12.js [part letters]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r12');
fs.mkdirSync(out, { recursive: true });
const ONLY = process.argv[2] || 'DBCNPXZ';
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
async function newPage(browser, dpr) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr || 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  page._cdp = await ctx.newCDPSession(page);
  return page;
}
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; F.tfSkip(); F.TF.q.length = 0; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99; F.G.toast.t = 99; F.BRAIN.discT = 99; if (F.EXPL.cur) F.explClose(); });
const fresh = (page, o) => page.evaluate((o) => {
  const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.CLS.testAuto = true;
  if (o && o.keeper !== undefined) F.meta().keeper = o.keeper;
  F.start(true);
  for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnT = 99; F.G.waveSp = F.G.waveN;
  F.PARTY.tauntCd = 99; F.ASK.cd = 99;
}, o || {});
const clearWave = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, w = G.wave;
  for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false;
    F.update(F.STEP);
  }
  return { wave: G.wave, travel: G.travel };
});
const walkOn = (page, pick) => page.evaluate((pick) => {
  const F = window.__ff, G = F.G, H = F.H;
  for (let i = 0; i < 60 * 30 && G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    if (pick >= 0 && F.RT.pick < 0 && F.RT.rooms[F.RT.from] && F.RT.rooms[F.RT.from].kind === 'fork') F.forkPick(pick);
    const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; }
    F.update(F.STEP);
  }
  F.input.mx = F.input.my = 0;
  return { wave: G.wave, travel: G.travel };
}, pick);
// ---- real touch (CDP), real time between samples ----
const T = {
  async down(p, x, y) { await p._cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); },
  async move(p, x, y) { await p._cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] }); },
  async up(p) { await p._cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
  wait: (p, ms) => p.waitForTimeout(ms),
};
const dashN = (p) => p.evaluate(() => window.__ff.tune('SW.n'));
const keepAlive = (p) => p.evaluate(() => { const F = window.__ff; F.H.hp = F.H.mhp; for (const e of F.ENEMIES) e.on = false; F.G.spawnT = 99; F.G.qIdx = F.G.qLen; F.G.waveSp = F.G.waveN; });


const heldN = (p) => p.evaluate(() => window.__ff.tune('SW.n'));
(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser, 2);

  // ================= D) release-flick dash (the 푸니콘 rule) =================
  // every gesture is driven by the wall clock: the finger is where the path says it is at that real time, so the
  // speeds below are real css px/s whatever the CDP latency is
  if (ONLY.includes('D')) {
    await fresh(page); await quiet(page);
    const geo = await page.evaluate(() => { const F = window.__ff; return { R: F.tune('stickR()'), s: F.tune('VIEWP.s'), dpr: devicePixelRatio }; });
    const Rc = geo.R * geo.s, cx = 195, cy = 380;
    report.geo = geo; report.ringCss = +Rc.toFixed(1);
    let held = 0, hb = 0;   // dashes that fired while a finger was still down (must stay 0)
    const press = async (x, y) => { await keepAlive(page); await T.down(page, x, y); hb = await heldN(page); };
    const lift = async () => { held += (await heldN(page)) - hb; await T.up(page); };
    // drive the finger along path(ms) -> [x, y] for dur ms of real time
    const drive = async (path, dur) => { const t0 = Date.now(); let last; for (;;) { const t = Math.min(dur, Date.now() - t0); last = path(t); await T.move(page, last[0], last[1]); if (t >= dur) break; await T.wait(page, 6); } return last; };
    const clampOut = (x, y, m) => { const ox = x - cx, oy = y - cy, d = Math.hypot(ox, oy); return d < Rc * m ? [cx + ox / (d || 1) * Rc * m, cy + oy / (d || 1) * Rc * m] : [x, y]; };
    // T1: 20 moves / rotations / flips inside the ring at flick speed (up to ~1500 px/s), lifting inside, half mid-motion
    let n0 = await dashN(page);
    for (let k = 0; k < 20; k++) {
      await press(cx, cy);
      const a0 = k / 8 * Math.PI * 2, sg = k & 1 ? -1 : 1;
      await drive((t) => { const a = a0 + sg * t / 25, r = Rc * (0.25 + 0.65 * Math.abs(Math.sin(t / 30))); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, 300);
      await drive((t) => { const r = Rc * 0.9 * (1 - 2 * t / 60); return [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r]; }, 60);   // a hard flip through the centre
      if (!(k & 1)) await T.wait(page, 120);
      await lift(); await T.wait(page, 30);
    }
    const t1 = (await dashN(page)) - n0; report.T1 = t1;
    ok('D1 T1 20 moves/rotations inside the ring (8 directions, flick speed, lifting inside) → 0 dashes', t1 === 0, 'dashes=' + t1 + ' ringR=' + Rc.toFixed(1) + 'css');
    // T2: the R11 misfire input. Walk out of the ring, then drag around outside for 600 ms at a normal (320 px/s) or
    // fast (750 px/s) speed with 20 direction changes; lift after stopping / mid-drag
    n0 = await dashN(page); const h2 = held; const ups = [];
    for (let k = 0; k < 20; k++) {
      await press(cx, cy); await T.wait(page, 30);
      const a = k / 20 * Math.PI * 2, sp = k % 2 ? 750 : 320;
      const p0 = await drive((t) => [cx + Math.cos(a) * Rc * 1.6 * t / 250, cy + Math.sin(a) * Rc * 1.6 * t / 250], 250);   // ~250 px/s walk out
      // 20 legs of 30 ms, turning 60-90° each leg
      let x = p0[0], y = p0[1], dir = a + Math.PI / 2, lt = 0;
      await drive((t) => {
        const leg = Math.floor(t / 30), dt = (t - lt) / 1000; lt = t;
        const d2 = dir + (leg % 2 ? -1 : 1) * (1.05 + 0.25 * (leg % 3)) * (leg > 0 ? 1 : 0);
        x += Math.cos(d2) * sp * dt; y += Math.sin(d2) * sp * dt;
        x = Math.max(30, Math.min(360, x)); y = Math.max(180, Math.min(620, y));
        [x, y] = clampOut(x, y, 1.3); return [x, y];
      }, 600);
      if (k % 3 === 0) await T.wait(page, 150);          // stop, then lift
      await lift(); ups.push(await page.evaluate(() => window.__ff.tune('SW.last')));
      await T.wait(page, 40);
    }
    const t2 = (await dashN(page)) - n0; report.T2 = t2; report.T2last = ups.slice(0, 4);
    ok('D2 T2 20 drags outside the ring (320 / 750 px/s, 20 turns each, 600 ms), lifting stopped or mid-drag → 0 dashes', t2 === 0 && held === h2, 'dashes=' + t2 + ' ' + JSON.stringify(ups.filter(u => u && u.pass).slice(0, 2)));
    // T3: 20 inside → outside flicks (≈ 1000-1400 px/s) with a lift
    n0 = await dashN(page); const fails3 = [];
    for (let k = 0; k < 20; k++) {
      await press(cx, cy);
      const a = k / 20 * Math.PI * 2;
      await T.wait(page, k % 2 ? 40 : 160);
      if (k % 4 === 3) await drive((t) => [cx + Math.cos(a + t / 40) * Rc * 0.6, cy + Math.sin(a + t / 40) * Rc * 0.6], 200);   // steering inside first
      const st = (k % 4 === 3) ? [cx + Math.cos(a + 5) * Rc * 0.6, cy + Math.sin(a + 5) * Rc * 0.6] : [cx, cy];
      const v = 1000 + 40 * (k % 10);
      await drive((t) => [st[0] + Math.cos(a) * v * t / 1000, st[1] + Math.sin(a) * v * t / 1000], 90);
      await lift(); const l = await page.evaluate(() => window.__ff.tune('SW.last')); if (!l.pass) fails3.push(l);
      await T.wait(page, 50);
    }
    const t3 = (await dashN(page)) - n0; report.T3 = t3;
    ok('D3 T3 20 inside → outside flicks + lift → 20 dashes', t3 === 20, 'dashes=' + t3 + ' ' + JSON.stringify(fails3.slice(0, 2)));
    // T4: 10 short flicks outside the ring (walk out slowly, rest or not, a ~80 ms flick, lift)
    n0 = await dashN(page); const fails4 = [];
    for (let k = 0; k < 10; k++) {
      await press(cx, cy); await T.wait(page, 30);
      const a = k / 10 * Math.PI * 2 + 0.3;
      const p0 = await drive((t) => [cx + Math.cos(a) * Rc * 1.6 * t / 350, cy + Math.sin(a) * Rc * 1.6 * t / 350], 350);   // ~180 px/s
      if (k % 2 === 0) await T.wait(page, 120);
      const b = a + 1.2;
      await drive((t) => [p0[0] + Math.cos(b) * 1000 * t / 1000, p0[1] + Math.sin(b) * 1000 * t / 1000], 100);   // 100 ms: a CDP move can take ~100 ms under load, 80 ms sometimes left one sample
      await lift(); const l = await page.evaluate(() => window.__ff.tune('SW.last')); if (!l.pass) fails4.push(l);
      await T.wait(page, 50);
    }
    const t4 = (await dashN(page)) - n0; report.T4 = t4;
    ok('D4 T4 10 short flicks outside the ring + lift → 10 dashes', t4 === 10, 'dashes=' + t4 + ' ' + JSON.stringify(fails4.slice(0, 2)));
    // T5: one touch = one dash (a long flick that keeps going and turns), the next touch flicks at once (no cooldown)
    n0 = await dashN(page);
    for (let k = 0; k < 5; k++) { const a = k * 1.3; await press(cx, cy); await T.wait(page, 16); await drive((t) => [cx + Math.cos(a) * 1100 * t / 1000, cy + Math.sin(a) * 1100 * t / 1000], 80); await lift(); await T.wait(page, 30); }
    const t5a = (await dashN(page)) - n0;
    n0 = await dashN(page);
    await press(cx, cy); await T.wait(page, 30);
    await drive((t) => t < 90 ? [cx + 1100 * t / 1000, cy] : [cx + 99, cy - 900 * (t - 90) / 1000], 180);
    await lift();
    const t5b = (await dashN(page)) - n0;
    report.T5 = { quick5: t5a, oneGesture: t5b, heldTotal: held };
    ok('D5 T5 one touch = one dash, 5 touches 30 ms apart = 5 dashes (no cooldown), 0 dashes while a finger is down', t5a === 5 && t5b === 1 && held === 0, JSON.stringify(report.T5));
    const d6 = await page.evaluate(() => { const F = window.__ff; return { ring: /stickR\(\)/.test(F.tune('drawStick.toString()')), judge: /stickR\(\)/.test(F.tune('swipeRelease.toString()')) && /stickR\(\)/.test(F.tune('swipeCheck.toString()')), noMoveDash: !/tryDash/.test(F.tune('swipeCheck.toString()')) && !/tryDash/.test(F.tune('onMove.toString()')), noCd: !/dashCd\s*>\s*0/.test(F.tune('tryDash.toString()')) }; });
    ok('D6 one radius source (drawStick + judge = stickR()), no dash path in pointermove, no cooldown', d6.ring && d6.judge && d6.noMoveDash && d6.noCd, JSON.stringify(d6));
    // a cancelled touch never dashes
    n0 = await dashN(page);
    await page.evaluate(() => { const F = window.__ff; const c = document.querySelector('canvas'); const o = { pointerId: 77, clientX: 195, clientY: 380, bubbles: true, cancelable: true, pointerType: 'touch' };
      c.dispatchEvent(new PointerEvent('pointerdown', o)); });
    for (let j = 1; j <= 4; j++) await page.evaluate((j) => { const c = document.querySelector('canvas'); c.dispatchEvent(new PointerEvent('pointermove', { pointerId: 77, clientX: 195 + j * 25, clientY: 380, bubbles: true, pointerType: 'touch' })); }, j);
    await page.evaluate(() => { document.querySelector('canvas').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 77, clientX: 295, clientY: 380, bubbles: true, pointerType: 'touch' })); });
    const d7 = (await dashN(page)) - n0;
    ok('D7 a cancelled touch (pointercancel) after a flick → 0 dashes', d7 === 0, 'dashes=' + d7);
    // D8: 120 Hz / 60 Hz finger streams with exact timestamps, fed to the same judge the pointer handlers call
    // (swipeStart → swipeCheck per sample → swipeRelease). A sure 1750 px/s flick at 8 ms = 14 px a sample.
    const d8 = await page.evaluate(() => {
      const F = window.__ff, tune = F.tune, inp = F.input, s = tune('VIEWP.s'), R = tune('stickR()') * s, cx = 195, cy = 380;
      let T0 = performance.now() + 5000;
      const run = (pts) => {   // pts: [t, x, y] css; pts[0] = down, the rest = moves, lift = last + rest
        F.H.hp = F.H.mhp; F.G.state = 1; F.H.st = 0;
        const v = (x, y) => [inp.sx + (x - pts[0][1]) / s, inp.sy + (y - pts[0][2]) / s];
        inp.stickId = 99; inp.sx = 120; inp.sy = 200;
        const n0 = tune('SW.n'); tune('swipeStart')(inp.sx, inp.sy, pts[0][1], pts[0][2], pts[0][0]);
        for (let i = 1; i < pts.length - 1; i++) { const q = v(pts[i][1], pts[i][2]); tune('swipeCheck')(q[0], q[1], pts[i][1], pts[i][2], pts[i][0]); }
        const e = pts[pts.length - 1], q = v(e[1], e[2]); tune('swipeRelease')(q[0], q[1], e[1], e[2], e[0]);
        inp.stickId = -1; T0 += 3000;
        return { n: tune('SW.n') - n0, last: tune('SW.last') };
      };
      const jit = (k, i) => ((k * 7 + i * 13) % 5 - 2) * 0.4;     // ±0.8 ms timestamp jitter
      // a flick: hold, optional slow walk out of the ring, then n samples of `step` px every dt ms, lift dt ms later
      const flick = (k, dt, step) => {
        const a = k * 0.83, P = [], t0 = T0; let t = t0, x = cx, y = cy; P.push([t, x, y]);
        const hold = 40 + (k % 3) * 50; for (let h = dt; h <= hold; h += dt) P.push([t0 + h + jit(k, h), x + jit(k, h) * 0.5, y]);
        t = t0 + hold;
        if (k % 2) { const b = a + 1.1; for (let w = 0; w < 300; w += dt) { t += dt; x += Math.cos(b) * 200 * dt / 1000; y += Math.sin(b) * 200 * dt / 1000; P.push([t + jit(k, w), x, y]); } }
        const n = Math.ceil(R / step) + 1 + (k % 5);
        for (let i = 0; i < n; i++) { t += dt; x += Math.cos(a) * step; y += Math.sin(a) * step; P.push([t + jit(k, i), x, y]); }
        P.push([t + dt, x, y]); return P;
      };
      const slide = (k, dt) => {   // 560 px/s from the centre out, 300-480 ms, lifted while moving
        const a = k * 0.83, P = [[T0, cx, cy]]; let t = T0 + 60, x = cx, y = cy; const dur = 300 + k * 20;
        for (let w = 0; w < dur; w += dt) { t += dt; x += Math.cos(a) * 560 * dt / 1000; y += Math.sin(a) * 560 * dt / 1000; P.push([t + jit(k, w), x, y]); }
        P.push([t + dt, x, y]); return P;
      };
      const drag = (k, dt) => {   // walk out slowly, then drag outside 500-680 ms at 750 / 1750 px/s with turns, lift moving
        const a = k * 0.83, P = [[T0, cx, cy]]; let t = T0 + 40, x = cx, y = cy;
        for (let w = 0; w < 260; w += dt) { t += dt; x += Math.cos(a) * 250 * dt / 1000; y += Math.sin(a) * 250 * dt / 1000; P.push([t, x, y]); }
        const sp = k % 2 ? 1750 : 750, dur = 500 + k * 20; let dir = a + 1.4;
        for (let w = 0; w < dur; w += dt) {
          if (Math.floor(w / 60) !== Math.floor((w - dt) / 60)) dir += (Math.floor(w / 60) % 2 ? -1.3 : 1.3);
          t += dt; x += Math.cos(dir) * sp * dt / 1000; y += Math.sin(dir) * sp * dt / 1000;
          const ox = x - cx, oy = y - cy, d = Math.hypot(ox, oy); if (d < R * 1.3) { x = cx + ox / d * R * 1.3; y = cy + oy / d * R * 1.3; }
          P.push([t + jit(k, w), x, y]);
        }
        P.push([t + dt, x, y]); return P;
      };
      // the field report (8 ms·14 px flick, SW.last v 520 / burst 153 / d 84): the 14 px samples landed ~26 ms apart,
      // so the measured speed is only ~540 px/s. 6 samples from the centre, lift ~21 ms after the last one
      const late = (k) => { const a = k * 0.83, P = [[T0, cx, cy]]; let t = T0 + 60, x = cx, y = cy;
        for (let i = 0; i < 6; i++) { t += 26 + (k + i) % 3; x += Math.cos(a) * 14; y += Math.sin(a) * 14; P.push([t, x, y]); }
        P.push([t + 21, x, y]); return P; };
      const cnt = (mk) => { let n = 0; const miss = []; for (let k = 0; k < 10; k++) { const r = run(mk(k)); n += r.n; if (r.n !== 1) miss.push(r.last); } return { n, miss: miss.slice(0, 2) }; };
      return {
        f8_14: cnt((k) => flick(k, 8, 14)), f8_24: cnt((k) => flick(k, 8, 24)), f16_28: cnt((k) => flick(k, 16, 28)), late: cnt(late),
        slide: cnt((k) => slide(k, k % 2 ? 16 : 8)), drag: cnt((k) => drag(k, k % 2 ? 16 : 8)),
      };
    });
    report.D8 = { f8_14: d8.f8_14.n, f8_24: d8.f8_24.n, f16_28: d8.f16_28.n, late8_14: d8.late.n, slide560: d8.slide.n, drag500: d8.drag.n };
    ok('D8 120 Hz flick 8 ms·14 px (1750 px/s) 10/10, 8 ms·24 px 10/10, 16 ms·28 px 10/10, field 8 ms·14 px late samples (v≈540) 10/10; 560 px/s slide 0/10; ≥500 ms drag outside 0/10',
      d8.f8_14.n === 10 && d8.f8_24.n === 10 && d8.f16_28.n === 10 && d8.late.n === 10 && d8.slide.n === 0 && d8.drag.n === 0, JSON.stringify(report.D8) + ' ' + JSON.stringify([d8.f8_14.miss, d8.late.miss, d8.slide.miss, d8.drag.miss]));
  }

  // ================= B) the effect table, chips, pickup fly-in =================
  const step = (page, n) => page.evaluate((n) => { const F = window.__ff; for (let i = 0; i < n; i++) F.update(F.STEP); }, n);
  const chipsNow = (page) => page.evaluate(() => [...document.querySelectorAll('#bfc .bc.on')].map(e => ({ t: e.innerText.replace(/\s+/g, ''), cls: e.className, bar: e.querySelector('s u') ? e.querySelector('s u').style.width : '', bc: getComputedStyle(e).borderTopColor })));
  if (ONLY.includes('B')) {
    await fresh(page, { keeper: 0 }); await quiet(page);
    // B1 fountain (attack): the chip within one frame, gone at 8.0 ± 0.1 s, the bar runs down to 0
    const b1 = await page.evaluate(() => {
      const F = window.__ff, H = F.H; H.hp = H.mhp; F.G.spinAt = 1e9; F.FT.zoneCd = 1e9; F.FT.zone = null; F.G.slowT = 0; F.G.lootSlowT = 0;
      for (let i = 0; i < 5; i++) F.update(F.STEP);
      F.fountainUse({ x: H.x + 10, y: H.y, used: false });
      F.update(F.STEP);
      const first = !!document.querySelector('#bfc .bc.on') && F.BUFFS.find(b => b.id === 'atk').on;
      let t = F.STEP, gone = -1, minBar = 100, bars = [];
      for (let i = 0; i < 60 * 10; i++) {
        H.hp = H.mhp; F.update(F.STEP); t += F.STEP;
        const c = [...document.querySelectorAll('#bfc .bc.on')].find(e => /공격/.test(e.innerText) && !e.classList.contains('out'));
        if (c) { const w = parseFloat(c.querySelector('s u').style.width); minBar = Math.min(minBar, w); if (i % 60 === 0) bars.push(w); }
        else if (gone < 0) { gone = t; break; }
      }
      return { first, gone: +gone.toFixed(3), minBar, bars };
    });
    ok('B1 fountain attack: chip in 1 frame, removed at 8.0±0.1 s, the bar runs down to 0', b1.first && Math.abs(b1.gone - 8) <= 0.1 && b1.minBar < 1.5, JSON.stringify(b1));
    // B2 fountain at 50% HP: heal, a popup, no chip
    const b2 = await page.evaluate(() => {
      const F = window.__ff, H = F.H; for (let i = 0; i < 30; i++) F.update(F.STEP);
      H.hp = H.mhp * 0.5; F.fountainUse({ x: H.x, y: H.y, used: false }); F.update(F.STEP); F.update(F.STEP);
      return { chipT: [...document.querySelectorAll('#bfc .bc.on:not(.out)')].map(e => e.innerText + '|' + e.className), chips: document.querySelectorAll('#bfc .bc.on:not(.out)').length, pop: [...document.querySelectorAll('#bff .bpop')].map(e => e.textContent), hp: Math.round(H.hp / H.mhp * 100), atk: F.BUFFS.find(b => b.id === 'atk').on };
    });
    ok('B2 fountain at 50% HP: heals, a popup "체력 +30%", no chip', b2.chips === 0 && b2.pop.includes('체력 +30%') && b2.hp === 80 && !b2.atk, JSON.stringify(b2));
    // B3 chip vs the real effect, every frame for 40 s of a real run with effects switched on and off
    const b3 = await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H; F.start(true); F.G.spinAt = 1e9; F.meta().keeper = 0;
      const tn = F.tune; let frames = 0, bad = [], seen = {};
      F.keeperJoin && F.keeperJoin();
      for (let i = 0; i < 60 * 40; i++) {
        H.hp = H.mhp;
        if (i % 300 === 10) F.AI.buf.atk = 8;
        if (i % 420 === 60) G.altarT = 3 * F.tune('WAVE_T');
        if (i % 500 === 100) { G.curseW = G.wave + 2; }
        if (i % 650 === 200) H.guardT = 3;
        if (i % 360 === 30) G.healKillT = 8;
        if (i % 240 === 0) { F.FT.zone = { x: H.x + (i % 480 ? 0 : 80), y: H.y, r: 30, t: 6 }; }
        if (i % 700 === 300) G.riskT = 2;
        F.update(F.STEP); frames++;
        const B = {}; for (const b of F.BUFFS) B[b.id] = b;
        const real = {
          atk: tn('aiDmgMul()') > 1, altar: tn('G.altarT > 0'), light: tn('lightAs()') > 1 && tn('lightCrit()') > 0,
          curse: tn('rrTaken()') / (G.rr.plate ? 0.85 : 1) > 1.2, guard: H.guardT > 0, heal: G.healKillT > 0, risk: G.riskT > 0, clean: tn('FT.cleanT > 0 && COMP.on') && tn('!!G.curseW && G.wave <= G.curseW'),
        };
        for (const k in real) { if (B[k].on) seen[k] = (seen[k] || 0) + 1; if (B[k].on !== real[k]) bad.push(i + ':' + k); }
        // the DOM: an effect that is on has its chip (or is folded into "+N")
        const ch = F.buffChips().filter(c => c.s.show && !c.s.idle).map(c => c.d.id), onIds = F.BUFFS.filter(b => b.kind !== 'p' && b.on).map(b => b.id);
        for (const id of onIds) if (ch.indexOf(id) < 0) bad.push(i + ':nochip:' + id);
      }
      return { frames, bad: bad.length, first: bad.slice(0, 5), seen };
    });
    ok('B3 chip on() = the real multiplier (attack / slot / light / curse / guard / heal / risk / cleanse) every frame for 40 s → 0 mismatches', b3.bad === 0 && Object.keys(b3.seen).length >= 7, JSON.stringify(b3));
    report.mismatch = b3.bad; report.mismatchFrames = b3.frames;
    // B4 wave unit: the altar chip reads 3웨 → 2웨 → 1웨 → gone, matching G.altarT
    const b4 = await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H; F.start(true); F.G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false;
      F.update(F.STEP); G.altarT = 3 * F.tune('WAVE_T'); const seq = []; let bad = 0;
      for (let i = 0; i < 60 * 62; i++) {
        H.hp = H.mhp; F.update(F.STEP);
        const c = [...document.querySelectorAll('#bfc .bc.on')].find(e => /슬롯/.test(e.innerText) && !e.classList.contains('out'));
        const txt = c ? c.querySelector('em').textContent : 'gone', want = G.altarT > 0 ? Math.max(1, Math.ceil(G.altarT / F.tune('WAVE_T') - 1e-6)) + '웨' : 'gone';
        if (txt !== want) bad++;
        if (seq[seq.length - 1] !== txt) seq.push(txt);
      }
      return { seq, bad, left: G.altarT, x2: document.getElementById('slotp').classList.contains('x2') };
    });
    ok('B4 altar chip counts waves 3웨 → 2웨 → 1웨 → gone (= G.altarT every frame)', b4.seq.join(',') === '3웨,2웨,1웨,gone' && b4.bad === 0, JSON.stringify(b4));
    // B5 four buffs + the curse: the curse first with a red border, the rest sorted by time left, "+N" when more than 4
    const b5 = await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H; F.start(true); F.G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false;
      F.update(F.STEP);
      F.AI.buf.atk = 8; H.guardT = 3; G.healKillT = 6; H.magnetT = 4; G.curseW = G.wave + 2;
      for (let i = 0; i < 50; i++) { H.hp = H.mhp; F.update(F.STEP); }
      return [...document.querySelectorAll('#bfc .bc.on')].map(e => ({ t: e.innerText.replace(/\s+/g, ''), de: e.classList.contains('de'), bc: getComputedStyle(e).borderTopColor }));
    });
    ok('B5 buffs ×4 + curse: the curse first (red border), then least time left, 4 slots with "+N"', b5.length === 4 && /저주/.test(b5[0].t) && b5[0].de && /255, 77, 94/.test(b5[0].bc) && /철벽/.test(b5[1].t) && /^\+2$/.test(b5[3].t), JSON.stringify(b5));
    await page.screenshot({ path: out + '/2_chips_more.png' }); await grab(page, 'chips4');
    // B7 the fly-in: from the pickup to its chip in ≤ 0.6 s; the banner says what the chip says
    const b7 = await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G; F.start(true); F.G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false;
      F.HINT.cur = null; F.MSG.q.length = 0; F.MSG.cur = null;
      for (let i = 0; i < 5; i++) F.update(F.STEP);
      H.hp = H.mhp; F.fountainUse({ x: H.x + 30, y: H.y - 20, used: false });
      let t = 0, arrive = -1, banner = '', start = null;
      for (let i = 0; i < 60; i++) {
        F.update(F.STEP); t += F.STEP;
        if (!start && F.BF.fly.length) { const f = F.BF.fly[0]; start = { x: Math.round(f.x), y: Math.round(f.y) }; }
        if (G.banner.t < 2) banner = G.banner.s + ' / ' + G.banner.sub;
        if (arrive < 0 && F.BF.lastFly && F.BF.lastFly.id === 'atk') { arrive = t; window.__arrCh = F.BF.chips.map(c => c.cls + ':' + c.k); }
      }
      return { ch: window.__arrCh, arrive: +arrive.toFixed(3), start, end: F.BF.lastFly, banner, bannerDur: G.banner.dur, pop: F.BF.log.length ? F.BF.log[F.BF.log.length - 1].txt : '' };
    });
    await page.waitForTimeout(450);   // the chip's 0.3 s pop is a real-time css animation: measure it settled
    b7.chip = await page.evaluate(() => { const ch = [...document.querySelectorAll('#bfc .bc.on')].find(e => /공격/.test(e.innerText)).querySelector('.spr').getBoundingClientRect(); return { x: Math.round(ch.left + ch.width / 2), y: Math.round(ch.top + ch.height / 2) }; });
    ok('B7 fly-in: pickup → chip in ≤ 0.6 s; banner 1.0 s and its line contains the chip line', b7.arrive > 0 && b7.arrive <= 0.6 + 1e-6 && Math.abs(b7.end.x - b7.chip.x) <= 3 && Math.abs(b7.end.y - b7.chip.y) <= 3 && b7.banner.includes(b7.pop) && b7.bannerDur === 1, JSON.stringify(b7));
    // screenshot: the chip just after a pickup (popup + fly-in in the air)
    await page.evaluate(() => { const F = window.__ff, H = F.H; F.start(true); F.G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false; for (let i = 0; i < 5; i++) F.update(F.STEP); H.hp = H.mhp; F.HINT.cur = null; F.fountainUse({ x: H.x + 24, y: H.y - 10, used: false }); for (let i = 0; i < 14; i++) F.update(F.STEP); });
    await page.screenshot({ path: out + '/1_chip_pickup.png' }); await grab(page, 'pickup');
  }
  // ================= X) overlap at 390 / 360 / 320 =================
  if (ONLY.includes('X')) {
    await fresh(page); await quiet(page);
    for (const w of [390, 360, 320]) {
      await page.setViewportSize({ width: w, height: w === 320 ? 640 : 844 }); await page.waitForTimeout(250);
      await page.evaluate(() => {
        const F = window.__ff, G = F.G, H = F.H; F.start(true); F.G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
        for (let i = 0; i < 5; i++) F.update(F.STEP);
        F.AI.buf.atk = 8; H.guardT = 3; G.healKillT = 6; H.magnetT = 4; G.curseW = G.wave + 2; G.altarT = 60;
        // a pin and a far goblin (edge arrow), the companion bubble and a banner up
        F.AI.pins.length = 0; F.AI.pins.push({ x: H.x - 40, y: H.y - 150, label: '버프 샘', t: 99, id: 7 }); F.AI.pins.push({ x: H.x + 20, y: H.y - 300, label: '대장장이', t: 99, id: 8 });
        for (const [dx, dy] of [[-400, -400], [-300, -500], [60, -600]]) { const el = F.spawnEnemy(5, H.x + dx, H.y + dy, 0); if (el) { el.st = 1; el.spd = 0; } }
        const gb = F.spawnEnemy(0, H.x - 500, H.y - 300, 0); if (gb) { gb.gob = true; gb.gobT = 9; gb.st = 1; }
        F.tune("banner('버프 샘', 'c', '8초 동안 공격 +25%', 'w', 1.0, 'icon_atk', 4)");
        for (let i = 0; i < 40; i++) { H.hp = H.mhp; F.update(F.STEP); }
      });
      await page.waitForTimeout(200);
      await page.evaluate(() => { const F = window.__ff; F.COMP.bub.s = '뒤는 내가 막을게'; F.COMP.bub.t = 2; F.COMP.bub.id++; });
      await page.waitForTimeout(120);
      const r = await page.evaluate(() => {
        const F = window.__ff, G = F.G, H = F.H;
        const R = (e) => { if (!e) return null; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
        const chips = [...document.querySelectorAll('#bfc .bc.on')].map(R).filter(Boolean);
        const others = { hp: R(document.getElementById('hpb')), wave: R(document.getElementById('wv')), mm: R(document.getElementById('mm')), boss: R(document.getElementById('boss')), ban: R(document.getElementById('ban')), cbub: R(document.getElementById('cbub')), tr: R(document.querySelector('#hud .tr')) };
        [...document.querySelectorAll('#pinl div')].forEach((e, i) => others['pin' + i] = R(e));
        [...document.querySelectorAll('#arw .aw')].forEach((e, i) => others['arw' + i] = R(e));
        const hit = [];
        for (const c of chips) for (const k in others) { const o = others[k]; if (o && c.left < o.right && c.right > o.left && c.top < o.bottom && c.bottom > o.top) hit.push(k); }
        return { n: chips.length, hit, visible: Object.keys(others).filter(k => others[k]), row: chips.length ? [Math.round(chips[0].left), Math.round(chips[0].top), Math.round(chips[chips.length - 1].right), Math.round(chips[0].bottom)] : null, battle: +(document.getElementById('slotp').getBoundingClientRect().top / innerHeight).toFixed(3) };
      });
      // the tyrant's bar up: the chips step under it
      const rb = await page.evaluate(() => { const b = document.getElementById('boss'); b.classList.add('on'); window.__ff.update(window.__ff.STEP); const c = document.querySelector('#bfc .bc.on').getBoundingClientRect(), r = b.getBoundingClientRect(); const o = c.top < r.bottom && c.bottom > r.top && c.left < r.right && c.right > r.left; b.classList.remove('on'); window.__ff.update(window.__ff.STEP); return { overlap: o }; });
      ok('X ' + w + ' px: ' + (w <= 359 ? 3 : 4) + ' chip slots, 0 overlaps with HP / wave / minimap / pins / arrows / boss bar / banner / bubble; battle ' + (w === 390 ? '≥ 85%' : 'unchanged'), r.n === (w <= 359 ? 3 : 4) && r.hit.length === 0 && !rb.overlap && (w !== 390 || r.battle >= 0.85), JSON.stringify(Object.assign(r, { boss: rb })));
      if (w === 390) report.battle390 = r.battle;
      if (w === 320) { await page.screenshot({ path: out + '/6_w320.png' }); await grab(page, 'w320'); }
    }
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
  }

  // ================= N) damage numbers + body expressions =================
  if (ONLY.includes('N')) {
    await fresh(page); await quiet(page);
    const n = await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H, T = F.tune;
      G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null;
      const e = F.spawnEnemy(2, H.x + 14, H.y, 0); e.st = 1; e.hp = e.mhp = 1e7; window.__E = e;
      const hit = (src, crit) => { T('DSRC = ' + src + '; damageEnemy(window.__E, 10, ' + !!crit + ', 0, 0, false); DSRC = 2;'); const q = T('NUMS').filter(x => x.on && x.t === 0); const m = q[q.length - 1]; for (const x of T('NUMS')) x.on = false; return { col: m.col, sc: +m.sc.toFixed(2), tri: m.tri, s: m.s }; };
      const r = {};
      r.aura0 = hit(2); F.AI.buf.atk = 8; r.aura1 = hit(2); r.sword1 = hit(0); F.AI.buf.atk = 0;
      r.slot0 = hit(1); G.altarT = 60; r.slot1 = hit(1); G.altarT = 0;
      F.KEEP && 0; F.FT.zone = { x: H.x, y: H.y, r: 30, t: 6 }; r.critIn = hit(0, true); F.FT.zone = null; r.critOut = hit(0, true);
      // hits taken
      const taken = () => { H.iT = 0; H.dashT = 0; H.guardT = 0; T('hurtHero(10, window.__E)'); const q = T('NUMS').filter(x => x.on && x.t === 0); const m = q[q.length - 1]; for (const x of T('NUMS')) x.on = false; H.hp = H.mhp; return { col: m.col, sc: m.sc }; };
      r.hurt0 = taken(); G.curseW = G.wave + 2; r.hurt1 = taken();
      // body: everything at once -> 2 expressions, by priority
      F.AI.buf.atk = 8; H.guardT = 3; G.healKillT = 8; F.FT.zone = { x: H.x, y: H.y, r: 30, t: 6 };
      F.update(F.STEP); r.bodyAll = F.BF.body.slice();
      G.curseW = 0; H.guardT = 0; F.update(F.STEP); r.bodyNoDebuff = F.BF.body.slice();
      F.AI.buf.atk = 0; F.FT.zone = null; F.update(F.STEP); r.bodyHeal = F.BF.body.slice();
      e.on = false; G.healKillT = 0;
      return r;
    });
    ok('N1 a buff that really raises the hit tints its number (aura + 공격: orange ×1.15 ▲; slot + 제단: red ×1.15 ▲); no buff = unchanged; R13: the fountain raises the sword too, so its number is orange ×1.15 ▲',
      n.aura0.col === 'w' && n.aura0.sc === 1 && n.aura0.tri < 0 && n.aura1.col === 'o' && n.aura1.sc === 1.15 && n.aura1.tri >= 0 && n.slot0.col === 'y' && n.slot0.sc === 2 && n.slot1.col === 'r' && n.slot1.sc === 2.3 && n.sword1.col === 'o' && n.sword1.sc === 1.15 && n.sword1.tri >= 0, JSON.stringify(n));
    ok('N2 crit in the light = gold "!", outside = as before; cursed hits taken = violet and big', n.critIn.col === 'y' && /!$/.test(n.critIn.s) && !/!$/.test(n.critOut.s) && n.hurt0.col === 'r' && n.hurt1.col === 'p' && n.hurt1.sc > 1.4, JSON.stringify({ critIn: n.critIn, critOut: n.critOut, hurt0: n.hurt0, hurt1: n.hurt1 }));
    ok('N3 at most 2 body expressions, by priority (debuff > invulnerable > attack > attack speed > heal)', n.bodyAll.join() === 'curse,inv' && n.bodyNoDebuff.join() === 'atk,as' && n.bodyHeal.join() === 'heal', JSON.stringify({ all: n.bodyAll, noDebuff: n.bodyNoDebuff, heal: n.bodyHeal }));
    // screenshots: aura numbers before / after the attack buff, the same foes
    const shot = async (buff, file) => {
      await page.evaluate((buff) => {
        const F = window.__ff, G = F.G, H = F.H; F.start(true); G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
        if (!H.auras.length) F.tune('addAura(0)');
        for (let k = 0; k < 4; k++) { const e = F.spawnEnemy(k % 2 ? 3 : 0, H.x + Math.cos(k * 1.6) * 16, H.y + Math.sin(k * 1.6) * 12, 0); e.st = 1; e.hp = e.mhp = 1e6; e.spd = 0; }
        if (buff) F.AI.buf.atk = 8;
        F.HINT.cur = null; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99;
        for (let i = 0; i < 50; i++) { H.hp = H.mhp; F.update(F.STEP); }
      }, buff);
      await page.waitForTimeout(80); await page.screenshot({ path: out + '/' + file }); await grab(page, file);
    };
    await shot(false, '4a_numbers_before.png'); await shot(true, '4b_numbers_attack_buff.png');
    // the curse: violet drops at the feet, violet big hits, the faint violet edge, the red chip first
    await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H; F.start(true); G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
      G.curseW = G.wave + 2; G.riskT = 2; F.AI.buf.atk = 8;
      for (let k = 0; k < 3; k++) { const e = F.spawnEnemy(0, H.x + 12 - k * 12, H.y - 10 + k * 8, 0); e.st = 1; e.hp = e.mhp = 1e6; }
      for (let i = 0; i < 70; i++) { if (H.hp < 40) H.hp = H.mhp; F.update(F.STEP); }
      F.HINT.cur = null;
    });
    await page.waitForTimeout(80); await page.screenshot({ path: out + '/3_curse.png' }); await grab(page, 'curse');
  }
  // ================= P) the pause list "내 효과" =================
  if (ONLY.includes('P')) {
    await fresh(page); await quiet(page);
    await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H; G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null;
      F.tune('addCore(0); addCore(0); addCore(4)'); G.rr.ember = 1; G.curseW = G.wave + 2;
      H.hp = H.mhp; F.fountainUse({ x: H.x, y: H.y, used: false });
      for (let i = 0; i < 30; i++) F.update(F.STEP);
    });
    const chipsP = await page.evaluate(() => [...document.querySelectorAll('#bfc .bc.on')].map(e => e.innerText.replace(/\s+/g, '')));
    await page.click('#pauseb'); await page.waitForTimeout(250);
    const p = await page.evaluate(() => { const el = document.querySelector('#pause .bfl'); return { txt: el ? el.innerText : '', de: el ? [...el.querySelectorAll('.br.de')].map(e => getComputedStyle(e.querySelector('span')).color) : [] }; });
    await page.screenshot({ path: out + '/5_pause_effects.png' }); await grab(page, 'pause');
    const need = ['내 효과', '불리한 효과', '저주', '받는 피해 +25%', '지금 받는 효과', '공격 +25%', '초 남음', '관통 참격 ×2', '운명의 눈 ×1', '불씨 칼날', '공격 +20%', '운명검'];
    const miss = need.filter(k => p.txt.indexOf(k) < 0);
    ok('P1 pause "내 효과": timed effects with time left, the debuff grouped in red, cores ×stacks, run relics, meta — all with numbers', miss.length === 0 && p.de.length === 1 && /255, 1[0-9]{2}, 1[0-9]{2}/.test(p.de[0]), JSON.stringify({ miss, de: p.de }));
    ok('P2 run-permanent effects are not chips (only timed ones)', chipsP.every(t => !/관통|운명의 눈|불씨/.test(t)) && chipsP.some(t => /공격/.test(t)), JSON.stringify(chipsP));
    await page.evaluate(() => window.__ff.tune('pauseClose()'));
  }
//__MORE__
  console.log('REPORT ' + JSON.stringify(report));
  const errs = page._errs; ok('Z console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  ok('Z latin letters on screen 0', latin.length === 0, latin.join(' '));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

// R11: joystick dash (no cooldown), ore on the battle HUD, the smith when ore is short, situational companion lines,
// the keeper starts locked and is rescued, the keeper fights (intercept / interrupt / light zone / cleanse / torch /
// chest bind / guidance). 390x844 DPR 2, real touch input (CDP) for the dash. Screenshots -> screenshots/r11.
// Usage: node tests/r11.js [part letters, e.g. "D"]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r11');
fs.mkdirSync(out, { recursive: true });
const ONLY = process.argv[2] || 'DHSLKCR';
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

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser, 2);

  // ================= D) joystick dash =================
  if (ONLY.includes('D')) {
    await fresh(page); await quiet(page);
    const geo = await page.evaluate(() => { const F = window.__ff; return { R: F.tune('stickR()'), s: F.tune('VIEWP.s'), dpr: devicePixelRatio }; });
    const Rc = geo.R * geo.s;               // the ring radius in css px (what the finger sees)
    const cx = 195, cy = 380;
    report.geo = geo;
    // T1: 20 inside moves / rotations / direction flips in 8 directions, at flick speed, never leaving the ring
    let n0 = await dashN(page);
    for (let k = 0; k < 20; k++) {
      await keepAlive(page);
      await T.down(page, cx, cy);
      const a0 = k / 8 * Math.PI * 2;
      // first step right after the touch, at full speed
      await T.move(page, cx + Math.cos(a0) * Rc * 0.85, cy + Math.sin(a0) * Rc * 0.85); await T.wait(page, 8);
      for (let j = 0; j < 14; j++) {
        const a = a0 + (k & 1 ? -1 : 1) * j * 0.9, r = Rc * (j % 3 === 0 ? 0.92 : j % 3 === 1 ? 0.2 : 0.7);
        await T.move(page, cx + Math.cos(a) * r, cy + Math.sin(a) * r); await T.wait(page, 8);
      }
      await T.move(page, cx - Math.cos(a0) * Rc * 0.9, cy - Math.sin(a0) * Rc * 0.9); await T.wait(page, 8);   // a hard flip inside
      await T.up(page); await T.wait(page, 30);
    }
    const t1 = (await dashN(page)) - n0; report.T1 = t1;
    ok('D1 T1 20 moves/rotations inside the ring (8 directions, flick speed) → 0 dashes', t1 === 0, 'dashes=' + t1 + ' ringR=' + Rc.toFixed(1) + 'css');
    // T2: 20 fast flicks from the centre out
    n0 = await dashN(page);
    for (let k = 0; k < 20; k++) {
      await keepAlive(page);
      const a = k / 20 * Math.PI * 2;
      await T.down(page, cx, cy); await T.wait(page, 40);
      for (let j = 1; j <= 4; j++) { await T.move(page, cx + Math.cos(a) * Rc * 1.2 * j, cy + Math.sin(a) * Rc * 1.2 * j); await T.wait(page, 12); }   // R12: ≈ 900 px/s at CDP's ~50 ms per move
      await T.up(page); await T.wait(page, 60);
    }
    const t2 = (await dashN(page)) - n0; report.T2 = t2;
    ok('D2 T2 20 fast flicks centre → out → 20 dashes', t2 === 20, 'dashes=' + t2);
    // T3: 10 fast flicks that start outside the ring (slow walk out first), lifting each time
    n0 = await dashN(page);
    for (let k = 0; k < 10; k++) {
      await keepAlive(page);
      const a = k / 10 * Math.PI * 2 + 0.3;
      await T.down(page, cx, cy); await T.wait(page, 30);
      for (let j = 1; j <= 12; j++) { await T.move(page, cx + Math.cos(a) * Rc * 1.6 * j / 12, cy + Math.sin(a) * Rc * 1.6 * j / 12); await T.wait(page, 25); }   // ~150 px/s
      await T.wait(page, 120);
      const b = a + 1.2, x0 = cx + Math.cos(a) * Rc * 1.6, y0 = cy + Math.sin(a) * Rc * 1.6;
      for (let j = 1; j <= 4; j++) { await T.move(page, x0 + Math.cos(b) * 45 * j, y0 + Math.sin(b) * 45 * j); await T.wait(page, 12); }   // R12: CDP moves land ~50 ms apart, so 45 px steps ≈ 900 px/s
      await T.up(page); await T.wait(page, 60);
    }
    const t3 = (await dashN(page)) - n0; report.T3 = t3;
    ok('D3 T3 10 fast flicks outside the ring, lifting each time → 10 dashes', t3 === 10, 'dashes=' + t3);
    // T4: one long inside → outside flick (keeps going, decelerates, stops) → exactly 1
    n0 = await dashN(page); await keepAlive(page);
    await T.down(page, cx, cy); await T.wait(page, 40);
    const st = [10, 14, 18, 22, 22, 20, 16, 12, 9, 7, 5, 3, 2, 1, 1];
    // R12: the dash fires on the lift, so this one is a long fast flick lifted while still moving (one touch = one dash)
    let x = cx; for (const s of st.slice(0, 6)) { x += s * 2; await T.move(page, x, cy + (x - cx) * 0.2); await T.wait(page, 12); }
    await T.up(page); await T.wait(page, 60);
    const t4 = (await dashN(page)) - n0; report.T4 = t4;
    ok('D4 T4 one inside → outside flick → exactly 1 dash', t4 === 1, 'dashes=' + t4);
    // T5: two flicks 0.1 s apart
    n0 = await dashN(page); await keepAlive(page);
    const flick = async (a) => { await T.down(page, cx, cy); await T.wait(page, 16); for (let j = 1; j <= 3; j++) { await T.move(page, cx + Math.cos(a) * Rc * 1.1 * j, cy + Math.sin(a) * Rc * 1.1 * j); await T.wait(page, 12); } await T.up(page); };
    await flick(0); await T.wait(page, 100); await flick(Math.PI);
    await T.wait(page, 60);
    const t5 = (await dashN(page)) - n0; report.T5 = t5;
    ok('D5 T5 two flicks 0.1 s apart → 2 dashes (no cooldown)', t5 === 2, 'dashes=' + t5);
    // D6: one source — the ring drawn on the canvas sits at the judging radius
    const d6 = await page.evaluate(() => { const F = window.__ff; const src = F.tune('drawStick.toString()'); return { ring: /stickR\(\)/.test(src), judge: /stickR\(\)/.test(F.tune('swipeCheck.toString()')) && /stickR\(\)/.test(F.tune('swipeRelease.toString()')), noCd: !/dashCd\s*>\s*0/.test(F.tune('tryDash.toString()')) }; });
    ok('D6 the drawn ring and the judge share stickR(); tryDash has no cooldown gate', d6.ring && d6.judge && d6.noCd, JSON.stringify(d6));
    // D7: the ring on screen — hold a finger, screenshot crop check that ring pixels are at R*s css from the touch
    await keepAlive(page);
    await T.down(page, cx, cy); await T.move(page, cx + 6, cy); await T.wait(page, 80);
    const ringPx = await page.evaluate(([cx, cy, Rc]) => {
      const c = document.querySelector('canvas'); const g = c.getContext('2d'); const r = c.getBoundingClientRect(); const k = c.width / r.width;
      let hit = 0, n = 0; for (let i = 0; i < 40; i += 2) { const a = i / 40 * Math.PI * 2, px = Math.round((cx + Math.cos(a) * Rc - r.left) * k), py = Math.round((cy + Math.sin(a) * Rc - r.top) * k); let best = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const d = g.getImageData(px + dx, py + dy, 1, 1).data; best = Math.max(best, d[0] + d[1] + d[2]); } n++; if (best > 330) hit++; }
      return { hit, n };
    }, [cx, cy, Rc]);
    await page.screenshot({ path: out + '/0_stick_ring.png' });
    await T.up(page);
    ok('D7 the guide ring is drawn where the judge draws the line (bright pixels at R on screen)', ringPx.hit >= ringPx.n * 0.7, JSON.stringify(ringPx));
  }


  const goTo = (p, kind, dy) => p.evaluate(([k, dy]) => { const F = window.__ff, o = F.OBJ.find(o => o.k === k && !o.used); F.H.x = o.x; F.H.y = o.y + dy; F.camSnap(); return { x: o.x, y: o.y, id: o.id, room: o.room }; }, [kind, dy]);
  const steps = (p, n, fn) => p.evaluate(([n, fn]) => { const F = window.__ff; const f = fn ? eval('(' + fn + ')') : null; for (let i = 0; i < n; i++) { if (F.EXPL.cur) F.explClose(); if (f) f(F); F.update(F.STEP); } }, [n, fn ? fn.toString() : null]);
  const rects = (p) => p.evaluate(() => { const r = (id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null; }; return { hor: r('hor'), hsl: r('hsl'), hpw: r('hpw'), hpb: r('hpb'), wv: r('wv'), mm: r('mm'), pause: r('pauseb') }; });
  const over = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

  // ================= H) ore on the battle HUD =================
  if (ONLY.includes('H')) {
    await fresh(page); await quiet(page);
    await page.evaluate(() => { const F = window.__ff; F.meta().ore = 36; F.G.oreRun = 0; });
    await page.waitForTimeout(150);
    const h1 = await page.evaluate(() => ({ t: document.getElementById('hor').innerText.replace(/\s+/g, ' ').trim(), vis: getComputedStyle(document.getElementById('hor')).display !== 'none', icon: !!document.querySelector('#hor .sp, #hor i, #hor span'), souls: document.getElementById('hsl').innerText.trim() }));
    ok('H1 the battle HUD always shows ore with an icon ("광석 36"), next to the souls', h1.vis && /광석\s*36/.test(h1.t) && h1.icon && h1.souls.length > 0, JSON.stringify(h1));
    await page.evaluate(() => { window.__ff.G.oreRun += 5; }); await page.waitForTimeout(80);
    const h2a = await page.evaluate(() => document.getElementById('hor').innerText.replace(/\s+/g, ' ').trim());
    await page.evaluate(() => { window.__ff.meta().ore = 64; }); await page.waitForTimeout(80);
    const h2b = await page.evaluate(() => document.getElementById('hor').innerText.replace(/\s+/g, ' ').trim());
    ok('H2 a pickup (run ore +5) and a bank change show at once (next frame)', /41/.test(h2a) && /69/.test(h2b), h2a + ' → ' + h2b);
    // smith purchase: 69 -> 19
    await goTo(page, 'smith', 8); await page.waitForTimeout(300);
    await page.evaluate(() => { const F = window.__ff; F.smithBuy(F.OBJ.find(o => o.k === 'smith'), 1); }); await page.waitForTimeout(80);
    const h3 = await page.evaluate(() => ({ t: document.getElementById('hor').innerText.replace(/\s+/g, ' ').trim(), have: window.__ff.oreHave(), run: window.__ff.G.oreRun, bank: window.__ff.meta().ore }));
    ok('H3 a smith purchase updates the HUD at once (69 → 19, run ore spent first)', /19/.test(h3.t) && h3.have === 19 && h3.run === 0, JSON.stringify(h3));
    await page.evaluate(() => { window.__ff.meta().ore = 36; }); await page.waitForTimeout(100);
    const r390 = await rects(page);
    await page.screenshot({ path: out + '/1_hud_ore.png' }); await grab(page, 'hud');
    const lay = (r) => ({ hp: !over(r.hor, r.hpb) && !over(r.hsl, r.hpb), wv: !over(r.hor, r.wv) && !over(r.hsl, r.wv), mm: !over(r.hor, r.mm) && !over(r.hsl, r.mm) && !over(r.hpw, r.mm), pw: !over(r.hor, r.hpw), ins: r.hor[2] <= 390 && r.hor[0] >= 0 });
    const l390 = lay(r390);
    await page.setViewportSize({ width: 320, height: 700 }); await page.waitForTimeout(250);
    const r320 = await rects(page); const l320 = lay(r320); l320.ins = r320.hor[2] <= 320 && r320.hor[0] >= 0;
    await page.screenshot({ path: out + '/1b_hud_ore_320.png' });
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
    ok('H4 no overlap with the HP bar, the wave line, the power line or the minimap — at 390 and at 320 wide', Object.values(l390).every(Boolean) && Object.values(l320).every(Boolean), JSON.stringify({ l390, l320, r390, r320 }));
  }

  // ================= S) the smith when ore is short =================
  if (ONLY.includes('S')) {
    await fresh(page); await quiet(page);
    await page.evaluate(() => { const F = window.__ff; F.meta().ore = 36; F.G.oreRun = 0; F.G.rr = {}; });
    await goTo(page, 'smith', 8); await page.waitForTimeout(400);
    const s1 = await page.evaluate(() => { const op = document.getElementById('op'); const sh = op.querySelector('.short'); return { on: op.classList.contains('on'), txt: op.innerText.replace(/\s+/g, ' ').trim(), btn: op.querySelectorAll('button').length, tap: [...op.querySelectorAll('*')].filter(e => getComputedStyle(e).pointerEvents !== 'none' || e.dataset.a).length, col: sh ? getComputedStyle(sh).color : '', base: getComputedStyle(op.children[0]).color }; });
    await page.screenshot({ path: out + '/2_smith_short.png' }); await grab(page, 'smith');
    ok('S1 ore 36 < 50: one short line "광석 50 필요 · 14 부족" (R20), 0 buttons, 0 tappable elements, the shortfall in its own colour', s1.on && s1.txt === '광석 50 필요 · 14 부족' && s1.btn === 0 && s1.tap === 0 && s1.col && s1.col !== s1.base, JSON.stringify(s1));
    // tapping where the buttons used to be does nothing; standing there 6 s buys nothing
    const box = await page.evaluate(() => { const b = document.getElementById('op').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.touchscreen.tap(box[0], box[1]); await page.waitForTimeout(6000);
    const s2 = await page.evaluate(() => ({ rr: Object.keys(window.__ff.G.rr), ore: window.__ff.oreHave(), used: window.__ff.OBJ.find(o => o.k === 'smith').used }));
    ok('S2 short of ore: no purchase by tap or by waiting (6 s), ore untouched', s2.rr.length === 0 && s2.ore === 36 && !s2.used, JSON.stringify(s2));
    // a pickup brings it to 50 -> the 3 choices and the countdown appear
    await page.evaluate(() => { window.__ff.G.oreRun += 14; }); await page.waitForTimeout(400);
    const s3 = await page.evaluate(() => { const op = document.getElementById('op'); return { txt: op.children[0].innerText, btn: [...op.querySelectorAll('button')].map(b => b.innerText) }; });
    await page.waitForTimeout(6500);
    const s4 = await page.evaluate(() => ({ rr: Object.keys(window.__ff.G.rr), ore: window.__ff.oreHave(), paused: window.__ff.G.paused, expl: !!window.__ff.EXPL.cur, st: window.__ff.G.state, ot: window.__ff.OBJ.find(o => o.k === 'smith').t, foc: window.__ff.G.focusT, near: window.__ff.WD.near && window.__ff.WD.near.s }));
    ok('S3 with 50 ore: 3 choices + "N초 뒤 자동"; the auto-buy still happens after 5 s (ore 50 → 0)', s3.btn.length === 3 && /초 뒤 자동/.test(s3.txt) && s4.rr.length === 1 && s4.ore === 0, JSON.stringify({ s3, s4 }));
  }

  // ================= L) the keeper reads the situation =================
  if (ONLY.includes('L')) {
    await fresh(page); await quiet(page);
    const l0 = await page.evaluate(() => ({ objLine: window.__ff.tune('typeof OBJ_LINE'), on: window.__ff.COMP.on }));
    ok('L1 the fixed object lines are gone (no OBJ_LINE table)', l0.objLine === 'undefined' && l0.on, JSON.stringify(l0));
    // smith, ore short
    await page.evaluate(() => { const F = window.__ff; F.meta().ore = 36; F.G.oreRun = 0; F.SAY.gap = 0; F.SAY.t = 0; const o = F.OBJ.find(o => o.k === 'smith'); F.H.x = o.x + 60; F.H.y = o.y + 40; F.camSnap(); });
    await steps(page, 90, (F) => { F.MSG.cur = null; F.MSG.q.length = 0; F.COMP.bub.t = 0; });
    const l2 = await page.evaluate(() => window.__ff.SAY.log.map(x => x.k + ':' + x.s));
    ok('L2 R22 near the smith with 36 ore: a "short" line (one of 20) that says 14 and the smith — never a "go" line toward it', l2.some(s => /^smithx:/.test(s) && /14개/.test(s) && /대장장이/.test(s)) && !l2.some(s => /^smith:/.test(s) || (/대장장이/.test(s) && /가자/.test(s))), JSON.stringify(l2));
    // smith, ore enough (a new run so the smith is not "already talked about")
    await fresh(page); await quiet(page);
    await page.evaluate(() => { const F = window.__ff; F.meta().ore = 50; F.G.oreRun = 0; F.SAY.gap = 0; F.SAY.t = 0; const o = F.OBJ.find(o => o.k === 'smith'); F.H.x = o.x + 60; F.H.y = o.y + 40; F.camSnap(); });
    await steps(page, 90, (F) => { F.MSG.cur = null; F.MSG.q.length = 0; F.COMP.bub.t = 0; });
    const l3 = await page.evaluate(() => ({ s: window.__ff.SAY.log.map(x => x.k + ':' + x.s), pins: window.__ff.AI.pins.map(p => p.label) }));
    ok('L3 R22 with 50 ore: a "go to the smith" line (one of 20) that says 50 + a pin on the smith', l3.s.some(s => /^smith:/.test(s) && /50/.test(s) && /대장장이/.test(s)) && l3.pins.includes('대장장이'), JSON.stringify(l3));
    // HP 32% with a fountain near
    const l4 = await page.evaluate(() => {
      const F = window.__ff; const o = F.OBJ.find(o => o.k === 'fountain'); F.H.x = o.x + 70; F.H.y = o.y + 30; F.camSnap();
      for (let i = 0; i < 5; i++) F.update(F.STEP);
      F.H.hp = Math.round(F.H.mhp * 0.32); F.SAY.gap = 0; F.SAY.t = 0; F.SAY.lastK = '';
      for (let i = 0; i < 60; i++) { F.MSG.cur = null; F.MSG.q.length = 0; F.H.hp = Math.round(F.H.mhp * 0.32); F.update(F.STEP); }
      return { s: F.SAY.log.map(x => x.k + ':' + x.s), pins: F.AI.pins.map(p => p.label) };
    });
    ok('L4 R22 HP 32% with a fountain nearby: a fountain line (one of 20) that says 32% and 샘 + a pin on the fountain', l4.s.some(s => /^hpf:/.test(s) && /32%/.test(s) && /샘/.test(s)) && l4.pins.includes('버프 샘'), JSON.stringify(l4));
    // surrounded
    const l5 = await page.evaluate(() => {
      const F = window.__ff, H = F.H; F.H.hp = F.H.mhp; F.SAY.gap = 0; F.SAY.t = 0; F.SAY.lastK = '';
      const pos = [[-30, -20], [30, -20], [-30, 20], [30, 20], [0, -34]], es = [];
      for (const p of pos) { const e = F.spawnEnemy(0, H.x + p[0], H.y + p[1], 0); e.st = 1; e.hp = e.mhp = 1e6; es.push(e); }
      for (let i = 0; i < 40; i++) { F.MSG.cur = null; F.MSG.q.length = 0; F.H.hp = F.H.mhp; F.update(F.STEP); if (F.FT.mobs) break; }
      const r = { s: F.SAY.log.map(x => x.k + ':' + x.s), taunted: es.filter(e => e.tauntT > 0).length, mobs: F.FT.mobs };
      for (const e of F.ENEMIES) e.on = false; return r;
    });
    ok('L5 R22 surrounded from all sides: a "surrounded, I pull them" line (one of 20) — and three of them really chase the keeper', l5.s.some(s => /^mob:/.test(s)) && l5.taunted >= 3 && l5.mobs === 1, JSON.stringify(l5));
    // the rules over a long, busy stretch: 12 s per line, never twice in a row, one bubble at a time, Korean only
    const l6 = await page.evaluate(() => {
      const F = window.__ff, G = F.G; F.meta().tutDone = true; F.start(true); F.god(true);
      let both = 0, maxCur = 0;
      for (let i = 0; i < 60 * 150; i++) {
        if (F.EXPL.cur) F.explClose(); if (F.ASK.cur) F.askAnswer(0);
        if (i % 6 === 0) { let ne = null, nd = 1e9; for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const d = Math.hypot(e.x - F.H.x, e.y - F.H.y); if (d < nd) { nd = d; ne = e; } } let mx = 0, my = 0; if (G.travel) { const g = F.routeGoal(); if (g) { mx = g.x - F.H.x; my = g.y - F.H.y; } } else if (ne && nd > 20) { mx = ne.x - F.H.x; my = ne.y - F.H.y; } const l = Math.hypot(mx, my); F.input.mx = l ? mx / l : 0; F.input.my = l ? my / l : 0; if (F.SLOT.mom > 0) F.trySpin(); }
        F.update(F.STEP);
        if (F.MSG.cur && F.MSG.cur.k === 'bub' && F.G.banner.t < 1) both++;
        if (G.state !== 1 && G.state !== 10) break;
      }
      const L = F.SAY.log; let rep = 0, near = 0;
      for (let i = 1; i < L.length; i++) { if (L[i].k === L[i - 1].k || L[i].s === L[i - 1].s) rep++; for (let j = 0; j < i; j++) if (L[j].s === L[i].s && L[i].t - L[j].t < 12) near++; }
      return { n: L.length, rep, near, latin: L.filter(x => /[A-Za-z]/.test(x.s)).length, keys: [...new Set(L.map(x => x.k))].join(','), wave: G.wave, sample: L.slice(0, 12).map(x => x.t + ' ' + x.s) };
    });
    report.lines = { n: l6.n, keys: l6.keys };
    ok('L6 150 s of a real run: lines read the fight (several kinds), no line twice in a row, none repeated within 12 s, Latin 0', l6.n >= 5 && l6.rep === 0 && l6.near === 0 && l6.latin === 0 && l6.keys.split(',').length >= 4, JSON.stringify(l6));
  }

  // ================= K) the keeper is rescued =================
  if (ONLY.includes('K')) {
    const p2 = await newPage(browser, 2);
    await p2.evaluate(() => { const F = window.__ff; F.KEEP.testOff = true; F.meta().keeper = 0; F.meta().keeperHint = 0; });
    await fresh(p2); await quiet(p2);
    const k1 = await p2.evaluate(() => {
      const F = window.__ff, H = F.H; F.god(true); F.PARTY.tauntCd = 0; F.ASK.cd = 0;
      const el = F.spawnEnemy(5, H.x + 40, H.y - 30, 0); if (el) el.st = 1;
      for (let i = 0; i < 4; i++) { const e = F.spawnEnemy(0, H.x + 30 * (i & 1 ? 1 : -1), H.y + 20 * (i & 2 ? 1 : -1), 0); if (e) e.st = 1; }
      let bubs = 0;
      for (let i = 0; i < 60 * 15; i++) { H.hp = H.mhp * 0.4; F.update(F.STEP); if (F.MSG.cur && F.MSG.cur.k === 'bub') bubs++; if (F.ASK.cur) break; }
      const r = { on: F.COMP.on, bubs, ask: !!F.ASK.cur, taunts: F.PARTY.taunts, say: window.FateAI.act({ cmd: 'say', text: '안녕' }), says: F.SAY.log.length };
      for (const e of F.ENEMIES) e.on = false; F.god(true); return r;
    });
    ok('K1 a run starts alone: in 15 s of a fight with low HP and an elite — no keeper, no line, no taunt, no question; FateAI say refused', !k1.on && k1.bubs === 0 && !k1.ask && k1.taunts === 0 && k1.says === 0 && k1.say.ok === false, JSON.stringify(k1));
    await clearWave(p2); await walkOn(p2, -1); await clearWave(p2);
    const k2 = await p2.evaluate(() => { const F = window.__ff; const c = F.KEEP.cage; return { cage: !!c, room: c && F.RT.rooms[c.room].kind, tier: c && F.RT.rooms[c.room].tier, pin: F.AI.pins.filter(p => p.keep).map(p => p.label), hint: F.KEEP.hintTxt || '', travel: F.G.travel, scouts: F.PARTY.scouts, on: F.COMP.on, kh: F.meta().keeperHint, hd: F.KEEP.hintDone, st: F.KEEP.st, testOff: F.KEEP.testOff, tj: F.KEEP.testJoin }; });
    ok('K2 a new save: the caged keeper waits in the fork room (2nd room); when the camp opens a pin + minimap ring mark it, one guiding line (first run), no scouting', k2.cage && k2.room === 'fork' && k2.tier === 1 && k2.pin.includes('갇힌 등불지기') && /등불지기/.test(k2.hint) && k2.scouts === 0 && !k2.on, JSON.stringify(k2));
    await p2.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; });
    await walkOn(p2, -1);
    const k3a = await p2.evaluate(() => {
      const F = window.__ff, o = F.KEEP.cage; F.H.x = o.x + 50; F.H.y = o.y + 40; F.camSnap();
      for (let i = 0; i < 10; i++) F.update(F.STEP);
      const g = F.ENEMIES.filter(e => e.on && e.cage === o.id).length;
      F.H.x = o.x; F.H.y = o.y + 2;
      let t = 0; for (let i = 0; i < 60 * 3 && !F.COMP.on; i++) { F.H.hp = F.H.mhp; F.H.x = o.x; F.H.y = o.y + 2; F.update(F.STEP); t += F.STEP; }
      return { cur: F.RT.cur, room: o.room, ot: o.t, used: o.used, kst: F.KEEP.st, same: F.KEEP.cage === o, guards: g, on: F.COMP.on, t: +t.toFixed(2), how: F.KEEP.how, res: o.res, banner: F.MSG.hist ? F.MSG.hist.slice(-4).map(m => m.s).join('|') : '', bond: F.meta().keeper, scene: F.KEEP.sceneT };
    });
    await p2.waitForFunction(() => document.body.innerText.includes('등불지기 합류'), null, { timeout: 4000 }).catch(() => {});
    await p2.waitForTimeout(150);
    await p2.screenshot({ path: out + '/3_keeper_join.png' }); await grab(p2, 'join');
    const k3b = await p2.evaluate(() => ({ ban: document.body.innerText.includes('등불지기 합류') }));
    await p2.waitForFunction(() => /길을 밝힐게/.test(document.getElementById('cbub').innerText), null, { timeout: 6000 }).catch(() => {});
    k3b.bub = await p2.evaluate(() => document.getElementById('cbub').innerText);
    await p2.screenshot({ path: out + '/3b_keeper_join_line.png' });
    ok('K3 coming close wakes 2 guardians; standing on the cage 2 s picks the lock → the join scene (light, the line, the name "등불지기 합류") and the bond is saved', k3a.guards === 2 && k3a.on && k3a.how === 'rescue' && k3a.res === 'lock' && k3a.t >= 1.9 && k3a.t < 2.6 && k3a.bond === 1 && k3b.ban && /길을 밝힐게/.test(k3b.bub), JSON.stringify({ k3a, k3b }));
    // after the rescue the R10-3 actions are back (a taunt on an elite)
    const k4 = await p2.evaluate(() => { const F = window.__ff, H = F.H; for (let i = 0; i < 120; i++) F.update(F.STEP); for (const x of F.ENEMIES) x.on = false; F.PARTY.tauntT = 0; F.PARTY.tauntE = null; const n0 = F.PARTY.taunts; F.PARTY.tauntCd = 0; const e = F.spawnEnemy(5, H.x + 40, H.y - 20, 0); e.st = 1; for (let i = 0; i < 30; i++) F.update(F.STEP); const r = { taunts: F.PARTY.taunts - n0, t: e.tauntT > 0 || F.PARTY.tauntE === e }; for (const x of F.ENEMIES) x.on = false; return r; });
    ok('K4 after the rescue the R10-3 keeper is back (it taunts an elite)', k4.taunts >= 1 && k4.t, JSON.stringify(k4));
    // the other way: beating both guardians frees it
    await p2.evaluate(() => { const F = window.__ff; F.meta().keeper = 0; });
    await fresh(p2); await quiet(p2);
    await clearWave(p2); await walkOn(p2, -1); await clearWave(p2); await walkOn(p2, -1);
    const k5 = await p2.evaluate(() => {
      const F = window.__ff, o = F.KEEP.cage; F.H.x = o.x + 60; F.H.y = o.y + 50; F.camSnap();
      for (let i = 0; i < 50; i++) F.update(F.STEP);
      const gs = F.ENEMIES.filter(e => e.on && e.cage === o.id);
      for (const e of gs) F.tune('damageEnemy')(e, 1e6, false, 0, 0, false);
      for (let i = 0; i < 240 && !F.COMP.on; i++) F.update(F.STEP);
      const dbg = { slow: F.G.slowT, hs: F.G.hitstop, foc: F.G.focusT };
      return { guards: gs.length, on: F.COMP.on, res: o.res, dbg };
    });
    ok('K5 or beat its two guardians → it is freed and joins', k5.guards === 2 && k5.on && k5.res === 'guards', JSON.stringify(k5));
    // a bonded save: alone at first, the reunion in the camp a few seconds in, no cage
    await fresh(p2); await quiet(p2);
    const k6 = await p2.evaluate(() => { const F = window.__ff; const r0 = { on: F.COMP.on, cage: F.OBJ.some(o => o.k === 'cage') }; let t = 0; for (let i = 0; i < 60 * 6 && !F.COMP.on; i++) { F.update(F.STEP); t += F.STEP; } return { r0, on: F.COMP.on, how: F.KEEP.how, t: +t.toFixed(1), wave: F.G.wave, room: F.RT.cur, say: F.SAY.log.map(x => x.k + ':' + x.s) }; });
    ok('K6 a bonded save also starts alone; the keeper catches up in the camp (~3.5 s, a reunion line from its bank) and there is no cage', !k6.r0.on && !k6.r0.cage && k6.on && k6.how === 'reunion' && k6.t > 3 && k6.t < 5 && k6.room === 0 && k6.say.some(s => /^join:/.test(s)), JSON.stringify(k6));
    ok('K7 no console errors (rescue page)', p2._errs.length === 0, p2._errs.slice(0, 3).join(' | '));
    await p2.context().close();
  }

  // ================= C) the keeper fights =================
  if (ONLY.includes('C')) {
    await fresh(page); await quiet(page);
    // C1 intercept: the hero faces right, a foe comes from behind
    const c1 = await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G; F.god(true); F.FT.zoneCd = 99;
      F.input.mx = 1; F.input.my = 0; for (let i = 0; i < 6; i++) F.update(F.STEP); F.input.mx = 0;
      const d0 = G.dmg[3];
      const e = F.spawnEnemy(0, H.x - 40, H.y, 0); e.st = 1; e.hp = e.mhp = 1e6;
      let between = 0, t = 0;
      for (let i = 0; i < 60 * 3; i++) { F.update(F.STEP); t++; if (F.FT.icptE === e && F.COMP.x < H.x && F.COMP.x > e.x - 4) between++; }
      const r = { icpt: F.FT.icpt, between, dmg: Math.round(G.dmg[3] - d0), say: F.SAY.log.map(x => x.k + ':' + x.s) };
      e.on = false; return r;
    });
    ok('C1 a foe on the hero\'s back: the keeper moves between them and hits it for real ("뒤는 내가 막을게")', c1.icpt === 1 && c1.between > 60 && c1.dmg > 0 && c1.say.some(s => /^icpt:/.test(s)), JSON.stringify(c1));
    // C2 does it cut the hits? same set-up, intercept on vs off, 3 trials each
    const c2 = await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G;
      const trial = (off) => {
        F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
        F.KEEP.noIcpt = off; F.FT.zoneCd = 999; F.PARTY.tauntCd = 999; F.ASK.cd = 999;
        F.input.mx = 1; for (let i = 0; i < 6; i++) F.update(F.STEP); F.input.mx = 0;
        const front = F.spawnEnemy(0, H.x + 26, H.y, 0); front.st = 1; front.hp = front.mhp = 1e7; front.spd = 0;   // a target in front that never swings
        let h0 = G.hitN | 0, back = 0; const mine = new Set([front]);
        for (let i = 0; i < 60 * 20; i++) {
          if (i % 150 === 0) { const e = F.spawnEnemy(i % 300 ? 0 : 1, H.x - 70, H.y + (i % 450 ? -14 : 14), 0); if (e) { e.st = 1; e.hp = e.mhp = 120; mine.add(e); } back++; }
          for (const e of F.ENEMIES) if (e.on && !mine.has(e)) e.on = false;    // only this set-up's foes (no wave spawns)
          G.spawnT = 99; G.qIdx = G.qLen; G.waveSp = G.waveN;
          front.cd = 999; front.x = H.x + 26; front.y = H.y; H.mvx = 1; H.mvy = 0; H.face = 1; F.update(F.STEP);
        }
        const r = (G.hitN | 0) - h0; F.KEEP.noIcpt = false; return r;
      };
      const on = [], off = [];
      for (let k = 0; k < 3; k++) { on.push(trial(false)); off.push(trial(true)); }
      return { on, off, sumOn: on.reduce((a, b) => a + b, 0), sumOff: off.reduce((a, b) => a + b, 0) };
    });
    report.intercept = c2;
    ok('C2 intercepts really cut the hits: 20 s, a foe from behind every 2.5 s, 3 trials each — fewer hits with the keeper intercepting', c2.sumOn < c2.sumOff * 0.8, JSON.stringify(c2));
    // C3 an elite's heavy blow on the hero is cut
    const c3 = await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G; F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN; F.PARTY.tauntCd = 999; F.FT.zoneCd = 999;
      const e = F.spawnEnemy(5, H.x + 18, H.y, 0); e.st = 1; e.hp = e.mhp = 1e7;
      const hp0 = H.hp; let cut = 0, landed = 0, tries = 0;
      for (let i = 0; i < 60 * 30; i++) {
        const st0 = e.st; F.update(F.STEP);
        if (st0 !== 2 && e.st === 2) tries++;
        if (e.st === 2 && e.struck && !e._c) { e._c = 1; landed++; } if (e.st !== 2) e._c = 0;
      }
      const r = { tries, intr: F.FT.intr, landed, say: F.SAY.log.filter(x => x.k === 'intr').length }; e.on = false; return r;
    });
    report.interrupt = c3;
    ok('C3 an elite winding up a heavy blow on the hero is cut (taunt + knockback, the swing never lands); counted', c3.intr >= 3 && c3.say >= 1, JSON.stringify(c3));
    // C4 the light zone: attack speed and crit inside vs outside
    const c4 = await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G; F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN; F.PARTY.tauntCd = 999; F.FT.zoneCd = 999; F.KEEP.noIcpt = true;
      const e = F.spawnEnemy(4, H.x + 20, H.y - 4, 0); e.st = 1; e.hp = e.mhp = 1e8; e.spd = 0; e.def = Object.assign({}, e.def, { atkCd: 999 }); e.cd = 999;
      const run = (sec) => { const a = F.FT.swIn + F.FT.swOut; for (let i = 0; i < 60 * sec; i++) { e.cd = 999; e.x = H.x + 20; e.y = H.y - 4; F.update(F.STEP); } return F.FT.swIn + F.FT.swOut - a; };
      run(1);
      const out = run(10); const critOut = F.tune('critChance()');
      F.FT.zone = { x: H.x, y: H.y, r: 30, t: 999 }; const inn = run(10); const critIn = F.tune('critChance()');
      F.FT.zone = null; F.KEEP.noIcpt = false; e.on = false;
      return { out: +(out / 10).toFixed(2), in: +(inn / 10).toFixed(2), ratio: +(inn / out).toFixed(2), critOut: +critOut.toFixed(2), critIn: +critIn.toFixed(2) };
    });
    report.light = c4;
    ok('C4 the light zone: attacks per second inside vs outside (≥ ×1.3) and crit +15%p', c4.ratio >= 1.3 && Math.abs(c4.critIn - c4.critOut - 0.15) < 0.001, JSON.stringify(c4));
    // C5 the curse is lifted for a while
    const c5 = await page.evaluate(() => {
      const F = window.__ff, G = F.G; F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
      G.curseW = G.wave + 2; const before = F.cursed() ? 'x' : '-'; F.FT.cleanCd = 0; F.update(F.STEP);
      const r = { cleanT: +F.FT.cleanT.toFixed(1), cursed: F.cursed(), taken: F.rrTaken() };
      for (let i = 0; i < 60 * 7; i++) F.update(F.STEP);
      r.after = F.cursed(); r.say = F.SAY.log.filter(x => x.k === 'clean').map(x => x.s); G.curseW = 0; return r;
    });
    ok('C5 cursed: the keeper lifts the curse for 6 s (no +25% damage taken), then it comes back', c5.cleanT > 5 && c5.cursed === false && c5.taken === 1 && c5.after === true && c5.say.length === 1, JSON.stringify(c5));
    // C6 the torch puzzle: the hero lights one, the keeper lights another
    const c6 = await page.evaluate(() => {
      const F = window.__ff, H = F.H; F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnT = 99; F.G.waveSp = F.G.waveN;
      const ts = F.OBJ.filter(o => o.k === 'torch'); H.x = ts[0].x; H.y = ts[0].y + 30; F.camSnap(); for (let i = 0; i < 5; i++) F.update(F.STEP);
      F.COMP.x = H.x; F.COMP.y = H.y; F.torchLight(ts[0]);
      let t = 0; for (let i = 0; i < 60 * 6 && F.WD.torch.lit < 2; i++) { F.update(F.STEP); t += F.STEP; }
      return { lit: F.WD.torch.lit, byKeeper: F.FT.torchLit, t: +t.toFixed(1), say: F.SAY.log.filter(x => x.k === 'torch').map(x => x.s) };
    });
    ok('C6 torch puzzle: after the hero lights one, the keeper flies to another and lights it', c6.lit === 2 && c6.byKeeper === 1 && c6.say.length === 1, JSON.stringify(c6));
    // C7 a sealed chest: one guardian bound
    const c7 = await page.evaluate(() => {
      const F = window.__ff, H = F.H; F.start(true); F.god(true); for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnT = 99; F.G.waveSp = F.G.waveN;
      const o = F.OBJ.find(o => o.k === 'chest'); H.x = o.x; H.y = o.y + 40; F.camSnap(); for (let i = 0; i < 5; i++) F.update(F.STEP);
      H.y = o.y + 6; for (let i = 0; i < 3; i++) F.update(F.STEP);
      const gs = F.ENEMIES.filter(e => e.on && e.chest === o.id), b = gs.find(e => e.bound); const x0 = b ? b.x : 0, y0 = b ? b.y : 0;
      for (let i = 0; i < 60 * 3; i++) F.update(F.STEP);
      return { guards: gs.length, bound: gs.filter(e => e.bound).length, moved: b ? Math.round(Math.hypot(b.x - x0, b.y - y0)) : -1, stun: b ? +b.stunT.toFixed(1) : 0, binds: F.FT.binds };
    });
    ok('C7 a sealed chest: one of its three guardians is bound in light (stays put for 7 s)', c7.guards === 3 && c7.bound === 1 && c7.moved <= 3 && c7.stun > 3, JSON.stringify(c7));
    // screenshot: an intercept with the light zone up
    await page.evaluate(() => {
      const F = window.__ff, H = F.H, G = F.G; F.start(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
      F.input.mx = 1; for (let i = 0; i < 6; i++) F.update(F.STEP); F.input.mx = 0;
      for (let k = 0; k < 2; k++) { const e = F.spawnEnemy(0, H.x + 26, H.y - 10 + k * 20, 0); e.st = 1; e.hp = e.mhp = 1e6; }
      const b = F.spawnEnemy(1, H.x - 34, H.y + 4, 0); b.st = 1; b.hp = b.mhp = 1e6;
      F.FT.zoneCd = 0; for (let i = 0; i < 70; i++) { F.H.iT = 1; F.update(F.STEP); } F.H.hp = F.H.mhp;
      F.HINT.cur = null; F.HINT.q.length = 0;
    });
    await quiet(page); await page.evaluate(() => { window.__ff.H.iT = 3; }); await page.waitForTimeout(120);
    const c8 = await page.evaluate(() => ({ zone: !!window.__ff.FT.zone, icpt: !!window.__ff.FT.icptE }));
    await page.screenshot({ path: out + '/4_intercept_light.png' }); await grab(page, 'fight');
    ok('C8 screenshot state: an intercept and the light zone at once', c8.zone && c8.icpt, JSON.stringify(c8));
    await page.evaluate(() => { for (const e of window.__ff.ENEMIES) e.on = false; });
  }

  console.log('REPORT ' + JSON.stringify(report));
  const errs = page._errs; ok('Z console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  ok('Z latin letters on screen 0', latin.length === 0, latin.join(' '));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

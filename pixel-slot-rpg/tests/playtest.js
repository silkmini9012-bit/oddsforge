// Real-time 390x844 (DPR2) bot playtest: fps + errors over ~90 s, plus the 4 review screenshots.
// Usage: node tests/playtest.js [seconds] [outDir]
const { chromium } = require('playwright');
const path = require('path');
const secs = +process.argv[2] || 90;
const out = process.argv[3] || path.resolve(__dirname, '..', 'screenshots');
const BOT = () => {
  const F = window.__ff, G = F.G, H = F.H, I = F.input;
  I.bot = true; I.bx = 0; I.by = 0;
  window.__botTick = setInterval(() => {
    if (G.piece) F.placePiece(-1, false);
    if (G.pick) F.fatePick(H.hp < H.mhp * 0.4 ? 2 : 0, false);
    if (G.state === 9 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) F.eventChoose(G.ev.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : G.ev.id === 'altar' ? 2 : (G.ev.spins ? 9 : 0), false);
    if (G.state !== 1) return;
    let fx = 0, fy = 0, near = 1e9;
    for (const e of F.ENEMIES) {
      if (!e.on || e.st === 4) continue;
      const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; near = Math.min(near, d);
      const want = e.def.boss ? 60 : e.def.elite ? 40 : 26;
      if (d < want) { fx += dx / d * (want - d) / want * 3; fy += dy / d * (want - d) / want * 3; } else if (d < 90) { fx -= dx / d * 0.25; fy -= dy / d * 0.25; }
    }
    for (const o of F.ORBS) { if (!o.on) continue; const dx = o.x - H.x, dy = o.y - H.y, d = Math.hypot(dx, dy) || 1; if (d < 70) { fx += dx / d * 0.6; fy += dy / d * 0.6; } }
    fx += ((F.AR.x0 + F.AR.x1) / 2 - H.x) / 120; fy += ((F.AR.y0 + F.AR.y1) / 2 + 10 - H.y) / 160;
    const l = Math.hypot(fx, fy); I.bx = l > 0.15 ? fx / l : 0; I.by = l > 0.15 ? fy / l : 0;
    if (F.SLOT.mom > 0 && !(G.state === 1 && H.charges === 2 && !H.evolved && window.__holdEvo)) F.trySpin();
    if (near < 12 && H.dashCd <= 0) F.tryDash();
  }, 50);
};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + '/r2_1_title.png' });
  await page.touchscreen.tap(195, 560); // first tap: sound on + start (real touch)
  await page.waitForTimeout(300);
  await page.evaluate(BOT);
  const fps = []; let shotW3 = false, minFps = 999; const t0 = Date.now();
  const frameTimes = await page.evaluate(() => { window.__ft = []; let last = performance.now(); (function f(t) { window.__ft.push(t - last); last = t; if (window.__ft.length > 20000) window.__ft.shift(); requestAnimationFrame(f); })(last); return true; });
  while ((Date.now() - t0) / 1000 < secs) {
    await page.waitForTimeout(1000);
    const s = await page.evaluate(() => { const G = window.__ff.G, H = window.__ff.H; let e = 0; for (const x of window.__ff.ENEMIES) if (x.on && x.st !== 4) e++; return { fps: Math.round(window.__ff.fps()), st: G.state, wave: G.wave, e, hp: Math.round(H.hp), kills: G.kills, cls: H.cls }; });
    fps.push(s.fps); minFps = Math.min(minFps, s.fps);
    if (s.st === 3 || s.st === 7) { await page.waitForTimeout(1200); await page.evaluate(() => { const F = window.__ff; if (F.G.state === 7) F.doExtract(); }); await page.waitForTimeout(1200); await page.click('[data-a=toforge]').catch(() => { }); await page.waitForTimeout(400); await page.click('[data-a=go]').catch(() => { }); }
    if (!shotW3 && s.st === 1 && s.wave === 3 && s.e >= 9) { await page.screenshot({ path: out + '/r2_2_wave3.png' }); shotW3 = true; console.log('wave3 shot', JSON.stringify(s)); }
  }
  const ft = await page.evaluate(() => { const a = window.__ft.slice(5); a.sort((x, y) => x - y); const avg = a.reduce((p, c) => p + c, 0) / a.length; return { n: a.length, avg: +avg.toFixed(2), p95: +a[Math.floor(a.length * 0.95)].toFixed(2), p99: +a[Math.floor(a.length * 0.99)].toFixed(2), over20: a.filter(x => x > 20).length }; });
  const end = await page.evaluate(() => { const G = window.__ff.G, H = window.__ff.H; return { state: G.state, wave: G.wave, kills: G.kills, gold: G.gold, cls: H.cls, hp: Math.round(H.hp), triples: G.stats.triples }; });
  console.log('PLAYTEST ' + secs + 's: fps avg ' + (fps.reduce((a, b) => a + b, 0) / fps.length).toFixed(1) + ' min ' + minFps + ' | frame ms ' + JSON.stringify(ft) + ' | end ' + JSON.stringify(end) + ' | errors ' + errs.length + (errs.length ? ' ' + errs.slice(0, 5).join(' | ') : ''));
  // evolution cut-in (force the next spin to be a SWORD triple while 2 charges are banked)
  await page.evaluate(() => { clearInterval(window.__botTick); const F = window.__ff; F.god(true); if (F.G.state !== 1) F.start(); F.H.evolved = false; F.H.cls = 'wanderer'; F.H.def = { ...F.H.def }; });
  await page.evaluate(() => { const F = window.__ff; F.start(); F.god(true); F.H.charges = 2; F.SLOT.pity = 4; F.SLOT.mom = 3; F.spawnMany(10); });
  await page.waitForTimeout(800);
  await page.evaluate(() => { const F = window.__ff; F.SLOT.forceSym = 0; F.trySpin(); });
  await page.waitForFunction(() => window.__ff.G.state === 4 && window.__ff.G.evo.t > 0.55, null, { timeout: 5000 });
  await page.screenshot({ path: out + '/r2_3_evolve.png' });
  const evo = await page.evaluate(() => window.__ff.G.evo.cls);
  // boss fight: jump to wave 12
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const F = window.__ff; for (const e of F.ENEMIES) e.on = false; F.startWave(12); F.G.state = 1; F.G.spawnT = 0; F.H.x = (F.AR.x0 + F.AR.x1) / 2; F.H.y = F.AR.y1 - 20; });
  await page.evaluate(() => { const F = window.__ff, I = F.input; I.bot = true; window.__holdEvo = false; });
  await page.evaluate(BOT);
  await page.waitForTimeout(7000);
  await page.evaluate(() => { const b = window.__ff.G.bossRef; if (b) b.hp = Math.min(b.hp, b.mhp * 0.48); });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: out + '/r2_4_boss.png' });
  const boss = await page.evaluate(() => { const b = window.__ff.G.bossRef; return b ? { hp: Math.round(b.hp), mhp: b.mhp, ph: b.ph } : null; });
  console.log('evolved to', evo, '| boss', JSON.stringify(boss), '| total errors', errs.length);
  await browser.close();
})();

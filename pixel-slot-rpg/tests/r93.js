// R9-3: FateAI.read().camera follows the real camera (world coords, same space as hero);
// hint + toast shown together never overlap (toast drops 56px below the hint). 390x844 DPR 2.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r9');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  await page.evaluate(() => { const F = window.__ff; F.meta().stats.runs = 3; F.start(); F.god(true); });
  await page.waitForTimeout(600);
  const quiet = () => page.evaluate(() => { const F = window.__ff; F.tfSkip(); F.TF.q.length = 0; F.H.evolved = true; F.COMP.bub.t = 0; for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.waveT = 0; });

  // 1) camera snapshot before / after moving the hero across the camp (R10-2: the world is the route; stay inside the room)
  await quiet();
  const snap = () => page.evaluate(() => { const F = window.__ff, r = FateAI.read(); return { cam: r.camera, hero: { x: r.hero.x, y: r.hero.y }, real: { x: Math.round(F.CAM.x), y: Math.round(F.CAM.y), w: F.BVIEW.bw, h: F.BVIEW.bh } }; });
  await page.evaluate(() => { const F = window.__ff; const r = F.RT.rooms[0]; F.H.x = r.wx0 + 8; F.H.y = r.wy1 - 8; F.camSnap(); });
  await page.waitForTimeout(300);
  const a = await snap();
  await page.evaluate(() => { const F = window.__ff; const r = F.RT.rooms[0]; F.H.x = r.wx1 - 8; F.H.y = r.wy0 + 8; });
  await page.waitForTimeout(900);   // camera lag 0.12 s -> settled
  const b = await snap();
  console.log('[console] before', JSON.stringify(a));
  console.log('[console] after ', JSON.stringify(b));
  const inView = s => s.hero.x >= s.cam.x && s.hero.x <= s.cam.x + s.cam.w && s.hero.y >= s.cam.y && s.hero.y <= s.cam.y + s.cam.h;
  ok('C1 read().camera equals the live camera (world top-left + view size), before and after', JSON.stringify(a.cam) === JSON.stringify(a.real) && JSON.stringify(b.cam) === JSON.stringify(b.real));
  ok('C2 camera moves with the hero (dx/dy match the hero move direction, clamped to the world)', b.cam.x - a.cam.x > 100 && a.cam.y - b.cam.y > 150, 'cam d=(' + (b.cam.x - a.cam.x) + ',' + (b.cam.y - a.cam.y) + ') hero moved corner to corner of the camp');
  ok('C3 camera and hero share one coordinate space (hero inside camera rect both times)', inView(a) && inView(b));

  // 2) hint + toast together
  await page.evaluate(() => { const F = window.__ff; F.HINT.q.length = 0; F.HINT.cur = '웨이브가 끝나면 전장의 전리품이 자동으로 모입니다'; F.HINT.t = 3; F.HINT.id++;   /* R10: the channel never shows both on its own; force the overlap case */ const T = F.G.toast; T.s = '도감 등록 · 고대 비석'; T.col = 'c'; T.t = 0; T.id = (T.id | 0) + 1; });
  await page.waitForTimeout(250);
  const lay = await page.evaluate(() => { const h = document.querySelector('#hint div').getBoundingClientRect(), t = document.getElementById('toast').getBoundingClientRect(), hs = getComputedStyle(document.getElementById('hint')).display, ts = getComputedStyle(document.getElementById('toast')).display; return { hint: [Math.round(h.top), Math.round(h.bottom)], toast: [Math.round(t.top), Math.round(t.bottom)], hs, ts }; });
  await page.screenshot({ path: out + '/14_hint_toast.png' });
  ok('T1 hint and toast both visible and not overlapping (toast top >= hint top + 56)', lay.hs !== 'none' && lay.ts !== 'none' && lay.toast[0] >= lay.hint[1] && lay.toast[0] >= lay.hint[0] + 56, JSON.stringify(lay));
  await page.waitForTimeout(3500);
  await page.evaluate(() => (() => { const T = window.__ff.G.toast; T.s = '광석 +5 수령'; T.col = 'y'; T.t = 0; T.id = (T.id | 0) + 1; })());
  await page.waitForTimeout(200);
  const solo = await page.evaluate(() => document.getElementById('toast').style.top);
  ok('T2 toast alone returns to its normal spot', solo === '', 'inline top="' + solo + '"');

  // 3) 40 enemies @ 60 fps, Latin, console
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(40); for (const e of F.ENEMIES) if (e.on) { e.hp = e.mhp = 1e9; } });
  await page.waitForTimeout(2500);
  const fps = await page.evaluate(() => window.__ff.fps());
  ok('F1 40 enemies hold 60 fps', fps >= 57, fps.toFixed(1));
  const txt = await page.evaluate(() => document.body.innerText);
  const lat = txt.match(/[A-Za-z]+/g);
  ok('L1 no Latin text on screen', !lat, lat ? lat.slice(0, 5).join('/') : '');
  ok('E1 console errors 0', errs.length === 0, errs.slice(0, 2).join(' | '));
  await browser.close();
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();

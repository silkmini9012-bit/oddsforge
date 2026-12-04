// R8 screenshots + checks at 390x844 DPR 2: normal battle / triple / wave-break choice / loot cards,
// battle area ratio, 60 s of auto spin with no spin input, fps, console errors, Latin letters.
// Usage: node tests/r8shots.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots', 'r8');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  const shot = (n) => page.screenshot({ path: out + '/' + n + '.png' });
  const latin = [];
  const grabText = async (n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

  // ---- 60 s of play, auto spin on, the only input is a stick drag (no spin taps) ----
  await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.stats.runs = 2; m.unl.chest = 2; F.setAutoSpin(true); F.start(); });
  const box = await page.locator('#c').boundingBox();
  const spinPresses = { n: 0 };
  await page.exposeFunction('__spinPress', () => { spinPresses.n++; });
  await page.evaluate(() => { document.getElementById('spin').addEventListener('pointerdown', () => window.__spinPress()); });
  let fpsMin = 99;
  const t0 = Date.now();
  for (let s = 0; Date.now() - t0 < 60000; s++) {
    const ang = s * 1.3;
    await page.mouse.move(box.x + 195, box.y + 450); await page.mouse.down();
    await page.mouse.move(box.x + 195 + Math.cos(ang) * 40, box.y + 450 + Math.sin(ang) * 40, { steps: 3 });
    await page.waitForTimeout(1800);
    await page.mouse.up();
    const st = await page.evaluate(() => { const F = window.__ff; if (F.H.hp < F.H.mhp * 0.3) F.H.hp = F.H.mhp; return { st: F.G.state, fps: F.fps() }; });
    if (st.st === 1 && s > 2) fpsMin = Math.min(fpsMin, st.fps);
    if (st.st === 3 || st.st === 7) break;
    if (s === 6) {
      await page.waitForFunction(() => { const F = window.__ff, S = F.SLOT; return F.G.state === 1 && !S.spinning && S.resolveT <= 0 && !F.G.triBig && document.getElementById('slotp').getBoundingClientRect().height < innerHeight * 0.16; }, null, { timeout: 10000, polling: 50 }).catch(() => { });
      await page.waitForTimeout(450);   // let the symbols finish flying out of the reels
      await shot('1_battle_normal'); await grabText('battle');
    }
  }
  const play = await page.evaluate(() => { const F = window.__ff, S = F.stats(); return { ct: +F.G.ct.toFixed(1), wave: F.G.wave, spins: S.spins, gap: S.spins > 1 ? +(S.spinGap / (S.spins - 1)).toFixed(2) : 0, triples: S.triples, prompts: S.prompts, state: F.G.state }; });
  console.log('play60', JSON.stringify(play), 'spinPresses', spinPresses.n, 'fpsMin', fpsMin.toFixed(1));

  // ---- battle area ratio ----
  await page.waitForFunction(() => !window.__ff.G.triBig && document.getElementById('slotp').getBoundingClientRect().height < innerHeight * 0.16, null, { timeout: 8000, polling: 50 }).catch(() => { });
  const ratio = await page.evaluate(() => { const c = document.getElementById('c').getBoundingClientRect(), p = document.getElementById('slotp').getBoundingClientRect(), r = [...document.querySelectorAll('.reel')].map(e => Math.round(e.getBoundingClientRect().height)); return { canvas: +(c.height / innerHeight).toFixed(3), aboveBar: +(p.top / innerHeight).toFixed(3), bar: +(p.height / innerHeight).toFixed(3), reels: r }; });
  console.log('ratio', JSON.stringify(ratio));

  // ---- triple: the bar grows with the name, the 3 reels stay visible ----
  await page.evaluate(() => { const F = window.__ff; if (F.G.state !== 1) { F.G.ev = null; F.G.state = 1; } F.god(true); F.spawnMany(10); F.SLOT.forceSym = 0; F.SLOT.mom = Math.max(1, F.SLOT.mom); });
  await page.waitForFunction(() => { const t = window.__ff.G.triBig; return t && t.t > 0.35; }, null, { timeout: 10000 });
  await shot('2_triple');
  const tri = await page.evaluate(() => { const p = document.getElementById('slotp').getBoundingClientRect(), t = document.getElementById('trib').getBoundingClientRect(), r = [...document.querySelectorAll('.reel')].map(e => e.getBoundingClientRect()); return { barH: Math.round(p.height), tribBottom: Math.round(t.bottom), reelTop: Math.round(Math.min(...r.map(x => x.top))), reelsVisible: r.every(x => x.bottom <= innerHeight && x.top >= p.top) }; });
  console.log('triple', JSON.stringify(tri));
  await page.waitForFunction(() => !window.__ff.G.triBig, null, { timeout: 5000 });
  await page.waitForTimeout(300);
  const back = await page.evaluate(() => Math.round(document.getElementById('slotp').getBoundingClientRect().height));
  console.log('bar back to', back);

  // ---- loot: floor labels + pickup cards ----
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const F = window.__ff; if (F.G.state === 9) { F.G.ev = null; F.G.state = 1; } F.G.waveT = 0; });
  await page.evaluate(() => { const F = window.__ff, H = F.H, A = F.AR; F.ENEMIES.forEach(e => e.on = false); F.G.stormT = 0;
    const x0 = H.x < (A.x0 + A.x1) / 2 ? H.x + 50 : H.x - 90;
    [[1, 'loot'], [3, 'loot'], [2, 'chest'], [4, 'loot']].forEach(([g, k], i) => { const o = F.dropLoot(x0 + (i % 2) * 44, Math.max(A.y0 + 40, H.y - 70) + i * 26, g, k); if (o) o.t = -99; });
    const a = F.dropLoot(H.x, H.y - 4, 2, 'loot'), b = F.dropLoot(H.x + 2, H.y - 4, 3, 'loot'); });
  await page.waitForFunction(() => window.__ff.G.cards.length >= 2, null, { timeout: 5000 });
  await page.waitForTimeout(250);
  await shot('4_loot_cards'); await grabText('loot');
  const loot = await page.evaluate(() => ({ cards: [...document.querySelectorAll('.lcd')].map(e => e.innerText.replace(/\n/g, ' / ')), labels: [...document.querySelectorAll('#gl div')].filter(e => e.style.display === 'flex').map(e => e.innerText) }));
  console.log('loot', JSON.stringify(loot));

  // ---- wave-break choice (waves 3 / 6 / 9 end): the only in-run choice window ----
  await page.evaluate(() => { const F = window.__ff; F.G.evOrder = [0, 1, 2]; F.G.evIdx = 0; F.openEvent(); });
  await page.waitForTimeout(400);
  await shot('3_wave_break_choice'); await grabText('event');

  console.log('latin', latin.length, latin.join(' '));
  console.log('ERRORS', errs.length, errs.slice(0, 5).join(' | '));
  await browser.close();
})();

// R7 screenshots: 390x844 DPR2, ~60 s of real play (touch stick + spin button), forcing the moments we need to see.
// Usage: node tests/r7shots.js [outDir]
// NOTE (R8): this script targets the R7 layout (34% panel, reel-piece prompt band). R8 removed both; use tests/r8shots.js.
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots', 'r7');
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.G && window.__ff.G.state === 0);
  await page.waitForTimeout(300);
  // a returning player: 1 finished run (the 2nd run end opens the chest node)
  await page.evaluate(() => { const F = window.__ff; F.setMeta({ v: 3, souls: 120, ore: 40, blade: 2, life: 1, stats: { runs: 1, bestWave: 5 } }); F.G.state = 5; F.enterForge(); });
  await page.waitForTimeout(300);
  await page.click('[data-a=go]');
  await page.waitForTimeout(300);
  await page.evaluate(() => { const F = window.__ff; F.H.mhp = 400; F.H.hp = 400; });
  const t0 = Date.now();
  const shot = async (n) => { await page.screenshot({ path: out + '/' + n + '.png' }); console.log('shot', n, ((Date.now() - t0) / 1000).toFixed(1) + 's'); };
  const play = async (ms) => { // drag the stick in a slow circle and press spin when ready
    const end = Date.now() + ms; let a = Math.random() * 6;
    while (Date.now() < end) {
      a += 0.9;
      await page.mouse.move(120, 380); await page.mouse.down();
      await page.mouse.move(120 + Math.cos(a) * 28, 380 + Math.sin(a) * 28, { steps: 3 });
      await page.waitForTimeout(450);
      await page.mouse.up();
      const s = await page.evaluate(() => { const F = window.__ff; return { st: F.G.state, mom: F.SLOT.mom, sp: F.SLOT.spinning || F.SLOT.resolveT > 0, piece: !!F.G.piece }; });
      if (s.st === 1 && s.piece) await page.click('.reel >> nth=' + ((Math.random() * 3) | 0)).catch(() => { });
      else if (s.st === 1 && s.mom > 0 && !s.sp) await page.click('#spin').catch(() => { });
      if (s.st === 9) await page.click('#evt [data-a=ev] >> nth=0').catch(() => { });
      await page.waitForTimeout(150);
    }
  };
  await play(9000);
  // 1) slot battle: wait for a resolved single/pair spin with labels on
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(10); F.SLOT.mom = Math.max(1, F.SLOT.mom); });
  await page.waitForFunction(() => { const F = window.__ff, S = F.SLOT; return F.G.state === 1 && !S.spinning && S.resolveT <= 0 && !F.G.piece && !F.G.triBig; }, null, { timeout: 15000 });
  await page.evaluate(() => { const F = window.__ff; if (F.G.piece) F.placePiece(-1, false); if (F.G.pick) F.fatePick(0, false); F.G.pieceQ = 0; F.G.pieceNext.length = 0; });
  await page.evaluate(() => { const F = window.__ff; F.SLOT.mom = Math.max(1, F.SLOT.mom); F.trySpin(); const S = F.SLOT, r = [0, 2, 4]; for (let k = 0; k < 3; k++) { S.res[k] = r[k]; S.strips[k][S.to[k] % 16] = r[k]; } S.near = false; });
  await page.waitForFunction(() => { const S = window.__ff.SLOT; return !S.spinning && S.resolveT <= 0; });
  await page.waitForTimeout(140);
  await shot('1_slot_battle');
  await play(5000);
  // 2) triple: a forced sword triple (blade storm) with enemies on screen
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(14); F.SLOT.mom = Math.max(1, F.SLOT.mom); });
  await page.waitForFunction(() => { const S = window.__ff.SLOT; return !S.spinning && S.resolveT <= 0 && !window.__ff.G.piece; });
  await page.evaluate(() => { window.__ff.SLOT.forceSym = 0; });
  await page.click('#spin');
  await page.waitForFunction(() => window.__ff.G.triBig && window.__ff.G.triBig.t > 0.3, null, { timeout: 5000 });
  await shot('2_triple');
  await play(5000);
  // 3) pair: shield pair + star on the odd reel
  await page.waitForFunction(() => { const S = window.__ff.SLOT; return !S.spinning && S.resolveT <= 0 && !window.__ff.G.piece; });
  await page.evaluate(() => { const F = window.__ff; if (F.G.piece) F.placePiece(-1, false); if (F.G.pick) F.fatePick(0, false); F.G.pieceQ = 0; F.G.pieceNext.length = 0; });
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(8); F.SLOT.mom = Math.max(1, F.SLOT.mom); F.trySpin(); const S = F.SLOT, r = [1, 3, 1]; for (let k = 0; k < 3; k++) { S.res[k] = r[k]; S.strips[k][S.to[k] % 16] = r[k]; } S.near = false; });
  await page.waitForFunction(() => { const S = window.__ff.SLOT; return !S.spinning && S.resolveT <= 0; });
  await page.waitForTimeout(120);
  await shot('3_pair');
  // 3b) reel-piece prompt band above the panel, clear of the dash button
  await page.evaluate(() => { const F = window.__ff; F.offerPiece(4); });
  await page.waitForTimeout(250);
  const pcGap = await page.evaluate(() => { const ea = document.getElementById('pc'), ed = document.getElementById('dash'); if (!ea) return { skipped: 'no #pc (removed in a later round)' }; const a = ea.getBoundingClientRect(), p = document.getElementById('slotp').getBoundingClientRect(); return { gap: ed ? a.top - ed.getBoundingClientRect().bottom : null, h: a.height, toPanel: p.top - a.bottom }; });
  console.log('pcGap', JSON.stringify(pcGap));
  await shot('3b_piece_prompt');
  await page.evaluate(() => { const F = window.__ff; if (F.G.piece) F.placePiece(-1, false); });
  await play(4000);
  // 4) loot pillars: graded spoils dropped away from the hero (outside the magnet)
  await page.evaluate(() => { const F = window.__ff, H = F.H, A = F.AR; const x0 = H.x < (A.x0 + A.x1) / 2 ? H.x + 40 : H.x - 70;
    [1, 2, 3, 4, 5].forEach((g, i) => { const o = F.dropLoot(x0 + i * 8, Math.max(A.y0 + 30, H.y - 30 + (i % 2) * 14), g, i === 2 ? 'chest' : 'loot'); }); });
  await page.waitForTimeout(900);
  await shot('4_loot_pillar');
  // pick them up -> the legend/myth presentation
  await page.evaluate(() => { const F = window.__ff; for (const o of F.ORBS) if (o.on && (o.k === 6 || o.k === 7)) { o.x = F.H.x + 2; o.y = F.H.y; } });
  await page.waitForTimeout(700);
  await shot('4b_loot_card');
  await play(3000);
  // 5) crossroads (stop event, 5 s auto bar)
  await page.evaluate(() => { const F = window.__ff, G = F.G; G.evOrder = [0, 1, 2]; G.evIdx = 0; if (G.state === 9) { G.ev = null; G.state = 1; } F.openEvent(); });
  await page.waitForTimeout(1200);
  await shot('5_crossroads');
  await page.click('#evt [data-a=ev] >> nth=1');
  await page.waitForTimeout(1600);
  await play(3000);
  // 6) golden goblin
  await page.evaluate(() => { const F = window.__ff; if (F.G.state !== 1) { F.G.ev = null; F.G.state = 1; } F.spawnGoblin(); });
  await page.waitForTimeout(800);
  await shot('6_golden_goblin');
  await play(Math.max(2000, 56000 - (Date.now() - t0)));
  console.log('battle seconds', ((Date.now() - t0) / 1000).toFixed(1));
  // 8) result with unlock progress: end the run (2nd run -> chest unlock)
  await page.evaluate(() => { const F = window.__ff; if (F.G.state === 9) { F.G.ev = null; F.G.state = 1; } F.H.hp = 1; F.H.iT = 0; F.H.shield = 0; F.H.guardT = 0; F.spawnMany(16); });
  await page.waitForFunction(() => { const F = window.__ff; if (F.G.state === 3) return true; if (F.G.state === 9) { F.G.ev = null; F.G.state = 1; } if (F.G.state === 7 && F.G.pick) F.fatePick(0, false); F.H.hp = Math.min(F.H.hp, 1); F.H.iT = 0; F.H.shield = 0; F.H.guardT = 0; if (F.G.ens && F.G.ens.length < 6) F.spawnMany(6); return false; }, null, { timeout: 40000, polling: 300 });
  await page.waitForTimeout(1600);
  await shot('8_result_progress');
  // 7) the unlock cut-in rises over the result after 2.5 s; [보러 가기] -> 강화 tab, then the sortie tab's next-unlock card
  await page.waitForTimeout(1400);
  await shot('7a_unlock_cutin');
  await page.click('[data-a=unlok]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__ff.tab(0)); await page.waitForTimeout(300);
  await shot('7_sortie_next_unlock');
  console.log('ERRORS', errs.length, errs.slice(0, 5).join(' | '));
  await browser.close();
})();

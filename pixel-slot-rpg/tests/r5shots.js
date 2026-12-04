// R5 review screenshots at 390x844 DPR2 + checks for the two R5 review defects
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await p.waitForTimeout(800);
  // a mid-progress save: blade T3, forged reels, relics, codex entries
  await p.evaluate(() => {
    const F = window.__ff;
    const m = { v: 1, souls: 1480, ore: 85, blade: 3, relics: { whet: 2, heart: 2, coil: 1, sieve: 0, fate: 1, socket: 1, gear: 1 }, equip: 0,
      reels: [[{ s: 0, l: 3 }, { s: 1, l: 1 }, { s: 2, l: 2 }, { s: 3, l: 4 }, { s: 4, l: 1 }, { s: 3, l: 2 }, { s: 0, l: 1 }],
              [{ s: 0, l: 2 }, { s: 1, l: 1 }, { s: 2, l: 1 }, { s: 3, l: 3 }, { s: 4, l: 1 }, { s: 5, l: 1 }],
              [{ s: 0, l: 2 }, { s: 1, l: 2 }, { s: 3, l: 1 }, { s: 3, l: 3 }, { s: 4, l: 1 }, { s: 5, l: 1 }]],
      codex: {}, hidden: { gild: 1, voidr: 0, breaker: 0 }, dummy: { dps: 34, kills: 2, tier: 2 }, stats: { runs: 9, clears: 3, extracts: 3, deepest: 2, earned: 5200 }, lastSeen: Date.now() };
    ['foe_0_0', 'foe_0_1', 'foe_1_0', 'foe_2_0', 'foe_3_0', 'foe_3_2', 'foe_4_0', 'elite_5', 'elite_6', 'boss', 'aura_0', 'aura_2', 'aura_3', 'core_0', 'core_2', 'core_3', 'core_6', 'cls_wanderer', 'cls_blademaster', 'cls_reaper'].forEach(k => m.codex[k] = 1);
    F.setMeta(m);
  });
  await p.reload(); await p.waitForTimeout(800);
  await p.touchscreen.tap(195, 560); await p.waitForTimeout(500);      // title -> forge (returning player)
  await p.evaluate(() => { const F = window.__ff; F.forge.sel(0, 3); });
  await p.touchscreen.tap(30 + 54 * 2, 553);                            // select a relic (FATE HAND)
  await p.waitForTimeout(300);
  const ko1 = await p.evaluate(() => ({ st: window.__ff.G.state, ko: getComputedStyle(document.getElementById('ko')).display }));
  await p.screenshot({ path: out + '/r5_forge.png' });
  // codex
  await p.touchscreen.tap(290, 706); await p.waitForTimeout(400);
  await p.touchscreen.tap(4 * 2 + 23 * 2 * 3 + 20, 36 * 2 + 20); await p.waitForTimeout(300);
  const ko2 = await p.evaluate(() => ({ st: window.__ff.G.state, ko: getComputedStyle(document.getElementById('ko')).display }));
  await p.screenshot({ path: out + '/r5_codex.png' });
  await p.touchscreen.tap(195, 800); await p.waitForTimeout(300);
  // run -> wave 3 card screen with the soul shop
  await p.touchscreen.tap(195, 804); await p.waitForTimeout(600);
  await p.evaluate(() => { const F = window.__ff, G = F.G; G.gold = 160; for (const e of F.ENEMIES) e.on = false; G.wave = 3; G.qIdx = G.qLen; });
  await p.waitForFunction(() => window.__ff.G.state === 2 && window.__ff.G.wc === 1, null, { timeout: 8000 });
  await p.evaluate(() => { const F = window.__ff, G = F.G; G.rack = [0, 5, 2]; F.shop.sel(2); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: out + '/r5_shop.png' });
  // fusion: blade T3 + flame aura + SWORD triple -> DAWNBREAKER, in a crowded wave
  await p.evaluate(() => { const F = window.__ff; F.pickCard(2); });
  await p.waitForTimeout(3400);
  await p.evaluate(() => { const F = window.__ff, H = F.H; F.spawnMany(16); if (!H.auraLv[0]) { H.auraLv[0] = 1; H.auras.push(0); } F.G.fateAlign = 0; F.SLOT.pity = 0; F.SLOT.mom = 3; });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const F = window.__ff; F.fuse(0); });
  await p.waitForTimeout(1100);
  await p.screenshot({ path: out + '/r5_fusion.png' });
  const fus = await p.evaluate(() => ({ myth: window.__ff.G.mythic, st: window.__ff.G.state }));
  // defect 2: forcing DECIDE / DUMMY without their data must fall back to the forge, no pageerror
  await p.evaluate(() => { const F = window.__ff; F.G.dec = null; F.G.state = 7; });
  await p.waitForTimeout(200);
  const g1 = await p.evaluate(() => window.__ff.G.state);
  await p.evaluate(() => { const F = window.__ff; F.G.dum = undefined; F.G.state = 8; });
  await p.waitForTimeout(200);
  const g2 = await p.evaluate(() => window.__ff.G.state);
  console.log(JSON.stringify({ ko1, ko2, fus, guardDecide: g1, guardDummy: g2, errs }));
  await b.close();
})();

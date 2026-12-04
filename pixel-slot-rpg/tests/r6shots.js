// R6 visual check: every screen at several viewports + "no Latin letters" scan of the visible text.
// Usage: node tests/r6shots.js [outDir]   (default: tests/out/r6)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const out = process.argv[2] || path.resolve(__dirname, 'out', 'r6');
fs.mkdirSync(out, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const VPS = [['390x844@1', 390, 844, 1], ['390x844@2', 390, 844, 2], ['390x844@3', 390, 844, 3], ['360x640@2', 360, 640, 2], ['430x932@2', 430, 932, 2]];
const SEED = { v: 2, souls: 1480, ore: 85, blade: 3, life: 2, ward: 1, relics: { fate: 1, breath: 0, furnace: 1 }, reels: [{ s: 0, l: 1 }, { s: 0, l: 0 }, { s: 3, l: 0 }],
  codex: { foe_0_0: 1, foe_1_0: 1, foe_2_0: 1, foe_3_0: 1, foe_4_0: 1, foe_0_1: 1, elite_5: 1, boss: 1, aura_0: 1, aura_2: 1, core_0: 1, core_3: 1, cls_wanderer: 1, cls_blademaster: 1 },
  hidden: { gild: 1, voidr: 0, breaker: 0 }, stats: { runs: 9, clears: 3, extracts: 3, deepest: 2, earned: 4000, bestWave: 14 }, lastSeen: 0 };
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const [name, w, h, dpr] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); s.lastSeen = Date.now() - 3 * 3600 * 1000; localStorage.setItem('fatefoundry.meta', JSON.stringify(s)); } }, SEED);
    await page.goto(URL); await page.waitForFunction(() => window.__ff && window.__ff.G); await page.waitForTimeout(700);
    const shots = {};
    const snap = async (key, settle) => {
      await page.waitForTimeout(settle || 350);
      const f = out + '/' + name + '_' + key + '.png';
      await page.screenshot({ path: f });
      const info = await page.evaluate(() => {
        // visible text only (display:none layers are excluded by innerText)
        const txt = document.body.innerText;
        const latin = (txt.match(/[A-Za-z]+/g) || []);
        // clipped / overflowing elements inside the app
        const vw = innerWidth, vh = innerHeight; let clip = [];
        for (const el of document.querySelectorAll('#app .ly.on *')) {
          const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
          if (el.closest('.cxGrid')) continue;
          if (r.right > vw + 0.5 || r.bottom > vh + 0.5 || r.left < -0.5) clip.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom));
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden' && el.clientWidth > 0 && !el.classList.contains('n') && el.id !== 'toast') clip.push('overflowX:' + (el.className || el.tagName));
        }
        const pg = document.querySelector('#hub.on .pg');
        if (pg) { const pb = pg.getBoundingClientRect().bottom; for (const el of pg.querySelectorAll('.tp > *:not(.sheet):not(.dim)')) { const r = el.getBoundingClientRect(); if (r.bottom > pb + 0.5) clip.push('pageOverflow:' + el.className + ':' + Math.round(r.bottom) + '>' + Math.round(pb)); } }
        let tap = 0, small = [];
        for (const el of document.querySelectorAll('#app .ly.on button, #app .ly.on [data-a]')) {
          const r = el.getBoundingClientRect(); if (!r.width) continue; tap++;
          if (r.height < 43.5 && r.width < 43.5) small.push(el.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
        }
        return { latin, clip: clip.slice(0, 8), tap, small: small.slice(0, 6), st: window.__ff.G.state };
      });
      shots[key] = info;
    };
    const F = 'window.__ff';
    await snap('title');
    await page.mouse.click(w / 2, h * 0.5); // -> forge (has runs)
    for (let t = 0; t < 4; t++) { await page.evaluate(i => window.__ff.tab(i), t); await snap(['tab1', 'tab2', 'tab3', 'tab4'][t]); }
    await page.evaluate(() => { window.__ff.tab(2); window.__ff.sheet(0); }); await snap('tab3sheet');
    await page.evaluate(() => { window.__ff.tab(3); }); await page.waitForTimeout(200);
    await page.click('.cxGrid .cell >> nth=0'); await snap('tab4sel', 200);
    await page.evaluate(() => window.__ff.tab(0)); await page.waitForTimeout(200);
    // battle
    await page.evaluate(() => { window.__ff.start(); window.__ff.god(true); });
    await page.waitForTimeout(2600); await page.evaluate(() => { const H = window.__ff.H; H.mhp = 140; H.hp = 104; }); await snap('battle', 60);
    // cards
    await page.evaluate(async () => { const F = window.__ff; for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; });
    await page.waitForFunction(() => window.__ff.G.state === 2 && window.__ff.G.wc === 1, null, { timeout: 8000 }).catch(() => { });
    await page.evaluate(() => { const H = window.__ff.H; H.mhp = 140; H.hp = 77; window.__ff.G.cardKey = ''; window.__ff.ui.cardKey = ''; }); await snap('cards');
    // boss + enrage HUD
    await page.evaluate(() => { const F = window.__ff; F.pickCard(0); F.god(true); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { const F = window.__ff; F.startWave(12); F.G.state = 1; F.G.spawnT = 0; });
    await page.waitForFunction(() => window.__ff.G.bossRef, null, { timeout: 8000 }).catch(() => { });
    await page.evaluate(() => { const b = window.__ff.G.bossRef; if (b) { b.st = 1; b.bt = 51; } });
    await page.waitForTimeout(500); await page.evaluate(() => { const H = window.__ff.H; H.mhp = 140; H.hp = 61; }); await snap('boss', 60);
    // decide
    await page.evaluate(() => { const F = window.__ff; F.G.souls = 640; F.openDecide(); }); await snap('decide');
    // result (death)
    await page.evaluate(() => { const F = window.__ff; F.start(); F.G.wave = 6; F.G.souls = 120; F.G.lastHit = 'elite'; F.god(false); F.H.hp = 1; F.H.iT = 0; F.H.dashT = 0; F.spawnMany(14); });
    await page.waitForFunction(() => window.__ff.G.state === 3, null, { timeout: 20000 }).catch(() => { });
    await snap('result', 1200);
    report.push({ name, errs, shots });
    await ctx.close();
  }
  await browser.close();
  let latin = 0, clip = 0;
  for (const r of report) for (const k in r.shots) { latin += r.shots[k].latin.length; clip += r.shots[k].clip.length; }
  fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 1));
  for (const r of report) {
    console.log(r.name, 'errors', r.errs.length, r.errs.slice(0, 2).join(' | '));
    for (const k in r.shots) { const s = r.shots[k]; if (s.latin.length || s.clip.length || s.small.length) console.log('  ', k, 'st' + s.st, 'latin', JSON.stringify(s.latin), 'clip', JSON.stringify(s.clip), 'small', JSON.stringify(s.small)); }
  }
  console.log('TOTAL latin words', latin, 'clipped', clip);
})();

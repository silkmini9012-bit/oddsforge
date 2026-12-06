// R19: the slot grows. Every symbol starts at level 1 (an assist: one blade that cannot kill a fresh foe alone, the
// sword finishes), a reel piece raises its symbol one level up to the cap (3 on a new save), the forge's 문양 연마
// lifts the cap to 7. The sword carries the first rooms. 390x844 DPR 2. Screenshots -> screenshots/r19.
// Usage: node tests/r19.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r19');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  await page.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.G.spinAt = 1e9; F.god(true); });

  // ---- S1: a new run: every symbol at level 1, the cap is 3, the reel headers say "N단계" ----
  await page.waitForTimeout(400);
  const s1 = await page.evaluate(() => {
    const F = window.__ff;
    return { lv: [0, 1, 2, 3, 4].map(s => F.tune('symLv')(s)), cap: F.tune('symCap()'), hdr: [...document.querySelectorAll('#reels .rh b')].map(b => b.innerText) };
  });
  report.S1 = s1;
  ok('S1 new run: all five symbols at level 1, top level 3 on a new save, each reel header shows its level ("검 1단계")',
    s1.lv.every(l => l === 1) && s1.cap === 3 && s1.hdr.length === 3 && s1.hdr.every(h => /^(검|방패|해골|별|금화) 1단계$|^공백$/.test(h)), JSON.stringify(s1));

  // ---- S2: level 1 sword = 1 blade that does not kill a fresh foe; level 5 = 5 blades that do ----
  const blades = (lv) => page.evaluate((lv) => {
    const F = window.__ff, G = F.G, H = F.H;
    for (const e of F.ENEMIES) e.on = false;
    G.syml[0] = lv; F.meta().symc = 4;
    const foes = []; for (let i = 0; i < 6; i++) { const e = F.tune('spawnEnemy')(0, H.x + 30 + i * 6, H.y + (i % 2 ? 8 : -8), 0); e.st = 1; foes.push(e); }
    const hp0 = foes.map(e => e.hp);
    F.tune('DSRC = 1'); F.tune('reelEffect')(0, 's', 1, null); F.tune('DSRC = 2');
    const hit = foes.filter((e, i) => e.hp < hp0[i] || !e.on || e.hp <= 0).length, dead = foes.filter(e => !e.on || e.hp <= 0).length;
    const r = { hit, dead, frac: +(1 - Math.max(0, foes[0].hp) / hp0[0]).toFixed(2) };
    for (const e of F.ENEMIES) e.on = false; F.meta().symc = 0; G.syml[0] = 1;
    return r;
  }, lv);
  const b1 = await blades(1), b5 = await blades(5);
  report.S2 = { b1, b5 };
  ok('S2 level 1 sword: 1 blade on the nearest foe, it does not kill a fresh foe (the sword must finish); level 5: 5 blades, all 5 die',
    b1.hit === 1 && b1.dead === 0 && b1.frac < 1 && b5.hit === 5 && b5.dead === 5, JSON.stringify(report.S2));

  // ---- S3: power is the level: the slot multiplier at level 4 is ~3.3x level 1 (and level 7 6x) ----
  const s3 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, m = [];
    F.meta().symc = 4;
    for (const l of [1, 2, 3, 4, 5, 7]) { G.syml[1] = l; m.push(F.tune('slotMul')(1)); }
    G.syml[1] = 1; F.meta().symc = 0;
    return m.map(x => +(x / m[0]).toFixed(2));
  });
  report.S3 = s3;
  ok('S3 the slot multiplier follows the level: 1 → 1.0, 2 → 1.67, 3 → 2.5, 4 → 3.33, 5 → 4.17, 7 → 6.0 (it no longer starts at full power)',
    JSON.stringify(s3) === JSON.stringify([1, 1.67, 2.5, 3.33, 4.17, 6]), JSON.stringify(s3));

  // ---- S4: picking up a reel piece raises its symbol (toast "검 문양 2단계"), stops at the cap ----
  const s4 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, lv = [];
    G.syml[0] = 1;
    for (let k = 0; k < 4; k++) {
      const o = F.tune('orb')(8, H.x, H.y, 0, 0); if (o) { o.pull = true; o.vz = 0; o.z = 0; }
      for (let i = 0; i < 40; i++) F.update(F.STEP);
      lv.push(F.tune('symLv')(0));
      if (k === 0) G._t = (G.toast && G.toast.s || '') + ' | ' + (F.MSG.cur ? JSON.stringify(F.MSG.cur).slice(0, 80) : '') + ' | ' + JSON.stringify(F.MSG.q.map(m => m.s || m.t || '')).slice(0, 120);
    }
    return { lv, toast: G._t, ups: G.stats.symUps };
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/1_reels_levels.png' }); await grab(page, 'run');
  report.S4 = s4;
  ok('S4 a reel piece raises its symbol one level ("검 문양 2단계 · 칼날 2개"); levels stop at the cap 3',
    JSON.stringify(s4.lv) === '[2,3,3,3]' && /검 문양 2단계/.test(s4.toast) && s4.ups === 2, JSON.stringify(s4));

  // ---- S5: the forge "문양 연마" (real tap) lifts the cap; the run then climbs past 3 ----
  await page.evaluate(() => { const F = window.__ff; F.meta().souls = 5000; F.enterForge(); });
  await page.waitForTimeout(300);
  await page.click('#tb button:nth-child(2)'); await page.waitForTimeout(250);
  const card0 = await page.evaluate(() => { const b = document.querySelector('[data-a=up][data-v=sym]'); return b ? b.innerText.replace(/\n/g, ' / ') : ''; });
  await page.screenshot({ path: out + '/2_forge_sym.png' }); await grab(page, 'forge');
  await page.click('[data-a=up][data-v=sym]'); await page.waitForTimeout(250);
  const s5 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H;
    const r = { symc: F.meta().symc, souls: F.meta().souls, card: (document.querySelector('[data-a=up][data-v=sym]') || {}).innerText || '' };
    F.start(true); F.god(true); G.spinAt = 1e9; r.cap = F.tune('symCap()');
    for (let k = 0; k < 5; k++) { F.tune('offerPiece')(0, true); }
    r.lv = F.tune('symLv')(0);
    return r;
  });
  report.S5 = Object.assign({ card0 }, s5);
  ok('S5 forge 강화 tab has "문양 연마" (최고 단계 3 → 4); a real tap buys it for 150 souls; the next run caps at 4 and five pieces stop the sword at 4',
    /문양 연마 0단계/.test(card0) && /3 → 4/.test(card0) && s5.symc === 1 && s5.souls === 4850 && /4 → 5/.test(s5.card) && s5.cap === 4 && s5.lv === 4, JSON.stringify(report.S5));

  // ---- S6: the sword carries the start: its multiplier is 2.5x the old "chip" (0.8) ----
  const s6 = await page.evaluate(() => { const F = window.__ff; return +(F.tune('basicMult()') / 0.8).toFixed(2); });
  report.S6 = s6;
  ok('S6 the sword swing is the early weapon now: base multiplier 2.0 (was 0.8)', s6 >= 2.4, String(s6));

  // ---- S7: save: the forge level survives a reload, bad values are clamped ----
  const s7 = await page.evaluate(() => {
    const F = window.__ff; F.tune('saveMeta()'); F.reloadMeta(); const a = F.meta().symc;
    const raw = JSON.parse(localStorage.getItem(F.tune('META_KEY'))); raw.symc = 99; localStorage.setItem(F.tune('META_KEY'), JSON.stringify(raw)); F.reloadMeta();
    const b = F.meta().symc; F.meta().symc = 1; return [a, b];
  });
  ok('S7 문양 연마 is saved (1 after a reload) and a broken value is clamped (99 → 4)', s7[0] === 1 && s7[1] === 4, JSON.stringify(s7));

  ok('S8 latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('S8 console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

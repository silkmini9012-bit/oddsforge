// R17: endless. The tyrant falls -> straight down to a new floor (a new map), the wave number keeps counting
// (13, 14, ...), no "귀환 / 돌파" stop, the floors keep getting harder past floor 4, the run ends only when the hero falls
// (souls all kept). 390x844 DPR 2. Screenshots -> screenshots/r17. Usage: node tests/r17.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r17');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

// clear the current floor fast (god mode): clear each wave, walk the route, pick the left door at forks, kill the tyrant
const clearFloor = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, H = F.H, d0 = G.depth, seen = [];
  for (let i = 0; i < 60 * 600 && G.depth === d0 && G.state !== 3; i++) {
    if (F.EXPL.cur) F.explClose();
    if (G.state === 7) { seen.push('decide'); break; }
    if (G.state !== 1) { F.update(F.STEP); continue; }
    if (G.travel) {
      if (F.RT.pick < 0 && F.RT.rooms[F.RT.from] && F.RT.rooms[F.RT.from].kind === 'fork') F.forkPick(0);
      const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, dd = Math.hypot(dx, dy) || 1; F.input.mx = dx / dd; F.input.my = dy / dd; }
    } else {
      F.input.mx = F.input.my = 0;
      const W = F.tune('WAVES')[G.wave - 1];
      G.waveSp = G.waveN; if (!W.boss) G.qIdx = G.qLen;   // the tyrant still has to come out
      for (const e of F.ENEMIES) if (e.on && e.hp > 0 && e.st !== 3) { if (e.def.boss) { if (!seen.includes('boss')) seen.push('boss'); } F.tune('killEnemy')(e); }
    }
    F.update(F.STEP);
  }
  F.input.mx = F.input.my = 0;
  return { depth: G.depth, wave: G.wave, waveNo: F.waveNo(), state: G.state, seen };
});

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
  await page.evaluate(() => { const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.G.spinAt = 1e9; });

  // ---- E1: floor 1 -> floor 2 with no stop ----
  const map1 = await page.evaluate(() => JSON.stringify(window.__ff.RT.rooms.map(r => [r.x0, r.y0, r.zone])));
  const f1 = await clearFloor(page);
  await page.waitForTimeout(250);
  const s2 = await page.evaluate((map1) => {
    const F = window.__ff, G = F.G, r = F.RT.rooms[F.RT.cur], vis = id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; };
    return { state: G.state, depth: G.depth, wave: G.wave, waveNo: F.waveNo(), room: r && r.kind, newMap: JSON.stringify(F.RT.rooms.map(r => [r.x0, r.y0, r.zone])) !== map1,
      hud: document.getElementById('wv').innerText, ban: document.getElementById('ban').innerText.replace(/\n/g, ' / '), decide: vis('decide'), keeper: F.COMP.on, cage: F.OBJ.filter(o => o.k === 'cage').length,
      hp: Math.round(F.H.hp / F.H.mhp * 100) };
  }, map1);
  await page.screenshot({ path: out + '/1_floor2_start.png' }); await grab(page, 'floor2');
  report.E1 = { f1, s2 };
  ok('E1 the tyrant falls -> no "귀환 / 돌파" stop: straight to floor 2 on a new map, in its camp, wave 1 of the floor = "13 웨이브", HUD "13 웨이브 · 심연 2층", banner "심연 2층", the keeper comes along (no cage)',
    f1.seen.includes('boss') && !f1.seen.includes('decide') && s2.state === 1 && s2.depth === 2 && s2.wave === 1 && s2.waveNo === 13 && s2.room === 'camp' && s2.newMap && !s2.decide &&
    /^13 웨이브 · 심연 2층/.test(s2.hud) && !/\/ 12/.test(s2.hud) && /심연 2층/.test(s2.ban) && s2.keeper && s2.cage === 0, JSON.stringify(report.E1));

  // ---- E2: the wave number keeps counting on the new floor (14 after the first wave of floor 2) ----
  const s3 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, w = G.wave;
    for (let i = 0; i < 60 * 60 && G.wave === w; i++) {
      if (F.EXPL.cur) F.explClose();
      if (G.travel) { const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, dd = Math.hypot(dx, dy) || 1; F.input.mx = dx / dd; F.input.my = dy / dd; } }
      else { F.input.mx = F.input.my = 0; G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && e.hp > 0 && e.st !== 3) F.tune('killEnemy')(e); }
      F.update(F.STEP);
    }
    F.input.mx = F.input.my = 0;
    return { wave: G.wave, waveNo: F.waveNo() };
  });
  await page.waitForTimeout(200);
  s3.hud = await page.evaluate(() => document.getElementById('wv').innerText);
  s3.ban = await page.evaluate(() => document.getElementById('ban').innerText.replace(/\n/g, ' / '));
  report.E2 = s3;
  ok('E2 the count goes on: the next wave on floor 2 is "14 웨이브" (HUD and banner)', s3.wave === 2 && s3.waveNo === 14 && /^14 웨이브/.test(s3.hud), JSON.stringify(s3));

  // ---- E3: floors 2 -> 6 in a row: never an end, never the decide screen ----
  const chain = [];
  for (let k = 0; k < 4; k++) chain.push(await clearFloor(page));
  report.E3 = chain;
  ok('E3 floors keep coming: 4 more tyrants in a row -> floor 6 (wave 61), state always "running", no decide / result screen',
    chain.every((c, i) => c.depth === 3 + i && c.state === 1 && c.wave === 1 && c.waveNo === 12 * (2 + i) + 1 && !c.seen.includes('decide')), JSON.stringify(chain));
  await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/2_floor6.png' }); await grab(page, 'floor6');

  // ---- E4: harder every floor, no cap past floor 4 ----
  const sc = await page.evaluate(() => { const F = window.__ff; return [1, 2, 3, 4, 5, 6, 8, 10].map(d => [d, +F.depthHp(d).toFixed(2), +F.depthDmg(d).toFixed(2)]); });
  const foe = await page.evaluate(() => { const F = window.__ff, G = F.G; const hp = []; for (const d of [4, 5, 6]) { G.depth = d; const e = F.tune('spawnEnemy')(0, 100, 100, 0); hp.push(Math.round(e.mhp || e.hp)); e.on = false; } G.depth = 6; return hp; });
  report.E4 = { sc, foe };
  ok('E4 floors keep getting harder: enemy HP and damage multipliers rise every floor, floor 2 included (R21b; no cap after floor 4); a spawned foe on floor 6 > floor 5 > floor 4',
    sc.every((r, i) => i === 0 || (r[1] > sc[i - 1][1] && r[2] > sc[i - 1][2])) && sc[5][1] > sc[4][1] && sc[7][2] > sc[5][2] && foe[2] > foe[1] && foe[1] > foe[0], JSON.stringify(report.E4));

  // ---- E5: the run ends only when the hero falls; all souls kept; the record counts the total wave ----
  const s5 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, M = F.meta();
    const souls0 = M.souls, run = G.souls, best0 = M.stats.bestWave | 0;
    F.god(false); for (const e of F.ENEMIES) e.on = false; H.iT = 0; H.shield = 0; H.dashT = 0; H.guardT = 0; for (let k = 0; k < 20 && G.state !== 3; k++) {   // the keeper's rescue / a fate intervention may save the first blows
      if (F.H.st !== 4) { H.iT = 0; H.shield = 0; H.dashT = 0; H.guardT = 0; H.hp = 1; F.tune('hurtHero')(1e6, null); }
      for (let i = 0; i < 60 * 3 && G.state !== 3; i++) F.update(F.STEP);
    }
    return { state: G.state, kept: M.souls - souls0, run, best: M.stats.bestWave, best0, waveNo: F.waveNo() };
  });
  await page.waitForTimeout(500);
  s5.res = await page.evaluate(() => document.getElementById('result').innerText.replace(/\n/g, ' / '));
  await page.screenshot({ path: out + '/3_result.png' }); await grab(page, 'result');
  report.E5 = s5;
  ok('E5 the hero falls -> the run ends (result): every soul of the run kept, best record = the total wave (61), result says "61 웨이브 · 심연 6층"',
    s5.state === 3 && s5.kept === s5.run && s5.best >= 61 && /61 웨이브 · 심연 6층/.test(s5.res), JSON.stringify(s5));

  // ---- E6: words ----
  const txt = await page.evaluate(() => { const F = window.__ff; return [F.EXPLS.intro.a, F.EXPLS.wave.b, F.EXPLS.boss.a].join(' | '); });
  ok('E6 no "12웨이브를 버티고 … 승리" / "마지막 웨이브" left in the intro, wave and tyrant cards', !/승리|마지막 웨이브/.test(txt), txt);

  ok('E7 latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('E7 console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

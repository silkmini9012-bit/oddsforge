// R10 part 1: one focus at a time. Message channel, counted waves + breather, the slot as the player's own move
// (manual default, focus slow-motion, one-line read-out, no timer-forced triples), first-time explanation cards,
// goblin / elite arrows, no chest roulette, idle loses / playing gets further. 390x844 DPR 2.
// Screenshots -> screenshots/r10. Usage: node tests/r10.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r10');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
async function newPage(browser, dpr) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr || 2 });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  return page;
}
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
// a simple player: spins when the gauge is full, walks to the nearest enemy, steps away when one is on top of it
const BOT = `(function (F) { const G = F.G, H = F.H;
  if (F.EXPL.cur) F.explClose();
  if (G.state === 9 && G.ev) F.eventChoose(0, true);
  if (G.state !== 1) return;
  if (F.SLOT.mom > 0 && !F.SLOT.spinning && F.SLOT.resolveT <= 0 && G.focusT <= 0) F.trySpin();
  let nx = 0, ny = 0, ne = null, nd = 1e9;
  for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 22) { nx += dx / d / d; ny += dy / d / d; } }
  if (!nx && !ny && ne && nd > 18) { nx = (ne.x - H.x) / nd; ny = (ne.y - H.y) / nd; }
  if (!nx && !ny && G.travel) { const g = F.routeGoal(); if (g) { nx = g.x - H.x; ny = g.y - H.y; } }   // R10-2: follow the open path
  const n = Math.hypot(nx, ny); F.input.bot = true; F.input.bx = F.input.mx = n ? nx / n : 0; F.input.by = F.input.my = n ? ny / n : 0; })(window.__ff)`;

(async () => {
  const browser = await chromium.launch();

  // ---- 1) one message channel: count on-screen text over ~150 s of real play (fresh save, cards on) ----
  {
    const page = await newPage(browser, 1);
    await page.evaluate(() => { const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = false; F.start(true); F.G.turbo = 2; });
    const ids = ['toast', 'ban', 'hint', 'cbub'], prev = {}, msgs = []; let maxSim = 0, cards = 0, tEnd = 0;
    for (let i = 0; i < 400; i++) {
      await page.waitForTimeout(200);
      const s = await page.evaluate((a) => {
        const F = window.__ff, o = {};
        for (const id of a.ids) { const el = document.getElementById(id); const cs = getComputedStyle(el); o[id] = cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null && (id !== 'cbub' || el.style.display === 'flex') ? el.innerText.trim() : ''; }
        const ex = F.EXPL.cur; eval(a.bot);
        return { o, ex, t: F.G.time, st: F.G.state, w: F.G.wave };
      }, { ids, bot: BOT });
      if (s.ex) cards++;
      let n = 0; for (const id of ids) { if (s.o[id]) n++; if (s.o[id] && s.o[id] !== prev[id]) msgs.push(s.t); prev[id] = s.o[id]; }
      maxSim = Math.max(maxSim, n); tEnd = s.t;
      if (s.st === 3 || s.t > 150) break;
    }
    const bins = {}; for (const t of msgs) bins[Math.floor(t / 10)] = (bins[Math.floor(t / 10)] || 0) + 1;
    const avg = msgs.length / Math.max(1, tEnd / 10), peak = Math.max(0, ...Object.values(bins));
    ok('M1 one thing at a time: never 2 messages at once; avg <= 3 per 10 s (was 7.1); peak <= 5 (was 16)', maxSim <= 1 && avg <= 3 && peak <= 5, 'msgs ' + msgs.length + ' in ' + tEnd.toFixed(0) + ' s · avg ' + avg.toFixed(2) + ' · peak ' + peak + ' · simultaneous ' + maxSim + ' · cards ' + cards);
    ok('M2 no console errors (play run)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- 2) pacing + slot ----
  const page = await newPage(browser, 2);
  await page.evaluate(() => { const F = window.__ff; F.start(); });
  await page.waitForTimeout(300);
  const w1 = await page.evaluate(() => { const F = window.__ff; return { n: F.G.waveN, cap: F.G.maxAlive, auto: F.autoSpin(), hud: document.getElementById('wv').innerText, ev: (F.G.evOrder || []).length }; });
  ok('P1 wave 1 = 8 enemies, at most 6 on the field, HUD counts "남은 적"', w1.n === 8 && w1.cap <= 6 && /남은 적 \d+/.test(w1.hud), JSON.stringify(w1));
  ok('S1 the slot is manual by default (the player spins it)', w1.auto === false);
  // wave clear -> 3 s breather with no spawns, then wave 2 (10 enemies)
  const br = await page.evaluate(() => {
    const F = window.__ff, G = F.G; F.god(true);
    G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) e.on = false;
    for (let i = 0; i < 3; i++) F.update(F.STEP);
    const a = { breakT: +G.breakT.toFixed(2), wave: G.wave, hud: document.getElementById('wv').innerText };
    let spawned = 0; for (let i = 0; i < 150; i++) { F.update(F.STEP); spawned = Math.max(spawned, F.ENEMIES.filter(e => e.on).length); }
    a.spawnedInBreak = spawned;
    for (let i = 0; i < 60; i++) F.update(F.STEP);
    a.wave2 = G.wave; a.n2 = G.waveN;
    return a;
  });
  ok('P2 clearing a wave gives a 3 s breather (nothing spawns), then wave 2 with 9 enemies (R10-2)', br.breakT > 2.5 && br.wave === 1 && br.spawnedInBreak === 0 && br.wave2 === 2 && br.n2 === 9, JSON.stringify(br));
  // manual spin: the battle slows to 30% while the reels turn; one-line read-out above the reels
  await page.evaluate(() => { const F = window.__ff; F.SLOT.mom = 1; F.spawnMany(4); });
  await page.waitForTimeout(200);
  await page.click('#spin'); await page.waitForTimeout(260);
  const fo = await page.evaluate(() => ({ focusT: +window.__ff.G.focusT.toFixed(2), body: document.body.classList.contains('focus') }));
  await page.screenshot({ path: out + '/1_spin_focus.png' });
  await page.waitForFunction(() => document.getElementById('sres').classList.contains('on') && !document.body.classList.contains('focus'), null, { timeout: 3000 }).catch(() => { });
  await page.waitForTimeout(100);
  const rs = await page.evaluate(() => ({ line: document.getElementById('sres').innerText, focus: document.body.classList.contains('focus') }));
  await page.screenshot({ path: out + '/2_spin_result_line.png' }); await grab(page, 'spin');
  ok('S2 a manual spin dims + slows the battle (30%) until the result, then reads it out in one line', fo.focusT > 0 && fo.body && !rs.focus && rs.line.length >= 4, JSON.stringify([fo, rs]));
  const slow = await page.evaluate(() => {
    const F = window.__ff, G = F.G; F.SLOT.mom = 1; const e = F.ENEMIES.find(x => x.on && x.st !== 4);
    if (!e) return null; F.trySpin(); const t0 = G.ct; F.update(F.STEP); const d1 = G.ct - t0;
    while (G.focusT > 0 || G.slowT > 0 || G.lootSlowT > 0 || G.hitstop > 0) F.update(F.STEP); const t1 = G.ct; F.update(F.STEP); const d2 = G.ct - t1; return { d1: +d1.toFixed(4), d2: +d2.toFixed(4) };
  });
  ok('S3 focus = the combat clock runs at 0.3x during the spin, 1x after', slow && Math.abs(slow.d1 / slow.d2 - 0.3) < 0.02, JSON.stringify(slow));
  // no timer-forced triples: 40 spins without the 22 s watchdog; forced only after 6 misses in a row
  const tri = await page.evaluate(() => {
    const F = window.__ff, G = F.G, S = F.SLOT; let forced = 0, early = 0, n = 0;
    for (let k = 0; k < 40; k++) { S.mom = 1; G.ct += 30; const pity = S.pity; F.trySpin(); n++; if (S.forced === 1) { forced++; if (pity < 6) early++; } while (S.spinning || S.resolveT > 0 || G.focusT > 0) F.update(F.STEP); }
    return { n, forced, early };
  });
  ok('S4 no timer-forced triples: a triple is forced only after 6 misses in a row (30 s gaps forced nothing early)', tri.early === 0, JSON.stringify(tri));

  // ---- 3) explanation cards + arrows ----
  await page.evaluate(() => { const F = window.__ff, G = F.G; F.meta().explOff = false; F.meta().expl = {}; for (const e of F.ENEMIES) e.on = false; G.breakT = 0; F.H.x = 292; F.H.y = 900; F.camSnap(); F.spawnGoblin(); });
  await page.waitForTimeout(300);
  const gc = await page.evaluate(() => ({ ex: window.__ff.EXPL.cur, txt: document.getElementById('expl').innerText, t0: window.__ff.G.time }));
  await page.screenshot({ path: out + '/3_goblin_card.png' }); await grab(page, 'card');
  await page.waitForTimeout(400);
  const frozen = await page.evaluate((t0) => window.__ff.G.time === t0, gc.t0);
  ok('E1 the first golden goblin stops the battle with a card: what it is + "follow the yellow arrow"', gc.ex === 'goblin' && /화살표/.test(gc.txt) && /10초/.test(gc.txt) && frozen, JSON.stringify(gc).slice(0, 160));
  await page.click('[data-a=explok]'); await page.waitForTimeout(250);
  // put the goblin off-screen: an arrow on the edge with its countdown
  await page.evaluate(() => { const F = window.__ff, g = F.ENEMIES.find(e => e.on && e.gob); g.x = 560; g.y = 80; });
  await page.waitForTimeout(250);
  const ar = await page.evaluate(() => { const els = [...document.querySelectorAll('#arw .aw')].filter(e => e.style.display === 'flex'); return els.map(e => ({ cls: e.className, txt: e.innerText, r: e.getBoundingClientRect().toJSON() })); });
  await page.screenshot({ path: out + '/4_goblin_arrow.png' });
  ok('E2 an off-screen goblin gets a gold edge arrow with its seconds left', ar.length >= 1 && /aw g/.test(ar[0].cls) && !/in/.test(ar[0].cls) && /고블린 \d+초/.test(ar[0].txt) && ar[0].r.x >= 0 && ar[0].r.right <= 390, JSON.stringify(ar));
  const seen = await page.evaluate(() => { const F = window.__ff; const a = F.explain('goblin'); return { again: a, cur: F.EXPL.cur }; });
  ok('E3 a card shows once per save', seen.again === false && seen.cur !== 'goblin', JSON.stringify(seen));
  // elite off-screen -> red arrow
  await page.evaluate(() => { const F = window.__ff; for (const e of F.ENEMIES) e.on = false; F.meta().expl.elite = 1; F.spawnMany(0); });
  const roul = await page.evaluate(() => { const F = window.__ff; const ids = []; F.G.evIdx = 0; for (let i = 0; i < 4; i++) { F.openEvent(); ids.push(F.G.ev.id); F.G.ev = null; F.G.state = 1; } return ids; });
  ok('E4 the chest roulette is gone: stop events are only crossroads / altar', roul.every(id => id === 'fork' || id === 'altar'), roul.join(','));
  // glossary
  await page.click('#pauseb'); await page.waitForTimeout(200); await page.click('[data-a=pguide]'); await page.waitForTimeout(150);
  const gl = await page.evaluate(() => document.getElementById('pause').innerText);
  await page.screenshot({ path: out + '/5_glossary.png' }); await grab(page, 'glossary');
  await page.click('[data-a=pback]'); await page.click('[data-a=pcont]');
  ok('E5 the pause menu guide holds the goal + a glossary of what was met', /게임 목표/.test(gl) && /용어집/.test(gl) && /황금 고블린/.test(gl), gl.replace(/\n/g, ' / ').slice(0, 160));

  // ---- 4) idle loses, playing gets further (fast-forwarded, same build) ----
  const runTo = async (mode) => page.evaluate((a) => {
    const F = window.__ff, G = F.G; F.meta().explOff = true; F.setAutoSpin(false); F.start(); F.god(false); F.input.bot = a.mode === 'play';
    for (let i = 0; i < 300 * 60 && G.state !== 3; i++) { if (a.mode === 'play' && i % 6 === 0) eval(a.bot); if (G.state === 9 && G.ev) F.eventChoose(0, true); F.update(F.STEP); }
    F.input.bot = false;
    return { wave: G.wave, t: +G.ct.toFixed(0), dead: G.state === 3, spins: F.stats().spins };
  }, { mode, bot: BOT });
  const idle = await runTo('idle');
  const plays = [await runTo('play'), await runTo('play'), await runTo('play')];
  const pw = plays.map(p => p.wave).sort((a, b) => a - b);
  // R19: the sword now carries the first rooms, so an idle hero no longer dies in wave 2 — but it still gets nowhere
  ok('B1 standing still (never spinning, never walking on) gets nowhere: dead or stuck at wave 2 or lower after 5 minutes', (idle.dead && idle.wave <= 3) || (idle.wave <= 2 && idle.t >= 290 && idle.spins === 0), JSON.stringify(idle));
  ok('B2 a player who spins and fights gets clearly further (3 runs: median >= wave 4, best >= 5, every run past idle)', pw[1] >= 4 && pw[2] >= 5 && pw[0] > idle.wave, JSON.stringify(plays));

  // ---- 5) fps, Latin, console ----
  await page.evaluate(() => { const F = window.__ff; F.meta().explOff = true; F.start(); F.god(true); F.spawnMany(40); for (const e of F.ENEMIES) if (e.on) e.hp = e.mhp = 1e9; });
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(() => window.__ff.fps());
  ok('F1 60 fps with 40 enemies', fps >= 57, fps.toFixed(1));
  ok('L1 no Latin letters', latin.length === 0, latin.join(' '));
  ok('C1 no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
  await browser.close();
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  process.exit(results.every(Boolean) ? 0 : 1);
})();

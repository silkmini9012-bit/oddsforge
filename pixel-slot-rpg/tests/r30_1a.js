// R30.1 urgent fixes (4): spin hides the slot panel (.sr class collision), the HUD ore label, "광석 50" texts cut by an
// ellipsis, the fork plaques following the hero (now pinned to the floor in front of their door).
// Usage: node tests/r30_1a.js [index.html path] [tag=after]   — run with the old build and tag=before for the "before" shots.
// 390x844 DPR 2. Screenshots -> screenshots/r30_1/<tag>_*.png
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r30_1');
fs.mkdirSync(out, { recursive: true });
const IDX = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '..', 'index.html'));
const TAG = process.argv[3] || 'after';
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '').slice(0, 1200)); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const shot = (page, n) => page.screenshot({ path: out + '/' + TAG + '_' + n + '.png' });

const fresh = (page) => page.evaluate(() => {
  const F = window.__ff; localStorage.clear(); F.reloadMeta(); F.meta().tutDone = true; F.meta().explOff = true; F.meta().stats.runs = 5;
  F.CLS.testAuto = true; F.start(true); F.god(true); F.setAutoSpin(false);
  for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnT = 99; F.G.waveSp = F.G.waveN;
  F.PARTY.tauntCd = 99; F.ASK.cd = 99; F.tfSkip(); F.TF.q.length = 0;
});
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; F.tfSkip(); F.TF.q.length = 0; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99; F.G.toast.t = 99; if (F.EXPL.cur) F.explClose(); });
const clearWave = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, w = G.wave;
  for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false;
    F.update(F.STEP);
  }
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
}, pick);
// every visible element whose text is cut (ellipsis / hidden overflow), optionally only those containing `needle`
const CUT = (needle) => `(function(){ const o = [];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || !e.offsetParent && cs.position !== 'fixed') continue;
    const t = (e.innerText || '').trim(); if (!t || (${JSON.stringify(needle)} && t.indexOf(${JSON.stringify(needle)}) < 0)) continue;
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());   // only boxes that hold text themselves
    const cut = own && (cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden' || cs.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 1;
    const r = e.getBoundingClientRect(), off = r.width > 0 && (r.left < -0.5 || r.right > innerWidth + 0.5);
    if (cut || off) o.push({ id: e.id, c: e.className, t: t.slice(0, 40), sw: e.scrollWidth, cw: e.clientWidth, l: Math.round(r.left), r: Math.round(r.right) });
  } return o; })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: 'none', legacy: false });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(IDX);
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);

  // ---------- B1 spin: #slotp stays put while the spin result line is up (3 spins in a row) ----------
  await fresh(page); await quiet(page); await page.waitForTimeout(300);
  const sp = [];
  for (let i = 0; i < 3; i++) {
    await T('SLOT.mom = maxMom(); SLOT.spinning = false; SLOT.resolveT = 0');
    const b0 = await page.evaluate(() => { const r = document.getElementById('slotp').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; });
    const sb = await page.locator('#spin').boundingBox();
    await page.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
    let worst = null, sawSr = false;
    for (let k = 0; k < 40; k++) {   // ~4 s: the spin and the 3.2 s result line
      await page.waitForTimeout(100);
      const m = await page.evaluate(() => { const r = document.getElementById('slotp').getBoundingClientRect(), hud = document.getElementById('hud'), s = document.getElementById('sres');
        return { top: Math.round(r.top), h: Math.round(r.height), hudH: Math.round(hud.getBoundingClientRect().height), sr: !!window.__ff.G.sres, cls: hud.className, sres: s.classList.contains('on') ? Math.round(s.getBoundingClientRect().bottom) : -1 }; });
      if (m.sr) { sawSr = true; m.big = /\bbig\b/.test(m.cls); m.bot = m.top + m.h; m.ok = m.big ? m.bot === 844 : m.top === 717 && m.h === 127; m.lineOk = m.sres > 0 && m.sres <= m.top; if (!worst || !m.ok || (worst.ok && !worst.lineOk && m.lineOk)) worst = worst && !worst.ok ? worst : m; if (i === 0 && k === 8) await shot(page, '1_spin_result'); }
    }
    sp.push({ before: b0, sawSr, worst });
  }
  // a big win ('#hud.big', by design) grows the panel upward; it stays docked at the bottom (844) either way
const spOk = sp.every(s => s.sawSr && s.worst && s.before[0] === 717 && s.before[1] === 127 && s.worst.ok && s.worst.lineOk);
  ok('B1 spin ×3: while the result line is up #slotp stays at top 717 · height 127 (a big win grows it upward, still docked at 844) and the line sits above the slot (HUD keeps full height)', spOk, JSON.stringify(sp));
  await grab(page, 'spin');

  // ---------- B2 the HUD ore: icon + number only, same as the souls ----------
  await fresh(page); await quiet(page);
  await page.evaluate(() => { const F = window.__ff; F.meta().ore = 36; F.G.oreRun = 0; F.G.souls = 12; });
  await page.waitForTimeout(900);   // past the 0.6 s pop (a scale) of a changed number
  const b2 = await page.evaluate(() => {
    const a = document.getElementById('hsl'), b = document.getElementById('hor'), cs = (e) => getComputedStyle(e);
    const ia = a.querySelector('.ic') || a.querySelector('i'), ib = b.querySelector('.ic') || b.querySelector('i');
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), ria = ia && ia.getBoundingClientRect(), rib = ib && ib.getBoundingClientRect();
    return { sl: a.innerText.trim(), or: b.innerText.trim(), fs: [cs(a).fontSize, cs(b).fontSize], gap: [cs(a).gap, cs(b).gap], ic: [ria && Math.round(ria.width), rib && Math.round(rib.width)], mid: [Math.round(ra.top + ra.height / 2), Math.round(rb.top + rb.height / 2)] };
  });
  const b2ok = b2.or === '36' && !/광석/.test(b2.or) && b2.fs[0] === b2.fs[1] && b2.gap[0] === b2.gap[1] && b2.ic[0] === b2.ic[1] && Math.abs(b2.mid[0] - b2.mid[1]) <= 1;
  await page.screenshot({ path: out + '/' + TAG + '_2_hud_res.png', clip: { x: 190, y: 0, width: 200, height: 80 } });
  ok('B2 HUD resources: ore is icon + number only ("36"), same font size, gap, icon size and line as the souls', b2ok, JSON.stringify(b2));

  // ---------- B3 every "광석 50" text reads whole (no ellipsis, nothing off screen) ----------
  const b3 = {};
  // a) the smith, ore short / ore enough (prompt + its 3 relic buttons)
  await fresh(page); await quiet(page);
  await page.evaluate(() => { const F = window.__ff; F.meta().ore = 36; F.G.oreRun = 0; F.G.rr = {}; const o = F.OBJ.find(o => o.k === 'smith' && !o.used); F.H.x = o.x; F.H.y = o.y + 8; F.camSnap(); });
  await page.waitForTimeout(400);
  b3.short = { txt: await page.evaluate(() => document.getElementById('op').innerText.replace(/\s+/g, ' ').trim()), cut: await page.evaluate(CUT('')) };
  await shot(page, '3a_smith_short');
  await page.evaluate(() => { window.__ff.G.oreRun += 30; }); await page.waitForTimeout(400);
  b3.rich = { txt: await page.evaluate(() => document.getElementById('op').innerText.replace(/\s+/g, ' | ').trim()), cut: await page.evaluate(CUT('')) };
  await shot(page, '3b_smith_rich');
  // b) the smith's explain card + the pause guide (glossary)
  await page.evaluate(() => { const F = window.__ff; F.meta().explOff = false; F.tune("explForce('smith')"); });
  await page.waitForTimeout(400);
  b3.expl = { txt: await page.evaluate(() => document.getElementById('expl').innerText.replace(/\s+/g, ' ').trim()), cut: await page.evaluate(CUT('')) };
  await shot(page, '3c_smith_explain');
  await page.evaluate(() => { const F = window.__ff; F.explClose(); F.tune('pauseOpen(); UI.pauseView = 1; renderPause()'); });
  await page.waitForTimeout(300);
  b3.guide = { has: await page.evaluate(() => /광석 50/.test(document.getElementById('pause').innerText)), cut: await page.evaluate(CUT('광석')) };
  await page.evaluate(() => { const el = [...document.querySelectorAll('#pause .guide div')].find(d => /광석 50/.test(d.innerText)); if (el) el.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(100);
  await shot(page, '3d_pause_guide');
  await page.evaluate(() => window.__ff.tune('pauseClose()'));
  // c) the toast "광석 N 부족"
  await page.evaluate(() => { const F = window.__ff; F.meta().ore = 0; F.G.oreRun = 0; F.tune("toastNow('광석 ' + SMITH_COST + ' 필요 · 50 부족', 'r')"); });
  await page.waitForTimeout(200);
  b3.toast = { cut: await page.evaluate(CUT('광석')) };
  await shot(page, '3e_toast');
  await grab(page, 'ore50');
  const allCut = [].concat(b3.short.cut, b3.rich.cut, b3.expl.cut, b3.guide.cut, b3.toast.cut).filter(c => !/^(mm|cv|c)$/.test(c.id));
  ok('B3 "광석 50" everywhere (smith short / smith with its 3 relics / explain card / pause guide / toast) reads whole: no ellipsis, nothing off screen',
    /광석 50/.test(b3.short.txt) && /광석 \| 50/.test(b3.rich.txt) && /광석 50/.test(b3.expl.txt) && b3.guide.has && allCut.length === 0, JSON.stringify({ b3, allCut }));

  // ---------- B4 the fork plaques: pinned to the floor in front of their door, scroll 1:1 with the room ----------
  await fresh(page); await quiet(page);
  await clearWave(page); await clearWave(page); await walkOn(page, -1); await clearWave(page);
  const pos = [['start', 0.5, 0.45], ['left', 0.2, 0.45], ['right', 0.8, 0.45], ['up', 0.5, 0.1], ['down', 0.5, 0.8]];
  const fk = [];
  await page.evaluate(() => { const F = window.__ff, r = F.RT.rooms[F.RT.cur]; F.H.x = (r.wx0 + r.wx1) / 2; F.H.y = r.wy0 + (r.wy1 - r.wy0) * 0.45; F.camSnap(); F.PARTY.scoutT = 0; F.COMP.bub.t = 0; });
  for (const [n, fx, fy] of pos) {
    // walk there (the camera follows smoothly, as in play), then let it settle
    await page.evaluate(([fx, fy]) => {
      const F = window.__ff, r = F.RT.rooms[F.RT.cur], H = F.H, tx = r.wx0 + (r.wx1 - r.wx0) * fx, ty = r.wy0 + (r.wy1 - r.wy0) * fy;
      for (let i = 0; i < 240; i++) { const dx = tx - H.x, dy = ty - H.y, d = Math.hypot(dx, dy); if (F.EXPL.cur) F.explClose(); F.input.bot = true; F.input.mx = d > 3 ? dx / d : 0; F.input.my = d > 3 ? dy / d : 0; F.update(F.STEP); }
      F.input.mx = F.input.my = 0; F.MSG.cur = null; F.COMP.bub.t = 0;
    }, [fx, fy]);
    await page.waitForTimeout(250);
    const m = await page.evaluate(() => {
      const F = window.__ff, r = F.RT.rooms[F.RT.cur], W = innerWidth, Hh = innerHeight;
      const els = [...document.querySelectorAll('#fkc .fc')];
      const doors = r.exits.slice(0, 2).map(id => F.RT.cors[id]).sort((a, b) => a.cx - b.cx);
      const ws = (x, y) => F.tune('(function(){const a=[0,0];worldToScreen(' + x + ',' + y + ',a);return a;})()');
      const tile = ws(r.wx0, r.wy0);
      const cards = els.map((e, i) => { const vis = e.style.display === 'block'; const b = e.getBoundingClientRect(); const d = doors[i], a = ws(d.cx, r.wy0 + 2);
        return { vis, l: +b.left.toFixed(1), t: +b.top.toFixed(1), w: Math.round(b.width), h: Math.round(b.height), cx: +(b.left + b.width / 2).toFixed(1), ax: +a[0].toFixed(1), ay: +a[1].toFixed(1), lines: vis ? e.innerText.split('\n').length : 0, onScr: b.right > 0 && b.left < W && b.bottom > 0 && b.top < Hh }; });
      return { tile: [+tile[0].toFixed(1), +tile[1].toFixed(1)], hero: [Math.round(F.H.x), Math.round(F.H.y)], cards, travel: F.G.travel, fork: r.kind };
    });
    m.n = n; fk.push(m);
    if (n !== 'down') await shot(page, '4_fork_' + n);
  }
  // deltas against the first frame: plaque y (and x) move exactly as the room tile does
  const base = fk[0], dl = fk.slice(1).map(m => ({ n: m.n, tile: [+(m.tile[0] - base.tile[0]).toFixed(1), +(m.tile[1] - base.tile[1]).toFixed(1)],
    cards: m.cards.map((c, i) => c.vis && base.cards[i].vis ? [+(c.cx - base.cards[i].cx).toFixed(1), +(c.t - base.cards[i].t).toFixed(1)] : null) }));
  console.log('FORK LOG ' + JSON.stringify({ base: { tile: base.tile, hero: base.hero, cards: base.cards }, frames: fk.slice(1).map(m => ({ n: m.n, hero: m.hero, tile: m.tile, cards: m.cards.map(c => [c.vis, c.cx, c.t, c.w]) })), deltas: dl }));
  const visAll = fk.filter(m => m.cards.every(c => c.vis));
  const pinned = dl.every(d => d.cards.every(c => !c || (Math.abs(c[0] - d.tile[0]) <= 1 && Math.abs(c[1] - d.tile[1]) <= 1)));
  const atDoor = visAll.every(m => m.cards.every(c => Math.abs(c.cx - c.ax) <= 1 && Math.abs(c.t - c.ay) <= 1));
  const narrow = visAll.every(m => m.cards.every(c => c.w <= 72 && c.lines >= 2));
  ok('B4 fork plaques: each sits on the floor in front of its own door (world (cx, wy0+2)), ≤72 px wide in 2+ lines, and moves 1:1 with the room tiles as the hero walks left/right/up/down (no follow, no edge clamp, no side push)',
    fk[0].fork === 'fork' && fk[0].travel && visAll.length >= 3 && pinned && atDoor && narrow, JSON.stringify({ dl, w: fk.map(m => m.cards.map(c => c.w)), atDoor, narrow, pinned }));

  ok('Z1 no latin on screen', latin.length === 0, latin.join(' | '));
  ok('Z2 no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('R30.1a [' + TAG + ']: ' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(0);
})();

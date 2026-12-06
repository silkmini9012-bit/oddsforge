// R9-2: scrolling battlefield, camera, minimap, 6 interactive objects, keeper discovery pins.
// R10-2: the battlefield is the adventure route now (camp -> forks -> rooms -> boss gate); world checks follow it.
// 390x844 DPR 2 (+ 360x780 / 430x932 layouts). Screenshots -> screenshots/r9. Usage: node tests/r92.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots', 'r9');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };

async function newPage(browser, w, h, dpr) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 2 });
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
// put the hero next to an object (by kind) and snap the camera
const goTo = (page, kind, dy) => page.evaluate(([k, dy]) => { const F = window.__ff, o = F.OBJ.find(o => o.k === k && !o.used); F.H.x = o.x; F.H.y = o.y + dy; F.camSnap(); return { x: o.x, y: o.y, id: o.id }; }, [kind, dy]);
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.tfSkip(); F.TF.q.length = 0; F.H.evolved = true; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.MSG.hist.length = 0; for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.waveT = 0; F.BRAIN.discT = 99; });

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser, 390, 844);
  await page.evaluate(() => { const F = window.__ff; F.meta().stats.runs = 3; F.start(); F.god(true); });
  await page.waitForTimeout(600);

  // ---- 1) world 3x3 + camera follow (real drags + a dash), minimap ----
  const w0 = await page.evaluate(() => { const F = window.__ff; return { world: F.WORLD, rooms: F.RT.rooms.length, n: F.OBJ.length, kinds: [...new Set(F.OBJ.map(o => o.k))].sort().join(','), inRoom: F.OBJ.every(o => { const r = F.RT.rooms[o.room]; return r && o.x > r.wx0 && o.x < r.wx1 && o.y > r.wy0 && o.y < r.wy1; }), gap: Math.min(...F.OBJ.flatMap((a, i) => F.OBJ.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y)))) }; });
  ok('W1 route world (600 wide, tall); 11 rooms; all 6 object kinds placed inside their rooms without overlap', w0.world.w === 600 && w0.world.h > 2000 && w0.rooms === 11 && w0.kinds === 'altar,chest,fountain,smith,stele,torch' && w0.inRoom && w0.gap >= 40, JSON.stringify(w0));
  const box = await page.locator('#c').boundingBox();
  const lost = [];
  let far = 0;
  const [s0x, s0y] = await page.evaluate(() => [window.__ff.H.x, window.__ff.H.y]);
  const dirs = [[1, 0.2], [0.3, 1], [-1, 0.4], [-0.2, -1], [1, -0.6]];
  for (let k = 0; k < dirs.length; k++) {
    const [dx, dy] = dirs[k], cx = 195, cy = 420;
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(80);
    await page.mouse.move(cx + dx * 16, cy + dy * 16); await page.waitForTimeout(16); await page.mouse.move(cx + dx * 26, cy + dy * 26);
    for (let t = 0; t < 14; t++) {
      await page.waitForTimeout(150);
      const s = await page.evaluate(() => { const F = window.__ff, p = F.worldToScreen(F.H.x, F.H.y), r = document.getElementById('slotp').getBoundingClientRect(); return { x: p[0], y: p[1], top: r.top, w: innerWidth, hx: F.H.x, hy: F.H.y }; });
      if (s.x < 8 || s.x > s.w - 8 || s.y < 30 || s.y > s.top - 4) lost.push(JSON.stringify(s));
      far = Math.max(far, Math.hypot(s.hx - s0x, s.hy - s0y));
    }
    if (k === 2) { await page.mouse.move(cx + dx * 26 + 70, cy + dy * 26); }   // a swipe dash out of the circle mid-run
    await page.mouse.up();
  }
  ok('W2 the camera never loses the hero over ~10 s of real drags + a dash (hero always inside the battle window)', lost.length === 0 && far > 80, 'travel ' + far.toFixed(0) + ' lost ' + lost.slice(0, 2).join(' '));
  await goTo(page, 'stele', 60); await page.waitForTimeout(700);
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(12); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: out + '/7_world_minimap.png' }); await grab(page, 'world');
  const mm = await page.evaluate(() => { const r = document.getElementById('mm').getBoundingClientRect(), c = document.querySelector('#mm canvas'), d = c.getContext('2d').getImageData(0, 0, 152, 152).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(innerWidth - r.right), painted: n }; });
  ok('W3 minimap 76x76 top-right, painted (hero / enemies / objects / companion / camera box)', mm.w === 76 && mm.h === 76 && mm.right >= 6 && mm.painted > 400, JSON.stringify(mm));
  await page.mouse.click(Math.round(390 - 8 - 38), 100); await page.waitForTimeout(250);
  const big = await page.evaluate(() => ({ big: document.getElementById('mm').classList.contains('big'), w: Math.round(document.getElementById('mm').getBoundingClientRect().width) }));
  await page.waitForTimeout(2600);
  const small = await page.evaluate(() => document.getElementById('mm').classList.contains('big'));
  ok('W4 tapping the minimap zooms it 3x for a moment', big.big && big.w >= 220 && !small, JSON.stringify([big, small]));
  const ro = await page.evaluate(() => { const F = window.__ff; F.H.x = F.RT.start.x; F.H.y = F.RT.start.y; F.camSnap(); for (const r of F.RT.rooms) r.seen = r.kind === 'camp' || r.kind === 'fork' && r.tier === 1; const a = window.FateAI.read().objects; for (const r of F.RT.rooms) r.seen = true; const o = window.FateAI.read().objects; return { early: [...new Set(a.map(x => x.kind))].join(','), kinds: [...new Set(o.filter(x => x.name).map(x => x.kind))].sort().join(','), n: o.length }; });
  ok('W5 FateAI.read().objects lists the world objects of rooms already seen (fog hides the rest)', ro.early === 'smith' && ro.n >= 12 && ro.kinds.split(',').length >= 4 && /stele/.test(ro.kinds) && /smith/.test(ro.kinds), JSON.stringify(ro));

  // ---- 2) blood altar: the one-line prompt, one real tap ----
  await quiet(page);
  await goTo(page, 'altar', 18); await page.evaluate(() => { window.__ff.WD.roll = 0.1; }); await page.waitForTimeout(400);   // R10-2: the altar rolls 70%; force a success here
  await page.screenshot({ path: out + '/8_altar_choice.png' }); await grab(page, 'altar');
  const a0 = await page.evaluate(() => ({ hp: window.__ff.H.hp, op: document.getElementById('op').innerText, on: document.getElementById('op').classList.contains('on') }));
  await page.click('#op button');
  await page.waitForTimeout(200);
  const a1 = await page.evaluate(() => ({ hp: window.__ff.H.hp, altarT: window.__ff.G.altarT, used: window.__ff.OBJ.find(o => o.k === 'altar').used }));
  ok('O1 피의 제단: compact prompt with the odds on its buttons (피 바치기 · 체력 25% · 성공 70% / 금화 걸기 · 반반); [피 바치기] tap -> HP -25%, success -> slot damage x2 for 3 waves', a0.on && /피 바치기\n체력 25% · 성공 70%/.test(a0.op) && /금화 걸기\n금화 \d+ · 반반/.test(a0.op) && Math.abs((a0.hp - a1.hp) - 250000) < 2 && a1.altarT > 0 && a1.used, JSON.stringify([a0, a1]));

  // ---- 3) ancient stele: stand 2 s ----
  await quiet(page);
  const sg0 = await page.evaluate(() => window.__ff.G.souls);
  await goTo(page, 'stele', 6); await page.waitForTimeout(2400);
  // R10: the keeper line waits its turn in the one message channel
  await page.waitForFunction(() => /글씨/.test(window.__ff.COMP.bub.s), null, { timeout: 7000 }).catch(() => { });
  const sg = await page.evaluate(() => ({ souls: window.__ff.G.souls, frag: window.__ff.meta().frag, bub: window.__ff.COMP.bub.s, bank: window.__ff.tune('LN.stele') }));
  ok('O2 고대 비석: 2 s read -> souls + codex fragment + keeper line (R22: one of 20 stele lines)', sg.souls > sg0 && sg.frag >= 1 && sg.bank.indexOf(sg.bub) >= 0, JSON.stringify({ souls: sg.souls, frag: sg.frag, bub: sg.bub }));

  // ---- 4) sealed chest: 3 guards, opens after they die ----
  await quiet(page);
  await goTo(page, 'chest', 30); await page.waitForTimeout(200);
  await page.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'chest' && !o.used); F.H.x = o.x; F.H.y = o.y + 8; });
  await page.waitForTimeout(400);
  const c0 = await page.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'chest' && o.st === 1); return { st: o && o.st, guards: F.ENEMIES.filter(e => e.on && e.chest === (o && o.id)).length, op: document.getElementById('op').innerText }; });
  await page.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'chest' && o.st === 1); F.H.y = o.y + 34; F.camSnap(); window.__chestId = o.id; for (const e of F.ENEMIES) if (e.on && e.chest === o.id) { e.hp = 1; e.x = F.H.x + 6; e.y = F.H.y; } });
  await page.waitForFunction(() => window.__ff.OBJ.some(o => o.id === window.__chestId && o.st === 2), null, { timeout: 8000, polling: 16 }).catch(() => { });
  await page.waitForTimeout(120);
  await page.screenshot({ path: out + '/9_chest_open.png' }); await grab(page, 'chest');
  const c1 = await page.evaluate(() => ({ open: window.__ff.OBJ.filter(o => o.k === 'chest' && o.st === 2).length, chests: window.__ff.ORBS.filter(o => o.on && o.k === 7).length + window.__ff.G.cards.filter(c => c.chest).length + (window.__ff.G.stats.loot.some(v => v > 0) ? 1 : 0) }));
  ok('O3 봉인된 보물상자: touching it summons 3 guards; killing them opens it into a graded chest', c0.st === 1 && c0.guards === 3 && /수호자/.test(c0.op) && c1.open >= 1 && c1.chests >= 1, JSON.stringify([c0, c1]));

  // ---- 5) wandering smith: ore 50, 3 options, a real tap (auto after 5 s is checked on a 2nd run below) ----
  await quiet(page);
  await page.evaluate(() => { window.__ff.meta().ore = 120; });
  await goTo(page, 'smith', 8); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/10_smith.png' }); await grab(page, 'smith');
  const s0 = await page.evaluate(() => ({ btn: document.querySelectorAll('#op button').length, txt: document.getElementById('op').innerText, ore: window.__ff.meta().ore }));
  await page.click('#op button >> nth=1'); await page.waitForTimeout(200);
  const s1 = await page.evaluate(() => ({ rr: Object.keys(window.__ff.G.rr), ore: window.__ff.meta().ore, used: window.__ff.OBJ.find(o => o.k === 'smith').used }));
  ok('O4 떠돌이 대장장이: 3 run-only relics for ore 50, one tap buys', s0.btn === 3 && /광석 50/.test(s0.txt) && /자동/.test(s0.txt) && s1.rr.length === 1 && s1.ore === s0.ore - 50 && s1.used, JSON.stringify([s0, s1]));

  // ---- 6) buff fountain ----
  await quiet(page);
  await page.evaluate(() => { const F = window.__ff; F.H.hp = F.H.mhp; });
  await goTo(page, 'fountain', 4); await page.waitForTimeout(300);
  const f1 = await page.evaluate(() => ({ atk: +window.__ff.AI.buf.atk.toFixed(1), used: window.__ff.OBJ.filter(o => o.k === 'fountain' && o.used).length }));
  await page.evaluate(() => { const F = window.__ff; F.H.hp = F.H.mhp * 0.3; });
  await goTo(page, 'fountain', 4); await page.waitForTimeout(300);
  const f2 = await page.evaluate(() => ({ hp: +(window.__ff.H.hp / window.__ff.H.mhp).toFixed(2), used: window.__ff.OBJ.filter(o => o.k === 'fountain' && o.used).length }));
  ok('O5 버프 샘: full HP -> 8 s attack +25%; low HP -> heal 30%; one use each', f1.atk > 7 && f1.used === 1 && f2.hp >= 0.59 && f2.used === 2, JSON.stringify([f1, f2]));

  // ---- 7) torch puzzle: fail (15 s retry), then light 3 -> portal -> 30 s bonus room ----
  await quiet(page);
  await page.evaluate(() => { window.__ff.KEEP.noTorch = true; });   // R11: the keeper lights one torch by itself (tests/r11.js C6); here the hero lights all three
  const t0 = await goTo(page, 'torch', 4); await page.waitForTimeout(250);
  await page.evaluate(() => { window.__ff.WD.torch.t = 0.05; }); await page.waitForTimeout(200);
  const tf = await page.evaluate(() => ({ lit: window.__ff.WD.torch.lit, cd: +window.__ff.WD.torch.cd.toFixed(1) }));
  await page.evaluate(() => { const F = window.__ff; F.H.x -= 70; F.WD.torch.cd = 0.05; }); await page.waitForTimeout(150);
  await goTo(page, 'torch', 4); await page.waitForTimeout(250);
  await goTo(page, 'torch', 4); await page.waitForTimeout(250);
  await page.evaluate(() => { const F = window.__ff, T = F.OBJ.filter(o => o.k === 'torch'); F.H.x = T.reduce((a, o) => a + o.x, 0) / 3 - 6; F.H.y = T.reduce((a, o) => a + o.y, 0) / 3 + 24; F.camSnap(); F.COMP.bub.t = 0; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/11_torch_puzzle.png' }); await grab(page, 'torch');
  const t2 = await page.evaluate(() => ({ lit: window.__ff.WD.torch.lit, op: document.getElementById('op').innerText }));
  await page.evaluate(() => { window.__ff.WD.roll = 0.2; });   // R10-2: the torches roll portal 50% / ambush 30% / curse 20%; force the portal
  await goTo(page, 'torch', 4); await page.waitForTimeout(300);
  const portal = await page.evaluate(() => { const p = window.__ff.OBJ.find(o => o.k === 'portal'); return p ? { x: p.x, y: p.y } : null; });
  await page.evaluate(() => { const F = window.__ff, p = F.OBJ.find(o => o.k === 'portal'); F.H.x = p.x; F.H.y = p.y + 4; });
  await page.waitForTimeout(400);
  const bon = await page.evaluate(() => { const F = window.__ff; return { T: +F.G.bonusT.toFixed(1), hx: F.H.x, hy: F.H.y, loot: F.ORBS.filter(o => o.on && (o.k === 6 || o.k === 7) && o.x < 180 && o.y > F.WORLD.h - 240).length, inBR: F.H.x < 160 && F.H.y > F.WORLD.h - 240, op: document.getElementById('op').innerText }; });
  await page.evaluate(() => { window.__ff.G.bonusT = 0.05; }); await page.waitForTimeout(300);
  const back = await page.evaluate(() => ({ T: window.__ff.G.bonusT, hx: window.__ff.H.x, hy: window.__ff.H.y }));
  ok('O6 횃불 퍼즐: a failed attempt relights after 15 s; 3 torches -> secret portal -> 30 s bonus room full of loot -> back', tf.lit === 0 && tf.cd > 14 && t2.lit === 2 && /횃불 2\/3/.test(t2.op) && portal && bon.T > 29 && bon.inBR && bon.loot >= 10 && /보너스 방/.test(bon.op) && back.T === 0 && Math.hypot(back.hx - portal.x, back.hy - portal.y) < 40, JSON.stringify([tf, t2, portal, bon, back]));

  // ---- 8) keeper discovery pin: an unused object within 200 -> pin + line; reaching it removes it ----
  await page.evaluate(() => { const F = window.__ff; F.start(); F.god(true); });
  await page.waitForTimeout(300);
  await quiet(page);
  await page.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'chest'), r = F.RT.rooms[o.room]; F.H.x = o.x < r.cx ? r.wx1 - 8 : r.wx0 + 8; F.H.y = r.wy1 - 8; F.COMP.x = F.H.x - 14; F.COMP.y = F.H.y; F.camSnap(); F.AI.pins.length = 0; F.BRAIN.discT = 0; F.COMP.said = {}; });
  await page.waitForFunction(() => window.__ff.AI.pins.length > 0, null, { timeout: 4000 }).catch(() => { });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/12_companion_pin.png' }); await grab(page, 'pin');
  const pn = await page.evaluate(() => { const F = window.__ff, p = F.AI.pins[0]; return { pin: p ? { x: p.x, y: p.y, label: p.label } : null, bub: document.getElementById('cbub').innerText, lbl: [...document.querySelectorAll('#pinl div')].filter(d => d.style.display === 'block').map(d => d.innerText), hit0: F.AI.pinHit, log: window.FateAI.log.filter(l => l.cmd === 'pin' && l.ok).length }; });
  // walk there with the stick (real drag toward the pin)
  for (let i = 0; i < 12; i++) {
    const v = await page.evaluate(() => { const F = window.__ff, p = F.AI.pins[0]; if (!p) return null; const dx = p.x - F.H.x, dy = p.y - F.H.y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    if (!v) break;
    await page.mouse.move(195, 420); await page.mouse.down(); await page.waitForTimeout(60);
    await page.mouse.move(195 + v[0] * 10, 420 + v[1] * 10); await page.waitForTimeout(16); await page.mouse.move(195 + v[0] * 24, 420 + v[1] * 24);
    await page.waitForTimeout(500); await page.mouse.up();
  }
  const pr = await page.evaluate(() => ({ pins: window.__ff.AI.pins.length, hit: window.__ff.AI.pinHit }));
  ok('P1 keeper discovers an object within 200 -> act(pin) + bubble + world/minimap pin label', pn.pin && pn.log >= 1 && pn.bub.length > 0 && pn.lbl.length >= 1, JSON.stringify(pn));
  ok('P2 walking (real drags) to the pin removes it', pr.pins === 0 && pr.hit > pn.hit0, JSON.stringify(pr));
  // smith auto purchase after 5 s
  await quiet(page);
  await page.evaluate(() => { window.__ff.meta().ore = 60; });
  await goTo(page, 'smith', 8); await page.waitForTimeout(5600);
  const auto = await page.evaluate(() => ({ rr: Object.keys(window.__ff.G.rr), ore: window.__ff.meta().ore }));
  ok('O7 smith auto-picks the first relic after 5 s', auto.rr.length === 1 && auto.ore === 10, JSON.stringify(auto));

  // ---- 9) 40 enemies on screen + 30 off screen, 60 fps ----
  await page.evaluate(() => { const F = window.__ff; F.H.x = F.RT.start.x; F.H.y = F.RT.start.y - 40; F.camSnap(); F.spawnMany(40); for (const e of F.ENEMIES) if (e.on) { e.hp = 1e9; e.mhp = 1e9; } });
  await page.waitForTimeout(3500);
  const fps = await page.evaluate(() => ({ fps: window.__ff.fps(), alive: window.__ff.ENEMIES.filter(e => e.on).length }));
  ok('Z1 40 enemies on screen, 60 fps', fps.fps >= 55 && fps.alive >= 40, JSON.stringify(fps));
  ok('Z2 no console errors (390x844)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
  await page.context().close();

  // ---- 10) 360x780 / 430x932 layouts ----
  for (const [w, h] of [[360, 780], [430, 932]]) {
    const p2 = await newPage(browser, w, h, 2);
    await p2.evaluate(() => { const F = window.__ff; F.meta().ore = 100; F.start(); F.god(true); const o = F.OBJ.find(o => o.k === 'smith'); F.H.x = o.x; F.H.y = o.y + 8; F.camSnap(); });
    await p2.waitForTimeout(700);
    await p2.screenshot({ path: out + '/13_layout_' + w + 'x' + h + '.png' }); await grab(p2, 'l' + w);
    const L = await p2.evaluate(() => {
      const R = (id) => document.getElementById(id).getBoundingClientRect();
      const mm = R('mm'), hp = document.querySelector('#hud .hp').getBoundingClientRect(), tr = document.querySelector('#hud .tr').getBoundingClientRect(), op = R('op'), sp = R('slotp');
      const btns = [...document.querySelectorAll('#op button')].map(b => b.getBoundingClientRect());
      return { mmIn: mm.right <= innerWidth && mm.left > hp.right, mmBelowTr: mm.top >= tr.bottom - 2, opIn: op.left >= 0 && op.right <= innerWidth && op.bottom <= sp.top, btnIn: btns.every(b => b.left >= 0 && b.right <= innerWidth && b.height >= 36), sw: document.documentElement.scrollWidth <= innerWidth, n: btns.length };
    });
    ok('L ' + w + 'x' + h + ': minimap clear of the HP bar / currency, prompt + 3 buttons fit above the slot bar, no overflow', L.mmIn && L.mmBelowTr && L.opIn && L.btnIn && L.sw && L.n === 3, JSON.stringify(L));
    ok('L ' + w + 'x' + h + ' no console errors', p2._errs.length === 0, p2._errs.slice(0, 3).join(' | '));
    await p2.context().close();
  }
  ok('Z3 no Latin letters on screen', latin.length === 0, latin.join(' '));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
})();

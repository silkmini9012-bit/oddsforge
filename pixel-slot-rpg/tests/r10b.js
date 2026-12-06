// R10 part 2: the adventure route and uncertain events. 390x844 DPR 2.
//  - no square arena: 야영지 → 갈림길 → 구역 방 → … → 폭군의 방, a new layout every run, doors that open on a clear
//  - fork doors with door cards (R14: where / 보상 / 위험); torch 50/30/20; altar 70% / 50%; chest 30%; elite % — all on screen and real
//  - enemies only inside the hero's room, never in walls; early waves: a player who spins gets through, idle loses
// Screenshots -> screenshots/r10b. Usage: node tests/r10b.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r10b');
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
// finish the current wave right now (kills the wave's enemies; the game itself then opens the door or counts down)
const clearWave = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, w = G.wave;
  for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false;
    F.update(F.STEP);
  }
  return { wave: G.wave, travel: G.travel };
});
// walk the open path in game time (the same arrow target the player sees) until the next room starts
const walkOn = (page, pick) => page.evaluate((pick) => {
  const F = window.__ff, G = F.G, H = F.H, w = G.wave;
  for (let i = 0; i < 60 * 30 && G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    if (pick >= 0 && F.RT.pick < 0 && F.RT.rooms[F.RT.from] && F.RT.rooms[F.RT.from].kind === 'fork') F.forkPick(pick);
    const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; }
    F.update(F.STEP);
  }
  F.input.mx = F.input.my = 0;
  return { wave: G.wave, travel: G.travel, room: F.RT.cur >= 0 ? F.RT.rooms[F.RT.cur].kind : 'corridor', waveFrom: w };
}, pick);
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.tfSkip(); F.TF.q.length = 0; F.H.evolved = true; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.MSG.hist.length = 0; F.BRAIN.discT = 99; if (F.EXPL.cur) F.explClose(); });

(async () => {
  const browser = await chromium.launch();

  // ---- 1) the route: structure, a new layout each run ----
  {
    const page = await newPage(browser, 1);
    const runs = await page.evaluate(() => {
      const F = window.__ff, res = [];
      F.meta().tutDone = true; F.meta().explOff = true;
      for (let k = 0; k < 6; k++) {
        F.start(true);
        const R = F.RT.rooms, C = F.RT.cors;
        const tiers = R.map(r => r.tier), kinds = R.map(r => r.kind);
        // going up the screen = going forward: every tier sits above the previous one
        let up = true; for (const c of C) if (!(R[c.to].y1 <= R[c.from].y0 + 4 && R[c.to].tier === R[c.from].tier + 1)) up = false;
        let overlap = 0; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) overlap++; }
        const BR = F.WORLD; // bonus room is below-left, outside every room
        res.push({ sig: R.map(r => r.zone || r.kind[0]).join('') + '|' + R.map(r => r.x0 + ',' + r.y0).join(';'), zones: R.filter(r => r.kind === 'zone').map(r => r.zone).join(','),
          order: kinds.join(','), tiers: tiers.join(''), up, overlap, cors: C.length, closed: C.every(c => !c.open), start: F.RT.rooms[F.RT.cur].kind,
          forkPairsDiffer: [2, 4, 6].every(t => { const z = R.filter(r => r.tier === t); return z.length === 2 && z[0].zone !== z[1].zone; }),
          allKinds: ['ruin', 'vault', 'shrine', 'spring', 'nest'].every(z => R.some(r => r.zone === z)), torches: F.OBJ.filter(o => o.k === 'torch').length });
      }
      return res;
    });
    const sigs = new Set(runs.map(r => r.sig)), zs = new Set(runs.map(r => r.zones));
    const r0 = runs[0];
    ok('R1 route: 야영지 → 갈림길 → 구역 방 ×2 → … → 폭군의 방 (11 rooms, 13 doors, each step further up the screen, no overlap)',
      runs.every(r => r.order === 'camp,fork,zone,zone,fork,zone,zone,fork,zone,zone,boss' && r.tiers === '01223445667' && r.up && r.overlap === 0 && r.cors === 13 && r.forkPairsDiffer && r.allKinds && r.torches === 3),
      JSON.stringify({ order: r0.order, tiers: r0.tiers, up: runs.map(r => r.up), overlap: runs.map(r => r.overlap) }));
    ok('R2 a different layout every run (6 runs: 6 different maps, zone draws differ)', sigs.size === 6 && zs.size >= 4, 'maps ' + sigs.size + ' · zone orders ' + [...zs].slice(0, 3).join(' / '));
    ok('R3 the run starts in the camp with every door closed', runs.every(r => r.start === 'camp' && r.closed), JSON.stringify(runs.map(r => r.start + ':' + r.closed)));
    await page.context().close();
  }

  // ---- 2) doors, the path arrow, the fork (real taps), entering a room starts its wave ----
  const page = await newPage(browser, 2);
  await page.evaluate(() => { const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.start(true); F.god(true); });
  await page.waitForTimeout(500);
  await quiet(page);
  await page.screenshot({ path: out + '/1_camp_start.png' }); await grab(page, 'camp');
  // a real drag straight up for ~2.5 s: the closed door holds the hero inside the camp
  {
    const camp0 = await page.evaluate(() => { const F = window.__ff; for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnAcc = -99; return F.RT.rooms[0].wy0; });
    await page.mouse.move(195, 430); await page.mouse.down(); await page.waitForTimeout(60);
    await page.mouse.move(195, 410); await page.waitForTimeout(16); await page.mouse.move(195, 395);
    await page.waitForTimeout(2600);
    const held = await page.evaluate(() => { const F = window.__ff; return { y: Math.round(F.H.y), cur: F.RT.cur, room: F.RT.rooms[0].wy0 }; });
    await page.mouse.up();
    await page.evaluate(() => { window.__ff.G.spawnAcc = 0; });
    ok('D1 before the camp is cleared its door is shut: a real drag up stops at the wall', held.cur === 0 && held.y >= camp0 - 1, JSON.stringify(held));
  }
  // clear waves 1 and 2 -> the door opens, HUD says where to go, a green arrow points the way
  await clearWave(page);
  const w2 = await clearWave(page);
  await page.waitForTimeout(400); await quiet(page);
  await page.evaluate(() => { const F = window.__ff, c = F.RT.cors[0]; F.H.y = F.RT.rooms[0].wy1 - 6; F.camSnap(); });
  await page.waitForTimeout(500);
  const open1 = await page.evaluate(() => {
    const F = window.__ff, aw = [...document.querySelectorAll('#arw .aw')].filter(e => e.style.display === 'flex').map(e => e.innerText.trim());
    return { travel: F.G.travel, wave: F.G.wave, door: F.RT.cors[0].open, hud: document.getElementById('wv').innerText, arrows: aw, op: document.getElementById('op').innerText, walk: F.walkIn(F.RT.cors[0].cx, (F.RT.cors[0].y0 + F.RT.cors[0].y1) / 2) };
  });
  await page.screenshot({ path: out + '/2_path_open_arrow.png' }); await grab(page, 'path');
  ok('D2 clearing the camp (wave 2) opens its door: HUD "다음 방으로", green arrow "다음 방", a short prompt "길이 열렸다" (R20: no long sentences over the field), corridor walkable', w2.travel && open1.door && open1.walk && /다음 방으로/.test(open1.hud) && open1.arrows.some(a => /다음 방/.test(a)) && open1.op === '길이 열렸다', JSON.stringify(open1));
  // nothing spawns while the path is open
  const calm = await page.evaluate(() => { const F = window.__ff; let n = 0; for (let i = 0; i < 300; i++) { F.update(F.STEP); } for (const e of F.ENEMIES) if (e.on && e.st !== 4) n++; return { n, wave: F.G.wave }; });
  // walk with real drags along the arrow into the fork room
  for (let i = 0; i < 30; i++) {
    const v = await page.evaluate(() => { const F = window.__ff, g = F.routeGoal(); if (!g) return null; const dx = g.x - F.H.x, dy = g.y - F.H.y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    if (!v) break;
    await page.mouse.move(195, 430); await page.mouse.down(); await page.waitForTimeout(40);
    await page.mouse.move(195 + v[0] * 10, 430 + v[1] * 10); await page.waitForTimeout(16); await page.mouse.move(195 + v[0] * 26, 430 + v[1] * 26);
    await page.waitForTimeout(450); await page.mouse.up();
  }
  await page.waitForTimeout(200);
  const in3 = await page.evaluate(() => { const F = window.__ff; return { wave: F.G.wave, travel: F.G.travel, room: F.RT.cur >= 0 ? F.RT.rooms[F.RT.cur].kind : '-', doors: F.RT.cors.filter(c => c.open).length, back: F.walkIn(F.RT.cors[0].cx, (F.RT.cors[0].y0 + F.RT.cors[0].y1) / 2) }; });
  ok('D3 nothing spawns while the path is open; walking (real drags) into the fork starts wave 3 and the door behind closes', calm.n === 0 && calm.wave === 2 && in3.wave === 3 && !in3.travel && in3.room === 'fork' && in3.doors === 0 && !in3.back, JSON.stringify([calm, in3]));

  // the fork: clear wave 3 -> R17: the choice is written on the floor under each door (where / 보상 / 위험), nothing else;
  // a tap on the floor text does nothing; walking into the right door shuts the other one
  await clearWave(page);
  await page.waitForTimeout(300); await quiet(page);
  await page.evaluate(() => { const F = window.__ff, f = F.RT.rooms[F.RT.from]; F.H.x = f.cx; F.H.y = f.cy + 10; F.camSnap(); });
  await page.waitForTimeout(600);
  const fk = await page.evaluate(() => {
    const F = window.__ff, f = F.RT.rooms[F.RT.from], vis = e => e.offsetParent !== null && getComputedStyle(e).display !== 'none';
    const cards = [...document.querySelectorAll('#fkc .fc')].filter(vis).map(e => [...e.children].map(c => c.innerText.trim()));
    const ex = f.exits, lx = F.RT.cors[ex[0]].cx <= F.RT.cors[ex[1]].cx ? [0, 1] : [1, 0];
    const zs = lx.map(k => F.RT.rooms[F.RT.cors[ex[k]].to]);
    return { kind: f.kind, open: ex.map(id => F.RT.cors[id].open), cards, tags: [...document.querySelectorAll('#rlbl div')].filter(vis).length, opBtns: document.querySelectorAll('#op button').length, opOn: document.getElementById('op').classList.contains('on'),
      zones: zs.map(z => z.zone), names: zs.map(z => F.ZONES[z.zone].n), rew: zs.map(z => F.ZONES[z.zone].rew), els: zs.map(z => F.ZONES[z.zone].el), scouted: zs.map(z => !!z.scouted), elPre: zs.map(z => z.elPre), right: lx[1] };
  });
  await page.screenshot({ path: out + '/3_fork_tags_odds.png' }); await grab(page, 'fork');
  const cardOk = fk.cards.length === 2 && fk.cards.every((c, i) => {
    const el = fk.scouted[i] && fk.elPre[i] !== undefined ? (fk.elPre[i] ? '정예 나옴!' : '정예 없음') : fk.els[i] >= 1 ? '정예 나옴!' : fk.els[i] <= 0 ? '정예 없음' : '정예 ' + Math.round(fk.els[i] * 100) + '%';
    return c.length === 3 && c[0].includes(fk.names[i]) && c[1] === '보상 ' + fk.rew[i] && c[2].startsWith('위험 ' + el) && (!fk.scouted[i] || !/\d+%/.test(c.join(' ')));
  });
  ok('F1 fork (R17): both doors open; floor text under each door — name, 보상 (the zone reward), 위험 (elite: scouted truth or the zone %, never both) — and no other fork UI (no tags, no #op buttons)', fk.kind === 'fork' && fk.open.every(Boolean) && cardOk && fk.tags === 0 && fk.opBtns === 0 && !fk.opOn, JSON.stringify(fk));
  const rb = await page.locator('#fkc .fc >> nth=1').boundingBox();
  await page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.waitForTimeout(150);
  const tapPick = await page.evaluate(() => window.__ff.RT.pick);
  await page.evaluate((right) => {   // walk into the right door
    const F = window.__ff, H = F.H, f = F.RT.rooms[F.RT.from], c = F.RT.cors[f.exits[right]];
    for (let i = 0; i < 60 * 10 && F.RT.pick < 0; i++) { const tx = c.cx, ty = Math.abs(H.x - c.cx) > 3 ? H.y : (c.y0 + c.y1) / 2, dx = tx - H.x, dy = ty - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; F.update(F.STEP); }
    F.input.mx = F.input.my = 0;
  }, fk.right);
  await page.waitForTimeout(100);
  const pk = await page.evaluate((right) => { const F = window.__ff, f = F.RT.rooms[F.RT.from], a = F.RT.cors[f.exits[0]], b = F.RT.cors[f.exits[1]]; return { pick: F.RT.pick, right, shut: [a.shut, b.shut], open: [a.open, b.open], walk: [F.walkIn(a.cx, (a.y0 + a.y1) / 2), F.walkIn(b.cx, (b.y0 + b.y1) / 2)], ban: document.getElementById('ban').innerText }; }, fk.right);
  await page.screenshot({ path: out + '/4_fork_picked.png' }); await grab(page, 'pick');
  pk.tapPick = tapPick;
  ok('F2 a click on the floor text picks nothing; walking into the right door: the other door shuts for good (red bars, not walkable), banner says where you go', tapPick === -1 && pk.pick === pk.right && pk.shut[1 - pk.right] && !pk.shut[pk.right] && !pk.walk[1 - pk.right] && pk.walk[pk.right] && pk.open[pk.right] && /로 갑니다/.test(pk.ban), JSON.stringify(pk));
  const w4 = await walkOn(page, -1);
  await page.waitForFunction(() => /4 웨이브/.test(document.getElementById('ban').innerText), null, { timeout: 4000 }).catch(() => {});   // R17: picked at the door, so "…로 갑니다" is still up for a moment
  const z4 = await page.evaluate(() => { const F = window.__ff, r = F.RT.rooms[F.RT.cur]; return { side: r.side, zone: r.zone, el: F.ZONES[r.zone].el, roll: r.elRoll, ban: document.getElementById('ban').innerText, queueEl: F.G.qLen }; });
  await page.screenshot({ path: out + '/5_zone_enter.png' }); await grab(page, 'zone');
  ok('F3 entering the chosen room starts wave 4 there; the banner names the room and whether its elite (by its %) came', w4.wave === 4 && z4.side === 1 && /4 웨이브/.test(z4.ban) && /정예 (출현|없음)/.test(z4.ban) && (z4.el === 0 ? !z4.roll : z4.el === 1 ? z4.roll : true), JSON.stringify([w4, z4]));

  // enemies come out inside the hero's room, never in a wall (2 px slack: the wall art starts 5 px outside the feet rect)
  {
    const sp = await page.evaluate(() => {
      const F = window.__ff, r = F.RT.rooms[F.RT.cur]; let inRoom = 0, n = 0, wall = 0;
      F.spawnMany(14);
      for (const e of F.ENEMIES) if (e.on && e.st !== 4) { n++; if (e.x >= r.wx0 - 1 && e.x <= r.wx1 + 1 && e.y >= r.wy0 - 1 && e.y <= r.wy1 + 1) inRoom++; }
      for (let i = 0; i < 600; i++) { F.update(F.STEP); if (i % 30 === 0) for (const e of F.ENEMIES) if (e.on && e.st !== 4 && !F.walkIn(e.x, e.y, 2)) wall++; }
      return { n, inRoom, wall, hero: F.walkIn(F.H.x, F.H.y) };
    });
    ok('S1 enemies spawn inside the hero\'s room and stay out of the walls and the other rooms (10 s sampled)', sp.n >= 14 && sp.inRoom === sp.n && sp.wall === 0 && sp.hero, JSON.stringify(sp));
  }
  await page.context().close();

  // ---- 3) uncertain events: odds on screen, results really random at those odds ----
  {
    const p = await newPage(browser, 2);
    await p.evaluate(() => { const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.start(true); F.god(true); for (const r of F.RT.rooms) r.seen = true; });
    await p.waitForTimeout(300); await quiet(p);
    // torch: prompt shows the three odds; then 600 resolved puzzles (real Math.random) land near 50/30/20
    await p.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'torch'); F.H.x = o.x + 30; F.H.y = o.y + 6; F.camSnap(); for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnAcc = -999; });
    await p.waitForTimeout(500);
    const tq = await p.evaluate(() => document.getElementById('op').innerText);
    await p.screenshot({ path: out + '/6_torch_odds.png' }); await grab(p, 'torch');
    const dist = await p.evaluate(() => {
      const F = window.__ff, c = { portal: 0, ambush: 0, curse: 0 };
      const keep = F.OBJ.slice();
      for (let i = 0; i < 600; i++) {
        F.WD.torch.lit = 0; F.WD.torch.cd = 0; for (const o of F.OBJ) if (o.k === 'torch') o.used = false;
        for (const o of F.OBJ.filter(o => o.k === 'torch')) { F.H.x = o.x; F.H.y = o.y + 4; F.update(F.STEP); }
        c[F.WD.torchRes]++;
        for (const e of F.ENEMIES) e.on = false; F.G.rr = {}; F.G.curseW = 0; F.WD.amb = null;
        F.OBJ.length = 0; for (const o of keep) F.OBJ.push(o);
      }
      return c;
    });
    ok('E1 torch: a short prompt (≤12 characters, R20); the odds 포탈 50% · 매복 30% · 저주+유물 20% are on its explanation card; 600 real rolls land on those odds (±6%)', tq.split('\n')[0].length <= 12 && /포탈 50% · 매복\(이기면 상자\) 30% · 저주\+유물 20%/.test(await p.evaluate(() => window.__ff.EXPLS.torch.b)) && Math.abs(dist.portal / 600 - 0.5) < 0.06 && Math.abs(dist.ambush / 600 - 0.3) < 0.06 && Math.abs(dist.curse / 600 - 0.2) < 0.06, tq.split('\n')[0] + ' · ' + JSON.stringify(dist));
    // each torch outcome does what it says
    const outc = await p.evaluate(() => {
      const F = window.__ff, T = F.OBJ.filter(o => o.k === 'torch'), res = {};
      const light = (roll) => { F.WD.torch.lit = 0; F.WD.torch.cd = 0; for (const o of T) o.used = false; F.WD.roll = -1; for (let i = 0; i < T.length; i++) { if (i === 2) F.WD.roll = roll; F.H.x = T[i].x; F.H.y = T[i].y + 4; F.update(F.STEP); } };
      light(0.1); res.portal = { res: F.WD.torchRes, portal: F.OBJ.some(o => o.k === 'portal' && !o.used) };
      F.OBJ.splice(F.OBJ.findIndex(o => o.k === 'portal'), 1);
      light(0.6); const amb = F.ENEMIES.filter(e => e.on && e.chest === -1 && e.st !== 4);
      res.ambush = { res: F.WD.torchRes, n: amb.length, elite: amb.some(e => e.def.elite) };
      const chests0 = F.ORBS.filter(o => o.on && o.k === 7).length;
      for (const e of amb) e.on = false; F.update(F.STEP); F.update(F.STEP);
      res.ambush.chest = F.ORBS.filter(o => o.on && o.k === 7).length > chests0 || F.G.cards.some(c => c.chest);
      F.G.rr = {};
      light(0.9); res.curse = { res: F.WD.torchRes, cursed: F.cursed(), taken: +(F.rrTaken() / (F.G.rr.plate ? 0.85 : 1)).toFixed(2), relics: Object.keys(F.G.rr).length, until: F.G.curseW - F.G.wave };
      return res;
    });
    await p.waitForTimeout(300);
    await p.screenshot({ path: out + '/7_torch_curse.png' }); await grab(p, 'curse');
    ok('E2 torch outcomes: portal opens a secret portal; ambush = 4 foes + elite, beating them drops a graded chest; curse = a free relic + 25% more damage taken for 3 waves',
      outc.portal.res === 'portal' && outc.portal.portal && outc.ambush.res === 'ambush' && outc.ambush.n === 5 && outc.ambush.elite && outc.ambush.chest && outc.curse.res === 'curse' && outc.curse.cursed && outc.curse.taken === 1.25 && outc.curse.relics === 1 && outc.curse.until === 2, JSON.stringify(outc));
    // altar: two buttons with odds; a real tap; then the odds over many offers
    await quiet(p);
    await p.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'altar'); F.G.gold = 40; F.H.x = o.x; F.H.y = o.y + 16; F.camSnap(); for (const e of F.ENEMIES) e.on = false; });
    await p.waitForTimeout(500);
    const al = await p.evaluate(() => ({ btns: [...document.querySelectorAll('#op button')].map(b => b.innerText.trim()), s: document.getElementById('op').innerText.split('\n')[0] }));
    await p.screenshot({ path: out + '/8_altar_odds.png' }); await grab(p, 'altar');
    await p.evaluate(() => { window.__ff.WD.roll = 0.95; });     // force a miss for the real tap: HP is paid, nothing gained
    const hp0 = await p.evaluate(() => window.__ff.H.hp);
    await p.click('#op button >> nth=0'); await p.waitForTimeout(250);
    const miss = await p.evaluate(() => { const F = window.__ff, o = F.OBJ.find(o => o.k === 'altar'); return { res: o.res, altarT: F.G.altarT, ban: document.getElementById('ban').innerText }; });
    const hp1 = await p.evaluate(() => window.__ff.H.hp);
    const st = await p.evaluate(() => {
      const F = window.__ff, o = F.OBJ.find(o => o.k === 'altar'); let win = 0, gw = 0;
      for (let i = 0; i < 800; i++) { o.used = false; F.G.altarT = 0; F.objAct(o.id, 0); if (o.res === 'blood_win') win++; }
      for (let i = 0; i < 800; i++) { o.used = false; F.G.gold = 10; F.objAct(o.id, 1); if (o.res === 'gold_win') gw++; }
      return { blood: win / 800, gold: gw / 800 };
    });
    ok('E3 altar (R20: compact): title "피의 제단", two buttons side by side "피 바치기 / 체력 25% · 성공 70%" and "금화 걸기 / 금화 N · 반반"; a forced miss costs HP only; 800 rolls each ≈ 70% / 50%',
      al.btns.length === 2 && al.s === '피의 제단' && /^피 바치기\n체력 25% · 성공 70%$/.test(al.btns[0]) && /^금화 걸기\n금화 \d+ · 반반$/.test(al.btns[1]) && miss.res === 'blood_lose' && miss.altarT === 0 && hp1 < hp0 && Math.abs(st.blood - 0.7) < 0.05 && Math.abs(st.gold - 0.5) < 0.05, JSON.stringify([al, miss, st]));
    // chest: odds on the prompt; 30% hero-or-better
    const ch = await p.evaluate(() => {
      const F = window.__ff, o = F.OBJ.find(o => o.k === 'chest'); F.H.x = o.x + 30; F.H.y = o.y; F.update(F.STEP);
      const s = F.WD.near && F.WD.near.s; let hero = 0;
      for (let i = 0; i < 600; i++) { o.st = 1; o.used = false; F.update(F.STEP); if (o.grade >= 3) hero++; o.st = 0; }
      return { s, hero: hero / 600 };
    });
    ok('E4 sealed chest: a short prompt "봉인된 상자 · 수호자 3기" (R20); the 30% hero+ odds are on its explanation card; 600 openings give ≈30% hero+', ch.s === '봉인된 상자 · 수호자 3기' && /영웅 등급 이상이 나올 확률 30%/.test(await p.evaluate(() => window.__ff.EXPLS.chest.b)) && Math.abs(ch.hero - 0.3) < 0.06, JSON.stringify(ch));
    // elite chance per room: as tagged
    const el = await p.evaluate(() => {
      const F = window.__ff, G = F.G, R = F.RT.rooms, out = {};
      for (const z of ['spring', 'ruin', 'vault', 'nest']) {
        const r = R.find(x => x.zone === z) || R.find(x => x.kind === 'zone'); if (r.zone !== z) { r.zone = z; }
        let n = 0;
        for (let i = 0; i < 300; i++) { G.wave = r.tier === 2 ? 3 : r.tier === 4 ? 6 : 9; G.travel = true; F.enterRoom(r); if (r.elRoll) n++; for (const e of F.ENEMIES) e.on = false; }
        out[z] = +(n / 300).toFixed(2);
      }
      return out;
    });
    ok('E5 the elite % on each door tag is the real chance (샘터 0% · 폐허 30% · 보물고 50% · 둥지 100%)', el.spring === 0 && Math.abs(el.ruin - 0.3) < 0.08 && Math.abs(el.vault - 0.5) < 0.08 && el.nest === 1, JSON.stringify(el));
    ok('E6 no console errors (events)', p._errs.length === 0, p._errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- 4) a whole run along the route: camp to the tyrant, the minimap shows only what was seen ----
  {
    const p = await newPage(browser, 2);
    await p.evaluate(() => { const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.start(true); F.god(true); });
    await p.waitForTimeout(300);
    const fog0 = await p.evaluate(() => window.__ff.RT.rooms.filter(r => r.seen).length);
    const trail = [];
    let shotGate = false, shotMini = false;
    for (let k = 0; k < 11; k++) {
      const c = await clearWave(p);
      if (c.travel) {
        const from = await p.evaluate(() => window.__ff.RT.rooms[window.__ff.RT.from].tier);
        if (from === 6 && !shotGate) { await quiet(p); await p.evaluate(() => { const F = window.__ff, f = F.RT.rooms[F.RT.from]; F.H.x = F.RT.cors[f.exits.find(id => !F.RT.cors[id].shut)].cx; F.H.y = f.wy0 + 30; F.camSnap(); }); await p.waitForTimeout(600); await p.screenshot({ path: out + '/9_boss_gate.png' }); await grab(p, 'gate'); shotGate = true; }
        if (from === 3 && !shotMini) { await p.evaluate(() => { document.getElementById('mm').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await p.waitForTimeout(300); await p.screenshot({ path: out + '/10_minimap_route.png' }); shotMini = true; }
        const wk = await walkOn(p, k % 2);
        trail.push(wk.wave + ':' + wk.room);
      } else trail.push(c.wave + ':same');
    }
    const fin = await p.evaluate(() => { const F = window.__ff; let boss = null; for (let i = 0; i < 400 && !boss; i++) { F.update(F.STEP); boss = F.ENEMIES.find(e => e.on && e.def.boss); } const r = F.RT.rooms[F.RT.cur]; return { wave: F.G.wave, room: r && r.kind, boss: !!boss, inRoom: boss ? boss.x >= r.wx0 && boss.x <= r.wx1 && boss.y >= r.wy0 && boss.y <= r.wy1 : false, seen: F.RT.rooms.filter(x => x.seen).length, visited: F.RT.rooms.filter(x => x.visited).length, shut: F.RT.cors.filter(c => c.shut).length }; });
    const mm = await p.evaluate(() => { const d = document.querySelector('#mm canvas').getContext('2d').getImageData(0, 0, 152, 152).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    ok('W1 god-mode run along the route: 3 forks, 3 rooms, the tyrant spawns inside the tyrant\'s room at wave 12', fin.wave === 12 && fin.room === 'boss' && fin.boss && fin.inRoom && fin.visited === 8 && fin.shut >= 3, trail.join(' ') + ' · ' + JSON.stringify(fin));
    ok('W2 the minimap starts fogged (camp + first fork only) and fills in as rooms are seen', fog0 === 2 && fin.seen > fog0 && fin.seen < 11 + 1 && mm > 400, JSON.stringify({ fog0, seen: fin.seen, painted: mm }));
    ok('W3 no console errors (route run)', p._errs.length === 0, p._errs.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- 5) early difficulty: idle loses early, a player who spins (and walks the path) gets through the early rooms ----
  {
    const p = await newPage(browser, 1);
    const sim = (mode) => p.evaluate((mode) => {
      const F = window.__ff, G = F.G, H = F.H; F.meta().tutDone = true; F.meta().explOff = true; F.start(true);
      for (let i = 0; i < 60 * 700; i++) {
        if (F.EXPL.cur) F.explClose();
        if (G.state !== 1 && G.state !== 10 || G.depth >= 2) break;
        if (i % 6 === 0) {
          let mx = 0, my = 0;
          if (mode === 'play') {
            if (F.SLOT.mom > 0 && !F.SLOT.spinning && F.SLOT.resolveT <= 0 && G.focusT <= 0) F.trySpin();
            let ne = null, nd = 1e9, ax = 0, ay = 0;
            for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 24) { ax += dx / d / d; ay += dy / d / d; } }
            if (ax || ay) { mx = ax; my = ay; } else if (ne && nd > 20) { mx = ne.x - H.x; my = ne.y - H.y; }
            else if (G.travel) { const g = F.routeGoal(); if (g) { mx = g.x - H.x; my = g.y - H.y; } }
          }
          const l = Math.hypot(mx, my); F.input.mx = l ? mx / l : 0; F.input.my = l ? my / l : 0;
        }
        F.update(F.STEP);
      }
      return { wave: G.wave, dead: G.state === 3, win: G.depth >= 2,   // R17 endless: the first tyrant down = a win
        t: Math.round(G.time), spins: G.stats.spins, hp: Math.round(F.H.hp / F.H.mhp * 100) };
    }, mode);
    const idle = [await sim('idle'), await sim('idle'), await sim('idle')];
    const play = []; for (let i = 0; i < 5; i++) play.push(await sim('play'));
    const pw = play.map(r => r.win ? 13 : r.wave).sort((a, b) => a - b);
    // R16 spec: the auto sword can clear the camp, but an idle hero never walks on: it stays in the camp (wave ≤ 2: never enters the first fork room) and never wins
    ok('B1 standing still (never spinning, never walking) never leaves the camp (wave ≤ 2, never reaches the fork) and never wins', idle.every(r => !r.win && r.wave <= 2), JSON.stringify(idle.map(r => [r.wave, r.dead, r.hp])));
    ok('B2 a player who spins and walks the path gets through the early game (5 runs: every run reaches wave 5, median ≥ wave 6)', pw[0] >= 5 && pw[2] >= 6, JSON.stringify(play));
    await p.context().close();
  }

  ok('L latin letters on screen: 0', latin.length === 0, latin.join(' | '));
  await browser.close();
  const n = results.filter(Boolean).length;
  console.log('\n' + n + '/' + results.length + ' passed');
  process.exit(n === results.length ? 0 : 1);
})();

// R18: 숙적 — the abyss remembers you. The killer becomes a named nemesis that learned your build (its resistance =
// the damage source you leaned on), waits on its floor (named on the fork's floor text), flees and returns stronger,
// grows when left alone, and is the only source of 각인 (trophies, limited slots). 390x844 DPR 2.
// Screenshots -> screenshots/r18. Usage: node tests/r18.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r18');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

const fresh = (page) => page.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; F.CLS.testAuto = true; F.KEEP.testJoin = true; });
// die in the current run to an elite, with the given damage source dominant
const dieTo = (page, src, nemId) => page.evaluate(([src, nemId]) => {
  const F = window.__ff, G = F.G, H = F.H;
  G.dmg.fill(0); G.dmg[src] = 1000;
  const e = F.tune('spawnEnemy')(5, H.x + 20, H.y, 0); e.st = 1;
  if (nemId) e.nem = F.nemById(nemId);
  for (let k = 0; k < 30 && G.state !== 3; k++) {
    if (H.st !== 4) { H.iT = 0; H.shield = 0; H.dashT = 0; H.guardT = 0; H.hp = 1; F.tune('hurtHero')(1e6, e); }
    for (let i = 0; i < 60 * 3 && G.state !== 3; i++) F.update(F.STEP);
  }
  return { state: G.state, evt: G.nemEvt, list: JSON.parse(JSON.stringify(F.NM().list)) };
}, [src, nemId || 0]);
const startRun = (page) => page.evaluate(() => { const F = window.__ff; F.start(true); F.G.spinAt = 1e9; F.FT.zoneCd = 1e9; return F.NM().list.map(r => r.lv); });
// the first fork: the left zone room holds nemesis id
const forkWithNem = (page, id) => page.evaluate((id) => {
  const F = window.__ff, G = F.G, H = F.H; F.god(true);
  for (const r of F.RT.rooms) r.nem = 0;
  const clear = () => { const w = G.wave; for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) { if (F.EXPL.cur) F.explClose(); G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false; F.update(F.STEP); } };
  const walk = () => { for (let i = 0; i < 60 * 30 && G.travel; i++) { if (F.EXPL.cur) F.explClose(); const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; } F.update(F.STEP); } F.input.mx = F.input.my = 0; };
  clear(); clear(); walk(); clear();
  const f = F.RT.rooms[F.RT.from], ex = f.exits, lx = F.RT.cors[ex[0]].cx <= F.RT.cors[ex[1]].cx ? 0 : 1;
  const room = F.RT.rooms[F.RT.cors[ex[lx]].to]; room.nem = id;
  H.x = F.RT.cors[ex[lx]].cx; H.y = f.wy0 + 50; F.camSnap();
  F.HINT.cur = null; F.MSG.q.length = 0; F.MSG.cur = null; G.banner.t = 99; G.toast.t = 99;
  for (let i = 0; i < 10; i++) F.update(F.STEP);
  return { left: lx, room: room.id };
}, id);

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
  await fresh(page);

  // ---- N1: a death makes a nemesis that learned the run's build (sword) ----
  await startRun(page);
  const d1 = await dieTo(page, 0);
  await page.waitForTimeout(600);
  const res1 = await page.evaluate(() => document.getElementById('result').innerText.replace(/\n/g, ' / '));
  await page.screenshot({ path: out + '/1_result_nemesis_born.png' }); await grab(page, 'result');
  const n1 = d1.list[0] || {};
  report.N1 = { d1, res1 };
  ok('N1 the hero falls to an elite after a sword-heavy run: 1 nemesis, Korean name, first trait "검 내성" (it learned the build) + 1 more, waits on floor 1, killed you once; result says "숙적 탄생"',
    d1.state === 3 && d1.list.length === 1 && /^[가-힣]+ [가-힣]+$/.test(n1.nm) && n1.tr[0] === 'sw' && n1.tr.length === 2 && n1.fl === 1 && n1.kills === 1 && n1.org === 5 && /숙적 탄생/.test(res1) && res1.includes(n1.nm), JSON.stringify({ n1, res1: res1.slice(0, 200) }));

  // ---- N2: next run: the fork's floor text names it; entering its room it steps out (no room elite) with the big bar ----
  await startRun(page);
  const id = n1.id;
  const fk = await forkWithNem(page, id);
  await page.waitForTimeout(250);
  const plq = await page.evaluate(() => [...document.querySelectorAll('#fkc .fc')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.innerText.replace(/\n/g, ' / ')));
  await page.screenshot({ path: out + '/2_fork_names_nemesis.png' }); await grab(page, 'fork');
  const ent = await page.evaluate((fk) => {
    const F = window.__ff, G = F.G, H = F.H, f = F.RT.rooms[F.RT.from], c = F.RT.cors[f.exits[fk.left]];
    for (let i = 0; i < 60 * 10 && G.travel; i++) { const tx = c.cx, ty = Math.abs(H.x - c.cx) > 3 ? H.y : c.y0 - 30, dx = tx - H.x, dy = ty - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; F.update(F.STEP); }
    F.input.mx = F.input.my = 0;
    for (let i = 0; i < 30; i++) F.update(F.STEP);
    const nem = F.ENEMIES.filter(e => e.on && e.nem), els = F.ENEMIES.filter(e => e.on && e.def.elite && !e.nem).length + G.queue.slice(G.qIdx, G.qLen).filter(q => q.t === 5 || q.t === 6).length;
    return { room: F.RT.cur, nem: nem.length, elites: els, mhp: nem[0] && nem[0].mhp, lv: nem[0] && nem[0].nem.lv };
  }, fk);
  await page.waitForTimeout(400);
  const bar = await page.evaluate(() => ({ on: document.getElementById('boss').classList.contains('on'), t: document.getElementById('boss').innerText.replace(/\n/g, ' / '), ban: document.getElementById('ban').innerText.replace(/\n/g, ' / ') }));
  await page.screenshot({ path: out + '/3_nemesis_appears.png' }); await grab(page, 'appear');
  report.N2 = { plq, ent, bar };
  ok('N2 its floor: the fork floor text under its door says "숙적 <name> · N단계"; walking in, it steps out (1 nemesis, no room elite), the big bar reads "숙적 <name>" with its traits',
    plq.some(t => t.includes('숙적 ' + n1.nm)) && ent.room === fk.room && ent.nem === 1 && ent.elites === 0 && bar.on && bar.t.includes('숙적 ' + n1.nm) && bar.t.includes('검 내성'), JSON.stringify(report.N2));

  // ---- N3: it resists the build it learned (sword x0.5), not other sources ----
  const n3 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, e = F.ENEMIES.find(x => x.on && x.nem); e.st = 1;
    const o = F.tune('spawnEnemy')(5, e.x + 30, e.y, 0); o.st = 1;
    const hit = (t, src) => { const h0 = t.hp; F.tune('DSRC = ' + src); F.tune('damageEnemy')(t, 100, false, 0, 0, false); F.tune('DSRC = 2'); return h0 - t.hp; };
    const r = { swN: hit(e, 0), swE: hit(o, 0), slN: hit(e, 1), slE: hit(o, 1) };
    o.on = false; e.hp = e.mhp; return r;
  });
  report.N3 = n3;
  ok('N3 resistance = your build: a sword hit does half to the nemesis (vs a plain elite), a slot hit does the same',
    Math.abs(n3.swN / n3.swE - 0.5) < 0.02 && Math.abs(n3.slN / n3.slE - 1) < 0.02, JSON.stringify(n3));

  // ---- N4: kill it (no flee): revenge banner, trophy to claim, 1 slain ----
  const n4 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, e = F.ENEMIES.find(x => x.on && x.nem); F.NEM.roll = 0.99;
    F.tune('DSRC = 1'); for (let i = 0; i < 400 && e.on && e.st !== 4; i++) { F.tune('damageEnemy')(e, e.mhp * 0.05, false, 0, 0, false); F.update(F.STEP); } F.tune('DSRC = 2');
    F.NEM.roll = -1;
    const N = F.NM(); return { list: N.list.length, slay: N.slay, pend: JSON.parse(JSON.stringify(N.pend)), dead: e.st === 4 || !e.on };
  });
  await page.waitForTimeout(300);
  n4.ban = await page.evaluate(() => document.getElementById('ban').innerText.replace(/\n/g, ' / '));
  await page.screenshot({ path: out + '/4_revenge.png' }); await grab(page, 'revenge');
  report.N4 = n4;
  ok('N4 killing it: "복수 성공!" banner, it leaves the board, 1 slain, 1 trophy to claim (its traits, grade = its level)',
    n4.dead && n4.list === 0 && n4.slay === 1 && n4.pend.length === 1 && n4.pend[0].tr.join() === n1.tr.join() && n4.pend[0].g === Math.min(5, ent.lv) && /복수 성공/.test(n4.ban), JSON.stringify(n4));

  // ---- N5: claim in the forge (real taps on the 숙적 tab): equipped, and it really changes damage ----
  await page.evaluate(() => { const F = window.__ff; F.tune('endRun(false)'); });
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__ff.enterForge(); });
  await page.waitForTimeout(300);
  const tabN = await page.evaluate(() => [...document.querySelectorAll('#tb button')].map(b => b.innerText));
  const dot = await page.evaluate(() => !!document.querySelector('#tb button:last-child .nw'));
  await page.click('#tb button:last-child'); await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/5_forge_claim.png' }); await grab(page, 'claim');
  await page.click('[data-a=tclaim][data-v="0:sw"]'); await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/6_forge_trophy.png' }); await grab(page, 'trophy');
  const n5 = await page.evaluate(() => {
    const F = window.__ff, N = F.NM();
    F.start(true); F.god(true); const H = F.H, e = F.tune('spawnEnemy')(5, H.x + 30, H.y, 0); e.st = 1;
    const hit = () => { const h0 = e.hp; F.tune('DSRC = 0'); F.tune('damageEnemy')(e, 100, false, 0, 0, false); F.tune('DSRC = 2'); return h0 - e.hp; };
    const withT = hit(); N.eq.length = 0; const without = hit(); N.eq.push('sw'); e.on = false;
    return { tro: N.tro, eq: N.eq.slice(), pend: N.pend.length, withT, without, txt: document.getElementById('pg').innerText };
  });
  report.N5 = { tabN, dot, n5: Object.assign({}, n5, { txt: n5.txt.slice(0, 160) }) };
  ok('N5 forge: a "숙적" tab (dot while a trophy waits); tapping "부러진 송곳니" claims it: grade = its level, equipped, the claim is gone, and sword damage is really +15% per grade',
    tabN[tabN.length - 1] === '숙적' && dot && n5.tro.sw === Math.min(5, ent.lv) && n5.eq[0] === 'sw' && n5.pend === 0 && Math.abs(n5.withT / n5.without - (1 + 0.15 * n5.tro.sw)) < 0.02, JSON.stringify(report.N5));

  // ---- N6: flee: below 20% it may run (forced) -> it stays, one level up ----
  await page.evaluate(() => { const F = window.__ff; F.G.state = 1; });
  const n6 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, N = F.NM();
    N.list.push({ id: 900, nm: '서리 무르크', org: 0, lv: 2, tr: ['sl', 'rg'], fl: 1, kills: 1, runs: 0, esc: 0 });
    const e = F.tune('spawnEnemy')(5, H.x + 30, H.y, 0); e.st = 1; F.tune('nemApply')(e, F.nemById(900));
    F.NEM.roll = 0; F.tune('DSRC = 0');
    for (let i = 0; i < 60 && e.on; i++) F.tune('damageEnemy')(e, e.mhp * 0.05, false, 0, 0, false);
    F.tune('DSRC = 2'); F.NEM.roll = -1;
    const r = F.nemById(900); return { on: e.on, lv: r && r.lv, esc: r && r.esc, tr: r && r.tr.length };
  });
  report.N6 = n6;
  ok('N6 it can flee below 20% HP (forced roll): gone from the room, still on the board, +1 level, 1 escape', !n6.on && n6.lv === 3 && n6.esc === 1, JSON.stringify(n6));

  // ---- N7: killed again by it: +1 level, +1 kill, and it learns the NEW build (slot) ----
  const d7 = await dieTo(page, 1, 900);
  const r7 = d7.list.find(r => r.id === 900);
  report.N7 = { r7, evt: d7.evt };
  ok('N7 it kills you again after a slot-heavy run: +1 level, kills 2, its counter is now "운명 내성" (learned the new build), "숙적이 더 강해졌다"',
    r7 && r7.lv === 4 && r7.kills === 2 && r7.tr[0] === 'sl' && r7.tr.indexOf('sw') < 0 && d7.evt.kind === 'up', JSON.stringify(report.N7));

  // ---- N8: left alone it grows: every 3 sorties +1 ----
  const lv0 = r7.lv;
  for (let i = 0; i < 3; i++) await startRun(page);
  const lv3 = await page.evaluate(() => window.__ff.nemById(900).lv);
  ok('N8 left alone it grows: 3 sorties later +1 level', lv3 === lv0 + 1, JSON.stringify({ lv0, lv3 }));

  // ---- N9: board full (5): the strongest takes the credit ----
  const n9 = await page.evaluate(() => {
    const F = window.__ff, N = F.NM();
    while (N.list.length < 5) N.list.push({ id: 950 + N.list.length, nm: '뼈 도르' + N.list.length, org: 2, lv: 1, tr: ['sw', 'hs'], fl: 2, kills: 1, runs: 0, esc: 0 });
    return N.list.length;
  });
  const d9 = await dieTo(page, 3);
  report.N9 = { n9, evt: d9.evt, n: d9.list.length };
  ok('N9 with 5 on the board no 6th is born: the strongest takes the credit (+1, now "등불 사냥꾼" after a keeper-heavy run)',
    n9 === 5 && d9.list.length === 5 && d9.evt.kind === 'steal' && d9.evt.tr[0] === 'cp', JSON.stringify(report.N9));

  // ---- N10: slots: 1 -> 2 at 3 slain -> 3 at 7; equipping beyond the slots swaps the oldest ----
  const n10 = await page.evaluate(() => {
    const F = window.__ff, N = F.NM(), s = [];
    N.slay = 1; s.push(F.nemSlots()); N.slay = 3; s.push(F.nemSlots()); N.slay = 7; s.push(F.nemSlots());
    N.slay = 3; N.tro = { sw: 2, ar: 1, vp: 3 }; N.eq = ['sw'];
    F.trophyToggle('ar'); const a = N.eq.slice(); F.trophyToggle('vp'); const b = N.eq.slice();
    return { s, a, b };
  });
  report.N10 = n10;
  ok('N10 trophy slots 1 / 2 (3 slain) / 3 (7 slain); with 2 slots, equipping a third swaps out the oldest',
    n10.s.join() === '1,2,3' && n10.a.join() === 'sw,ar' && n10.b.join() === 'ar,vp', JSON.stringify(n10));

  // ---- N11: the save: survives a reload; a broken one falls back safely ----
  const n11 = await page.evaluate(() => {
    const F = window.__ff; F.tune('saveMeta()'); const before = JSON.stringify(F.NM().list.map(r => [r.nm, r.lv]));
    F.reloadMeta(); const after = JSON.stringify(F.NM().list.map(r => [r.nm, r.lv]));
    const m = JSON.parse(JSON.stringify(F.meta())); m.nem = { list: [{ nm: 5 }, null, { nm: '검은 즈나', tr: ['zz', 'sw'], lv: -3 }], tro: { sw: 99, bad: 2 }, eq: ['bad', 'sw', 'sw'] };
    F.setMeta(m); const N = F.NM();
    return { same: before === after, list: N.list.map(r => [r.nm, r.lv, r.tr.join()]), tro: N.tro, eq: N.eq };
  });
  report.N11 = n11;
  ok('N11 save: the board survives a reload; a broken save keeps only valid entries (level ≥ 1, known traits, grade ≤ 5, no duplicate slots)',
    n11.same && n11.list.length === 1 && n11.list[0][1] === 1 && n11.list[0][2] === 'sw' && n11.tro.sw === 5 && !n11.tro.bad && n11.eq.join() === 'sw', JSON.stringify(n11));

  // ---- N12: the 숙적 tab with a full board ----
  await page.evaluate(() => { const F = window.__ff, N = F.NM(); N.list = [{ id: 1, nm: '잿불 그락', org: 0, lv: 4, tr: ['sw', 'rg', 'th'], fl: 2, kills: 3, runs: 1, esc: 1 }, { id: 2, nm: '서리 무르크', org: 4, lv: 2, tr: ['sl', 'vp'], fl: 1, kills: 1, runs: 0, esc: 0 }]; N.pend = [{ nm: '공허 자칼', tr: ['cp', 'ar'], g: 2 }]; F.tune('saveMeta()'); F.enterForge(); });
  await page.waitForTimeout(200);
  await page.click('#tb button:last-child'); await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/7_forge_board.png', fullPage: true }); await grab(page, 'board');
  const n12 = await page.evaluate(() => document.getElementById('pg').innerText);
  ok('N12 the 숙적 tab lists the board (name, level, floor, kills, traits, taunt, growth countdown) and the trophy waiting', /잿불 그락/.test(n12) && /4단계/.test(n12) && /심연 2층에서 기다림/.test(n12) && /3번 쓰러뜨림/.test(n12) && /공허 자칼/.test(n12) && /번 더 출정하면 강해진다/.test(n12), n12.slice(0, 200).replace(/\n/g, ' / '));

  // ---- N14: pacing — loot grades are capped by depth (no mythic handed out in the first rooms) ----
  const cap = await page.evaluate(() => {
    const F = window.__ff, G = F.G, M = F.meta(), roll = F.tune('rollGrade'), out = {};
    const run = (d, w) => { G.depth = d; G.wave = w; let mx = 0; for (let i = 0; i < 3000; i++) { if (i % 50 === 0) { M.pityL = 70; M.pityH = 50; } mx = Math.max(mx, roll(0)); } return mx; };
    out.w3 = run(1, 3); out.w8 = run(1, 8); out.d2 = run(2, 2); out.d3 = run(3, 2); out.pity = [M.pityH, M.pityL]; G.depth = 1; G.wave = 2; out.guar = Math.min(...[0,1,2,3,4,5,6,7,8,9].map(() => roll(4)));
    G.depth = 1; G.wave = 1; return out;
  });
  ok('N14 grade caps: floor 1 waves 1-4 at most 희귀(2), later on floor 1 at most 영웅(3), floor 2 at most 전설(4), floor 3+ 신화(5) — even with pity; a guaranteed drop (boss / goblin / ambush floor) is kept',
    cap.w3 === 2 && cap.w8 === 3 && cap.d2 === 4 && cap.d3 === 5 && cap.guar === 4, JSON.stringify(cap));
  ok('N13 latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('N13 console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

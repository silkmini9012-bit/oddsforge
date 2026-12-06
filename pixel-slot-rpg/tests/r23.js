// R23: 즐길거리 — 방 사건 (six short happenings in a cleared room) and 임무 (daily missions, achievements, titles).
// 390x844 DPR 2. Screenshots -> screenshots/r23. Usage: node tests/r23.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r23');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

// a run whose camp is cleared at once: the path is open, the hero stands in the cleared room (no foes, no spawns)
const CLEARED = `(function () {
  const F = window.__ff, G = F.G, H = F.H;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.log.length = 0; HINT.cur = null; HINT.q.length = 0');   // a once-ever first-wave hint is not part of this
  for (const o of F.ORBS) o.on = false;
  return { travel: G.travel, from: F.tune('RT.from'), node: F.tune('RT.node') };
})()`;
const step = (n) => `(function () { const F = window.__ff; for (let i = 0; i < ${n}; i++) { if (F.EXPL.cur) F.explClose(); F.update(F.STEP); } })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);
  const start = async (k) => { const c = await page.evaluate(CLEARED); await T(`funStart('${k}', RT.node)`); return c; };

  // ---- A1 a cleared room starts a happening (45%), only once the room is cleared, not in the tyrant's room
  {
    const c = await page.evaluate(CLEARED);
    const r = await T(`(function(){ let n = 0, boss = 0; for (let i = 0; i < 200; i++) { FUN.on = false; FUN.wait = 0; if (funRoom()) n++; }
      const r0 = RT.from; RT.from = RT.rooms.findIndex(r => r.kind === 'boss'); FUN.wait = 0; FUN.force = 'rain'; boss = funRoom() ? 1 : 0; RT.from = r0; FUN.force = ''; FUN.wait = 0;
      return { n, boss }; })()`);
    ok('A1 a cleared room rolls a happening about 45% of the time; never in the tyrant\'s room', c.travel && r.n > 60 && r.n < 120 && r.boss === 0, JSON.stringify([c, r]));
  }
  // ---- A2 the happening starts ~2.4 s after the clear (once the clear banner has gone), with a banner and a timed chip
  {
    await page.evaluate(CLEARED);
    await T(`FUN.wait = 0; FUN.chance = 1; funRoom(); FUN.chance = 0.45; FUN.force = 'jelly'`);   // the real delay (2.4 s, after the clear banner)
    await page.evaluate(step(150));
    const r = await T(`({ on: FUN.on, k: FUN.k, n: FUN.items.length, chip: BUFF_BY.fun.on(), lbl: BUFF_BY.fun.n, t: +FUN.t.toFixed(2), cur: MSG.cur && MSG.cur.d.s, q: MSG.q.map(m => m.d.s), busy: msgBusy(), expl: EXPL.cur && EXPL.cur.id, bt: G.banner.t, bs: G.banner.s })`);
    await page.waitForFunction(() => /금빛 젤리/.test(document.body.innerText), null, { timeout: 1500 }).catch(() => {});
    const ban = await page.evaluate(() => document.body.innerText);
    await page.screenshot({ path: out + '/1_jelly.png' });
    ok('A2 a happening opens with its name and what to do, and a timed chip', r.on && r.k === 'jelly' && r.n === 8 && r.chip && r.lbl === '젤리' && /금빛 젤리/.test(ban), JSON.stringify(r) + ' ' + ban.slice(0, 160).replace(/\n/g, ' / '));
    await grab(page, 'jelly');
  }
  // ---- A3 금빛 젤리: touching a jelly pops it into coins (and counts)
  {
    const c00 = await T('MS.cnt.jelly | 0');   // before the start (the live loop may pop one right away)
    await start('jelly');
    const r = await T(`(function(){ const c0 = ${c00}, g0 = G.gold, s0 = G.souls; for (const j of FUN.items) { H.x = j.x; H.y = j.y; for (let i = 0; i < 2; i++) update(1/60); if (!FUN.on) break; }
      for (let i = 0; i < 120; i++) update(1/60);
      return { on: FUN.on, got: FUN.log[FUN.log.length - 1], cnt: (MS.cnt.jelly | 0) - c0, gold: G.gold - g0, souls: G.souls - s0 }; })()`);
    ok('A3 jellies pop into coins when touched; all popped ends it with a good result', !r.on && r.got && r.got.got === 8 && r.got.good && r.cnt === 8 && r.gold > 0 && r.souls > 0, JSON.stringify(r));
  }
  // ---- A4 금화 비: coins fall around the hero; picked up = gold + a soul each
  {
    await start('rain');
    await page.evaluate(step(150));
    await page.screenshot({ path: out + '/2_rain.png' });
    const r = await T(`(function(){ const s0 = G.souls; for (let i = 0; i < 500 && FUN.on; i++) update(1/60); const L = FUN.log[FUN.log.length - 1]; return { on: FUN.on, L, souls: G.souls - s0 }; })()`);
    ok('A4 금화 비 drops coins for 8 s; the ones picked up count (gold and a soul each)', !r.on && r.L && r.L.k === 'rain' && r.L.tot >= 25 && r.L.got > 0, JSON.stringify(r));
  }
  // ---- A5 도깨비 항아리: five shining pots, each break a prize
  {
    await start('pots');
    await page.evaluate(step(20));
    await page.screenshot({ path: out + '/3_pots.png' });
    const r = await T(`(function(){ const n = RPROPS.filter(p => p.gold).length, c0 = MS.cnt.pot | 0; for (const p of RPROPS.filter(p => p.gold)) propBreak(p, 1, 0); for (let i = 0; i < 5; i++) update(1/60);
      return { n, on: FUN.on, cnt: (MS.cnt.pot | 0) - c0, L: FUN.log[FUN.log.length - 1] }; })()`);
    ok('A5 five goblin pots; breaking them gives prizes and ends the happening', r.n === 5 && !r.on && r.cnt === 5 && r.L.got === 5 && r.L.good, JSON.stringify(r));
  }
  // ---- A6 행운 버섯: stepping on them makes the hero stronger for the run (attack, max HP, souls)
  {
    await start('shroom');
    await page.evaluate(step(10));
    await page.screenshot({ path: out + '/4_shroom.png' });
    const r = await T(`(function(){ const m0 = H.mhp, d0 = heroDmgMult(); for (const m of FUN.items) { H.x = m.x; H.y = m.y; update(1/60); }
      return { on: FUN.on, atk: G.funAtk, hp: G.funHp, mhp: H.mhp - m0, dmg: +(heroDmgMult() / d0).toFixed(3), base: heroMaxHpBase(H.cls) - CLASSES[H.cls].hp - 20 * (MS.life | 0) - gearHp() }; })()`);
    ok('A6 the mushrooms last the run: attack +5%, max HP +10 (kept through a class change), souls', !r.on && r.atk === 0.05 && r.hp === 10 && r.mhp === 10 && r.dmg === 1.05 && r.base === 10, JSON.stringify(r));
  }
  // ---- A7 별똥별: three stars; standing in the circle catches one
  {
    await start('star');
    await page.evaluate(step(80));
    await page.screenshot({ path: out + '/5_star.png' });
    const r = await T(`(function(){ const c0 = MS.cnt.star | 0, g0 = SLOT.gauge; let caught = 0;
      for (let i = 0; i < 900 && FUN.on; i++) { if (FUN.star && caught < 2) { H.x = FUN.star.x; H.y = FUN.star.y; } else if (FUN.star) { H.x = FUN.star.x + 60; } if (FUN.star && FUN.star.t + 1/60 >= FUN.star.fall && Math.hypot(FUN.star.x - H.x, FUN.star.y - H.y) < 16) caught++; update(1/60); }
      return { on: FUN.on, cnt: (MS.cnt.star | 0) - c0, L: FUN.log[FUN.log.length - 1] }; })()`);
    ok('A7 three stars fall one after another; inside the circle = caught, outside = gone', !r.on && r.cnt === 2 && r.L.k === 'star' && r.L.got === 2 && r.L.good, JSON.stringify(r));
  }
  // ---- A8 보물 주머니: it runs from the hero; caught = a graded chest; not caught in 10 s = gone
  {
    await start('sack');
    const r = await T(`(function(){ const s = FUN.items[0], x0 = s.x, y0 = s.y; H.x = s.x + 30; H.y = s.y; for (let i = 0; i < 30; i++) { H.x = s.x + 30; H.y = s.y; update(1/60); }
      const fled = Math.hypot(s.x - x0, s.y - y0) > 3; H.x = s.x; H.y = s.y; update(1/60);
      return { fled, on: FUN.on, L: FUN.log[FUN.log.length - 1], loot: ORBS.filter(o => o.on && o.k === 7).length }; })()`);
    await start('sack');
    const r2 = await T(`(function(){ for (let i = 0; i < 700 && FUN.on; i++) { H.x = RT.rooms[FUN.room].wx0 + 8; H.y = RT.rooms[FUN.room].wy1 - 6; update(1/60); } return { on: FUN.on, L: FUN.log[FUN.log.length - 1] }; })()`);
    ok('A8 the sack runs away; touching it drops a graded chest; left alone it is gone after 10 s', r.fled && !r.on && r.L.got === 1 && r.loot >= 1 && !r2.on && r2.L.got === 0 && !r2.L.good, JSON.stringify([r, r2]));
  }
  // ---- A9 leaving the room ends it; never two in a row of the same kind
  {
    await start('jelly');
    const r = await T(`(function(){ const room = RT.rooms[FUN.room], c = RT.cors[room.exits.find(id => !RT.cors[id].shut)], nx = RT.rooms[c.to]; H.x = nx.cx; H.y = nx.wy1 - 20; for (let i = 0; i < 10; i++) update(1/60);
      const left = FUN.on; const ks = []; FUN.last = ''; for (let i = 0; i < 30; i++) { funStart('', RT.node); ks.push(FUN.k); funEnd(false); }
      let rep = 0; for (let i = 1; i < ks.length; i++) if (ks[i] === ks[i - 1]) rep++;
      return { left, rep, kinds: new Set(ks).size, items: FUN.items.length, gold: RPROPS.filter(p => p.gold && !p.broke).length }; })()`);
    ok('A9 walking into the next room ends the happening (things cleared); the same kind never twice in a row', !r.left && r.rep === 0 && r.kinds >= 5 && r.items === 0 && r.gold === 0, JSON.stringify(r));
  }
  // ---- A10 the keeper says what to do (a 20-line bank per happening) and how it went
  {
    await page.evaluate(CLEARED);
    const r = await T(`(function(){ if (!COMP.on) return { comp: false }; SAY.gap = 0; SAY.k = {}; SAY.lastK = ''; MSG.hist.length = 0; MSG.q.length = 0; MSG.cur = null; funStart('pots', RT.node);
      const a = SAY.log.filter(l => l.k === 'fun_pots').map(l => l.s); for (const p of RPROPS.filter(p => p.gold)) propBreak(p, 1, 0); SAY.gap = 0; SAY.k = {}; SAY.lastK = ''; MSG.hist.length = 0; update(1/60);
      const b = SAY.log.filter(l => l.k === 'fun_good' || l.k === 'fun_meh').map(l => l.s);
      return { comp: true, a, b, inA: LN.fun_pots.indexOf(a[0]) >= 0, inB: LN.fun_good.concat(LN.fun_meh).indexOf(b[0]) >= 0 }; })()`);
    ok('A10 the keeper announces the happening and reacts to the result (lines from 20-line banks)', r.comp && r.a.length === 1 && r.inA && r.b.length === 1 && r.inB, JSON.stringify(r));
  }

  // ---- Q1 today's three missions: the same for the same day, easy · normal · hard, progress from play
  {
    const r = await T(`(function(){ MS.q = null; questEnsure(); const a = JSON.stringify(MS.q.l.map(q => q.i)); const b = JSON.stringify(questToday(dayIndex()).map(q => q.i)); const c = JSON.stringify(questToday(dayIndex() + 1).map(q => q.i));
      const ds = MS.q.l.map(q => q.d); MS.q.l[0].i = QPOOL.findIndex(p => p.k === 'kill'); MS.q.l[0].c = 0; for (let i = 0; i < 5; i++) cntAdd('kill', 1);
      return { same: a === b, other: a !== c, ds, prog: MS.q.l[0].c, uniq: new Set(MS.q.l.map(q => q.i)).size }; })()`);
    ok('Q1 three missions a day (seeded by the day: one easy, one normal, one hard), counted from play', r.same && r.other && r.ds.join() === '0,1,2' && r.prog === 5 && r.uniq === 3, JSON.stringify(r));
  }
  // ---- Q2 a finished mission is claimed once (souls + ore); all three → the bonus; a new day → new missions
  {
    const r = await T(`(function(){ questEnsure(); const s0 = MS.souls, o0 = MS.ore; for (const q of MS.q.l) { q.c = QPOOL[q.i].n[q.d]; q.got = 0; } MS.q.bonus = 0;
      const a = questClaim(0), again = questClaim(0), bn0 = questBonus(); questClaim(1); questClaim(2); const bn = questBonus();
      const ds = MS.souls - s0, dO = MS.ore - o0; MS.q.day = dayIndex() - 1; questEnsure();
      return { a, again, bn0, bn, ds, dO, fresh: MS.q.l.every(q => !q.got && !q.c) && !MS.q.bonus }; })()`);
    ok('Q2 a finished mission pays once; all three pay the bonus; tomorrow brings new missions', r.a && !r.again && !r.bn0 && r.bn && r.ds === 80 + 150 + 250 + 200 && r.dO === 15 + 25 + 40 + 50 && r.fresh, JSON.stringify(r));
  }
  // ---- Q3 achievements: tiers, each paid once and giving a title (the first becomes worn)
  {
    const r = await T(`(function(){ MS.cnt = {}; MS.ach = {}; MS.achSeen = {}; MS.title = ''; const s0 = MS.souls;
      const no = achClaim('kill'); MS.cnt.kill = 1500; const a = achClaim('kill'), b = achClaim('kill'), c = achClaim('kill');
      return { no, a, b, c, tier: MS.ach.kill, title: MS.title, own: titlesOwned(), souls: MS.souls - s0 }; })()`);
    ok('Q3 achievements pay tier by tier (only once reached); each tier gives a title; the first is worn', !r.no && r.a && r.b && !r.c && r.tier === 2 && r.title === '풋내기 사냥꾼' && r.own.length === 2 && r.souls === 500, JSON.stringify(r));
  }
  // ---- Q4 the 임무 tab (real taps): missions, claim, titles, achievements; the dot; the sortie card; the title on the stage
  {
    await page.evaluate(() => { const F = window.__ff; F.tune('MS.cnt = { kill: 120 }; MS.ach = {}; MS.achSeen = {}; MS.title = ""; MS.q = null; questEnsure(); MS.q.l[0].c = QPOOL[MS.q.l[0].i].n[0]; saveMeta()'); F.enterForge(); F.tab(0); });
    await page.waitForTimeout(250);
    const t0 = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('#tb button')].map(b => b.innerText.trim()), dot: !!document.querySelector('#tb button:nth-child(5) .nw'), card: (document.querySelector('.qcard') || {}).innerText || '' }));
    await page.screenshot({ path: out + '/6_sortie_card.png' });
    await grab(page, 'sortie');
    await page.click('.qcard'); await page.waitForTimeout(250);
    const t1 = await page.evaluate(() => ({ tab: window.__ff.ui.tab, txt: document.getElementById('pg').innerText }));
    await page.screenshot({ path: out + '/7_quest_tab.png' });
    await grab(page, 'quest');
    const s0 = await T('MS.souls');
    await page.click('[data-a=qclaim][data-v="0"]'); await page.waitForTimeout(200);
    await page.click('[data-a=aclaim][data-v="kill"]'); await page.waitForTimeout(250);
    const t2 = await page.evaluate(() => ({ souls: window.__ff.tune('MS.souls'), title: window.__ff.tune('MS.title'), txt: document.getElementById('pg').innerText }));
    await page.evaluate(() => window.__ff.tab(0)); await page.waitForTimeout(200);
    const stage = await page.evaluate(() => (document.querySelector('.stage') || {}).innerText || '');
    await page.screenshot({ path: out + '/8_title_stage.png' });
    ok('Q4 the 임무 tab: always there, a dot when a reward waits, the sortie card leads to it; claiming pays; the title shows on the sortie stage',
      t0.tabs.length === 7 && /* R27: +영웅 tab */  t0.tabs[4] === '임무' && t0.dot && /받을 보상/.test(t0.card) && t1.tab === 4 && /오늘의 임무/.test(t1.txt) && /업적/.test(t1.txt) && /칭호/.test(t1.txt) &&
      t2.souls - s0 === 80 + 100 && t2.title === '풋내기 사냥꾼' && /«풋내기 사냥꾼»/.test(stage), JSON.stringify([t0, t1.tab, t2.souls - s0, t2.title, stage]));
  }
  // ---- Q5 the daily challenge lives in the 임무 tab once unlocked
  {
    await page.evaluate(() => { const F = window.__ff; F.meta().unl.daily = 2; F.tab(4); });
    await page.waitForTimeout(200);
    const txt = await page.evaluate(() => document.getElementById('pg').innerText);
    const btn = await page.evaluate(() => !!document.querySelector('#pg [data-a=daily]'));
    await page.screenshot({ path: out + '/9_quest_daily.png', fullPage: false });
    ok('Q5 once unlocked the daily challenge is the first card of the 임무 tab', /일일 도전/.test(txt) && btn, txt.slice(0, 80).replace(/\n/g, ' / '));
  }
  // ---- Q6 the counters really come from play (kills, spins, rooms, gold) and in a run a finished mission is told
  {
    const r = await page.evaluate(() => {
      const F = window.__ff; F.tune('MS.cnt = {}; MS.q = null; questEnsure()');
      F.meta().tutDone = true; F.meta().explOff = true; F.start(true); F.god(true);
      F.tune('MS.q.l[0].i = QPOOL.findIndex(p => p.k === "kill"); MS.q.l[0].c = QPOOL[MS.q.l[0].i].n[0] - 1');
      F.spawnMany(10);
      for (let i = 0; i < 1800; i++) { if (F.EXPL.cur) F.explClose(); F.update(F.STEP); }
      return { c: F.tune('MS.cnt'), done: F.tune('questInfo(MS.q.l[0]).done') };
    });
    ok('Q6 kills, spins, gold, rooms are counted from real play; the mission finishes in the run', r.c.kill > 0 && r.c.gold > 0 && r.done, JSON.stringify(r));
  }

  ok('L no Latin letters on the new screens', latin.length === 0, latin.join(' | '));
  ok('E no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log(pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})();

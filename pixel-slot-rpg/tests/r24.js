// R24: 동료 어록 (every line really shown is kept), run records, and 28 new situations with their banks (SIT registry, sayKey).
// 390x844 DPR 2. Screenshots -> screenshots/r24. Usage: node tests/r24.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r24');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

// a run in a cleared room: no foes, no spawns, the keeper at the hero's side
const CLEARED = `(function () {
  const F = window.__ff, G = F.G;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
  return { comp: F.tune('COMP.on') };
})()`;
// a quiet channel: nothing said lately, no news pending (flavour may speak)
const QUIET = `SAY.k = {}; SAY.tx = {}; SAY.lastK = ''; SAY.lastTx = ''; SAY.gap = 0; MSG.cur = null; MSG.q.length = 0; MSG.hist.length = 0; LIFE.flavAt = -99; sitReset();
  HINT.cur = null; HINT.q.length = 0; for (const o of OBJ) o.talked = true; for (const e of ENEMIES) e.annc = 1; H.hp = H.mhp; LIFE.force = false; FUN.on = false; FUN.wait = 0`;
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
  // the newest SAY.log entry for key k since mark; is its text a line of the bank filled with v?
  const said = (k, v, mark) => T(`(function(){ const L = SAY.log.slice(${mark || 0}).filter(l => l.k === '${k}'); const e = L[L.length - 1]; if (!e) return { n: 0 };
    const v = ${JSON.stringify(v || null)}; const inBank = LN['${k}'].some(a => aiText(lnFill(a, v), 24) === e.s); return { n: L.length, s: e.s, inBank }; })()`);
  const mark = () => T('SAY.log.length');

  // ---- S1 the registry (R28: counted as since === 24, later rounds add their own): 28 new situations (since 24), 20+ lines each, news in LIFE_CORE, the old keys as the fallback
  {
    const r = await T(`(function(){ const K = Object.keys(SIT).filter(k => SIT[k].since === 24); const short = K.filter(k => LN[k].length < 20 || LN[k].length > 31);
      const coreMiss = K.filter(k => SIT[k].cls === 'N' && !LIFE_CORE[k]); const flavIn = K.filter(k => SIT[k].cls === 'F' && LIFE_CORE[k]);
      const fb = ['boss_deep', 'bosskill_close', 'clear_close', 'clear_clean', 'descend_fast', 'boom', 'abyss', 'down_boss', 'down_elite'].map(k => SIT[k].fb);
      return { n: K.length, lines: K.reduce((a, k) => a + LN[k].length, 0), short, coreMiss, flavIn, fb, all: Object.keys(SIT).length, banks: Object.keys(LN).length }; })()`);
    ok('S1 SIT registry: 28 new situations / 560 lines, every bank in it; news are core, flavour is not; replaced keys are the fallback',
      r.n === 28 && r.lines === 560 && !r.short.length && !r.coreMiss.length && !r.flavIn.length && r.all === r.banks && r.fb.join() === 'ev_bossspawn,ev_bosskill,clear,clear,descend,descend,descend,down,down', JSON.stringify(r));
  }

  // ---- L1 동료 어록: a line really shown is kept (bit + count), the bubble shows ✦ for 1.2 s; the same line again adds nothing
  await page.evaluate(CLEARED);
  {
    await T(`MS.heard = {}; MS.heardN = 0; MS.lore = {}; MS.title = ''; ${QUIET}`);
    const r = await T(`(function(){ compSay('icpt', null, 'calm', 2); const L = SAY.log[SAY.log.length - 1]; const i = LN.icpt.indexOf(L.s);
      return { k: L.k, i, bit: MS.heard.icpt, n: MS.heardN, fresh: SAY.fresh, newT: LORE.newT }; })()`);
    await page.waitForTimeout(120);
    const fr = await page.evaluate(() => document.getElementById('cbub').className + '|' + getComputedStyle(document.getElementById('cbub'), '::before').content);
    await page.screenshot({ path: out + '/1_new_line.png' });
    await grab(page, 'newline');
    const r2 = await T(`(function(){ const b = MS.heard.icpt; ${QUIET}; LNB.icpt = { q: [LN.icpt.indexOf(SAY.log[SAY.log.length - 1].s)], last: -1 }; compSay('icpt', null, 'calm', 2); return { n: MS.heardN, same: MS.heard.icpt === b, fresh: SAY.fresh }; })()`);
    await page.evaluate(step(80));
    await page.waitForTimeout(120);
    const gone = await page.evaluate(() => document.getElementById('cbub').className);
    ok('L1 a shown line is kept (its bit, the count 1), ✦ on the bubble 1.2 s; the same line again: count stays, no ✦',
      r.i >= 0 && r.bit === (1 << r.i) && r.n === 1 && r.fresh && /fresh/.test(fr) && /✦/.test(fr) && r2.n === 1 && r2.same && !r2.fresh && !/fresh/.test(gone), JSON.stringify([r, fr, r2, gone]));
  }
  // ---- L2 a line that was not shown (the channel refused it) is not kept; an enemy bark is
  {
    const r = await T(`(function(){ ${QUIET}; const n0 = MS.heardN; MSG.hist.length = 3; const a = compSay('chat1', null, 'calm', 1); MSG.hist.length = 0;
      const t = lnPick('tyr'); lnShown(t); return { refused: a, after: MS.heardN - n0, tyr: MS.heard.tyr | 0 }; })()`);
    ok('L2 a line the channel refused is not kept; a tyrant bark (12 characters) is', r.refused === false && r.after === 1 && r.tyr > 0, JSON.stringify(r));
  }
  // ---- L3 milestones: 5% -> 200 souls and the title «귀 기울이는 자» (once), toast, then the keeper's lore_mile line
  {
    const r = await T(`(function(){ ${QUIET}; const N = loreTotal(); const s0 = MS.souls; MS.heardN = Math.ceil(N * 0.05) - 1; G.toast.t = 99;
      let k = 'perf', i = 0; while (loreHas(k, i)) i++; const nw = lnHeard(k, i);
      const s1 = MS.souls; lnHeard(k, i + 1); const toast = G.toast.s || (G.toast.d && G.toast.d.s) || '';
      return { N, nw, souls: s1 - s0, again: MS.souls - s1, lore: MS.lore, title: MS.title, owned: titlesOwned().indexOf('귀 기울이는 자') >= 0, pct: lorePct(), mileT: LORE.mileT }; })()`);
    await page.evaluate(step(110));
    const s = await said('lore_mile', { p: 5 }, 0);
    ok('L3 5% of the 동료 어록 -> souls +200, title «귀 기울이는 자» (owned and worn), once; the keeper says lore_mile with 5%',
      r.nw && r.souls === 200 && r.again === 0 && r.lore[5] === 1 && r.title === '귀 기울이는 자' && r.owned && s.n >= 1 && s.inBank && /5%/.test(s.s), JSON.stringify([r, s]));
  }
  // ---- L4 the codex: a 동료 어록 cell (n / N, %), group bars, heard lines as text and the rest as ???
  {
    await T(`G.state = ST_FORGE; UI.tab = 3; UI.lore = false; uiDirty()`);
    await page.waitForTimeout(250);
    const cell = await page.evaluate(() => { const e = document.querySelector('.lorow'); return e ? e.innerText.replace(/\n/g, ' ') : ''; });
    await page.screenshot({ path: out + '/2_codex_lore_cell.png' });
    await grab(page, 'codex');
    await page.click('.lorow');
    await page.waitForTimeout(200);
    await page.evaluate(() => { const g = document.querySelector('.logrp[data-v="keeper"]'); g && g.click(); });
    await page.waitForTimeout(250);
    const list = await page.evaluate(() => ({ grp: document.querySelectorAll('.logrp').length, lines: [...document.querySelectorAll('.lolines div')].map(d => d.innerText).slice(0, 400), btn: !!document.querySelector('[data-a="lore"].btn') }));
    const heardIcpt = await T(`LN.icpt.filter((a, i) => loreHas('icpt', i))`);
    await page.screenshot({ path: out + '/3_lore_list.png' });
    await grab(page, 'lorelist');
    const n = await T('MS.heardN'), N = await T('loreTotal()');
    ok('L4 codex: a cell "동료 어록 n / N (p%)", group bars, heard lines in full and the rest as ??? (view only)',
      cell.indexOf('동료 어록') >= 0 && cell.indexOf(n + ' / ' + N.toLocaleString('en-US')) >= 0 && list.grp >= 7 && heardIcpt.every(s => list.lines.indexOf(s) >= 0) && list.lines.some(s => /^\?\?\?/.test(s)) && list.btn, JSON.stringify([cell, list.grp, heardIcpt, list.lines.slice(0, 4)]));
    await T(`UI.lore = false; uiDirty()`);
  }

  // ---- B1..B3 the tyrant: phase 2, the last stand, enrage, each with its line
  await page.evaluate(CLEARED);
  {
    const r = await T(`(function(){ ${QUIET}; const b = spawnEnemy(7, H.x + 80, H.y - 40, 0); b.st = 1; b.spd = 0; b.cd = 99; G.bossRef = b; const m = SAY.log.length;
      b.hp = b.mhp * 0.49; for (let i = 0; i < 3; i++) update(1/60); const ph = b.ph; const k1 = SAY.log.slice(m).map(l => l.k);
      ${QUIET}; const m2 = SAY.log.length; b.hp = b.mhp * (BOSS_LAST_AT - 0.01); for (let i = 0; i < 3; i++) update(1/60); const k2 = SAY.log.slice(m2).map(l => l.k);
      ${QUIET}; const m3 = SAY.log.length; b.bt = BOSS_ENRAGE_T; for (let i = 0; i < 3; i++) update(1/60); const k3 = SAY.log.slice(m3).map(l => l.k);
      const L = SAY.log; const chk = (k) => { const e = L.filter(l => l.k === k).pop(); return !!e && LN[k].indexOf(e.s) >= 0; };
      b.on = false; G.bossRef = null; for (const e of ENEMIES) e.on = false;
      return { ph, k1, k2, k3, b1: chk('boss_ph2'), b2: chk('boss_last'), b3: chk('boss_enrage'), lastS: b.lastS, enr: b.enr }; })()`);
    ok('B1 tyrant phase 2 -> boss_ph2 (instead of the half-HP line)', r.ph === 2 && r.k1.indexOf('boss_ph2') >= 0 && r.k1.indexOf('boss_half') < 0 && r.b1, JSON.stringify(r.k1));
    ok('B2 the last stand -> boss_last', r.k2.indexOf('boss_last') >= 0 && r.b2, JSON.stringify(r.k2));
    ok('B3 enrage -> boss_enrage', r.k3.indexOf('boss_enrage') >= 0 && r.b3 && r.enr === 1, JSON.stringify(r.k3));
  }
  // ---- P1 {p} is the HP % on screen: a close win over the tyrant says the real %
  {
    const r = await T(`(function(){ ${QUIET}; H.hp = Math.round(H.mhp * 0.137); const p = Math.round(H.hp / H.mhp * 100); const m = SAY.log.length;
      const b = spawnEnemy(7, H.x + 80, H.y - 40, 0); b.st = 1; b.spd = 0; b.cd = 99; G.bossRef = b; ${QUIET.replace('H.hp = H.mhp;', '')}; killEnemy(b);
      const e = SAY.log.slice(m).filter(l => l.k === 'bosskill_close').pop(); const hpTxt = Math.ceil(H.hp) + '/' + H.mhp;
      b.on = false; G.bossRef = null; G.bossDie = 0; H.hp = H.mhp; return { p, s: e && e.s, inBank: !!e && LN.bosskill_close.some(a => lnFill(a, { p }) === e.s), hpTxt }; })()`);
    ok('P1 {p} = Math.round(H.hp / H.mhp * 100): a close tyrant win says exactly that %', r.s && r.inBank && r.s.indexOf(r.p + '%') >= 0, JSON.stringify(r));
  }

  // ---- R1 run records: a new deepest floor and a new best wave, toast + line, once a run each
  {
    await page.evaluate(CLEARED);
    const r = await T(`(function(){ ${QUIET}; G.recF0 = 1; G.recFDone = false; G.recW0 = 13; G.recWDone = false; const m = SAY.log.length; const toasts = [];
      const _tp = toast; toast = function (s, c, i, p) { toasts.push(s); return _tp(s, c, i, p); }; const tw = (n) => { for (let i = 0; i < n; i++) update(1/60); };
      G.wave = WAVE_COUNT; nextFloor(); ${QUIET}; tw(120); ${QUIET}; G.wave = 2; tw(30);
      for (const e of ENEMIES) e.on = false; G.wave = WAVE_COUNT; nextFloor(); ${QUIET}; tw(120); ${QUIET}; G.wave = 3; tw(30);
      toast = _tp; const L = SAY.log.slice(m); return { depth: G.depth, toasts, rf: L.filter(l => l.k === 'rec_floor').map(l => l.s), rw: L.filter(l => l.k === 'rec_wave').map(l => l.s), keys: L.map(l => l.k), wn: waveNo() }; })()`);
    const tf = r.toasts.filter(t => /^신기록 · 심연/.test(t)), tw = r.toasts.filter(t => /^신기록 · \d+웨이브/.test(t));
    ok('R1 records: past the run-start best floor / wave -> toast "신기록 · 심연 n층" / "신기록 · n웨이브" and the line, once a run each',
      tf.length === 1 && tf[0] === '신기록 · 심연 2층' && tw.length === 1 && r.rf.length === 1 && r.rf[0].indexOf('2층') >= 0 && r.rw.length === 1 && /\d+웨이브/.test(r.rw[0]) && r.keys.indexOf('boom') >= 0, JSON.stringify(r));
  }

  // ---- F1 each situation, forced: the key in SAY.log, the line from its bank, the facts as on screen
  await page.evaluate(CLEARED);
  const cases = [
    ['raid', `raidWarn()`, () => ({ s: 3 })],
    ['press', `G.noHitT = 46; G.pressWave = -1; G.wave = 2; update(1/60)`, null],
    ['elitekill', `(function(){ const e = spawnEnemy(5, H.x + 60, H.y, 0); e.annc = 1; MSG.q.length = 0; killEnemy(e); e.on = false; })()`, null],
    ['foe_gold', `(function(){ G.gobSpawn = false; const e = spawnEnemy(1, H.x + 70, H.y, 1); e.st = 1; e.spd = 0; e.annc = 1; LIFE.foeQ = LIFE.foeQ.filter(q => q.k === 'foe_gold'); for (let i = 0; i < 10; i++) update(1/60); e.on = false; })()`, null],
    ['foe_void', `(function(){ const e = spawnEnemy(1, H.x + 70, H.y, 2); e.st = 1; e.spd = 0; e.annc = 1; LIFE.foeQ = LIFE.foeQ.filter(q => q.k === 'foe_void'); for (let i = 0; i < 10; i++) update(1/60); e.on = false; })()`, null],
    ['ambush_clear', `(function(){ WD.amb = { on: true, x: H.x, y: H.y }; update(1/60); })()`, null],
    ['gobflee', `(function(){ G.gobSpawn = true; const e = spawnEnemy(0, H.x + 60, H.y, 1); G.gobSpawn = false; LIFE.foeQ.length = 0; MSG.q.length = 0; e.gob = true; e.st = 1; e.gobT = 0.001; for (let i = 0; i < 3; i++) update(1/60); })()`, null],
    ['nem_flee', `(function(){ const e = spawnEnemy(5, H.x + 60, H.y, 0); e.nem = { id: 99, nm: '서리 무르크', org: 0, lv: 1, tr: [], fl: 1, kills: 1, runs: 0, esc: 0 }; nemFlee(e); })()`, () => ({ m: '서리 무르크' })],
    ['clear_close', `(function(){ H.hp = Math.round(H.mhp * 0.17); lifeClear(); })()`, (p) => ({ p: p.hpP })],
    ['clear_clean', `(function(){ LIFE.force = true; G.cleanN = (G.cleanN | 0) + 1; lifeClear(); LIFE.force = false; })()`, null],
    ['revive', `(function(){ MS.relics.fate = 1; G.fateUsed = false; tryFateIntervention(); })()`, (p) => ({ p: p.hpP })],
    ['breath_on', `(function(){ MS.relics.breath = 2; H.hp = Math.round(H.mhp * 0.2); update(1/60); })()`, () => ({ p: 35 })],
    ['risk', `(function(){ LIFE.riskQ = true; update(1/60); })()`, null],
    ['curse_end', `(function(){ LIFE.curseWas = true; G.curseW = G.wave - 1; update(1/60); })()`, null],
    ['hp_back', `(function(){ H.hp = Math.round(H.mhp * 0.3); update(1/60); H.hp = Math.round(H.mhp * 0.81); update(1/60); })()`, (p) => ({ p: p.hpP })],
    ['descend_fast', `(function(){ G.recFDone = true; G.depth = 1; G.wave = WAVE_COUNT; nextFloor(); ${QUIET.replace(/H\.hp = H\.mhp;/, '')}; for (let i = 0; i < 120; i++) update(1/60); })()`, () => ({ f: 2 })],
    ['boom', `(function(){ for (const e of ENEMIES) e.on = false; G.wave = WAVE_COUNT; nextFloor(); ${QUIET}; for (let i = 0; i < 120; i++) update(1/60); })()`, () => ({ f: 3 })],
    ['abyss', `(function(){ for (const e of ENEMIES) e.on = false; G.wave = WAVE_COUNT; nextFloor(); ${QUIET}; for (let i = 0; i < 120; i++) update(1/60); })()`, () => ({ f: 4 })],
    ['down_boss', `(function(){ G.lastHit = 'boss'; LIFE.downSaid = false; lifeDown(); })()`, null],
    ['down_elite', `(function(){ G.lastHit = 'elite'; LIFE.downSaid = false; lifeDown(); })()`, null],
  ];
  const f1 = [];
  for (const [k, code, facts] of cases) {
    await T(QUIET);
    const m = await mark();
    await T(code);
    const hpP = await T('Math.round(H.hp / H.mhp * 100)');
    const v = facts ? facts({ hpP }) : null;
    const s = await said(k, v, m);
    const factOk = !v || Object.keys(v).every(t => s.s && s.s.indexOf(String(v[t])) >= 0);
    f1.push({ k, pass: s.n >= 1 && s.inBank && factOk, s: s.s, v });
    await T(`H.hp = H.mhp; G.lastHit = 'swarm'; for (const e of ENEMIES) e.on = false; WD.amb = null; MS.relics.breath = 0; MS.relics.fate = 0; G.slowT = 0; H.iT = 0`);
  }
  const bad = f1.filter(x => !x.pass);
  ok('F1 20 situations forced: each key in SAY.log, its line from its own bank, the facts as on screen (HP %, seconds, floor, name)', bad.length === 0, JSON.stringify(bad.length ? bad : f1.map(x => x.k + ':' + x.s).slice(0, 6)));

  // ---- F2 flavour yields to news: at 30% HP (the keeper has the HP to talk about) a flavour line is held back
  {
    const r = await T(`(function(){ ${QUIET}; H.hp = Math.round(H.mhp * 0.3); const low = sayKey('elitekill', null, 'cheer'); ${QUIET}; const full = sayKey('elitekill', null, 'cheer');
      ${QUIET}; const n1 = sayKey('elitekill'); const soon = (SAY.k = {}, SAY.lastK = '', MSG.hist.length = 0, LIFE.flavAt = -99, sayKey('elitekill')); return { low, full, n1, soon }; })()`);
    ok('F2 flavour at 30% HP is held back (news first); at full HP it speaks; its own 20 s gap holds', r.low === false && r.full === true && r.soon === false, JSON.stringify(r));
  }

  // ---- M1 the save: an old save gains heard {}, heardN 0, lore {} and keeps everything else; heard bits recount
  {
    const r = await page.evaluate(() => {
      const F = window.__ff, key = F.tune('META_KEY');
      const old = JSON.parse(JSON.stringify(F.meta())); delete old.heard; delete old.heardN; delete old.lore; old.souls = 4321; old.cnt = { kill: 77 };
      localStorage.setItem(key, JSON.stringify(old)); F.reloadMeta(); F.tune('loreMeta()');
      const a = { heard: F.tune('JSON.stringify(MS.heard)'), n: F.tune('MS.heardN'), lore: F.tune('JSON.stringify(MS.lore)'), souls: F.tune('MS.souls'), kill: F.tune('MS.cnt.kill') };
      old.heard = { icpt: 5, tyr: 1 }; old.heardN = 999; localStorage.setItem(key, JSON.stringify(old)); F.reloadMeta(); F.tune('loreMeta()');
      a.n2 = F.tune('MS.heardN'); return a;
    });
    ok('M1 save: new fields only (heard {}, heardN 0, lore {}); souls and counters kept; a saved bitmask recounts (3 lines)', r.heard === '{}' && r.n === 0 && r.lore === '{}' && r.souls === 4321 && r.kill === 77 && r.n2 === 3, JSON.stringify(r));
  }

  // ---- E no latin on any screen, 0 console errors
  ok('E 0 latin letters on screen; 0 console errors', latin.length === 0 && errs.length === 0, JSON.stringify({ latin, errs: errs.slice(0, 4) }));
  await browser.close();
  const n = results.filter(Boolean).length;
  console.log('\nR24: ' + n + '/' + results.length + ' passed');
  process.exit(n === results.length ? 0 : 1);
})();

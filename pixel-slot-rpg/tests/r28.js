// R28: the keeper speaks about the R27 gear (drops, books, sets, skills, the second class change) and outside the run
// (the 출정 tab, the result screen, the tyrant's choice, the 영웅 tab) through a one-line bubble; per-class records.
// 390x844 DPR 2. Screenshots -> screenshots/r28. Usage: node tests/r28.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r28');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
// a run in a cleared room, the keeper at the hero's side (R27 rules: permanent gear on)
const RUN = `(function () {
  const F = window.__ff;
  F.meta().tutDone = true; F.meta().explOff = true; F.meta().keeper = 1;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
  return { comp: F.tune('COMP.on'), legacy: F.tune('R27.legacy') };
})()`;
// a quiet channel (flavour may speak) — the say log is kept
const QUIET = `SAY.k = {}; SAY.tx = {}; SAY.lastK = ''; SAY.lastTx = ''; SAY.gap = 0; MSG.cur = null; MSG.q.length = 0; MSG.hist.length = 0; LIFE.flavAt = -99; sitReset(); VOX.q.length = 0;
  HINT.cur = null; HINT.q.length = 0; for (const o of OBJ) o.talked = true; for (const e of ENEMIES) e.annc = 1; H.hp = H.mhp; LIFE.force = false; FUN.on = false; FUN.wait = 0; LIFE.foeQ.length = 0; LIFE.briefT = 0; LIFE.chatT = 0; LIFE.giftT = 0`;
// let the message channel empty (banners / toasts queued by earlier checks, some on a delay): 5 s, then until empty, at most 20 s
const DRAIN = `(function () { const F = window.__ff; for (let i = 0; i < 1200; i++) { if (F.EXPL.cur) F.explClose(); if (i > 300 && !F.tune('MSG.cur || MSG.q.length')) break; F.update(F.STEP); } })()`;
const step = (n) => `(function () { const F = window.__ff; for (let i = 0; i < ${n}; i++) { if (F.EXPL.cur) F.explClose(); F.update(F.STEP); } })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: 'none', legacy: false });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);
  // the say-log entries for key k since mark (a time: the log keeps only its last 80); is the newest one a line of the bank filled with v?
  const said = (k, v, mark) => T(`(function(){ const L = SAY.log.filter(l => l.t >= ${mark || 0} - 0.05 && l.k === '${k}'); const e = L[L.length - 1]; if (!e) return { n: 0 };
    const v = ${JSON.stringify(v || null)}; const inBank = LN['${k}'].some(a => aiText(lnFill(a, v), 24) === e.s); return { n: L.length, s: e.s, inBank, t: e.t }; })()`);
  const mark = () => T('G.time');
  // the bubble: its key, its text, and is the text a line of the bank filled with v
  const bub = (v) => T(`(function(){ const v = ${JSON.stringify(v || null)}; return { k: KB.k, s: KB.s, where: KB.where, inBank: !!KB.k && LN[KB.k].some(a => lnFill(a, v) === KB.s) }; })()`);

  // ================= S) the registry =================
  {
    const r = await T(`(function(){ const K = Object.keys(SIT).filter(k => SIT[k].since === 28);
      const gear = K.filter(k => SIT[k].c === 'gear'), meta = K.filter(k => SIT[k].c === 'meta');
      return { n: K.length, gear: gear.length, meta: meta.length, lines: K.reduce((a, k) => a + LN[k].length, 0), all: Object.keys(SIT).length, total: Object.keys(SIT).reduce((a, k) => a + LN[k].length, 0),
        coreMiss: K.filter(k => SIT[k].cls === 'N' && !LIFE_CORE[k]), flavIn: K.filter(k => SIT[k].cls === 'F' && LIFE_CORE[k]),
        short: K.filter(k => LN[k].length < 20 || LN[k].length > 31) }; })()`);
    ok('S1 61 new situations (gear 35 + meta 26) × 20 = 1,220 lines; the ledger holds 229 banks (+2 in R29.5: combo3, edge_full); news are core, flavour is not',
      r.n === 61 && r.gear === 35 && r.meta === 26 && r.lines === 1220 && r.all === 231 && !r.coreMiss.length && !r.flavIn.length && !r.short.length, JSON.stringify(r));
  }

  // ================= G) the gear in a run =================
  const run0 = await page.evaluate(RUN);
  // G1 a drop of each grade 희귀..신화: its line right after the toast, {m} = the slot; 일반 / 고급 say nothing
  {
    const rows = [];
    for (let g = 0; g <= 5; g++) {
      const r = await T(`(function(){ ${QUIET}; const m0 = SAY.log.length; const rg = rollGearGrade, d0 = GEAR_DROP.boss, b0 = BOOK_DROP.boss;
        rollGearGrade = function () { return ${g}; }; BOOK_DROP.boss = 0;
        const it = gearDrop('boss', H.x, H.y, true)[0]; rollGearGrade = rg; BOOK_DROP.boss = b0;
        const L = SAY.log.slice(m0).filter(l => /^gdrop_/.test(l.k)); const slot = GSLOTS[GSLOT_IDX[it.sl]].n;
        const e = L[0]; return { g: it.g, k: e ? e.k : '', s: e ? e.s : '', slot, inBank: !!e && LN[e.k].some(a => aiText(lnFill(a, { m: slot }), 24) === e.s), equipNow: !!e && /지금.*(껴|입어|착용)/.test(e.s) }; })()`);
      rows.push(r);
    }
    const good = rows.every(r => r.g < 2 ? !r.k : r.k === 'gdrop_' + r.g && r.inBank && r.s.indexOf(r.slot) >= 0 && !r.equipNow);
    ok('G1 drops 희귀 / 영웅 / 전설 / 신화 each speak their own bank with the slot ({m}); 일반 / 고급 stay silent; no "wear it now"', good, JSON.stringify(rows.map(r => [r.g, r.k, r.s])));
  }
  // G2 a skill book: its line ({m} = the skill), news (said at the moment of its toast)
  {
    const r = await T(`(function(){ ${QUIET}; const m0 = SAY.log.length; const d0 = GEAR_DROP.boss, b0 = BOOK_DROP.boss, rr = Math.random;
      GEAR_DROP.boss = 0; BOOK_DROP.boss = 1; gearDrop('boss', H.x, H.y, false); GEAR_DROP.boss = d0; BOOK_DROP.boss = b0;
      const B = G.loot27[G.loot27.length - 1]; const e = SAY.log.slice(m0).find(l => l.k === 'gbook'); const nm = SKILLS[B.id].n;
      return { t: B.t, nm, s: e ? e.s : '', inBank: !!e && LN.gbook.some(a => aiText(lnFill(a, { m: nm }), 24) === e.s), cls: SIT.gbook.cls }; })()`);
    ok('G2 a skill book speaks gbook with the skill name ({m}) at its toast', r.t === 'book' && r.inBank && r.s.indexOf(r.nm) >= 0 && r.cls === 'N', JSON.stringify(r));
  }
  // G3 a skill's first time this run: one line by its family ({m} = skill); the second time silent; another skill within 40 s
  //    silent; after 40 s the next family speaks; a skill that only changes a number (출혈) never speaks
  {
    await T(`${QUIET}; VOX.sk = {}; VOX.skAt = -99; SKR.n = {}`);
    const m0 = await mark();
    await T(`skCount('thunder')`);
    await page.evaluate(step(30));
    const a = await said('skf_hit', { m: '천둥 일격' }, m0);
    await T(`${QUIET}; skCount('thunder')`);
    await page.evaluate(step(30));
    const a2 = await said('skf_hit', null, m0);
    await T(`${QUIET}; skCount('vampire')`);
    await page.evaluate(step(30));
    const b = await said('skf_kill', null, m0);
    await T(`${QUIET}; G.time += 41; skCount('dodge')`);
    await page.evaluate(step(30));
    const c = await said('skf_hurt', { m: '그림자 걸음' }, m0);
    await T(`${QUIET}; G.time += 41; SKR.n.bleed = 0; skCount('bleed')`);
    await page.evaluate(step(30));
    const d = await T(`SAY.log.filter(l => l.t >= ${m0} - 0.05 && /^skf_/.test(l.k)).length`);
    const fam = await T(`Object.keys(SK_FAM).length + ':' + SK_FAMS.join()`);
    ok('G3 a skill speaks once, its first time (skf_hit 천둥 일격); not again; another within 40 s is dropped; after 40 s skf_hurt 그림자 걸음; stat-only skills silent',
      a.n === 1 && a.inBank && a2.n === 1 && b.n === 0 && c.n === 1 && c.inBank && d === 2 && fam === '20:hit,kill,hurt,dash,slot,wave,time', JSON.stringify({ a, a2, b, c, d, fam }));
  }
  // G4 불사조 then the fate intervention: sk_phoenix ({p} = the % on the banner) first, revive after, two different banks
  {
    const r = await T(`(function(){ ${QUIET}; const m0 = SAY.log.length; GSK.phoenix = 2; SKR.phoenix = false; MS.relics.fate = 1; G.fateUsed = false;
      H.hp = 0; const a = skPhoenix(); const ban = G.banner && G.banner.sub;
      SAY.gap = 0; SAY.lastK = ''; G.time += 13; H.hp = 0; const b = tryFateIntervention();
      const L = SAY.log.slice(m0).map(l => l.k).filter(k => k === 'sk_phoenix' || k === 'revive'); const e = SAY.log.slice(m0).find(l => l.k === 'sk_phoenix');
      delete GSK.phoenix; return { a, b, L, s: e ? e.s : '', ban: String(ban || ''), inBank: !!e && LN.sk_phoenix.some(x => aiText(lnFill(x, { p: 20 }), 24) === e.s) }; })()`);
    ok('G4 불사조 speaks sk_phoenix with its 20% (as the banner), then the fate intervention speaks revive — in that order',
      r.a && r.b && r.L.join() === 'sk_phoenix,revive' && r.inBank && r.s.indexOf('20%') >= 0, JSON.stringify(r));
  }
  // G5 the second class change: all 12 branches speak their own bank ({m} = the branch); the first time, the stones 3 s later
  {
    const rows = await T(`(function(){ const o = []; MS.cls2 = {};
      for (const id of CLS2_IDS) { ${QUIET}; const D = CLS2_BY[id]; H.cls = D.base; H.evolved = true; H.sub = ''; const m0 = SAY.log.length;
        cls2Pick(id, true); const e = SAY.log.slice(m0).find(l => l.k === 'cls2_' + id);
        o.push({ id, s: e ? e.s : '', ok: !!e && LN['cls2_' + id].some(a => aiText(lnFill(a, { m: D.n }), 24) === e.s) && e.s.indexOf(D.n) >= 0, q: VOX.q.map(q => q.k).join() }); }
      return o; })()`);
    const all12 = rows.length === 12 && rows.every(r => r.ok && r.q === 'cls2_first');
    // the stones line comes ~3 s after (first reach only); a second pick of a branch already reached queues nothing
    await page.evaluate(DRAIN);
    await T(`(function(){ ${QUIET}; MS.cls2 = {}; const D = CLS2_BY.paladin; H.cls = D.base; H.evolved = true; H.sub = ''; cls2Pick('paladin', true); SAY.gap = 0; })()`);
    const m1 = await mark();
    await page.evaluate(step(60));   // 1 s
    const early = await said('cls2_first', null, m1);
    await page.evaluate(step(300));
    const st = await said('cls2_first', { n: 20 }, m1);
    const again = await T(`(function(){ ${QUIET}; const D = CLS2_BY.paladin; H.sub = ''; cls2Pick('paladin', true); return VOX.q.map(q => q.k).join(); })()`);
    const rd = await T(`(function(){ ${QUIET}; const m0 = SAY.log.length; H.sub = ''; H.evolved = true; H.cls = 'warden'; G.master2 = MASTER2_NEED - 1; G.cls2Pend = false; G.master2Full = false; G.wave = 10; G.depth = 1; master2Add('kill'); master2Add('kill'); master2Add('room');
      const e = SAY.log.slice(m0).find(l => l.k === 'cls2_ready'); return { s: e ? e.s : '', full: G.master2Full }; })()`);
    ok('G5 all 12 branches speak cls2_<id> with their name; the first reach adds cls2_first ({n} = 20 stones) ~3 s later, not on a branch already reached; cls2_ready at "숙련 가득"',
      all12 && early.n === 0 && st.n === 1 && st.inBank && st.s.indexOf('20') >= 0 && again === '' && !!rd.s && rd.full, JSON.stringify({ bad: rows.filter(r => !(r.ok && r.q === 'cls2_first')), early, st, again, rd }));
  }
  // G6 a set worn: once, 6 s into the run (4 pieces speak for their set; flavour)
  {
    await page.evaluate(DRAIN);
    await T(`(function(){ ${QUIET}; window.__gs = gearSets; gearSets = function () { return [2, 0, 4, 0]; }; VOX.setDone = false; })()`);
    const m0 = await mark();
    await page.evaluate(step(30));
    const a = await said('gset2_0', { m: '폭풍' }, m0);
    for (let i = 0; i < 9; i++) { await T(`for (const o of OBJ) o.talked = true; for (const e of ENEMIES) e.annc = 1; H.hp = H.mhp`); await page.evaluate(step(100)); }   // 15 s: flavour keeps its 12 s gap
    const b = await said('gset4_2', { m: '혈월' }, m0);
    const gap = b.n ? +(b.t - a.t).toFixed(1) : -1;
    const two = await said('gset2_2', null, m0);
    await T(`gearSets = window.__gs`);
    ok('G6 sets worn speak once 6 s in: 폭풍 ×2 -> gset2_0, then (12 s+ later, flavour) 혈월 ×4 -> gset4_2 (not its gset2)', a.n === 1 && a.inBank && b.n === 1 && b.inBank && gap >= 12 && two.n === 0, JSON.stringify({ a, b, gap, two }));
  }
  // G7 HP 30%: flavour waits (a skill's first time and the sets are flavour); news still speaks (a drop)
  {
    await T(`(function(){ ${QUIET}; VOX.sk = {}; VOX.skAt = -99; SKR.n = {}; H.hp = H.mhp * 0.3; skCount('frost'); window.__gs = gearSets; gearSets = function () { return [2, 0, 0, 0]; }; VOX.setDone = false; })()`);
    const m0 = await mark();
    for (let i = 0; i < 4; i++) { await T(`H.hp = H.mhp * 0.3`); await page.evaluate(step(40)); }
    const fl = await T(`SAY.log.filter(l => l.t >= ${m0} - 0.05 && /^(skf_|gset)/.test(l.k)).map(l => l.k)`);
    const nw = await T(`(function(){ H.hp = H.mhp * 0.3; SAY.gap = 0; SAY.lastK = ''; sitReset(); const m0 = SAY.log.length; const rg = rollGearGrade, b0 = BOOK_DROP.boss; rollGearGrade = function () { return 3; }; BOOK_DROP.boss = 0; gearDrop('boss', H.x, H.y, true); rollGearGrade = rg; BOOK_DROP.boss = b0; gearSets = window.__gs; return SAY.log.slice(m0).map(l => l.k); })()`);
    ok('G7 at 30% HP no flavour (skf / gset) speaks; a drop (news) still does', fl.length === 0 && nw.indexOf('gdrop_3') >= 0, JSON.stringify({ fl, nw }));
  }
  // G8 the class record in a run: a class's best broken (below the overall best) -> rec_class {c}{n}, once
  {
    const r = await T(`(function(){ ${QUIET}; H.cls = 'blademaster'; MS.recs = { blademaster: { wave: 3, floor: 1, kills: 10 } }; G.recW0 = 40; VOX.recC = false; G.depth = 1; G.wave = 4; return waveNo(); })()`);
    const m0 = await mark();
    await page.evaluate(step(30));
    const a = await said('rec_class', { c: '검성', n: r }, m0);
    await T(`G.wave = 5; ${QUIET}`);
    await page.evaluate(step(30));
    const b = await said('rec_class', null, m0);
    ok('G8 a class record broken in a run: rec_class with 검성 and the wave, once a run', a.n === 1 && a.inBank && a.s.indexOf('검성') >= 0 && a.s.indexOf(String(r)) >= 0 && b.n === 1, JSON.stringify({ r, a, b }));
  }
  // G9 the R16 in-run gear cards keep their own bank: lifeGear never draws from an R28 bank, no R28 line names G.gear
  {
    const r = await T(`(function(){ const src = String(lifeGear); const ks = Object.keys(SIT).filter(k => SIT[k].since === 28);
      return { usesNew: ks.some(k => src.indexOf("'" + k) >= 0 || src.indexOf('gdrop_') >= 0 || src.indexOf('gset') >= 0), oldGear: !!LN.gear && SIT.gear.since < 28, cls: SIT.gear.cls }; })()`);
    ok('G9 R16 in-run gear (lifeGear, bank gear) and R27 permanent gear lines stay apart', !r.usesNew && r.oldGear, JSON.stringify(r));
  }

  // ================= M) outside the run =================
  // M1 the 출정 tab: the first true of 8, from the numbers the tab shows
  {
    const r = await T(`(function(){ const o = []; MS.keeper = 1; enterForge(); KB.unl = '';
      questMeta(); for (const q of MS.q.l) { q.c = 0; q.got = false; } MS.q.bonus = 0; for (const A of ACH) MS.ach[A.k] = A.at.length;
      G.newUnl = UNLOCKS[0]; MS.q.l[0].c = 1e9; G.loot27Done = [{ t: 'gear', it: { g: 1 } }, { t: 'gear', it: { g: 2 } }, { t: 'book', id: 'echo' }]; G.campGearSaid = false;
      G.offline = { ore: 37, mins: 75 }; MS.today = { d: dayIndex(), n: 6, lose: 3 }; MS.recStreak = 2;
      const pick = () => { const P = campPick(); return P[0] + (P[1] ? ':' + JSON.stringify(P[1]) : ''); };
      o.push(pick()); G.newUnl = null; for (const u of UNLOCKS) if (MS.unl[u.id] === 1) MS.unl[u.id] = 2;
      o.push(pick()); MS.q.l[0].got = true;
      o.push(pick()); G.loot27Done = [];
      o.push(pick()); G.offline = null;
      o.push(pick()); MS.today.lose = 2;
      o.push(pick()); MS.recStreak = 1;
      o.push(pick()); for (const q of MS.q.l) { q.c = 1e9; q.got = true; } MS.q.bonus = 1;
      o.push(pick());
      return o; })()`);
    const want = ['camp_unlock', 'camp_reward', 'camp_gear', 'camp_away', 'camp_lose', 'camp_win', 'camp_quest', 'camp_hello'];
    const keys = r.map(x => x.split(':')[0]);
    const nums = r[0].indexOf('유물 상자') >= 0 && /"n":1/.test(r[1]) && /"n":2/.test(r[2]) && /"n":37/.test(r[3]) && /"n":3/.test(r[4]) && /"n":2/.test(r[5]);
    ok('M1 출정 line priority: unlock > reward > gear > away > lose > win > quest > hello, numbers from the tab', keys.join() === want.join() && nums, JSON.stringify(r));
    // on screen: the furnace card and the bubble say the same ore
    await T(`(function(){ G.offline = { ore: 37, mins: 75 }; MS.today.lose = 0; MS.recStreak = 0; G.loot27Done = []; MS.recs = { wanderer: { wave: 9, floor: 1, kills: 120 }, blademaster: { wave: 14, floor: 2, kills: 260 } }; enterForge(); UI.tab = 0; uiDirty(); })()`);
    await page.waitForTimeout(250);
    const scr = await page.evaluate(() => { const b = document.querySelector('.kbub'), c = document.querySelector('.claim'), rc = document.querySelector('.rcard'); return { b: b ? b.innerText : '', k: b ? b.dataset.k : '', claim: c ? c.innerText : '', rc: rc ? rc.innerText : '', pe: b ? getComputedStyle(b).pointerEvents : '' }; });
    await page.screenshot({ path: out + '/1_camp_bubble.png' });
    await grab(page, 'camp');
    ok('M1b the bubble on the 출정 tab says the furnace ore the card shows (37), not clickable; the class board shows 떠돌이 / 검성',
      scr.k === 'camp_away' && scr.b.indexOf('37') >= 0 && scr.claim.indexOf('광석 37') >= 0 && scr.pe === 'none' && /떠돌이/.test(scr.rc) && /검성/.test(scr.rc) && /14웨이브/.test(scr.rc), JSON.stringify(scr));
    // the line is recorded in the 동료 어록
    const h = await T(`(function(){ const i = LN[KB.k].findIndex(a => lnFill(a, { n: 37 }) === KB.s); return { i, bit: (MS.heard[KB.k] | 0) & (1 << i) }; })()`);
    ok('M1c a bubble line goes into the 동료 어록', h.i >= 0 && h.bit > 0, JSON.stringify(h));
  }
  // M2 the result screen: the line's numbers are the screen's
  {
    const cases = [];
    // a fall to an elite, wave as on the screen
    await page.evaluate(RUN);
    await T(`(function(){ MS.keeper = 1; G.depth = 1; G.wave = 3; G.lastHit = 'elite'; G.nemEvt = null; G.loot27 = []; MS.stats.bestWave = 99; G.recW0 = 99; G.recWDone = true; H.hp = 0; G.nemOff = true; })()`);
    await T(`(function(){ const n0 = nemOnDeath; nemOnDeath = function () {}; endRun(false); nemOnDeath = n0; uiDirty(); })()`);
    await page.waitForTimeout(250);
    const e = await page.evaluate(() => { const b = document.querySelector('#res .kbub, .res .kbub'); const t = document.querySelector('.res'); return { b: b ? b.innerText : '', k: b ? b.dataset.k : '', reach: t ? (t.innerText.match(/도달\s*([0-9]+) 웨이브/) || [])[1] : '' }; });
    cases.push(['elite', e.k === 'res_elite' && e.reach && e.b.indexOf(e.reach + '웨이브') >= 0, e]);
    await page.screenshot({ path: out + '/2_result_bubble.png' });
    await grab(page, 'result');
    const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('.exb2 .exb')].map(x => x.getBoundingClientRect()); const calm = document.querySelector('.exc2'); return { n: b.length, eq: b.length === 2 && Math.abs(b[0].width - b[1].width) < 1 && Math.abs(b[0].height - b[1].height) < 1, calm: calm ? calm.innerText : '', inView: b.every(r => r.bottom <= 844) }; });
    // an extract: the souls as the screen prints them
    await page.evaluate(RUN);
    await T(`(function(){ MS.keeper = 1; G.souls = 1234; G.depth = 1; G.loot27 = []; MS.stats.bestWave = 99; openDecide(); doExtract(); uiDirty(); })()`);
    await page.waitForTimeout(250);
    const x = await page.evaluate(() => { const b = document.querySelector('.res .kbub'); const t = document.querySelector('.res'); return { b: b ? b.innerText : '', k: b ? b.dataset.k : '', kept: t ? (t.innerText.match(/\+([0-9,.만]+)/) || [])[1] : '' }; });
    cases.push(['extract', x.k === 'res_extract' && x.kept && x.b.indexOf(x.kept) >= 0, x]);
    // a new record, a nemesis, the best loot, a full bag (straight from resPick, the same function bankRun uses)
    const p = await T(`(function(){ const o = {};
      G.bagMelt = 0; G.summary = { newRec: true, kept: 10 }; G.exitI = { wave: 17 }; o.rec = resPick(false);
      G.summary = { newRec: false, kept: 10 }; G.nemEvt = { nm: '쇠발톱 무르크' }; o.nem = resPick(false); o.nemX = resPick(true)[0];
      G.nemEvt = null; G.loot27Done = [{ t: 'gear', it: { g: 1 } }, { t: 'gear', it: { g: 4 } }]; o.loot = resPick(false);
      G.loot27Done = [{ t: 'gear', it: { g: 1 } }]; G.lastHit = 'boss'; o.boss = resPick(false); G.lastHit = 'ranged'; o.ranged = resPick(false); G.lastHit = 'swarm'; o.mob = resPick(false);
      G.bagMelt = 3; o.full = resPick(true); G.bagMelt = 0; return o; })()`);
    cases.push(['picks', p.rec[0] === 'res_newrec' && p.rec[1].n === 17 && p.nem[0] === 'res_nem' && p.nem[1].m === '쇠발톱 무르크' && p.nemX !== 'res_nem' && p.loot[0] === 'res_loot' && p.loot[1].g === '전설' &&
      p.boss[0] === 'res_boss' && p.ranged[0] === 'res_ranged' && p.mob[0] === 'res_mob' && p.full[0] === 'bag_full' && p.full[1].n === 3, p]);
    // a full bag really melts at the run's end and the line counts it
    const bf = await T(`(function(){ MS.inv = []; MS.eq = {}; for (let i = 0; i < 80; i++) invAdd(gearMake(0)); G.loot27 = [{ t: 'gear', it: gearMake(1) }, { t: 'gear', it: gearMake(1) }]; G.wave = 1; G.depth = 1; gearRunEnd(); return { melt: G.bagMelt, n: MS.inv.length, pick: resPick(true) }; })()`);
    cases.push(['bagfull', bf.melt === 2 && bf.n === 80 && bf.pick[0] === 'bag_full' && bf.pick[1].n === 2, bf]);
    ok('M2 result line: elite fall (wave = the screen\'s), extract (souls = the screen\'s), new record, nemesis, best loot, tyrant / ranged / swarm, full bag (2 melted)', cases.every(c => c[1]), JSON.stringify(cases.map(c => [c[0], c[1], c[2]])));
    ok('M2b the exit keeps its calm line and two equal buttons on screen with the bubble', btn.n === 2 && btn.eq && btn.calm.length > 0 && btn.inView, JSON.stringify(btn));
  }
  // M3 the tyrant's choice: {p} from the HP the screen prints; under 50% -> low, else high
  {
    const rows = [];
    for (const f of [0.3, 0.8]) {
      await page.evaluate(RUN);
      await T(`(function(){ MS.keeper = 1; H.hp = H.mhp * ${f} - 0.4; openDecide(); uiDirty(); })()`);
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => { const b = document.querySelector('#decide .kbub'); const c = document.querySelector('#decide .cap'); const m = c ? c.innerText.match(/남은 체력 ([0-9]+)\/([0-9]+)/) : null; return { b: b ? b.innerText : '', k: b ? b.dataset.k : '', hp: m ? +m[1] : -1, mhp: m ? +m[2] : -1 }; });
      r.p = Math.round(r.hp / r.mhp * 100); rows.push(r);
    }
    await page.screenshot({ path: out + '/3_decide_bubble.png' });
    await grab(page, 'decide');
    ok('M3 the choice: 30% -> decide_low, 80% -> decide_high, {p} = the HP on the screen', rows[0].k === 'decide_low' && rows[1].k === 'decide_high' && rows.every(r => r.b.indexOf(r.p + '%') >= 0), JSON.stringify(rows));
    await T(`(function(){ G.state = ST_RUN; doExtract(); enterForge(); })()`);
  }
  // M4 the 영웅 tab: the 4 enhance outcomes, a skill up, a skill into a slot
  {
    const r = await T(`(function(){ MS.keeper = 1; enterForge(); MS.souls = 1e7; MS.stone = 1e5; const o = {};
      const it = invAdd(gearMake(2, 0)); it.e = 3; gearEnhance(it.u, 0); o.ok = [KB.k, KB.s, it.e];
      it.e = 10; gearEnhance(it.u, 0); o.big = [KB.k, KB.s, it.e];
      it.e = 5; gearEnhance(it.u, 0.999); o.fail = [KB.k, KB.s, it.e];
      it.e = 12; gearEnhance(it.u, 0.999); o.down = [KB.k, KB.s, it.e];
      MS.skills = {}; MS.skEq = ['', '', '', '']; skBook('echo'); MS.skills.echo.xp = 5; skLevelUp('echo'); o.up = [KB.k, KB.s, MS.skills.echo.lv];
      skBook('frost'); skEquip('frost', 2); o.slot = [KB.k, KB.s, MS.skEq.indexOf('frost') + 1];
      o.where = KB.where; return o; })()`);
    const has = (a, n) => a[1].indexOf(n + '단계') >= 0;
    ok('M4 enhance ok (4단계) / ok from +10 (11단계, enh_big) / fail (kept) / down (11단계); skill up (2단계); slot 3',
      r.ok[0] === 'enh_ok' && has(r.ok, 4) && r.big[0] === 'enh_big' && has(r.big, 11) && r.fail[0] === 'enh_fail' && r.fail[2] === 5 && r.down[0] === 'enh_down' && has(r.down, 11) &&
      r.up[0] === 'sk_up' && has(r.up, 2) && r.slot[0] === 'sk_slot' && r.slot[1].indexOf('3번') >= 0 && r.where === 'hero', JSON.stringify(r));
    await T(`(function(){ const it = MS.inv[MS.inv.length - 1]; UI.tab = tabKeys().indexOf(6); HUI.tab = 0; gearEnhance(MS.inv.find(x => x.e === 11).u, 0); uiDirty(); })()`);
    await page.waitForTimeout(2800);   // the enhance toast fades first
    const hb = await page.evaluate(() => { const b = document.querySelector('.kbub'); return b ? b.dataset.k + '|' + b.innerText : ''; });
    await page.screenshot({ path: out + '/4_hero_bubble.png' });
    await grab(page, 'hero');
    ok('M4b the bubble shows on the 영웅 tab', /^enh_/.test(hb), hb);
  }
  // M5 the class board after runs; extracts in a row; the save migration adds only recs / recStreak
  {
    await page.evaluate(RUN);
    const r = await T(`(function(){ MS.recs = {}; MS.recStreak = 0; H.cls = 'warden'; G.depth = 2; G.wave = 3; G.kills = 77; G.souls = 10; openDecide(); doExtract();
      const a = JSON.stringify(MS.recs.warden), s1 = MS.recStreak; return { a, s1 }; })()`);
    await page.evaluate(RUN);
    const r2 = await T(`(function(){ H.cls = 'warden'; G.depth = 1; G.wave = 2; G.kills = 5; G.souls = 1; G.souls = 1; openDecide(); doExtract(); const s2 = MS.recStreak; const b = JSON.stringify(MS.recs.warden); return { s2, b }; })()`);
    await page.evaluate(RUN);
    const r3 = await T(`(function(){ H.cls = 'warden'; G.depth = 1; G.wave = 1; H.hp = 0; const n0 = nemOnDeath; nemOnDeath = function () {}; endRun(false); nemOnDeath = n0; return { s3: MS.recStreak }; })()`);
    const mig = await T(`(function(){ const old = { v: META_V, souls: 55, ore: 3, stats: { runs: 4, clears: 1, extracts: 1, deepest: 2, earned: 9, bestWave: 7 }, keeper: 1, inv: [], heard: { icpt: 3 }, heardN: 2 };
      const m = migrateMeta(JSON.parse(JSON.stringify(old))); const bad = migrateMeta({ v: META_V, recs: { warden: { wave: '9', floor: -1, kills: 3 }, zzz: { wave: 1 }, blademaster: 5 }, recStreak: -4 });
      return { recs: JSON.stringify(m.recs), st: m.recStreak, same: m.souls === 55 && m.ore === 3 && m.stats.bestWave === 7 && m.keeper === 1 && m.heardN === 2, bad: JSON.stringify(bad.recs), bst: bad.recStreak }; })()`);
    ok('M5 class board: 수호자 {wave 3+12, floor 2, kills 77} kept as the best; extracts in a row 1 -> 2, a fall -> 0',
      r.a === JSON.stringify({ wave: 15, floor: 2, kills: 77 }) && r.s1 === 1 && r2.s2 === 2 && r2.b === r.a && r3.s3 === 0, JSON.stringify({ r, r2, r3 }));
    ok('M5b save migration: an R27 save gets recs {} and recStreak 0, nothing else changes; bad values are cleaned',
      mig.recs === '{}' && mig.st === 0 && mig.same && mig.bad === JSON.stringify({ warden: { wave: 9, floor: 0, kills: 3 } }) && mig.bst === 0, JSON.stringify(mig));
  }
  // M6 a save that never rescued the keeper: no bubble anywhere, nothing recorded
  {
    await T(`(function(){ MS.keeper = 0; KB.s = ''; KB.k = ''; enterForge(); UI.tab = 0; uiDirty(); })()`);
    await page.waitForTimeout(200);
    const a = await page.evaluate(() => [...document.querySelectorAll('.kbub')].filter(b => b.offsetParent !== null).length);
    const b = await T(`(function(){ const h0 = MS.heardN | 0; const s = campEnter() + resVoice(true) + decideVoice(); const it = invAdd(gearMake(1)); MS.souls = 1e6; MS.stone = 1e5; gearEnhance(it.u, 0); return { s, k: KB.k, heard: (MS.heardN | 0) - h0, html: kbubHtml('go') + kbubHtml('hero') }; })()`);
    ok('M6 no keeper rescued: no bubble on any screen, no line recorded', a === 0 && b.s === '' && b.k === '' && b.heard === 0 && b.html === '', JSON.stringify({ a, b }));
  }
  // M7 legacy rules (R26): no bubble, no gear voice
  {
    const r = await T(`(function(){ MS.keeper = 1; R27.legacy = true; const s = campEnter(); const on = kbubOn(); R27.legacy = false; return { s, on }; })()`);
    ok('M7 legacy rules: the bubble stays off', r.s === '' && !r.on, JSON.stringify(r));
  }

  ok('Z1 screens: no latin letters', !latin.length, JSON.stringify(latin));
  ok('Z2 console errors 0', !errs.length, JSON.stringify(errs.slice(0, 4)));
  await browser.close();
  const n = results.filter(Boolean).length;
  console.log('\nR28: ' + n + '/' + results.length + ' passed');
  process.exit(n === results.length ? 0 : 1);
})();

// R22: the line bank (20+ written lines per situation, drawn from a shuffle bag, facts kept), new situations the keeper
// reacts to, gestures over its head, the high five and the gift, the tyrant's / nemesis' barks. 390x844 DPR 2.
// Screenshots -> screenshots/r22. Usage: node tests/r22.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r22');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

const ARENA = `(function () {
  const F = window.__ff, G = F.G, H = F.H;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  G.spinAt = 1e9; G.waveSp = 0; G.waveN = 1e9; G.qIdx = G.qLen = 0; G.spawnAcc = -1e9;
  for (const e of F.ENEMIES) e.on = false;
  for (const o of F.tune('OBJ')) o.talked = true;   // the camp's smith is already told about (else the keeper holds flavour back for it)
  F.tune('RPROPS.length = 0; LIFE.seen = { goblin: 1, bat: 1, skeleton: 1, slime: 1, wraith: 1 }; LIFE.foeQ.length = 0; LIFE.firstDone = true; LIFE.readyCd = 999');
  F.MSG.q.length = 0; F.MSG.cur = null; F.tune('SAY.gap = 0; SAY.k = {}; SAY.tx = {}; SAY.lastK = ""; SAY.lastTx = ""; SAY.log.length = 0; MIND.planCd = 999');
  H.atkCd = 0.5; H.lastDash = -9;
  return true;
})()`;
// steps with a quiet channel (each test is about one line, not about the message budget)
const stepq = (n) => `(function () { const F = window.__ff; for (let i = 0; i < ${n}; i++) { if (F.EXPL.cur) F.explClose(); F.MSG.cur = null; F.MSG.q.length = 0; F.MSG.hist.length = 0; F.tune('SAY.gap = 0'); F.update(F.STEP); } })()`;
const said = (k) => `window.__ff.tune('SAY.log').filter(l => l.k === '${k}').map(l => l.s)`;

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
  const inBank = (bank, s, v) => page.evaluate(([bank, s, v]) => window.__ff.tune('LN')[bank].some(x => window.__ff.tune('lnFill')(x, v) === s), [bank, s, v || {}]);

  // ---- B1 the bank: 20+ lines for every situation, each ≤24 characters filled (12 for barks), the facts in every line
  const b1 = await page.evaluate(() => {
    const LN = window.__ff.tune('LN'), fill = window.__ff.tune('lnFill');
    const V = { p: '100', d: '오른쪽', n: '99', s: '20', c: '떠돌이', f: '12', g: '전설', m: '서리 무르크' };
    const r = { keys: 0, lines: 0, short: [], long: [], tok: [], dup: [], latin: [] };
    for (const k in LN) {
      r.keys++; const A = LN[k]; r.lines += A.length;
      if (A.length < 20) r.short.push(k + ':' + A.length);
      if (new Set(A).size !== A.length) r.dup.push(k);
      const lim = /^(tyr|nemb)/.test(k) ? 12 : 24;
      const toks = new Set((A.join('').match(/\{[a-z]\}/g) || []));
      for (const s of A) {
        const f = fill(s, V);
        if ([...f].length > lim) r.long.push(k + ':' + f);
        for (const t of toks) if (s.indexOf(t) < 0) r.tok.push(k + ':' + s);
        if (/[A-Za-z]/.test(f)) r.latin.push(k + ':' + s);
      }
    }
    return r;
  });
  report.B1 = { keys: b1.keys, lines: b1.lines, bad: b1.short.concat(b1.long, b1.tok, b1.dup, b1.latin).slice(0, 6) };
  ok('B1 the line bank: 120+ situations, 2400+ lines; every situation has 20+; every line fits (24 / barks 12), carries its facts, no duplicates, no latin',
    b1.keys >= 120 && b1.lines >= 2400 && !b1.short.length && !b1.long.length && !b1.tok.length && !b1.dup.length && !b1.latin.length, JSON.stringify(report.B1));

  // ---- B2 every situation the game speaks about has a bank (the keys the code calls compSay / lnPick with)
  const b2 = await page.evaluate(() => {
    const LN = window.__ff.tune('LN');
    const need = ['join_rescue', 'join_reunion', 'join_reunion_m', 'rescue', 'stele', 'taunt', 'hpf', 'hp', 'mob', 'elite', 'smithx', 'smith', 'o_altar', 'o_stele', 'o_chest', 'o_fountainh', 'o_fountaina', 'o_torch', 'o_portal',
      'torcht', 'curse', 'dim', 'icpt', 'intr', 'zone', 'clean', 'torch', 'bind', 'mlight', 'plan_flank', 'plan_range', 'plan_swarm', 'plan_ring', 'plan_rest',
      'learn_dash', 'learn_melee', 'learn_ranged', 'learn_slot', 'learn_sword', 'learn_still', 'learn_callhow', 'call', 'callok', 'callx', 'bond5', 'bond15', 'idle1', 'idle2', 'idle3',
      'sec_fire', 'sec_spread', 'sec_wet', 'sec_bonk', 'sec_crack', 'sec_slam', 'sec_bowl', 'sec_reflect', 'fireout',
      'ev_legendary', 'ev_bosskill', 'ev_bossspawn', 'ev_survive', 'ev_jackpot', 'ev_triple3', 'ev_nohit', 'scout_fork', 'scout_boss',
      'brief_camp', 'brief_fork', 'brief_ruin', 'brief_vault', 'brief_shrine', 'brief_spring', 'brief_nest', 'brief_boss',
      'clear', 'streak', 'multi', 'firstkill', 'bighit', 'gear', 'descend', 'foe_goblin', 'foe_bat', 'foe_skeleton', 'foe_slime', 'foe_wraith',
      'nem', 'nemdown', 'classup', 'heal', 'buff', 'prop_pot', 'prop_crate', 'prop_barrel', 'prop_bones', 'prop_candle', 'prop_web', 'prop_puddle',
      'chat1', 'chat2', 'chat3', 'highfive', 'gift_gold', 'gift_heal', 'gift_ore', 'down', 'boss_half', 'slotready', 'tyr', 'tyr_hurt', 'nemb', 'gob', 'gobkill', 'alt_bw', 'alt_bl', 'alt_gw', 'alt_gl', 'perf', 'bonus', 'smithbuy', 'chestopen', 'torch_portal', 'torch_ambush', 'torch_curse', 'tf'];
    return need.filter(k => !LN[k] || LN[k].length < 20);
  });
  ok('B2 every situation the code speaks about (125 of them) has its bank', b2.length === 0, JSON.stringify(b2));

  // ---- B3 the shuffle bag: 20 draws from a 20-line bank = 20 different lines; 300 draws never the same line twice in a row
  const b3 = await page.evaluate(() => {
    const pick = window.__ff.tune('lnPick'); window.__ff.tune('lnReset()');
    const a = []; for (let i = 0; i < 20; i++) a.push(pick('icpt'));
    let rep = 0, prev = ''; for (let i = 0; i < 300; i++) { const s = pick('callx'); if (s === prev) rep++; prev = s; }
    return { distinct20: new Set(a).size, rep };
  });
  ok('B3 shuffle bag: 20 draws = 20 different lines; 300 draws, never the same line twice in a row', b3.distinct20 === 20 && b3.rep === 0, JSON.stringify(b3));

  // ---- B4 Korean particles follow the filled word
  const b4 = await page.evaluate(() => { const f = window.__ff.tune('lnFill'); return [f('{c}이 됐어! 멋지다', { c: '수호자' }), f('{c}이 됐어! 멋지다', { c: '검성' }), f('{m}을 쓰러뜨리자', { m: '뼈 도르' }), f('{m}을 쓰러뜨리자', { m: '잿불 그락' }), f('{m}이야, 조심해', { m: '서리 무르크' })]; });
  ok('B4 particles follow the word: 수호자가 / 검성이 / 도르를 / 그락을 / 무르크야', b4.join('|') === '수호자가 됐어! 멋지다|검성이 됐어! 멋지다|뼈 도르를 쓰러뜨리자|잿불 그락을 쓰러뜨리자|서리 무르크야, 조심해', JSON.stringify(b4));

  // ---- V1 in play, the same situation 20 times = 20 different lines, each with the fact (HP %)
  await page.evaluate(ARENA);
  const v1 = await page.evaluate(() => {
    const F = window.__ff, out = [];
    for (let i = 0; i < 20; i++) { F.tune('SAY.k = {}; SAY.tx = {}; SAY.lastK = ""; SAY.lastTx = ""; MSG.cur = null; MSG.q.length = 0; MSG.hist.length = 0'); F.tune('compSay')('hp', { p: 30 + i }, 'worry', 2); }
    return F.tune('SAY.log').filter(l => l.k === 'hp').map(l => l.s);
  });
  report.V1 = v1.slice(0, 5);
  ok('V1 the HP warning 20 times in play: 20 different lines, each saying its own % (30%…49%)', v1.length === 20 && new Set(v1.map(s => s.replace(/\d+%/, '#'))).size === 20 && v1.every((s, i) => s.indexOf((30 + i) + '%') >= 0), JSON.stringify(report.V1));

  // ---- R1 a room briefing a moment after its banner, from that room's bank
  await page.evaluate(ARENA);
  await T("LIFE.briefK = 'brief_vault'; LIFE.briefT = 2.2");
  await page.evaluate(stepq(150));
  const r1 = await page.evaluate(said('brief'));
  ok('R1 entering a room: a briefing for that kind of room (보물고 → one of its 20) ~2 s after the banner', r1.length === 1 && await inBank('brief_vault', r1[0]), JSON.stringify(r1));
  const r1b = await page.evaluate(() => { const F = window.__ff, LN = F.tune('LN'); return ['ruin', 'vault', 'shrine', 'spring', 'nest'].every(z => LN['brief_' + z] && LN['brief_' + z].length >= 20) && !!LN.brief_fork && !!LN.brief_boss; });
  ok('R1b every room kind (5 zones + fork + boss + camp) has its own briefing bank', r1b, '');

  // ---- F1 first sight of a kind of foe (once a run); F2 a slot drops five at once; F3 a streak of sword kills; F4 a big hit
  await page.evaluate(ARENA);
  await T("LIFE.seen = {}");
  await page.evaluate(() => { const F = window.__ff, H = F.H; const e = F.spawnEnemy(3, H.x + 60, H.y, 0); e.st = 1; e.spd = 0; e.cd = 99; e.hp = e.mhp = 1e6; });
  await page.evaluate(stepq(30));
  const f1 = await page.evaluate(said('foe_slime'));
  await page.evaluate(() => { for (const e of window.__ff.ENEMIES) e.on = false; });
  ok('F1 the first slime of the run: the keeper names it (one of 20)', f1.length === 1 && await inBank('foe_slime', f1[0]), JSON.stringify(f1));
  await page.evaluate(ARENA);
  const f2 = await page.evaluate(() => {
    const F = window.__ff, H = F.H; const es = []; for (let i = 0; i < 5; i++) { const e = F.spawnEnemy(0, H.x + 40 + i * 6, H.y, 0); e.st = 1; es.push(e); }
    F.tune('DSRC = 1'); for (const e of es) F.tune('killEnemy')(e); F.tune('DSRC = 2');
    for (let i = 0; i < 30; i++) { F.MSG.cur = null; F.MSG.q.length = 0; F.MSG.hist.length = 0; F.update(F.STEP); }
    return F.tune('SAY.log').filter(l => l.k === 'multi').map(l => l.s);
  });
  ok('F2 a slot spin drops 5 at once: "한 번에 5마리" kind of line (one of 20, with the count)', f2.length === 1 && /5마리|5,|5$|\b5/.test(f2[0]) && f2[0].indexOf('5') >= 0, JSON.stringify(f2));
  await page.evaluate(ARENA);
  const f3 = await page.evaluate(() => {
    const F = window.__ff, H = F.H; F.tune('DSRC = 0');
    for (let i = 0; i < 7; i++) { const e = F.spawnEnemy(0, H.x + 40, H.y, 0); e.st = 1; F.tune('killEnemy')(e); F.MSG.cur = null; F.MSG.q.length = 0; F.MSG.hist.length = 0; for (let j = 0; j < 12; j++) F.update(F.STEP); }
    F.tune('DSRC = 2');
    return F.tune('SAY.log').filter(l => l.k === 'streak').map(l => l.s);
  });
  ok('F3 six sword kills inside 3 s: a streak line (one of 20)', f3.length === 1 && await inBank('streak', f3[0]), JSON.stringify(f3));
  await page.evaluate(ARENA);
  const f4 = await page.evaluate(() => {
    const F = window.__ff, H = F.H; F.god(false); H.hp = H.mhp; H.iT = 0; H.dashT = 0;
    const e = F.spawnEnemy(0, H.x + 10, H.y, 0); F.tune('hurtHero')(H.mhp * 0.3, e); e.on = false; F.god(true);
    for (let i = 0; i < 4; i++) F.update(F.STEP);
    return { s: F.tune('SAY.log').filter(l => l.k === 'bighit').map(l => l.s), emo: F.tune('EMO.k') };
  });
  ok('F4 a hit for 30% of max HP: a "that hurt" line (one of 20) and a sweat drop over the keeper', f4.s.length === 1 && f4.emo === 'sweat', JSON.stringify(f4));

  // ---- G1 new gear (희귀): a line naming the grade; G2 a deeper floor: a line naming the floor; G3 class change; G4 nemesis named with the right particle
  await page.evaluate(ARENA);
  await T("gearEquip('w', 2, H.x, H.y).show()");   // R25: the card and the keeper's word come at the reveal (show)
  await page.evaluate(stepq(4));
  const g1 = await page.evaluate(said('gear'));
  ok('G1 new 희귀 gear: the keeper says the grade (one of 20)', g1.length === 1 && g1[0].indexOf('희귀') >= 0, JSON.stringify(g1));
  await page.evaluate(ARENA);
  await T('nextFloor()'); await T('LIFE.seen = { goblin: 1, bat: 1, skeleton: 1, slime: 1, wraith: 1 }');
  await page.evaluate(stepq(120));
  const g2 = (await page.evaluate(said('descend_fast'))).concat(await page.evaluate(said('rec_floor')));   // R24: floor 2 has its own line (a record on the first descent)
  await page.screenshot({ path: out + '/1_descend.png' }); await grab(page, 'descend');
  ok('G2 down to floor 2: a line naming 2층 (R24: descend_fast, or rec_floor on a new record) a moment after the banner', g2.length === 1 && g2[0].indexOf('2층') >= 0, JSON.stringify(g2));
  await page.evaluate(ARENA);
  await T("setClass('warden')"); await page.evaluate(stepq(3));
  const g3 = await page.evaluate(said('classup'));
  await T("setClass('wanderer')");
  ok('G3 class change to 수호자: a line with the title and the right particle (수호자가 / 수호자, never 수호자이)', g3.length === 1 && g3[0].indexOf('수호자') >= 0 && g3[0].indexOf('수호자이') < 0, JSON.stringify(g3));
  await page.evaluate(ARENA);
  await T("lifeNem({ nm: '서리 무르크' })"); await page.evaluate(stepq(100));
  const g4 = await page.evaluate(said('nem'));
  ok('G4 a nemesis steps out: the keeper names it (one of 20), particles right (무르크가/무르크야, never 무르크이)', g4.length === 1 && g4[0].indexOf('서리 무르크') >= 0 && g4[0].indexOf('무르크이') < 0 && g4[0].indexOf('무르크을') < 0, JSON.stringify(g4));

  // ---- H1 the high five: no foe near, dash through the keeper
  await page.evaluate(ARENA);
  const h1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, C = F.COMP; for (let i = 0; i < 90; i++) F.update(F.STEP);
    C.x = H.x + 12; C.y = H.y; H.lastDash = -9; F.tune('tryDash(1, 0)');
    let pop = false; for (let i = 0; i < 10; i++) { F.update(F.STEP); C.x = Math.max(C.x, H.x - 2); if (F.tune('NUMS').some(n => n.on !== false && n.s === '짝!')) pop = true; }
    return { hi5: F.tune('LIFE.hi5'), pop, s: F.tune('SAY.log').filter(l => l.k === 'highfive').map(l => l.s), emo: F.tune('EMO.k'), stat: F.stats().hi5 | 0 };
  });
  await page.waitForTimeout(150); await page.screenshot({ path: out + '/2_highfive.png' }); await grab(page, 'hi5');
  report.H1 = h1;
  ok('H1 dash through the keeper with no foe near: a high five ("짝!" on the field, a line from 20, a heart over the keeper, counted)', h1.hi5 === 1 && h1.pop && h1.s.length === 1 && h1.emo === 'heart' && h1.stat === 1, JSON.stringify(h1));
  const h2 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, C = F.COMP; const e = F.spawnEnemy(0, H.x + 40, H.y, 0); e.st = 1; e.spd = 0; e.cd = 99; e.hp = e.mhp = 1e6;
    F.tune('LIFE.hi5Cd = 0'); C.x = H.x + 12; C.y = H.y; H.lastDash = -9; F.tune('tryDash(1, 0)'); for (let i = 0; i < 10; i++) F.update(F.STEP);
    e.on = false; return F.tune('LIFE.hi5');
  });
  ok('H2 with a foe on the field the same dash is just a dash (no high five in a fight)', h2 === 1, JSON.stringify(h2));

  // ---- K1 the gift after a cleared room: real gold / HP / ore and a line with the amount
  await page.evaluate(ARENA);
  const k1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G; F.tune('LIFE.force = true');
    const r = [];
    for (let t = 0; t < 3; t++) {
      F.tune('LIFE.gifts = 0; SAY.k = {}; SAY.lastK = ""'); const g0 = G.gold, h0 = H.hp, o0 = G.oreRun | 0;
      F.tune('lifeClear()'); for (let i = 0; i < 170; i++) { F.MSG.cur = null; F.MSG.q.length = 0; F.MSG.hist.length = 0; F.update(F.STEP); }
      const L = F.tune('SAY.log').filter(l => /^gift_/.test(l.k)).pop();
      r.push({ k: L && L.k, s: L && L.s, gold: G.gold - g0, hp: Math.round(H.hp - h0), ore: (G.oreRun | 0) - o0 });
      F.tune('SAY.log.length = 0');
    }
    F.tune('LIFE.force = false');
    return r;
  });
  report.K1 = k1;
  ok('K1 after a cleared room the keeper brings a find: the line names the amount and the amount is really given (gold / HP / ore)',
    k1.every(x => x.k && x.s && ((x.k === 'gift_gold' && x.gold > 0 && x.s.indexOf(String(x.gold)) >= 0) || (x.k === 'gift_ore' && x.ore > 0 && x.s.indexOf(String(x.ore)) >= 0) || (x.k === 'gift_heal' && x.s.indexOf('체력') >= 0))), JSON.stringify(k1));

  // ---- C1 quiet-time chatter by depth; C2 a cleared room line
  await page.evaluate(ARENA);
  await T('LIFE.force = true; MSG.cur = null; MSG.q.length = 0; MSG.hist.length = 0'); await T('lifeClear()'); await T('LIFE.giftT = 0');
  await page.evaluate(stepq(1100));
  const c1 = await page.evaluate(() => ({ chat: window.__ff.tune('SAY.log').filter(l => l.k === 'chat').map(l => l.s), clear: window.__ff.tune('SAY.log').filter(l => l.k === 'clear').map(l => l.s) }));
  await T('LIFE.force = false');
  ok('C1 a cleared room: a "done" line, then a little quiet-time chatter from floor 1\'s bank', c1.clear.length === 1 && c1.chat.length === 1 && await inBank('chat1', c1.chat[0]) || (c1.chat.length === 1 && await inBank('chat1_b', c1.chat[0])), JSON.stringify(c1));

  // ---- P1 the room's things: breaking a pot draws a line from the pot bank (forced chance)
  await page.evaluate(ARENA);
  const p1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H; F.tune('LIFE.force = true');
    const room = F.tune('RT.rooms[RT.cur >= 0 ? RT.cur : RT.node].id'); const pot = F.tune('propAdd')('pot', H.x + 20, H.y - 3, room);
    H.atkAng = 0; F.tune('heroStrike()'); F.update(F.STEP); F.tune('LIFE.force = false');
    return { broke: pot.broke, s: F.tune('SAY.log').filter(l => l.k === 'prop_pot').map(l => l.s) };
  });
  ok('P1 a pot breaks: now and then the keeper remarks on it (one of 20 pot lines)', p1.broke && p1.s.length === 1, JSON.stringify(p1));

  // ---- E1 every line shows a gesture over the keeper (mood → icon); the idle routine plays its own
  await page.evaluate(ARENA);
  const e1 = await page.evaluate(() => {
    const F = window.__ff, r = {};
    for (const [m, k, w] of [['joy', 'heart', '기쁨'], ['worry', 'bang', '걱정'], ['calm', 'note', '차분'], ['cheer', 'star', '응원']]) { F.tune('SAY.lastK = ""; MSG.cur = null; MSG.q.length = 0; MSG.hist.length = 0; SAY.k = {}'); F.tune('compSay')('t_' + m, '시험 ' + w, m, 3); r[m] = F.tune('EMO.k') === k; }
    return r;
  });
  await page.waitForTimeout(100); await page.screenshot({ path: out + '/3_emote.png' }); await grab(page, 'emote');
  ok('E1 a line comes with a gesture over the keeper: joy ♥, worry !, calm ♪, cheer ★', e1.joy && e1.worry && e1.calm && e1.cheer, JSON.stringify(e1));
  const e2 = await page.evaluate(() => { const F = window.__ff, seen = new Set(); for (let i = 0; i < 60 * 16; i++) { F.update(F.STEP); if (F.tune('EMO.t') > 0) seen.add(F.tune('EMO.k')); } return [...seen]; });
  ok('E2 idle: the keeper sits and plays a small routine of gestures (♪, z, ?, ♥)', e2.length >= 3, JSON.stringify(e2));

  // ---- T1 the tyrant barks (and when it is hurt), the nemesis barks; T2 the tyrant at half: a line
  await page.evaluate(ARENA);
  const t1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G; const b = F.spawnEnemy(7, H.x + 80, H.y - 40, 0); b.st = 1; b.spd = 0; b.cd = 99; G.bossRef = b;
    const txt = new Set(); let half = [];
    for (let i = 0; i < 60 * 14; i++) { F.MSG.cur = null; F.MSG.q.length = 0; F.MSG.hist.length = 0; if (i === 300) b.hp = b.mhp * 0.45; F.update(F.STEP); for (const n of F.tune('NUMS')) if (n.on !== false && n.col === 'r' && n.t < 0.05 && n.s && typeof n.s === 'string') txt.add(n.s); }
    half = F.tune('SAY.log').filter(l => l.k === 'boss_ph2').map(l => l.s);   // R24: the tyrant's phase 2 line is the half-HP line now
    const LN = F.tune('LN'); b.on = false; G.bossRef = null;
    return { barks: [...txt].filter(s => LN.tyr.indexOf(s) >= 0 || LN.tyr_hurt.indexOf(s) >= 0), hurt: [...txt].some(s => LN.tyr_hurt.indexOf(s) >= 0), half };
  });
  report.T1 = t1;
  ok('T1 the tyrant barks over its head now and then (from 20 taunts, and from 20 "hurt" lines when it loses a chunk)', t1.barks.length >= 2 && t1.hurt, JSON.stringify(t1));
  ok('T2 the tyrant under half (its phase 2): the keeper says so once (R24 boss_ph2, one of 20)', t1.half.length === 1, JSON.stringify(t1.half));

  // ---- D1 the hero falls: the keeper's last line
  await page.evaluate(ARENA);
  const d1 = await page.evaluate(() => { const F = window.__ff, H = F.H; F.god(false); H.iT = 0; H.dashT = 0; H.hp = 5; const e = F.spawnEnemy(0, H.x + 10, H.y, 0); F.tune('KEEP.noIcpt = true; COMP.rescued = true; G.fateUsed = true'); F.tune('aiLowHp = function () { return false; }; tryFateIntervention = function () { return false; }'); F.tune('hurtHero')(999, e); return F.tune('SAY.log').filter(l => l.k === 'down').map(l => l.s); });
  ok('D1 the hero falls: the keeper\'s last line (one of 20)', d1.length === 1, JSON.stringify(d1));

  ok('L latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('L console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

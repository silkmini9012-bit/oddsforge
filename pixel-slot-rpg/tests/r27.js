// R27: permanent gear (336 named items), skills (40), the second class change (12 branches), a weaker start, the 영웅 tab,
// and the forge tab scrolls on a phone. 390x844 DPR 2. Screenshots -> screenshots/r27. Usage: node tests/r27.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r27');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const QUIET = `(function () {
  const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.curseForce('none');
  F.CLS.testAuto = false; F.start(true); F.setAutoSpin(false);
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  F.TF.q.length = 0; F.tfSkip();
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
})()`;
const FOE = (hp) => `(function () { const F = window.__ff, H = F.H; const e = F.spawnEnemy(0, H.x + 4, H.y, 0); e.st = 1; e.hp = e.mhp = ${hp}; return F.ENEMIES.indexOf(e); })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); window.__snd = []; });

  // ================= A) the catalog =================
  const cat = await page.evaluate(() => {
    const F = window.__ff, C = F.GEAR_CAT;
    const names = new Set(C.map(c => c.n)), bySlot = {}, byG = [0, 0, 0, 0, 0, 0];
    for (const c of C) { bySlot[c.sl] = (bySlot[c.sl] | 0) + 1; byG[c.g]++; }
    return { n: C.length, uniq: names.size, slots: F.GSLOTS.length, bySlot, byG, sk: F.SK_IDS.length, sets: F.GSETS.length, c2: Object.keys(F.CLS2_BY).length };
  });
  ok('A1 named items: R27 336 (7 slots × 6 grades × 8) grown to 576 by R30 (12 slots), every name different; 40 skills; 4 sets; 12 second classes', cat.n === 576 && cat.uniq === 576 && cat.slots === 12 && Object.values(cat.bySlot).every(v => v === 48) && cat.byG.every(v => v === 96) && cat.sk === 40 && cat.sets === 4 && cat.c2 === 12, JSON.stringify(cat));
  const roll = await page.evaluate(() => {
    const F = window.__ff, n = [0, 0, 0, 0, 0, 0], sub = [];
    for (let i = 0; i < 20000; i++) n[F.rollGearGrade(0)]++;
    for (let g = 0; g < 6; g++) { const it = F.gearMake(g); sub.push([it.s.length, !!it.k]); }
    const boss = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) boss[F.rollGearGrade(2)]++;
    return { p: n.map(x => +(x / 200).toFixed(2)), boss: boss.map(x => +(x / 200).toFixed(2)), sub };
  });
  ok('A2 drops are rare by grade (일반 ~55% … 영웅 ~4%, 전설 ~0.9%, 신화 ~0.1%); sub stats 0/1/1/2/3/4; a skill from 희귀', Math.abs(roll.p[0] - 55) < 2 && Math.abs(roll.p[3] - 4) < 0.8 && roll.p[4] < 1.6 && roll.p[5] < 0.4 && roll.boss[3] > roll.p[3] && JSON.stringify(roll.sub.map(x => x[0])) === '[0,1,1,2,3,4]' && roll.sub.map(x => x[1]).join() === 'false,false,true,true,true,true', JSON.stringify(roll));

  // ================= B) wearing, enhancing, dismantling =================
  const wear = await page.evaluate(() => {
    const F = window.__ff, m = F.meta(); m.souls = 1e6; m.stone = 5000;
    const w = F.invAdd(F.gearMake(3, 0)); w.s = []; w.k = ''; w.m = 1;
    const a0 = F.tune('heroDmgMult()'); F.gearCalc(); const before = F.GS().atk;
    F.gearWear(w.u); const after = F.GS().atk, main = F.gearMain(w);
    const r = []; for (let i = 0; i < 12; i++) r.push(F.gearEnhance(w.u, 0));   // a roll of 0 always succeeds
    const e12 = w.e, main12 = F.gearMain(w);
    const down = F.gearEnhance(w.u, 0.999);                                   // +12 fails -> +11
    const keep = (() => { const x = F.invAdd(F.gearMake(1, 1)); x.e = 5; return F.gearEnhance(x.u, 0.999) + ':' + x.e; })();   // +5 fails -> stays
    const st0 = m.stone; const junk = F.invAdd(F.gearMake(0, 2)); const got = F.gearDismantle(junk.u, true);
    const lockd = F.invAdd(F.gearMake(0, 2)); F.gearLock(lockd.u); const lk = F.gearDismantle(lockd.u, true);
    const worn = F.gearDismantle(w.u, true);
    return { before, after, main, e12, main12, down, eAfter: w.e, keep, got, stone: m.stone - st0, lk, worn, p: F.ENH_P };
  });
  ok('B1 wearing a weapon adds its main stat; enhancing +1..+15 (+6%/step), success falls (100% → 6%), a failure from +10 drops a step, below +10 it keeps; dismantle gives 강화석, never a locked or worn item',
    wear.before === 0 && Math.abs(wear.after - wear.main) < 0.01 && wear.e12 === 12 && Math.abs(wear.main12 / wear.main - 1.72 / 1) < 0.02 && wear.down === 'down' && wear.eAfter === 11 && wear.keep === 'fail:5' && wear.got === 1 && wear.lk === 0 && wear.worn === 0 && wear.p[0] === 1 && wear.p[14] === 0.06,
    JSON.stringify(wear));
  const cap = await page.evaluate(() => {
    const F = window.__ff, m = F.meta(); m.inv = []; m.eq = {}; F.gearCalc();
    for (let i = 0; i < 90; i++) F.invAdd(F.gearMake(i % 3));
    return { n: m.inv.length, stone: m.stone };
  });
  ok('B2 the bag holds 80; past that the weakest unworn, unlocked item melts into 강화석', cap.n === 80, JSON.stringify(cap));
  // stats reach the fight
  await page.evaluate(QUIET);
  const fight = await page.evaluate((FOE) => {
    const F = window.__ff, m = F.meta(), H = F.H; m.inv = []; m.eq = {};
    F.tune('window.__mr = Math.random; Math.random = function () { return 0.5; }');
    const hit = () => { const i = eval(FOE); const e = F.ENEMIES[i]; const h0 = e.hp; F.tune('H.strikeSw = false; H.atkAng = 0; heroStrike(false)'); const d = h0 - e.hp; e.on = false; return d; };
    F.gearCalc(); const d0 = hit(), hp0 = F.heroMaxHpBase(H.cls);
    const w = F.invAdd(F.gearMake(4, 0)); w.s = []; w.k = ''; w.m = 1; F.gearWear(w.u);
    const hl = F.invAdd(F.gearMake(4, 1)); hl.s = []; hl.k = ''; hl.m = 1; F.gearWear(hl.u);
    const ar = F.invAdd(F.gearMake(4, 2)); ar.s = []; ar.k = ''; ar.m = 1; F.gearWear(ar.u);
    const d1 = hit(), hp1 = F.heroMaxHpBase(H.cls);
    F.god(false); H.mhp = 1000; H.hp = 1000; H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('hurtHero(100, null)'); const taken = 1000 - H.hp; F.god(true);
    F.tune('Math.random = window.__mr');
    return { d0: Math.round(d0 * 10) / 10, d1: Math.round(d1 * 10) / 10, atk: F.gearMain(w), hp0, hp1, hpMain: F.gearMain(hl), dr: F.gearMain(ar), taken: Math.round(taken * 10) / 10 };
  }, FOE(1e7));
  ok('B3 worn gear reaches the fight: weapon 공격력 % on every swing, 투구 max HP, 갑옷 damage taken', Math.abs(fight.d1 / fight.d0 - (1 + fight.atk / 100)) < 0.02 && fight.hp1 - fight.hp0 === fight.hpMain && fight.taken > 0, JSON.stringify(fight));

  // ================= C) skills =================
  const sk = await page.evaluate((FOE) => {
    const F = window.__ff, m = F.meta(), H = F.H, o = {};
    m.inv = []; m.eq = {}; m.skills = {}; m.skEq = ['', '', '', '']; m.stats.bestWave = 0; m.prog.bossKills = 0; m.stats.deepest = 1;
    o.open = [0, 1, 2, 3].map(i => F.skSlotOpen(i));
    F.skBook('thorns'); o.auto = m.skEq[0];                                  // the first book fills the free slot
    F.skBook('regen'); o.slot2 = m.skEq[1];                                  // slot 2 still locked
    F.skBook('thorns'); o.xp = m.skills.thorns.xp;
    m.souls = 1000; o.up = F.skLevelUp('thorns'); o.lv = m.skills.thorns.lv; o.souls = m.souls;
    F.gearCalc(); o.gsk = F.GSK();
    // 가시 갑옷 2: a foe that hits you takes 60% back
    const i = eval(FOE); const e = F.ENEMIES[i]; const h0 = e.hp;
    F.god(false); H.mhp = 1000; H.hp = 1000; H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('hurtHero(100, ENEMIES[' + i + '])'); const taken = 1000 - H.hp; F.god(true);
    o.reflect = Math.round((h0 - e.hp) / taken * 100); e.on = false;
    // an item's own skill and a 4-piece set
    const ring = F.invAdd(F.gearMake(2, 5)); ring.k = 'vampire'; F.gearWear(ring.u);
    for (let s = 0; s < 4; s++) { const it = F.gearMake(3, s); it.c = s * 48 + 3 * 8 + 0; it.k = ''; F.invAdd(it); F.gearWear(it.u); }   // base i=0 -> 폭풍 set
    o.src = F.skSources(); o.gsk2 = F.GSK(); o.aspd = F.GS().aspd;
    return o;
  }, FOE(1e7));
  ok('C1 skill books: the first copy is learned and slotted, a copy is xp, level up costs books + souls; slots 2-4 open at wave 8 / a tyrant / floor 3', sk.open.join() === 'true,false,false,false' && sk.auto === 'thorns' && sk.slot2 === '' && sk.xp === 1 && sk.up === true && sk.lv === 2 && sk.souls === 880 && sk.gsk.thorns === 2, JSON.stringify(sk));
  ok('C2 skills fire in the fight (가시 갑옷 2 = 60% back); an item skill (희귀 = 1단계) and a 4-piece set (폭풍 4 = 천둥 일격 3, 2 = 공격 속도 +8%) join the list', Math.abs(sk.reflect - 60) <= 3 && sk.gsk2.vampire === 1 && sk.gsk2.thunder === 3 && sk.aspd >= 8 && !!sk.src.thunder && !!sk.src.vampire, JSON.stringify({ reflect: sk.reflect, gsk2: sk.gsk2, aspd: sk.aspd }));
  const fire = await page.evaluate((FOE) => {
    const F = window.__ff, H = F.H, m = F.meta(); m.inv = []; m.eq = {}; m.skills = {}; m.skEq = ['', '', '', ''];
    const o = {};
    const test = (id, lv, fn) => { F.tune('GSK = {}; SKR.cd = {}; SKR.n = {}'); F.tune('GSK.' + id + ' = ' + lv); try { fn(); } catch (e) { o[id] = 'ERR ' + e.message; return; } o[id] = F.SKR.n[id] | 0; };
    F.tune('window.__mr = Math.random; Math.random = function () { return 0.001; }');
    test('thunder', 3, () => { for (let k = 0; k < 5; k++) { const i = eval(FOE); F.tune('heroStrike(false)'); F.ENEMIES[i].on = false; } });
    test('flamekill', 3, () => { const i = eval(FOE); F.tune('damageEnemy(ENEMIES[' + i + '], 1e9, false, 0, 0, true)'); });
    test('dodge', 3, () => { F.god(false); H.iT = 0; H.shield = 0; H.guardT = 0; const hp = H.hp; F.tune('hurtHero(10, null)'); o.dodgeHp = H.hp === hp; F.god(true); });
    test('tripleheal', 2, () => F.tune('skTriple()'));
    test('guardian', 2, () => F.tune('skWave()'));
    test('dashshield', 2, () => F.tune('skDash()'));
    test('spinshield', 2, () => F.tune('skSpin()'));
    test('shockwave', 2, () => { const i = eval(FOE); F.tune('skTick(0.016)'); F.ENEMIES[i].on = false; });
    test('starfall', 2, () => { const i = eval(FOE); F.tune('skTick(0.016)'); F.ENEMIES[i].on = false; });
    test('phoenix', 2, () => { F.god(false); H.mhp = 100; H.hp = 1; H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true'); F.tune('hurtHero(500, null)'); o.phoenixHp = H.hp; F.god(true); });
    F.tune('Math.random = window.__mr; GSK = {}; gearCalc()');
    return o;
  }, FOE(1e7));
  ok('C3 triggered skills fire where they should (천둥 · 화염 폭발 · 그림자 걸음 · 행운의 치유 · 수호의 빛 · 대시 보호막 · 회전 방패 · 충격파 · 별똥별 · 불사조)',
    fire.thunder >= 1 && fire.flamekill === 1 && fire.dodge === 1 && fire.dodgeHp && fire.tripleheal === 1 && fire.guardian === 1 && fire.dashshield === 1 && fire.spinshield === 1 && fire.shockwave === 1 && fire.starfall === 1 && fire.phoenix === 1 && fire.phoenixHp === 20, JSON.stringify(fire));

  // ================= D) the second class change =================
  await page.evaluate(QUIET);
  const c2 = await page.evaluate(async () => {
    const F = window.__ff, H = F.H, G = F.G, o = {};
    F.tune('evolveTo("reaper")'); F.tfSkip();
    o.before = F.cls2Open ? (G.cls2Pend || false) : 'none';
    for (let k = 0; k < 400; k++) F.master2Add('kill');                      // 숙련 full, but wave 2 < 10
    o.early = G.cls2Pend;
    G.wave = 10; G.master2Full = false; F.master2Add('kill'); o.pend = G.cls2Pend;
    o.open = F.cls2Open(); o.state = G.state; o.opts = F.CLS.opts.slice(); o.tier = F.CLS.tier;
    await new Promise(r => setTimeout(r, 300));
    o.cards = document.querySelectorAll('#cls .cc').length; o.txt = document.getElementById('cls').innerText;
    return o;
  });
  await page.screenshot({ path: out + '/4_class2_choice.png' }); await grab(page, 'cls2');
  const c2b = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G, m = F.meta(); const st0 = m.stone | 0;
    document.querySelector('#cls [data-a=clspick][data-v="0"]').click();
    return { sub: H.sub, cls: H.cls, state: G.state, gsk: F.GSK(), vamp: F.GS().vamp, rec: m.cls2.vampire, stone: (m.stone | 0) - st0 };
  });
  ok('D1 after the first change 숙련 fills again; from wave 10 the room end offers the class\'s 3 branches (one screen, 3 cards); picking keeps the first class and adds the branch: its stats + its skill at 4; first reach = 강화석 +20',
    c2.early === false && c2.pend === true && c2.open === true && c2.state === 10 && c2.tier === 2 && c2.opts.join() === 'vampire,plague,lich' && c2.cards === 3 && /흡혈귀/.test(c2.txt) && c2b.sub === 'vampire' && c2b.cls === 'reaper' && c2b.state === 1 && c2b.gsk.vampire === 4 && c2b.vamp === 2 && c2b.rec === 1 && c2b.stone === 20,
    JSON.stringify({ c2: Object.assign({}, c2, { txt: c2.txt.slice(0, 80) }), c2b }));
  const all12 = await page.evaluate(() => { const F = window.__ff, r = []; for (const b in F.CLS2) for (const D of F.CLS2[b]) r.push(D.base + ':' + D.id + ':' + !!F.SKILLS[D.sk]); return r; });
  ok('D2 12 branches, 3 under each first class, each with a real skill', all12.length === 12 && all12.every(x => x.endsWith('true')) && new Set(all12.map(x => x.split(':')[0])).size === 4, all12.join(' '));

  // ================= E) balance: a weaker start, growth costs more; legacy = R26 =================
  const bal = await page.evaluate(() => {
    const F = window.__ff, m = F.meta(); m.inv = []; m.eq = {}; m.skills = {}; m.skEq = ['', '', '', '']; m.life = 0; m.ward = 0; m.blade = 1;
    F.gearCalc();
    const o = {};
    o.hpNew = F.heroMaxHpBase('wanderer'); o.basicNew = F.tune('basicMult()'); o.slotNew = F.tune('slotMul()');
    o.costNew = F.forge.options().filter(x => x.id === 'blade' || x.id === 'life').map(x => x.cost);
    F.legacy(true);
    o.hpOld = F.heroMaxHpBase('wanderer'); o.basicOld = F.tune('basicMult()'); o.slotOld = F.tune('slotMul()');
    o.costOld = F.forge.options().filter(x => x.id === 'blade' || x.id === 'life').map(x => x.cost);
    F.legacy(false);
    return o;
  });
  ok('E1 a weaker start (max HP 100 → 75, sword ×0.7 (R29.5: × BASIC_K 2.5/2.0), slot ×0.74) and growth costs ×2 (운명검 180 → 360, 생명 40 → 80); legacy(true) gives back the R26 numbers',
    bal.hpNew === 75 && bal.hpOld === 100 && Math.abs(bal.basicNew / bal.basicOld - 0.7 * 2.5 / 2.0) < 0.01 && Math.abs(bal.slotNew / bal.slotOld - 0.74) < 0.01 && bal.costNew.join() === '360,80' && bal.costOld.join() === '180,40', JSON.stringify(bal));
  const simF = fs.existsSync(path.join(out, 'sim.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'sim.json'))) : null;
  ok('E2 bot measure (tests/sim27.js, fresh save): the new start reaches fewer waves than R26 and has less HP left at wave 4', !!simF && simF.fresh.wave < simF.legacy.wave && simF.fresh.hpAtW4 < simF.legacy.hpAtW4, simF ? JSON.stringify(simF) : 'sim.json not written yet (run tests/sim27.js)');

  // ================= F) the run: drops, the bag after the run, the exit line =================
  await page.evaluate(QUIET);
  const run = await page.evaluate(async () => {
    const F = window.__ff, H = F.H, G = F.G, m = F.meta(); m.inv = []; m.eq = {}; F.gearCalc();
    const n0 = m.inv.length;
    F.gearDrop('boss', H.x, H.y, true); F.gearDrop('elite', H.x, H.y, true);
    G.wave = 9; const inRun = G.loot27.filter(x => x.t === 'gear').length;
    F.god(false); H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true; SKR.phoenix = true'); H.hp = 1; F.tune('hurtHero(99999, null)');
    const t0 = performance.now(); while (G.state !== 3 && performance.now() - t0 < 2000) await new Promise(r => setTimeout(r, 30));
    await new Promise(r => setTimeout(r, 400));
    return { inRun, bag: m.inv.length - n0, txt: document.getElementById('result').innerText, bossG: (G.loot27Done || []).filter(x => x.src === 'boss' && x.t === 'gear').map(x => x.it.g) };
  });
  await page.screenshot({ path: out + '/5_exit_loot.png' }); await grab(page, 'exit');
  ok('F1 gear found in a run goes into the bag at the end (+ 1 item from wave 4, +1 from wave 8); the tyrant\'s piece is 고급 or better; the exit screen says what you got', run.inRun === 2 && run.bag === 4 && run.bossG[0] >= 1 && /얻은 장비 4개/.test(run.txt), JSON.stringify(Object.assign({}, run, { txt: (run.txt.match(/얻은 장비[^\n]*/) || [''])[0] })));
  await page.click('#result [data-a=toforge]'); await page.waitForTimeout(250);

  // ================= G) the 영웅 tab + the forge tab scrolls =================
  await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.souls = 9000; m.stone = 300; for (let i = 0; i < 24; i++) F.invAdd(F.gearMake([0, 1, 2, 3, 4, 5][i % 6])); F.skBook('thunder'); F.skBook('guardian'); F.skBook('thunder'); F.uiDirty && 0; });
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#tb button')].map(b => b.innerText.trim()));
  await page.click('#tb button:nth-child(6)'); await page.waitForTimeout(250);
  await page.click('.htb button:nth-child(1)'); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/1_hero_equip.png' }); await grab(page, 'equip');
  await page.click('.htb button:nth-child(2)'); await page.waitForTimeout(150);
  await page.click('.ggrid .gcell'); await page.waitForTimeout(150);
  await page.click('.gbt [data-a=gwear]'); await page.waitForTimeout(150);
  const worn = await page.evaluate(() => Object.values(window.__ff.meta().eq).filter(Boolean).length);
  await page.screenshot({ path: out + '/2_hero_bag.png' }); await grab(page, 'bag');
  await page.click('.htb button:nth-child(3)'); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/3_hero_skills.png' }); await grab(page, 'skills');
  await page.click('.htb button:nth-child(4)'); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/6_hero_class_tree.png' }); await grab(page, 'tree');
  const tree = await page.evaluate(() => ({ t1: document.querySelectorAll('.cnode.t1').length, t2: document.querySelectorAll('.cnode.t2').length }));
  ok('G1 the 영웅 tab (before 숙적): 장비 / 가방 / 스킬 / 전직; wearing from the bag works; the tree shows 1 → 4 → 12', tabs.length === 7 && tabs[5] === '영웅' && tabs[6] === '숙적' && worn === 1 && tree.t1 === 4 && tree.t2 === 12, JSON.stringify({ tabs, worn, tree }));
  // real touch scrolling (CDP touch events) on the 강화 tab and the 영웅 tab
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (x, y0, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / 10 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
  };
  const scrollOf = () => page.evaluate(() => { const e = document.querySelector('#pg .tp'); return { top: Math.round(e.scrollTop), max: e.scrollHeight - e.clientHeight }; });
  await page.setViewportSize({ width: 390, height: 700 }); await page.evaluate(() => { window.__ff.meta().unl.chest = 2; window.__ff.uiDirty && 0; });   // a shorter phone (the reported screen: the 유물 상자 card cut off)
  await page.click('#tb button:nth-child(2)'); await page.waitForTimeout(250);
  const up0 = await scrollOf(); await swipe(200, 520, 160); const up1 = await scrollOf();
  await page.screenshot({ path: out + '/7_forge_scrolled.png' });
  await page.click('#tb button:nth-child(6)'); await page.waitForTimeout(250);
  const h0 = await scrollOf(); await swipe(200, 520, 160); const h1 = await scrollOf();
  ok('G2 a finger swipe scrolls the 강화 tab (the bottom cards were out of reach) and the 영웅 tab', up0.max > 40 && up0.top === 0 && up1.top >= Math.min(100, up0.max) && h0.max > 40 && h1.top >= Math.min(100, h0.max), JSON.stringify({ up0, up1, h0, h1 }));

  await page.setViewportSize({ width: 390, height: 844 });
  // save: added fields only, an old save loads
  const mig = await page.evaluate(() => {
    const F = window.__ff, m = JSON.parse(JSON.stringify(F.meta()));
    for (const k of ['inv', 'eq', 'stone', 'uid', 'gearSeen', 'skills', 'skEq', 'cls2']) delete m[k];
    m.souls = 1234; F.setMeta(m); F.gearCalc();
    return { souls: F.meta().souls, inv: Array.isArray(F.meta().inv), eq: typeof F.meta().eq, skEq: F.meta().skEq.length };
  });
  ok('G3 save: gear / skills / 2nd class are added fields; an older save loads with an empty bag and keeps its souls', mig.souls === 1234 && mig.inv && mig.eq === 'object' && mig.skEq === 4, JSON.stringify(mig));
  ok('G4 화면 문구 라틴 문자 0', latin.length === 0, latin.join(' | '));
  // ================= G6) the class cards open with nothing on top (R27-5: a wave clear banner sat over the title) =================
  const ov = {};
  for (const tier of [1, 2]) {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage(); await require('./_pre')(p2, { legacy: false });
    p2.on('pageerror', e => errs.push(e.message));
    await p2.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await p2.waitForFunction(() => window.__ff && window.__ff.META); await p2.waitForTimeout(400);
    ov['t' + tier] = await p2.evaluate(async (tier) => {
      const F = window.__ff, G = F.G; F.meta().tutDone = true; F.meta().explOff = true;
      F.start(true); await new Promise(r => setTimeout(r, 200)); if (F.EXPL.cur) F.explClose();
      if (tier === 2) { F.tune('evolveTo("reaper")'); F.tfSkip(); const w0 = G.wave; G.wave = 10; G.master2Full = false; for (let k = 0; k < 400; k++) F.master2Add('kill'); G.wave = w0; }
      else G.clsPend = true;
      const pend = tier === 2 ? G.cls2Pend : G.clsPend;
      for (let i = 0; i < 600 && G.state !== 10; i++) { if (F.EXPL.cur) F.explClose(); G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) e.on = false; F.tune('update(STEP_MS / 1000)'); }
      await new Promise(r => setTimeout(r, 350));
      const shown = (id) => { const e = document.getElementById(id); const cs = getComputedStyle(e), rc = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && rc.height > 0 && !!e.innerText.trim(); };
      const o = { pend, state: G.state, tier: F.CLS.tier, on: ['ban', 'toast', 'hint'].filter(shown), held: F.tune('MSG.q.map(m => m.d.s)') };
      document.querySelector('#cls [data-a=clspick][data-v="0"]').click();
      const seen = []; const t0 = performance.now();
      while (performance.now() - t0 < 4000) { const b = document.getElementById('ban'); if (b.classList.contains('on')) { const s = b.children[0].textContent; if (seen[seen.length - 1] !== s) seen.push(s); } await new Promise(r => setTimeout(r, 50)); }
      o.after = seen; return o;
    }, tier);
    if (tier === 2) await p2.screenshot({ path: out + '/8_class2_no_overlap.png' });
    await ctx2.close();
  }
  ok('G6 a room cleared with a class change pending (1st and 2nd): the cards open with no banner / toast / hint on top; the wave clear plays after the pick; the "숙련 가득" notice is dropped',
    [1, 2].every(t => { const o = ov['t' + t]; return o.pend && o.state === 10 && o.tier === t && o.on.length === 0 && o.after.some(s => /웨이브 클리어/.test(s)) && !o.held.some(s => /^숙련 가득/.test(s)); }), JSON.stringify(ov));
  ok('G5 no console errors (390×844 DPR 2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log('\nR27: ' + pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})();

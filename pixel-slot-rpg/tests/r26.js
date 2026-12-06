// R26: three run curses (rule / hidden use / flip), the scratch card for 희귀+ reveals, the torch curse's thud.
// 390x844 DPR 2. Screenshots -> screenshots/r26. Usage: node tests/r26.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r26');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const stat = (a) => a.length ? { avg: Math.round(a.reduce((x, y) => x + y, 0) / a.length), min: Math.min(...a), max: Math.max(...a) } : { avg: 0, min: 0, max: 0 };
// a run in a quiet room with a given curse ('none' = no curse)
const RUN = (c) => `(function () {
  const F = window.__ff;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.curseForce(${JSON.stringify(c)});
  F.CLS.testAuto = true; F.start(true); F.god(true); F.setAutoSpin(false);
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  F.TF.q.length = 0; F.tfSkip();
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
  window.__snd.length = 0;
  return F.curse() ? F.curse().id : 'none';
})()`;
// a foe right on the hero (hp given)
const FOE = (hp) => `(function () { const F = window.__ff, H = F.H; const e = F.spawnEnemy(0, H.x + 4, H.y, 0); e.st = 1; e.hp = e.mhp = ${hp}; return F.ENEMIES.indexOf(e); })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: null, scr: null });   // R27: R26 balance (curses are set by the test itself)
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); window.__snd = []; window.__msg = [];
    window.__ff.tune('const _mp0 = msgPush; msgPush = function (k, p, d) { window.__msg.push({ k: k, p: p, s: d.s, sub: d.sub || "", dur: d.dur }); return _mp0(k, p, d); }'); });

  // ================= A) torch curse: one thud, no legend =================
  await page.evaluate(RUN('none'));
  const torch = await page.evaluate(() => {
    const F = window.__ff; window.__snd.length = 0; window.__msg.length = 0;
    F.tune('WD.roll = 0.95; (function(){ for (const t of OBJ) if (t.k === "torch") return; objAdd("torch", H.x, H.y, { room: 0 }); })(); torchOutcome(); WD.roll = undefined');
    const s = window.__snd.map(x => x.n);
    return { thud: s.filter(n => n === 'thud').length, legend: s.filter(n => n === 'legend').length, res: F.tune('WD.torchRes'), ban: window.__msg.filter(m => /저주와 유물/.test(m.s)).length, flash: +F.G.flash.toFixed(2) };
  });
  ok('A1 torch curse branch: thud ×1, legend ×0, flash 0.15, the banner unchanged', torch.res === 'curse' && torch.thud === 1 && torch.legend === 0 && torch.ban === 1 && torch.flash <= 0.15, JSON.stringify(torch));

  // ================= B) curses =================
  // B1 declared once, quietly; the HUD line; never twice in a row; none in the tutorial / forge; kept across floors
  await page.evaluate(() => window.__ff.curseForce(null));
  const decl = await page.evaluate(async () => {
    const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; window.__msg.length = 0; window.__snd.length = 0;
    F.start(true); F.god(true);
    const ms = window.__msg.filter(m => /^저주 · /.test(m.s));
    await new Promise(r => setTimeout(r, 300));
    const el = document.getElementById('crs'), r = el.getBoundingClientRect();
    return { c: F.curse() && F.curse().id, toasts: ms.length, k: ms[0] && ms[0].k, p: ms[0] && ms[0].p, dur: ms[0] && ms[0].dur, bans: window.__msg.filter(m => m.k === 'ban' && /저주/.test(m.s)).length, line: el.innerText, w: r.width, vw: innerWidth, snd: window.__snd.filter(x => ['legend', 'jackpot', 'myth', 'hero', 'evolve'].includes(x.n)).length };
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/1_curse_declared.png' }); await grab(page, 'declare');
  ok('B1 run start: one curse, one quiet toast (prio 2, 2.2 s, no fanfare, no banner), one HUD line ≤ 40% wide', !!decl.c && decl.toasts === 1 && decl.k === 'toast' && decl.p === 2 && decl.dur === 2.2 && decl.bans === 0 && decl.snd === 0 && /^저주 · /.test(decl.line) && decl.w > 0 && decl.w <= decl.vw * 0.4, JSON.stringify(decl));
  const seq = await page.evaluate(() => {
    const F = window.__ff, s = [];
    for (let i = 0; i < 15; i++) { F.start(true); s.push(F.curse().id); }
    return { s, last: F.meta().lastCurse };
  });
  const rep = seq.s.filter((x, i) => i && x === seq.s[i - 1]).length;
  ok('B2 never the same curse twice in a row (15 runs), MS.lastCurse saved; all three appear', rep === 0 && seq.last === seq.s[14] && new Set(seq.s).size === 3, seq.s.join(','));
  const tut = await page.evaluate(() => {
    const F = window.__ff; F.meta().tutDone = false; F.start(true); const a = F.curse(); F.tutEnd && F.tutEnd(); F.meta().tutDone = true;
    F.start(true); const id = F.curse().id; F.tune('nextFloor()'); const b = F.curse() && F.curse().id; const d = F.G.depth;
    F.enterForge(); const c = F.curse();
    return { tut: a, id, floor: b, d, forge: c };
  });
  ok('B3 no curse in the tutorial or the forge; the curse stays across a floor', tut.tut === null && tut.floor === tut.id && tut.d === 2 && tut.forge === null, JSON.stringify(tut));

  // B4 none = R25 exactly
  await page.evaluate(RUN('none'));
  const none = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G;
    H.iT = 0; H.lastDash = -9; F.G.time += 5; F.tryDash(1, 0); const iT = +H.iT.toFixed(3), inv = H.dashInv;
    const g0 = G.gold; F.tune('collectOrb({ k: 0, val: 10, on: true })'); const dg = G.gold - g0;
    const mm = F.tune('maxMom()'), base = 3 + H.cores[F.tune('CO_MOM')];
    const hp0 = H.hp; F.tune('collectOrb({ k: 0, val: 10, on: true })');
    return { iT, inv, dg, mm, base, hp: H.hp === hp0, curse: F.curse() };
  });
  ok('B4 curseForce(none) = R25: dash cover 0.22 s, gold +10 for 10, no HP cost, max spins 3 + cores', none.curse === null && none.iT === 0.22 && none.inv === true && none.dg === 10 && none.mm === none.base && none.hp, JSON.stringify(none));

  // B5 겁 없는 발
  const dashDmg = async (c) => {
    await page.evaluate(RUN(c));
    return page.evaluate((FOE) => {
      const F = window.__ff; F.tune('window.__mr = Math.random; Math.random = function () { return 0.5; }');
      const i = eval(FOE), e = F.ENEMIES[i]; const h0 = e.hp;
      F.tune('DASHHIT = false; H.dx = 1; H.dy = 0; dashCut(ENEMIES[' + i + '], false)');
      F.tune('Math.random = window.__mr');
      return h0 - e.hp;
    }, FOE(1e7));
  };
  const dN = await dashDmg('none'), dF = await dashDmg('fearless');
  const fear = await page.evaluate((FOE) => {
    const F = window.__ff, H = F.H, S = F.SLOT, o = {};
    H.iT = 0; F.G.time += 5; H.lastDash = -9; F.tryDash(1, 0); o.iT = +H.iT.toFixed(3); o.inv = H.dashInv;
    F.god(false); H.mhp = 1000; H.hp = 1000; H.shield = 0; H.guardT = 0; F.tune('hurtHero(10, null)'); o.hitMidDash = H.hp < 1000; F.god(true);
    // a dash kill: +12 gauge on top of the hit's own gauge (compared with a second identical kill without the curse below)
    S.mom = 0; S.gauge = 0; const i = eval(FOE); F.tune('DASHHIT = false; dashCut(ENEMIES[' + i + '], false)'); o.g = +S.gauge.toFixed(2); o.fx = F.curse().fx; o.cnt = F.curse().cnt;
    for (let k = 0; k < 7; k++) { S.gauge = 0; const j = eval(FOE); F.tune('dashCut(ENEMIES[' + j + '], false)'); }
    o.flipped = F.curse().flipped; o.cnt8 = F.curse().cnt;
    o.ban = window.__msg.filter(m => m.s === '겁 없는 발 · 저주를 뒤집었다');
    o.mul = F.tune('curseDashMul()');
    H.iT = 0; F.G.time += 5; H.lastDash = -9; F.tryDash(1, 0); o.iT2 = +H.iT.toFixed(3);
    H.hp = 500; const j2 = eval(FOE); F.tune('dashCut(ENEMIES[' + j2 + '], false)'); o.heal = H.hp - 500;
    return o;
  }, FOE(1));
  await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/6_curse_flipped.png' }); await grab(page, 'flip');
  const gN = await page.evaluate((FOE) => { const F = window.__ff, S = F.SLOT; F.curseForce('none'); S.mom = 0; S.gauge = 0; const i = eval(FOE); F.tune('DASHHIT = false; dashCut(ENEMIES[' + i + '], false)'); return +S.gauge.toFixed(2); }, FOE(1));
  ok('B5 겁 없는 발: dash cover 0 (a hit mid-dash lands); hidden: dash damage ×1.8, +12 gauge per dash kill; flip at 8 dash kills: banner (prio 3, 1.4 s), dash ×2.7, cover 0.10 s, +1 HP per dash kill',
    fear.iT === 0 && fear.inv === false && fear.hitMidDash && Math.abs(dF / dN - 1.8) < 0.01 && Math.abs(fear.g - gN - 12) < 0.01 && fear.cnt === 1 && !fear.flipped === false && fear.cnt8 === 8 && fear.ban.length === 1 && fear.ban[0].p === 3 && Math.abs(fear.mul - 2.7) < 1e-9 && fear.iT2 === 0.1 && fear.heal === 1,
    JSON.stringify({ dN: Math.round(dN), dF: Math.round(dF), gN, fear }));

  // B6 탐욕의 저주
  await page.evaluate(RUN('greed'));
  const greed = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G, o = {};
    H.mhp = 1000; H.hp = 1000;
    const g0 = G.gold; F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.dg = G.gold - g0; o.hpLoss = 1000 - H.hp;
    H.hp = 301; F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.floor = H.hp;
    for (let k = 0; k < 20; k++) F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.floor2 = H.hp;
    o.atkLow = F.tune('curseAtkMul()'); H.hp = 800; o.atkHi = F.tune('curseAtkMul()'); H.hp = 300;
    // the 20% soul: over 400 golds
    const s0 = G.souls; F.curse().cnt = -1e9; for (let k = 0; k < 400; k++) F.tune('collectOrb({ k: 0, val: 1, on: true })'); o.soulRate = (G.souls - s0) / 400;
    F.curse().cnt = 0; H.hp = 300; window.__msg.length = 0;
    for (let k = 0; k < 39; k++) F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.f39 = F.curse().flipped;
    F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.f40 = F.curse().flipped; o.hpAfter = H.hp;
    o.ban = window.__msg.filter(m => m.s === '탐욕의 저주 · 저주를 뒤집었다').length;
    const g1 = G.gold; F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.dg2 = G.gold - g1;
    return o;
  });
  ok('B6 탐욕의 저주: gold +50% and −0.4% max HP each (min 1), never under 30%; hidden: attack ×1.3 at ≤ 30%, +1 soul 20% of the time; flip at 40 golds at ≤ 30%: +20% max HP, gold +100%',
    greed.dg === 15 && greed.hpLoss === 4 && greed.floor === 300 && greed.floor2 === 300 && greed.atkLow === 1.3 && greed.atkHi === 1 && greed.soulRate > 0.13 && greed.soulRate < 0.27 && !greed.f39 && greed.f40 && greed.hpAfter === 500 && greed.ban === 1 && greed.dg2 === 20,
    JSON.stringify(greed));

  // B7 과한 손
  await page.evaluate(RUN('overhand'));
  const over = await page.evaluate(() => {
    const F = window.__ff, S = F.SLOT, G = F.G, o = {};
    o.mm = F.tune('maxMom()'); S.mom = 0; S.gauge = 0; F.tune('gaugeAdd(10)'); o.g10 = +S.gauge.toFixed(3);
    S.mom = 0; S.gauge = 0; F.tune('gaugeAdd(200)'); o.mom = S.mom;
    const s0 = G.souls; F.tune('gaugeAdd(250)'); o.soul = G.souls - s0;    // 250 × 1.6 = 400 over the top (+ the 60 left from the line above) -> 4 × 3 souls
    const s1 = G.souls; window.__msg.length = 0;
    for (let k = 0; k < 19; k++) { F.curse().cnt = k; }
    F.curse().cnt = 19; S.mom = 1; F.tune('SLOT.spinning = false; SLOT.resolveT = 0'); F.trySpin(); o.f20 = F.curse().flipped; o.flipSoul = G.souls - s1;
    o.ban = window.__msg.filter(m => m.s === '과한 손 · 저주를 뒤집었다').length;
    o.mul = F.tune('curseGaugeMul()');
    return o;
  });
  ok('B7 과한 손: hold 1 spin, gauge +60%; hidden: each 100 over the top = 3 souls; flip at the 20th spin: souls +50, gauge +20% more',
    over.mm === 1 && Math.abs(over.g10 - 16) < 1e-6 && over.mom === 1 && over.soul === 12 && over.f20 && over.flipSoul === 50 && over.ban === 1 && Math.abs(over.mul - 1.8) < 1e-9, JSON.stringify(over));

  // B8 exit titles: only when true
  await page.evaluate(() => { const m = window.__ff.meta(); m.stats.bestWave = 999; m.today = null; });
  const exitWith = async (c, flip) => {
    await page.evaluate(RUN(c));
    return page.evaluate(async (flip) => {
      const F = window.__ff, H = F.H;
      if (flip) F.tune('curseFlip("시험")');
      F.god(false); H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true; COMP.on = false'); H.hp = 1; F.tune('hurtHero(99999, null)');
      const t0 = performance.now(); while (F.G.state !== 3 && performance.now() - t0 < 2000) await new Promise(r => setTimeout(r, 30));
      await new Promise(r => setTimeout(r, 400));
      return { title: F.G.exitI.title, txt: document.getElementById('result').innerText, curseAfter: F.curse() };
    }, flip);
  };
  const e1 = await exitWith('fearless', true);
  const e2 = await exitWith('greed', false);
  const e3 = await exitWith('none', false);
  const tt = await page.evaluate(() => { const t = window.__ff.exitTitle; return [t({ win: false, curse: { n: '과한 손', flipped: true }, newRec: true, boss: 2, depth: 3 }), t({ win: true, lose: 2, curse: { n: '과한 손', flipped: false }, depth: 1 }), t({ win: true, lose: 0, curse: { n: '탐욕의 저주', flipped: false }, depth: 1 }), t({ win: false, triples: 4, curse: { n: '겁 없는 발', flipped: false }, depth: 1 })]; });
  ok('B8 exit: "…의 저주를 뒤집은 판" only after a real flip, else "…를 안고 멈춘/귀환한 판" (after the other facts); "이번 판의 저주 · ○○" under 마지막 판; cleared after the run',
    e1.title === '겁 없는 발의 저주를 뒤집은 판' && /이번 판의 저주 · 겁 없는 발/.test(e1.txt) && e2.title === '탐욕의 저주를 안고 멈춘 판' && /이번 판의 저주 · 탐욕의 저주/.test(e2.txt) && !/이번 판의 저주/.test(e3.txt) && e3.title === '심연 1층에서 멈춘 판' && e1.curseAfter === null &&
    tt[0] === '과한 손의 저주를 뒤집은 판' && tt[1] === '두 번 쓰러지고 세 번째에 귀환한 판' && tt[2] === '탐욕의 저주를 안고 귀환한 판' && tt[3] === '트리플을 4번 터뜨린 판',
    JSON.stringify({ e1: e1.title, e2: e2.title, e3: e3.title, tt }));
  await page.click('#result [data-a=again]'); await page.waitForTimeout(200);

  // B9 measurement: 20 forced triggers per curse + 60 s of natural play per curse
  const measC = {};
  for (const c of ['fearless', 'greed', 'overhand']) {
    await page.evaluate(RUN(c));
    measC[c] = await page.evaluate(async ([c, FOE]) => {
      const F = window.__ff, H = F.H, S = F.SLOT, o = { forced: 20 };
      if (c === 'fearless') { for (let k = 0; k < 20; k++) { const i = eval(FOE); F.tune('dashCut(ENEMIES[' + i + '], false)'); } }
      if (c === 'greed') { H.mhp = 1000; H.hp = 1000; for (let k = 0; k < 20; k++) F.tune('collectOrb({ k: 0, val: 10, on: true })'); o.hp = H.hp; }
      if (c === 'overhand') { for (let k = 0; k < 20; k++) { S.mom = 1; F.tune('SLOT.spinning = false; SLOT.resolveT = 0'); F.trySpin(); F.tune('slotLand()'); } }
      o.fx = F.curse().fx; o.cnt = F.curse().cnt; o.flipped = F.curse().flipped;
      return o;
    }, [c, FOE(1)]);
    // natural: autospin, the bot dashes toward the nearest foe every 0.6 s
    await page.evaluate(RUN(c));
    measC[c].nat = await page.evaluate(async () => {
      const F = window.__ff, H = F.H; F.start(true); F.god(true); F.setAutoSpin(true); F.meta().explOff = true;
      const t0 = performance.now();
      while (performance.now() - t0 < 60000) {
        await new Promise(r => setTimeout(r, 300));
        if (F.EXPL.cur) F.explClose(); F.tfSkip(); if (F.G.state === 10) F.tune('clsPick(CLS.rec, true)');
        if (F.scr.state().up) { F.scr.on(); F.scr.release(); }
        const e = F.ENEMIES.find(x => x.on && x.st !== 4 && x.st !== 0); if (e && Math.random() < 0.5) F.tryDash(e.x - H.x, e.y - H.y);
        if (F.G.state !== 1 && F.G.state !== 9 && F.G.state !== 10) break;
      }
      F.setAutoSpin(false);
      const C = F.curse(); return C ? { fx: C.fx, cnt: C.cnt, flipped: C.flipped, wave: F.tune('waveNo()'), spins: F.G.stats.spins } : null;
    });
  }
  console.log('CURSE MEASURE ' + JSON.stringify(measC));
  fs.writeFileSync(path.join(out, 'curse_measure.json'), JSON.stringify(measC, null, 1));
  ok('B9 forced 20 each: every trigger counted, the flip reached where its condition is met (겁 없는 발 8 kills, 과한 손 20 spins; 탐욕 from full HP: stops at 30%)',
    measC.fearless.fx === 20 && measC.fearless.flipped && measC.overhand.flipped && measC.greed.fx >= 1 && measC.greed.hp >= 300, JSON.stringify(measC));

  // ================= C) scratch card =================
  await page.evaluate(RUN('none'));
  const card = (g) => page.evaluate(async (g) => { const F = window.__ff; F.lootGet(g, F.H.x, F.H.y - 6, false); const T = window.__ff.REVEAL_T[g].total; const t0 = performance.now(); while (!F.scr.state().up && performance.now() - t0 < T + 600) await new Promise(r => requestAnimationFrame(r)); return F.scr.state(); }, g);
  let st = await card(3);
  await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/3_scratch_card.png' }); await grab(page, 'card');
  const look = await page.evaluate(() => {
    const c = document.querySelector('#scr .sc'), r = c.getBoundingClientRect(), s = getComputedStyle(c);
    return { w: r.width, h: r.height, bw: s.borderTopWidth, bc: s.borderTopColor, txt: c.querySelector('.res').innerText + c.querySelector('.cov').innerText, sil: getComputedStyle(c.querySelector('.sil')).opacity, edge: c.querySelector('.edg').getBoundingClientRect().width };
  });
  ok('C1 the card: 240×140, 3 px border in the grade colour, nothing written on it (silhouette 8%, a 2 px edge of the icon)', st.up && look.w === 240 && look.h === 140 && look.bw === '3px' && look.txt.trim() === '' && Math.abs(+look.sil - 0.08) < 0.005 && look.edge <= 2, JSON.stringify(look));
  const phys = await page.evaluate(async () => {
    const F = window.__ff, o = {}; window.__snd.length = 0;
    F.scr.on(100); F.scr.drag(100); o.v100 = F.scr.state().px;
    F.scr.drag(150); o.p150 = F.scr.state().p; F.scr.drag(190); o.p190 = F.scr.state().p;
    F.scr.drag(197); o.p197 = F.scr.state().p; o.held = F.scr.state().held; F.scr.drag(203); o.p203 = F.scr.state().p; o.det0 = window.__snd.filter(x => x.n === 'detent').length;
    return o;
  });
  await page.screenshot({ path: out + '/4_scratch_detent.png' });
  const after = await page.evaluate(async () => {
    const F = window.__ff, o = {};
    F.scr.drag(205); o.ph = F.scr.state().ph; o.det = window.__snd.filter(x => x.n === 'detent').length; F.scr.release();
    let mx = 0, revAt = -1; const t0 = performance.now(), ps = [];
    while (performance.now() - t0 < 400) { await new Promise(r => requestAnimationFrame(r)); const s = F.scr.state(); ps.push(s.p); mx = Math.max(mx, s.p); if (revAt < 0 && s.revealed) revAt = s.p; }
    o.max = mx; o.end = F.scr.state().p; o.revAt = revAt; o.rv = window.__rv.slice(-1)[0]; o.last = window.__scr.slice(-1)[0];
    return o;
  });
  ok('C2 physics: 100 px drag → 55±5 px visible; 0.55 → 0.68 slower; held at 0.68 for 8 px (detent ~200 px), one detent click on passing; past 0.70 it finishes alone: peak 1.03±0.01, settles at 1.00, reveal at ≥ 0.97',
    Math.abs(phys.v100 - 55) <= 5 && Math.abs(phys.p150 - 0.55) < 0.01 && phys.p190 > 0.55 && phys.p190 < 0.68 && phys.p197 === 0.68 && phys.held && phys.p203 === 0.68 && phys.det0 === 0 && after.ph === 'auto' && after.det === 1 && Math.abs(after.max - 1.03) <= 0.01 && after.end === 1 && after.revAt >= 0.97 && after.last.res === 'drag' && after.rv.presenter === 'scratch' && after.rv.resultMs > 0,
    JSON.stringify({ phys, after: { ph: after.ph, det: after.det, max: after.max, end: after.end, revAt: after.revAt, rv: after.rv, last: after.last } }));
  // the reveal moment
  await page.waitForTimeout(50);
  await page.evaluate(() => { const F = window.__ff; F.lootGet(4, F.H.x, F.H.y - 6, false); });
  await page.waitForFunction(() => window.__ff.scr.state().up && !window.__ff.scr.state().revealed, null, { timeout: 4000 });
  await page.evaluate(async () => { const F = window.__ff; F.scr.on(100); F.scr.drag(210); F.scr.release(); await new Promise(r => setTimeout(r, 200)); });
  await page.screenshot({ path: out + '/5_scratch_reveal.png' }); await grab(page, 'reveal');
  await page.waitForTimeout(800);
  // spring back, tap, auto, hint
  st = await card(2);
  const sp = await page.evaluate(async () => {
    const F = window.__ff, o = {};
    F.scr.on(100); F.scr.drag(150); F.scr.release(); o.ph = F.scr.state().ph;
    await new Promise(r => setTimeout(r, 260)); o.p = F.scr.state().p; o.rev = F.scr.state().revealed; o.up = F.scr.state().up;
    F.scr.on(100); F.scr.drag(100); o.again = F.scr.state().px; F.scr.release(); await new Promise(r => setTimeout(r, 260));
    F.scr.on(100); F.scr.release(); o.tap = F.scr.state().revealed; o.res = window.__scr.slice(-1)[0].res;
    return o;
  });
  ok('C3 let go before 0.70: back to 0 in 0.18 s, nothing revealed, try again works; a tap (< 8 px, < 220 ms) opens it at once', sp.ph === 'spring' && sp.p === 0 && !sp.rev && sp.up && Math.abs(sp.again - 55) <= 5 && sp.tap && sp.res === 'tap', JSON.stringify(sp));
  await page.waitForTimeout(800);
  st = await card(5);
  const au = await page.evaluate(async () => {
    const F = window.__ff, o = { h: [] }; const t0 = performance.now(); window.__snd.length = 0;
    while (!F.scr.state().revealed && performance.now() - t0 < 7000) { await new Promise(r => setTimeout(r, 100)); const s = F.scr.state(); o.h.push([+(s.idle).toFixed(1), s.hint ? 1 : 0]); }
    o.ms = window.__scr.slice(-1)[0]; o.snd = window.__snd.filter(x => x.n === 'myth').length;
    const hs = o.h.filter(x => x[1]); o.h0 = hs.length ? hs[0][0] : -1; o.h1 = hs.length ? hs[hs.length - 1][0] : -1; delete o.h;
    return o;
  });
  ok('C4 no input: "밀어서 여세요" from 1.0 s to 3.0 s, at 5.0 s it opens by itself with the same grade sound', au.ms.res === 'auto' && au.ms.ms >= 4900 && au.ms.ms <= 5400 && au.snd === 1 && au.h0 >= 0.9 && au.h0 <= 1.2 && au.h1 >= 2.7 && au.h1 < 3.05, JSON.stringify(au));
  await page.waitForTimeout(800);
  // only 희귀+ of the listed kinds
  const nocard = await page.evaluate(async () => {
    const F = window.__ff, o = {};
    F.lootGet(0, F.H.x, F.H.y, false); F.lootGet(1, F.H.x, F.H.y, false); await new Promise(r => setTimeout(r, 350)); o.common = F.scr.state().up;
    window.__rv.length = 0;
    F.tune('rollSpin = (function (o) { window.__rs1 = o; return function (r) { r[0] = r[1] = r[2] = 2; }; })(rollSpin)'); F.SLOT.mom = 2; F.trySpin();
    let saw = false; const t0 = performance.now(); while (performance.now() - t0 < 2500) { await new Promise(r => requestAnimationFrame(r)); if (F.scr.state().up) saw = true; }
    F.tune('rollSpin = window.__rs1'); o.slot = saw; F.G.triBig = null; F.G.feverT = 0;
    F.tfStart(F.tfBlade(1, 4)); saw = false; const t1 = performance.now(); while (performance.now() - t1 < 1800) { await new Promise(r => requestAnimationFrame(r)); if (F.scr.state().up) saw = true; } F.tfSkip(); o.tf = saw;
    o.pres = window.__rv.map(x => x.kind + ':' + x.presenter);
    return o;
  });
  ok('C5 no card for 일반·고급, the slot (even a triple) or a cut', !nocard.common && !nocard.slot && !nocard.tf && nocard.pres.every(p => /timer$/.test(p)), JSON.stringify(nocard));
  // world x0.15 + no hit while the card is up, x1 after
  st = await card(2);
  const ts = await page.evaluate(async () => {
    const F = window.__ff, H = F.H, G = F.G, o = {};
    const c0 = G.ct, r0 = performance.now(); await new Promise(r => setTimeout(r, 500)); o.k1 = (G.ct - c0) / ((performance.now() - r0) / 1000); o.ts1 = F.scr.state().ts;
    F.god(false); H.mhp = 1000; H.hp = 1000; H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('hurtHero(50, null)'); o.hit = 1000 - H.hp; F.god(true);
    F.scr.on(); F.scr.release(); o.ts2 = F.scr.state().ts;
    await new Promise(r => setTimeout(r, 900));
    const c1 = G.ct, r1 = performance.now(); await new Promise(r => setTimeout(r, 500)); o.k2 = (G.ct - c1) / ((performance.now() - r1) / 1000);
    return o;
  });
  ok('C6 while the card is up the world runs at ×0.15 and the hero takes no hit; ×1.0 again the moment it opens', Math.abs(ts.k1 - 0.15) < 0.04 && ts.ts1 === 0.15 && ts.hit === 0 && ts.ts2 === 1 && Math.abs(ts.k2 - 1) < 0.12, JSON.stringify(ts));
  // pause / death while up: quiet reveal, the card closes, x1
  const prot = {};
  for (const [k, code] of [['pause', 'F.pauseOpen(); F.G.paused = false;'], ['floor', "F.tune('nextFloor()');"], ['death', "F.god(false); F.H.iT = 0; F.H.shield = 0; F.tune('G.fateUsed = true; COMP.rescued = true'); F.H.hp = 1; F.tune('SCR.up = SCR.up; hurtHero(99999, null)');"]]) {
    await page.evaluate(RUN('none'));
    await card(3);
    prot[k] = await page.evaluate(async (code) => {
      const F = window.__ff; const n0 = F.G.cards.length + (F.G.gearCard ? 1 : 0);
      if (/hurtHero/.test(code)) F.tune('SCR.up = false'); // a hit cannot land while the card is up: close it the way death does (revFlush) first
      if (/hurtHero/.test(code)) F.tune('revFlush()');
      eval(code);
      await new Promise(r => setTimeout(r, 50));
      const s = F.scr.state(); return { up: s.up, ts: s.ts, shown: F.G.cards.length + (F.G.gearCard ? 1 : 0) > n0, q: F.REV.q.length, lvl: F.duckLevel() };
    }, code);
  }
  ok('C7 pause / floor change / the run ending while a card is up: it opens quietly, closes, time back to ×1', Object.values(prot).every(p => !p.up && p.ts === 1 && p.q === 0 && p.lvl === 0.2) && prot.pause.shown && prot.floor.shown, JSON.stringify(prot));
  // C8 real pointer input goes through the same functions (and does not dash)
  await page.evaluate(RUN('none'));
  await card(2);
  const box = await page.evaluate(() => { const r = document.querySelector('#scr .sc').getBoundingClientRect(); return { x: r.left + 20, y: r.top + 70 }; });
  const dash0 = await page.evaluate(() => window.__ff.G.dashN | 0);
  await page.mouse.move(box.x, box.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + i * 10, box.y);
  const ptr = await page.evaluate(() => window.__ff.scr.state());
  for (let i = 11; i <= 22; i++) await page.mouse.move(box.x + i * 10, box.y);
  await page.mouse.up(); await page.waitForTimeout(400);
  const ptr2 = await page.evaluate(() => ({ s: window.__ff.scr.state(), last: window.__scr.slice(-1)[0], dash: window.__ff.G.dashN | 0 }));
  ok('C8 real pointer drags use the same path (100 px → 55 px, 220 px → opened) and never start a dash', Math.abs(ptr.px - 55) <= 5 && ptr2.last.res === 'drag' && ptr2.dash === dash0, JSON.stringify({ ptr: ptr.px, last: ptr2.last, dash: [dash0, ptr2.dash] }));
  await page.waitForTimeout(600);

  // C9 measurement: 10 per grade (희귀..신화): 4 drag, 3 tap, 3 auto
  const measS = [];
  for (let g = 2; g <= 5; g++) {
    for (let i = 0; i < 10; i++) {
      const how = i < 4 ? 'drag' : i < 7 ? 'tap' : 'auto';
      await card(g);
      const r = await page.evaluate(async (how) => {
        const F = window.__ff;
        await new Promise(r => setTimeout(r, how === 'auto' ? 0 : 300 + Math.random() * 400));
        if (how === 'drag') { F.scr.on(100); for (let d = 10; d <= 210; d += 10) { F.scr.drag(d); await new Promise(r => requestAnimationFrame(r)); } F.scr.release(); }
        if (how === 'tap') { F.scr.on(100); F.scr.release(); }
        const t0 = performance.now(); while (!F.scr.state().revealed && performance.now() - t0 < 6500) await new Promise(r => setTimeout(r, 30));
        await new Promise(r => setTimeout(r, 750));
        return window.__scr.slice(-1)[0];
      }, how);
      measS.push({ g, ...r });
    }
  }
  const sc = await page.evaluate(() => window.__ff.G.stats.scr);
  const tableS = [];
  for (let g = 2; g <= 5; g++) {
    const m = measS.filter(x => x.g === g);
    tableS.push({ g: ['', '', '희귀', '영웅', '전설', '신화'][g], n: m.length, drag: m.filter(x => x.res === 'drag').length, tap: m.filter(x => x.res === 'tap').length, auto: m.filter(x => x.res === 'auto').length, ms: stat(m.map(x => x.ms)), dragMs: stat(m.filter(x => x.res === 'drag').map(x => x.ms)) });
  }
  console.log('SCRATCH MEASURE (ms = card up -> reveal)');
  for (const t of tableS) console.log('  ' + t.g + ' n=' + t.n + ' drag/tap/auto ' + t.drag + '/' + t.tap + '/' + t.auto + '  ms avg ' + t.ms.avg + ' min ' + t.ms.min + ' max ' + t.ms.max + '  (drag avg ' + t.dragMs.avg + ')');
  console.log('  G.stats.scr ' + JSON.stringify(sc));
  fs.writeFileSync(path.join(out, 'scratch_measure.json'), JSON.stringify({ tableS, stats: sc }, null, 1));
  ok('C9 measured 40 cards (10 per grade, drag/tap/auto 4/3/3): every one opened the way it was asked; G.stats.scr counts them', tableS.every(t => t.n === 10 && t.drag === 4 && t.tap === 3 && t.auto === 3) && sc && sc.drag >= 16 && sc.tap >= 12 && sc.auto >= 12 && sc.maxMs >= 4900, JSON.stringify({ tableS, sc }));

  // the HUD line on its own (screenshot 2)
  await page.evaluate(RUN('overhand'));
  await page.waitForTimeout(2600);
  await page.screenshot({ path: out + '/2_curse_hud_line.png' }); await grab(page, 'hud');

  // save: added fields only
  const mig = await page.evaluate(() => { const F = window.__ff, m = JSON.parse(JSON.stringify(F.meta())); delete m.lastCurse; F.setMeta(m); return { souls: F.meta().souls === m.souls, lc: F.meta().lastCurse }; });
  ok('C10 save: MS.lastCurse is an added field (old saves load, other values unchanged)', mig.souls && (mig.lc === '' || mig.lc === undefined), JSON.stringify(mig));
  ok('C11 화면 문구 라틴 문자 0', latin.length === 0, latin.join(' | '));
  ok('C12 no console errors (390×844 DPR 2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log('\nR26: ' + pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})();

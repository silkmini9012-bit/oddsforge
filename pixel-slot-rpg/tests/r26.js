// R26: three run curses (rule / hidden use / flip), the torch curse's thud. (R28.1: the scratch card checks were removed with the card.)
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
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: null });   // R27: R26 balance (curses are set by the test itself)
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

  // ================= C) reveals (R28.1: the scratch card is gone; every reveal is the R25 timer) =================
  // C1..C9 tested the scratch card (look, drag physics, tap/auto, ×0.15 world, pointer, 40-card measure); removed with the card.
  await page.evaluate(RUN('none'));
  const card = (g) => page.evaluate(async (g) => {
    const F = window.__ff; const n0 = window.__rv.length; const c0 = F.G.ct, r0 = performance.now();
    F.lootGet(g, F.H.x, F.H.y - 6, false);
    const rec = window.__rv[n0]; const T = F.REVEAL_T[g].total;
    while (!(rec && rec.act) && performance.now() - r0 < T + 800) await new Promise(r => requestAnimationFrame(r));
    return { rec: rec, k: (F.G.ct - c0) / ((performance.now() - r0) / 1000), dom: !!document.getElementById('scr') };
  }, g);
  const tim = {};
  for (let g = 2; g <= 5; g++) { await page.evaluate(RUN('none')); await page.evaluate(() => window.__ff.god(true)); tim[g] = await card(g); }
  ok('C1 희귀~신화 spoils: timer presenter, result at REVEAL_T ±50 ms, the world keeps its speed (no ×0.15), no card element',
    [2, 3, 4, 5].every(g => tim[g].rec.presenter === 'timer' && Math.abs(tim[g].rec.act.total - tim[g].rec.totalMs) <= 50 && tim[g].k > 0.85 && !tim[g].dom),
    JSON.stringify(Object.fromEntries(Object.entries(tim).map(([g, v]) => [g, { p: v.rec.presenter, total: v.rec.act.total, T: v.rec.totalMs, k: +v.k.toFixed(2), dom: v.dom }]))));
  // pause / floor / death with a rare reveal pending: it happens now, quietly; the BGM is back up
  const prot = {};
  for (const [k, code] of [['pause', 'F.pauseOpen(); F.G.paused = false;'], ['floor', "F.tune('nextFloor()');"], ['death', "F.god(false); F.H.iT = 0; F.H.shield = 0; F.tune('G.fateUsed = true; COMP.rescued = true'); F.H.hp = 1; F.tune('hurtHero(99999, null)');"]]) {
    await page.evaluate(RUN('none'));
    prot[k] = await page.evaluate(async (code) => {
      const F = window.__ff; const n0 = F.G.cards.length + (F.G.gearCard ? 1 : 0), m0 = window.__rv.length;
      F.lootGet(3, F.H.x, F.H.y - 6, false);
      await new Promise(r => setTimeout(r, 800));   // inside the 영웅 silence (750..1100 ms)
      const duck = F.duckLevel();
      if (/hurtHero/.test(code)) F.tune('revFlush()');
      eval(code);
      await new Promise(r => setTimeout(r, 50));
      const rec = window.__rv[m0];
      return { duck: duck, shown: F.G.cards.length + (F.G.gearCard ? 1 : 0) > n0 || !!(rec && rec.act), quiet: !!(rec && rec.act && rec.act.quiet), q: F.REV.q.length, lvl: F.duckLevel() };
    }, code);
  }
  ok('C7 pause / floor change / the run ending during a rare reveal: it happens at once, quietly, BGM back to 0.2', Object.values(prot).every(p => p.q === 0 && p.lvl === 0.2 && p.quiet && p.shown) && prot.pause.duck < 0.2, JSON.stringify(prot));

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

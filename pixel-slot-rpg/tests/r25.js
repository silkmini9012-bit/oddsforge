// R25: silence before a rare reveal (BGM duck), honest reveal lengths (REVEAL_T via revealFx), a 2-second restart and the exit screen.
// 390x844 DPR 2. Screenshots -> screenshots/r25. Usage: node tests/r25.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r25');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
// the table as the directive gives it: duck ms, total ms band
const SPEC = [
  { duck: 0, lo: 0, hi: 150 }, { duck: 0, lo: 0, hi: 250 }, { duck: 300, lo: 600, hi: 800 },
  { duck: 350, lo: 1000, hi: 1200 }, { duck: 400, lo: 1400, hi: 1600 }, { duck: 500, lo: 1800, hi: 2000 },
];
const NAMES = ['일반', '고급', '희귀', '영웅', '전설', '신화'];
// a run in a quiet room: no foes, no first-time cards, no cuts
const QUIET = `(function () {
  const F = window.__ff;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.CLS.testAuto = true; F.start(true); F.god(true); F.setAutoSpin(false);
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  F.TF.q.length = 0; F.tfSkip();
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
  return true;
})()`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const stat = (a) => a.length ? { avg: Math.round(a.reduce((x, y) => x + y, 0) / a.length), min: Math.min(...a), max: Math.max(...a) } : { avg: 0, min: 0, max: 0 };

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
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });   // R28.1: the scratch card is gone; every reveal is the timer presenter (R25 contract)
  // every sound is logged with its time (the reveal sound must come after the silence)
  await page.evaluate(() => { const F = window.__ff; for (const k of ['revealFx', 'revFlush', 'REVEAL_T', 'REV', 'DUCK', 'duckStart', 'duckRelease', 'duckReset', 'duckLevel', 'setMute', 'Snd', 'exitTitle', 'todayRec']) window[k] = F[k]; window.__snd = []; try { F.sndInit(); } catch (e) { } });

  // ---------------- 1) revealFx returns the table ----------------
  const tab = await page.evaluate(() => {
    window.__rv.length = 0;
    const r = []; for (let g = 0; g < 6; g++) r.push(window.revealFx(g, 'probe', { quiet: true }));
    window.revFlush(); window.__rv.length = 0;
    return { r, T: window.REVEAL_T.map(x => ({ duck: x.duck, total: x.total })) };
  });
  const tabOk = tab.r.every((x, g) => x.duckMs === SPEC[g].duck && x.totalMs >= SPEC[g].lo && x.totalMs <= SPEC[g].hi && x.duckMs === tab.T[g].duck && x.totalMs === tab.T[g].total);
  ok('T1 revealFx(grade) returns {duckMs, totalMs} = REVEAL_T, and REVEAL_T matches the directive (정적 0/0/300/350/400/500 · 전체 ≤150/≤250/600~800/1000~1200/1400~1600/1800~2000)', tabOk, JSON.stringify(tab.r));

  // ---------------- 2) forced reveals, 10 per grade (spoils; 영웅+ also equip gear) ----------------
  await page.evaluate(QUIET);
  const meas = [];
  for (let g = 0; g < 6; g++) {
    for (let i = 0; i < 10; i++) {
      const r = await page.evaluate(async (g) => {
        const F = window.__ff, H = F.H; window.__rv.length = 0; window.__snd.length = 0;
        const mg0 = F.G.stats.lootMerged | 0;   // R28.1: from the 3rd 일반~희귀 card inside 1 s the card is the '전리품 ×n' toast
        if (g >= 3) F.G.gear = { w: -1, a: -1, n: 0 };
        F.lootGet(g, H.x, H.y - 6, false);
        const t0 = performance.now();
        // the result must not be on screen before the reveal: no new card / gear card yet (for 희귀+)
        const early = g >= 2 ? (F.G.cards.length > 0 || !!F.G.gearCard) : false;
        const T = window.REVEAL_T[g].total;
        await new Promise(r => setTimeout(r, T + 120));
        const rec = window.__rv.find(x => x.kind === 'loot');
        const dl = window.DUCK.log.slice(-2);
        const snd = window.__snd.filter(x => ['land', 'rare', 'hero', 'legend', 'myth'].includes(x.n));
        const res = { rec, early, shown: F.G.cards.length > 0 || !!F.G.gearCard || ((F.G.stats.lootMerged | 0) > mg0 && /^전리품 ×\d+$/.test(F.G.toast.s)), lvl: window.duckLevel(), dl, snd: snd.map(s => ({ n: s.n, dt: Math.round(s.t - t0) })) };
        F.G.cards.length = 0; F.G.gearCard = null; F.G.gearBeam = null;
        return res;
      }, g);
      meas.push({ g, ...r });
    }
  }
  const table = [];
  for (let g = 0; g < 6; g++) {
    const m = meas.filter(x => x.g === g && x.rec && x.rec.act);
    table.push({ g: NAMES[g], n: m.length, total: stat(m.map(x => x.rec.act.total)), duck: stat(m.map(x => x.rec.act.duck)) });
  }
  console.log('MEASURE (ms, 10 forced reveals per grade, trigger -> result on screen; duck = duckStart -> duckRelease)');
  for (const t of table) console.log('  ' + t.g + '  n=' + t.n + '  total avg ' + t.total.avg + ' min ' + t.total.min + ' max ' + t.total.max + '  |  duck avg ' + t.duck.avg + ' min ' + t.duck.min + ' max ' + t.duck.max);
  fs.writeFileSync(path.join(out, 'measure.json'), JSON.stringify(table, null, 1));
  const inBand = table.every((t, g) => t.n === 10 && t.total.max <= SPEC[g].hi && (g < 2 || t.total.min >= SPEC[g].lo) && (g < 2 ? t.duck.max === 0 : Math.abs(t.duck.avg - SPEC[g].duck) <= 40));
  ok('T2 measured: 10 per grade, every total inside its band, silence only for 희귀+ and as long as the table says (±40 ms)', inBand, JSON.stringify(table.map(t => [t.g, t.total.min, t.total.max, t.duck.avg])));
  const honest = meas.every(x => x.g < 2 || !x.early) && meas.every(x => x.shown);
  ok('T3 a 희귀+ result is not on screen before its reveal; every reveal shows its card (R28.1: or the merged \'전리품 ×n\' toast)', honest, JSON.stringify(meas.filter(x => (x.g >= 2 && x.early) || !x.shown).slice(0, 2)));
  const order = meas.filter(x => x.g >= 2).every(x => {
    const s = x.snd.filter(q => q.n === ['', '', 'rare', 'hero', 'legend', 'myth'][x.g]);
    return s.length === 1 && s[0].dt >= SPEC[x.g].lo - 40 && x.dl.length === 2 && x.dl[0].ev === 'start' && x.dl[1].ev === 'release' && x.lvl === 0.2;
  });
  const commonSnd = meas.filter(x => x.g < 2).every(x => x.snd.length === 1 && x.snd[0].n === 'land');
  ok('T4 order: [duck start] → silence → [grade sound + card, same frame] + [release]; one sound each; 일반/고급 one 0.07 s landing, no duck', order && commonSnd, JSON.stringify(meas.filter(x => x.g >= 2).slice(0, 1).map(x => [x.snd, x.dl])));
  // the gain node itself (when the audio context runs headless)
  const gain = await page.evaluate(async () => {
    const S = window.Snd; if (!S.music || !S.ctx || S.ctx.state !== 'running') return { na: true, state: S.ctx ? S.ctx.state : 'none' };
    window.duckStart(400); await new Promise(r => setTimeout(r, 150)); const low = S.music.gain.value;
    window.duckRelease(); await new Promise(r => setTimeout(r, 260)); const back = S.music.gain.value;
    return { low: +low.toFixed(3), back: +back.toFixed(3) };
  });
  ok('T5 BGM gain: ducked to 10% (0.02, never 0) and back to 0.2', gain.na ? true : (gain.low > 0 && gain.low <= 0.03 && Math.abs(gain.back - 0.2) < 0.01), JSON.stringify(gain));
  const nest = await page.evaluate(async () => {
    const D = window.DUCK; window.duckReset();
    window.duckStart(300); const u1 = D.until; window.duckStart(600); const u2 = D.until; window.duckStart(100); const u3 = D.until;
    const n = D.on && u2 > u1 && u3 === u2;
    window.duckRelease();
    // muted and released twice: safe
    window.setMute(true); window.duckStart(200); window.duckRelease(); window.duckRelease(); window.setMute(false);
    // a hold nobody releases lets go by itself
    window.duckStart(200); await new Promise(r => setTimeout(r, 600)); const self = !D.on && window.duckLevel() === 0.2;
    return { n, self };
  });
  ok('T6 nested duckStart keeps the longest hold; muted / double release safe; an unreleased hold lets go by itself', nest.n && nest.self, JSON.stringify(nest));

  // ---------------- 3) no ducked BGM left behind (every exit) ----------------
  const resid = {};
  const exits = {
    pause: 'F.pauseOpen(); F.G.paused = false;',
    floor: "F.tune('nextFloor()');",
    death: "F.god(false); F.H.iT = 0; F.H.shield = 0; F.H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true'); F.H.hp = 1; F.tune('hurtHero(99999, null)');",
    hidden: "Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden;",
    endrun: "F.tune('endRun(false)');",
    forge: 'F.enterForge();',
  };
  for (const k of Object.keys(exits)) {
    await page.evaluate(QUIET);
    resid[k] = await page.evaluate(async (code) => {
      const F = window.__ff, H = F.H;
      F.lootGet(5, H.x, H.y - 6, false);               // a 신화 reveal: silence from 1.4 s
      await new Promise(r => setTimeout(r, 1550));
      const mid = window.DUCK.on;
      eval(code);
      await new Promise(r => setTimeout(r, 80));
      const a = { mid, on: window.DUCK.on, lvl: window.duckLevel(), q: window.REV.q.length };
      await new Promise(r => setTimeout(r, 900));
      a.later = window.DUCK.on;
      return a;
    }, exits[k]);
  }
  const residOk = Object.values(resid).every(r => r.mid && !r.on && r.lvl === 0.2 && r.q === 0 && !r.later);
  ok('T7 duck residue 0: in the middle of a silence, pause / floor change / death / hidden tab / run end / forge all bring the BGM back to 0.2', residOk, JSON.stringify(resid));

  // ---------------- 4) the slot: triple 희귀, pair ≤ 0.25 s, plain ≤ 0.15 s; reel 3 lands only at its reveal ----------------
  await page.evaluate(QUIET);
  const slot = {};
  for (const [k, res] of [['plain', [0, 1, 5]], ['pair', [0, 0, 1]], ['pair2', [1, 2, 1]], ['triple', [2, 2, 2]]]) {
    slot[k] = await page.evaluate(async (res) => {
      const F = window.__ff; window.__rv.length = 0; window.__snd.length = 0;
      F.tune('window.__rs0 = window.__rs0 || rollSpin; rollSpin = function (r) { r[0] = ' + res[0] + '; r[1] = ' + res[1] + '; r[2] = ' + res[2] + '; }');
      F.SLOT.mom = 3; F.G.feverT = 0; F.G.slowT = 0; F.G.lootSlowT = 0;
      F.trySpin();
      let early = false, rec = null;
      const t0 = performance.now();
      while (performance.now() - t0 < 3000) {
        await new Promise(r => requestAnimationFrame(r));
        rec = window.__rv.find(x => /^slot/.test(x.kind));
        if (rec && !rec.act && F.SLOT.stopped[2]) early = true;
        if (rec && rec.act) break;
      }
      await new Promise(r => setTimeout(r, 150));
      F.tune('rollSpin = window.__rs0');
      const tri = window.__snd.filter(x => x.n === 'thud' || /^tri/.test(x.n)).length;
      F.G.triBig = null; F.G.feverT = 0; F.G.stormT = 0;
      return { kind: rec && rec.kind, g: rec && rec.grade, act: rec && rec.act, early, tri, sres: F.G.sres && F.G.sres.k };
    }, res);
  }
  const slotOk = slot.plain.g === 0 && slot.plain.act.total <= 150 && slot.pair.g === 1 && slot.pair.act.total <= 250 && slot.pair.act.duck === 0 && slot.pair2.g === 1 && slot.pair2.act.total <= 250 &&
    slot.triple.g === 2 && slot.triple.act.total >= 600 && slot.triple.act.total <= 800 && slot.triple.act.duck >= 260 && slot.triple.tri >= 2 && !slot.triple.early && !slot.pair.early && !slot.plain.early;
  ok('T8 slot (from the 2nd reel stop): plain ≤ 0.15 s, 2-reel pair (near miss) ≤ 0.25 s without silence, triple 0.6~0.8 s with 0.3 s silence, thud + arpeggio at the reveal; reel 3 never lands before its reveal', slotOk, JSON.stringify(slot));

  // ---------------- 5) cuts, chests, the event wheel go through revealFx too ----------------
  const other = await page.evaluate(async () => {
    const F = window.__ff; window.__rv.length = 0;
    F.tfStart(F.tfBlade(1, 4)); await new Promise(r => setTimeout(r, 1700)); F.tfSkip();
    F.tfStart(F.tfMythic({ n: '시험', d: '시험', col: 0, id: 'x' })); await new Promise(r => setTimeout(r, 2100)); F.tfSkip();
    F.tune('chestOpen(OBJ.find(function (o) { return o.k === "chest"; }) || { x: H.x, y: H.y })');
    await new Promise(r => setTimeout(r, 1700));
    return window.__rv.map(x => ({ k: x.kind, g: x.grade, t: x.act && x.act.total, d: x.act && x.act.duck }));
  });
  const blade = other.find(x => x.k === 'tf_blade'), myth = other.find(x => x.k === 'tf_mythic'), wch = other.find(x => x.k === 'wchest');
  ok('T9 운명검 4단계 cut = 전설 (1.4~1.6 s, silence 0.4 s), 신화 융합 cut = 신화 (1.8~2.0 s, 0.5 s), the field chest tells its grade through revealFx',
    blade && blade.g === 4 && blade.t >= 1400 && blade.t <= 1600 && blade.d >= 360 && myth && myth.g === 5 && myth.t >= 1800 && myth.t <= 2000 && myth.d >= 460 && wch && wch.t <= [150, 250, 800, 1200, 1600][wch.g], JSON.stringify(other));

  // ---------------- 6) invariants over everything recorded in a stretch of real play ----------------
  const play = await page.evaluate(async () => {
    const F = window.__ff; F.meta().explOff = true; F.start(); F.god(true); F.setAutoSpin(true); window.__rv.length = 0;
    const t0 = performance.now(); F.G.turbo = 1;
    while (performance.now() - t0 < 20000) { await new Promise(r => setTimeout(r, 100)); F.SLOT.mom = Math.max(F.SLOT.mom, 2); if (F.EXPL.cur) F.explClose(); F.tfSkip(); if (F.G.state === 10) F.tune('clsPick(CLS.rec, true)'); }
    F.setAutoSpin(false);
    return window.__rv.filter(x => x.act).map(x => ({ k: x.kind, g: x.grade, t: x.act.total, d: x.act.duck, q: x.act.quiet }));
  });
  const all = play.concat(meas.map(x => ({ k: 'loot', g: x.g, t: x.rec.act.total, d: x.rec.act.duck })));
  const real = all.filter(x => !x.q);
  const v1 = real.filter(x => x.t > 500 && x.g < 2).length, v2 = real.filter(x => x.g < 2 && x.t > 250).length, v3 = real.filter(x => x.d > 0 && x.g < 2).length;
  const pairs = real.filter(x => x.k === 'slot2'), v4 = pairs.filter(x => x.t > 250).length;
  ok('T10 invariants over ' + real.length + ' reveals (' + play.length + ' from 20 s of real play): >0.5 s only for 희귀+ (' + v1 + '), 일반·고급 over 0.25 s (' + v2 + '), silence on a common result (' + v3 + '), pairs over 0.25 s (' + v4 + '/' + pairs.length + ')',
    v1 === 0 && v2 === 0 && v3 === 0 && v4 === 0 && play.length >= 5, JSON.stringify(play.slice(0, 6)));

  // ---------------- 7) reveal screenshots: 일반 (a spoil card) and 전설 (the gear card) ----------------
  await page.evaluate(QUIET);
  await page.evaluate(async () => { const F = window.__ff; F.lootGet(0, F.H.x, F.H.y - 6, false); await new Promise(r => setTimeout(r, 160)); });
  await page.screenshot({ path: out + '/1_reveal_common.png' }); await grab(page, 'common');
  await page.evaluate(async () => { const F = window.__ff; F.G.cards.length = 0; F.G.gear = { w: -1, a: -1, n: 0 }; F.lootGet(4, F.H.x, F.H.y - 6, false); await new Promise(r => setTimeout(r, 1650)); });
  await page.screenshot({ path: out + '/2_reveal_legend.png' }); await grab(page, 'legend');

  // ---------------- 8) death -> exit screen -> next run, measured ----------------
  await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.today = null; m.stats.bestWave = 999; });
  await page.evaluate(QUIET);
  const dz = await page.evaluate(async () => {
    const F = window.__ff, H = F.H;
    F.god(false); H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true; COMP.on = false'); H.hp = 1;
    const t0 = performance.now(); F.tune('hurtHero(99999, null)');
    const dead = H.st === 4 || H.hp <= 0;
    let tShow = 0, tIn = 0, tRun = 0;
    const res = document.getElementById('result');
    while (performance.now() - t0 < 4000) {
      await new Promise(r => requestAnimationFrame(r));
      const now = performance.now();
      if (!tShow && res.classList.contains('on') && res.querySelector('[data-a=again]')) tShow = now - t0;
      if (tShow && !tIn) { const s0 = F.G.state; res.querySelector('[data-a=again]').click(); if (F.G.state !== s0) { tIn = now - t0; } }
      if (tIn && F.G.state === 1) { tRun = now - t0; break; }
    }
    return { dead, tShow: Math.round(tShow), tIn: Math.round(tIn), tRun: Math.round(tRun), st: F.G.state };
  });
  ok('T11 death → exit screen ≤ 0.35 s (' + dz.tShow + ' ms), button takes input ≤ 0.5 s (' + dz.tIn + ' ms), new run ≤ 0.3 s after the press, total ≤ 2.0 s (' + dz.tRun + ' ms); no confirm',
    dz.dead && dz.tShow > 0 && dz.tShow <= 350 && dz.tIn > 0 && dz.tIn <= 500 && dz.tRun > 0 && dz.tRun - dz.tIn <= 300 && dz.tRun <= 2000 && dz.st === 1, JSON.stringify(dz));

  // a second death for the screenshot (today's count goes up by one)
  await page.evaluate(QUIET);
  await page.evaluate(() => { const F = window.__ff, H = F.H; F.tune('G.depth = 2; G.wave = 5; G.stats.triples = 1'); F.god(false); H.iT = 0; H.shield = 0; H.guardT = 0; F.tune('G.fateUsed = true; COMP.rescued = true; COMP.on = false'); H.hp = 1; F.tune('hurtHero(99999, null)'); });
  await page.waitForFunction(() => window.__ff.G.state === 3 && document.getElementById('result').classList.contains('on'));
  await page.waitForTimeout(700);
  const ex1 = await page.evaluate(() => {
    const F = window.__ff, X = F.G.exitI, r = document.getElementById('result');
    const bs = [...r.querySelectorAll('.exb2 .btn')].map(b => { const q = b.getBoundingClientRect(), s = getComputedStyle(b); return { t: b.innerText, a: b.dataset.a, w: Math.round(q.width * 10) / 10, h: Math.round(q.height * 10) / 10, y: Math.round(q.top), fs: s.fontSize, fw: s.fontWeight, bd: s.border, br: s.borderRadius, bg: s.backgroundImage + s.backgroundColor, c: s.color, vis: q.bottom <= innerHeight }; });
    return { X, txt: r.innerText, bs, wPanel: r.querySelector('.exb2').getBoundingClientRect().width };
  });
  await page.screenshot({ path: out + '/3_exit_death.png' }); await grab(page, 'exit_death');
  const b0 = ex1.bs[0] || {}, b1 = ex1.bs[1] || {};
  const same = ex1.bs.length === 2 && b0.w === b1.w && b0.h === b1.h && b0.h >= 44 && b0.y === b1.y && b0.fs === b1.fs && b0.fw === b1.fw && b0.bd === b1.bd && b0.br === b1.br && b0.bg === b1.bg && b0.c === b1.c && b0.vis && b1.vis && b0.w * 2 >= ex1.wPanel * 0.9;
  ok('T12 two buttons side by side, 50:50, same height (≥ 44 px), same font / weight / border / corner / colours; only the words differ: [다음 판] [여기까지]', same && b0.t === '다음 판' && b1.t === '여기까지' && b0.a === 'again' && b1.a === 'toforge', JSON.stringify(ex1.bs));
  const facts = ex1.X && ex1.X.n === 2 && /오늘\s*2번째 판/.test(ex1.txt) && /마지막 판/.test(ex1.txt) && /심연 2층 · 17웨이브/.test(ex1.txt) && /여기서 멈춰도 좋은 지점/.test(ex1.txt);
  ok('T13 exit screen: 오늘 n번째 판 (counted per run, today), 마지막 판 + its title, 심연 n층 · m웨이브, one calm line', facts, JSON.stringify({ X: ex1.X, txt: ex1.txt.slice(0, 160) }));
  // titles say only what happened
  const tt = await page.evaluate(() => {
    const t = window.exitTitle, X = window.__ff.G.exitI;
    return {
      live: X.title, liveF: X.f,
      a: t({ win: true, lose: 3, newRec: true, boss: 1, depth: 1 }), b: t({ win: false, newRec: true, boss: 2, depth: 3 }), c: t({ win: false, boss: 3, depth: 4 }),
      d: t({ win: false, boss: 0, mythic: true, depth: 1 }), e: t({ win: false, boss: 0, triples: 5, depth: 1 }), f: t({ win: false, boss: 0, depth: 1 }), g: t({ win: true, lose: 0, boss: 1, depth: 1 }), h: t({ win: false, boss: 2, depth: 3 }),
    };
  });
  const tOk = tt.a === '세 번 쓰러지고 네 번째에 귀환한 판' && tt.b === '최고 기록을 세운 판' && tt.c === '폭군 셋을 넘긴 판' && tt.d === '신화 융합을 이룬 판' && tt.e === '트리플을 5번 터뜨린 판' && tt.f === '심연 1층에서 멈춘 판' && tt.g === '폭군 하나를 넘긴 판' && tt.h === '폭군 둘을 넘긴 판' &&
    tt.live === '폭군 하나를 넘긴 판' && tt.liveF.boss === 1 && tt.liveF.depth === 2;
  ok('T14 the title is a fact of the run (6 templates; this run: depth 2 = one tyrant beaten → "폭군 하나를 넘긴 판")', tOk, JSON.stringify(tt));
  // 여기까지 -> the forge, at once
  await page.click('#result [data-a=toforge]'); await page.waitForTimeout(150);
  const fg = await page.evaluate(() => ({ st: window.__ff.G.state, dlg: !!document.querySelector('.ov.on .confirm') }));
  ok('T15 [여기까지] = straight to the forge, no confirm and nothing to hold you', fg.st === 5 && !fg.dlg, JSON.stringify(fg));

  // ---------------- 9) the return (victory) gets the same exit screen ----------------
  await page.evaluate(QUIET);
  const win = await page.evaluate(async () => {
    const F = window.__ff; F.tune('G.depth = 1; G.wave = 12; G.souls = 50; G.state = ST_DECIDE; G.dec = { bank: 55, keep: 18 }');
    const t0 = performance.now(); F.doExtract();
    let tShow = 0; const res = document.getElementById('result');
    while (performance.now() - t0 < 1500) { await new Promise(r => requestAnimationFrame(r)); if (res.classList.contains('on') && res.querySelector('.exb2')) { tShow = performance.now() - t0; break; } }
    await new Promise(r => setTimeout(r, 600));
    return { tShow: Math.round(tShow), txt: res.innerText, X: F.G.exitI, btn: [...res.querySelectorAll('.exb2 .btn')].map(b => b.innerText) };
  });
  await page.screenshot({ path: out + '/4_exit_return.png' }); await grab(page, 'exit_return');
  ok('T16 return (귀환) shows the same exit screen within 0.35 s: today count, title from facts, the two equal buttons', win.tShow > 0 && win.tShow <= 350 && /귀환/.test(win.txt) && /오늘\s*3번째 판/.test(win.txt) && win.btn.join('|') === '다음 판|여기까지' && /판$/.test(win.X.title) && win.X.f.win, JSON.stringify({ t: win.tShow, X: win.X }));
  await page.click('#result [data-a=again]'); await page.waitForTimeout(200);
  ok('T17 [다음 판] = a new run at once', await page.evaluate(() => window.__ff.G.state === 1), '');

  // ---------------- 10) save: an added field only ----------------
  const mig = await page.evaluate(() => {
    const F = window.__ff, m = JSON.parse(JSON.stringify(F.meta())); delete m.today;
    F.setMeta(m); const a = F.meta().souls === m.souls && F.meta().stats.runs === m.stats.runs;
    const T = window.todayRec(); return { a, t: JSON.stringify(T) };
  });
  ok('T18 save: MS.today is added (old saves start at 0), nothing else changes', mig.a && /"n":0/.test(mig.t), JSON.stringify(mig));

  ok('T19 화면 문구 라틴 문자 0 (reveals, both exit screens)', latin.length === 0, latin.join(' | '));
  ok('T20 no console errors (390×844 DPR 2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log('\nR25: ' + pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})();

// R20: growth that is not a number. 간발 회피 (a fresh lone dash that covers a blow), 문양 조합 (three different
// symbols = one of ten named combos, discovered into the codex), 실력 기록 at the run's end. Also: no edge streak on
// a dash. 390x844 DPR 2. Screenshots -> screenshots/r20. Usage: node tests/r20.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r20');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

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
  await page.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.G.spinAt = 1e9; });
  await page.waitForTimeout(300);

  // a blow from a fresh foe at `after` seconds after a dash (chain = dash twice)
  const blow = (after, chain) => page.evaluate(([after, chain]) => {
    const F = window.__ff, G = F.G, H = F.H;
    for (const e of F.ENEMIES) e.on = false;
    H.iT = 0; H.shield = 0; H.guardT = 0; H.hp = H.mhp; G.perfCd = 0; H.lastDash = -9; G.slowT = 0; H.dashT = 0;
    F.tune('tryDash')(1, 0); if (chain) { for (let i = 0; i < 12; i++) F.update(F.STEP); F.tune('tryDash')(-1, 0); }
    let t = 0; while (t < after - 1e-6) { F.update(F.STEP); t += F.STEP; }
    const e = F.tune('spawnEnemy')(0, H.x + 14, H.y, 0); e.st = 1;   // after the wait: it must not land its own blow first
    const n0 = G.perfN | 0, g0 = F.SLOT.gauge + F.SLOT.mom * 100, hp0 = H.hp;
    F.tune('hurtHero')(10, e);
    const r = { perf: (G.perfN | 0) - n0, hpLost: Math.round(hp0 - H.hp), slow: +G.slowT.toFixed(2), strike: H.strikeT > 0, gauge: Math.round(F.SLOT.gauge + F.SLOT.mom * 100 - g0) };
    e.on = false; H.iT = 0; H.dashT = 0; return r;
  }, [after, !!chain]);

  // ---- P1: a blow right after a lone dash = 간발 ----
  const p1 = await blow(0.05);
  report.P1 = p1;
  ok('P1 a blow 0.05 s after a lone dash = "간발!": no damage, 0.4 s slow motion, the next swing is a strike, slot gauge +25', p1.perf === 1 && p1.hpLost === 0 && p1.slow >= 0.3 && p1.strike && p1.gauge >= 24, JSON.stringify(p1));
  await page.evaluate(() => { const F = window.__ff; F.G.perfCd = 0; F.tune('perfCheck')({ def: {} }); });
  await page.waitForTimeout(80);
  await page.screenshot({ path: out + '/1_perfect_dodge.png' }); await grab(page, 'perfect');

  // ---- P2: chained dash = no cover = no 간발, and it hurts ----
  const p2 = await blow(0.05, true);
  report.P2 = p2;
  ok('P2 a chained dash (twice within 0.8 s) has no cover: no 간발, the blow lands (mashing dash is not a skill)', p2.perf === 0 && p2.hpLost > 0, JSON.stringify(p2));

  // ---- P3: too late: the dash is over -> hurt, no 간발 ----
  const p3 = await blow(0.3);
  report.P3 = p3;
  ok('P3 a blow 0.3 s after the dash (the cover is over): no 간발, the blow lands', p3.perf === 0 && p3.hpLost > 0, JSON.stringify(p3));

  // ---- P4: combos: ten, unique, only for three different non-blank symbols ----
  const p4 = await page.evaluate(() => {
    const F = window.__ff, C = F.COMBOS, of = F.comboOf;
    const keys = new Set(C.map(c => c.k));
    return { n: C.length, uniq: keys.size, a: of([0, 1, 2]), b: of([4, 2, 0]), pair: of([0, 0, 1]), blank: of([0, 1, 5]), names: C.map(c => c.n), long: C.filter(c => (c.n + ' · ' + c.d).length > 16).map(c => c.n) };
  });
  report.P4 = p4;
  ok('P4 ten combos (all different symbol sets); 검·방패·해골 = 철의 맹세, 금화·해골·검 (any order) = 흡혼; a pair or a blank is not a combo; names are short',
    p4.n === 10 && p4.uniq === 10 && p4.a === 0 && p4.b === 4 && p4.pair === -1 && p4.blank === -1 && p4.long.length === 0, JSON.stringify(p4));

  // ---- P5: the first 검·방패·해골 spin: banner "새 조합 발견!", codex entry, spin line, the effect (stun) ----
  const p5 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H;
    for (const e of F.ENEMIES) e.on = false;
    const e = F.tune('spawnEnemy')(2, H.x + 30, H.y, 0); e.st = 1; e.stunT = 0;
    F.MSG.q.length = 0; F.MSG.cur = null; G.banner.t = 99;
    const res = F.SLOT.res; res[0] = 0; res[1] = 1; res[2] = 2;
    F.tune('resolveSlot()');
    const r = { codex: !!F.meta().codex.combo_0, new: G.comboNew, line: G.sres && G.sres.s, stun: +(e.stunT || 0).toFixed(2), msg: JSON.stringify(F.MSG.cur || F.MSG.q[0] || '').slice(0, 120) };
    for (let i = 0; i < 20; i++) F.update(F.STEP);
    r.ban = document.getElementById('ban').innerText.replace(/\n/g, ' / ');
    // the second time: no discovery
    F.MSG.q.length = 0; F.MSG.cur = null; G.banner.t = 99;
    res[0] = 2; res[1] = 0; res[2] = 1; F.tune('resolveSlot()'); r.new2 = G.comboNew; r.msg2 = JSON.stringify(F.MSG.cur || F.MSG.q[0] || '').slice(0, 80);
    e.on = false; return r;
  });
  await page.waitForTimeout(250);
  report.P5 = p5;
  ok('P5 first 검·방패·해골 ever: "새 조합 발견!" (철의 맹세), codex entry, spin line "조합! 철의 맹세", the nearby foe is stunned; the second time no discovery',
    p5.codex && p5.new === 1 && /조합! 철의 맹세/.test(p5.line) && p5.stun >= 1 && /새 조합 발견/.test(p5.msg + p5.ban) && p5.new2 === 1 && !/새 조합 발견/.test(p5.msg2), JSON.stringify(p5));

  // ---- P6: a combo's strength = its weakest symbol's level (불사 heal) ----
  const p6 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, heal = (l) => { G.syml = [1, l, l, l, 1, 0]; H.hp = 1; F.tune('comboEffect')(6); return Math.round(H.hp - 1); };
    F.meta().symc = 4;
    const lo = heal(1), hi = heal(5);
    G.syml = [1, 5, 5, 1, 1, 0]; H.hp = 1; F.tune('comboEffect')(6); const weak = Math.round(H.hp - 1);
    G.syml = [1, 1, 1, 1, 1, 0]; F.meta().symc = 0; H.hp = H.mhp;
    return { lo, hi, weak };
  });
  report.P6 = p6;
  ok('P6 a combo follows its weakest symbol: 불사 heals more at level 5 than level 1, and 방패 5 · 해골 5 · 별 1 heals like level 1', p6.hi > p6.lo && p6.weak === p6.lo, JSON.stringify(p6));

  // ---- P7: clean rooms ----
  const p7 = await page.evaluate(() => {
    const F = window.__ff, G = F.G;
    const n0 = G.cleanN | 0; F.tune('cleanStart()'); F.tune('cleanEnd()'); const a = (G.cleanN | 0) - n0;
    F.tune('cleanStart()'); G.hitN = (G.hitN | 0) + 1; F.tune('cleanEnd()'); const b = (G.cleanN | 0) - n0;
    return { a, b };
  });
  ok('P7 a room cleared without damage counts as a clean room; one hit and it does not', p7.a === 1 && p7.b === 1, JSON.stringify(p7));

  // ---- P8: the result screen: 실력 기록 with bests; the next run compares ----
  const res = async () => {
    await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H;
      for (let k = 0; k < 30 && G.state !== 3; k++) {
        if (H.st !== 4) { H.iT = 0; H.shield = 0; H.dashT = 0; H.guardT = 0; H.hp = 1; F.tune('hurtHero')(1e6, null); }
        for (let i = 0; i < 60 * 3 && G.state !== 3; i++) F.update(F.STEP);
      }
    });
    await page.waitForTimeout(700);
    return page.evaluate(() => { const s = document.querySelector('#result .skr'); return s ? s.innerText.replace(/\n/g, ' / ') : ''; });
  };
  await page.evaluate(() => { const G = window.__ff.G; G.perfN = 3; G.cleanN = 2; });
  const r1 = await res();
  await page.screenshot({ path: out + '/2_result_skill.png' }); await grab(page, 'result');
  await page.evaluate(() => { const F = window.__ff; F.start(true); F.G.spinAt = 1e9; F.G.perfN = 1; F.G.cleanN = 4; });
  const r2 = await res();
  report.P8 = { r1, r2 };
  ok('P8 result "실력 기록": 간발 3 · 최고 갱신!, 무피격 방 2 · 최고 갱신!, 문양 조합 1/10 · 새 발견!; next run: 간발 1 · 최고 3, 무피격 방 4 · 최고 갱신! (R21: then a 합동 일격 row)',
    /간발 회피 \/ 3 · 최고 갱신!/.test(r1) && /무피격 방 \/ 2 · 최고 갱신!/.test(r1) && /문양 조합 \/ 1\/10 · 새 발견!/.test(r1) &&
    /간발 회피 \/ 1 · 최고 3/.test(r2) && /무피격 방 \/ 4 · 최고 갱신!/.test(r2) && /문양 조합 \/ 1\/10 \/ 합동 일격 \/ 0 · 최고 0$/.test(r2), JSON.stringify(report.P8));

  // ---- P9: the codex: 10 combo tiles; found = name, unknown = ? with one hint symbol (real taps) ----
  await page.evaluate(() => { window.__ff.enterForge(); });
  await page.waitForTimeout(300);
  await page.click('#tb button:nth-child(4)'); await page.waitForTimeout(250);
  const cx = await page.evaluate(() => {
    const F = window.__ff, C = F.tune('CODEX'), i0 = C.findIndex(c => c.k === 'combo_0'), i5 = C.findIndex(c => c.k === 'combo_5');
    return { n: C.filter(c => c.g === 4).length, i0, i5, t0: document.querySelector('[data-a=cx][data-v="' + i0 + '"]').innerText, t5: document.querySelector('[data-a=cx][data-v="' + i5 + '"]').innerText };
  });
  await page.click('[data-a=cx][data-v="' + cx.i5 + '"]'); await page.waitForTimeout(200);
  cx.info5 = await page.evaluate(() => document.getElementById('cxi').innerText.replace(/\n/g, ' / '));
  await page.screenshot({ path: out + '/3_codex_combo.png' }); await grab(page, 'codex');
  report.P9 = cx;
  ok('P9 codex: 10 combo tiles; 철의 맹세 named (found), 행운의 칼날 still "?"; tapping it shows the hint "검 · ? · ?"',
    cx.n === 10 && /철의 맹세/.test(cx.t0) && /^\?$/.test(cx.t5.trim()) && /힌트: 검 · \? · \?/.test(cx.info5), JSON.stringify(cx));

  // ---- P11: UI must not cover the field (390x760, a phone with browser bars) ----
  const pg = await ctx.newPage(); await require('./_pre')(pg);   // R26/R27: the rules this round was written for
  await pg.setViewportSize({ width: 390, height: 760 });
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForFunction(() => window.__ff && window.__ff.META);
  await pg.waitForTimeout(300);
  await pg.evaluate(() => { const F = window.__ff, m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 3; m.ore = 80; F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.G.spinAt = 1e9; });
  await pg.waitForTimeout(400);
  const quiet2 = () => pg.evaluate(() => { const F = window.__ff; F.tfSkip(); F.TF.q.length = 0; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.banner.t = 99; F.G.toast.t = 99; F.G.cards.length = 0; });
  const cover = () => pg.evaluate(() => {
    const ids = ['op', 'cbub', 'ask', 'toast', 'ban', 'lcards', 'gearc', 'bff', 'sres', 'mult', 'trib', 'hint', 'evt', 'fkc', 'pinl', 'rlbl', 'arw', 'cutin', 'tfb', 'bfc'];
    const slot = document.getElementById('slotp').getBoundingClientRect(), top = 150, bot = slot.top, W = innerWidth, rects = [];
    for (const id of ids) { const el = document.getElementById(id); if (!el) continue; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
      for (const x of [el, ...el.querySelectorAll('*')]) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) continue; const r = x.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        const bg = c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none' || c.borderTopWidth !== '0px'; if (!bg && !(x.childNodes.length && x.innerText && x.children.length === 0)) continue; rects.push([id, r.left, r.top, r.right, r.bottom]); } }
    let cov = 0, n = 0; for (let y = top; y < bot; y += 6) for (let x = 0; x < W; x += 6) { n++; if (rects.some(r => x >= r[1] && x <= r[3] && y >= r[2] && y <= r[4])) cov++; }
    const op = document.getElementById('op'), ob = op.getBoundingClientRect(), on = getComputedStyle(op).display !== 'none';
    const lc = [...document.querySelectorAll('#lcards .lcd')].map(e => e.getBoundingClientRect());
    const overlap = on && lc.some(r => !(r.right < ob.left || r.left > ob.right || r.bottom < ob.top || r.top > ob.bottom) && [...op.children].some(ch => { const q = ch.getBoundingClientRect(); return q.width > 0 && !(r.right < q.left || r.left > q.right || r.bottom < q.top || r.top > q.bottom); }));
    const segs = on ? [op.querySelector('.s').innerText, ...[...op.querySelectorAll('button b')].map(b => b.innerText)] : [];
    return { cov: Math.round(cov / n * 100), opOn: on, opTop: Math.round((ob.top - top) / (bot - top) * 100), overlap, long: segs.filter(t => t.replace(/ · \d+ 부족$/, '').length > 22), segs };
  });
  const goTo2 = (k, dy) => pg.evaluate(([k, dy]) => { const F = window.__ff, o = F.OBJ.find(o => o.k === k && !o.used); if (!o) return false; F.H.x = o.x; F.H.y = o.y + dy; F.camSnap(); return true; }, [k, dy]);
  const ui = {};
  for (const [k, dy] of [['altar', 18], ['smith', 18], ['chest', 30], ['torch', 30], ['stele', 12]]) { await quiet2(); if (!(await goTo2(k, dy))) continue; await pg.waitForTimeout(350); ui[k] = await cover(); if (k === 'altar') await pg.screenshot({ path: out + '/4_altar_compact.png' }); }
  await quiet2(); await goTo2('stele', 12);
  await pg.evaluate(() => { const F = window.__ff; F.tune("banner('새 조합 발견!','y','철의 맹세 · 주변 적 기절','w',3,'icon_star',3)"); F.tune('lootCard')(2, '검 릴 조각', '검 문양 2단계', 'sym_sword', false); F.tune('lootCard')(1, '영혼 결정', '영혼 +3', 'icon_gem', false); for (let i = 0; i < 20; i++) F.update(F.STEP); });
  await pg.waitForTimeout(350); ui.stack = await cover();
  await pg.screenshot({ path: out + '/5_worst_stack.png' });
  await pg.close();
  report.P11 = ui;
  const objs = ['altar', 'smith', 'chest', 'torch', 'stele'].filter(k => ui[k]);
  ok('P11 UI does not cover the field: each object prompt covers ≤ 10% of the field, sits in its lower third, short texts; the worst stack (banner + 2 loot cards + prompt) ≤ 20% and the loot cards never sit on the prompt',
    objs.length >= 4 && objs.every(k => ui[k].opOn && ui[k].cov <= 10 && ui[k].opTop >= 66 && ui[k].long.length === 0) && ui.stack.cov <= 20 && !ui.stack.overlap, JSON.stringify(ui));

  ok('P10 latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('P10 console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

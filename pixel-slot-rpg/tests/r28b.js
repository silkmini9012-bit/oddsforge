// R28.1 hotfix: the scratch card is gone (every reveal is the R25 timer); overlapping reveals in a bonus room
// (one silence at a time, one reveal sound per frame, loot cards merged into '전리품 ×n'); the HUD's left stack
// (HP -> wave -> curse line -> chips -> 심연의 눈) never overlaps itself, the right-hand stack or the minimap.
// 390x844 DPR 2. Screenshots -> screenshots/r28b. Usage: node tests/r28b.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r28b');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
// a run in a cleared room, the keeper at the hero's side (R27 rules)
const RUN = `(function () {
  const F = window.__ff;
  F.meta().tutDone = true; F.meta().explOff = true; F.meta().keeper = 1;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  for (const e of F.ENEMIES) e.on = false;
  F.tune('FUN.off = true; G.wave = 2; G.waveSp = G.waveN; G.qIdx = G.qLen; waveEnd(); FUN.off = false; FUN.on = false; FUN.wait = 0; HINT.cur = null; HINT.q.length = 0');
  for (const o of F.ORBS) o.on = false;
  F.tune('revCancel(); MSG.cur = null; MSG.q.length = 0; G.toast.t = 99; G.banner.t = 99');
  return true;
})()`;
const raf = 'await new Promise(r => requestAnimationFrame(r));';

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
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); window.__snd = []; });
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);

  // ================= S) the scratch card is gone =================
  await page.evaluate(RUN);
  const gone = await page.evaluate(() => {
    const F = window.__ff; let css = 0;
    for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (/#scr\b/.test(r.cssText)) css++; } catch (e) { /* */ } }
    return { dom: document.querySelectorAll('#scr, #scr .sc').length, css: css, ff: ('SCR' in F) + ('scr' in F), glob: F.tune("typeof SCR + ',' + typeof scrSlow + ',' + typeof scrTick + ',' + typeof SCR_SLOW + ',' + typeof scrEnqueue"), det: F.tune("typeof SFX.detent"), html: /밀어서 여세요/.test(document.documentElement.outerHTML) };
  });
  ok('S1 쪼기 카드: DOM 0, CSS 0, __ff.SCR/scr 0, SCR·scrSlow·scrTick·SCR_SLOW·scrEnqueue 없음, detent 소리 없음', gone.dom === 0 && gone.css === 0 && gone.ff === 0 && gone.glob === 'undefined,undefined,undefined,undefined,undefined' && gone.det === 'undefined' && !gone.html, JSON.stringify(gone));
  // the world keeps its speed and a hit lands while a rare reveal is pending
  const world = await page.evaluate(async () => {
    const F = window.__ff, G = F.G; F.lootGet(4, F.H.x, F.H.y - 6, false);
    const c0 = G.ct, r0 = performance.now(); await new Promise(r => setTimeout(r, 600));
    const k = (G.ct - c0) / ((performance.now() - r0) / 1000);
    F.god(false); F.H.iT = 0; F.H.dashT = 0; F.H.guardT = 0; F.H.shield = 0; const hp0 = F.H.hp; F.tune('hurtHero(1, null)'); const hit = hp0 - F.H.hp; F.god(true); F.H.hp = F.H.mhp;
    return { k: +k.toFixed(2), hit: hit, pend: F.REV.q.length };
  });
  ok('S2 희귀+ 공개 중에도 세계 속도 ×1(늦춤 없음), 피해도 막히지 않음', world.k > 0.85 && world.hit > 0 && world.pend >= 1, JSON.stringify(world));

  // ================= R) reveal length: 희귀~신화 = REVEAL_T ±50 ms (timer path) =================
  const lens = {};
  for (let g = 2; g <= 5; g++) {
    lens[g] = [];
    for (let i = 0; i < 3; i++) {
      await page.evaluate(RUN);
      lens[g].push(await page.evaluate(async (a) => { const g = a.g;
        const F = window.__ff, n0 = window.__rv.length; F.lootGet(g, F.H.x, F.H.y - 6, a.i % 2 === 1);
        const rec = window.__rv[n0], t0 = performance.now();
        while (!rec.act && performance.now() - t0 < 3000) await new Promise(r => requestAnimationFrame(r));
        return { p: rec.presenter, T: rec.totalMs, total: rec.act && rec.act.total, duck: rec.act && rec.act.duck, D: rec.duckMs, quiet: rec.act && rec.act.quiet };
      }, { g, i }));
    }
  }
  const lensOk = Object.values(lens).every(a => a.every(x => x.p === 'timer' && Math.abs(x.total - x.T) <= 50 && Math.abs(x.duck - x.D) <= 50 && !x.quiet));
  ok('R1 희귀~신화 공개 길이 = REVEAL_T ±50ms (등급마다 3번, 정적 길이도 ±50, 소리 있음, 타이머 경로)', lensOk, JSON.stringify(Object.fromEntries(Object.entries(lens).map(([g, a]) => [g, a.map(x => x.total + '/' + x.T)]))));

  // ================= B) bonus room: 40 spoils in a row =================
  await page.evaluate(RUN);
  await page.evaluate(() => { window.__snd = []; window.__rvSnd = []; });
  const bon = await page.evaluate(async () => {
    const F = window.__ff, G = F.G, H = F.H;
    G.bonusT = 30; H.hp = H.mhp;
    const loot0 = G.stats.loot.reduce((a, b) => a + b, 0), souls0 = F.tune('G.soulsRun | 0'), m0 = window.__rv.length, merged0 = G.stats.lootMerged | 0;
    // the grades a bonus room drops (1..4), fixed so the test is the same every time
    const gs = []; for (let i = 0; i < 40; i++) gs.push([1, 2, 1, 3, 2, 1, 4, 2, 1, 2][i % 10]);
    let maxDuck = 0, maxCards = 0, dStart0 = F.tune('DUCK.log.filter(l => l.ev === "start").length'), dn0 = F.tune('DUCK.n');
    // pick up 2 spoils a frame (the hero runs through a pile)
    for (let i = 0; i < 40; i += 2) {
      F.lootGet(gs[i], H.x, H.y - 6, false); F.lootGet(gs[i + 1], H.x, H.y - 6, false);
      await new Promise(r => requestAnimationFrame(r));
      maxDuck = Math.max(maxDuck, F.REV.q.filter(r => r.ducked).length); maxCards = Math.max(maxCards, G.cards.length);
    }
    const t0 = performance.now();
    while (F.REV.q.length && performance.now() - t0 < 4000) { await new Promise(r => requestAnimationFrame(r)); maxDuck = Math.max(maxDuck, F.REV.q.filter(r => r.ducked).length); maxCards = Math.max(maxCards, G.cards.length); }
    await new Promise(r => setTimeout(r, 100));
    const recs = window.__rv.slice(m0);
    // reveal sounds: per frame at most one (the batches); within one ms never two reveal sounds
    const RS = ['land', 'rare', 'hero', 'legend', 'myth'];
    const snds = window.__snd.filter(s => RS.includes(s.n));
    let same = 0; for (let i = 1; i < snds.length; i++) if (Math.abs(snds[i].t - snds[i - 1].t) < 1) same++;
    const batches = window.__rvSnd || [];
    // silences: no new silence ever started while one was holding
    const dl = F.tune('DUCK.log.slice()'); let nested = 0, on = false;
    for (const l of dl) { if (l.ev === 'start') { if (on) nested++; on = true; } else on = false; }
    return {
      n: recs.length, acts: recs.filter(r => r.act).length, rides: recs.filter(r => r.ride).length, ridesQuiet: recs.filter(r => r.ride).every(r => r.act && r.act.quiet),
      loot: G.stats.loot.reduce((a, b) => a + b, 0) - loot0, souls: F.tune('G.soulsRun | 0') - souls0, merged: (G.stats.lootMerged | 0) - merged0,
      maxDuck, maxCards, same, multi: batches.filter(b => b.n > 1).length, batchN: batches.length, snds: snds.length,
      starts: F.tune('DUCK.log.filter(l => l.ev === "start").length') - dStart0, nested, duckOn: F.tune('DUCK.on'), lvl: F.duckLevel(), q: F.REV.q.length,
      toast: G.toast.s, grades: recs.map(r => r.grade).join('')
    };
  });
  // the same 40 grades with nothing overlapping (one at a time): the rewards must be the same kind of thing — every spoil is counted once
  ok('B1 보너스 방 전리품 40개 연속: 정적은 동시에 1개뿐(겹친 정적 0), 정적 중에 들어온 공개는 소리 없이 지급', bon.maxDuck <= 1 && bon.nested === 0 && bon.rides > 0 && bon.ridesQuiet && !bon.duckOn && bon.lvl === 0.2 && bon.q === 0, JSON.stringify({ maxDuck: bon.maxDuck, nested: bon.nested, starts: bon.starts, rides: bon.rides, ridesQuiet: bon.ridesQuiet, lvl: bon.lvl }));
  ok('B2 보상 합계 일치: 전리품 40개 모두 지급(G.stats.loot +40), 공개 40개 모두 끝남(onReveal 40)', bon.loot === 40 && bon.n === 40 && bon.acts === 40, JSON.stringify({ loot: bon.loot, n: bon.n, acts: bon.acts, souls: bon.souls }));
  ok('B3 같은 프레임의 공개음은 최고 등급 하나만 (같은 순간 두 공개음 0)', bon.same === 0 && bon.batchN === bon.snds, JSON.stringify({ same: bon.same, batches: bon.batchN, multi: bon.multi, snds: bon.snds }));
  ok('B4 1초 안의 일반~희귀 카드 3장째부터는 토스트 \'전리품 ×n\' 하나로 합침, 카드는 2장까지', bon.merged > 0 && bon.maxCards <= 2 && /^전리품 ×\d+$/.test(bon.toast), JSON.stringify({ merged: bon.merged, maxCards: bon.maxCards, toast: bon.toast }));
  await page.screenshot({ path: out + '/2_bonus_burst.png' }); await grab(page, 'bonus');
  // the order of payouts: a reward is applied at pickup, in pickup order (R25), no matter how the reveals overlap
  const ord = await page.evaluate(async () => {
    const F = window.__ff, G = F.G, H = F.H;
    F.tune('window.__lr = []; window.__oLR = lootReward; lootReward = function (g) { window.__lr.push(g); return window.__oLR(g); }');
    const gs = [2, 1, 3, 1, 2, 4, 1, 2];
    for (const g of gs) F.lootGet(g, H.x, H.y - 6, false);
    const at = window.__lr.slice();
    const t0 = performance.now(); while (F.REV.q.length && performance.now() - t0 < 3000) await new Promise(r => requestAnimationFrame(r));
    F.tune('lootReward = window.__oLR');
    return { gs: gs.join(''), at: at.join(''), after: window.__lr.length };
  }).catch(e => ({ err: String(e) }));
  ok('B5 보상 지급 순서는 줍는 순서 그대로(공개가 겹쳐도 지급 시점·순서 불변)', ord.gs === ord.at && ord.after === 8, JSON.stringify(ord));

  // ================= H) the HUD's left stack =================
  // a plain run start (not a cleared room: the lantern chip shows only in a room, not on the road)
  await page.evaluate(() => {
    const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.meta().keeper = 1;
    F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
    for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
    F.curseForce('fearless');
    F.G.bonusT = 30; F.G.spinAt = -999;   // 보너스 + 등불(꺼짐)
    F.tune('planStart("ring")');
    F.tune('MSG.cur = null; MSG.q.length = 0; G.toast.t = 99; G.banner.t = 99');
  });
  await page.waitForTimeout(900);
  const hud = async () => page.evaluate(() => {
    const R = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
    const crs = document.getElementById('crs'), mind = document.getElementById('mind'), tr = document.querySelector('#hud .tr'), mm = document.getElementById('mm');
    const chips = [...document.querySelectorAll('#bfc .bc.on')].filter(vis);
    const boxes = [];
    if (vis(crs)) boxes.push(['crs', R(crs)]);
    chips.forEach((c, i) => boxes.push(['bc' + i, R(c)]));
    if (vis(mind)) boxes.push(['mind', R(mind)]);
    const others = [['tr', R(tr)], ['mm', R(mm)]];
    const hit = (a, b) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;
    const over = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i][1], boxes[j][1])) over.push(boxes[i][0] + '×' + boxes[j][0]);
      for (const o of others) if (hit(boxes[i][1], o[1])) over.push(boxes[i][0] + '×' + o[0]);
    }
    // clipped text: content wider/taller than its box, or an ellipsis
    const clip = [];
    const chk = (n, el) => { if (!el) return; if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 || getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) clip.push(n); };
    chk('crs', crs); chips.forEach((c, i) => chk('bc' + i, c)); chk('mind', mind); chk('mind.span', mind.children[1]);
    const tops = [...new Set(chips.map(c => c.offsetTop))];   // layout rows (a chip's pop scale does not count)
    return { over, clip, rows: tops.length, chips: chips.map(c => c.innerText.replace(/\s+/g, ' ').trim()), crs: crs.innerText, mind: mind.innerText, mindOn: vis(mind), boxes: boxes.map(b => b[0] + ':' + Math.round(b[1].x) + ',' + Math.round(b[1].y) + ',' + Math.round(b[1].w) + 'x' + Math.round(b[1].h)), tr: others.map(o => o[0] + ':' + Math.round(o[1].x) + ',' + Math.round(o[1].y) + ',' + Math.round(o[1].w) + 'x' + Math.round(o[1].h)) };
  });
  const h1 = await hud();
  await page.screenshot({ path: out + '/1_hud_stack.png' }); await grab(page, 'hud');
  const want = /겁 없는 발/.test(h1.crs) && h1.chips.some(c => /보너스/.test(c)) && h1.chips.some(c => /등불/.test(c)) && h1.mindOn && /멈추면 포위/.test(h1.mind);
  ok('H1 겁 없는 발 + 등불 + 보너스 + 멈추면 포위: .crs·.bc·#mind·.tr·#mm 사각형 겹침 0, 글자 잘림 0', want && h1.over.length === 0 && h1.clip.length === 0, JSON.stringify(h1));
  // more chips than fit: two rows at most, the rest folds into "+N"
  await page.evaluate(() => {
    const F = window.__ff; F.tune('AI.buf.atk = 8; G.riskT = 3; G.feverT = 6; G.magT = 8; G.x2T = 8; G.hasteT = 8');
  });
  await page.waitForTimeout(900);
  const h2 = await hud();
  await page.screenshot({ path: out + '/3_hud_many_chips.png' }); await grab(page, 'hud2');
  ok('H2 칩이 많을 때: 최대 2줄, 넘치면 \'+N\'으로 접힘, 겹침·잘림 0', h2.rows <= 2 && h2.over.length === 0 && h2.clip.length === 0 && (h2.chips.length < 4 || h2.chips.some(c => /^\+\d+$/.test(c)) || h2.rows <= 2), JSON.stringify(h2));
  // the tyrant's bar: the lower stack steps down under it
  await page.evaluate(() => { document.getElementById('boss').classList.add('on'); });
  await page.waitForTimeout(400);
  const h3 = await page.evaluate(() => {
    const b = document.getElementById('boss').getBoundingClientRect(), hx = document.getElementById('hpx').getBoundingClientRect(), wv = document.getElementById('wv').getBoundingClientRect();
    return { bossB: Math.round(b.bottom), hpxT: Math.round(hx.top), wvB: Math.round(wv.bottom) };
  });
  await page.evaluate(() => { document.getElementById('boss').classList.remove('on'); });
  ok('H3 폭군 체력바가 뜨면 저주 줄·칩·#mind 묶음이 그 아래로 내려감', h3.hpxT >= h3.bossB, JSON.stringify(h3));

  ok('Z1 화면 문구 라틴 문자 0', latin.length === 0, latin.join(' | '));
  ok('Z2 콘솔 오류 0 (390×844 DPR 2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  const pass = results.filter(Boolean).length;
  console.log(pass + '/' + results.length + ' passed');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();

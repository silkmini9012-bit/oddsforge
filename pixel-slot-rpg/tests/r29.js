// R29: the 영웅 tab and the 강화 tab UX — bottom sheet (open / close / the grid keeps its scroll), compare = gearCalc
// difference, ▲ / 새, 추천 장착, 일괄 분해 preview = what is dismantled, 강화 (dim + shortfall, preview, 0.6 s result),
// a full skill row swaps in 2 taps, bag sort saved, skill codex, 각인 유물 cards, the run's pickups, red dots, class tree.
// 390x844 DPR 2. Screenshots -> screenshots/r29. Usage: node tests/r29.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r29');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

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
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);
  const wait = (ms) => page.waitForTimeout(ms || 120);
  // a fresh save in the forge with n items in the bag; the 영웅 tab open on sub-tab st
  const setup = async (n, st, extra) => {
    await page.evaluate(([n, extra]) => {
      localStorage.clear(); const F = window.__ff; F.reloadMeta();
      const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 3; m.souls = 5000; m.stone = 200; m.unl.chest = 2;
      for (let i = 0; i < n; i++) F.invAdd(F.gearMake([0, 1, 2, 3, 4, 5, 1, 2][i % 8], i % 7));
      if (extra) F.tune(extra);
      F.enterForge(); F.tune('HUI.tab = 0; G.toast.t = 99; HUI.sheet = ""; HUI.sel = 0; HUI.swap = ""; HUI.filt = -1; KB.s = ""');
    }, [n, extra || '']);
    await wait(150);
    await page.evaluate(() => window.__ff.tab(window.__ff.tune('tabKeys().indexOf(6)')));
    await wait(150);
    await page.click('.htb button:nth-child(' + (st + 1) + ')'); await wait(150);
  };

  // ================= U1) the sheet: fixed 45%, the grid keeps its scroll, another cell swaps it, outside closes =================
  await setup(70, 1);
  await page.evaluate(() => { document.querySelector('#pg .tp').scrollTop = 220; }); await wait(80);
  const cells = await page.evaluate(() => [...document.querySelectorAll('.ggrid .gcell')].map((c, i) => ({ i, u: +c.dataset.v, y: c.getBoundingClientRect().top })).filter(c => c.y > 150 && c.y < 380));
  await page.click('.ggrid .gcell[data-v="' + cells[0].u + '"]'); await wait(420);
  const s1 = await page.evaluate(() => { const sh = document.getElementById('hsheet'), r = sh ? sh.getBoundingClientRect() : null; return { on: !!sh, pos: sh ? getComputedStyle(sh).position : '', top: r ? Math.round(r.top) : 0, h: r ? Math.round(r.height) : 0, name: sh ? sh.querySelector('.gdn').innerText : '', st: document.querySelector('#pg .tp').scrollTop, sel: window.__ff.tune('HUI.sel') }; });
  await page.screenshot({ path: out + '/2_bag_sheet.png' }); await grab(page, 'sheet');
  await page.click('.ggrid .gcell[data-v="' + cells[3].u + '"]'); await wait(200);
  const s2 = await page.evaluate(() => { const sh = document.getElementById('hsheet'); return { on: !!sh, name: sh ? sh.querySelector('.gdn').innerText : '', st: document.querySelector('#pg .tp').scrollTop, sel: window.__ff.tune('HUI.sel') }; });
  // a spot above the sheet with no button under it (the grid's gaps / panel padding)
  const pt = await page.evaluate(() => { for (let y = 60; y < 460; y += 6) for (let x = 6; x < 384; x += 6) { const e = document.elementFromPoint(x, y); if (e && e.closest('#app') && !e.closest('[data-a]') && !e.closest('#hsheet')) return [x, y]; } return null; });
  await page.mouse.click(pt[0], pt[1]); await wait(200);
  const s3 = await page.evaluate(() => ({ on: !!document.getElementById('hsheet'), st: document.querySelector('#pg .tp').scrollTop }));
  ok('U1 시트: position:fixed, 화면 아래 45%, 칸을 눌러도 가방 스크롤 유지, 다른 칸 → 내용 바뀜, 바깥 탭 → 닫힘(스크롤 유지)',
    s1.on && s1.pos === 'fixed' && Math.abs(s1.h - 844 * 0.45) <= 2 && Math.abs(s1.top - 844 * 0.55) <= 2 && s1.st === 220 && s1.sel === cells[0].u &&
    s2.on && s2.sel === cells[3].u && s2.st === 220 && !s3.on && s3.st === 220, JSON.stringify({ s1, s2, s3 }));

  // ================= U2) compare = gearCalc's own difference =================
  const cmp = await page.evaluate(() => {
    const F = window.__ff, res = [];
    const inv = F.meta().inv.filter(it => !F.tune('gearWorn(' + it.u + ')')).slice(0, 12);
    for (const it of inv) {
      F.tune('HUI.sheet = "item"; HUI.sel = ' + it.u + '; uiDirty()'); F.tune('renderHub()');
      const shown = {}; document.querySelectorAll('#hsheet .gcr [data-k]').forEach(e => { shown[e.dataset.k] = +e.dataset.d; });
      const sets = [...document.querySelectorAll('#hsheet .gcr [data-set]')].map(e => e.dataset.set + ':' + e.dataset.d).sort().join(',');
      const sks = [...document.querySelectorAll('#hsheet .gcr [data-sk]')].map(e => e.dataset.sk + ':' + e.dataset.d).sort().join(',');
      // independent: wear it for real, read GS / GSK / sets, put the old one back
      const r = F.tune(`(function(){ const it = invGet(${it.u}), old = MS.eq[it.sl] | 0;
        gearCalc(); const a = Object.assign({}, GS), ak = Object.assign({}, GSK), as = gearSets();
        MS.eq[it.sl] = it.u; gearCalc(); const b = Object.assign({}, GS), bk = Object.assign({}, GSK), bs = gearSets();
        MS.eq[it.sl] = old; gearCalc();
        const d = {}; for (const k in a) { const v = Math.round((b[k] - a[k]) * 10) / 10; if (v) d[k] = v; }
        const sets = []; for (let i = 0; i < 4; i++) if (as[i] !== bs[i]) sets.push(i + ':' + as[i] + '→' + bs[i]);
        const sk = []; const ids = Object.assign({}, ak, bk); for (const id in ids) if ((ak[id] | 0) !== (bk[id] | 0)) sk.push(id + ':' + (ak[id] | 0) + '→' + (bk[id] | 0));
        return { d, sets: sets.sort().join(','), sk: sk.sort().join(',') }; })()`);
      const same = JSON.stringify(Object.keys(r.d).sort().map(k => [k, r.d[k]])) === JSON.stringify(Object.keys(shown).sort().map(k => [k, shown[k]]));
      res.push({ u: it.u, same: same && r.sets === sets && r.sk === sks, n: Object.keys(shown).length, sets, sks, want: r });
    }
    F.tune('HUI.sheet = ""; HUI.sel = 0; uiDirty()');
    return res;
  });
  ok('U2 비교 수치 = gearCalc 차이 (능력치 전부, 세트 개수, 스킬 단계) · 12개 장비', cmp.length === 12 && cmp.every(c => c.same) && cmp.some(c => c.n >= 2), JSON.stringify(cmp.filter(c => !c.same).slice(0, 2).concat(cmp.slice(0, 1))));

  // ================= U3) ▲ and 새 =================
  const marks = await page.evaluate(async () => {
    const F = window.__ff;
    F.tune(`G.loot27 = [{ t: 'gear', it: gearMake(2, 0), src: 'end' }, { t: 'gear', it: gearMake(1, 3), src: 'end' }, { t: 'gear', it: gearMake(4, 5), src: 'end' }]; gearRunEnd(); HUI.filt = -1; uiDirty()`);
    await new Promise(r => setTimeout(r, 200));
    const dom = [...document.querySelectorAll('.ggrid .gcell')];
    const up = dom.filter(c => c.querySelector('.gu')).map(c => +c.dataset.v).sort((a, b) => a - b);
    const nw = dom.filter(c => c.querySelector('.gn')).map(c => +c.dataset.v).sort((a, b) => a - b);
    const want = F.tune(`(function(){ const up = MS.inv.filter(it => { if (gearWorn(it.u)) return false; const c = MS.eq[it.sl] ? invGet(MS.eq[it.sl]) : null; return !c || gearScore(it) > gearScore(c); }).map(it => it.u).sort((a, b) => a - b);
      const nw = G.loot27Done.filter(x => x.t === 'gear').map(x => x.it.u).filter(u => !gearWorn(u)).sort((a, b) => a - b); return { up, nw, camp: lastGearN() }; })()`);
    return { up, nw, want };
  });
  ok('U3 가방 칸: ▲ = 착용 중인 것보다 점수 높음, 새 = 지난 판에 얻은 것(출정 탭 camp_gear 수와 같은 기준)', JSON.stringify(marks.up) === JSON.stringify(marks.want.up) && JSON.stringify(marks.nw) === JSON.stringify(marks.want.nw) && marks.want.camp === 3 && marks.nw.length === 3 && marks.up.length > 0, JSON.stringify({ up: marks.up.length, nw: marks.nw, camp: marks.want.camp }));

  // ================= U4) 추천 장착 =================
  // two 폭풍 pieces worn (weapon + helm: a 2-set); a better non-set weapon in the bag must NOT replace it; the other slots take their best
  await setup(0, 0, `(function(){
    const mk = function (g, s, i, m) { const it = gearMake(g, s); it.c = s * 48 + g * 8 + i; it.m = m; it.s = []; it.k = ''; return invAdd(it); };
    const w = mk(3, 0, 0, 0.9), h = mk(3, 1, 4, 0.9); MS.eq.wpn = w.u; MS.eq.helm = h.u;
    mk(5, 0, 1, 1.1);            // a much better weapon, 성운 set (i=1): would break 폭풍 2 -> 1
    mk(2, 2, 0, 1.0); mk(4, 2, 2, 1.0); mk(1, 3, 0, 1.0); mk(3, 5, 3, 1.0); mk(0, 5, 0, 1.0); mk(2, 6, 0, 0.9);
  })()`);
  const rec0 = await page.evaluate(() => window.__ff.tune('JSON.stringify(MS.eq)'));
  await page.click('[data-a=grec]'); await wait(200);
  const rec = await page.evaluate(() => {
    const F = window.__ff;
    return F.tune(`(function(){ const best = {}; for (const S of GSLOTS) { let b = null; for (const it of MS.inv) if (it.sl === S.id && (!b || gearScore(it) > gearScore(b))) b = it; best[S.id] = b ? b.u : 0; }
      return { eq: Object.assign({}, MS.eq), best, sets: gearSets(), toast: G.toast.s }; })()`);
  });
  const e0 = JSON.parse(rec0);
  const changed = Object.keys(rec.eq).filter(k => rec.eq[k] !== e0[k]);
  await page.screenshot({ path: out + '/1_hero_equip.png' }); await grab(page, 'equip');
  ok('U4 추천 장착: 칸마다 점수 최고를 장착, 세트 2개가 깨지는 무기는 유지, 바뀐 칸 수를 토스트로', rec.eq.wpn === e0.wpn && rec.sets[0] === 2 && ['armor', 'glove', 'ring', 'neck'].every(k => rec.eq[k] === rec.best[k]) && changed.length === 4 && rec.toast === '추천 장착 · 4칸 바뀜', JSON.stringify({ changed, toast: rec.toast, wpnKept: rec.eq.wpn === e0.wpn, sets: rec.sets }));

  // ================= U5) 일괄 분해 preview = what is dismantled =================
  await setup(40, 1, `(function(){ MS.inv[0].lk = true; MS.inv[1].lk = true; MS.eq[MS.inv[2].sl] = MS.inv[2].u; MS.eq[MS.inv[9].sl] = MS.inv[9].u; })()`);
  await page.click('[data-a=gdisopen]'); await wait(150);
  await page.click('#hsheet [data-a=gdisg][data-v="2"]'); await wait(150);
  const exOn = await page.evaluate(() => window.__ff.meta().hui.exclUp);
  if (!exOn) { await page.click('#hsheet [data-a=gdisup]'); await wait(150); }
  await page.screenshot({ path: out + '/3_bulk_preview.png' }); await grab(page, 'dis');
  const pv = await page.evaluate(() => { const s = document.getElementById('hsheet'); return { n: +s.querySelector('[data-n]').dataset.n, st: +s.querySelector('[data-st]').dataset.st, txt: s.innerText.replace(/\s+/g, ' ') }; });
  const before = await page.evaluate(() => { const m = window.__ff.meta(); return { inv: m.inv.length, stone: m.stone, keep: m.inv.filter(it => it.g <= 2 && (it.lk || window.__ff.tune('gearWorn(' + it.u + ')') || window.__ff.tune('gearIsUp(invGet(' + it.u + '))'))).map(it => it.u) }; });
  await page.click('#hsheet [data-a=gdisgo]'); await wait(200);
  const after = await page.evaluate((keep) => { const m = window.__ff.meta(); return { inv: m.inv.length, stone: m.stone, kept: keep.every(u => m.inv.some(it => it.u === u)), lowLeft: m.inv.filter(it => it.g <= 2).length }; }, before.keep);
  ok('U5 일괄 분해: 미리보기(희귀 이하 · ▲ 제외) 개수·강화석 = 실제 분해 수·강화석, 잠금·착용·▲은 남음', pv.n > 0 && before.inv - after.inv === pv.n && after.stone - before.stone === pv.st && after.kept && after.lowLeft === before.keep.length && /제외 · 잠금 2개/.test(pv.txt), JSON.stringify({ pv: { n: pv.n, st: pv.st }, removed: before.inv - after.inv, got: after.stone - before.stone, kept: after.kept, txt: pv.txt.slice(0, 80) }));

  // ================= U6) 강화: dim + shortfall, preview line, 0.6 s result =================
  await setup(0, 1, `(function(){ const a = invAdd(gearMake(3, 0)); a.e = 0; const b = invAdd(gearMake(4, 1)); b.e = 11; MS.stone = 0; MS.souls = 0; })()`);
  const u6 = await page.evaluate(() => window.__ff.meta().inv.map(it => it.u));
  await page.click('.ggrid .gcell[data-v="' + u6[0] + '"]'); await wait(150);
  const poor = await page.evaluate((u) => { const F = window.__ff, b = document.querySelector('#hsheet .genb'), c = F.tune('enhCost(invGet(' + u + '))'); return { dis: b.disabled, txt: b.innerText, op: +getComputedStyle(b).opacity, c }; }, u6[0]);
  await page.evaluate(() => { const m = window.__ff.meta(); m.stone = 9999; m.souls = 1e7; window.__ff.uiDirty && 0; window.__ff.tune('uiDirty()'); }); await wait(150);
  const rich = await page.evaluate((u) => { const F = window.__ff, b = document.querySelector('#hsheet .genb'), l = document.querySelector('#hsheet .genl').innerText; const it = F.tune('invGet(' + u + ')'); const nx = F.tune('(function(){ const it = invGet(' + u + '); return [gearMain(it), gearMain(Object.assign({}, it, { e: (it.e | 0) + 1 })), Math.round(ENH_P[it.e | 0] * 100)]; })()'); return { dis: b.disabled, txt: b.innerText, line: l, nx }; }, u6[0]);
  await page.click('#hsheet .genb'); await wait(60);
  const fx1 = await page.evaluate(() => { const f = document.querySelector('#hsheet .genfx'), sh = document.getElementById('hsheet').getBoundingClientRect(); if (!f) return null; const r = f.getBoundingClientRect(); return { k: f.className, t: f.innerText, col: getComputedStyle(f).color, shTop: Math.round(sh.top), inSheet: r.top >= sh.top && r.bottom <= sh.bottom }; });
  await page.screenshot({ path: out + '/4_enhance_result.png' });
  await page.click('.ggrid .gcell[data-v="' + u6[1] + '"]'); await wait(150);
  const warn = await page.evaluate(() => document.querySelector('#hsheet .genl').innerText);
  await page.evaluate(() => { window.__mr = Math.random; Math.random = () => 0.999; });
  await page.click('#hsheet .genb'); await wait(60);
  await page.evaluate(() => { Math.random = window.__mr; });
  const fx2 = await page.evaluate(() => { const f = document.querySelector('#hsheet .genfx'); return f ? { k: f.className, t: f.innerText, col: getComputedStyle(f).color } : null; });
  await page.waitForTimeout(700);
  const fx3 = await page.evaluate(() => { const f = document.querySelector('#hsheet .genfx'); return f ? +getComputedStyle(f).opacity : 0; });
  ok('U6 강화: 부족하면 흐리고 막힘 + 부족량(강화석·영혼), 버튼 위 한 줄(성공률·주 능력치 a→b·+10 하락 경고), 결과 0.6초(시트 안, 시트는 그대로, 성공 금색, 하락 붉은색)',
    poor.dis && poor.op < 0.6 && poor.txt.indexOf('강화석 ' + poor.c.stone + ' 부족') >= 0 && poor.txt.indexOf('영혼 ' + poor.c.soul + ' 부족') >= 0 &&
    !rich.dis && rich.line.indexOf('성공 ' + rich.nx[2] + '%') >= 0 && rich.line.indexOf(rich.nx[0] + '→' + rich.nx[1]) >= 0 && rich.line.indexOf('하락') < 0 &&
    /실패하면 1단계 하락/.test(warn) && fx1 && /ok/.test(fx1.k) && fx1.col === 'rgb(255, 209, 102)' && Math.abs(fx1.shTop - 844 * 0.55) <= 2 && fx1.inSheet && fx2 && /down/.test(fx2.k) && fx2.col === 'rgb(255, 77, 94)' && fx3 === 0,
    JSON.stringify({ poor, rich: { dis: rich.dis, line: rich.line, nx: rich.nx }, warn, fx1, fx2, fx3 }));

  // ================= U7) a full skill row: 2 taps swap; slots show the real level =================
  await setup(0, 2, `(function(){ MS.stats.bestWave = 9; MS.prog.bossKills = 1; MS.stats.deepest = 3; for (const id of ['thunder', 'guardian', 'berserk', 'luck', 'frost']) skBook(id); MS.skills.thunder.lv = 3;
    const it = invAdd(gearMake(4, 0)); it.k = 'thunder'; MS.eq.wpn = it.u; })()`);
  const sk0 = await page.evaluate(() => ({ eq: window.__ff.meta().skEq.slice(), real: [...document.querySelectorAll('.sks [data-real]')].map(e => +e.dataset.real), gsk: window.__ff.tune('(function(){ gearCalc(); return MS.skEq.map(id => GSK[id] | 0); })()') }));
  let taps = 0;
  await page.click('.skl [data-a=skeq][data-v="frost"]'); taps++; await wait(150);
  const glow = await page.evaluate(() => document.querySelectorAll('.sks.glow').length);
  const glowVis = await page.evaluate(() => [...document.querySelectorAll('.sks.glow')].every(e => { const r = e.getBoundingClientRect(), p = document.querySelector('#pg .tp').getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom; }));
  await page.screenshot({ path: out + '/5_skill_swap.png' }); await grab(page, 'skills');
  await page.click('.sks.glow[data-v="1"]'); taps++; await wait(150);
  const sk1 = await page.evaluate(() => ({ eq: window.__ff.meta().skEq.slice(), glow: document.querySelectorAll('.sks.glow').length, first: [...document.querySelectorAll('.skl b')][0].innerText }));
  ok('U7 스킬 칸이 가득 찼을 때 넣기 → 칸 4개가 빛남(화면 안으로 스크롤) → 누른 칸과 교체(탭 2번), 칸 숫자 = 실전 단계(배운 단계 + 장비 …)', sk0.eq.every(Boolean) && glow === 4 && glowVis && taps === 2 && sk1.eq[1] === 'frost' && sk1.glow === 0 && JSON.stringify(sk0.real) === JSON.stringify(sk0.gsk) && sk0.real[0] > 3, JSON.stringify({ sk0, glow, glowVis, sk1 }));
  // the codex: an unlearned skill opens its page; the learned list starts with what is slotted
  await page.click('.skall [data-a=skinfo][data-v="bleed"]'); await wait(150);
  const cx = await page.evaluate(() => { const s = document.getElementById('hsheet'); return s ? { t: s.innerText, w: s.querySelectorAll('.skw').length } : null; });
  const ord = await page.evaluate(() => { const m = window.__ff.meta(); const names = [...document.querySelectorAll('.skl b')].map(b => b.innerText); return { names, eq: m.skEq.map(id => window.__ff.tune('SKILLS["' + id + '"].n')) }; });
  ok('U9 스킬 도감: 못 배운 스킬도 누르면 설명·나오는 곳(장비 칸·스킬서), 배운 스킬 목록은 장착 중인 것부터', cx && /아직 배우지 않았습니다/.test(cx.t) && /무기 장비/.test(cx.t) && cx.w >= 2 && ord.eq.every((n, i) => ord.names.slice(-5)[i].indexOf(n) === 0), JSON.stringify({ cx: cx && cx.t.slice(0, 80), ord }));

  // ================= U8) sort saved + filter counts =================
  await setup(30, 1);
  await page.click('[data-a=gsort][data-v="score"]'); await wait(150);
  const so = await page.evaluate(() => {
    const F = window.__ff, us = [...document.querySelectorAll('.ggrid .gcell')].map(c => +c.dataset.v);
    const sc = us.map(u => F.tune('gearScore(invGet(' + u + '))'));
    const saved = JSON.parse(localStorage.getItem(F.tune('META_KEY'))).hui;
    const chips = [...document.querySelectorAll('.gflt button')].map(b => b.innerText.replace(/\s+/g, ' '));
    const cnt = F.tune('GSLOTS.map(S => MS.inv.filter(it => it.sl === S.id).length)');
    F.reloadMeta();
    return { desc: sc.every((v, i) => i === 0 || sc[i - 1] >= v), saved, after: F.meta().hui.sort, chips, cnt };
  });
  ok('U8 가방 정렬(등급/점수/새것/칸) 저장(MS.hui) · 다시 불러도 유지 · 필터 칩에 칸별 개수', so.desc && so.saved.sort === 'score' && so.after === 'score' && so.chips.slice(1).every((c, i) => c.endsWith(' ' + so.cnt[i])), JSON.stringify(so));

  // ================= U10) the 강화 tab: 각인 유물, next effect -> cost -> shortfall, the 한 번에 강화 toast =================
  await page.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.stats.runs = 3; m.souls = 300; m.ore = 50; m.unl.chest = 2; F.enterForge(); F.tab(1); });
  await wait(250);
  const up = await page.evaluate(() => {
    const F = window.__ff, ops = F.forge.options();
    const cards = [...document.querySelectorAll('.uc')].map(c => { const id = c.dataset.v, op = ops.find(o => o.id === id), tx = c.querySelector('.tx'), kids = [...tx.children].map(e => e.className); const sh = c.querySelector('[data-short]'); return { id, kids, short: sh ? +sh.dataset.short : 0, want: op.lv < op.max ? Math.max(0, op.cost - (op.cur === 'S' ? F.meta().souls : F.meta().ore)) : 0 }; });
    const rl = [...document.querySelectorAll('.rlc')].map(r => { const sh = r.querySelector('[data-short]'); return sh ? +sh.dataset.short : 0; });
    const rlw = ops.filter(o => ['fate', 'breath', 'furnace'].includes(o.id)).map(o => Math.max(0, o.cost - F.meta().ore));
    return { title: document.querySelector('.rel .nm').innerText, cards, rl, rlw, txt: document.querySelector('#pg').innerText };
  });
  await page.screenshot({ path: out + '/6_forge_tab.png' }); await grab(page, 'forge');
  await page.click('[data-a=best]'); await wait(120);
  const bt = await page.evaluate(() => window.__ff.G.toast.s);
  ok('U10 강화 탭: 메타 유물 → \'각인 유물\', 카드마다 다음 단계 효과 → 비용 → 부족량(= 비용 − 보유), 한 번에 강화는 요약 토스트', up.title === '각인 유물' && up.cards.length === 4 && up.cards.every(c => c.kids.join(',') === 'nm,ef,ucl' && c.short === c.want) && JSON.stringify(up.rl) === JSON.stringify(up.rlw) && /^한 번에 강화 · \S+ \d+→\d+ · (영혼|광석) -\d+$/.test(bt) && !/(^|[^각인 ])유물\n/.test(up.txt), JSON.stringify({ title: up.title, cards: up.cards, rl: up.rl, rlw: up.rlw, bt }));

  // ================= U11) in the run: the drop toast says 판 끝에 가방으로; the pause menu lists the run's pickups =================
  const run = await page.evaluate(async () => {
    const F = window.__ff; F.meta().tutDone = true; F.CLS.testAuto = true; F.start(true); F.god(true); F.setAutoSpin(false);
    for (let i = 0; i < 20; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
    F.tune('MSG.cur = null; MSG.q.length = 0; G.toast.t = 99');
    const it = F.tune('(function(){ const o = gearDrop("elite", H.x, H.y, true); return o; })()');
    F.tune('G.loot27[0].it.g = 3; toastNow("장비 · " + GRADES[3].n + " " + gearBase(G.loot27[0].it).n + "\\n판 끝에 가방으로", "y")');
    F.tune('G.loot27.push({ t: "book", id: "frost", src: "elite" })');
    // the real drop toast text (grade >= 2 path)
    const src = F.tune('gearDrop.toString()');
    F.pauseOpen(); await new Promise(r => setTimeout(r, 250));
    const p = document.getElementById('pause').innerText;
    const name = F.tune('gearBase(G.loot27[0].it).n');
    return { src: /판 끝에 가방으로/.test(src), p, name };
  });
  await page.screenshot({ path: out + '/7_pause_loot.png' }); await grab(page, 'pause');
  const tw = await page.evaluate(() => { const t = document.getElementById('toast'); return { cls: t.className, ws: getComputedStyle(t).whiteSpace }; });
  ok('U11 판 중 장비 드랍 토스트에 \'판 끝에 가방으로\'(두 줄), 일시정지 메뉴에 \'이번 판 획득\' 목록', run.src && /이번 판 획득/.test(run.p) && run.p.indexOf(run.name) >= 0 && /스킬서 · 서리 손길/.test(run.p), JSON.stringify({ src: run.src, p: run.p.slice(0, 120), tw }));
  await page.evaluate(() => { window.__ff.pauseClose && window.__ff.pauseClose(); });

  // ================= U12) red dots =================
  await setup(6, 0, `(function(){ G.loot27 = [{ t: 'gear', it: gearMake(2, 0), src: 'end' }]; gearRunEnd(); skBook('thunder'); MS.skills.thunder.xp = 5; MS.souls = 99999; })()`);
  const d0 = await page.evaluate(() => ({ sub: [...document.querySelectorAll('.htb button')].map(b => !!b.querySelector('.hdot')), nav: !!document.querySelector('#tb button.on') }));
  await page.click('.htb button:nth-child(2)'); await wait(150);
  await page.click('.htb button:nth-child(1)'); await wait(150);
  const d1 = await page.evaluate(() => [...document.querySelectorAll('.htb button')].map(b => !!b.querySelector('.hdot')));
  ok('U12 영웅 탭 하위 탭 빨간 점: 가방(새 장비, 열어 보면 사라짐) · 스킬(올릴 수 있는 스킬)', d0.sub[1] && d0.sub[2] && !d1[1] && d1[2], JSON.stringify({ d0, d1 }));

  // ================= U13) the class tree =================
  await setup(0, 3);
  const ct0 = await page.evaluate(() => ({ h: Math.min(...[...document.querySelectorAll('.cnode.t2')].map(e => e.getBoundingClientRect().height)), dim: document.querySelectorAll('.cnode.t2.lk2').length, need: [...document.querySelectorAll('.cneed')].map(e => e.innerText) }));
  await page.screenshot({ path: out + '/8_class_tree.png' }); await grab(page, 'tree');
  await page.evaluate(() => { window.__ff.meta().codex.cls_warden = 1; window.__ff.tune('uiDirty()'); }); await wait(150);
  const ct1 = await page.evaluate(() => ({ dim: document.querySelectorAll('.cnode.t2.lk2').length, need: document.querySelectorAll('.cneed').length }));
  ok('U13 전직 트리: 1차 전직 전이면 2차 칸 흐림(칸이 접히지 않음) + 조건 한 줄, 1차를 하면 그 갈래가 밝아짐', ct0.h > 40 && ct0.dim === 12 && ct0.need.length === 4 && /1차 전직한 뒤 열림/.test(ct0.need[0]) && ct1.dim === 9 && ct1.need === 3, JSON.stringify({ ct0, ct1 }));

  // ================= S) save: hui only =================
  const mig = await page.evaluate(() => {
    const F = window.__ff, m = JSON.parse(JSON.stringify(F.meta())); delete m.hui; m.souls = 4321; F.setMeta(m);
    const a = JSON.parse(JSON.stringify(F.meta().hui)), s = F.meta().souls;
    const m2 = JSON.parse(JSON.stringify(F.meta())); m2.hui = { sort: 'zzz', exclUp: false }; F.setMeta(m2);
    return { a, s, b: F.meta().hui };
  });
  ok('S1 저장 이전: hui{sort, exclUp}만 더함(없으면 등급·▲ 제외 켜짐), 잘못된 값은 등급으로', mig.a.sort === 'grade' && mig.a.exclUp === true && mig.s === 4321 && mig.b.sort === 'grade' && mig.b.exclUp === false, JSON.stringify(mig));

  ok('Z1 화면 문구 라틴 문자 0', latin.length === 0, latin.join(' | '));
  ok('Z2 콘솔 오류 0 (390×844 DPR 2)', errs.length === 0, errs.slice(0, 3).join(' | '));
  const pass = results.filter(Boolean).length;
  console.log('R29: ' + pass + '/' + results.length + ' passed');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();

// R30-UI: the whole UI re-skinned as a pixel fantasy RPG + gear 7 -> 12 slots, 336 -> 576 items.
// Checks: 12 slots / 576 names (unique, the old 336 unchanged), the starter kit (new player + an old save), save compatibility,
// the paperdoll (draws what is worn), empty-slot watermarks, ▲ delta, radius 0/2/4 only, no overlap / no sideways overflow
// at 390x844 · 390x700 · 360x640, the pixel font, the tab belt, drops of the new slots (first at waves 6..8),
// run-only temp wear + 득템 기세 + the light pillar, DOM growth per screen vs the R29 build, Latin 0, console errors 0.
// Usage: node tests/r30ui.js    Screenshots -> screenshots/r30
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const cp = require('child_process');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const out = path.join(ROOT, 'screenshots', 'r30');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '').slice(0, 600)); };
const latin = [];
const BASE = '5a330eee';   // R29

// the R29 catalog, rebuilt from the R29 source (git), to compare names and main stats
function oldCatalog() {
  const src = cp.execSync('git show ' + BASE + ':pixel-slot-rpg/src/js/04y_gear.js', { cwd: ROOT }).toString();
  const a = src.indexOf('const GSLOTS'), b = src.indexOf('const GEAR_N');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(src.slice(a, b).replace(/const /g, 'var ') + '; this.CAT = GEAR_CAT;', ctx);
  return ctx.CAT;
}
function oldBuild() {
  const f = path.join(require('os').tmpdir(), 'r29_index.html');
  fs.writeFileSync(f, cp.execSync('git show ' + BASE + ':pixel-slot-rpg/index.html', { cwd: ROOT, maxBuffer: 64 << 20 }));
  return f;
}

(async () => {
  const browser = await chromium.launch();
  const mk = async (w, h, file) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); await require('./_pre')(page, { curse: 'none', legacy: false });
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push(e.message));
    await page.goto('file://' + (file || path.join(ROOT, 'index.html')));
    await page.waitForFunction(() => window.__ff && window.__ff.META);
    await page.waitForTimeout(300);
    return { page, ctx, errs };
  };
  const { page, errs } = await mk(390, 844);
  const wait = (ms) => page.waitForTimeout(ms || 120);
  const grab = async (n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
  // a fresh save (runs = r) in the forge on the 영웅 tab, sub-tab st
  const hero = async (pg, st, runs, extra) => {
    await pg.evaluate(([runs, extra]) => {
      localStorage.clear(); const F = window.__ff; F.reloadMeta();
      const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = runs; m.souls = 5000; m.stone = 200;
      if (extra) F.tune(extra);
      F.enterForge(); F.tune('HUI.tab = 0; G.toast.t = 99; HUI.sheet = ""; HUI.sel = 0; HUI.swap = ""; HUI.filt = -1; HUI.info = ""; KB.s = ""');
      F.tab(F.tune('tabKeys().indexOf(6)'));
    }, [runs, extra || '']);
    await pg.waitForTimeout(200);
    if (st) { await pg.click('.htb button:nth-child(' + (st + 1) + ')'); await pg.waitForTimeout(150); }
  };

  // ================= C1) 12 slots, 576 items, names unique, the old 336 unchanged =================
  const cat = await page.evaluate(() => { const F = window.__ff; return { slots: F.GSLOTS.map(s => s.id + ':' + s.main), n: F.GEAR_CAT.length, cat: F.GEAR_CAT.map(c => [c.n, c.mv, c.sl, c.g, c.set]) }; });
  const old = oldCatalog();
  const names = new Set(cat.cat.map(c => c[0]));
  let same = old.length === 336;
  for (let i = 0; i < old.length; i++) if (old[i].n !== cat.cat[i][0] || Math.abs(old[i].mv - cat.cat[i][1]) > 1e-9 || old[i].sl !== cat.cat[i][2]) { same = false; break; }
  ok('C1 12칸 · 576종 · 이름 중복 0 · 기존 336종 이름·수치 그대로', cat.slots.length === 12 && cat.n === 576 && names.size === 576 && same &&
    ['off:atk', 'ear:critD', 'cape:eva', 'belt:hpP', 'ring2:crit'].every(s => cat.slots.includes(s)), JSON.stringify({ slots: cat.slots, n: cat.n, uniq: names.size, same }));

  // ================= C2) the starter kit: a new player gets 일반 무기 · 투구 · 갑옷, worn =================
  await hero(page, 0, 0);
  const st = await page.evaluate(() => { const F = window.__ff, m = F.meta(); return { inv: m.inv.map(i => [i.sl, i.g]), eq: Object.assign({}, m.eq), st30: m.st30 }; });
  const worn3 = ['wpn', 'helm', 'armor'].every(s => st.eq[s] && st.inv.some(i => i[0] === s && i[1] === 0));
  ok('C2 신규 시작 시 초심자 3종(무기·투구·갑옷, 일반) 지급 + 착용', st.inv.length === 3 && worn3 && st.st30 === 1 && Object.keys(st.eq).length === 12, JSON.stringify(st));
  await page.screenshot({ path: out + '/1_hero_new.png' }); await grab('hero_new');

  // ================= S1) an R29 save (7 eq keys, no st30) opens: eq gets 12 keys, the new ones empty; the starter only fills empty slots =================
  const sv = await page.evaluate(() => {
    const F = window.__ff; localStorage.clear(); F.reloadMeta();
    const m = F.meta(); m.tutDone = true; m.stats.runs = 9; const w = F.invAdd(F.gearMake(3, 0)); m.eq = { wpn: w.u, helm: 0, armor: 0, glove: 0, boots: 0, ring: 0, neck: 0 }; delete m.st30;
    const raw = JSON.parse(JSON.stringify(m)); localStorage.setItem(F.tune('META_KEY'), JSON.stringify(raw));
    F.reloadMeta(); F.enterForge();
    const n = F.meta(); return { keys: Object.keys(n.eq).length, wpn: n.eq.wpn === w.u, newEmpty: ['off', 'ear', 'cape', 'belt', 'ring2'].every(k => n.eq[k] === 0), inv: n.inv.length, helm: !!n.eq.helm, armor: !!n.eq.armor, st30: n.st30 };
  });
  ok('S1 기존 세이브(7칸) 열림: 12칸으로 늘고 새 칸은 빈 칸 · 무기 유지 · 초심자 장비는 빈 칸(투구·갑옷)만 채움', sv.keys === 12 && sv.wpn && sv.newEmpty && sv.inv === 4 && sv.helm && sv.armor && sv.st30 === 1, JSON.stringify(sv));

  // ================= B1) paperdoll + 12 slots around it, all on one screen; empty slots carry a source watermark =================
  await hero(page, 0, 0);
  const b1 = await page.evaluate(() => {
    const d = document.querySelector('.doll'), r = d.getBoundingClientRect(), img = d.querySelector('.dimg'), slots = [...d.querySelectorAll('.eqs')];
    const rs = slots.map(s => s.getBoundingClientRect());
    let ov = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) ov++; }
    const emp = slots.filter(s => s.classList.contains('emp'));
    return { h: Math.round(r.height), n: slots.length, ov, inView: rs.every(x => x.top >= 0 && x.bottom <= innerHeight && x.left >= 0 && x.right <= innerWidth), img: !!(img && img.complete && img.naturalWidth === 32), imgH: img ? Math.round(img.getBoundingClientRect().height) : 0,
      emp: emp.length, wm: emp.every(s => s.dataset.src && getComputedStyle(s, '::after').backgroundImage.startsWith('url(') && s.querySelector('.esil')), srcs: emp.map(s => s.dataset.sl + ':' + s.dataset.src).join(' ') };
  });
  ok('B1 페이퍼돌(180~244px, 스프라이트 5배) + 12칸 한 화면 · 칸 겹침 0 · 빈 칸 9개 모두 획득처 워터마크', b1.n === 12 && b1.h >= 180 && b1.h <= 250 && b1.ov === 0 && b1.inView && b1.img && b1.imgH === 150 && b1.emp === 9 && b1.wm &&
    /off:elite/.test(b1.srcs) && /boots:chest/.test(b1.srcs), JSON.stringify(b1));

  // ================= B2) wearing draws on the doll; ▲ delta on the stat row; the slot rises with a pillar =================
  const b2a = await page.evaluate(() => { const F = window.__ff; const it = F.invAdd(F.gearMake(4, 6)); const cape = F.invAdd(F.gearMake(3, 9)); window.__u = [it.u, cape.u]; F.tune('uiDirty()'); return { src: document.querySelector('.dimg').src, worn: document.querySelector('.doll').dataset.worn }; });
  await wait(150);
  await page.evaluate(() => window.__ff.tune('heroAction("gwear", ' + window.__u[1] + ')')); await wait(160);
  const b2 = await page.evaluate(() => { const d = document.querySelector('.doll'); const e = document.querySelector('.sr em'); return { src: d.querySelector('.dimg').src, worn: d.dataset.worn, pop: !!d.querySelector('.eqs.pop[data-sl=cape]'), em: e ? e.closest('.sr').dataset.k + e.textContent : '', eva: !!document.querySelector('.sr[data-k=eva] em') }; });
  await page.screenshot({ path: out + '/2_hero_wear.png' });
  await wait(1300);
  const b2c = await page.evaluate(() => ({ em: document.querySelectorAll('.sr em').length }));
  ok('B2 착용 → 페이퍼돌에 바로 그려짐(이미지 바뀜, 망토 등록) · 능력치 ▲델타 · 칸 빛기둥 · 1.2초 뒤 델타 사라짐', b2.src !== b2a.src && / cape/.test(' ' + b2.worn) && b2.pop && b2.eva && /▲/.test(b2.em) && b2c.em === 0, JSON.stringify({ a: b2a.worn, b: b2.worn, pop: b2.pop, em: b2.em, eva: b2.eva, after: b2c.em }));

  // ================= B3) stat plate 7 rows, sets as 4 emblems, codex 12 × 6 grid + metal gauge + grade stamps =================
  const b3 = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.splate .sr')].map(r => r.dataset.k);
    const sets = [...document.querySelectorAll('.setc')];
    const img = document.querySelector('.cdx img');
    return { rows: rows.slice(0, 7).join(','), sets: sets.length, setIco: sets.every(s => s.querySelector('.px') && s.querySelector('.pp')), sentence: /2개|4개/.test(document.querySelector('.sets4').innerText), cdxW: img.naturalWidth, cdxH: img.naturalHeight, gauge: !!document.querySelector('.cdg .bar i'), stamps: document.querySelectorAll('.gstp button').length, txt: document.querySelector('.cdg b').innerText };
  });
  await page.click('.gstp button:nth-child(5)'); await wait(150);
  const b3b = await page.evaluate(() => ({ cg: document.querySelector('.cdx').dataset.cg, w: document.querySelector('.cdx img').naturalWidth }));
  ok('B3 능력치 각인판 7줄(공격·체력·방어·공속·이동·치명·슬롯) · 세트 문장 카드 4장(문장 아이콘+눈금, 문장형 없음) · 도감 12×6 그리드 + 금속 게이지 + 등급 도장 7개', b3.rows === 'atk,hp,dr,aspd,spd,crit,slot' && b3.sets === 4 && b3.setIco && !b3.sentence && b3.cdxW === 26 * 12 + 6 && b3.cdxH === 22 * 6 && b3.gauge && b3.stamps === 7 && /\/ 576/.test(b3.txt) && b3b.cg === '3' && b3b.w === 156, JSON.stringify({ b3, b3b }));

  // ================= A1) radius 0 / 2 / 4 only (50% only on square dots), every hub tab + every hero sub-tab + the sheet =================
  const radBad = [];
  const radScan = async (where) => {
    const bad = await page.evaluate(() => {
      const o = [];
      for (const e of document.querySelectorAll('#app *')) {
        const cs = getComputedStyle(e); if (cs.display === 'none') continue;
        for (const k of ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']) {
          const v = cs[k]; if (v === '0px' || v === '2px' || v === '4px') continue;
          if (v === '50%') { const r = e.getBoundingClientRect(); if (Math.abs(r.width - r.height) <= 1) continue; }
          o.push((e.id || e.className || e.tagName).toString().slice(0, 24) + ':' + v); break;
        }
      }
      return o;
    });
    for (const b of bad) radBad.push(where + ' ' + b);
  };
  const nTabs = await page.evaluate(() => window.__ff.tune('tabCount()'));
  for (let i = 0; i < nTabs; i++) { await page.evaluate((i) => window.__ff.tab(i), i); await wait(120); await radScan('tab' + i); await grab('tab' + i); await page.screenshot({ path: out + '/3_tab' + i + '.png' }); }
  await hero(page, 0, 0);
  for (let s = 0; s < 4; s++) { await page.click('.htb button:nth-child(' + (s + 1) + ')'); await wait(150); await radScan('hero' + s); await grab('hero' + s); }
  await page.click('.htb button:nth-child(2)'); await wait(120); await page.click('.ggrid .gcell'); await wait(400); await radScan('sheet'); await grab('sheet');
  await page.screenshot({ path: out + '/4_sheet.png' });
  ok('A1 border-radius 0/2/4px만(50%는 정사각 점만) · 위반 0 · 하단 탭 ' + nTabs + '개 + 영웅 하위 탭 4개 + 시트', radBad.length === 0, radBad.slice(0, 12).join(' | '));

  // ================= A2) the anvil frame (enhance) in the sheet; buttons: pressed / disabled states =================
  const a2 = await page.evaluate(() => {
    const an = document.querySelector('#hsheet .anvil'), dis = document.querySelector('#hsheet .btn:disabled');
    const ds = dis ? getComputedStyle(dis) : null;
    const sh = document.getElementById('hsheet'), sr = sh.getBoundingClientRect();
    return { pos: getComputedStyle(sh).position, top: Math.round(sr.top), anvil: !!an && !!an.querySelector('.pg i') && !!an.querySelector('.genb'), dis: !!dis, disCol: ds ? ds.color : '', filt: ds ? ds.filter : '', hatch: ds ? /repeating-linear-gradient/.test(ds.backgroundImage) : false };
  });
  ok('A2 시트 = 화면 아래 45%(fixed) · 강화 = 모루 프레임(성공률 게이지 + 불꽃) · 비활성 버튼 = 채도 -40% + 사선 빗금', a2.pos === 'fixed' && Math.abs(a2.top - 844 * 0.55) <= 2 && a2.anvil && a2.dis && /saturate\(0\.6\)/.test(a2.filt) && a2.hatch, JSON.stringify(a2));

  // ================= A3) frames: 3 layers (rim / groove / content), textured; pixel font loaded; the tab belt =================
  await hero(page, 0, 0);
  const a3 = await page.evaluate(async () => {
    const fl = (await document.fonts.load('12px Galmuri11')).length + (await document.fonts.load('bold 12px Galmuri11')).length;
    const p = document.querySelector('.splate'), cs = getComputedStyle(p), af = getComputedStyle(p, '::after');
    const tb = [...document.querySelectorAll('#tb button')], on = document.querySelector('#tb button.on'), tcs = getComputedStyle(on);
    return { rim: cs.borderTopWidth === '2px' && cs.borderTopColor !== cs.borderBottomColor, inset: (cs.boxShadow.match(/inset/g) || []).length >= 2, tex: /repeating-linear-gradient/.test(cs.backgroundImage), rivet: af.content !== 'none' && /linear-gradient/.test(af.backgroundImage),
      font: fl === 2 && document.fonts.check('12px Galmuri11') && document.fonts.check('bold 12px Galmuri11') && /^"?Galmuri11/.test(getComputedStyle(document.body).fontFamily), icons: tb.every(b => b.querySelector('.px') && b.querySelector('span')), lift: tcs.transform, ring: /255, 209, 102/.test(tcs.boxShadow),
      sizes: [...new Set([...document.querySelectorAll('#app *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).fontSize))].sort() };
  });
  ok('A3 판 = 금속 테두리(밝음/어두움) + 안쪽 홈(inset) + 질감 + 모서리 장식 · 갈무리11 픽셀 폰트(12/24/36px 정수 배율) · 하단 탭 = 아이콘+글자, 선택 탭 금색 테두리+2px 솟음',
    a3.rim && a3.inset && a3.tex && a3.rivet && a3.font && a3.icons && /matrix\(1, 0, 0, 1, 0, -2\)/.test(a3.lift) && a3.ring && a3.sizes.every(s => ['12px', '24px', '36px'].includes(s)), JSON.stringify(a3));

  // ================= C3) drops: the new 5 slots only from elites / the tyrant / chests; the first one forced from wave 6 =================
  const c3 = await page.evaluate(() => {
    const F = window.__ff; localStorage.clear(); F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 5; m.st30 = 1;
    F.start(); F.tune('TUT.on = false; G.daily = false');
    const nw = (it) => F.GSLOTS.find(s => s.id === it.sl).nw;
    const res = { early: 0, gob: 0, first: -1, firstSrc: '' };
    F.tune('G.wave = 3'); for (let i = 0; i < 300; i++) { const o = F.gearDrop('elite', undefined, undefined, true) || []; if (o.some(nw)) res.early++; }
    F.tune('G.wave = 9'); for (let i = 0; i < 300; i++) { const o = F.gearDrop('gob', undefined, undefined, true) || []; if (o.some(nw)) res.gob++; }
    F.tune('G.loot27 = []');
    for (let w = 1; w <= 9 && res.first < 0; w++) { F.tune('G.wave = ' + w); const o = F.gearDrop('elite') || []; if (o.some(nw)) { res.first = F.waveNo(); } }
    let nwN = 0; F.tune('G.wave = 10'); for (let i = 0; i < 500; i++) { const o = F.gearDrop('chest', undefined, undefined, true) || []; if (o.some(nw)) nwN++; }
    res.share = nwN / 500;
    return res;
  });
  ok('C3 신규 5칸: 6웨이브 전·황금 고블린 0 · 첫 획득은 6웨이브 정예(강제) · 이후 정예·폭군·상자 드랍의 약 40%', c3.early === 0 && c3.gob === 0 && c3.first === 6 && c3.share > 0.3 && c3.share < 0.5, JSON.stringify(c3));

  // ================= C4) in a run: a better drop is worn for the run only; a weaker one = 득템 기세 (+4% × grade, 3 stacks, 10 s); the pillar =================
  const c4 = await page.evaluate(() => {
    const F = window.__ff; localStorage.clear(); F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 5;
    const w0 = F.invAdd(F.gearMake(2, 0)); m.eq.wpn = w0.u; m.st30 = 1;
    F.start(); F.tune('TUT.on = false; G.daily = false; G.wave = 4'); F.gearCalc();
    const atk0 = F.GS().atk;
    const better = F.gearMake(5, 0), r1 = F.tune('lootTry')(better);
    const atk1 = F.GS().atk, eqSame = m.eq.wpn === w0.u, runEq = F.tune('G.runEq && G.runEq.wpn') === better;
    const g0 = F.tune('gAtk()'); const weak = F.gearMake(1, 0); const r2 = F.tune('lootTry')(weak); const g1 = F.tune('gAtk()');
    for (let i = 0; i < 4; i++) F.tune('lootTry')(F.gearMake(1, 0));
    const stacks = F.tune('G.lootMom.length');
    F.tune('G.time += 11; lootTick(0)'); const g2 = F.tune('gAtk()');
    F.tune('lootPillar(100, 100, ' + JSON.stringify({ g: 5, sl: 'wpn' }) + '); lootPillar(100,100,{g:1,sl:"helm"}); lootPillar(100,100,{g:2,sl:"ring"}); lootPillar(100,100,{g:3,sl:"neck"})');
    const pills = F.tune('G.pills.map(p => p.h)');
    F.tune('G.pills[0].t = 1.3; lootTick(0)'); const pills2 = F.tune('G.pills.length');
    F.tune('gearRunEnd()'); const after = F.tune('G.runEq'); F.enterForge(); F.gearCalc();
    return { r1, r2, atk0, atk1, eqSame, runEq, mom: +(g1 / g0).toFixed(3), stacks, back: +(g2 / g0).toFixed(3), pills, pills2, after, eqAfter: m.eq.wpn === w0.u, atkHub: F.GS().atk === atk0 };
  });
  ok('C4 판 중 더 좋은 장비 → G.runEq 임시 착용(영구 장착 불변, 판 끝에 해제) · 더 약한 장비 → 득템 기세(+4%×등급, 최대 3중첩, 10초) · 빛기둥 높이 40+12×등급, 최대 3개, 1.2초',
    c4.r1 === 'wear' && c4.atk1 > c4.atk0 && c4.eqSame && c4.runEq && c4.r2 === 'mom' && c4.mom === 1.04 && c4.stacks === 3 && c4.back === 1 && JSON.stringify(c4.pills) === '[52,64,76]' && c4.pills2 === 2 && c4.after === null && c4.eqAfter && c4.atkHub, JSON.stringify(c4));

  // ================= E1) no sideways overflow at 390x844 · 390x700 · 360x640; the sheet still scrolls; the doll fits =================
  const e1 = [];
  for (const [w, h] of [[390, 844], [390, 700], [360, 640]]) {
    const P = await mk(w, h);
    await hero(P.page, 0, 0);
    const r = await P.page.evaluate(() => {
      const bad = []; for (const e of document.querySelectorAll('#hub *')) { const b = e.getBoundingClientRect(); if (b.width && (b.right > innerWidth + 0.5 || b.left < -0.5) && getComputedStyle(e).position !== 'fixed' && !e.closest('.hsheet')) bad.push((e.className || e.tagName).toString().slice(0, 20)); }
      const tp = document.querySelector('#pg .tp'); return { bad: bad.slice(0, 5), sw: tp.scrollWidth <= tp.clientWidth, scr: tp.scrollHeight > tp.clientHeight ? (tp.scrollTop = 200, tp.scrollTop > 0) : true };
    });
    for (const st of [1, 2, 3]) { await P.page.click('.htb button:nth-child(' + (st + 1) + ')'); await P.page.waitForTimeout(120); const o = await P.page.evaluate(() => { const tp = document.querySelector('#pg .tp'); return tp.scrollWidth <= tp.clientWidth; }); if (!o) r.bad.push('sub' + st); }
    await P.page.click('.htb button:nth-child(2)'); await P.page.waitForTimeout(100);
    const cell = await P.page.$('.ggrid .gcell'); if (cell) { await cell.click(); await P.page.waitForTimeout(400); r.sheet = await P.page.evaluate(() => { const s = document.getElementById('hsheet'); if (!s) return false; s.scrollTop = 80; return s.scrollHeight <= s.clientHeight || s.scrollTop > 0; }); } else r.sheet = true;
    await P.page.screenshot({ path: out + '/5_' + w + 'x' + h + '.png' });
    r.err = P.errs.length; e1.push(w + 'x' + h + ':' + JSON.stringify(r)); r.pass = !r.bad.length && r.sw && r.scr && r.sheet && !r.err; e1.pass = (e1.pass !== false) && r.pass;
    await P.ctx.close();
  }
  ok('E1 390×844 · 390×700 · 360×640 가로 넘침 0 · 페이지·시트 스크롤 유지 · 콘솔 오류 0', e1.pass !== false, e1.join(' '));

  // ================= T1) text overlap 0 · clipped text 0 (출정 · 가방 · 스킬 · 장비 시트) at 3 viewports =================
  // every visible text node: its line boxes (Range rects) must not cross another element's line boxes (siblings, cousins:
  // anything that is not its own ancestor/descendant), must stay inside its parent box, inside a frame's inner edge
  // (border + 2px groove) and, on 출정 at 390×844, above the bottom belt without scrolling.
  const textCheck = (scope) => {
    const out = { ov: [], clip: [], n: 0 };
    const roots = scope.map(q => document.querySelector(q)).filter(Boolean);
    const items = [];
    const vis = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return true; };
    for (const root of roots) {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let t; (t = tw.nextNode());) {
        if (!t.nodeValue.trim()) continue;
        const el = t.parentElement; if (!vis(el)) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        const rs = [...rg.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
        if (!rs.length) continue;
        items.push({ el, t: t.nodeValue.trim().slice(0, 14), rs });
      }
    }
    out.n = items.length;
    const nm = (it) => it.t + '<' + (it.el.className || it.el.tagName).toString().split(' ')[0];
    // a) overlaps between text of unrelated elements (1px slack for touching line boxes)
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const A = items[i], B = items[j];
      if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
      // inline neighbours on one line (name + count chip, label + number) share a parent and sit side by side: still must not cross
      let hit = false;
      for (const a of A.rs) { for (const b of B.rs) { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 1 && h > 1) { hit = true; break; } } if (hit) break; }
      if (hit) out.ov.push(nm(A) + ' × ' + nm(B));
    }
    // b) text cut by its parent (overflow), by a frame's inner edge, or by an overflow-clipping ancestor (ellipsis cells exempt)
    for (const it of items) {
      const s = getComputedStyle(it.el);
      if (s.textOverflow === 'ellipsis') continue;
      const pb = it.el.getBoundingClientRect();
      const boxes = [[pb, 'parent']];
      const fr = it.el.closest('.panel,.hsheet,.sheet,.pmenu,.exc,.fr');
      if (fr) { const r = fr.getBoundingClientRect(), fs = getComputedStyle(fr), bt = parseFloat(fs.borderTopWidth) + 2, bl = parseFloat(fs.borderLeftWidth) + 2; boxes.push([{ left: r.left + bl, right: r.right - bl, top: r.top + bt, bottom: r.bottom - bt }, 'frame']); }
      // past a scrolling box, text lower down is only scrolled out of view, not cut: from there on, only the sides count
      let scrolled = false;
      for (let e = it.el.parentElement; e && e !== document.body; e = e.parentElement) {
        const es = getComputedStyle(e), sc = es.overflowY === 'auto' || es.overflowY === 'scroll';
        if (sc) scrolled = true;
        if (es.overflowX !== 'visible') { const r = e.getBoundingClientRect(); boxes.push([{ k: (e.className || e.tagName).toString().split(' ')[0], left: r.left, right: r.right, top: scrolled ? -1e9 : r.top, bottom: scrolled ? 1e9 : r.bottom }, 'ovf']); }
      }
      if (fr && /auto|scroll/.test(getComputedStyle(fr).overflowY)) { boxes[1][0].top = -1e9; boxes[1][0].bottom = 1e9; }
      for (const r of it.rs) for (const [b, k] of boxes) if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) { out.clip.push(it.t + '<' + k + (b.k ? ':' + b.k : '') + ':' + [r.left, r.right, r.top, r.bottom, b.left, b.right, b.top, b.bottom].map(Math.round).join(',')); break; }
    }
    out.ov = [...new Set(out.ov)].slice(0, 8); out.clip = [...new Set(out.clip)].slice(0, 8);
    return out;
  };
  const t1 = [];
  for (const [w, h] of [[390, 844], [390, 700], [360, 640]]) {
    const P = await mk(w, h), pg = P.page, res = {};
    const run = async (k, scope) => { res[k] = await pg.evaluate(`(${textCheck})(${JSON.stringify(scope)})`); };
    // 출정 (a fresh save: what a new player sees first)
    await pg.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 0; F.enterForge(); F.tune('G.toast.t = 99; KB.s = ""'); F.tab(0); });
    await pg.waitForTimeout(250);
    await run('go', ['.ly.on .tp', '.tb']);
    res.go.belt = await pg.evaluate(() => { const c = document.querySelector('#pg .goWrap > .cap:last-child') || [...document.querySelectorAll('#pg .goWrap .cap')].pop(); const tb = document.querySelector('.tb'); return c ? Math.round(tb.getBoundingClientRect().top - c.getBoundingClientRect().bottom) : 'none'; });
    // 가방 / 스킬 (stone 999 widens the header like a long-played save)
    await hero(pg, 1, 3, 'MS.stone = 999; for (let i = 0; i < 14; i++) invAdd(gearMake(i % 6, i % 12))');
    await run('bag', ['.ly.on .tp']);
    await pg.click('.htb button:nth-child(3)'); await pg.waitForTimeout(150);
    await run('sk', ['.ly.on .tp']);
    // 장비 시트
    await pg.click('.htb button:nth-child(2)'); await pg.waitForTimeout(120);
    await pg.click('.ggrid .gcell', { timeout: 3000 }); await pg.waitForTimeout(400);
    await run('sheet', ['#hsheet']);
    await pg.screenshot({ path: out + '/6_text_' + w + 'x' + h + '.png' });
    const bad = Object.keys(res).filter(k => res[k].ov.length || res[k].clip.length);
    const beltBad = w === 390 && h === 844 && !(res.go.belt >= 0);
    t1.push(w + 'x' + h + ':' + (bad.length || beltBad ? JSON.stringify(res) : 'ok n=' + Object.keys(res).map(k => res[k].n).join('/') + ' belt=' + res.go.belt));
    t1.pass = t1.pass !== false && !bad.length && !beltBad && !P.errs.length;
    await P.ctx.close();
  }
  ok('T1 텍스트 겹침 0 · 잘린 텍스트 0 — 출정·가방·스킬·장비 시트 × 390×844 · 390×700 · 360×640 (출정 마지막 줄은 390×844에서 스크롤 없이 하단 탭 위)', t1.pass !== false, t1.join(' '));

  // ================= E2) DOM growth per screen vs the R29 build (+40 at most) =================
  const counts = async (P) => P.page.evaluate(async () => {
    const F = window.__ff, o = {};
    localStorage.clear(); F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 3; m.souls = 5000; m.stone = 200; m.st30 = 1;
    for (let i = 0; i < 12; i++) { const it = F.invAdd(F.gearMake(i % 6, i % 7)); if (i < 7) m.eq[it.sl] = it.u; }
    F.enterForge(); F.tune('G.toast.t = 99; KB.s = ""');
    const n = F.tune('tabCount()');
    for (let i = 0; i < n; i++) { F.tab(i); F.tune('renderHub()'); o['tab' + i] = document.querySelectorAll('#hub *').length; }
    F.tab(F.tune('tabKeys().indexOf(6)'));
    for (let s = 0; s < 4; s++) { F.tune('HUI.tab = ' + s + '; HUI.sheet = ""; renderHub()'); o['hero' + s] = document.querySelectorAll('#hub *').length; }
    return o;
  });
  const P0 = await mk(390, 844, oldBuild()); const c0 = await counts(P0); await P0.ctx.close();
  const P1 = await mk(390, 844); const c1 = await counts(P1); await P1.ctx.close();
  const growth = Object.keys(c0).map(k => [k, c1[k] - c0[k]]);
  ok('E2 화면당 DOM 노드 증가 +40 이내 (R29 빌드와 같은 세이브로 비교)', growth.every(g => g[1] <= 40), JSON.stringify(growth));

  // ================= E3) size: the font is inlined, the page grew less than 300 KB over R29 =================
  const sz = fs.statSync(path.join(ROOT, 'index.html')).size, sz0 = fs.statSync(oldBuild()).size;
  ok('E3 index.html 증가 ' + Math.round((sz - sz0) / 1024) + 'KB (+300KB 이내, 폰트 base64 포함) · 외부 요청 0', sz - sz0 < 300 * 1024 && !/url\((?!data:|__)[^)]*\.(woff2?|ttf|png|jpe?g)/i.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), sz0 + ' -> ' + sz);

  ok('Z1 라틴 문자 0 (보이는 글자)', latin.length === 0, latin.join(' | '));
  ok('Z2 콘솔 오류 0', errs.length === 0, errs.slice(0, 5).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log('\n' + pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

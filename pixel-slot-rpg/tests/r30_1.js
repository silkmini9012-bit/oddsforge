// R30.1 part 2 — 초반 압살: start floor chip, the rush stretch, 심연 등급 0..20, six voice banks, sim30 targets.
// Checks: chip cycle / lock, the start floor's enemy numbers (+ the keeper, the room, souls / gear bonus), the rush's
// condition / effects / release, the grades' numbers / rules / rewards / record, save fields added only, the sim30
// targets (4 presets x 2 bots), 390x844 screenshots, latin 0, console errors 0.
// 390x844 DPR 2. Screenshots -> screenshots/r30_1. Usage: node tests/r30_1.js [simRunsPerCell=20]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r30_1');
fs.mkdirSync(out, { recursive: true });
const IDX = 'file://' + path.resolve(__dirname, '..', 'index.html');
const SIM_N = +process.argv[2] || 20;
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '').slice(0, 1400)); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: 'none', legacy: false });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(IDX); await page.waitForFunction(() => window.__ff && window.__ff.META); await page.waitForTimeout(300);
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);
  const FRESH = (extra) => page.evaluate((extra) => { const F = window.__ff; localStorage.clear(); F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.stats.runs = 3; if (extra) (new Function('m', 'F', extra))(m, F); return Object.keys(m); }, extra || '');
  const forgeGo = () => page.evaluate(() => { const F = window.__ff; F.enterForge(); F.tune('G.toast.t = 99; KB.s = ""'); F.tab(0); F.tune('renderHub()'); });

  // ---------- C1 the chips: hidden on a new save, locked before floor 3, cycle 1 -> 2 -> 3 -> 1 with floor 4 reached; 등급 0..20 wraps ----------
  await FRESH(); await forgeGo(); await page.waitForTimeout(200);
  const c1a = await page.evaluate(() => ({ sfc: !!document.querySelector('[data-a=sfc]'), ascc: !!document.querySelector('[data-a=ascc]') }));
  const c1b = await page.evaluate(() => { const F = window.__ff; const m = F.meta(); m.prog.bossKills = 1; m.stats.deepest = 2; F.tune('renderHub()'); const r = F.tune('sfCycle()'); return { r, sf: m.startFloor | 0, pick: F.tune('sfPick()'), lk: !!document.querySelector('[data-a=sfc].lk'), ascc: !!document.querySelector('[data-a=ascc]') }; });
  await page.evaluate(() => { const F = window.__ff; F.meta().stats.deepest = 4; F.tune('renderHub()'); });
  const cyc = [];
  for (let i = 0; i < 4; i++) { const b = await page.locator('[data-a=sfc]').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(120); cyc.push(await page.evaluate(() => [window.__ff.tune('sfPick()'), document.querySelector('[data-a=sfc] b').innerText])); }
  const asc = [];
  for (let i = 0; i < 22; i++) { await T('ascCycle()'); asc.push(await T('ascPick()')); }
  await T('MS.asc = 7; MS.startFloor = 3; renderHub()'); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/5_sortie_chips.png' }); await grab(page, 'sortie');
  const chipBox = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { a: r('[data-a=sfc]'), b: r('[data-a=ascc]'), go: r('[data-a=go]'), nav: r('#tabs') || r('.tabs') }; });
  ok('C1 chips: none on a new save; after a tyrant the floor chip is locked until floor 3 (tap = toast, stays 1); with floor 4 reached it cycles 1 → 2 → 3 → 1 (taps); 심연 등급 cycles 0..20 and wraps',
    !c1a.sfc && !c1a.ascc && c1b.r === false && c1b.pick === 1 && c1b.lk && c1b.ascc && JSON.stringify(cyc.map(c => c[0])) === '[2,3,1,2]' && cyc.every(c => c[1] === c[0] + '층') &&
    asc[0] === 1 && asc[19] === 20 && asc[20] === 0 && asc[21] === 1, JSON.stringify({ c1a, c1b, cyc, asc, chipBox }));

  // ---------- C2 a floor-3 start: wave 7 of floor 3 (its depthHp / depthDmg), the wave-7 room, the keeper at hand ----------
  await FRESH('m.prog.bossKills = 1; m.stats.deepest = 4; m.startFloor = 3; m.asc = 0;');
  const c2 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, t = F.tune; F.CLS.testAuto = true; F.KEEP.testOff = true; F.start(true); F.KEEP.testOff = false;
    const e = F.spawnEnemy(0, H.x + 40, H.y, 0), d = t('ET[0]');
    const o = { depth: G.depth, wave: G.wave, wn: t('waveNo()'), sf: G.sf, tier: t('RT.rooms[RT.node].tier'), kind: t('RT.rooms[RT.node].kind'), keep: t('KEEP.st'), comp: t('COMP.on'), cage: t("OBJ.some(o => o.k === 'cage')"),
      hp: e.mhp, hpX: Math.round(d.hp * t('waveHpM(7) * depthHp(3)')), dmg: +e.dmg.toFixed(3), dmgX: +(d.dmg * t('waveDmgM(7) * depthDmg(3)')).toFixed(3), rush: G.rush,
      soulBank: t('Math.round(100 * (1 + 0.1 * G.depth))'), gearShift: t('Math.max(0, (G.depth || 1) - 1) + ascGearShift()'), banner: G.banner.s + ' / ' + G.banner.sub };
    e.on = false; return o; });
  await page.waitForTimeout(400); await page.evaluate(() => { const F = window.__ff; F.MSG.cur = null; }); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/6_start_floor3.png' }); await grab(page, 'floor3');
  ok('C2 floor-3 start: depth 3, wave 7 (shown 31), in a wave-7 zone room, keeper joined (no cage), enemies = hp × waveHpM(7) × depthHp(3) and dmg × waveDmgM(7) × depthDmg(3); souls bank ×1.3, gear grade +2, no rush',
    c2.depth === 3 && c2.wave === 7 && c2.wn === 31 && c2.sf === 3 && c2.tier === 4 && c2.kind === 'zone' && c2.keep === 'joined' && c2.comp && !c2.cage && near(c2.hp, c2.hpX, 1) && near(c2.dmg, c2.dmgX, 0.01) && c2.soulBank === 130 && c2.gearShift === 2 && !c2.rush,
    JSON.stringify(c2));

  // ---------- C3 the rush: off on a new save; on for a strong save (waves 1..4: spawn x1.8, no breather); released at wave 5, on a deep start, or when a wave fails the check ----------
  await FRESH();
  const c3 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, t = F.tune, m = F.meta(), o = {};
    F.CLS.testAuto = true; F.start(true); o.fresh = { rush: G.rush, ratio: +(t('rushPow() / rushBase(1)')).toFixed(2) };
    m.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; F.start(true);
    o.mid = { rush: G.rush, ratio1: +(t('rushPow() / rushBase(1)')).toFixed(2), ratio4: +(t('rushPow() / rushBase(4)')).toFixed(2), rate: t('rushRate()'), banner: G.rushMsg, q: t('VOX.q.map(q => q.k)') };
    // a wave 1 clear inside the stretch: no breather (the next wave starts at once)
    for (const e of F.ENEMIES) e.on = false; G.waveSp = G.waveN; G.qIdx = G.qLen;
    for (let i = 0; i < 30 && G.wave === 1; i++) { if (F.EXPL.cur) F.explClose(); F.update(F.STEP); }
    o.mid.next = { wave: G.wave, steps: 'under 0.5 s', rush: G.rush, travel: G.travel };
    t('startWave(4)'); o.w4 = G.rush; t('startWave(5)'); o.w5 = { rush: G.rush, rate: t('rushRate()'), end: G.rushEnd && G.rushEnd.w };
    // a stretch broken in the middle: the power drops below 2x the wave's baseline
    F.start(true); m.blade = 1; m.life = 0; m.ward = 0; m.symc = 0; t('startWave(3)'); o.fail = { rush: G.rush, end: G.rushEnd && G.rushEnd.w };
    // a deep start never rushes
    m.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; m.prog.bossKills = 1; m.stats.deepest = 3; m.startFloor = 2; F.start(true); o.deep = { rush: G.rush, sf: G.sf, ok: t('rushOk(1)') };
    m.startFloor = 1;
    return o; });
  ok('C3 rush: a new save never (power ×1.00 of the baseline); a strong save (×5.86 at wave 1, ×2.81 at wave 4) gets "돌파 · 약한 적은 빨리 지나갑니다", spawn ×1.8, no breather after wave 1; released at wave 5, when a wave fails the 2× check, and on a deep start',
    !c3.fresh.rush && c3.mid.rush && c3.mid.rate === 1.8 && c3.mid.banner === '돌파 · 약한 적은 빨리 지나갑니다' && c3.mid.q.indexOf('rush_break') >= 0 && c3.mid.next.wave === 2 && c3.w4 && !c3.w5.rush && c3.w5.rate === 1 && c3.w5.end === 5 && !c3.fail.rush && c3.fail.end === 3 && !c3.deep.rush && c3.deep.sf === 2 && !c3.deep.ok,
    JSON.stringify(c3));
  // the rush on screen (a strong save, wave 1)
  await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; m.startFloor = 1; m.prog.bossKills = 0; F.start(true); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/7_rush_banner.png' }); await grab(page, 'rush');

  // ---------- C4 심연 등급: numbers per grade, the 4 rules, rewards, the class record + title ----------
  await FRESH('m.prog.bossKills = 1; m.stats.deepest = 2;');
  const c4 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, t = F.tune, m = F.meta(), o = { g: [] };
    F.CLS.testAuto = true;
    for (const a of [0, 1, 5, 10, 15, 20]) {
      m.asc = a; F.start(true);
      const e = F.spawnEnemy(0, H.x + 40, H.y, 0), hp = e.mhp, dmg = e.dmg; e.on = false;
      t('startWave(3)'); const q3 = G.qLen;
      o.g.push({ a, asc: G.asc, hp, dmg: +dmg.toFixed(3), q3, enr: t('bossEnrageT()'), soul: t('ascBankSouls(1000)'), shift: t('ascGearShift()'), rules: t('ascRuleList(G.asc)') });
    }
    const b = o.g[0];
    o.ratio = o.g.map(x => [+(x.hp / b.hp).toFixed(3), +(x.dmg / b.dmg).toFixed(3)]);
    // 15: the spring heals 15% (not 30%)
    m.asc = 15; F.start(true); H.hp = H.mhp * 0.5; const f = { k: 'fountain', x: H.x, y: H.y, used: false }; t('fountainUse')(f); o.spring = +((H.hp / H.mhp) - 0.5).toFixed(3);
    // 20: a nemesis from another floor is placed on this one
    F.tune('NM().list.length = 0; NM().list.push({ id: 77, nm: "잿불 그락", org: 0, lv: 3, tr: ["sw"], fl: 4, kills: 1, runs: 0, esc: 0 })');
    m.asc = 0; F.start(true); const n0 = t('RT.rooms.filter(r => r.nem).length');
    m.asc = 20; F.start(true); const n20 = t('RT.rooms.filter(r => r.nem).length');
    o.nem = [n0, n20]; t('NM().list.length = 0');
    // stones from the run's melted gear +6% a grade
    m.asc = 10; F.start(true); m.stone = 100; t('MS.stone = 200; ascBankStones(100)'); o.stone = m.stone;
    // the record: the tyrant falls on grade 12 -> ascBest[cls] = 12, the title, the voice
    m.asc = 12; F.start(true); const e = F.spawnEnemy(t('T_BOSS'), H.x + 30, H.y, 0); t('metaOnKill')(e); e.on = false;
    o.rec = { best: t('MS.ascBest')[H.cls], title: t('ascTitle(12)'), q: t('VOX.q.map(q => q.k)'), again: (t('ascOnBoss()'), t('VOX.q.filter(q => q.k === "asc_rec").length')) };
    m.asc = 0; return o; });
  const R = c4.ratio, g = c4.g;
  const numOk = c4.g.every((x, i) => Math.abs(x.hp - g[0].hp * (1 + 0.08 * x.a)) <= 1 && near(R[i][1], 1 + 0.05 * x.a, 0.01));   // HP is rounded to whole points
  ok('C4 심연 등급: enemy HP ×(1 + 0.08 a), damage ×(1 + 0.05 a); 5 = one more elite, 10 = 격노 at 30 s, 15 = the spring heals 15%, 20 = a nemesis for sure; souls ×(1 + 0.06 a), 강화석 +6% a grade (grade 10: 100 melted → 160), gear +1 every 10; the record per class with its title and asc_rec',
    numOk && g[2].q3 === g[0].q3 + 1 && g[1].q3 === g[0].q3 && g[3].enr === 30 && g[2].enr === 45 && near(c4.spring, 0.15, 0.001) && c4.nem[0] === 0 && c4.nem[1] === 1 &&
    g.every(x => x.soul === Math.round(1000 * (1 + 0.06 * x.a)) && x.shift === Math.floor(x.a / 10)) && c4.stone === 260 && g[5].rules.length === 4 && g[2].rules.length === 1 &&
    c4.rec.best === 12 && c4.rec.title === '심연 12등급 정복자' && c4.rec.q.indexOf('asc_rec') >= 0 && c4.rec.again <= 1,
    JSON.stringify({ ratio: R, g: g.map(x => [x.a, x.q3, x.enr, x.soul, x.shift, x.rules.length]), spring: c4.spring, nem: c4.nem, stone: c4.stone, rec: c4.rec }));

  // ---------- C5 the voice: six banks (20 lines), the start lines queue on a deep graded start ----------
  await FRESH('m.prog.bossKills = 1; m.stats.deepest = 4; m.startFloor = 2; m.asc = 15;');
  const c5 = await page.evaluate(() => {
    const F = window.__ff, t = F.tune; F.CLS.testAuto = true; F.start(true);
    const q = t('VOX.q.map(q => q.k)');
    const said = []; for (let i = 0; i < 60 * 30; i++) { if (F.EXPL.cur) F.explClose(); F.G.qIdx = F.G.qLen; for (const e of F.ENEMIES) e.on = false; F.update(F.STEP); }
    for (const l of t('SAY.log')) said.push(l.k);
    const banks = ['asc_start', 'asc_rule', 'start_floor', 'rush_break', 'asc_rec', 'camp_asc'].map(k => [k, (t('LN')[k] || []).length]);
    t('MS.asc = 4; window.__rw = rewardN; rewardN = function () { return 0; }; G.offline = null'); const camp = t('campPick()'); t('rewardN = window.__rw');
    return { q, said: said.filter(k => /asc_|start_floor/.test(k)), banks, camp }; });
  ok('C5 voice: 6 banks × 20 lines; a floor-2 grade-15 start queues start_floor → asc_start → asc_rule and speaks them; the camp line asks about the chosen grade (camp_asc)',
    c5.banks.every(b => b[1] === 20) && JSON.stringify(c5.q.filter(k => /asc_|start_floor/.test(k))) === '["start_floor","asc_start","asc_rule"]' && c5.said.length >= 2 && c5.camp[0] === 'camp_asc' && c5.camp[1].n === 4,
    JSON.stringify(c5));
  await page.waitForTimeout(200); await page.screenshot({ path: out + '/8_asc_start.png' }); await grab(page, 'asc');

  // ---------- C6 the permanent save: fields added only (startFloor, asc, ascBest) ----------
  const c6 = await page.evaluate(() => {
    const F = window.__ff; localStorage.clear(); F.reloadMeta(); const k0 = Object.keys(F.meta());
    const m = F.meta(); m.prog.bossKills = 1; m.stats.deepest = 4; F.tune('sfCycle(); ascCycle(); G.asc = 3; ascOnBoss(); saveMeta()');
    F.reloadMeta(); const k1 = Object.keys(F.meta()), m1 = F.meta();
    return { add: k1.filter(k => k0.indexOf(k) < 0), lost: k0.filter(k => k1.indexOf(k) < 0), v: [m1.startFloor, m1.asc, JSON.stringify(m1.ascBest)] }; });
  ok('C6 save: only startFloor · asc · ascBest are added (nothing removed), and they survive a reload', JSON.stringify(c6.add.sort()) === '["asc","ascBest","startFloor"]' && !c6.lost.length && c6.v[0] === 2 && c6.v[1] === 1, JSON.stringify(c6));

  // ---------- S1 sim30: 4 presets x 2 bots ----------
  const sim = await require('./sim30').run({ runs: SIM_N, presets: ['fresh', 'mid', 'hero7', 'legend7'], bots: ['walk', 'dash'], maxS: 900, browser });
  const C = sim.cells, keys = Object.keys(C);
  const tbl = keys.map(k => k + ' 파도 ' + C[k].wave + ' · 진입체력 ' + C[k].endHp + '% · 첫피격 ' + C[k].firstHit + 's · 1~4웨이브 ' + C[k].w4t + 's · 돌파 ' + C[k].rush + '/' + C[k].n + ' · 사망 ' + C[k].dead + '/' + C[k].n);
  console.log('SIM30\n  ' + tbl.join('\n  '));
  const s1 = keys.every(k => C[k].firstHit >= 0 && C[k].firstHit <= 90), s2 = keys.every(k => C[k].endHp >= 15 && C[k].endHp <= 45), s3 = keys.every(k => C[k].w4t >= 0 && C[k].w4t <= 75), s4 = near(C['fresh/walk'].wave, 7.5, 0.5);
  ok('S1 sim30 첫 피격 ≤ 90 s (every preset × bot, average)', s1, keys.map(k => k + ' ' + C[k].firstHit).join(' · '));
  ok('S2 sim30 마지막 웨이브 진입 체력 15~45% (every preset × bot)', s2, keys.map(k => k + ' ' + C[k].endHp).join(' · '));
  ok('S3 sim30 1~4웨이브 ≤ 75 s (every preset × bot)', s3, keys.map(k => k + ' ' + C[k].w4t).join(' · '));
  ok('S4 sim30 새 세이브 평균 도달 웨이브 7.5 ± 0.5 (walk bot; dash bot ' + C['fresh/dash'].wave + ')', s4, 'fresh/walk ' + C['fresh/walk'].wave + ' · errors ' + sim.errs.length);

  ok('Z1 no latin on screen', latin.length === 0, latin.join(' | '));
  ok('Z2 no console errors (page + sim)', errs.length === 0 && sim.errs.length === 0, errs.concat(sim.errs).slice(0, 3).join(' | '));
  console.log('R30.1: ' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(0);
})();

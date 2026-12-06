// R16: the hero's own sword. One smooth range curve (tier 1 reaches before the foe does), the sword grows with the wave,
// and a lone dash is itself the strike (R21: cut-through + lunge) (x2.5..x5 by tier, wider, big orange number).
// 390x844 DPR 2. Screenshots -> screenshots/r16. Usage: node tests/r16.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r16');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  return page;
}
// a quiet arena: wave W, god mode, no slot / keeper / spawns, fixed dice (no crit, rnd() = middle)
const ARENA = `(function (W, blade, expl) {
  const F = window.__ff, G = F.G, H = F.H;
  F.meta().tutDone = true; F.meta().explOff = !expl; F.meta().blade = blade || 1; if (expl) F.meta().expl = {};
  F.KEEP.testOff = true; F.CLS.testAuto = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  if (W > 1) F.startWave(W);
  G.spinAt = 1e9; F.SLOT.mom = 0; F.SLOT.gauge = 0; G.waveSp = 1e9; G.waveN = 1e9; G.qIdx = G.qLen = 0; G.spawnAcc = -1e9;
  for (const e of F.ENEMIES) e.on = false;
  if (!Math.__r) Math.__r = Math.random; F.tune('Math.random = function () { return 0.5; }');
  H.atkCd = 0.5; H.lastDash = -9; H.strikeT = 0;
  return { x: H.x, y: H.y };
})`;
const foe = `(function (dx, dy) { const F = window.__ff, H = F.H; const e = F.spawnEnemy(2, H.x + dx, H.y + dy, 0); e.st = 1; e.at = 0; e.spd = 0; e.hp = e.mhp = 1e6; e.cd = 99; return e.id; })`;
const step = (n) => `(function () { const F = window.__ff; for (let i = 0; i < ${n}; i++) { if (F.EXPL.cur && !window.__keepCard) F.explClose(); F.update(F.STEP); } })()`;
const lost = `(function () { const F = window.__ff; let d = 0; for (const e of F.ENEMIES) if (e.on && e.mhp === 1e6) d += 1e6 - e.hp; return +d.toFixed(3); })()`;

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser);
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);

  // ---- S1 the table: smooth curve, short texts
  const tbl = await T('BLADE.slice(1).map(function (b) { return { arc: b.arc, range: b.range, sk: b.sk, proj: b.proj, d: b.d }; })');
  const R = tbl.map(b => b.range), A = tbl.map(b => b.arc), S = tbl.map(b => b.sk);
  const steps = R.slice(1).map((r, i) => r - R[i]);
  const txtOk = tbl.every(b => b.d.split(' · ').length <= 2 && b.d.split(' · ').every(p => p.length <= 12));
  ok('S1 검 등급 곡선', JSON.stringify(R) === '[34,36,38,40,44]' && JSON.stringify(A) === '[60,75,90,120,150]' && JSON.stringify(S) === '[3,3.5,4,4.5,5]' && Math.max(...steps) <= 4 && txtOk,
    '사거리 ' + R.join('/') + ' (R15 20/28/38/48/58) · 각도 ' + A.join('/') + ' (R15 30/45/90/180/200) · 강타 ×' + S.join('/') + ' · 문구 ' + tbl.map(b => b.d).join(' | '));

  // ---- S2 tier-1 reach is past the goblin's blow range
  await page.evaluate(`${ARENA}(1, 1)`);
  const s2 = await T('({ r: heroRange(), gob: ET[0].atkR + 5, cls: H.cls })');
  ok('S2 1단계 사거리 > 적 공격 거리', s2.r === 34 && s2.r > s2.gob + 10, '떠돌이 사거리 ' + s2.r + ' · 고블린이 때리기 시작하는 거리 ' + s2.gob);

  // ---- S3 the sword grows with the wave (same foe, same dice)
  const hitAt = async (W) => { await page.evaluate(`${ARENA}(${W}, 1)`); await page.evaluate(`${foe}(22, 0)`); await T('H.atkCd = 0'); await page.evaluate(step(30)); return page.evaluate(lost); };
  const h1 = await hitAt(1), h11 = await hitAt(11);
  const sc11 = await T('Math.pow(unitHp(11) / 18, SW_EXP)');
  ok('S3 검 피해가 웨이브를 따라 자람', h1 > 0 && Math.abs(h11 / h1 - sc11) < 0.02, '1웨이브 한 번 휘두르기 ' + h1.toFixed(2) + ' → 11웨이브 ' + h11.toFixed(2) + ' (×' + (h11 / h1).toFixed(3) + ', 기대 ×' + sc11.toFixed(3) + ')');

  // ---- K1 strike = x sk after a lone dash, big orange number, counted
  const strikeRun = async (blade, chain) => {
    await page.evaluate(`${ARENA}(1, ${blade})`);
    await page.evaluate(`${foe}(70, 0)`);
    if (chain) { await T('H.lastDash = G.time - 0.3'); }
    await T('tryDash(1, 0)');
    await page.evaluate(step(40));
    return page.evaluate(() => { const F = window.__ff; const N = F.tune('NUMS').filter(n => n.on && n.col === 'o' && n.sc >= 1.5); return { d: F.tune('(function(){let d=0;for(const e of ENEMIES) if(e.on&&e.mhp===1e6) d+=1e6-e.hp; return d;})()'), strikes: F.stats().strikes | 0, big: N.length, ring: F.H.strikeT }; });
  };
  const normal1 = await (async () => { await page.evaluate(`${ARENA}(1, 1)`); await page.evaluate(`${foe}(32, 0)`); await T('H.atkCd = 0'); await page.evaluate(step(30)); return page.evaluate(lost); })();
  const k1 = await strikeRun(1, false);
  ok('K1 홀로 대쉬 = 강타 ×3 (끝에서 앞을 벰, 기다림 없음)', k1.strikes === 1 && Math.abs(k1.d / normal1 - 3) < 0.01 && k1.big >= 1,
    '보통 ' + normal1.toFixed(2) + ' → 강타 ' + k1.d.toFixed(2) + ' (×' + (k1.d / normal1).toFixed(2) + ') · 큰 주황 숫자 ' + k1.big + ' · 강타 수 ' + k1.strikes);
  const proj5 = await T('BLADE[5].proj'); await T('BLADE[5].proj = 0');   // melee part only
  const k1b = await strikeRun(5, false);
  const normal5 = await (async () => { await page.evaluate(`${ARENA}(1, 5)`); await page.evaluate(`${foe}(32, 0)`); await T('H.atkCd = 0'); await page.evaluate(step(30)); return page.evaluate(lost); })();
    await T('BLADE[5].proj = ' + proj5);
  ok('K1b 5단계 강타 ×5', k1b.strikes === 1 && Math.abs(k1b.d / normal5 - 5) < 0.01, '5단계 보통(근접만) ' + normal5.toFixed(2) + ' → 강타 ' + k1b.d.toFixed(2) + ' (×' + (k1b.d / normal5).toFixed(2) + ')');

  // ---- K2 a chained dash (inside 0.8 s of the last) gives no strike
  const k2 = await strikeRun(1, true);
  ok('K2 연속 대쉬는 강타 없음', k2.strikes === 0 && k2.big === 0, '0.3초 전에 대쉬한 뒤 다시 대쉬: 강타 ' + k2.strikes + ' · 피해 ' + k2.d.toFixed(2) + ' (보통 ' + normal1.toFixed(2) + ')');

  // ---- K3 the window ends: a dash with no foe near, then a foe 1 s later = a normal swing
  await page.evaluate(`${ARENA}(1, 1)`);
  await T('tryDash(1, 0)'); await page.evaluate(step(60));
  const k3w = await T('H.strikeT');
  await page.evaluate(`${foe}(28, 0)`); await page.evaluate(step(30));
  const k3 = await page.evaluate(() => ({ s: window.__ff.stats().strikes | 0 }));
  const k3d = await page.evaluate(lost);
  ok('K3 헛친 대쉬 강타는 사라짐 (1초 뒤 적은 보통 공격)', k3w <= 0 && k3.s === 0 && Math.abs(k3d - normal1) < 0.01, '대쉬 1초 뒤 남은 시간 ' + k3w.toFixed(2) + ' · 강타 ' + k3.s + ' · 피해 ' + k3d.toFixed(2));

  // ---- K4 the strike reaches farther and wider: a foe just past normal reach, beside the aim, is hit only by a strike
  const reach = async (dash) => {
    await page.evaluate(`${ARENA}(1, 1)`);
    const p = await T('({ r: heroRange() })');
    // foe A straight ahead after the dash; foe B 55 degrees off the aim at range+5 (outside 60 deg arc, inside 120)
    await page.evaluate(`${foe}(${dash ? 70 : 30}, 0)`);
    const bx = (dash ? 38 : 0) + Math.cos(55 * Math.PI / 180) * (p.r + 5), by = Math.sin(55 * Math.PI / 180) * (p.r + 5);
    await page.evaluate(`(function(){ const F = window.__ff, H = F.H; const e = F.spawnEnemy(1, H.x + ${bx}, H.y + ${by} + 4, 0); e.st = 1; e.spd = 0; e.hp = e.mhp = 999999; e.cd = 99; e.def = Object.assign({}, e.def, { fly: 0 }); window.__B = e; })()`);
    if (dash) await T('tryDash(1, 0)'); else await T('H.atkCd = 0');
    await page.evaluate(step(30));
    return page.evaluate(() => window.__B.hp < 999999);
  };
  const k4n = await reach(false), k4s = await reach(true);
  ok('K4 강타는 더 넓고 멀리', !k4n && k4s, '조준 옆 55°·사거리+5 적: 보통 ' + (k4n ? '맞음' : '안 맞음') + ' · 강타 ' + (k4s ? '맞음' : '안 맞음'));

  // ---- K5 first strike explains itself once
  await page.evaluate(`${ARENA}(1, 1, true)`);
  await page.evaluate(`${foe}(70, 0)`);
  await page.evaluate(() => { window.__keepCard = true; });
  await T('tryDash(1, 0)'); await page.evaluate(step(40));
  await page.waitForTimeout(300);
  const k5 = await page.evaluate(() => { const F = window.__ff; return { cur: F.EXPL.cur, txt: document.body.innerText.includes('대쉬 강타') }; });
  await page.screenshot({ path: path.join(out, '4_strike_card.png') });
  await grab(page, 'card');
  await page.evaluate(() => { window.__keepCard = false; window.__ff.explClose(); });
  ok('K5 첫 강타 설명 카드', k5.cur === 'strike' && k5.txt, '카드 ' + k5.cur);

  // ---- M1 measured: tier-1 hero standing still, goblins walking in from all sides (wave 1 numbers): who lands first?
  const m1 = await page.evaluate((ARENA) => {
    const F = window.__ff, H = F.H; F.tune(ARENA + '(1, 1)'); F.tune('Math.random = Math.__r || Math.random');
    let first = 0, n = 0;
    for (let k = 0; k < 40; k++) {
      for (const e of F.ENEMIES) e.on = false;
      const a = k / 40 * 6.283, e = F.spawnEnemy(0, H.x + Math.cos(a) * 80, H.y + Math.sin(a) * 80, 0); e.st = 1; e.hp = e.mhp = 1e6;
      H.atkCd = (k % 8) / 8 * 0.62;   // every phase of the swing timer
      const hp0 = H.hp; let hit = false, touched = false;
      for (let i = 0; i < 60 * 5 && !hit && !touched; i++) {
        F.update(F.STEP);
        if (e.hp < 1e6) hit = true;
        const dx = H.x - e.x, dy = H.y - e.y; if (dx * dx + dy * dy < (e.def.atkR + 5) * (e.def.atkR + 5)) touched = true;
      }
      if (hit) first++; n++;
    }
    return { first, n };
  }, `(${ARENA.slice(1, -1)})`);
  ok('M1 제자리 1단계 검 선타 비율 ≥ 60%', m1.first / m1.n >= 0.6, '고블린 ' + m1.n + '마리(8방향 × 공격 타이밍 8가지) 중 ' + m1.first + '마리에게 먼저 맞힘 = ' + Math.round(m1.first / m1.n * 100) + '% (봇 측정: 18% → 70%, R16_REPORT 표)');

  // ---- screenshots (390x844 DPR 2): ready ring, strike landing, forge card
  await T('Math.random = Math.__r || Math.random');
  await page.evaluate(`${ARENA}(3, 1)`);
  const hush = () => page.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99; F.G.toast.t = 99; });
  await T('tryDash(0, -1)'); await page.evaluate(step(14)); await hush();
  await page.screenshot({ path: path.join(out, '1_strike_ready_ring.png') });
  await page.evaluate(() => { const F = window.__ff, H = F.H; for (let i = 0; i < 3; i++) { const e = F.spawnEnemy(0, H.x + 64 + (i % 2) * 6, H.y - 10 + i * 10, 0); e.st = 1; e.spd = 0; e.cd = 99; } });
  await page.evaluate(step(40)); await T('H.lastDash = -9; H.atkCd = 0.5');
  await T('tryDash(1, 0)'); await page.evaluate(step(17)); await hush();
  await page.screenshot({ path: path.join(out, '2_strike_hit.png') });
  await grab(page, 'battle');
  await page.evaluate(() => { const F = window.__ff; F.meta().blade = 1; F.meta().souls = 99999; F.enterForge(); F.tab(1); });
  await page.waitForTimeout(400);
  const forge = await page.evaluate(() => document.body.innerText);
  await page.screenshot({ path: path.join(out, '3_forge_blade_card.png') });
  await grab(page, 'forge');
  ok('F1 강화 카드에 다음 단계 강타 표시', forge.includes('강타 ×3.5'), '운명검 카드: ' + (forge.match(/다음: [^\n]*/) || ['-'])[0]);

  ok('Z1 콘솔 오류 0', page._errs.length === 0, page._errs.slice(0, 3).join(' | ') || '0');
  ok('Z2 화면 라틴 문자 0', latin.length === 0, latin.join(' ') || '0');
  const pass = results.filter(Boolean).length;
  console.log('\nR16: ' + pass + '/' + results.length + ' passed');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();

// R29.5-1: the basic attack gets a 3-hit combo (×1 / ×1 / ×2, +40°, knockback ×2, 0.15 s of 30% less damage taken,
// reset after 1.2 s without a basic hit; BASIC_K 2.0 → 2.5) and the strike becomes '검기 충전' (G.edge 1.5 .. BLADE[T].sk,
// +(sk - 1.5)/3 per basic hit, a strike spends it back to 1.5 — the dash's cut and its lunge both). BAL27 untouched.
// Checks: the 4 DPS cells (±5%), dash-only < mixed, the combo / charge numbers, the HUD pips (390×844, no overlap), the two
// voice banks, a 200-run bot sim (end HP, fresh-save wave), screenshots, console errors 0, latin 0.
// 390x844 DPR 2. Screenshots -> screenshots/r29_5. Usage: node tests/r29_5a.js [simRuns=200]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r29_5');
fs.mkdirSync(out, { recursive: true });
const IDX = 'file://' + path.resolve(__dirname, '..', 'index.html');
const SIM_RUNS = +process.argv[2] || 200;
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '').slice(0, 900)); };
const latin = [];
const near = (a, b, tol) => Math.abs(a / b - 1) <= tol;

// ---- a quiet lab: one immovable dummy (1e9 HP), no stream, no slot, no randomness (no crits, ×1.0 spread)
const LAB = (T) => `(function () {
  const F = window.__ff, G = F.G, H = F.H, t = F.tune;
  localStorage.clear(); F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.blade = ${T}; m.stats.runs = 5;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  G.spinAt = 1e9; G.waveSp = 0; G.waveN = 1e9; G.qIdx = G.qLen = 0; G.spawnAcc = -1e9;
  for (const e of F.ENEMIES) e.on = false;
  t('RPROPS.length = 0'); F.MSG.q.length = 0; F.MSG.cur = null; t('MIND.planCd = 999; SAY.gap = 0');
  Math.__r = Math.__r || Math.random; Math.random = function () { return 0.5; };
  H.x = Math.round(t('arenaCX()')) - 8; H.y = Math.round(t('arenaCY()')); H.atkCd = 0; H.lastDash = -9;
  const e = F.spawnEnemy(2, H.x + 16, H.y, 0); e.st = 1; e.at = 0; e.spd = 0; e.cd = 99; e.hp = e.mhp = 1e9;
  window.__dum = { e: e, x: e.x, y: e.y };
  return true;
})()`;
// one step of the lab: the dummy stays put (no knockback drift), the hero walks back in reach when a dash carried it past
const STEP_FN = `window.__labStep = function () {
  const F = window.__ff, G = F.G, H = F.H, D = window.__dum, e = D.e;
  const dx = D.x - H.x, dy = D.y - H.y, farX = Math.abs(dx) > 14, farY = Math.abs(dy) > 6;
  F.input.bot = true; F.input.mx = H.dashT <= 0 && farX ? Math.sign(dx) : 0; F.input.my = H.dashT <= 0 && farY ? Math.sign(dy) * 0.5 : 0;
  e.x = D.x; e.y = D.y; e.kx = 0; e.ky = 0; e.hp = 1e9; e.st = 1; if (e.cd < 50) e.cd = 99;
  if (F.EXPL.cur) F.explClose();
  F.update(F.STEP);
};`;
// DPS over `secs` of fixed steps. The blade waves (T3+ projectiles) are set aside so the numbers are the sword itself,
// as the round's targets are written (per hit = 3 × swordMult()). Bots (one human reaction 0.18 s for both):
//   basic : auto attack only
//   dash  : auto attack held; a lone dash every DASH_CHAIN + its 0.18 s (the first moment it is surely lone) — '대쉬만 연타'
//   mix   : auto attack; when the charge is full and the next swing is ready, that beat becomes the dash strike (0.18 s later)
const DPS = (T, mode, secs) => `(function () {
  const F = window.__ff, G = F.G, H = F.H, t = F.tune, D = window.__dum, e = D.e;
  const B = t('BLADE'), pj = B.map(b => b && b.proj); B.forEach(b => { if (b) b.proj = 0; });
  const HATK = t('H_ATK'), CH = t('DASH_CHAIN'), REACT = 0.18, N = ${secs} * 60;
  H.atkCd = 0; G.dmg.fill(0); G.hc = 0; G.hcT = 0; G.edge = 1.5; H.swings = 0; G.stats.strikes = 0;
  let nextDash = 0, wT = -1, dashes = 0;
  for (let i = 0; i < N; i++) {
    const now = i / 60;
    if ('${mode}' === 'dash') { if (!H.lunge) H.atkCd = 9; if (H.dashT <= 0 && now >= nextDash) { t('tryDash(' + (Math.sign(D.x - H.x) || 1) + ', 0)'); dashes++; nextDash = now + 0.18 + CH; } }
    if ('${mode}' === 'mix') {
      if (wT < 0 && G.edge >= t('edgeMax()') - 1e-6 && H.st !== HATK && H.atkCd <= 0.02 && H.dashT <= 0) wT = now;
      if (wT >= 0) { H.atkCd = Math.max(H.atkCd, 0.03); if (now - wT >= REACT) { t('tryDash(' + (Math.sign(D.x - H.x) || 1) + ', 0)'); dashes++; wT = -1; } }
    }
    window.__labStep();
  }
  B.forEach((b, i) => { if (b) b.proj = pj[i]; });
  if ('${mode}' === 'dash') H.atkCd = 0;
  return { dps: +(G.dmg[0] / ${secs}).toFixed(2), dashes: dashes, strikes: G.stats.strikes | 0, swings: H.swings, perHit: +(H.def.dmg * t('swordMult()')).toFixed(3) };
})()`;

// ---- the 200-run bot sim (the R27 sim27 player: walks to the nearest foe, steps away, dashes when one is on top)
async function simBatch(browser, n) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await require('./_pre')(page, { curse: 'none', legacy: false });
  await page.goto(IDX); await page.waitForFunction(() => window.__ff && window.__ff.META);
  const runs = [];
  for (let r = 0; r < n; r++) {
    runs.push(await page.evaluate(async () => {
      const F = window.__ff, G = F.G, H = F.H, I = F.input;
      localStorage.clear(); F.reloadMeta(); F.legacy(false); F.curseForce('none');
      const m = F.meta(); m.tutDone = true; m.explOff = true;
      F.CLS.testAuto = true; F.start(true); F.setAutoSpin(true);
      I.bot = true; I.bx = 0; I.by = 0;
      const tick = () => {
        if (G.piece) F.placePiece(-1, false);
        if (G.pick) F.fatePick(H.hp < H.mhp * 0.4 ? 2 : 0, false);
        if (G.state === 9 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) F.eventChoose(G.ev.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : G.ev.id === 'altar' ? 2 : (G.ev.spins ? 9 : 0), false);
        if (F.EXPL.cur) F.explClose(); F.tfSkip();
        if (G.state === 7 && G.dec && F.doDescend) F.doDescend();
        if (G.state !== 1) return;
        let nx = 0, ny = 0, ne = null, nd = 1e9;
        for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 22) { nx += dx / d / d; ny += dy / d / d; } }
        if (!nx && !ny && ne && nd > 18) { nx = (ne.x - H.x) / nd; ny = (ne.y - H.y) / nd; }
        if (!nx && !ny && G.travel) { const g = F.routeGoal(); if (g) { nx = g.x - H.x; ny = g.y - H.y; } }
        const l = Math.hypot(nx, ny); I.bx = I.mx = l ? nx / l : 0; I.by = I.my = l ? ny / l : 0;
        if (nd < 12 && H.dashCd <= 0) F.tryDash();
      };
      let t = 0, wv = F.tune('waveNo()'), lastHp = 100, startHp = 100;
      while (t < 900) {
        for (let k = 0; k < 60; k++) {
          if (k % 2 === 0) tick();
          F.update(F.STEP); t += F.STEP;
          const wn = F.tune('waveNo()'); if (wn > wv) { lastHp = Math.round(H.hp / H.mhp * 100); wv = wn; }
          if (G.state === 3) break;
        }
        if (G.state === 3) break;
        await new Promise(r => setTimeout(r, 0));
      }
      I.bot = false;
      return { wave: F.tune('waveNo()'), t: Math.round(t), dead: G.state === 3, endHp: lastHp, hc3: G.stats.hc3 | 0, hc3k: G.stats.hc3k | 0, edgek: G.stats.edgek | 0 };
    }));
  }
  await page.close();
  return { runs, errs };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page, { curse: 'none', legacy: false });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(IDX); await page.waitForFunction(() => window.__ff && window.__ff.META); await page.waitForTimeout(300);
  await page.evaluate(STEP_FN);
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);
  const steps = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__labStep(); }, n);
  const restoreRnd = () => page.evaluate(() => { if (Math.__r) Math.random = Math.__r; const F = window.__ff; F.input.bot = false; F.input.mx = F.input.my = 0; });

  // ---- in-engine DPS runs (used by D1 for the per-hit value and by D2)
  const dpsI = {};
  for (const tier of [1, 5]) for (const mode of ['basic', 'mix', 'dash']) {
    await page.evaluate(LAB(tier)); await page.evaluate(STEP_FN);
    dpsI['T' + tier + mode] = await page.evaluate(DPS(tier, mode, 30));
  }
  await restoreRnd();

  // ================= K1) the combo: ×1 / ×1 / ×2, reset after 1.2 s, BASIC_K 2.5, the 3rd hit's +40° / knockback ×2 / guard =================
  await page.evaluate(LAB(1)); await page.evaluate(STEP_FN);
  const k1 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, t = F.tune, D = window.__dum, e = D.e, per = H.def.dmg * t('swordMult()');
    window.__snd = [];
    const hit = () => { const d0 = G.dmg[0], hc = G.hc; H.atkCd = 0; for (let i = 0; i < 40 && G.dmg[0] === d0; i++) window.__labStep(); return { hc: hc, x: +((G.dmg[0] - d0) / per).toFixed(3), edge: +G.edge.toFixed(3) }; };
    const wait = (s) => { for (let i = 0; i < s * 60; i++) { H.atkCd = 1; window.__labStep(); } };
    G.hc = 0; G.hcT = 0; G.edge = 1.5; G.dmg.fill(0);
    const seq = [hit(), hit(), hit(), hit()];
    // the 3rd hit: arc / knockback / the 0.15 s guard, read off the swing itself
    G.hc = 2; const a0 = t('heroArc()'); let guard = -1, taken = [];
    const o = hit(); guard = +G.hcGuard.toFixed(3);
    F.god(false); H.mhp = 1000; H.hp = 1000; H.iT = 0; H.dashT = 0; H.guardT = 0; const h0 = H.hp; t('hurtHero(10, null)'); taken.push(+(h0 - H.hp).toFixed(2));
    for (let i = 0; i < 40; i++) { H.atkCd = 1; window.__labStep(); }
    H.iT = 0; const h1 = H.hp; t('hurtHero(10, null)'); taken.push(+(h1 - H.hp).toFixed(2)); F.god(true);
    // reset: two hits, 1.25 s without a basic hit, the next one is hit 1 again (×1)
    G.hc = 0; G.hcT = 0; const r1 = hit(), r2 = hit(); wait(1.25); const hcAfter = G.hc, r3 = hit();
    // a 1.0 s gap does not reset
    G.hc = 0; G.hcT = 0; hit(); hit(); wait(1.0); const r4 = hit();
    const pitch = window.__snd.filter(s => s.n === 'hit').slice(0, 3).map(s => s.p);
    window.__snd = null;
    return { seq, third: o, guard, taken, hcAfter, r3, r4, pitch, K: t('BASIC_K'), K0: t('BASIC_K_OLD'), arc3: t('HC3_ARC'), kb3: t('HC3_KB'), reset: t('HC_RESET') };
  });
  ok('K1 3타 판정: 1·2타 ×1.0 / 3타 ×2.0 → 다시 1타 · 1.2초 공백이면 1타로 (1.0초는 유지) · BASIC_K 2.5 · 3타 +40° · 넉백 ×2 · 0.15초 받는 피해 -30% · 1→3타 음높이 상승',
    k1.seq.map(s => s.x).join() === '1,1,2,1' && k1.seq.map(s => s.hc).join() === '0,1,2,0' && k1.hcAfter === 0 && k1.r3.x === 1 && k1.r4.x === 2 && k1.K === 2.5 && k1.K0 === 2 && k1.arc3 === 40 && k1.kb3 === 2 && k1.reset === 1.2 &&
    Math.abs(k1.guard - 0.15) < 0.02 && k1.taken[0] > 0 && near(k1.taken[0] / k1.taken[1], 0.7, 0.02) && k1.pitch.length === 3 && k1.pitch[0] < k1.pitch[1] && k1.pitch[1] < k1.pitch[2], JSON.stringify(k1));

  // ================= K2) the blade charge: 3 hits fill it (T1 1.5 → 3, T5 1.5 → 5), a strike spends it (cut and lunge), back to 1.5 =================
  const k2 = {};
  for (const tier of [1, 5]) {
    await page.evaluate(LAB(tier)); await page.evaluate(STEP_FN);
    k2['T' + tier] = await page.evaluate(() => {
      const F = window.__ff, G = F.G, H = F.H, t = F.tune, D = window.__dum, per = H.def.dmg * t('swordMult()');
      const B = t('BLADE'); const pj = B.map(b => b && b.proj); B.forEach(b => { if (b) b.proj = 0; });
      const hit = () => { const d0 = G.dmg[0]; H.atkCd = 0; for (let i = 0; i < 40 && G.dmg[0] === d0; i++) window.__labStep(); };
      G.hc = 0; G.edge = 1.5; const ch = [+G.edge.toFixed(3)];
      for (let i = 0; i < 3; i++) { hit(); ch.push(+G.edge.toFixed(3)); }
      hit(); const capped = +G.edge.toFixed(3);   // a 4th hit: stays at the top
      // a lone dash through the dummy: the cut uses the full charge, the charge drops to 1.5 the moment it is spent
      H.x = D.x - 16; H.y = D.y; H.lastDash = -9; H.atkCd = 9; const d0 = G.dmg[0];
      t('tryDash(1, 0)'); const after = +G.edge.toFixed(3);
      for (let i = 0; i < 20; i++) { H.atkCd = H.lunge ? H.atkCd : 9; window.__labStep(); }
      const cut = +((G.dmg[0] - d0) / per).toFixed(3);
      // a second lone dash right away (charge 1.5): ×1.5 only — the lone cut is never a full strike on its own
      for (let i = 0; i < 70; i++) { H.atkCd = 9; window.__labStep(); }
      H.x = D.x - 16; H.y = D.y; H.lastDash = -9; const d1 = G.dmg[0]; t('tryDash(1, 0)'); for (let i = 0; i < 20; i++) { H.atkCd = 9; window.__labStep(); }
      const cut2 = +((G.dmg[0] - d1) / per).toFixed(3);
      // the lunge path (dashLunge → heroStrike): a dash that misses the dummy and ends in front of it uses the same charge
      G.edge = t('edgeMax()'); H.x = D.x - 64; H.y = D.y; H.lastDash = -9; const d2 = G.dmg[0]; t('tryDash(1, 0)');
      const lungeTook = +G.edge.toFixed(3); for (let i = 0; i < 20; i++) { H.atkCd = H.lunge ? H.atkCd : 9; window.__labStep(); }
      const lunge = +((G.dmg[0] - d2) / per).toFixed(3);
      B.forEach((b, i) => { if (b) b.proj = pj[i]; });
      return { ch, capped, after, cut, cut2, lunge, lungeTook, sk: t('edgeMax()'), pips: t('edgePips()') };
    });
  }
  await restoreRnd();
  const k2ok = (k, sk, step) => k.ch.join() === [1.5, 1.5 + step, 1.5 + 2 * step, sk].map(v => +v.toFixed(3)).join() && k.capped === sk && k.after === 1.5 && near(k.cut, sk, 0.01) && near(k.cut2, 1.5, 0.01) && k.lungeTook === 1.5 && (k.lunge === 0 || near(k.lunge, sk, 0.01));
  ok('K2 검기: 평타 적중마다 +(sk-1.5)/3 → 3대면 최대(T1 3 · T5 5), 넘치지 않음 · 대쉬 컷 = 모은 검기 배율 후 즉시 1.5 · 바로 다음 단독 대쉬는 ×1.5 · 런지(heroStrike) 경로도 같은 검기',
    k2ok(k2.T1, 3, 0.5) && k2ok(k2.T5, 5, 3.5 / 3) && k2.T1.lunge > 0, JSON.stringify(k2));

  // ================= D1) DPS, the round's model: per hit = 3 × swordMult() (from the game), the multipliers read off real
  // swings and dashes above (K1: ×1 / ×1 / ×2; K2: the cut at full charge / at 1.5), the timings from the game's constants:
  //   섞어 치기 = 3 basic swings + 1 strike = 4 beats of the swing cooldown (H.def.cd / gAspd())
  //   대쉬만   = one lone strike (charge 1.5) every DASH_CHAIN + the dash's 0.18 s (the first moment a dash is surely lone)
  const tm = await page.evaluate(() => { const F = window.__ff, t = F.tune; return { P: F.H.def.cd / t('gAspd()'), Dc: t('DASH_CHAIN') + 0.18 }; });
  const combo3 = k1.seq.slice(0, 3).reduce((a, s) => a + s.x, 0);
  const per = { T1: dpsI.T1mix.perHit, T5: dpsI.T5mix.perHit };
  const dps = {
    T1mix: per.T1 * (combo3 + k2.T1.cut) / (4 * tm.P), T1dash: per.T1 * k2.T1.cut2 / tm.Dc,
    T5mix: per.T5 * (combo3 + k2.T5.cut) / (4 * tm.P), T5dash: per.T5 * k2.T5.cut2 / tm.Dc,
  };
  const tgt = { T1mix: 15.6, T1dash: 7.9, T5mix: 27.2, T5dash: 11.0 };
  const pct = (k) => +((dps[k] / tgt[k] - 1) * 100).toFixed(1);
  const cells = Object.keys(tgt).map(k => k + ' ' + dps[k].toFixed(2) + ' (목표 ' + tgt[k] + ', ' + pct(k) + '%)');
  ok('D1 DPS 4칸 ±5% (한 타 3×swordMult · 배율은 실제 타격에서 · 섞기 = 평타 3 + 강타 1 = 쿨 4박 · 대쉬만 = 단독 대쉬 주기): T1 섞기 15.6 · 대쉬 7.9 · T5 섞기 27.2 · 대쉬 11.0',
    Object.keys(tgt).every(k => Math.abs(pct(k)) <= 5) && near(per.T1, 5.25, 0.001) && near(per.T5, 7.35, 0.001), cells.join(' · ') + ' | ' + JSON.stringify({ per, combo3, cut: [k2.T1.cut, k2.T5.cut], cut2: [k2.T1.cut2, k2.T5.cut2], tm }));
  // ================= D2) in the engine (a dummy, fixed steps, blade waves set aside): dash-only is clearly below mixing =================
  ok('D2 엔진 실측: 대쉬만 반복 DPS < 섞어 치기의 75% (T1·T5) · 평타만 < 섞어 치기 (런지가 쿨을 다시 걸어 실측 섞기는 모델보다 낮음: 참고 값)',
    dpsI.T1dash.dps < dpsI.T1mix.dps * 0.75 && dpsI.T5dash.dps < dpsI.T5mix.dps * 0.75 && dpsI.T1basic.dps < dpsI.T1mix.dps && dpsI.T5basic.dps < dpsI.T5mix.dps,
    'T1 대쉬 ' + dpsI.T1dash.dps + ' / 섞기 ' + dpsI.T1mix.dps + ' / 평타만 ' + dpsI.T1basic.dps + ' · T5 대쉬 ' + dpsI.T5dash.dps + ' / 섞기 ' + dpsI.T5mix.dps + ' / 평타만 ' + dpsI.T5basic.dps);

  // ================= K3) reset / carry: resetRun clears hc · hcT · edge; G.combo (gold pickup) stays its own =================
  const k3 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, t = F.tune;
    G.hc = 2; G.hcT = 0.7; G.edge = 4; G.combo = 5;
    t('resetRun()'); const a = { hc: G.hc, hcT: G.hcT, edge: G.edge, combo: G.combo, guard: G.hcGuard };
    const save = JSON.stringify(F.meta()); const fields = ['hc', 'hcT', 'edge'].filter(k => new RegExp('"' + k + '"').test(save));
    return { a, fields, comboFn: typeof t('sfxCombo') };
  });
  ok('K3 resetRun이 G.hc·G.hcT·G.edge를 0·0·1.5로 · 금화 콤보 G.combo는 별개(이름 충돌 없음) · 영구 세이브에 새 필드 없음(판 상태라 저장하지 않음)',
    k3.a.hc === 0 && k3.a.hcT === 0 && k3.a.edge === 1.5 && k3.a.combo === 0 && k3.a.guard === 0 && k3.fields.length === 0, JSON.stringify(k3));

  // ================= H1) the HUD: 3 pips under the HP bar, metal tone, no text; HP → pips → wave → curse → chips → #mind, no overlap =================
  const hud = async (pips) => page.evaluate((pips) => {
    const F = window.__ff, G = F.G, t = F.tune;
    G.edge = 1.5 + (t('edgeMax()') - 1.5) * pips / 3; t('syncHud()');
    const ids = ['hpb', 'edg', 'wv', 'crs', 'bfc', 'mind'];
    const r = ids.map(id => { const el = document.getElementById(id); const b = el.getBoundingClientRect(); return { id, top: b.top, bottom: b.bottom, h: b.height, vis: b.height > 0 && getComputedStyle(el).display !== 'none' }; });
    const vis = r.filter(x => x.vis); let ov = 0; for (let i = 1; i < vis.length; i++) if (vis[i].top < vis[i - 1].bottom - 0.5) ov++;
    const E = document.getElementById('edg'), lit = [...E.children].filter(i => getComputedStyle(i).backgroundImage.indexOf('255, 209, 102') >= 0).length;
    return { n: E.dataset.n, lit, kids: E.children.length, txt: E.textContent.length, w: Math.round(E.getBoundingClientRect().width), hpW: Math.round(document.getElementById('hpb').getBoundingClientRect().width), ov, order: vis.map(x => x.id).join('>'), shadow: getComputedStyle(E.children[0]).boxShadow };
  }, pips);
  await page.evaluate(LAB(1)); await page.evaluate(STEP_FN);
  await page.evaluate(() => { const F = window.__ff; F.god(false); F.H.mhp = 75; F.H.hp = 75; F.tune('G.mind = G.mind || {}'); });
  const h0 = await hud(0), h2 = await hud(2), h3 = await hud(3);
  ok('H1 체력바 아래 검기 눈금 3칸(글자 0, 체력바 폭) · 0/2/3칸 채움 · 금속 홈 테두리 · HUD 세로 흐름 겹침 0 (390×844)',
    h0.kids === 3 && h0.txt === 0 && h0.lit === 0 && h2.lit === 2 && h3.lit === 3 && h3.n === '3' && Math.abs(h0.w - h0.hpW) <= 2 && h0.ov === 0 && h3.ov === 0 && /^hpb>edg>wv/.test(h3.order) && /rgb\(122, 95, 54\)/.test(h0.shadow),
    JSON.stringify({ h0, h2, h3 }));

  // ================= V1) the two voice banks (20 lines each), spoken on the right kill =================
  const v1 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, t = F.tune, D = window.__dum, e = D.e;
    const L = t('LN'), S = t('SIT'), said = [];
    const orig = t('sayKey'); t('sayKey = function (k, v, m) { window.__said = window.__said || []; window.__said.push([k, v ? v.n : null]); return true; }');
    window.__said = [];
    const killWith = (setup) => { const f = F.spawnEnemy(2, H.x + 14, H.y, 0); f.st = 1; f.spd = 0; f.cd = 99; f.hp = 1; setup(); H.atkCd = 0; for (let i = 0; i < 40 && f.hp > 0; i++) window.__labStep(); f.on = false; };
    e.on = false; D.e = {};   // the dummy's pool slot is reused by the foes below: the lab step must not pin them
    killWith(() => { G.hc = 2; });                                                   // the 3rd hit kills
    killWith(() => { G.hc = 0; G.edge = 1.5; });                                    // a plain 1st hit kills: silent
    G.edge = t('edgeMax()'); H.x = D.x - 30; H.lastDash = -9;
    const f = F.spawnEnemy(2, D.x - 12, D.y, 0); f.st = 1; f.spd = 0; f.cd = 99; f.hp = 1; t('tryDash(1, 0)'); for (let i = 0; i < 20; i++) { H.atkCd = 9; window.__labStep(); }   // a full-charge dash kills
    const g = F.spawnEnemy(2, H.x + 14, H.y, 0); g.st = 1; g.spd = 0; g.cd = 99; g.hp = 1; H.lastDash = -9; G.edge = 1.5; H.x = g.x - 20; t('tryDash(1, 0)'); for (let i = 0; i < 20; i++) { H.atkCd = 9; window.__labStep(); }   // a 1.5 dash kills: silent
    t('sayKey = ' + orig.toString());
    return { said: window.__said, n3: L.combo3.length, ne: L.edge_full.length, m3: S.combo3, me: S.edge_full, digits: (L.combo3.concat(L.edge_full).join('').match(/\d/g) || []).length, tok: L.edge_full.every(s => s.indexOf('{n}') >= 0) };
  });
  const sk = v1.said.map(s => s[0]);
  ok('V1 대사 은행 2개·40줄: combo3(평타 3타 처치) · edge_full(검기 3칸 강타 처치, {n} = 그 타격 피해) 각 20줄, 처치마다 맞는 은행만 · 1타·1.5 강타 처치는 조용 · 낮은 우선순위(맛 대사)',
    v1.n3 === 20 && v1.ne === 20 && v1.digits === 0 && v1.tok && sk.filter(k => k === 'combo3').length === 1 && sk.filter(k => k === 'edge_full').length === 1 && sk.length === 2 && v1.said.find(s => s[0] === 'edge_full')[1] > 0 && v1.m3.prio === 1 && v1.me.cls === 'F',
    JSON.stringify(v1.said) + ' ' + JSON.stringify({ m3: v1.m3, me: v1.me }));

  // ================= P1) screenshots at 390×844: the 3rd hit (flash) and the HUD with 3 pips, in a real-time run =================
  await page.evaluate(() => { localStorage.clear(); const F = window.__ff; F.reloadMeta(); const m = F.meta(); m.tutDone = true; m.explOff = true; m.blade = 2; F.CLS.testAuto = true; F.start(true); F.setAutoSpin(false); });
  await page.waitForTimeout(800);
  await page.evaluate(() => { const F = window.__ff, G = F.G, H = F.H; if (F.EXPL.cur) F.explClose(); F.tfSkip(); for (const e of F.ENEMIES) e.on = false; G.spawnAcc = -1e9; G.waveN = 1e9; G.waveLeft = 1; const e = F.spawnEnemy(2, H.x + 16, H.y, 0); e.spd = 0; e.cd = 99; e.hp = e.mhp = 1e6; G.stats.hc3 = 0; G.hc = 0; G.edge = 1.5; });
  let shot3 = false;
  for (let i = 0; i < 300 && !shot3; i++) {
    const s = await page.evaluate(() => ({ n: window.__ff.G.stats.hc3 | 0, fl: window.__ff.G.flash }));
    if (s.n > 0) { await page.screenshot({ path: out + '/1_combo3_hit.png' }); shot3 = true; break; }
    await page.waitForTimeout(16);
  }
  await page.evaluate(() => { const F = window.__ff; F.G.edge = F.tune('edgeMax()'); });
  await page.waitForTimeout(120);
  await page.screenshot({ path: out + '/2_edge_full_hud.png' });
  const hudShot = await page.evaluate(() => document.getElementById('edg').dataset.n);
  { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push('battle:' + m.slice(0, 4).join('/')); }
  ok('P1 390×844 스크린샷: 평타 3타 순간(흰 플래시) · 검기 3칸 HUD', shot3 && hudShot === '3', out + ' 1_combo3_hit.png · 2_edge_full_hud.png');

  // ================= S1) the 200-run bot sim: run-end HP 15~45%, fresh-save average wave 7.5 ± 0.5 =================
  const perB = Math.ceil(SIM_RUNS / 4);
  const sims = await Promise.all([0, 1, 2, 3].map(i => simBatch(browser, Math.min(perB, SIM_RUNS - i * perB))));
  const runs = [].concat(...sims.map(s => s.runs)), serr = [].concat(...sims.map(s => s.errs));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const wAvg = +avg(runs.map(r => r.wave)).toFixed(2), hpAvg = +avg(runs.map(r => r.endHp)).toFixed(1);
  const simInfo = { runs: runs.length, waveAvg: wAvg, endHpAvg: hpAvg, hc3: +avg(runs.map(r => r.hc3)).toFixed(1), hc3k: +avg(runs.map(r => r.hc3k)).toFixed(1), edgek: +avg(runs.map(r => r.edgek)).toFixed(2), errs: serr.length };
  fs.writeFileSync(path.join(out, 'sim.json'), JSON.stringify({ info: simInfo, runs }));
  ok('S1 봇 ' + runs.length + '판(새 세이브): 판 종료 체력(마지막 웨이브에 들어설 때) 평균 15~45% · 평균 도달 웨이브 7.5±0.5 · 페이지 오류 0',
    runs.length === SIM_RUNS && hpAvg >= 15 && hpAvg <= 45 && Math.abs(wAvg - 7.5) <= 0.5 && serr.length === 0, JSON.stringify(simInfo));

  ok('Z1 라틴 문자 0 (전투 화면)', latin.length === 0, latin.join(' | '));
  ok('Z2 콘솔 오류 0', errs.length === 0, errs.slice(0, 5).join(' | '));
  await browser.close();
  const pass = results.filter(Boolean).length;
  console.log('\n' + pass + '/' + results.length + ' passed');
  process.exit(pass === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

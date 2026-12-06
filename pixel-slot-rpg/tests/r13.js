// R13: the fountain's "공격 +25%" (AI.buf.atk, 8 s) now raises every player attack exactly once: the sword
// (basicMult), the slot (slotMul) and the aura / mythic / companion / class paths (heroDmgMult).
// Damage numbers of the sword and the slot get the buff tint (orange, x1.15, up-triangle) while it is on.
// 390x844 DPR 2. Screenshots -> screenshots/r13. Usage: node tests/r13.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r13');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
async function newPage(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w || 390, height: h || 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  return page;
}
// a quiet battle: no spawns, no keeper dim / light / cleanse, no messages
const setup = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, H = F.H; F.meta().tutDone = true; F.meta().explOff = true; F.CLS.testAuto = true;
  F.start(true); G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null;
  for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen; G.spawnT = 99; G.waveSp = G.waveN;
  F.PARTY.tauntCd = 99; F.ASK.cd = 99; F.HINT.cur = null; F.MSG.q.length = 0; F.MSG.cur = null;
});

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser);
  await setup(page);

  // ---- A) exact multipliers, alone and stacked with every other multiplier ----
  const A = await page.evaluate(() => {
    const F = window.__ff, t = F.tune, G = F.G, H = F.H, AI = F.AI;
    const m = () => ({ basic: t('basicMult()'), slot: t('slotMul(S_SWORD)'), slotCls: t('slotMul(CLASS_SYM[H.cls])'), hero: t('heroDmgMult()') });
    const ratio = (a, b) => { const r = {}; for (const k in a) r[k] = +(b[k] / a[k]).toFixed(6); return r; };
    const pair = () => { AI.buf.atk = 0; const off = m(); AI.buf.atk = 8; const on = m(); AI.buf.atk = 0; return ratio(off, on); };
    const plain = pair();
    // stacked: atk cores (past the sword's 1.5 cap), altar x2, a class with its symbol, a high blade tier
    H.cores[t('CO_ATK')] = 9; G.altarT = 99; if (!H.cls) H.cls = 'starseer'; t('H.tier = Math.max(H.tier || 1, 4)');
    const stacked = pair();
    H.cores[t('CO_ATK')] = 0; G.altarT = 0;
    return { plain, stacked };
  });
  report.A = A;
  const all125 = (r) => Object.values(r).every(v => Math.abs(v - 1.25) < 1e-9);
  ok('A1 multipliers: sword basicMult / slot slotMul / heroDmgMult each ×1.25 exactly under the buff', all125(A.plain), JSON.stringify(A.plain));
  ok('A2 stacked with atk cores (past the 1.5 sword cap) + altar ×2 + class symbol ×1.3 + blade tier → still ×1.25 (applied once)', all125(A.stacked), JSON.stringify(A.stacked));

  // ---- B) real hits: the same foe, the same dice, buff off / on / ended ----
  const B = await page.evaluate(() => {
    const F = window.__ff, t = F.tune, G = F.G, H = F.H, AI = F.AI, NUMS = t('NUMS');
    const rnd0 = Math.random;
    const foe = () => { for (const e of F.ENEMIES) e.on = false; const e = F.spawnEnemy(0, H.x + Math.cos(H.atkAng) * 8, H.y - 1 + Math.sin(H.atkAng) * 8, 0); e.st = 1; e.hp = e.mhp = 1e7; e.spd = 0; return e; };
    const lastNum = () => { let b = null; for (const n of NUMS) if (n.on && n.t === 0 && /^\d+!?$/.test(n.s)) b = n; return b ? { col: b.col, tri: b.tri, sc: +b.sc.toFixed(3), s: b.s } : null; };
    const clearNums = () => { for (const n of NUMS) n.on = false; };
    const sword = (buff) => {
      AI.buf.atk = buff; clearNums(); const e = foe(); H.atkAng = 0; e.x = H.x + 8; e.y = H.y - 1;
      Math.random = () => 0.5;   // no crit (critChance < 0.5), rnd(0.9, 1.1) = 1.0
      const h0 = e.hp; t('heroStrike()'); Math.random = rnd0;
      return { dmg: +(h0 - e.hp).toFixed(4), num: lastNum() };
    };
    const slot = (buff) => {
      AI.buf.atk = buff; clearNums(); const e = foe();
      Math.random = () => 0.5; const h0 = e.hp;
      t('DSRC = 1; tripleEffect(S_SHIELD, 1); DSRC = 2'); Math.random = rnd0;
      H.guardT = 0; H.iT = 0; G.slowT = 0; G.flashFull = false;
      return { dmg: +(h0 - e.hp).toFixed(4), num: lastNum() };
    };
    const cls0 = H.cls; H.cls = 'reaper';   // a class with no extra swing damage (warden adds a nova every 3rd swing)
    const s0 = sword(0), s1 = sword(8), p0 = slot(0), p1 = slot(8);
    // the buff runs out on its own clock (8 s of battle), then everything is back to normal
    AI.buf.atk = 0.05; for (let i = 0; i < 10; i++) F.update(F.STEP);
    const ended = AI.buf.atk;
    const s2 = sword(0), p2 = slot(0);
    H.cls = cls0;
    return { s0, s1, s2, p0, p1, p2, ended };
  });
  report.B = B;
  const r = (a, b) => +(b / a).toFixed(6);
  ok('B1 sword basic-attack hit under the buff = exactly 1.25× the unbuffed hit', Math.abs(r(B.s0.dmg, B.s1.dmg) - 1.25) < 1e-6, 'off ' + B.s0.dmg + ' on ' + B.s1.dmg + ' ratio ' + r(B.s0.dmg, B.s1.dmg));
  ok('B2 slot hit (shield triple) under the buff = exactly 1.25× the unbuffed hit', Math.abs(r(B.p0.dmg, B.p1.dmg) - 1.25) < 1e-6, 'off ' + B.p0.dmg + ' on ' + B.p1.dmg + ' ratio ' + r(B.p0.dmg, B.p1.dmg));
  ok('B3 after the buff ends the sword and slot hits are back to the unbuffed values', B.ended <= 0 && B.s2.dmg === B.s0.dmg && B.p2.dmg === B.p0.dmg, JSON.stringify({ ended: B.ended, sword: B.s2.dmg, slot: B.p2.dmg }));
  const tinted = (n) => n && n.col === 'o' && n.tri >= 0;
  const plainN = (n, col) => n && n.col === col && n.tri < 0;
  ok('B4 buffed sword and slot numbers: orange, ×1.15, ▲; unbuffed / ended: grey sword, gold slot, no ▲',
    tinted(B.s1.num) && tinted(B.p1.num) && plainN(B.s0.num, 'd') && plainN(B.p0.num, 'y') && plainN(B.s2.num, 'd') && plainN(B.p2.num, 'y') && Math.abs(B.s1.num.sc / B.s0.num.sc - 1.15) < 1e-3 && Math.abs(B.p1.num.sc / B.p0.num.sc - 1.15) < 1e-3,
    JSON.stringify({ s0: B.s0.num, s1: B.s1.num, p0: B.p0.num, p1: B.p1.num, s2: B.s2.num }));

  // ---- C) the effect table says what is really raised; chip <-> real multiplier never disagree ----
  const C = await page.evaluate(() => {
    const F = window.__ff, t = F.tune, G = F.G, H = F.H, AI = F.AI;
    const d = F.BUFF_BY.atk;
    let bad = 0, frames = 0, onF = 0;
    for (let i = 0; i < 1800; i++) {
      if (i % 600 === 0) F.fountainUse({ x: H.x, y: H.y, used: false });     // the real pickup (H at full HP → attack)
      H.hp = H.mhp; F.update(F.STEP); frames++;
      const real = t('aiDmgMul()') > 1 && t('basicMult() / (BASIC_K * Math.min(1.5, (1 + 0.1 * (bladeT() - 1)) * metaDmgMult() * (1 + 0.08 * H.cores[CO_ATK])))') > 1.2;
      const chip = !!F.buffChips().find(c => c.d.id === 'atk' && c.s.show);
      if (real) onF++;
      if (real !== !!d.on() || real !== chip) bad++;
    }
    return { src: d.src.slice(), txt: d.txt, bad, frames, onF };
  });
  report.C = C;
  ok('C1 table atk.src = [0 sword, 1 slot, 2 aura]; chip / popup text stays "공격 +25%"', JSON.stringify(C.src) === '[0,1,2]' && C.txt === '공격 +25%', JSON.stringify({ src: C.src, txt: C.txt }));
  ok('C2 1800 frames with 3 real fountain pickups: chip ⇔ on() ⇔ real sword multiplier, 0 mismatches', C.bad === 0 && C.onF > 1000, JSON.stringify({ bad: C.bad, frames: C.frames, onFrames: C.onF }));

  // ---- screenshots ----
  const swordShot = async (buff, file) => {
    await setup(page);
    await page.evaluate((buff) => {
      const F = window.__ff, G = F.G, H = F.H; H.auras.length = 0;
      for (let k = 0; k < 3; k++) { const e = F.spawnEnemy(k % 2 ? 3 : 0, H.x + 10 + k * 5, H.y - 6 + k * 6, 0); e.st = 1; e.hp = e.mhp = 1e6; e.spd = 0; }
      if (buff) F.fountainUse({ x: H.x + 30, y: H.y - 20, used: false });
      G.banner.t = 99;
      for (let i = 0; i < 70; i++) { H.hp = H.mhp; F.update(F.STEP); }
    }, buff);
    await page.waitForTimeout(80); await page.screenshot({ path: out + '/' + file }); await grab(page, file);
  };
  await swordShot(false, '1a_sword_numbers_no_buff.png');
  await swordShot(true, '1b_sword_numbers_fountain_buff.png');
  await setup(page);
  await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H; H.auras.length = 0;
    for (let k = 0; k < 5; k++) { const e = F.spawnEnemy(k % 3, H.x + Math.cos(k * 1.25) * 40, H.y + Math.sin(k * 1.25) * 30, 0); e.st = 1; e.hp = e.mhp = 1e6; e.spd = 0; }
    F.fountainUse({ x: H.x + 30, y: H.y - 20, used: false }); G.banner.t = 99;
    for (let i = 0; i < 40; i++) { H.hp = H.mhp; F.update(F.STEP); }
    F.tune('DSRC = 1; tripleEffect(S_SHIELD, 1); DSRC = 2');
    for (let i = 0; i < 12; i++) { H.hp = H.mhp; F.update(F.STEP); }
  });
  await page.waitForTimeout(80); await page.screenshot({ path: out + '/2_slot_numbers_fountain_buff.png' }); await grab(page, 'slot');
  const p320 = await newPage(browser, 320, 693);
  await setup(p320);
  const w320 = await p320.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H;
    F.fountainUse({ x: H.x + 30, y: H.y - 20, used: false }); G.altarT = 3 * F.tune('WAVE_T'); G.banner.t = 99;
    for (let i = 0; i < 60; i++) { H.hp = H.mhp; F.update(F.STEP); }
    return [...document.querySelectorAll('#bfc .bc.on')].map(e => e.innerText.replace(/\n/g, ' '));
  });
  await p320.waitForTimeout(80); await p320.screenshot({ path: out + '/3_w320_chips.png' }); await grab(p320, 'w320');
  ok('S screenshots: sword numbers no buff / fountain buff, slot numbers under the buff, 320 px chips', fs.existsSync(out + '/3_w320_chips.png') && w320.some(s => s.indexOf('공격') >= 0), JSON.stringify(w320));

  const errs = page._errs.concat(p320._errs);
  ok('Z console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  ok('Z latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

// R21: the game reads the player. 심연의 눈 (director) picks a counter-plan from the player's habits, announces it and
// bends the spawns; the keeper scores what helps most right now and shows its intent; the joint call (dash into the
// ring); the dash is the strike; 화면 크기; eight hidden gimmicks. 390x844 DPR 2. Screenshots -> screenshots/r21.
// Usage: node tests/r21.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r21');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

// a quiet arena: no stream, no slot, keeper joined
const ARENA = `(function () {
  const F = window.__ff, G = F.G, H = F.H;
  F.meta().tutDone = true; F.meta().explOff = true;
  F.CLS.testAuto = true; F.KEEP.testJoin = true; F.start(true); F.god(true); F.setAutoSpin(false);
  F.tfSkip(); F.TF.q.length = 0;
  for (let i = 0; i < 30; i++) { if (F.EXPL.cur) F.explClose(); F.tfSkip(); F.update(F.STEP); }
  G.spinAt = 1e9; G.waveSp = 0; G.waveN = 1e9; G.qIdx = G.qLen = 0; G.spawnAcc = -1e9;
  for (const e of F.ENEMIES) e.on = false;
  F.MSG.q.length = 0; F.MSG.cur = null; F.tune('SAY.gap = 0; SAY.k = {}; SAY.tx = {}; SAY.lastK = ""; SAY.lastTx = ""; MIND.planCd = 999');
  H.atkCd = 0.5; H.lastDash = -9;
  return true;
})()`;
const foe = (t, dx, dy, hp) => `(function () { const F = window.__ff, H = F.H; const e = F.spawnEnemy(${t}, H.x + ${dx}, H.y + ${dy}, 0); e.st = 1; e.at = 0; e.spd = 0; e.cd = 99; e.hp = e.mhp = ${hp || 1e6}; return e.id; })()`;
const step = (n) => `(function () { const F = window.__ff; for (let i = 0; i < ${n}; i++) { if (F.EXPL.cur) F.explClose(); F.update(F.STEP); } })()`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);

  // ---- D1 the dash is the strike: a foe in the path is cut at once (×3 at tier 1), the dash ends in a slash ahead
  await page.evaluate(ARENA);
  await T('Math.__r = Math.__r || Math.random; Math.random = function () { return 0.5; }');
  await page.evaluate(foe(2, 20, 0)); await page.evaluate(foe(2, 62, 0));
  const d1 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H; const [a, b] = F.ENEMIES.filter(e => e.on);
    const n = F.H.def.dmg * F.tune('swordMult()');
    F.tune('tryDash(1, 0)');
    let tA = -1; for (let i = 0; i < 20; i++) { F.update(F.STEP); if (tA < 0 && a.hp < 1e6) tA = i; }
    return { cutAt: tA, a: +((1e6 - a.hp) / n).toFixed(2), b: +((1e6 - b.hp) / n).toFixed(2), strikes: F.stats().strikes | 0 };
  });
  report.D1 = d1;
  ok('D1 a lone dash cuts the foe in its path in the same moves (no waiting), ×3; the lunge at the end hits the foe ahead ×3; one strike counted',
    d1.cutAt >= 0 && d1.cutAt <= 6 && Math.abs(d1.a - 3) < 0.05 && Math.abs(d1.b - 3) < 0.05 && d1.strikes === 1, JSON.stringify(d1));
  // ---- D2 a chained dash (0.3 s after the last) only bumps: no strike
  await page.evaluate(ARENA);
  await page.evaluate(foe(2, 20, 0));
  const d2 = await page.evaluate(() => { const F = window.__ff, H = F.H; const a = F.ENEMIES.find(e => e.on); const n = H.def.dmg * F.tune('swordMult()'); H.lastDash = F.G.time - 0.3; F.tune('tryDash(1, 0)'); for (let i = 0; i < 12; i++) F.update(F.STEP); return { a: +((1e6 - a.hp) / n).toFixed(2), strikes: F.stats().strikes | 0 }; });
  report.D2 = d2;
  ok('D2 a chained dash is no strike (bump 0.8, no strike counted)', d2.strikes === 0 && d2.a < 1, JSON.stringify(d2));
  await T('Math.random = Math.__r');

  // ---- H1 habits: dashes, hits, kills are counted where they happen
  await page.evaluate(ARENA);
  const h1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H;
    for (let k = 0; k < 9; k++) { H.lastDash = -9; F.tune('tryDash(1, 0)'); for (let i = 0; i < 12; i++) F.update(F.STEP); }
    F.tune('tryDash(-1, 0)'); for (let i = 0; i < 12; i++) F.update(F.STEP);
    F.god(false); H.iT = 0; H.hp = H.mhp; const e = F.spawnEnemy(0, H.x + 6, H.y, 0); e.st = 1; F.tune('hurtHero(1, ENEMIES.find(function (x) { return x.on; }))'); F.god(true);
    return F.mindRead().habits;
  });
  report.H1 = h1;
  ok('H1 habits counted: 9 dashes right, 1 left, a melee hit', h1.dash.right === 9 && h1.dash.left === 1 && h1.hitMelee === 1, JSON.stringify(h1));

  // ---- P1 심연의 눈 reads the right-dodger: plan 측면, chip "오른쪽을 노린다", stream foes now come from the right
  const p1 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H;
    F.tune('MIND.planCd = 0');
    for (let i = 0; i < 3; i++) F.update(F.STEP);
    const plan = F.mindRead().plan;
    let right = 0; const q = { x: 0, y: 0 };
    for (let k = 0; k < 20; k++) { F.tune('routePoint')(q); F.tune('mindFoe')(0, q); if (q.x > H.x + 30) right++; }
    return { plan, right };
  });
  await page.waitForTimeout(450);
  const chip = await page.evaluate(() => { const m = document.getElementById('mind'); const r = m.getBoundingClientRect(); return { on: getComputedStyle(m).display !== 'none', txt: m.innerText.trim(), w: r.width, h: r.height }; });
  await page.screenshot({ path: out + '/1_director_plan.png' }); await grab(page, 'plan');
  report.P1 = Object.assign(p1, { chip });
  ok('P1 the director reads "dodges right" -> plan flank, red chip "오른쪽을 노린다" (≤12 chars, small), 20/20 stream spawns to the right',
    p1.plan && p1.plan.kind === 'flank' && chip.on && chip.txt === '오른쪽을 노린다' && chip.txt.length <= 12 && chip.w * chip.h < 390 * 844 * 0.02 && p1.right === 20, JSON.stringify(report.P1));
  // ---- P2 the keeper warns about the plan and guards that side; its intent tag says 막는다
  const p2 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H; const e = F.spawnEnemy(0, H.x + 70, H.y, 0); e.st = 1; e.spd = 0; e.cd = 99; e.hp = e.mhp = 1e6;
    F.MSG.q.length = 0; F.MSG.cur = null; F.tune('SAY.gap = 0');
    for (let i = 0; i < 100; i++) F.update(F.STEP);
    const C = F.tune('COMP');
    return { intent: F.mindRead().intent, said: F.tune('SAY.log').map(l => l.s), kx: Math.round(C.x - H.x) };
  });
  await page.waitForTimeout(250);
  const tag = await page.evaluate(() => { const c = document.getElementById('cint'); const b = document.getElementById('cbub'); return { tag: getComputedStyle(c).display !== 'none' ? c.innerText : '', bub: getComputedStyle(b).display !== 'none' ? b.innerText : '' }; });
  await page.screenshot({ path: out + '/2_keeper_guard.png' }); await grab(page, 'guard');
  report.P2 = Object.assign(p2, tag);
  ok('P2 the keeper says the plan out loud ("심연이 오른쪽을 노려, 내가 막을게"), takes the right side, intent 막는다 (tag or bubble on screen)',
    p2.intent === 'guard' && p2.said.some(s => /심연이 오른쪽을 노려/.test(s)) && p2.kx > 8 && (tag.tag === '막는다' || tag.bub.length > 0), JSON.stringify(report.P2));
  // ---- P3 the keeper says what it learned about you, once
  const p3 = await page.evaluate(() => { const F = window.__ff; F.MSG.q.length = 0; F.MSG.cur = null; F.tune('SAY.gap = 0'); for (let i = 0; i < 400; i++) { F.update(F.STEP); if (i % 60 === 0) { F.MSG.q.length = 0; F.MSG.cur = null; F.tune('SAY.gap = 0'); } } return F.tune('SAY.log').map(l => l.s); });
  report.P3 = p3.slice(-6);
  ok('P3 the keeper says the learned habit "너 오른쪽으로 자주 피하더라" exactly once', p3.filter(s => s === '너 오른쪽으로 자주 피하더라').length === 1, JSON.stringify(report.P3));

  // ---- P4 a melee hugger gets 원거리 (wraiths); a hurt player gets 숨 고르기 (fewer foes); a slot player gets 떼
  const p4 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, M = F.MIND; const r = {};
    M.h.dash.fill(0); M.h.hitM = 9; M.h.hitR = 0; M.log.length = 0; r.melee = F.tune('planPick()');
    let w = 0; F.tune('planStart')('range'); for (let k = 0; k < 200; k++) if (F.tune('mindFoe')(0, { x: H.x, y: H.y - 90 }) === 4) w++; r.wraith = w / 200;
    M.plan = null; M.h.hitM = 0; M.h.killS = 30; M.h.killW = 5; r.slot = F.tune('planPick()');
    H.hp = H.mhp * 0.2; r.hurt = F.tune('planPick()'); F.tune('planStart')('rest'); r.rate = F.tune('mindRate()'); H.hp = H.mhp; M.plan = null;
    return r;
  });
  report.P4 = p4;
  ok('P4 counter-plans follow the habit: melee hugger -> 원거리 (≥45% wraiths), slot player -> 떼, hurt (20% HP) -> 숨 고르기 (spawn rate ×0.55)',
    p4.melee === 'range' && p4.wraith >= 0.45 && p4.slot === 'swarm' && p4.hurt === 'rest' && p4.rate === 0.55, JSON.stringify(p4));

  // ---- K1 the keeper snipes a wraith first (intent 활잡이부터) even with a goblin closer to it
  await page.evaluate(ARENA);
  await page.evaluate(foe(4, 70, -30, 5000)); await page.evaluate(foe(0, -20, 4, 5000));
  const k1 = await page.evaluate(() => {
    const F = window.__ff; const [w, g] = F.ENEMIES.filter(e => e.on); w.def = Object.assign({}, w.def, { atkCd: 99 });
    for (let i = 0; i < 90; i++) F.update(F.STEP);
    return { intent: F.mindRead().intent, wraith: 5000 - w.hp, gob: 5000 - g.hp };
  });
  report.K1 = k1;
  ok('K1 keeper utility: a wraith in range -> intent snipe, its bolts go to the wraith', k1.intent === 'snipe' && k1.wraith > 0, JSON.stringify(k1));

  // ---- J1 the joint call: 4 foes in a clump -> ring + "지금!"; the player dashes into it -> 합동 일격, bond +1
  await page.evaluate(ARENA);
  for (const [dx, dy] of [[50, 0], [56, 6], [52, -6], [60, 2]]) await page.evaluate(foe(0, dx, dy, 3000));
  const j1 = await page.evaluate(() => { const F = window.__ff; F.tune('MIND.callCd = 0; MIND.iT = 0'); for (let i = 0; i < 3; i++) F.update(F.STEP); return { call: F.mindRead().call, said: F.tune('SAY.log').map(l => l.s).slice(-2), bond0: F.meta().bond | 0 }; });
  await page.waitForTimeout(120);
  await page.screenshot({ path: out + '/3_joint_call.png' }); await grab(page, 'call');
  const j1b = await page.evaluate(() => {
    const F = window.__ff, H = F.H, c = F.MIND.call; const hp0 = F.ENEMIES.filter(e => e.on).map(e => e.hp);
    H.lastDash = -9; F.tune('tryDash')(c.x - H.x, c.y - H.y);
    for (let i = 0; i < 14; i++) F.update(F.STEP);
    const foes = F.ENEMIES.filter(e => e.mhp === 3000);
    return { hits: F.MIND.callHits, bond: F.meta().bond | 0, hurt: foes.filter(e => e.hp < 3000 || !e.on).length, joints: F.stats().joints | 0 };
  });
  await page.screenshot({ path: out + '/4_joint_hit.png' });
  report.J1 = Object.assign(j1, j1b);
  ok('J1 the keeper rings a clump of 4 and calls "지금!"; a dash into the ring = 합동 일격: all 4 hit, bond 0 -> 1',
    j1.call && j1.said.some(s => /지금/.test(s)) && j1b.hits === 1 && j1b.bond === j1.bond0 + 1 && j1b.hurt === 4, JSON.stringify(report.J1));
  // ---- J2 a call left alone expires (no hit)
  const j2 = await page.evaluate(() => { const F = window.__ff; F.MIND.call = { x: F.H.x + 60, y: F.H.y, r: 22, t: 1.8, life: 1.8, n: 3 }; F.G.slowT = 0; F.G.hitstop = 0; for (let i = 0; i < 200; i++) F.update(F.STEP); return { call: F.MIND.call, miss: F.MIND.callMiss }; });
  ok('J2 an unanswered call expires (1.8 s of fighting time) and counts as missed', !j2.call && j2.miss === 1, JSON.stringify(j2));

  // ---- S1 secrets: fire, spread, wet, bonk, crack, slam, bowl, reflect
  await page.evaluate(ARENA);
  const s1 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, OBJ = F.tune('OBJ'), r = {};
    // fire: a lit torch under your feet; walking leaves burning steps; a foe in them catches
    const torch = { k: 'torch', used: true, x: H.x, y: H.y, room: -1, id: 9901 }; OBJ.push(torch);
    F.update(F.STEP); r.burn = H.burnT > 0; OBJ.splice(OBJ.indexOf(torch), 1);
    const e = F.spawnEnemy(0, H.x + 30, H.y, 0); e.st = 1; e.spd = 0; e.cd = 99; e.hp = e.mhp = 5000;
    for (let i = 0; i < 40; i++) { F.tune('input.mx = 1; input.my = 0'); F.update(F.STEP); }
    F.tune('input.mx = 0; input.my = 0');
    r.haz = F.tune('HAZ').filter(h => h.on && h.burn).length; r.foeBurn = e.burnT > 0;
    // wet: a fountain puts the fire out, wet feet drip
    const fo = { k: 'fountain', used: true, x: H.x, y: H.y, room: -1, id: 9902 }; OBJ.push(fo);
    F.update(F.STEP); r.wet = H.wetT > 0; r.out = !(H.burnT > 0); OBJ.splice(OBJ.indexOf(fo), 1);
    e.on = false;
    return r;
  });
  // bonk + crack: three dashes into the same wall spot
  const s2 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, RT = F.tune('RT'); const room = RT.rooms[RT.cur >= 0 ? RT.cur : RT.node];
    const r = { bonk: 0 };
    for (let k = 0; k < 3; k++) {
      H.x = room.wx0 + 14; H.y = (room.wy0 + room.wy1) / 2; H.lastDash = -9; H.dashT = 0;
      const n0 = F.SEC.n.bonk; F.tune('tryDash(-1, 0)'); for (let i = 0; i < 14; i++) F.update(F.STEP); if (F.SEC.n.bonk > n0) r.bonk++;
      if (k === 0) r.stopped = H.dashT <= 0;
    }
    r.crack = F.SEC.n.crack; r.orbs = F.tune('ORBS').filter(o => o.on).length;
    return r;
  });
  // slam: a foe knocked hard into a wall; bowl: a foe knocked into another foe
  const s3 = await page.evaluate(() => {
    const F = window.__ff, H = F.H, RT = F.tune('RT'); const room = RT.rooms[RT.cur >= 0 ? RT.cur : RT.node]; const r = {};
    for (const x of F.ENEMIES) x.on = false;
    const a = F.spawnEnemy(0, room.wx0 + 8, (room.wy0 + room.wy1) / 2, 0); a.st = 1; a.spd = 0; a.cd = 99; a.hp = a.mhp = 5000; a.kx = -200; a.ky = 0;
    for (let i = 0; i < 4; i++) F.update(F.STEP); r.slam = F.SEC.n.slam; r.stun = a.stunT > 0; r.aHurt = a.hp < 5000;
    a.on = false;
    const b = F.spawnEnemy(0, H.x + 40, H.y, 0), c = F.spawnEnemy(0, H.x + 49, H.y, 0);
    for (const x of [b, c]) { x.st = 1; x.spd = 0; x.cd = 99; x.hp = x.mhp = 5000; }
    b.kx = 160; F.update(F.STEP); r.bowl = F.SEC.n.bowl; r.cFly = c.kx > 40; r.both = b.hp < 5000 && c.hp < 5000;
    for (const x of F.ENEMIES) x.on = false;
    return r;
  });
  // reflect: a wraith bolt flying at you, your swing meets it
  const s4 = await page.evaluate(() => {
    const F = window.__ff, H = F.H; const w = F.spawnEnemy(4, H.x + 60, H.y, 0); w.st = 1; w.spd = 0; w.cd = 99; w.hp = w.mhp = 5000;
    F.tune('shootEnemy')(H.x + 24, H.y - 7, Math.PI, 78, 5, F.tune('M.fx_skull'));
    H.atkAng = 0; F.tune('heroStrike()');
    let back = 0; for (const p of F.tune('PROJ')) if (p.on && p.k === 3 && p.vx > 0) back++;
    for (let i = 0; i < 40; i++) F.update(F.STEP);
    return { reflect: F.SEC.n.reflect, back, wHurt: w.hp < 5000 };
  });
  const sec = await page.evaluate(() => ({ found: window.__ff.secretsFound(), meta: Object.keys(window.__ff.meta().secrets || {}) }));
  report.S = { s1, s2, s3, s4, sec };
  ok('S1 불붙은 발: a lit torch underfoot sets your feet alight; walking leaves burning steps; a foe in them catches (불 번짐)', s1.burn && s1.haz >= 3 && s1.foeBurn, JSON.stringify(s1));
  ok('S2 젖은 발: a fountain puts the fire out and leaves you wet', s1.wet && s1.out, JSON.stringify(s1));
  ok('S3 벽에 쿵: a dash into a wall stops with a thud; the same spot three times cracks it and gold falls out (벽 틈 금화)', s2.bonk === 3 && s2.stopped && s2.crack === 1 && s2.orbs >= 6, JSON.stringify(s2));
  ok('S4 벽에 처박기: a foe flung into a wall is hurt and dazed; 볼링: a flung foe hits another, both hurt, the second flies', s3.slam === 1 && s3.stun && s3.aHurt && s3.bowl === 1 && s3.cFly && s3.both, JSON.stringify(s3));
  ok('S5 되받아치기: a swing meets a wraith bolt, it flies back and hits the wraith', s4.reflect === 1 && s4.back === 1 && s4.wHurt, JSON.stringify(s4));
  ok('S6 all 8 secrets found are saved (비밀 발견 8/8)', sec.found === 8 && sec.meta.length === 8, JSON.stringify(sec));

  // ---- Z1 화면 크기 in the pause menu: a real tap changes the camera scale and is saved
  await page.evaluate(ARENA);
  await page.evaluate(() => window.__ff.tune('pauseOpen()')); await page.waitForTimeout(250);
  const z0 = await T('BVIEW.s');
  await page.screenshot({ path: out + '/5_pause_zoom.png' }); await grab(page, 'pause');
  await page.click('[data-a=zoom][data-v="2"]'); await page.waitForTimeout(200);
  const z2 = await T('BVIEW.s');
  await page.click('[data-a=zoom][data-v="0"]'); await page.waitForTimeout(200);
  const zw = await T('({ s: BVIEW.s, bw: BVIEW.bw })');
  const zs = await page.evaluate(() => { window.__ff.reloadMeta(); return window.__ff.meta().zoom; });
  report.Z1 = { z0, z2, zw, zs };
  ok('Z1 화면 크기: 가까이 zooms in, 넓게 zooms out (shows more), saved after a reload', z2 > z0 && zw.s < z0 && zs === 0, JSON.stringify(report.Z1));
  await page.evaluate(() => { const F = window.__ff; F.meta().zoom = 1; F.tune('setZoom(1)'); F.tune('pauseClose()'); });

  // ---- A1 the external hook sees it: FateAI.read().mind / secrets
  const a1 = await page.evaluate(() => { const r = window.FateAI.read(); return { mind: !!r.mind && 'habits' in r.mind && 'plan' in r.mind, sec: !!r.secrets && 'fire' in r.secrets }; });
  ok('A1 FateAI.read() carries mind (plan, habits, intent) and secrets for an external brain', a1.mind && a1.sec, JSON.stringify(a1));

  // ---- R1 the run's end lists 합동 일격 and 비밀 발견
  const r1 = await page.evaluate(() => window.__ff.tune('skillRecord()').map(r => r.k));
  ok('R1 the skill record shows 합동 일격 and 비밀 발견', r1.includes('합동 일격') && r1.includes('비밀 발견'), JSON.stringify(r1));

  ok('L latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('L console errors 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

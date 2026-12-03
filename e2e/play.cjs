// e2e: real 390x844 render of dist/index.html. Drives the game with real pointer input, uses debug jumps only to
// reach late-game states deterministically, captures screenshots to shots/ and asserts 0 console errors / 0 external requests.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const D_BOSS = [5, 10, 15, 20];
const OUT = path.join(ROOT, 'shots', process.env.ROUND || 'r7');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false });
  const page = await ctx.newPage();
  const problems = [], external = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  const url = 'file://' + path.join(ROOT, 'dist', 'index.html');
  await page.goto(url); // normal build: no ?debug=1, so the debug overlay must not exist
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot', name); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const click = (sel) => page.click(sel, { timeout: 4000 });

  await wait(1600);
  const dbgPresent = await ev(() => !!document.getElementById('dbg'));
  await shot('01_title');
  await click('[data-act=start]');
  // (d) 운명의 계약: 3 cards before the first fight
  await page.waitForSelector('.scr-contract', { timeout: 4000 });
  await wait(500);
  await shot('d_fate_contract');
  await click('[data-act=contract][data-arg="0"]');
  const contractOk = await ev(() => { const s = window.__OF.state.sim; return s.phase === 'battle' && s.contracts.po === 1; });
  await wait(400);
  await ev(() => { const s = window.__OF.state.sim; for (let i = 0; i < 16; i++) s.queue.push('grunt'); }); // stage 1 must not clear during the scripted shots
  await ev(() => window.__OF.perf(true));
  const perf = {};
  const grabPerf = async (k) => { perf[k] = await ev(() => window.__OF.perf()); await ev(() => window.__OF.perf(true)); };

  // real input: taps on the battlefield, a hold (heavy), drags to move
  const tapAt = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await wait(40); await page.mouse.up(); };
  // real drag that brings the hero back to its lane (y ≈ 0.72H) before a battle screenshot
  const heroHome = async () => {
    const p = await ev(() => { const s = window.__OF.state.sim; return { x: s.p.x, y: s.p.y }; });
    const dy = 608 - p.y, dx = 195 - p.x;
    if (Math.abs(dy) + Math.abs(dx) < 8) return;
    await page.mouse.move(200, 700); await page.mouse.down();
    await page.mouse.move(200 + dx / 1.15, 700 + dy / 1.15, { steps: 8 }); await wait(30); await page.mouse.up();
  };
  const drainSlot = async () => { // accept any (late) reroll prompt until the reels are idle
    for (let i = 0; i < 60; i++) { await acceptPrompt(); if (await ev(() => window.__OF.state.sim.slot.state === 'idle')) return; await wait(150); }
    throw new Error('slot never idle');
  };
  const acceptPrompt = async () => { if (await ev(() => window.__OF.state.sim.phase === 'slotPrompt')) { await click('[data-act=slot][data-arg=accept]'); await wait(500); } };
  for (let i = 0; i < 14; i++) {
    const p = await ev(() => { const s = window.__OF.state.sim; const e = s.enemies.filter((q) => !q.dead).sort((a, b) => b.y - a.y)[0]; return { px: s.p.x, py: s.p.y, ex: e ? e.x : 195, ey: e ? e.y : 400 }; });
    await page.mouse.move(p.px, 720); await page.mouse.down();
    await page.mouse.move(p.px + (p.ex - p.px) * 0.6, 720 - Math.max(0, (p.py - p.ey - 120)) * 0.5, { steps: 6 });
    await page.mouse.up();
    for (let k = 0; k < 4; k++) await tapAt(195, 760);
  }
  await page.mouse.move(195, 760); await page.mouse.down(); await wait(950); await page.mouse.up(); // charged heavy
  await wait(120);
  // keep three foes on the field for the shot (top up if the taps already cut some down), then keep the combo going
  await ev(() => { const s = window.__OF.state.sim; window.__OF.cheat.god(); s.queue.unshift('grunt', 'grunt', 'grunt');
    const alive = s.enemies.filter((q) => !q.dead).length; for (let i = alive; i < 3; i++) { const e = s.spawnEnemy(s.queue.shift(), { noMut: true }); if (e) { e.emerge = 0.05; } } });
  await wait(600);
  for (let k = 0; k < 6; k++) {
    const p = await ev(() => { const s = window.__OF.state.sim; const e = s.enemies.filter((q) => !q.dead).sort((a, b) => b.y - a.y)[0]; return e ? { x: e.x, y: e.y, px: s.p.x, py: s.p.y } : null; });
    if (p && p.py - p.y > 90) { await page.mouse.move(p.px, 740); await page.mouse.down(); await page.mouse.move(p.px + (p.x - p.px) * 0.8, 740 - (p.py - p.y - 80), { steps: 5 }); await page.mouse.up(); }
    await tapAt(195, 760); await wait(60);
  }
  await ev(() => { const s = window.__OF.state.sim; const alive = s.enemies.filter((q) => !q.dead); for (let i = alive.length; i < 3; i++) { const e = s.spawnEnemy('grunt', { noMut: true }); if (e) e.emerge = 0.02; } if (s.combo < 6) s.combo = Math.max(s.combo, 6); s.comboT = 2; });
  await acceptPrompt();
  await heroHome();
  await ev(() => { const s = window.__OF.state.sim; s.gauge = 5; s.combo = Math.max(s.combo, 6); s.comboT = 2; });
  await wait(260);
  await tapAt(195, 760);
  await wait(120);
  await ev(() => { const s = window.__OF.state.sim; for (let i = 0; i < 24; i++) s.queue.push('grunt'); }); // keep stage 1 going through the edge test + slot shots
  if (await ev(() => window.__OF.state.sim.enemies.filter((q) => !q.dead).length < 3)) { // the last tap can kill one: top up again before the shot
    await ev(() => { const s = window.__OF.state.sim; const alive = s.enemies.filter((q) => !q.dead); for (let i = alive.length; i < 3; i++) { const e = s.spawnEnemy('grunt', { noMut: true }); if (e) e.emerge = 0.02; } });
    await wait(200);
  }
  let spinState = null;
  const battleState = await ev(() => { const s = window.__OF.state.sim; return { alive: s.enemies.filter((q) => !q.dead).length, combo: s.combo, enemyYs: s.enemies.filter((q) => !q.dead).map((q) => Math.round(q.y)), heroY: Math.round(s.p.y) }; });
  await shot('02_battle_3foes_combo');
  const clearShot = await ev(() => { const s = window.__OF.state.sim; return Math.min(999, ...s.enemies.filter((q) => !q.dead && !q.boss).map((q) => Math.round(s.rectToHeroCore(q)))); });
  fs.copyFileSync(path.join(OUT, '02_battle_3foes_combo.png'), path.join(OUT, 'a_battle_hero_unobstructed.png'));
  // (b) bead barrier on a monk (파계승)
  await ev(() => { const s = window.__OF.state.sim; const e = s.spawnEnemy('monk', { noMut: true, x: 195, y: 330 }); if (e) { e.emerge = 0.02; e.shield = Math.max(e.shield, 2); e.shieldMax = Math.max(e.shieldMax, 2); } });
  await wait(700);
  await shot('b_bead_barrier');
  // R6 (1): three elites side by side — ⚠ > name(+badge) > hint, ≤2 labels each, no label rectangles touching
  await ev(() => { const s = window.__OF.state.sim; const xs = [92, 195, 298];
    ['monk', 'hound', 'effigy'].forEach((t, i) => { const e = s.spawnEnemy(t, { noMut: true, x: xs[i], y: 300 }); if (e) { e.emerge = 0.02; if (i === 1) e.mut = 'glass'; } }); });
  await wait(2600); // let the elite intro banners pass
  await page.waitForFunction(() => { const s = window.__OF.state.sim; const el = s.enemies.filter((q) => !q.dead && q.elite && q.type === 'hound'); if (el[0] && el[0].state !== 'windup') { el[0].state = 'windup'; el[0].windT = 0.55; } return (window.OF.Render.labelsFrame || []).some((r) => r.kind === 'warn'); }, null, { timeout: 3000, polling: 'raf' }).catch(() => {});
  const labelShot = await ev(() => { const L = window.OF.Render.labelsFrame || []; const per = {}; let inter = 0;
    for (let i = 0; i < L.length; i++) { per[L[i].id] = (per[L[i].id] || 0) + 1; for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) inter++; } }
    return { labels: L.map((r) => r.kind), maxPer: Math.max(0, ...Object.values(per)), intersections: inter, elites: window.__OF.state.sim.enemies.filter((q) => !q.dead && q.elite).length }; });
  await shot('a_labels');

  // (a) drag the hero all the way to the left / right wall (and past it): the WHOLE sprite (idle and attack pose) must stay on screen
  const heroBox = () => ev(() => { const s = window.__OF.state.sim, p = s.p, A = window.OF.Art, D = window.OF.D;
    const h = D.SPRITE_H.hero[p.form], g = p.form > 0 ? D.FORMS[p.form].glow : null;
    const cw = Math.max(A.battle('hero', p.form, null, h, g).cw, A.battle('hero', p.form, 'atk', h, g).cw);
    const fy = p.y + h * 0.3, top = fy - A.battle('hero', p.form, null, h, g).h;
    return { x: Math.round(p.x), y: Math.round(p.y), x0: Math.round(p.x - cw / 2), x1: Math.round(p.x + cw / 2), top: Math.round(top), feet: Math.round(fy), pose: window.OF.Render.heroPose }; });
  const dragTo = async (dx, dy) => {
    const p = await ev(() => ({ x: window.__OF.state.sim.p.x }));
    const sx = U_clamp(p.x, 60, 330);
    await page.mouse.move(sx, 720); await page.mouse.down();
    await page.mouse.move(sx + dx, 720 + dy, { steps: 30 }); await wait(500); await page.mouse.up(); await wait(250);
  };
  const U_clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const edge = {};
  await dragTo(-420, 0); await dragTo(-200, 0); // keep pushing into the wall
  edge.left = await heroBox();
  await shot('a1_edge_left_hero_whole');
  await dragTo(420, 0); await dragTo(420, 0); await dragTo(200, 0);
  edge.right = await heroBox();
  await shot('a2_edge_right_hero_whole');
  await dragTo(0, 300); edge.bottom = await heroBox();
  await dragTo(0, -400); edge.top = await heroBox();
  // (b) attack pose: tap at the wall and freeze the frame while the 0.12s attack pose is up
  await dragTo(-420, 300);
  let gotPose = false;
  for (let i = 0; i < 10 && !gotPose; i++) {
    await acceptPrompt();
    await ev(() => { window.__OF.state.sim.p.swing = null; });
    await page.mouse.move(195, 760); await page.mouse.down(); await page.mouse.up();
    gotPose = await page.waitForFunction(() => { if (window.OF.Render.heroPose === 'atk') { window.__OF.state.paused = true; return true; } return false; }, null, { timeout: 700, polling: 'raf' }).then(() => true, () => false);
  }
  if (!gotPose) console.error('no attack pose', await ev(() => { const s = window.__OF.state.sim; return JSON.stringify({ ph: s.phase, slot: s.slot.state, swing: s.p.swing, pose: window.OF.Render.heroPose, alive: s.enemies.filter((q) => !q.dead).length }); }));
  edge.atk = await heroBox();
  await wait(60);
  await shot('b_attack_pose');
  await ev(() => { window.__OF.state.paused = false; });
  const inside = (b) => b.x0 >= 0 && b.x1 <= 390 && b.top >= 112 && b.feet <= 730;
  const edgeOk = ['left', 'right', 'bottom', 'top', 'atk'].every((k) => edge[k] && inside(edge[k])) && edge.atk.pose === 'atk' && edge.left.x < 100 && edge.right.x > 290;
  await heroHome(); await heroHome();

  for (let i = 0; i < 40; i++) { // drain the natural spin (accepting a late prompt) until the reels are idle
    await acceptPrompt();
    if (await ev(() => { const s = window.__OF.state.sim; return s.slot.state === 'idle' && s.phase === 'battle'; })) break;
    await wait(200);
  }
  await ev(() => { window.__OF.cheat.god(); window.__OF.cheat.gold(80); window.__OF.cheat.nextSlot({ reels: ['fire', 'fire', 'moon'], kind: 'pair', sym: 'fire', odd: 2 }); window.__OF.cheat.gauge(); });
  // mid-battle spin: the reel sheet sits at the bottom, the enemy band + hero stay visible
  await ev(() => { const s = window.__OF.state.sim; for (const e of s.enemies) e.curse = false; const alive = s.enemies.filter((q) => !q.dead); for (let i = alive.length; i < 3; i++) { const e = s.spawnEnemy('grunt', { noMut: true }); if (e) e.emerge = 0.02; } });
  await page.waitForFunction(() => { const S = window.__OF.state.sim, s = S.slot; for (const e of S.enemies) e.curse = false; if (s.state === 'idle' && S.phase === 'battle' && S.gauge < 100) window.__OF.cheat.gauge(); return s.state === 'spinning' && s.t > 0.3; }, null, { timeout: 8000 }).catch(async (e) => { console.error('no spin', await ev(() => { const s = window.__OF.state.sim; return JSON.stringify({ ph: s.phase, st: s.slot.state, g: s.gauge, sealed: s.sealed(), q: s.queue.length, alive: s.enemies.filter((q) => !q.dead).length, ui: window.OF.UI.cur, stage: s.stage }); })); throw e; });
  spinState = await ev(() => { const s = window.__OF.state.sim; const L = window.OF.Render.slotSheet(false); const al = s.enemies.filter((q) => !q.dead);
    return { slot: s.slot.state, sheetTop: Math.round(L.y), alive: al.length, enemyFeetMax: Math.round(Math.max(0, ...al.map((q) => q.y + 0.35 * window.OF.D.spriteH(q)))), heroY: Math.round(s.p.y) }; });
  await shot('03_slot_spinning_enemies_visible');
  try { await page.waitForSelector('.scr-prompt', { timeout: 5000 }); } catch (e) {
    console.error('no prompt', await ev(() => { const s = window.__OF.state.sim; return JSON.stringify({ ph: s.phase, st: s.slot.state, res: s.slot.res, ui: window.OF.UI.cur }); })); throw e; }
  await wait(200);
  await shot('04_slot_pair_reroll');
  await click('[data-act=slot][data-arg=gold]');
  await page.waitForFunction(() => { const s = window.__OF.state.sim; return s.slot.state === 'idle' || s.phase === 'slotPrompt'; }, null, { timeout: 6000 });
  if (await ev(() => window.__OF.state.sim.phase === 'slotPrompt')) await click('[data-act=slot][data-arg=accept]');
  await page.waitForFunction(() => window.__OF.state.sim.slot.state === 'idle', null, { timeout: 6000 });
  await ev(() => { window.__OF.cheat.nextSlot({ reels: ['sword', 'sword', 'sword'], kind: 'jackpot', sym: 'sword', odd: -1 }); window.__OF.cheat.gauge(); });
  await wait(1550);
  await shot('05_jackpot_fever'); fs.copyFileSync(path.join(OUT, '05_jackpot_fever.png'), path.join(OUT, 'd_jackpot.png'));
  await wait(1200);
  await grabPerf('stage1_slot_jackpot');

  // stage clear -> relic draft (stage 1 is a draft stage) -> path choice
  await ev(() => window.__OF.cheat.clear());
  await page.waitForSelector('.scr-relic', { timeout: 8000 });
  await wait(300);
  await shot('06_relic_draft');
  await click('[data-act=relic][data-arg="0"]');
  await page.waitForSelector('.scr-path', { timeout: 4000 });
  await shot('06b_path_choice');
  await click('[data-act=path][data-arg="1"]');
  await wait(800);

  // jump to boss 1
  await ev(() => { window.__OF.cheat.stage(5); window.__OF.cheat.god(); });
  await page.waitForFunction(() => OF.Render.cut && OF.Render.cut.kind === 'boss' && OF.Render.cut.t > 0.7, null, { timeout: 8000 });
  await shot('07_boss_intro');
  // (c) stage-5 boss with its barrier (bead shield) up, after the intro cut
  await page.waitForFunction(() => !OF.Render.cut && window.__OF.state.sim.enemies.some((q) => q.boss && !q.dead && q.state !== 'enter'), null, { timeout: 8000 });
  await heroHome();
  // bring the boss to its first HP gate the same way the sim does (2/3 HP → bead barrier ×2)
  await ev(() => { const s = window.__OF.state.sim, b = s.enemies.find((q) => q.boss && !q.dead); if (b && !(b.shield > 0)) { b.hp = Math.min(b.hp, b.maxHp * 0.66); } });
  await page.waitForFunction(() => { const b = window.__OF.state.sim.enemies.find((q) => q.boss && !q.dead); return b && b.shield > 0; }, null, { timeout: 4000 }).catch(() => {});
  await wait(500);
  const barrier = await ev(() => { const b = window.__OF.state.sim.enemies.find((q) => q.boss && !q.dead); return b ? { id: b.bossId, shield: b.shield, stage: window.__OF.state.sim.stage } : null; });
  await shot('c_boss5_barrier');
  await ev(() => window.__OF.perf(true));
  await ev(() => { window.__OF.cheat.bot(true); window.__OF.cheat.ult(); });
  await wait(4200);
  await ev(() => window.__OF.cheat.bot(false));
  await acceptPrompt();
  await heroHome();
  for (let i = 0; i < 6; i++) { await tapAt(195, 760); await wait(50); }
  await shot('08_boss_fight');

  await grabPerf('boss1');
  await ev(() => { window.__OF.cheat.bot(false); window.__OF.cheat.clear(); });
  // (c) purification: slow-mo + ink burst + '정화 · 5관' banner with the soul count-up
  await page.waitForFunction(() => OF.Render.purify && OF.Render.purify.t > 1.3, null, { timeout: 6000 });
  const purify = await ev(() => ({ stage: OF.Render.purify.stage, souls: OF.Render.purify.souls, skipEarly: window.__OF.state.sim.cmd('skip') }));
  await shot('c_purify_banner');
  await page.waitForFunction(() => window.__OF.state.sim.phase === 'awaken', null, { timeout: 8000 });
  await ev(() => window.__OF.perf(true));
  await wait(1250);
  await shot('09_awakening_cutscene');
  await wait(800);
  await grabPerf('awakening_cut');
  await page.waitForSelector('.scr-gamble', { timeout: 6000 });
  await shot('10_gamble');
  await click('[data-act=bet][data-arg="2"]');
  await wait(1000);
  await shot('11_gamble_result');
  await click('[data-act=gambleLeave]');
  await page.waitForSelector('.scr-shop', { timeout: 4000 });
  await shot('12_shop');
  await click('[data-act=shopLeave]');
  await wait(600);
  await ev(() => window.__OF.cheat.god());
  for (let i = 0; i < 16; i++) await tapAt(195, 760);
  await acceptPrompt();
  await heroHome();
  await ev(() => { const s = window.__OF.state.sim; s.gauge = 5; s.spawnEnemy('effigy', { noMut: true }); });
  await wait(700);
  await shot('13_form1_elite_banner');

  // form 2 / 3 quick looks
  await ev(() => { const s = window.__OF.state.sim; s.p.form = 2; s.recalc(); window.__OF.cheat.stage(12); window.__OF.cheat.god(); });
  await wait(2500);
  for (let i = 0; i < 12; i++) await tapAt(195, 760);
  await drainSlot();
  await ev(() => { window.__OF.state.sim.gauge = 5; });
  await heroHome();
  for (let i = 0; i < 4; i++) await tapAt(195, 760);
  await shot('14_form2_battle');
  await ev(() => { const s = window.__OF.state.sim; s.p.form = 3; s.recalc(); for (let i = 0; i < 3; i++) s.spirits.push({ a: i * 2.1, x: s.p.x, y: s.p.y, t: i * 0.2, dash: 0, tx: 0, ty: 0 }); window.__OF.cheat.stage(20); window.__OF.cheat.god(); });
  await wait(3200);
  await ev(() => { window.__OF.perf(true); window.__OF.cheat.bot(true); });
  await wait(5000);
  await ev(() => window.__OF.cheat.bot(false));
  await drainSlot();
  await ev(() => { window.__OF.state.sim.gauge = 5; });
  await heroHome();
  for (let i = 0; i < 10; i++) await tapAt(195, 760);
  await shot('15_form3_final_boss');
  await grabPerf('final_boss');

  await ev(() => window.__OF.cheat.die());
  await page.waitForSelector('.scr-results', { timeout: 8000 });
  await wait(900);
  await shot('16_results_meta');
  await click('[data-act=meta]');
  await wait(300);
  await shot('17_soul_altar');
  await click('[data-act=back]');
  await click('[data-act=toTitle]');
  await click('[data-act=codex]');
  await wait(300);
  await shot('18_codex');

  // R6-2 theme rotation: stages 1/5/9/13/17 each in their own theme; mean colour of the battlefield canvas per theme
  const page3 = await ctx.newPage();
  page3.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('[themes] ' + m.type() + ': ' + m.text()); });
  page3.on('pageerror', (e) => problems.push('[themes] pageerror: ' + e.message));
  await page3.goto(url); await page3.waitForTimeout(1200);
  await page3.click('[data-act=start]'); await page3.waitForSelector('.scr-contract', { timeout: 4000 }); await page3.click('[data-act=contract][data-arg="0"]');
  const themes = [];
  for (const n of [1, 5, 9, 13, 17]) {
    await page3.evaluate((n) => { const O = window.__OF; O.cheat.god(); O.cheat.stage(n); }, n);
    await page3.waitForTimeout(D_BOSS.includes(n) ? 3600 : 1400);
    await page3.evaluate(() => window.__OF.perf(true));
    await page3.waitForTimeout(1800);
    const info = await page3.evaluate(() => {
      const cv = document.querySelector('canvas'), c = document.createElement('canvas'); c.width = 39; c.height = 84;
      const g = c.getContext('2d'); g.drawImage(cv, 0, 0, 39, 84); const d = g.getImageData(0, 0, 39, 84).data; let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const n = d.length / 4;
      const bb = (() => { const c2 = document.createElement('canvas'); c2.width = 39; c2.height = 36; const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, cv.height * 200 / 844, cv.width, cv.height * 360 / 844, 0, 0, 39, 36); const q = g2.getImageData(0, 0, 39, 36).data; const m = [0, 0, 0]; for (let i = 0; i < q.length; i += 4) { m[0] += q[i]; m[1] += q[i + 1]; m[2] += q[i + 2]; } return m.map((v) => Math.round(v / (q.length / 4))); })();
      const R = window.OF.Render; return { battleBand: bb, theme: window.__OF.state.sim.plan.theme, name: window.OF.D.THEMES[window.__OF.state.sim.plan.theme].name, mean: [r / n, gg / n, b / n].map(Math.round), p95: window.__OF.perf().ivP95, bgCached: Object.keys(R.bgCache).length };
    });
    info.stage = n; themes.push(info);
    info.png = (await page3.screenshot()).toString('base64');
  }
  let minDist = 1e9;
  for (let i = 0; i < themes.length; i++) for (let j = i + 1; j < themes.length; j++) { const a = themes[i].mean, b = themes[j].mean; minDist = Math.min(minDist, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
  // theme banner shot at a theme change (stage 9 start), then the 5-shot grid
  await page3.evaluate(() => window.__OF.cheat.stage(9)); await page3.waitForTimeout(350);
  await page3.waitForTimeout(250);
  const themeBan = await page3.evaluate(() => { const R = window.OF.Render, b = R.themeBan; return b ? { name: b.name, t: +b.t.toFixed(2), fade: +R.bgFade.toFixed(2), rect: R.themeBanRect } : null; });
  // elite intro: plate under the track (not the middle third), once per run per foe
  const eliteBan = await page3.evaluate(() => { const s = window.__OF.state.sim, R = window.OF.Render; R.eliteSeen = {}; R.eliteBan = null;
    s.spawnEnemy('lantern', { x: 120, y: 320 }); const first = !!R.eliteBan; return { first }; });
  await page3.waitForTimeout(120);
  Object.assign(eliteBan, await page3.evaluate(() => { const R = window.OF.Render; return { rect: R.eliteBanRect, foe: R.eliteBan && R.eliteBan.foe }; }));
  await page3.screenshot({ path: path.join(OUT, 'e_elite_plate.png') });
  await page3.waitForTimeout(2200);
  Object.assign(eliteBan, await page3.evaluate(() => { const s = window.__OF.state.sim, R = window.OF.Render; s.spawnEnemy('lantern', { x: 260, y: 320 }); return { second: !!R.eliteBan }; }));
  await page3.waitForTimeout(100);
  eliteBan.secondShown = await page3.evaluate(() => !!window.OF.Render.eliteBan);
  const grid = await ctx.newPage(); await grid.setViewportSize({ width: 1000, height: 452 });
  await grid.setContent('<body style="margin:0;background:#0b0a0f;display:flex;gap:4px;padding:4px;font:12px sans-serif;color:#F2E8D5">' + themes.map((t) =>
    '<div style="text-align:center"><img src="data:image/png;base64,' + t.png + '" style="width:195px;height:422px;display:block"><div>' + t.stage + '관 · ' + t.name + '</div></div>').join('') + '</body>');
  await grid.waitForTimeout(300); await grid.screenshot({ path: path.join(OUT, 'b_themes2.png') }); await grid.close();
  for (const t of themes) delete t.png;
  const withinThemeDiffPct = await page3.evaluate(() => { const A = window.OF.Art, out = [];
    for (let t = 0; t < 5; t++) { const px = (v) => A.bg(t, 195, 422, v).getContext('2d').getImageData(0, 0, 195, 422).data; const a = px(0); let worst = 0;
      for (let v = 1; v < 4; v++) { const c = px(v); let d = 0; for (let i = 0; i < a.length; i += 4) d += (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2])) / 3; worst = Math.max(worst, d / (a.length / 4) / 2.55); }
      out.push(+worst.toFixed(2)); } return out; });
  const themeCheck = { themes, minMeanColourDist: Math.round(minDist), distinctThemes: new Set(themes.map((t) => t.theme)).size, themeBan, withinThemeDiffPct, eliteBan, battleBandMax: Math.max(...themes.map((t) => Math.max(...t.battleBand))) };
  // R6-3 relic grades / family sets: a 紅 vajra (flip → halo → 紅 stamp), then claw + twin completes the 殺 set
  await page3.evaluate(() => { const s = window.__OF.state.sim; s.relics = []; s.relicGrade = {}; s.recalc(); for (let i = 0; i < 10; i++) s.queue.push('grunt'); });
  await page3.waitForTimeout(1300);
  const relicCheck = await page3.evaluate(() => { const s = window.__OF.state.sim; const a0 = s.st.atk; window.__OF.cheat.relic('vajra', 2); return { a0, heavyMulHong: +s.st.heavyMul.toFixed(3), slowT: +s.slowT.toFixed(2) }; });
  await page3.waitForTimeout(520);
  relicCheck.stamp = await page3.evaluate(() => { const q = window.OF.Render.relicGet; return q ? { grade: q.grade, t: +q.t.toFixed(2) } : null; });
  await page3.screenshot({ path: path.join(OUT, 'c_relic_hong.png') }); console.log('shot c_relic_hong');
  await page3.waitForTimeout(1600);
  Object.assign(relicCheck, await page3.evaluate(() => { const s = window.__OF.state.sim; window.__OF.cheat.relic('claw', 1); const a2 = s.mods.atk, before = !!s.sets.sal; window.__OF.cheat.relic('twin', 0);
    const e = s.enemies.find((q) => !q.dead && !q.boss); if (e) s.killEnemy(e, {});
    return { setBefore: before, setAfter: !!s.sets.sal, atkModDelta: +(s.mods.atk - a2).toFixed(3), frenzy: !!s.buffs.frenzy, famN: s.famN }; }));
  await page3.waitForTimeout(220);
  await page3.screenshot({ path: path.join(OUT, 'd_set_bonus.png') }); console.log('shot d_set_bonus');
  await page3.close();

  // R6-4 persistent contract ranks: 4 runs in a fresh profile, always 破 → ranks 1,2,3,3; damage bonus must equal the rank's value
  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page4 = await ctx4.newPage();
  page4.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('[rank] ' + m.type() + ': ' + m.text()); });
  page4.on('pageerror', (e) => problems.push('[rank] pageerror: ' + e.message));
  await page4.goto(url); await page4.waitForTimeout(1200);
  const rankRuns = [];
  for (let run = 0; run < 4; run++) {
    await page4.click(run === 0 ? '[data-act=start]' : '.scr-results [data-act=start]'); await page4.waitForSelector('.scr-contract', { timeout: 5000 }); await page4.waitForTimeout(400);
    const card = await page4.evaluate(() => { const b = document.querySelector('[data-act=contract][data-arg="0"]'); return { lv: b.querySelector('.lv').textContent, tag: b.querySelector('.rk').textContent, auto: [...document.querySelectorAll('.card.contract')].findIndex((c) => c.querySelector('.auto')) }; });
    if (run === 2) await page4.screenshot({ path: path.join(OUT, 'e_contract_rank.png') });
    const m0 = await page4.evaluate(() => window.__OF.state.sim.mods.atk);
    await page4.click('[data-act=contract][data-arg="0"]'); await page4.waitForTimeout(300);
    const after = await page4.evaluate(() => { const S = window.__OF.state; return { rank: S.meta.contractRank.po, saved: JSON.parse(localStorage.getItem('oddsforge.meta')).contractRank.po, atkDelta: +(S.sim.mods.atk).toFixed(4) }; });
    after.atkDelta = +(after.atkDelta - m0).toFixed(4); Object.assign(after, card);
    await page4.evaluate(() => window.__OF.cheat.die()); await page4.waitForSelector('.scr-results', { timeout: 8000 }); await page4.waitForTimeout(300);
    after.resultLine = await page4.evaluate(() => (document.querySelector('.results .cline') || {}).textContent || '');
    rankRuns.push(after);
  }
  const rankCheck = { runs: rankRuns, ranks: rankRuns.map((r) => r.rank), ok: rankRuns.map((r) => r.rank).join() === '1,2,3,3' && rankRuns.every((r) => r.saved === r.rank && Math.abs(r.atkDelta - (0.12 + 0.04 * (r.rank - 1))) < 1e-3) && /破 → Lv2/.test(rankRuns[1].resultLine) };
  await page4.screenshot({ path: path.join(OUT, 'e2_contract_result.png') });
  // R6-5 results primary button: (a) short of souls → greyed '+N영혼 더 필요', tap → altar; (b) affordable → one tap buys the cheapest and a new run starts < 1s
  const runToResults = async (souls) => {
    await page4.click('.scr-results [data-act=start]'); await page4.waitForSelector('.scr-contract', { timeout: 5000 }); await page4.click('[data-act=contract][data-arg="1"]');
    await page4.evaluate((n) => { window.__OF.state.meta.souls = n; window.__OF.cheat.die(); }, souls); await page4.waitForSelector('.scr-results', { timeout: 8000 }); await page4.waitForTimeout(700);
  };
  await runToResults(0);
  const btnOff = await page4.evaluate(() => { const b = document.querySelector('.results .up2'); const r = b.getBoundingClientRect(); return { text: b.textContent, dim: b.classList.contains('dim'), act: b.getAttribute('data-act'), souls: window.__OF.state.meta.souls, w: r.width, sw: b.scrollWidth }; });
  const offPng = (await page4.screenshot()).toString('base64');
  await page4.click('.results .up2'); await page4.waitForTimeout(300);
  btnOff.after = await page4.evaluate(() => window.OF.UI.cur);
  await page4.click('[data-act=back]'); await page4.waitForTimeout(200);
  await runToResults(100);
  const btnOn = await page4.evaluate(() => { const b = document.querySelector('.results .up2'); const S = window.__OF.state; return { text: b.textContent, dim: b.classList.contains('dim'), act: b.getAttribute('data-act'), arg: b.getAttribute('data-arg'), souls: S.meta.souls, cheapest: window.OF.Meta.cheapest(S.meta), upg: Object.assign({}, S.meta.upg) }; });
  const onPng = (await page4.screenshot()).toString('base64');
  const t0 = Date.now(); await page4.click('.results .up2');
  await page4.waitForFunction(() => { const s = window.__OF.state.sim; return s && (s.phase === 'contract' || s.phase === 'battle') && s.run.time < 1; }, null, { timeout: 3000 });
  btnOn.startMs = Date.now() - t0;
  btnOn.after = await page4.evaluate((id) => { const S = window.__OF.state; return { lv: S.meta.upg[id], souls: S.meta.souls, saved: JSON.parse(localStorage.getItem('oddsforge.meta')).upg[id], phase: S.sim.phase }; }, btnOn.arg);
  const resultBtn = { off: btnOff, on: btnOn, ok: btnOff.dim && btnOff.act === 'meta' && /영혼 더 필요/.test(btnOff.text) && btnOff.after === 'meta' && btnOff.sw <= btnOff.w + 1 &&
    !btnOn.dim && btnOn.act === 'upgradeGo' && btnOn.arg === btnOn.cheapest.id && btnOn.after.lv === btnOn.upg[btnOn.arg] + 1 && btnOn.after.saved === btnOn.after.lv && btnOn.after.souls === btnOn.souls - btnOn.cheapest.cost && btnOn.startMs < 1000 };
  {
    const gp = await ctx4.newPage(); await gp.setViewportSize({ width: 800, height: 470 });
    await gp.setContent('<body style="margin:0;background:#0b0a0f;display:flex;gap:8px;padding:6px;font:13px sans-serif;color:#F2E8D5">' + [[offPng, '영혼 부족 (비활성 → 제단)'], [onPng, '강화 가능 (활성 → 구매 + 즉시 재시작)']].map((q) =>
      '<div style="text-align:center"><img src="data:image/png;base64,' + q[0] + '" style="width:390px;height:422px;object-fit:cover;object-position:50% 70%;display:block"><div>' + q[1] + '</div></div>').join('') + '</body>');
    await gp.waitForTimeout(300); await gp.screenshot({ path: path.join(OUT, 'f_result_button.png') }); await gp.close();
  }

  // R6-6 오늘의 운명: 3 daily runs the same day → identical contract / relic order / grades / mutation order; clear ×1.3 once, second clear 0
  const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page5 = await ctx5.newPage();
  page5.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('[daily] ' + m.type() + ': ' + m.text()); });
  page5.on('pageerror', (e) => problems.push('[daily] pageerror: ' + e.message));
  await page5.goto(url); await page5.waitForTimeout(1300);
  const titlePng = (await page5.screenshot()).toString('base64');
  const dailyCardText = await page5.evaluate(() => document.querySelector('.daily').textContent);
  const dailyRuns = []; let resPng = null;
  for (let run = 0; run < 3; run++) {
    await page5.click(run === 0 ? '.daily' : '.scr-results [data-act=start][data-arg=again]'); await page5.waitForSelector('.scr-contract', { timeout: 5000 }); await page5.waitForTimeout(300);
    const seq = await page5.evaluate(() => { const s = window.__OF.state.sim; return { key: s.daily && s.daily.key, contract: s.choice.options.join(), cards: document.querySelectorAll('.card.contract').length }; });
    await page5.click('[data-act=contract][data-arg="0"]'); await page5.waitForTimeout(200);
    Object.assign(seq, await page5.evaluate(() => { const s = window.__OF.state.sim; // drafts and mutations come from the date streams; draw them as the game would
      const drafts = []; for (let k = 0; k < 3; k++) { const o = s.rollRelics(3); drafts.push(o.join(',') + '|' + o.map(() => s.rollGrade('base')).join('')); }
      const muts = []; for (let i = 0; i < 80; i++) { const e = s.spawnEnemy('grunt', {}); muts.push(e && e.mut ? e.mut : '-'); } s.enemies = [];
      return { drafts: drafts.join(' ; '), muts: muts.join(','), mutCount: muts.filter((m) => m !== '-').length }; }));
    const before = await page5.evaluate(() => window.__OF.state.meta.souls);
    if (run < 2) await page5.evaluate(() => window.__OF.cheat.win()); else await page5.evaluate(() => window.__OF.cheat.die());
    await page5.waitForSelector('.scr-results', { timeout: 8000 }); await page5.waitForTimeout(900);
    Object.assign(seq, await page5.evaluate((b) => { const S = window.__OF.state; const base = window.OF.Meta.soulsFor(S.sim.result); return { cleared: !!S.sim.result.cleared, gained: S.meta.souls - b, base, bonus: S.lastRes.daily ? S.lastRes.daily.bonus : null, line: (document.querySelector('.results .dline') || {}).textContent || '', done: S.meta.daily.done }; }, before));
    if (run === 0) resPng = (await page5.screenshot()).toString('base64');
    dailyRuns.push(seq);
  }
  await page5.click('.scr-results [data-act=toTitle]'); await page5.waitForTimeout(500);
  const doneText = await page5.evaluate(() => (document.querySelector('.daily.done') || {}).textContent || '');
  const donePng = (await page5.screenshot()).toString('base64');
  const same = (k) => dailyRuns.every((r) => r[k] === dailyRuns[0][k]);
  const dailyCheck = { card: dailyCardText, doneText, runs: dailyRuns.map((r) => ({ contract: r.contract, cards: r.cards, cleared: r.cleared, gained: r.gained, base: r.base, bonus: r.bonus, line: r.line })), firstDrafts: dailyRuns[0].drafts, mutCount: dailyRuns[0].mutCount,
    sameContract: same('contract'), sameDrafts: same('drafts'), sameMuts: same('muts') };
  dailyCheck.ok = dailyCheck.sameContract && dailyCheck.sameDrafts && dailyCheck.sameMuts && dailyRuns[0].cards === 1 && dailyRuns[0].gained === dailyRuns[0].base + Math.round(dailyRuns[0].base * 0.3) && dailyRuns[0].bonus > 0 &&
    dailyRuns[1].bonus === 0 && dailyRuns[1].gained === dailyRuns[1].base && /완료/.test(doneText);
  {
    const gp = await ctx5.newPage(); await gp.setViewportSize({ width: 1180, height: 470 });
    await gp.setContent('<body style="margin:0;background:#0b0a0f;display:flex;gap:8px;padding:6px;font:13px sans-serif;color:#F2E8D5">' + [[titlePng, '타이틀 · 오늘의 운명 카드', '50% 100%'], [resPng, '첫 클리어 · 영혼 ×1.3', '50% 45%'], [donePng, '완료 표시 (재도전 가능 · 보상 없음)', '50% 100%']].map((q) =>
      '<div style="text-align:center"><img src="data:image/png;base64,' + q[0] + '" style="width:384px;height:422px;object-fit:cover;object-position:' + q[2] + ';display:block"><div>' + q[1] + '</div></div>').join('') + '</body>');
    await gp.waitForTimeout(300); await gp.screenshot({ path: path.join(OUT, 'g_daily.png') }); await gp.close();
  }

  // autoplay soak: full bot runs at 8x speed, looping
  const page2 = await ctx.newPage();
  page2.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('[soak] ' + m.type() + ': ' + m.text()); });
  page2.on('pageerror', (e) => problems.push('[soak] pageerror: ' + e.message));
  // 1) real-time autoplay (what a player sees) — gated on frame-interval p95
  await page2.goto(url + '?bot=1&loop=1&speed=1');
  await page2.waitForTimeout(2500);
  await page2.evaluate(() => window.__OF.perf(true));
  // every rendered frame: no (non-boss) enemy sprite within 24px of the hero's body centre
  await page2.evaluate(() => { window.__cov = { frames: 0, bad: 0, worst: 999, lblOver: 0, lblInter: 0, lblFrames: 0 }; const loop = () => { const s = window.__OF.state.sim;
    { const L = window.OF.Render.labelsFrame || []; const per = {}; for (let i = 0; i < L.length; i++) { per[L[i].id] = (per[L[i].id] || 0) + 1; if (per[L[i].id] > 2) window.__cov.lblOver++;
        for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) window.__cov.lblInter++; } } if (L.length) window.__cov.lblFrames++; }
    if (s && s.phase === 'battle' && !s.p.dead) { window.__cov.frames++; for (const e of s.enemies) { if (e.dead || e.boss) continue; const d = s.rectToHeroCore(e); if (d < window.__cov.worst) window.__cov.worst = d; if (d < 24) { window.__cov.bad++; break; } } }
    requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  await page2.waitForTimeout(+(process.env.RT_MS || 30000));
  perf.autoplay_1x = await page2.evaluate(() => window.__OF.perf());
  const cover = await page2.evaluate(() => ({ frames: window.__cov.frames, framesWithCover: window.__cov.bad, minRectToCorePx: Math.round(window.__cov.worst), labelFrames: window.__cov.lblFrames, labelIntersections: window.__cov.lblInter, labelOverTwo: window.__cov.lblOver }));
  // 2) 8x soak: many full runs for errors / NaN (8 sim steps per frame, reported but not a real-time scene)
  await page2.evaluate(() => window.__OF.setSpeed(8));
  const soakMs = +(process.env.SOAK_MS || 60000);
  await page2.evaluate(() => window.__OF.perf(true));
  await page2.waitForTimeout(soakMs);
  const soak8 = await page2.evaluate(() => window.__OF.perf());
  const soak = await page2.evaluate(() => { const S = window.__OF.state; return { errors: S.errors, phase: S.sim && S.sim.phase, stage: S.sim && S.sim.stage, nan: S.sim ? S.sim.run.nan : 0, gameSec: S.sim ? S.sim.run.time : 0 }; });
  await page2.screenshot({ path: path.join(OUT, '19_autoplay_soak.png') });

  const errs = await ev(() => window.__OF.errors());
  const p95Max = Math.max(...Object.values(perf).map((q) => q.ivP95)); // real-time scenes only
  perf.soak_8x_info = soak8;
  const report = { url, viewport: '390x844@2x', consoleProblems: problems, externalRequests: external, pageErrorCounter: errs, nan: soak.nan,
    debugOverlayInNormalBuild: dbgPresent, battleState, labelShot, contractOk, clearShot, purify, cover, themeCheck, relicCheck, rankCheck, resultBtn, dailyCheck, spinState, barrier, edge, edgeOk, frameIntervalP95MaxMs: p95Max, perf, soak, soakWallSec: soakMs / 1000, simSpeed: 8 };
  fs.writeFileSync(path.join(OUT, 'e2e-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  if (problems.length || external.length || errs || soak.nan || dbgPresent || p95Max > 22 || battleState.alive < 3 || !edgeOk || labelShot.intersections > 0 || labelShot.maxPer > 2 || labelShot.elites < 3 || cover.labelIntersections > 0 || cover.labelOverTwo > 0 || !contractOk || cover.framesWithCover > 0 || cover.frames < 600 || clearShot < 24 || purify.skipEarly || !barrier || !(barrier.shield > 0) || !spinState || spinState.alive < 2 || spinState.enemyFeetMax >= spinState.sheetTop || themeCheck.distinctThemes < 5 || themeCheck.minMeanColourDist < 12 || !themeCheck.themeBan || Math.max(...themeCheck.withinThemeDiffPct) > 8 || themeCheck.battleBandMax > 60 || !themeCheck.themeBan.rect || themeCheck.themeBan.rect.y0 < 124 || !themeCheck.eliteBan.rect || themeCheck.eliteBan.rect.y0 < themeCheck.themeBan.rect.y1 || themeCheck.eliteBan.rect.y1 > 281 || themeCheck.eliteBan.secondShown || !relicCheck.stamp || relicCheck.stamp.grade !== 2 || relicCheck.setBefore || !relicCheck.setAfter || Math.abs(relicCheck.atkModDelta - 0.25) > 0.001 || !relicCheck.frenzy || !rankCheck.ok || !resultBtn.ok || !dailyCheck.ok) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

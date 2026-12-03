// e2e: real 390x844 render of dist/index.html. Drives the game with real pointer input, uses debug jumps only to
// reach late-game states deterministically, captures screenshots to shots/ and asserts 0 console errors / 0 external requests.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'shots', process.env.ROUND || 'r1');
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
  await page.goto(url + '?debug=1');
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot', name); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const click = (sel) => page.click(sel, { timeout: 4000 });

  await wait(1600);
  await shot('01_title');
  await click('[data-act=start]');
  await wait(400);

  // real input: taps on the battlefield, a hold (heavy), drags to move
  const tapAt = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await wait(40); await page.mouse.up(); };
  for (let i = 0; i < 14; i++) {
    const p = await ev(() => { const s = window.__OF.state.sim; const e = s.enemies.filter((q) => !q.dead).sort((a, b) => b.y - a.y)[0]; return { px: s.p.x, py: s.p.y, ex: e ? e.x : 195, ey: e ? e.y : 400 }; });
    await page.mouse.move(p.px, 720); await page.mouse.down();
    await page.mouse.move(p.px + (p.ex - p.px) * 0.6, 720 - Math.max(0, (p.py - p.ey - 120)) * 0.5, { steps: 6 });
    await page.mouse.up();
    for (let k = 0; k < 4; k++) await tapAt(195, 760);
  }
  await page.mouse.move(195, 760); await page.mouse.down(); await wait(950); await page.mouse.up(); // charged heavy
  await wait(120);
  await shot('02_battle_input');

  await ev(() => { window.__OF.cheat.god(); window.__OF.cheat.gold(80); window.__OF.cheat.nextSlot({ reels: ['fire', 'fire', 'moon'], kind: 'pair', sym: 'fire', odd: 2 }); window.__OF.cheat.gauge(); });
  await wait(560);
  await shot('03_slot_spin');
  await page.waitForSelector('.scr-prompt', { timeout: 4000 });
  await wait(200);
  await shot('04_slot_reroll_prompt');
  await click('[data-act=slot][data-arg=gold]');
  await page.waitForFunction(() => { const s = window.__OF.state.sim; return s.slot.state === 'idle' || s.phase === 'slotPrompt'; }, null, { timeout: 6000 });
  if (await ev(() => window.__OF.state.sim.phase === 'slotPrompt')) await click('[data-act=slot][data-arg=accept]');
  await page.waitForFunction(() => window.__OF.state.sim.slot.state === 'idle', null, { timeout: 6000 });
  await ev(() => { window.__OF.cheat.nextSlot({ reels: ['sword', 'sword', 'sword'], kind: 'jackpot', sym: 'sword', odd: -1 }); window.__OF.cheat.gauge(); });
  await wait(1550);
  await shot('05_jackpot_fever');
  await wait(1200);

  // stage clear -> relic draft (stage 1 is a draft stage) -> path choice
  await ev(() => window.__OF.cheat.clear());
  await page.waitForSelector('.scr-relic', { timeout: 8000 });
  await wait(300);
  await shot('06_relic_draft');
  await click('[data-act=relic][data-arg="0"]');
  await page.waitForSelector('.scr-path', { timeout: 4000 });
  await shot('07_path_choice');
  await click('[data-act=path][data-arg="1"]');
  await wait(800);

  // jump to boss 1
  await ev(() => { window.__OF.cheat.stage(5); window.__OF.cheat.god(); });
  await wait(2500);
  await shot('08_boss_intro');
  await ev(() => { window.__OF.cheat.bot(true); window.__OF.cheat.ult(); });
  await wait(4200);
  await shot('09_boss_fight');
  await ev(() => { window.__OF.cheat.bot(false); window.__OF.cheat.clear(); });
  await page.waitForFunction(() => window.__OF.state.sim.phase === 'awaken', null, { timeout: 8000 });
  await wait(1250);
  await shot('10_awakening_cutscene');
  await page.waitForSelector('.scr-gamble', { timeout: 6000 });
  await shot('11_gamble');
  await click('[data-act=bet][data-arg="2"]');
  await wait(1000);
  await shot('12_gamble_result');
  await click('[data-act=gambleLeave]');
  await page.waitForSelector('.scr-shop', { timeout: 4000 });
  await shot('13_shop');
  await click('[data-act=shopLeave]');
  await wait(600);
  await ev(() => window.__OF.cheat.god());
  for (let i = 0; i < 20; i++) await tapAt(195, 760);
  await wait(300);
  await shot('14_form1_battle');

  // form 2 / 3 quick looks
  await ev(() => { const s = window.__OF.state.sim; s.p.form = 2; s.recalc(); window.__OF.cheat.stage(12); window.__OF.cheat.god(); });
  await wait(2500);
  for (let i = 0; i < 12; i++) await tapAt(195, 760);
  await shot('15_form2_battle');
  await ev(() => { const s = window.__OF.state.sim; s.p.form = 3; s.recalc(); for (let i = 0; i < 3; i++) s.spirits.push({ a: i * 2.1, x: s.p.x, y: s.p.y, t: i * 0.2, dash: 0, tx: 0, ty: 0 }); window.__OF.cheat.stage(20); window.__OF.cheat.god(); });
  await wait(3200);
  for (let i = 0; i < 12; i++) await tapAt(195, 760);
  await shot('16_form3_final_boss');

  await ev(() => window.__OF.cheat.die());
  await page.waitForSelector('.scr-results', { timeout: 8000 });
  await wait(900);
  await shot('17_results_meta');
  await click('[data-act=meta]');
  await wait(300);
  await shot('18_soul_altar');
  await click('[data-act=back]');
  await click('[data-act=toTitle]');
  await click('[data-act=codex]');
  await wait(300);
  await shot('19_codex');

  // autoplay soak: full bot runs at 8x speed, looping
  const page2 = await ctx.newPage();
  page2.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('[soak] ' + m.type() + ': ' + m.text()); });
  page2.on('pageerror', (e) => problems.push('[soak] pageerror: ' + e.message));
  await page2.goto(url + '?debug=1&bot=1&loop=1&speed=8');
  const soakMs = +(process.env.SOAK_MS || 60000);
  await page2.waitForTimeout(soakMs);
  const soak = await page2.evaluate(() => { const S = window.__OF.state; return { errors: S.errors, phase: S.sim && S.sim.phase, stage: S.sim && S.sim.stage, nan: S.sim ? S.sim.run.nan : 0, gameSec: S.sim ? S.sim.run.time : 0 }; });
  await page2.screenshot({ path: path.join(OUT, '20_autoplay_soak.png') });

  const errs = await ev(() => window.__OF.errors());
  const report = { url, consoleProblems: problems, externalRequests: external, pageErrorCounter: errs, soak, soakWallSec: soakMs / 1000, simSpeed: 8 };
  fs.writeFileSync(path.join(OUT, 'e2e-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  if (problems.length || external.length || errs) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

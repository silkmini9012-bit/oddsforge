// R8-2 / R10: swipe dash + first-sortie tutorial (goal card, practice spin) + explanation cards + pause/guide, driven by real mouse input at 390x844 DPR 2.
// Screenshots: tutorial step 1, step 2, pause menu (screenshots/r8). Usage: node tests/r8tut.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots', 'r8');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };

async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  return page;
}
// a drag at a steady speed (px/s), 16 ms between events, starting from a held finger
async function drag(page, x, y, dx, dy, speed, hold) {
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(hold || 120);
  const d = Math.hypot(dx, dy), n = Math.max(2, Math.round(d / (speed * 0.016)));
  for (let i = 1; i <= n; i++) { await page.mouse.move(x + dx * i / n, y + dy * i / n); await page.waitForTimeout(16); }
}
// a flick: a short wind-up inside the core, then ~70 px in two quick events
async function flick(page, x, y, dx, dy) {
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(150);
  await page.mouse.move(x + dx * 0.1, y + dy * 0.1); await page.waitForTimeout(16);
  await page.mouse.move(x + dx * 0.6, y + dy * 0.6); await page.mouse.move(x + dx, y + dy);
}
const dashState = (page) => page.evaluate(() => { const F = window.__ff; return { sw: F.G.swipeDash | 0, dashT: +F.H.dashT.toFixed(3), iT: +F.H.iT.toFixed(3), cd: +F.H.dashCd.toFixed(2), stick: F.input.stickId }; });

(async () => {
  const browser = await chromium.launch();
  const latin = [];
  const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };

  // ---- 1) first sortie from the title: R10 tutorial (goal card -> move -> dodge -> spin on practice enemies -> read the slot -> clear) ----
  {
    const page = await newPage(browser);
    await page.mouse.click(195, 600); await page.waitForTimeout(500);
    const c0 = await page.evaluate(() => ({ ex: window.__ff.EXPL.cur, txt: document.getElementById('expl').innerText, on: window.__ff.TUT.on }));
    await page.screenshot({ path: out + '/5a_tut_intro.png' }); await grab(page, 'intro');
    ok('T0 first sortie opens with the goal card (12 waves, tyrant, slot = real power) + 시작하기', c0.on && c0.ex === 'intro' && /12웨이브/.test(c0.txt) && /폭군/.test(c0.txt) && /슬롯/.test(c0.txt) && /시작하기/.test(c0.txt), JSON.stringify(c0).slice(0, 200));
    await page.click('[data-a=explok]'); await page.waitForTimeout(300);
    const s0 = await page.evaluate(() => { const F = window.__ff; return { st: F.G.state, on: F.TUT.on, step: F.TUT.step, ex: F.EXPL.cur, txt: document.getElementById('tut').innerText, dim: document.getElementById('dim').classList.contains('on'), dash: !!document.getElementById('dash'), pause: !!document.getElementById('pauseb') }; });
    await page.screenshot({ path: out + '/5_tut_step1.png' }); await grab(page, 'tut1');
    ok('A1 dash button removed, pause button present', !s0.dash && s0.pause, JSON.stringify(s0));
    ok('T1 after the card: dim + step 1 line + skip', s0.st === 1 && s0.on && s0.step === 0 && !s0.ex && s0.dim && /드래그하면/.test(s0.txt) && /건너뛰기/.test(s0.txt), JSON.stringify(s0));
    // step 1: a slow drag (200 px/s) moves the hero and never dashes
    await drag(page, 195, 420, 70, 0, 200);
    await page.waitForTimeout(600);
    const s1 = await page.evaluate(() => { const F = window.__ff; return { step: F.TUT.step, okT: F.TUT.ok, sw: F.G.swipeDash | 0, txt: document.getElementById('tut').innerText }; });
    await page.mouse.up();
    ok('T2 step 1 passes by dragging (slow drag = no dash), shows 좋아요', (s1.step === 1 || s1.okT > 0) && s1.sw === 0, JSON.stringify(s1));
    await page.waitForTimeout(1000);
    const s2a = await page.evaluate(() => ({ step: window.__ff.TUT.step, txt: document.getElementById('tut').innerText }));
    await page.screenshot({ path: out + '/6_tut_step2.png' }); await grab(page, 'tut2');
    // a medium drag (320 px/s) is still not a swipe
    await drag(page, 195, 420, -70, 0, 320); const mid = await dashState(page); await page.mouse.up(); await page.waitForTimeout(200);
    ok('A2 a 320 px/s drag does not dash', mid.sw === 0 && mid.dashT === 0, JSON.stringify(mid));
    // step 2: a real flick dashes at once (invulnerable), cooldown 1.4 s, the stick keeps steering
    await flick(page, 195, 420, 80, -20);
    const d = await dashState(page);
    await page.waitForTimeout(300);
    const steer = await page.evaluate(() => ({ mx: +window.__ff.input.mx.toFixed(2), stick: window.__ff.input.stickId }));
    await page.mouse.up();
    // R11: the dash has no cooldown any more (tests/r11.js D1-D5 measure the joystick rule with real touch)
    ok('A3 flick out of the stick ring dashes: dashT/iT > 0, no cooldown, stick still steering', d.sw === 1 && d.dashT > 0 && d.iT > 0 && d.cd === 0 && d.stick >= 0 && steer.stick >= 0 && steer.mx > 0.5, JSON.stringify([d, steer]));
    await flick(page, 195, 420, -80, 0); const again = await dashState(page); await page.mouse.up();
    ok('A4 R11: a second flick right after dashes again (one flick = one dash, no cooldown)', again.sw === 2, JSON.stringify(again));
    ok('T3 step 2 shows the swipe line and passes on the flick', s2a.step === 1 && /튕기면/.test(s2a.txt), JSON.stringify(s2a));
    // step 3: practice enemies + a full gauge; the glowing 돌리기 button is pointed at; a real tap spins
    await page.waitForFunction(() => window.__ff.TUT.step === 2 && window.__ff.TUT.ok <= 0, null, { timeout: 6000 }).catch(() => { });
    const s3a = await page.evaluate(() => { const F = window.__ff; return { step: F.TUT.step, txt: document.getElementById('tut').innerText, ptr: document.getElementById('spin').classList.contains('tut'), prac: F.ENEMIES.filter(e => e.on && e.prac).length, mom: F.SLOT.mom }; });
    await page.screenshot({ path: out + '/5c_tut_spin.png' }); await grab(page, 'tut3');
    ok('T3b step 3: practice enemies, full gauge, the 돌리기 button is pointed at', s3a.step === 2 && /돌리기/.test(s3a.txt) && s3a.ptr && s3a.prac === 4 && s3a.mom >= 1, JSON.stringify(s3a));
    await page.click('#spin'); await page.waitForTimeout(250);
    const foc = await page.evaluate(() => ({ focus: document.body.classList.contains('focus'), slow: window.__ff.G.focusT > 0 }));
    await page.waitForFunction(() => window.__ff.EXPL.cur === 'reels', null, { timeout: 5000 }).catch(() => { });
    const rc = await page.evaluate(() => ({ ex: window.__ff.EXPL.cur, txt: document.getElementById('expl').innerText, line: document.getElementById('sres').innerText }));
    await page.screenshot({ path: out + '/5d_tut_reels.png' }); await grab(page, 'reels');
    ok('T3c the tap spins with the focus effect; the result is read out above the reels; then "how to read the slot"', foc.focus && foc.slow && rc.ex === 'reels' && /짝/.test(rc.txt) && /트리플/.test(rc.txt) && rc.line.length > 2, JSON.stringify([foc, rc]).slice(0, 240));
    await page.click('[data-a=explok]'); await page.waitForTimeout(200);
    // step 4: clear the practice enemies (spin whenever the gauge is full)
    for (let i = 0; i < 60; i++) {
      const v = await page.evaluate(() => { const F = window.__ff; if (F.EXPL.cur) F.explClose(); return { on: F.TUT.on, mom: F.SLOT.mom, sp: F.SLOT.spinning }; });
      if (!v.on) break;
      if (v.mom > 0 && !v.sp) await page.click('#spin').catch(() => { });
      await page.waitForTimeout(400);
    }
    const s3 = await page.evaluate(() => { const F = window.__ff; return { on: F.TUT.on, done: F.meta().tutDone, saved: JSON.parse(localStorage.getItem('fatefoundry.meta') || '{}').tutDone, spins: F.stats().spins, dim: document.getElementById('dim').classList.contains('on'), prac: F.ENEMIES.filter(e => e.on && e.prac).length }; });
    await page.waitForTimeout(500);
    await page.screenshot({ path: out + '/5e_tut_done.png' });
    ok('T4 clearing the practice enemies ends the tutorial; tutDone saved; dim off', !s3.on && s3.done === true && s3.saved === true && !s3.dim && s3.prac === 0 && s3.spins >= 1, JSON.stringify(s3));
    // R10: the first graded loot explains itself with a card (once), instead of a hint line
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.EXPL.q.length = 0; if (F.EXPL.cur) F.explClose(); F.meta().expl.loot = 0; delete F.meta().expl.loot; F.dropLoot(F.H.x + 40, F.H.y - 30, 2, 'loot'); });
    await page.waitForTimeout(300);
    const h = await page.evaluate(() => ({ ex: window.__ff.EXPL.cur, txt: document.getElementById('expl').innerText }));
    await page.click('[data-a=explok]').catch(() => { }); await page.waitForTimeout(200);
    const h2 = await page.evaluate(() => { const F = window.__ff; F.dropLoot(F.H.x - 40, F.H.y - 30, 3, 'loot'); return F.EXPL.cur; });
    ok('T5 first graded loot shows its card once (grades + light pillars)', h.ex === 'loot' && /빛기둥/.test(h.txt) && /전설/.test(h.txt) && h2 !== 'loot', JSON.stringify([h, h2]).slice(0, 160));
    // pause menu -> guide -> close -> continue; the game is frozen while paused
    await page.click('#pauseb'); await page.waitForTimeout(250);
    const t0 = await page.evaluate(() => window.__ff.G.time); await page.waitForTimeout(300); const t1 = await page.evaluate(() => window.__ff.G.time);
    await page.screenshot({ path: out + '/7_pause_menu.png' }); await grab(page, 'pause');
    const menu = await page.evaluate(() => document.getElementById('pause').innerText);
    await page.click('[data-a=pguide]'); await page.waitForTimeout(150);
    const guide = await page.evaluate(() => document.getElementById('pause').innerText); await grab(page, 'guide');
    await page.screenshot({ path: out + '/7b_pause_guide.png' });
    await page.click('[data-a=pback]'); await page.waitForTimeout(100);
    await page.click('[data-a=pcont]'); await page.waitForTimeout(300);
    const resumed = await page.evaluate(() => ({ paused: window.__ff.G.paused, st: window.__ff.G.state }));
    ok('T6 pause freezes the game; menu has 계속 / 가이드 · 용어집 / 주조장으로', t0 === t1 && /계속/.test(menu) && /용어집/.test(menu) && /주조장으로/.test(menu) && !resumed.paused && resumed.st === 1, JSON.stringify({ t0, t1, resumed }));
    ok('T7 guide = goal + 4 controls + glossary of what was met (+ how many are still unmet) + 닫기', /12웨이브/.test(guide) && /드래그하면/.test(guide) && /튕기면/.test(guide) && /돌리기/.test(guide) && /연습 적/.test(guide) && /전리품 등급/.test(guide) && /슬롯 읽는 법/.test(guide) && /아직 만나지 않은 것/.test(guide) && /닫기/.test(guide), guide.replace(/\n/g, ' / ').slice(0, 200));
    await page.click('#pauseb'); await page.waitForTimeout(150); await page.click('[data-a=pforge]'); await page.waitForTimeout(300);
    const forge = await page.evaluate(() => ({ st: window.__ff.G.state, paused: window.__ff.G.paused, runs: window.__ff.meta().stats.runs }));
    ok('T8 pause -> 주조장으로 ends the run and opens the forge', forge.st === 5 && !forge.paused && forge.runs === 1, JSON.stringify(forge));
    await page.click('[data-a=go]'); await page.waitForTimeout(400);
    const next = await page.evaluate(() => ({ st: window.__ff.G.state, on: window.__ff.TUT.on, ex: window.__ff.EXPL.cur }));
    ok('T9 the next sortie has no tutorial (and no goal card)', next.st === 1 && !next.on && next.ex !== 'intro', JSON.stringify(next));
    ok('T10 no console errors (tutorial run)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }
  // ---- 2) skip ----
  {
    const page = await newPage(browser);
    await page.mouse.click(195, 600); await page.waitForTimeout(500);
    const on = await page.evaluate(() => window.__ff.TUT.on);
    await page.click('#tutskip'); await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({ on: window.__ff.TUT.on, done: window.__ff.meta().tutDone, tut: document.getElementById('tut').classList.contains('on'), ex: window.__ff.EXPL.cur }));
    // after the skip the battle runs (waves advance, enemies spawn)
    await page.waitForTimeout(2500);
    const run = await page.evaluate(() => ({ waveT: +window.__ff.G.waveT.toFixed(1), alive: window.__ff.ENEMIES.filter(e => e.on).length }));
    ok('T11 건너뛰기 ends the tutorial at once (goal card too), saves it, the battle starts', on && !r.on && r.done === true && !r.tut && !r.ex && run.waveT > 1.5 && run.alive > 0, JSON.stringify([r, run]));
    // fps with the swipe input wired, 60 s budget not needed: 3 s sample
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.spawnMany(30); });
    await page.waitForTimeout(3000);
    const fps = await page.evaluate(() => window.__ff.fps());
    ok('T12 60 fps in battle', fps >= 55, 'fps ' + fps.toFixed(1));
    ok('T13 no console errors (skip run)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }
  ok('T14 no Latin letters (tutorial, pause, guide)', latin.length === 0, latin.join(' '));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
})();

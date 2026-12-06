// Acceptance tests from SPEC §5. Usage: node tests/acceptance.js [screenshotDir]
const { chromium } = require('playwright');
const path = require('path');
const crypto = require('crypto');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const out = process.argv[2] || path.resolve(__dirname, 'out');
require('fs').mkdirSync(out, { recursive: true });
const results = [];
function ok(name, pass, info) { results.push({ name, pass, info }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }

async function newPage(browser, w, h, dpr) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /nan/i.test(m.text()))) page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push('pageerror: ' + e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.__ff && window.__ff.G && document.readyState === 'complete');
  await page.waitForTimeout(400);
  return page;
}
const nanCheck = () => {
  const F = window.__ff; let bad = 0;
  const chk = v => { if (typeof v === 'number' && !isFinite(v)) bad++; };
  chk(F.H.x); chk(F.H.y); chk(F.H.hp);
  for (const e of F.ENEMIES) if (e.on) { chk(e.x); chk(e.y); chk(e.hp); }
  for (const p of F.PARTS) if (p.on) { chk(p.x); chk(p.y); }
  return bad;
};

(async () => {
  const browser = await chromium.launch();

  // ---- Test 1 + 4: title, start, play 60s, die, restart, audio ----
  {
    const page = await newPage(browser, 390, 844);
    await page.screenshot({ path: out + '/1_title.png' });
    const pre = await page.evaluate(() => window.__ff.sound());
    // first tap = the title's sound button (top-right, DOM): sound starts + mute toggles
    await page.click('#snd');
    await page.waitForTimeout(300);
    const snd = await page.evaluate(() => window.__ff.sound());
    ok('4a audio starts on first tap', !pre.started && snd.started && snd.state !== 'none', JSON.stringify(pre) + ' -> ' + JSON.stringify(snd));
    const m1 = await page.evaluate(() => ({ muted: window.__ff.sound().muted, ls: localStorage.getItem('fatefoundry.mute'), label: document.getElementById('snd').textContent }));
    await page.click('#snd'); await page.waitForTimeout(100);
    const m2 = await page.evaluate(() => ({ muted: window.__ff.sound().muted, ls: localStorage.getItem('fatefoundry.mute'), label: document.getElementById('snd').textContent }));
    ok('4b mute toggles + persists', m1.muted === true && m1.ls === 'true' && m2.muted === false && m2.ls === 'false' && m2.label === '소리 켜짐', JSON.stringify([m1, m2]));
    await page.mouse.click(195, 600); // tap the title: first run starts (R8: with the tutorial)
    await page.waitForTimeout(400);
    const tutOn = await page.evaluate(() => window.__ff.TUT.on);
    await page.click('#tutskip'); await page.waitForTimeout(200);   // real skip button
    ok('1t first sortie opens the tutorial, 건너뛰기 closes it', tutOn && !(await page.evaluate(() => window.__ff.TUT.on)), String(tutOn));
    const box = await page.locator('#c').boundingBox();
    // play 60s with a simple input pattern (real touch drags + spins + dash)
    const st0 = await page.evaluate(() => window.__ff.G.state);
    let maxNaN = 0, playT = 0, lastT = 0, restarts = 0; const states = new Set();
    // R10: a real first run shows first-time explanation cards; the player taps 알겠어요 like anyone would
    // R10-2: a player taps 알겠어요 on a card within moments (the route adds 길/갈림길 cards)
    await page.evaluate(() => { setInterval(() => { if (window.__ff.EXPL.cur) window.__ff.explClose(); }, 300); });
    const tick = async () => { await page.evaluate(() => { if (window.__ff.EXPL.cur) window.__ff.explClose(); }); const t = await page.evaluate(() => window.__ff.G.time); if (t >= lastT) playT += t - lastT; else { playT += t; restarts++; } lastT = t; };
    for (let s = 0; s < 12; s++) {
      const ang = s * 1.1;
      await page.mouse.move(box.x + 70, box.y + 500); await page.mouse.down();
      await page.mouse.move(box.x + 70 + Math.cos(ang) * 30, box.y + 500 + Math.sin(ang) * 30, { steps: 3 });
      await page.waitForTimeout(2500);
      await tick();
      await page.mouse.up();
      await page.click('#spin', { timeout: 1500 }).catch(() => { }); // spin (DOM slot panel)
      { const fx = box.x + 195, fy = box.y + 420; await page.mouse.move(fx, fy); await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.move(fx + 8, fy); await page.waitForTimeout(16); await page.mouse.move(fx + 50, fy); await page.mouse.move(fx + 80, fy); await page.mouse.up(); } // R8: swipe dash (no button)
      // R7: no card pick any more; a stop event (state 9) is answered with its first button, or left to the 5 s auto
      const st = await page.evaluate(() => window.__ff.G.state);
      states.add(st);
      if (st === 9 && s % 2 === 0) await page.click('#evt [data-a=ev] >> nth=0', { timeout: 1500 }).catch(() => { });
      await page.waitForTimeout(2400);
      await tick();
      maxNaN = Math.max(maxNaN, await page.evaluate(nanCheck));
      if (s === 4) await page.screenshot({ path: out + '/1_play.png' });
    }
    const mid = await page.evaluate(() => ({ st: window.__ff.G.state, wave: window.__ff.G.wave, kills: window.__ff.G.kills, t: window.__ff.G.time }));
    // force death (leave a stop event first: the hero cannot die there)
    await page.evaluate(() => { const F = window.__ff; if (F.G.state === 9) { F.eventChoose(2, true); F.G.ev && (F.G.ev.closeT = 0); } });
    await page.waitForFunction(() => window.__ff.G.state === 1, null, { timeout: 8000 }).catch(() => { });
    await page.evaluate(() => { const H = window.__ff.H; H.hp = 1; H.iT = 0; H.dashT = 0; window.__ff.spawnMany(12); });
    // R8: auto spins keep shields / minions / heals coming, so keep the hero at 1 HP until it falls
    await page.waitForFunction(() => { const F = window.__ff, H = F.H; if (F.G.state === 3) return true; if (F.G.state === 9) { F.G.ev = null; F.G.state = 1; } H.hp = Math.min(H.hp, 1); H.iT = 0; H.shield = 0; H.guardT = 0; H.dashT = 0; if (F.ENEMIES.filter(e => e.on).length < 8) F.spawnMany(8); return false; }, null, { timeout: 30000, polling: 200 }).catch(() => { });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: out + '/1_gameover.png' });
    const go = await page.evaluate(() => ({ st: window.__ff.G.state, best: localStorage.getItem('fatefoundry.best') }));
    await page.click('[data-a=toforge]');   // result -> forge
    await page.waitForTimeout(400);
    const forgeSt = await page.evaluate(() => window.__ff.G.state);
    await page.click('[data-a=go]'); // 출정하기
    await page.waitForTimeout(500);
    const re = await page.evaluate(() => ({ st: window.__ff.G.state, wave: window.__ff.G.wave, hp: window.__ff.H.hp, kills: window.__ff.G.kills }));
    ok('1a 60s play reached', st0 === 1 && playT >= 55, 'simulated ' + playT.toFixed(1) + 's, restarts ' + restarts + ', ' + JSON.stringify(mid));
    ok('1b death -> GAMEOVER, best saved', go.st === 3 && !!go.best, JSON.stringify(go).slice(0, 120));
    ok('1c gameover -> forge -> restart works', forgeSt === 5 && re.st === 1 && re.wave === 1 && re.kills === 0 && re.hp > 0, JSON.stringify(re));
    ok('1d no NaN', maxNaN === 0, 'nan count ' + maxNaN);
    ok('1f no card-pick state, no card DOM (R7)', !states.has(2) && !(await page.$('#cards')) && !(await page.$('.card')), 'states ' + [...states].join(','));
    ok('1e 0 console errors/NaN warnings', page._errs.length === 0, page._errs.slice(0, 5).join(' | '));
    await page.context().close();
  }

  // ---- Test 2: consecutive frames while running differ (limb pixels) ----
  {
    const page = await newPage(browser, 390, 844);
    await page.mouse.click(195, 600);
    await page.waitForTimeout(300); await page.click('#tutskip').catch(() => { });
    await page.evaluate(() => { const F = window.__ff; F.god(true); for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.H.x = F.RT.start.x - 60; F.H.y = F.RT.start.y - 40; F.camSnap(); F.input.bot = true; F.input.bx = 1; F.input.by = 0; });
    await page.waitForTimeout(250);
    const box = await page.locator('#c').boundingBox();
    const hashes = [], names = [];
    for (let i = 0; i < 6; i++) {
      const hp = await page.evaluate(() => { const F = window.__ff, H = F.H, p = F.worldToScreen(H.x - 12, H.y - 22, [0, 0]), q = F.worldToScreen(H.x + 12, H.y + 2, [0, 0]); return { x: H.x, y: H.y, sx: p[0], sy: p[1], sw: q[0] - p[0], m: F.heroMeta() }; });
      // R10-2: the camera scrolls along the route: clip around the hero's screen position
      const buf = await page.screenshot({ clip: { x: hp.sx, y: hp.sy, width: hp.sw, height: hp.sw } });
      if (i === 0) require('fs').writeFileSync(out + '/2_hero_run0.png', buf);
      hashes.push(crypto.createHash('md5').update(buf).digest('hex').slice(0, 8));
      names.push(hp.m.name + '#' + hp.m.frame);
      await page.waitForTimeout(100);
    }
    let distinctPairs = 0;
    for (let i = 1; i < 6; i++) if (hashes[i] !== hashes[i - 1]) distinctPairs++;
    ok('2a screenshot frames differ while running', distinctPairs === 5, names.join(' ') + ' / ' + hashes.join(','));
    // sheet-level check: every run frame differs from the previous in the leg region (rows 15..22)
    const legCheck = await page.evaluate(() => {
      const META = window.__ff.META; const img = new Image(); return new Promise(res => {
        const src = document.querySelector('script').textContent.match(/data:image\/png;base64,[^"]+/)[0];
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const bad = [];
          for (const k of Object.keys(META)) {
            if (!/^hero_.*_(run|runD|runU)$/.test(k)) continue;
            const fr = META[k].frames;
            for (let i = 0; i < fr.length; i++) {
              const a = fr[i], b = fr[(i + 1) % fr.length];
              const da = g.getImageData(a[0], a[1] + 14, a[2], 9).data, db = g.getImageData(b[0], b[1] + 14, b[2], 9).data;
              let diff = 0; for (let p = 0; p < da.length; p++) if (da[p] !== db[p]) diff++;
              if (!diff) bad.push(k + ':' + i);
            }
          }
          res(bad);
        };
        img.src = src;
      });
    });
    ok('2b every hero run frame changes leg pixels', legCheck.length === 0, legCheck.join(',') || 'all frames differ');
    await page.context().close();
  }

  // ---- Test 3: every actor has multi-frame run/attack/death ----
  {
    const page = await newPage(browser, 390, 844);
    const miss = await page.evaluate(() => {
      const M = window.__ff.META, bad = [];
      const actors = [];
      for (const c of ['wanderer', 'blademaster', 'warden', 'reaper', 'starseer']) actors.push(['hero_' + c, ['idle', 'run', 'attack', 'hurt', 'death']]);
      for (const e of ['goblin', 'bat', 'skeleton', 'slime', 'wraith']) for (const v of ['', '_gold', '_void']) actors.push([e + v, ['run', 'attack', 'hurt', 'death']]);
      for (const e of ['elite_a', 'elite_b', 'boss']) actors.push([e, ['idle', 'run', 'attack', 'hurt', 'death']]);
      for (const [n, sts] of actors) for (const s of sts) {
        const m = M[n + '_' + s];
        if (!m) { bad.push(n + '_' + s + ' missing'); continue; }
        if (s !== 'hurt' && m.frames.length < 4) bad.push(n + '_' + s + ' only ' + m.frames.length);
      }
      return { bad, count: actors.length };
    });
    ok('3 all actors have run/attack/death animations', miss.bad.length === 0, miss.count + ' actors; ' + (miss.bad.join(',') || 'ok'));
    await page.context().close();
  }

  // ---- Test 5: 40 enemies + 120 particles >= 55 fps (F3 overlay) ----
  {
    const page = await newPage(browser, 390, 844);
    await page.mouse.click(195, 600);
    await page.waitForTimeout(300); await page.click('#tutskip').catch(() => { });
    await page.keyboard.press('F3');
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.G.qIdx = F.G.qLen; for (const e of F.ENEMIES) e.on = false; F.spawnMany(40); });
    const samples = [];
    for (let i = 0; i < 6; i++) {
      // R7: the reels keep spinning the whole time (fever = a spin every 0.7 s with the reel strips animating)
      await page.evaluate(() => { const F = window.__ff; F.G.feverT = 99; F.SLOT.mom = 3; F.trySpin(); });
      await page.evaluate(() => { const F = window.__ff; F.H.atkCd = 99; F.H.auras.length = 0; let alive = 0; for (const e of F.ENEMIES) if (e.on && e.st !== 4) alive++; if (alive < 40) F.spawnMany(40 - alive); for (const e of F.ENEMIES) if (e.on && e.st !== 4) { e.hp = e.mhp = 1e9; } let n = 0; for (const p of F.PARTS) if (p.on) n++; for (const p of F.PARTS) { if (n >= 130) break; if (!p.on) { p.on = true; p.x = 30 + Math.random() * 130; p.y = 60 + Math.random() * 200; p.vx = 0; p.vy = 0; p.g = 0; p.t = 0; p.life = 2; p.col = 15; p.sz = 1; n++; } } });
      await page.waitForTimeout(500);
      samples.push(await page.evaluate(() => { const F = window.__ff; let e = 0, p = 0; for (const x of F.ENEMIES) if (x.on && x.st !== 4) e++; for (const x of F.PARTS) if (x.on) p++; return { fps: Math.round(F.fps()), e, p, sp: F.G.stats.spins }; }));
    }
    // measure raw frame cost too
    const cost = await page.evaluate(() => new Promise(res => { let n = 0, t0 = performance.now(); function f() { if (++n < 120) requestAnimationFrame(f); else res((performance.now() - t0) / n); } requestAnimationFrame(f); }));
    await page.screenshot({ path: out + '/5_stress.png' });
    const minFps = Math.min(...samples.slice(2).map(s => s.fps));
    const minE = Math.min(...samples.slice(2).map(s => s.e));
    ok('5 >=55 fps with 40 enemies + 120 particles + spinning reels', minFps >= 55 && minE >= 35, 'fps ' + samples.map(s => s.fps + '/' + s.e + 'e/' + s.p + 'p/' + s.sp + 'spins').join(' ') + ' avg frame ' + cost.toFixed(1) + 'ms');
    ok('5b no errors under stress', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 7 (R7): prompt / event / startWave robustness ----
  {
    const page = await newPage(browser, 390, 844);
    await page.evaluate(() => window.__ff.start());
    await page.waitForTimeout(300);
    const r = await page.evaluate(async () => {
      const F = window.__ff, G = F.G, out = {};
      out.fateOutside = F.fatePick(0, false);              // no fate bank prompt -> refuse
      out.pieceOutside = F.placePiece(0, false);           // no piece offered -> refuse
      out.evOutside = F.eventChoose(0, false);             // no event -> refuse
      F.god(true);
      // R8: a reel piece goes on by itself (no prompt), a full fate bank picks its triple by itself
      const before = [0, 1, 2].map(k => F.RUNP[k][0]);
      out.k = F.offerPiece(0); out.piece1 = G.piece === null && out.k >= 0 && out.k <= 2; out.piece2 = F.placePiece(1, false);
      out.p1 = +(F.RUNP[out.k][0] - before[out.k]).toFixed(3);
      F.SLOT.bank = 5; F.checkBank(); out.fate = { force: F.SLOT.forceSym, bank: F.SLOT.bank, pick: G.pick };
      out.prompts = F.stats().prompts;
      G.evOrder = [0, 1, 2]; G.evIdx = 0; F.openEvent(); out.evState = G.state;
      out.c1 = F.eventChoose(0, false); out.c2 = F.eventChoose(1, false);   // second press only closes
      out.afterEv = G.state;
      let threw = null;
      try { F.startWave(13); F.startWave(99); F.startWave(0); F.startWave(-3); } catch (e) { threw = e.message; }
      out.threw = threw; out.waveAfterBad = G.wave; out.stateAfterBad = G.state;
      return out;
    });
    await page.waitForTimeout(500);
    const alive = await page.evaluate(() => { const t = window.__ff.G.time; return new Promise(r => setTimeout(() => r(window.__ff.G.time > t), 300)); });
    ok('7a prompts refuse outside their phase', r.fateOutside === false && r.pieceOutside === false && r.evOutside === false, JSON.stringify(r));
    ok('7b piece auto-placed, fate auto-picked, no prompt; event answered once then closed', r.piece1 === true && r.piece2 === false && r.p1 > 0.1 && r.fate.force >= 0 && r.fate.bank === 0 && r.fate.pick === null && r.prompts === 0 && r.evState === 9 && r.c1 === true && r.afterEv === 1, JSON.stringify(r));
    ok('7c startWave(13/99/0/-3) does not throw, wave capped', r.threw === null && r.waveAfterBad <= 12 && alive, 'threw=' + r.threw + ' wave=' + r.waveAfterBad + ' state=' + r.stateAfterBad + ' loopAlive=' + alive);
    // R8: auto spin is the default: 40 s of combat with no input spins by itself; manual mode never spins alone
    const au = await page.evaluate(() => {
      const F = window.__ff, G = F.G, o = {};
      o.def = F.autoSpin(); F.setAutoSpin(true); F.start(); F.god(true);
      for (let i = 0; i < 40 * 60 && G.state === 1; i++) F.update(F.STEP);
      const S = F.stats(); o.spins = S.gSpins | 0; o.gap = +((S.gGap || 0) / Math.max(1, (S.gSpins | 0) - 1)).toFixed(2); o.prompts = S.prompts; o.ct = +G.ct.toFixed(1);
      F.setAutoSpin(false); F.start(); F.god(true);
      for (let i = 0; i < 30 * 60 && G.state === 1; i++) F.update(F.STEP);
      o.manualSpins = F.stats().spins; o.mom = F.SLOT.mom; o.spinAuto = document.getElementById('spin').className;
      return o;
    });
    // R10: the slot is the player's own move -> manual is the default; the auto option still spins every ~7-12 s
    ok('7e manual spin default; the auto option spins with no input every 6-15 s (R21b: slower gauge); manual mode waits', au.def === false && au.spins >= 3 && au.gap >= 6 && au.gap <= 15 && au.prompts === 0 && au.manualSpins === 0 && au.mom > 0, JSON.stringify(au));
    ok('7d no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 8 (R3 #1 / R6): crisp at DPR 2/3. The canvas is an exact integer upscale (every SCALE x SCALE block flat, no resampling)
  // and the HUD is DOM text (font >= 11px) that is shown in RUN / WAVE_CLEAR / EVOLVE and replaced by overlays in GAMEOVER.
  for (const dpr of [2, 3]) {
    const page = await newPage(browser, 390, 844, dpr);
    await page.evaluate(() => window.__ff.start()); await page.waitForTimeout(400);
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.spawnMany(8); });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const F = window.__ff, G = F.G, X = F.gfx, render = X.render, VW = X.VW, VH = X.VH, SCALE = X.scale();
      const c = document.getElementById('c'), cx = c.getContext('2d');
      const blocks = () => {
        const S = SCALE, CW = c.width / S | 0, CH = c.height / S | 0, d = cx.getImageData(0, 0, CW * S, CH * S).data, W = c.width; let bad = 0;
        for (let by = 0; by < CH; by += 3) for (let bx = 0; bx < CW; bx++) {
          const o = ((by * S) * W + bx * S) * 4;
          for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const q = (((by * S + yy) * W) + bx * S + xx) * 4; if (d[q] !== d[o] || d[q + 1] !== d[o + 1] || d[q + 2] !== d[o + 2]) { bad++; yy = S; break; } }
        }
        return bad;
      };
      const hudOk = () => { const h = document.getElementById('hud'); if (getComputedStyle(h).display === 'none') return 'hidden'; const t = document.getElementById('hpt'), w = document.getElementById('wv'); return parseFloat(getComputedStyle(t).fontSize) >= 11 && parseFloat(getComputedStyle(w).fontSize) >= 11 && /\d+\/\d+/.test(t.textContent) ? 'ok' : 'bad'; };
      const saved = { st: G.state, wc: G.wc };
      const res = {};
      const shot = name => { render(); const vc = X.view.getContext('2d'); res[name] = { blocks: blocks(), hud: hudOk(), alpha: vc.globalAlpha, comp: vc.globalCompositeOperation }; };
      G.state = 1; shot('RUN');
      F.openEvent(); shot('EVENT'); G.ev = null;
      G.state = 4; G.evo = { t: 0.6, cls: 'starseer' }; shot('EVOLVE');
      G.evo = { t: 0.05, cls: 'starseer' }; shot('EVOLVE_FLASH');
      G.state = 3; G.goT = 2; G.victory = false; shot('GAMEOVER');
      G.state = saved.st;
      return { res, scale: SCALE, backing: c.width, css: c.getBoundingClientRect().width, dpr: devicePixelRatio };
    });
    let pass = Math.abs(r.backing - r.css * r.dpr) < 0.6;   // integer device-pixel upscale (no resampling)
    for (const k in r.res) { const x = r.res[k]; if (x.blocks || x.alpha !== 1 || x.comp !== 'source-over') pass = false; if (k === 'GAMEOVER' ? x.hud !== 'hidden' : x.hud !== 'ok') pass = false; }
    ok('8 HUD crisp DPR' + dpr + ' (RUN/EVENT/EVOLVE/GAMEOVER)', pass, Object.entries(r.res).map(([k, x]) => k + ':blk' + x.blocks + '/hud-' + x.hud).join(' ') + ' scale ' + r.scale + ' backing ' + r.backing + ' css ' + r.css);
    ok('8 no console errors DPR' + dpr, page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 9 (R4): meta save survives reload; forge purchases; offline payout; v0 migration ----
  {
    const page = await newPage(browser, 390, 844);
    const a = await page.evaluate(() => {
      const F = window.__ff; const m = F.meta(); m.souls = 1000; m.ore = 100; m.stats.runs = 1;
      F.forge.buy('blade'); F.forge.reelSwap(2, 3); F.forge.reelUp(1); F.forge.buy('fate'); F.forge.buy('life');
      const mm = F.meta(); return { souls: mm.souls, ore: mm.ore, blade: mm.blade, r1: mm.reels[1].l, r2: mm.reels[2].s, fate: mm.relics.fate, life: mm.life };
    });
    await page.reload(); await page.waitForFunction(() => window.__ff && window.__ff.G); await page.waitForTimeout(300);
    const b = await page.evaluate(() => { const m = window.__ff.meta(); return { souls: m.souls, ore: m.ore, blade: m.blade, r1: m.reels[1].l, r2: m.reels[2].s, fate: m.relics.fate, life: m.life }; });
    ok('9a forge purchases persist across reload', JSON.stringify(a) === JSON.stringify(b) && b.blade === 2 && b.r1 === 1 && b.r2 === 3 && b.fate === 1 && b.life === 1 && b.souls === 1000 - 180 - 60 - 120 - 40 && b.ore === 60, JSON.stringify(a) + ' / ' + JSON.stringify(b));
    // offline: pretend we left 3 hours ago
    // (closing the page stores lastSeen = now; then the clock moves 3 h forward before the next visit)
    await page.context().addInitScript(() => { const o = Date.now; Date.now = function () { return o() + 3 * 3600 * 1000 + 5000; }; });
    await page.reload(); await page.waitForFunction(() => window.__ff && window.__ff.G); await page.waitForTimeout(400);
    const off = await page.evaluate(() => ({ o: window.__ff.G.offline, ore: window.__ff.meta().ore }));
    await page.screenshot({ path: out + '/9_offline.png' });
    await page.mouse.click(195, 500); await page.waitForTimeout(300);   // title -> forge, the claim card is on 출정
    await page.click('[data-a=claim]'); await page.waitForTimeout(300);
    const off2 = await page.evaluate(() => ({ o: window.__ff.G.offline, ore: window.__ff.meta().ore, st: window.__ff.G.state, card: !!document.querySelector('[data-a=claim]') }));
    ok('9b offline refinery payout (3h -> 30 ore) claim once', off.o && off.o.ore === 30 && off2.o === null && off2.ore === off.ore + 30 && off2.st === 5 && !off2.card, JSON.stringify([off, off2]));
    // v0 -> v1 migration and corrupt save
    await page.context().addInitScript(() => { if (!sessionStorage.getItem('bad')) { sessionStorage.setItem('bad', '1'); localStorage.setItem('fatefoundry.meta', '{bad json'); } });
    await page.reload(); await page.waitForFunction(() => window.__ff && window.__ff.G); await page.waitForTimeout(300);
    const mg = await page.evaluate(() => { const m = window.__ff.meta(); return { v: m.v, reels: m.reels.length, bak: localStorage.getItem('fatefoundry.meta.bak') }; });
    ok('9c corrupt save -> defaults v3, original kept as .bak', mg.v === 3 && mg.reels === 3 && mg.bak === '{bad json', JSON.stringify(mg));
    // R6: a v1 (R4/R5) save migrates to v2 without losing what was paid for
    const v1 = await page.evaluate(() => {
      const F = window.__ff, cell = (s, l) => ({ s, l }), reel = a => a.map(x => cell(x[0], x[1]));
      F.setMeta({ v: 1, souls: 500, ore: 10, blade: 3, reels: [reel([[0, 3], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]), reel([[0, 1], [1, 1], [2, 1], [3, 4], [4, 1], [5, 1]]), reel([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]])],
        relics: { whet: 2, heart: 3, coil: 1, sieve: 0, fate: 1, socket: 0, gear: 2 }, codex: { boss: 1 }, stats: { runs: 7, clears: 2, deepest: 2 } });
      const m = F.meta(); return { v: m.v, souls: m.souls, ore: m.ore, blade: m.blade, life: m.life, fate: m.relics.fate, furnace: m.relics.furnace, reels: m.reels.map(r => r.s + ':' + r.l).join(','), boss: m.codex.boss, runs: m.stats.runs };
    });
    ok('9e v1 save -> v3 (souls/blade/codex kept, heart->life, removed relics refunded)', v1.v === 3 && v1.souls === 500 && v1.blade === 3 && v1.life === 2 && v1.fate === 1 && v1.furnace === 2 && v1.ore === 10 + 65 + 40 + 20 && v1.reels === '0:2,3:3,0:0' && v1.boss === 1 && v1.runs === 7, JSON.stringify(v1));
    // R7: a v2 (R6) save -> v3: progress kept, nodes already earned open silently (2 = no cut-in), new counters start at 0
    const v2 = await page.evaluate(() => {
      const F = window.__ff;
      F.setMeta({ v: 2, souls: 321, ore: 44, blade: 2, life: 1, ward: 0, relics: { fate: 0, breath: 0, furnace: 1 }, reels: [{ s: 0, l: 1 }, { s: 3, l: 0 }, { s: 0, l: 0 }], codex: { boss: 1 }, hidden: {}, stats: { runs: 9, clears: 1, deepest: 1, bestWave: 8 } });
      const m = F.meta(); return { v: m.v, souls: m.souls, ore: m.ore, blade: m.blade, runs: m.stats.runs, best: m.stats.bestWave, unl: m.unl, prog: m.prog, pityH: m.pityH };
    });
    ok('9f v2 save -> v3 (kept + earned unlocks open without cut-in)', v2.v === 3 && v2.souls === 321 && v2.ore === 44 && v2.blade === 2 && v2.runs === 9 && v2.unl.chest === 2 && v2.unl.daily === 2 && v2.prog.triples === 0 && v2.pityH === 0, JSON.stringify(v2));
    ok('9d no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 10 (R7): unlock flow: 2nd run ends -> chest opens with a cut-in -> 강화 tab shows the chest; 도전 tab only after wave 6 ----
  {
    const page = await newPage(browser, 390, 844);
    const r = await page.evaluate(async () => {
      const F = window.__ff, G = F.G, out = {};
      F.setMeta({ v: 3, souls: 0, ore: 150, stats: { runs: 1, bestWave: 3 } });
      out.tabsBefore = document.querySelectorAll('#tb button').length;
      F.start(); F.H.hp = 1; F.H.iT = 0; F.spawnMany(14);
      for (let i = 0; i < 2400 && G.state !== 3; i++) { if (G.state === 9) { G.ev = null; G.state = 1; } F.H.hp = Math.min(F.H.hp, 1); F.H.iT = 0; F.H.shield = 0; F.H.guardT = 0; F.update(F.STEP); }
      out.state = G.state; out.unl = F.meta().unl.chest; out.prog = G.progLines;
      return out;
    });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: out + '/10_result.png' });
    const resTxt = await page.evaluate(() => document.getElementById('result').innerText);
    await page.waitForTimeout(1800);   // the cut-in rises over the result screen after 2.5 s
    const cut = await page.evaluate(() => ({ on: document.getElementById('unl').classList.contains('on'), txt: document.getElementById('unl').innerText }));
    await page.screenshot({ path: out + '/10_unlock.png' });
    await page.click('[data-a=unlok]'); await page.waitForTimeout(300);
    const closed = await page.evaluate(() => ({ unl: document.getElementById('unl').classList.contains('on'), st: window.__ff.G.state }));
    const after = await page.evaluate(() => ({ tab: window.__ff.ui.tab, unl: window.__ff.meta().unl.chest, chest: !!document.querySelector('.chest [data-a=chest]'), tabs: document.querySelectorAll('#tb button').length }));
    await page.click('.chest [data-a=chest]'); await page.waitForTimeout(200);
    const pull = await page.evaluate(() => ({ ore: window.__ff.meta().ore, res: !!window.__ff.ui.chestRes }));
    const pre = await page.evaluate(() => { const F = window.__ff; F.tab(4); return new Promise(r => setTimeout(() => r(!!document.querySelector('#pg [data-a=daily]')), 200)); });
    const dly = await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.stats.bestWave = 6; m.unl.daily = 2; F.tab(4); return new Promise(r => setTimeout(() => { const d = !!document.querySelector('#pg [data-a=daily]'); F.tab(0); setTimeout(() => r({ tabs: document.querySelectorAll('#tb button').length, daily: d, next: (document.querySelector('.nxt') || {}).innerText || '' }), 200); }, 200)); });
    ok('10a run end shows unlock progress', r.state === 3 && r.unl === 1 && /해금 진척/.test(resTxt) && /유물 상자/.test(resTxt), JSON.stringify(r).slice(0, 200));
    ok('10b first unlock cut-in -> 강화 tab with chest, opened once', cut.on && !closed.unl && closed.st === 5 && /새 기능 해금/.test(cut.txt) && after.unl === 2 && after.tab === 1 && after.chest && pull.ore === 50 && pull.res, JSON.stringify([cut.on, after, pull]));
    ok('10c R23: the 임무 tab is always there (7 tabs since R27: +영웅); the daily challenge card appears inside it only after the daily unlock; next-unlock card on 출정', after.tabs === 7 && dly.tabs === 7 && !pre && dly.daily && /다음 해금/.test(dly.next), JSON.stringify([r.tabsBefore, after.tabs, pre, dly]));
    const auto = await page.evaluate(async () => {
      const F = window.__ff, m = F.meta(); m.unl.daily = 1; F.G.state = 3; F.G.goT = 3;
      await new Promise(r => setTimeout(r, 200)); const shown = document.getElementById('unl').classList.contains('on');
      F.enterForge(); await new Promise(r => setTimeout(r, 200));
      return { shown, after: document.getElementById('unl').classList.contains('on'), unl: m.unl.daily };
    });
    ok('10e cut-in closes when leaving the result screen', auto.shown && !auto.after && auto.unl === 2, JSON.stringify(auto));
    ok('10d no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 11 (R7): no Latin letters on any screen (title, 5 tabs, battle, event, loot, result) ----
  {
    const page = await newPage(browser, 390, 844);
    const texts = [];
    const grab = async (n) => texts.push([n, await page.evaluate(() => document.body.innerText)]);
    await grab('title');
    await page.evaluate(() => { const F = window.__ff, m = F.meta(); m.stats.runs = 3; m.stats.bestWave = 7; m.unl.chest = 2; m.unl.daily = 2; F.enterForge(); });
    for (let t = 0; t < 6; t++) { await page.evaluate(t => window.__ff.tab(t), t); await page.waitForTimeout(120); await grab('tab' + t); }
    await page.evaluate(() => { const F = window.__ff; F.start(); F.god(true); F.offerPiece(2); });
    await page.waitForTimeout(400); await grab('battle');
    await page.evaluate(() => { const F = window.__ff, A = F.VIS; F.SLOT.bank = 5; F.checkBank(); F.dropLoot(F.H.x, F.H.y, 4, 'loot'); const o = F.dropLoot(A.x0 + 30, A.y0 + 40, 2, 'chest'); if (o) o.t = -99; });
    await page.waitForTimeout(1500); await grab('loot');
    for (let k = 0; k < 3; k++) { await page.evaluate(() => { const F = window.__ff; F.G.ev = null; F.G.state = 1; F.openEvent(); }); await page.waitForTimeout(150); await grab('event' + k); }
    await page.evaluate(() => { const F = window.__ff; F.G.ev = null; F.G.state = 1; F.H.hp = 1; F.H.iT = 0; F.god(false); F.H.hp = 1; F.spawnMany(12); });
    await page.waitForFunction(() => { const F = window.__ff, H = F.H; if (F.G.state === 3) return true; if (F.G.state === 9) { F.G.ev = null; F.G.state = 1; } H.hp = Math.min(H.hp, 1); H.iT = 0; H.shield = 0; H.guardT = 0; if (F.ENEMIES.filter(e => e.on).length < 8) F.spawnMany(8); return false; }, null, { timeout: 30000, polling: 200 }).catch(() => { });
    await page.waitForTimeout(800); await grab('result');
    const bad = texts.filter(([n, t]) => /[A-Za-z]/.test(t)).map(([n, t]) => n + ':' + (t.match(/[A-Za-z]+/g) || []).slice(0, 4).join('/'));
    ok('11 no Latin letters on 12 screens', bad.length === 0, bad.join(' ') || texts.map(x => x[0]).join(','));
    ok('11b no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 6: no overflow at 360x640 and 430x932 (+ other widths) ----
  for (const [w, h] of [[360, 640], [430, 932], [390, 844], [414, 896]]) {
    const page = await newPage(browser, w, h);
    const r = await page.evaluate(() => {
      const c = document.getElementById('c').getBoundingClientRect();
      return { bsw: document.body.scrollWidth, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight, c: [c.left, c.top, c.right, c.bottom].map(Math.round), w: document.getElementById('c').width };
    });
    // R6 cover fit: no scrollbars, the canvas covers the whole window (no letterbox), integer backing scale
    if (w === 360) await page.screenshot({ path: out + '/6_360x640.png' });
    if (w === 360) { // touch -> virtual coordinates in the zoomed battle window
      await page.evaluate(() => window.__ff.start()); await page.waitForTimeout(300);
      await page.mouse.move(60, 300); await page.mouse.down(); await page.waitForTimeout(50);
      const m = await page.evaluate(() => { const F = window.__ff, V = F.gfx.viewport, B = F.BVIEW; return { sx: F.input.sx, sy: F.input.sy, ex: (60 - V.ox) / V.s + B.bx, ey: (300 - V.oy) / V.s + B.by, id: F.input.stickId }; });
      await page.mouse.up();
      await page.evaluate(() => window.__ff.enterForge()); await page.waitForTimeout(200);
      ok('6b touch maps to the zoomed battle window 360x640', m.id >= 0 && Math.abs(m.sx - m.ex) < 0.01 && Math.abs(m.sy - m.ey) < 0.01, JSON.stringify(m));
    }
    if (w === 430) await page.screenshot({ path: out + '/6_430x932.png' });
    const bw = await page.evaluate(async () => { const F = window.__ff, o = []; F.enterForge(); await new Promise(r => setTimeout(r, 150)); o.push(document.body.scrollWidth); F.start(); await new Promise(r => setTimeout(r, 250)); o.push(document.body.scrollWidth); F.enterForge(); return o; });
    r.bodyW = bw;
    const pass = r.sw === r.iw && r.bsw === r.iw && bw.every(x => x === r.iw) && r.sh <= r.ih && r.c[0] <= 0 && r.c[1] <= 0 && r.c[2] >= r.iw && r.c[3] >= r.ih && r.w % 195 === 0;
    ok('6 no overflow ' + w + 'x' + h, pass, JSON.stringify(r));
    await page.context().close();
  }

  // ---- Test 12 (R7): slot panel vs arena at 360x640 / 390x844 / 430x932, DPR 1/2/3 ----
  for (const [w, h, dpr] of [[360, 640, 1], [360, 640, 3], [390, 844, 2], [430, 932, 1], [430, 932, 3]]) {
    const page = await newPage(browser, w, h, dpr);
    await page.evaluate(() => { const F = window.__ff; F.start(); F.god(true); F.spawnMany(10); });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const F = window.__ff, A = F.VIS, p = document.getElementById('slotp').getBoundingClientRect();
      const reels = [...document.querySelectorAll('.reel')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; });
      const lo = F.worldToScreen(A.x0, A.y1), hi = F.worldToScreen(A.x1, A.y0), hero = F.worldToScreen(F.H.x, F.H.y);
      const sp = document.getElementById('spin').getBoundingClientRect();
      return { panelTop: Math.round(p.top), panelH: Math.round(p.height), arenaBot: Math.round(lo[1]), arenaTop: Math.round(hi[1]), arenaL: Math.round(lo[0]), arenaR: Math.round(hi[0]), reels, spinH: Math.round(sp.height), sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    if (dpr === 1 || w === 390) await page.screenshot({ path: out + '/12_panel_' + w + 'x' + h + '_dpr' + dpr + '.png' });
    // R8 slim bar: 15% (min 104 px), reels 64-72 px tall, battle area >= 75% of the screen
    const reelOk = r.reels.every(([a, b]) => a >= 80 && b >= 64 && b <= 72);
    r.battle = +(r.panelTop / h).toFixed(3);
    const pass = r.arenaBot <= r.panelTop && reelOk && r.spinH >= 44 && r.arenaL >= 0 && r.arenaR <= r.iw && r.sw <= r.iw && Math.abs(r.panelH - Math.max(h * 0.15, 104)) < 2 && r.battle >= 0.75;
    ok('12 slim bar/arena no overlap, reels 64-72 tall, battle >= 75% ' + w + 'x' + h + ' DPR' + dpr, pass, JSON.stringify(r));
    ok('12b no console errors ' + w + 'x' + h + ' DPR' + dpr, page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  await browser.close();
  const fails = results.filter(r => !r.pass).length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' passed');
  process.exit(fails ? 1 : 0);
})();

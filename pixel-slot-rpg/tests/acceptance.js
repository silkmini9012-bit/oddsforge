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
  const page = await ctx.newPage();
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
    await page.mouse.click(195, 600); // tap the title: first run starts
    await page.waitForTimeout(400);
    const box = await page.locator('#c').boundingBox();
    // play 60s with a simple input pattern (real touch drags + spins + dash)
    const st0 = await page.evaluate(() => window.__ff.G.state);
    let maxNaN = 0, playT = 0, lastT = 0, restarts = 0;
    const tick = async () => { const t = await page.evaluate(() => window.__ff.G.time); if (t >= lastT) playT += t - lastT; else { playT += t; restarts++; } lastT = t; };
    for (let s = 0; s < 12; s++) {
      const ang = s * 1.1;
      await page.mouse.move(box.x + 70, box.y + 500); await page.mouse.down();
      await page.mouse.move(box.x + 70 + Math.cos(ang) * 30, box.y + 500 + Math.sin(ang) * 30, { steps: 3 });
      await page.waitForTimeout(2500);
      await tick();
      await page.mouse.up();
      await page.click('#spin', { timeout: 1500 }).catch(() => { }); // spin (DOM; skipped while the card overlay covers it)
      await page.click('#dash', { timeout: 1500 }).catch(() => { }); // dash (DOM)
      // pick a card if offered (DOM card)
      const wc = await page.evaluate(() => [window.__ff.G.state, window.__ff.G.wc]);
      if (wc[0] === 2 && wc[1] === 1) await page.click('#cards .card >> nth=0');
      await page.waitForTimeout(2400);
      await tick();
      maxNaN = Math.max(maxNaN, await page.evaluate(nanCheck));
      if (s === 4) await page.screenshot({ path: out + '/1_play.png' });
    }
    const mid = await page.evaluate(() => ({ st: window.__ff.G.state, wave: window.__ff.G.wave, kills: window.__ff.G.kills, t: window.__ff.G.time }));
    // force death (leave the card screen first: the hero cannot die there)
    await page.evaluate(() => { const F = window.__ff; if (F.G.state === 2 && F.G.wc === 1) F.pickCard(0); });
    await page.waitForFunction(() => window.__ff.G.state === 1, null, { timeout: 8000 }).catch(() => { });
    await page.evaluate(() => { const H = window.__ff.H; H.hp = 1; H.iT = 0; H.dashT = 0; window.__ff.spawnMany(12); });
    await page.waitForFunction(() => window.__ff.G.state === 3, null, { timeout: 30000 }).catch(() => { });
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
    ok('1e 0 console errors/NaN warnings', page._errs.length === 0, page._errs.slice(0, 5).join(' | '));
    await page.context().close();
  }

  // ---- Test 2: consecutive frames while running differ (limb pixels) ----
  {
    const page = await newPage(browser, 390, 844);
    await page.mouse.click(195, 600);
    await page.waitForTimeout(300);
    await page.evaluate(() => { const F = window.__ff; F.god(true); for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.H.x = 40; F.H.y = 200; F.input.bot = true; F.input.bx = 1; F.input.by = 0; });
    await page.waitForTimeout(250);
    const box = await page.locator('#c').boundingBox();
    const hashes = [], names = [];
    for (let i = 0; i < 6; i++) {
      const hp = await page.evaluate(() => { const H = window.__ff.H; return { x: H.x, y: H.y, m: window.__ff.heroMeta() }; });
      const sc = box.width / 195;
      const buf = await page.screenshot({ clip: { x: box.x + (hp.x - 12) * sc, y: box.y + (hp.y - 22) * sc, width: 24 * sc, height: 24 * sc } });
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
    await page.waitForTimeout(300);
    await page.keyboard.press('F3');
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.G.qIdx = F.G.qLen; for (const e of F.ENEMIES) e.on = false; F.spawnMany(40); });
    const samples = [];
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => { const F = window.__ff; F.H.atkCd = 99; F.H.auras.length = 0; let alive = 0; for (const e of F.ENEMIES) if (e.on && e.st !== 4) alive++; if (alive < 40) F.spawnMany(40 - alive); let n = 0; for (const p of F.PARTS) if (p.on) n++; for (const p of F.PARTS) { if (n >= 130) break; if (!p.on) { p.on = true; p.x = 30 + Math.random() * 130; p.y = 60 + Math.random() * 200; p.vx = 0; p.vy = 0; p.g = 0; p.t = 0; p.life = 2; p.col = 15; p.sz = 1; n++; } } });
      await page.waitForTimeout(500);
      samples.push(await page.evaluate(() => { const F = window.__ff; let e = 0, p = 0; for (const x of F.ENEMIES) if (x.on && x.st !== 4) e++; for (const x of F.PARTS) if (x.on) p++; return { fps: Math.round(F.fps()), e, p }; }));
    }
    // measure raw frame cost too
    const cost = await page.evaluate(() => new Promise(res => { let n = 0, t0 = performance.now(); function f() { if (++n < 120) requestAnimationFrame(f); else res((performance.now() - t0) / n); } requestAnimationFrame(f); }));
    await page.screenshot({ path: out + '/5_stress.png' });
    const minFps = Math.min(...samples.slice(2).map(s => s.fps));
    const minE = Math.min(...samples.slice(2).map(s => s.e));
    ok('5 >=55 fps with 40 enemies + 120 particles', minFps >= 55 && minE >= 35, 'fps ' + samples.map(s => s.fps + '/' + s.e + 'e/' + s.p + 'p').join(' ') + ' avg frame ' + cost.toFixed(1) + 'ms');
    ok('5b no errors under stress', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 7 (R2 D17-D19): pickCard / startWave robustness ----
  {
    const page = await newPage(browser, 390, 844);
    await page.mouse.click(195, 600);
    await page.waitForTimeout(300);
    const r = await page.evaluate(async () => {
      const F = window.__ff, G = F.G;
      const out = {};
      out.pickOutside = F.pickCard(0);                    // not in card phase -> must refuse
      out.waveAfterBogus = G.wave;
      F.god(true); for (const e of F.ENEMIES) e.on = false; G.qIdx = G.qLen;
      await new Promise(r => setTimeout(r, 1600));       // wave clear -> cards
      out.phase = [G.state, G.wc];
      out.first = F.pickCard(1);
      out.second = F.pickCard(1);                         // double pick must be ignored
      out.third = F.pickCard(2);
      out.waveAfterPicks = G.wave;
      let threw = null;
      try { F.startWave(13); F.startWave(99); F.startWave(0); F.startWave(-3); } catch (e) { threw = e.message; }
      out.threw = threw;
      out.waveAfterBad = G.wave;
      out.stateAfterBad = G.state;
      return out;
    });
    await page.waitForTimeout(500);
    const alive = await page.evaluate(() => { const t = window.__ff.G.time; return new Promise(r => setTimeout(() => r(window.__ff.G.time > t), 300)); });
    ok('7a pickCard refuses outside card phase', r.pickOutside === false && r.waveAfterBogus === 1, JSON.stringify(r));
    ok('7b double pickCard does not skip waves', r.first === true && r.second === false && r.third === false && r.waveAfterPicks === 2, 'wave ' + r.waveAfterPicks);
    ok('7c startWave(13/99/0/-3) does not throw, wave capped', r.threw === null && r.waveAfterBad <= 12 && alive, 'threw=' + r.threw + ' wave=' + r.waveAfterBad + ' state=' + r.stateAfterBad + ' loopAlive=' + alive);
    ok('7d no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 8 (R3 #1 / R6): crisp at DPR 2/3. The canvas is an exact integer upscale (every SCALE x SCALE block flat, no resampling)
  // and the HUD is DOM text (font >= 11px) that is shown in RUN / WAVE_CLEAR / EVOLVE and replaced by overlays in GAMEOVER.
  for (const dpr of [2, 3]) {
    const page = await newPage(browser, 390, 844, dpr);
    await page.mouse.click(195, 560); await page.waitForTimeout(400);
    await page.evaluate(() => { const F = window.__ff; F.god(true); F.spawnMany(8); });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const F = window.__ff, G = F.G, X = F.gfx, render = X.render, VW = X.VW, VH = X.VH, SCALE = X.scale();
      const c = document.getElementById('c'), cx = c.getContext('2d');
      const blocks = () => {
        const S = SCALE, d = cx.getImageData(0, 0, VW * S, VH * S).data, W = VW * S; let bad = 0;
        for (let by = 0; by < VH; by += 3) for (let bx = 0; bx < VW; bx++) {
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
      G.state = 2; G.wc = 1; G.cards[0].kind = 1; G.cards[0].id = 2; G.cards[1].kind = 0; G.cards[1].id = 0; G.cards[2].kind = 2; G.cards[2].id = 0; shot('WAVE_CLEAR');
      G.state = 4; G.evo = { t: 0.6, cls: 'starseer' }; shot('EVOLVE');
      G.evo = { t: 0.05, cls: 'starseer' }; shot('EVOLVE_FLASH');
      G.state = 3; G.goT = 2; G.victory = false; shot('GAMEOVER');
      G.state = saved.st; G.wc = saved.wc;
      return { res, scale: SCALE, backing: c.width, css: c.getBoundingClientRect().width, dpr: devicePixelRatio };
    });
    let pass = r.backing === r.css * r.dpr && r.backing % 195 === 0;
    for (const k in r.res) { const x = r.res[k]; if (x.blocks || x.alpha !== 1 || x.comp !== 'source-over') pass = false; if (k === 'GAMEOVER' ? x.hud !== 'hidden' : x.hud !== 'ok') pass = false; }
    ok('8 HUD crisp DPR' + dpr + ' (RUN/WAVE_CLEAR/EVOLVE/GAMEOVER)', pass, Object.entries(r.res).map(([k, x]) => k + ':blk' + x.blocks + '/hud-' + x.hud).join(' ') + ' scale ' + r.scale + ' backing ' + r.backing + ' css ' + r.css);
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
    ok('9a forge purchases persist across reload', JSON.stringify(a) === JSON.stringify(b) && b.blade === 2 && b.r1 === 1 && b.r2 === 3 && b.fate === 1 && b.life === 1 && b.souls === 1000 - 150 - 60 - 120 - 40 && b.ore === 60, JSON.stringify(a) + ' / ' + JSON.stringify(b));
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
    ok('9c corrupt save -> defaults v2, original kept as .bak', mg.v === 2 && mg.reels === 3 && mg.bak === '{bad json', JSON.stringify(mg));
    // R6: a v1 (R4/R5) save migrates to v2 without losing what was paid for
    const v1 = await page.evaluate(() => {
      const F = window.__ff, cell = (s, l) => ({ s, l }), reel = a => a.map(x => cell(x[0], x[1]));
      F.setMeta({ v: 1, souls: 500, ore: 10, blade: 3, reels: [reel([[0, 3], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]), reel([[0, 1], [1, 1], [2, 1], [3, 4], [4, 1], [5, 1]]), reel([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]])],
        relics: { whet: 2, heart: 3, coil: 1, sieve: 0, fate: 1, socket: 0, gear: 2 }, codex: { boss: 1 }, stats: { runs: 7, clears: 2, deepest: 2 } });
      const m = F.meta(); return { v: m.v, souls: m.souls, ore: m.ore, blade: m.blade, life: m.life, fate: m.relics.fate, furnace: m.relics.furnace, reels: m.reels.map(r => r.s + ':' + r.l).join(','), boss: m.codex.boss, runs: m.stats.runs };
    });
    ok('9e v1 save -> v2 (souls/blade/codex kept, heart->life, removed relics refunded)', v1.v === 2 && v1.souls === 500 && v1.blade === 3 && v1.life === 2 && v1.fate === 1 && v1.furnace === 2 && v1.ore === 10 + 65 + 40 + 20 && v1.reels === '0:2,3:3,0:0' && v1.boss === 1 && v1.runs === 7, JSON.stringify(v1));
    ok('9d no console errors', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
    await page.context().close();
  }

  // ---- Test 6: no overflow at 360x640 and 430x932 (+ other widths) ----
  for (const [w, h] of [[360, 640], [430, 932], [390, 844], [414, 896]]) {
    const page = await newPage(browser, w, h);
    const r = await page.evaluate(() => {
      const c = document.getElementById('c').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight, c: [c.left, c.top, c.right, c.bottom].map(Math.round), w: document.getElementById('c').width };
    });
    // R6 cover fit: no scrollbars, the canvas covers the whole window (no letterbox), integer backing scale
    if (w === 360) await page.screenshot({ path: out + '/6_360x640.png' });
    if (w === 360) { // touch -> virtual coordinates under the cropped cover fit (canvas top is negative here)
      await page.mouse.click(w / 2, h / 2); await page.waitForTimeout(300); // title -> first run
      await page.mouse.move(60, 400); await page.mouse.down(); await page.waitForTimeout(50);
      const m = await page.evaluate(() => { const F = window.__ff, V = F.gfx.viewport; return { sx: F.input.sx, sy: F.input.sy, ex: (60 - V.ox) / V.s, ey: (400 - V.oy) / V.s, oy: V.oy, id: F.input.stickId }; });
      await page.mouse.up();
      ok('6b touch maps to the virtual canvas under cover crop 360x640', m.id >= 0 && Math.abs(m.sx - m.ex) < 0.01 && Math.abs(m.sy - m.ey) < 0.01 && m.oy < 0 && Math.abs(m.sy - (400 + 70) / (640 / 422 > 360 / 195 ? 640 / 422 : 360 / 195)) < 1, JSON.stringify(m));
    }
    if (w === 430) await page.screenshot({ path: out + '/6_430x932.png' });
    const pass = r.sw <= r.iw && r.sh <= r.ih && r.c[0] <= 0 && r.c[1] <= 0 && r.c[2] >= r.iw && r.c[3] >= r.ih && r.w % 195 === 0;
    ok('6 no overflow ' + w + 'x' + h, pass, JSON.stringify(r));
    await page.context().close();
  }

  await browser.close();
  const fails = results.filter(r => !r.pass).length;
  console.log('\n' + (results.length - fails) + '/' + results.length + ' passed');
  process.exit(fails ? 1 : 0);
})();

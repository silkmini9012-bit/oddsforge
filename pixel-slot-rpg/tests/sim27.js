// R27 balance sim: the auto-play bot of tests/bot.js stepped as fast as the CPU allows (fixed steps, no real time).
// Usage: node tests/sim27.js [runs] [legacy 0/1] [metaPreset: fresh|mid|geared] [maxGameSeconds]
const { chromium } = require('playwright');
const path = require('path');
const runs = +process.argv[2] || 4, legacy = process.argv[3] === '1', preset = process.argv[4] || 'fresh', maxS = +process.argv[5] || 600;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  const out = [];
  for (let r = 0; r < runs; r++) {
    const res = await page.evaluate(async ([legacy, preset, maxS]) => {
      const F = window.__ff, G = F.G, H = F.H, I = F.input;
      localStorage.clear(); F.reloadMeta(); F.legacy(legacy); F.curseForce('none');
      const m = F.meta(); m.tutDone = true; m.explOff = true;
      if (preset === 'mid') { m.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; }
      if (preset === 'geared') { m.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; for (let s = 0; s < 7; s++) { const it = F.gearMake(3, s); it.e = 5; F.invAdd(it); F.gearWear(it.u); } }
      F.CLS.testAuto = true; F.start(true); F.setAutoSpin(true);
      I.bot = true; I.bx = 0; I.by = 0;
      const tick = () => {
        if (G.piece) F.placePiece(-1, false);
        if (G.pick) F.fatePick(H.hp < H.mhp * 0.4 ? 2 : 0, false);
        if (G.state === 9 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) F.eventChoose(G.ev.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : G.ev.id === 'altar' ? 2 : (G.ev.spins ? 9 : 0), false);
        if (F.EXPL.cur) F.explClose(); F.tfSkip(); if (F.scr.state().up) { F.scr.on(); F.scr.release(); }
        if (G.state === 7 && G.dec) { F.doDescend ? F.doDescend() : 0; }
        if (G.state !== 1) return;
        // the r10 player: walk to the nearest foe, step away when one is on top, follow the open path between rooms
        let nx = 0, ny = 0, ne = null, nd = 1e9;
        for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 22) { nx += dx / d / d; ny += dy / d / d; } }
        if (!nx && !ny && ne && nd > 18) { nx = (ne.x - H.x) / nd; ny = (ne.y - H.y) / nd; }
        if (!nx && !ny && G.travel) { const g = F.routeGoal(); if (g) { nx = g.x - H.x; ny = g.y - H.y; } }
        const n = Math.hypot(nx, ny); I.bx = I.mx = n ? nx / n : 0; I.by = I.my = n ? ny / n : 0;
        const near = nd;
        if (near < 12 && H.dashCd <= 0) F.tryDash();
      };
      let t = 0, hp3 = -1, w3t = -1, dmgT = 0, firstHitT = -1, lastHp = H.hp;
      while (t < maxS) {
        for (let k = 0; k < 60; k++) {
          if (k % 2 === 0) tick();
          F.update(F.STEP); t += F.STEP;
          if (H.hp < lastHp && firstHitT < 0) firstHitT = t;
          if (H.hp < lastHp) dmgT += lastHp - H.hp; lastHp = H.hp;
          if (hp3 < 0 && F.tune('waveNo()') >= 4) { hp3 = Math.round(H.hp / H.mhp * 100); w3t = Math.round(t); }
          if (G.state === 3) break;
        }
        if (G.state === 3) break;
        await new Promise(r => setTimeout(r, 0));
      }
      return { wave: F.tune('waveNo()'), t: Math.round(t), dead: G.state === 3, cls: H.cls, sub: H.sub || '', hpAtW4: hp3, w4t: w3t, firstHit: Math.round(firstHitT), mhp: Math.round(H.mhp), dmgTaken: Math.round(dmgT), loot: (G.loot27Done || []).length, src: (G.loot27Done || []).map(x => x.src || x.t).join(','), grades: (G.loot27Done || []).filter(x => x.it).map(x => x.it.g).join('') };
    }, [legacy, preset, maxS]);
    out.push(res); console.log('RUN', r, JSON.stringify(res));
  }
  const avg = (k) => Math.round(out.reduce((s, x) => s + x[k], 0) / out.length * 10) / 10;
  console.log('SUM legacy=' + legacy + ' preset=' + preset + ' waveAvg ' + avg('wave') + ' tAvg ' + avg('t') + ' hpAtW4 ' + avg('hpAtW4') + ' firstHit ' + avg('firstHit') + ' errors ' + errs.length + ' ' + errs.slice(0, 2).join(' | '));
  await browser.close();
})();

// Headless balance simulation: N new players x R runs each, real game logic at a fixed 60 Hz step,
// a kiting bot in the loop, and a meta purchase policy between runs.
// Usage: node tests/sim.js [players=40] [runs=5] [pages=4] [nospin]
// R7: 'nospin' = the spin-ban bot (basic attack only) to prove the slot is the hero.
const { chromium } = require('playwright');
const path = require('path');
const PLAYERS = +process.argv[2] || 40, RUNS = +process.argv[3] || 5, PAGES = +process.argv[4] || 4, NOSPIN = process.argv[5] === 'nospin';

async function simPlayers(page, n, runs, noSpin) {
  return page.evaluate(async ({ n, runs, noSpin }) => {
    const F = window.__ff, G = F.G, H = F.H, I = F.input, STEP = F.STEP;
    const out = [];
    function bot() {
      let fx = 0, fy = 0, near = 1e9;
      for (const e of F.ENEMIES) {
        if (!e.on || e.st === 4) continue;
        const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; near = Math.min(near, d);
        const want = e.def.boss ? 60 : e.def.elite ? 40 : 26;
        if (d < want) { fx += dx / d * (want - d) / want * 3; fy += dy / d * (want - d) / want * 3; } else if (d < 90) { fx -= dx / d * 0.25; fy -= dy / d * 0.25; }
      }
      for (const o of F.ORBS) { if (!o.on) continue; const dx = o.x - H.x, dy = o.y - H.y, d = Math.hypot(dx, dy) || 1; if (d < 70) { fx += dx / d * 0.6; fy += dy / d * 0.6; } }
      const cx = (F.AR.x0 + F.AR.x1) / 2, cy = (F.AR.y0 + F.AR.y1) / 2 + 10;
      fx += (cx - H.x) / 120; fy += (cy - H.y) / 160;
      const l = Math.hypot(fx, fy); I.bx = l > 0.15 ? fx / l : 0; I.by = l > 0.15 ? fy / l : 0;
      // R8: spins are automatic (auto spin on); the spin-ban bot switches to manual and never presses
      if (near < 12 && H.dashCd <= 0) F.tryDash();
    }
    function metaPolicy() { F.forge.all(); } // the player presses [전부 강화] between runs
    for (let p = 0; p < n; p++) {
      F.setMeta({ v: 3 });
      const runsOut = [];
      for (let r = 0; r < runs; r++) {
        metaPolicy();
        const before = { blade: F.meta().blade, souls: F.meta().souls };
        const bossMhp = () => G.bossRef ? G.bossRef.mhp : -1;
        F.setAutoSpin(!noSpin); F.start(); I.bot = true;
        let steps = 0, bt = 0, clearHp = -1, fused = -1, maxWave = 1, w12 = -1, minHp12 = 9, t12 = 0;
        while (steps < 60 * 900) {
          if (steps % 3 === 0 && G.state === 1) bot();
          if (G.state === 9 && steps % 20 === 0 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) {
            const E = G.ev; F.eventChoose(E.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : E.id === 'altar' ? (H.hp > H.mhp * 0.7 ? 0 : 2) : (E.spins === 0 ? 0 : 9), false);
          }
          if (G.depth >= 2 && clearHp < 0) { clearHp = G.clearHp >= 0 ? G.clearHp : H.hp / H.mhp; break; }   // R17 endless: the first tyrant down = a clear
          if (G.state === 3) break;
          F.update(STEP); steps++;
          if (G.wave > maxWave) maxWave = G.wave;
          if (G.mythic >= 0) fused = G.mythic;
          if (G.bossRef && G.bossRef.on && G.bossRef.hp > 0) bt++;
          if (G.wave === 12) { if (w12 < 0) w12 = H.hp / H.mhp; minHp12 = Math.min(minHp12, H.hp / H.mhp); t12++; }
        }
        const S = F.stats(), D = F.dmg(), tot = D[0] + D[1] + D[2] || 1, T = steps / 60;
        const tg = S.tripleT, tgap = tg.length > 1 ? (tg[tg.length - 1] - tg[0]) / (tg.length - 1) : (tg.length ? T : T);
        runsOut.push({ spins: S.spins, spinGap: S.spins > 1 ? S.spinGap / (S.spins - 1) : T, triples: S.triples, triGap: S.triples ? G.ct / S.triples : G.ct, triGap2: tgap,
          slot: D[1] / tot, basic: D[0] / tot, choices: S.choices / (T / 60), boomMax: Math.max(S.boomMax, G.ct - G.lastBoom), triMax: Math.max(S.triMax || 0, G.ct - G.lastTriT), ct: G.ct, loot: S.loot, events: S.events, pieces: S.pieces, fevers: S.fevers,
          run: r + 1, blade: before.blade, clear: !!G.extracted, wave: G.wave, hp: clearHp, t: Math.round(steps / 60), fused, life: F.meta().life, ward: F.meta().ward, pw: F.metaPower(), cause: G.lastHit, w12: +w12.toFixed(2), min12: +minHp12.toFixed(2), t12: Math.round(t12 / 60), bossHp: G.bossRef ? G.bossRef.hp : -1, bossT: Math.round(bt / 60), souls: G.summary ? G.summary.kept : 0 });
        I.bot = false;
        await new Promise(res => setTimeout(res, 0));
      }
      out.push(runsOut);
    }
    return out;
  }, { n, runs, noSpin });
}

(async () => {
  const browser = await chromium.launch();
  const per = Math.ceil(PLAYERS / PAGES);
  const jobs = [];
  for (let i = 0; i < PAGES; i++) {
    jobs.push((async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(e.message));
      await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
      await page.waitForFunction(() => window.__ff && window.__ff.G && window.__ff.META);
      await page.waitForTimeout(500);
      const res = await simPlayers(page, Math.min(per, PLAYERS - i * per), RUNS, NOSPIN);
      await ctx.close();
      return { res, errs };
    })());
  }
  const all = await Promise.all(jobs);
  const players = [].concat(...all.map(a => a.res));
  const errs = [].concat(...all.map(a => a.errs));
  console.log('players', players.length, 'runs', players.length * RUNS, 'page errors', errs.length, errs.slice(0, 3).join(' | '));
  console.log('run | clear% | avg death wave | death waves (p25/p50/p75) | avg HP% at clear | median HP% | boss fight s (median) | blade tiers | fusion%');
  for (let r = 0; r < RUNS; r++) {
    const rs = players.map(p => p[r]);
    const cl = rs.filter(x => x.clear), dd = rs.filter(x => !x.clear).map(x => x.wave).sort((a, b) => a - b);
    const q = f => dd.length ? dd[Math.min(dd.length - 1, Math.floor(dd.length * f))] : '-';
    const tiers = {}; rs.forEach(x => tiers['T' + x.blade] = (tiers['T' + x.blade] || 0) + 1);
    const hp = cl.length ? (cl.reduce((a, b) => a + b.hp, 0) / cl.length * 100).toFixed(0) + '%' : '-';
    const hs = cl.map(x => x.hp).sort((a, b) => a - b), med = hs.length ? (hs[hs.length >> 1] * 100).toFixed(0) + '%' : '-';
    const bts = rs.filter(x => x.bossT > 0).map(x => x.bossT).sort((a, b) => a - b), btm = bts.length ? bts[bts.length >> 1] : '-';
    console.log(' ' + (r + 1) + '  | ' + (cl.length / rs.length * 100).toFixed(0).padStart(4) + '%  | ' + (dd.length ? (dd.reduce((a, b) => a + b, 0) / dd.length).toFixed(1) : '-') + '          | ' + q(0.25) + '/' + q(0.5) + '/' + q(0.75) + '                   | ' + hp.padStart(4) + '            | ' + med.padStart(4) + ' | ' + btm + ' | ' + JSON.stringify(tiers) + ' | ' + (rs.filter(x => x.fused >= 0).length / rs.length * 100).toFixed(0) + '%');
  }
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  console.log('R7 | run | clear% | med clear HP% | avg spin gap s | triple gap s | slot dmg% | basic dmg% | choices/60s | max boom gap s (p50/max) | max triple gap s (p50/max) | reach wave (med) | loot hero+ / run');
  for (let r = 0; r < RUNS; r++) {
    const rs = players.map(p => p[r]); const cl = rs.filter(x => x.clear);
    console.log('   | ' + (r + 1) + ' | ' + (cl.length / rs.length * 100).toFixed(0) + '% | ' + (cl.length ? (med(cl.map(x => x.hp)) * 100).toFixed(0) + '%' : '-') + ' | ' + avg(rs.map(x => x.spinGap)).toFixed(2) + ' | ' + avg(rs.map(x => x.triGap)).toFixed(1) +
      ' | ' + (avg(rs.map(x => x.slot)) * 100).toFixed(1) + ' | ' + (avg(rs.map(x => x.basic)) * 100).toFixed(1) + ' | ' + avg(rs.map(x => x.choices)).toFixed(2) + ' | ' + med(rs.map(x => x.boomMax)).toFixed(1) + '/' + Math.max(...rs.map(x => x.boomMax)).toFixed(1) + ' | ' + med(rs.map(x => x.triMax)).toFixed(1) + '/' + Math.max(...rs.map(x => x.triMax)).toFixed(1) +
      ' | ' + med(rs.map(x => x.wave)) + ' | ' + avg(rs.map(x => x.loot[3] + x.loot[4] + x.loot[5])).toFixed(2));
  }
  const causes = {}; players.forEach(p => p.forEach(x => { if (!x.clear) causes[x.cause + '@w' + x.wave] = (causes[x.cause + '@w' + x.wave] || 0) + 1; }));
  console.log('deaths by cause@wave', JSON.stringify(Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 12)));
  require('fs').writeFileSync(path.resolve(__dirname, '..', NOSPIN ? 'sim_nospin.json' : 'sim_result.json'), JSON.stringify(players));
  await browser.close();
})();

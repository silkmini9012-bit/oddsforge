// Headless balance simulation: N new players x R runs each, real game logic at a fixed 60 Hz step,
// a kiting bot in the loop, and a meta purchase policy between runs.
// Usage: node tests/sim.js [players=40] [runs=5] [pages=4]
const { chromium } = require('playwright');
const path = require('path');
const PLAYERS = +process.argv[2] || 40, RUNS = +process.argv[3] || 5, PAGES = +process.argv[4] || 4;

async function simPlayers(page, n, runs) {
  return page.evaluate(async ({ n, runs }) => {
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
      fx += (97 - H.x) / 120; fy += (185 - H.y) / 160;
      const l = Math.hypot(fx, fy); I.bx = l > 0.15 ? fx / l : 0; I.by = l > 0.15 ? fy / l : 0;
      if (F.SLOT.mom > 0) F.trySpin();
      if (near < 12 && H.dashCd <= 0) F.tryDash();
    }
    function shopPolicy() {
      // buy what we can afford (adds first, then multipliers), keep adds left of multipliers
      for (let k = 0; k < 3; k++) {
        const offs = F.shop.offers();
        let best = -1, bc = 1e9;
        for (let i = 0; i < 3; i++) { const s = offs[i]; if (s < 0) continue; const c = F.SIGILS[s].cost; if (c <= G.gold && c < bc) { bc = c; best = i; } }
        if (best < 0 || G.rack.length >= 5) break;
        F.shop.buy(best);
      }
      G.rack.sort((a, b) => (F.SIGILS[a].k === 'a' ? 0 : 1) - (F.SIGILS[b].k === 'a' ? 0 : 1));
    }
    function metaPolicy() {
      const m = F.meta();
      for (let guard = 0; guard < 40; guard++) {
        const t = m.blade;
        const bladeCost = [0, 0, 150, 340, 1200, 3000][t + 1];
        if (t < 5 && m.souls >= bladeCost) { F.forge.blade(); continue; }
        // relics with ore: fate hand, then iron heart, then whetstone
        if (!m.relics.fate && m.ore >= 40) { F.forge.relic(4); continue; }
        if (m.relics.heart < 5 && m.ore >= [20, 45, 90, 180, 360][m.relics.heart]) { F.forge.relic(1); continue; }
        if (m.relics.whet < 5 && m.ore >= [20, 45, 90, 180, 360][m.relics.whet]) { F.forge.relic(0); continue; }
        // save souls for the next blade tier unless it is far away; otherwise upgrade STAR/SWORD cells
        if (t < 5 && m.souls >= bladeCost * 0.6) break;
        let done = false;
        for (const sym of [3, 0, 1]) for (let k = 0; k < 3 && !done; k++) {
          const r = m.reels[k];
          for (let i = 0; i < r.length && !done; i++) if (r[i].s === sym && r[i].l < 5 && m.souls >= [0, 50, 120, 260, 520][r[i].l]) { F.forge.sel(k, i); F.forge.up(); done = true; }
        }
        if (!done) break;
      }
    }
    for (let p = 0; p < n; p++) {
      F.setMeta({ v: 1 });
      const runsOut = [];
      for (let r = 0; r < runs; r++) {
        metaPolicy();
        const before = { blade: F.meta().blade, souls: F.meta().souls };
        F.start(); I.bot = true;
        let steps = 0, clearHp = -1, fused = -1, maxWave = 1, w12 = -1, minHp12 = 9, t12 = 0;
        while (steps < 60 * 900) {
          if (steps % 3 === 0 && (G.state === 1 || G.state === 2)) bot();
          if (G.state === 2 && G.wc === 1) { shopPolicy(); F.pickCard(H.hp < H.mhp * 0.45 ? 2 : (G.cards[1].kind === 1 && H.auras.length < 3 ? 1 : 0)); }
          if (G.state === 7) { clearHp = G.clearHp; F.doExtract(); }
          if (G.state === 3) break;
          F.update(STEP); steps++;
          if (G.wave > maxWave) maxWave = G.wave;
          if (G.mythic >= 0) fused = G.mythic;
          if (G.wave === 12) { if (w12 < 0) w12 = H.hp / H.mhp; minHp12 = Math.min(minHp12, H.hp / H.mhp); t12++; }
        }
        runsOut.push({ run: r + 1, blade: before.blade, clear: !!G.extracted, wave: G.wave, hp: clearHp, t: Math.round(steps / 60), fused, rack: G.rack ? G.rack.length : 0, cause: G.lastHit, w12: +w12.toFixed(2), min12: +minHp12.toFixed(2), t12: Math.round(t12 / 60), bossHp: G.bossRef ? G.bossRef.hp : -1, souls: G.summary ? G.summary.kept : 0 });
        I.bot = false;
        await new Promise(res => setTimeout(res, 0));
      }
      out.push(runsOut);
    }
    return out;
  }, { n, runs });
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
      const res = await simPlayers(page, Math.min(per, PLAYERS - i * per), RUNS);
      await ctx.close();
      return { res, errs };
    })());
  }
  const all = await Promise.all(jobs);
  const players = [].concat(...all.map(a => a.res));
  const errs = [].concat(...all.map(a => a.errs));
  console.log('players', players.length, 'runs', players.length * RUNS, 'page errors', errs.length, errs.slice(0, 3).join(' | '));
  console.log('run | clear% | avg death wave | death waves (p25/p50/p75) | avg HP% at clear | blade tiers | fusion%');
  for (let r = 0; r < RUNS; r++) {
    const rs = players.map(p => p[r]);
    const cl = rs.filter(x => x.clear), dd = rs.filter(x => !x.clear).map(x => x.wave).sort((a, b) => a - b);
    const q = f => dd.length ? dd[Math.min(dd.length - 1, Math.floor(dd.length * f))] : '-';
    const tiers = {}; rs.forEach(x => tiers['T' + x.blade] = (tiers['T' + x.blade] || 0) + 1);
    const hp = cl.length ? (cl.reduce((a, b) => a + b.hp, 0) / cl.length * 100).toFixed(0) + '%' : '-';
    console.log(' ' + (r + 1) + '  | ' + (cl.length / rs.length * 100).toFixed(0).padStart(4) + '%  | ' + (dd.length ? (dd.reduce((a, b) => a + b, 0) / dd.length).toFixed(1) : '-') + '          | ' + q(0.25) + '/' + q(0.5) + '/' + q(0.75) + '                   | ' + hp.padStart(4) + '            | ' + JSON.stringify(tiers) + ' | ' + (rs.filter(x => x.fused >= 0).length / rs.length * 100).toFixed(0) + '%');
  }
  const causes = {}; players.forEach(p => p.forEach(x => { if (!x.clear) causes[x.cause + '@w' + x.wave] = (causes[x.cause + '@w' + x.wave] || 0) + 1; }));
  console.log('deaths by cause@wave', JSON.stringify(Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 12)));
  require('fs').writeFileSync(path.resolve(__dirname, '..', 'sim_result.json'), JSON.stringify(players));
  await browser.close();
})();

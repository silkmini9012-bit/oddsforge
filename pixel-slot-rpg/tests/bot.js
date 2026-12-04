// Auto-play bot for balance runs. Usage: node tests/bot.js [runs] [maxSeconds] [speed]
const { chromium } = require('playwright');
const path = require('path');
const BOT = () => {
  const F = window.__ff, G = F.G, H = F.H, I = F.input;
  I.bot = true; I.bx = 0; I.by = 0; G.turbo = 4;
  const tick = () => {
    if (G.state === 0) F.start();
    // R7: no card pick; reel pieces / fate bank / stop events are answered the way a player would
    if (G.piece) F.placePiece(-1, false);
    if (G.pick) F.fatePick(H.hp < H.mhp * 0.4 ? 2 : 0, false);
    if (G.state === 9 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) F.eventChoose(G.ev.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : G.ev.id === 'altar' ? 2 : (G.ev.spins ? 9 : 0), false);
    if (G.state !== 1) return;
    let fx = 0, fy = 0, near = 1e9;
    for (const e of F.ENEMIES) {
      if (!e.on || e.st === 4) continue;
      const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1;
      near = Math.min(near, d);
      const want = e.def.boss ? 60 : e.def.elite ? 40 : 26;
      if (d < want) { fx += dx / d * (want - d) / want * 3; fy += dy / d * (want - d) / want * 3; }
      else if (d < 90) { fx -= dx / d * 0.25; fy -= dy / d * 0.25; }
    }
    for (const o of F.ORBS) { if (!o.on) continue; const dx = o.x - H.x, dy = o.y - H.y, d = Math.hypot(dx, dy) || 1; if (d < 70) { fx += dx / d * 0.6; fy += dy / d * 0.6; } }
    fx += ((F.AR.x0 + F.AR.x1) / 2 - H.x) / 120; fy += ((F.AR.y0 + F.AR.y1) / 2 + 10 - H.y) / 160;
    const l = Math.hypot(fx, fy); I.bx = l > 0.15 ? fx / l : 0; I.by = l > 0.15 ? fy / l : 0;
    if (F.SLOT.mom > 0) F.trySpin();
    if (near < 12 && H.dashCd <= 0) F.tryDash();
  };
  setInterval(tick, 25);
};
(async () => {
  const runs = +process.argv[2] || 3, maxS = +process.argv[3] || 900;
  const browser = await chromium.launch();
  for (let r = 0; r < runs; r++) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto('file://' + path.resolve('index.html'));
    await page.waitForTimeout(500);
    await page.evaluate(BOT);
    const t0 = Date.now(); let last = null;
    while ((Date.now() - t0) / 1000 < maxS) {
      await page.waitForTimeout(5000);
      last = await page.evaluate(() => { const G = window.__ff.G, H = window.__ff.H; return { st: G.state, wave: G.wave, kills: G.kills, gold: G.gold, hp: Math.round(H.hp), cls: H.cls, cores: Array.from(H.cores).join(''), auras: H.auras.join(','), t: Math.round(G.time), spins: G.stats.spins, trip: G.stats.triples, vic: G.victory }; });
      if (last.st === 3) break;
    }
    console.log('RUN', r, JSON.stringify(last), 'errors:', errs.length, errs.slice(0, 3).join(' | '));
    await page.close();
  }
  await browser.close();
})();

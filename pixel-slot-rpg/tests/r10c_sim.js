// R10-3 difficulty measurement: N bot runs on a fresh save (no forge upgrades), full route, class choice, the keeper's
// questions answered. Reports: win rate, death waves, HP left at the clear. Usage: node tests/r10c_sim.js [N] [mode]
const { chromium } = require('playwright');
const path = require('path');
const N = +(process.argv[2] || 16), MODE = process.argv[3] || 'play';
// R11: KEEPER=new (fresh save: rescue the keeper in the fork room, default) | bond (rescued before: reunion in the camp) | test (keeper from the start)
// DASH=1: the bot flicks a dash away when a foe touches it (at most one per 0.35 s, a human flick rate)
// R13: FOUNT=1 = a player who walks to an unused fountain within 220 px when no foe is within 50 px; atkUp% = share of
// battle frames with the fountain's attack buff on
// R12: DASH=2 models the release flick (푸니콘 rule): a dash needs touch → flick → lift, so at most one per 0.45 s and the
// stick is empty for 0.15 s after it (the finger is off the screen until the next touch)
const KEEPER = process.env.KEEPER || 'new', DASH = process.env.DASH === '1' ? 1 : process.env.DASH === '2' ? 2 : 0;
const BOT = function ([mode, keeper, dash, fount]) {
  const F = window.__ff, G = F.G, H = F.H; F.meta().tutDone = true; F.meta().explOff = true;
  F.KEEP.testOff = keeper !== 'test'; F.meta().keeper = keeper === 'bond' ? 1 : 0; F.meta().keeperHint = 1; F.start(true); G.shareNB = -1;
  let atkF = 0, runF = 0, founts = 0; const objActive = F.tune('objActive');
  let lastDash = -9, dashes = 0; const dGap = dash === 2 ? 0.45 : 0.35, dIdle = dash === 2 ? 0.15 : 0;
  let pw = 0, hpBlow = -1, bHurt = 0, bHeal = 0, bPrev = -1, bShield = 0, minHp = 1, hpAt = [], asked = 0, hpWin = -1, bossT0 = -1, bossT = -1, bossMax = 0, bossHp = 0, bossTri = 0;
  for (let i = 0; i < 60 * 900; i++) {
    if (F.EXPL.cur) F.explClose();
    if (G.state === 9 && G.ev) F.eventChoose(0, true);
    if (G.state !== 1 && G.state !== 10 && G.state !== 9 && G.state !== 4 || G.depth >= 2) break;
    if (F.ASK.cur) { const k = F.ASK.cur.kind; asked++; F.askAnswer(k === 'hold' ? 0 : H.hp / H.mhp < 0.4 ? 0 : 1); }
    if (i % 6 === 0 && G.state === 1) {
      let mx = 0, my = 0;
      if (mode !== 'idle') {
        if (F.SLOT.mom > 0 && !F.SLOT.spinning && F.SLOT.resolveT <= 0 && G.focusT <= 0) F.trySpin();
        let ne = null, nd = 1e9, ax = 0, ay = 0;
        for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 24) { ax += dx / d / d; ay += dy / d / d; } }
        // a decent player steps out of the tyrant's slam / charge wind-up and comes back after it
        const bs = F.ENEMIES.find(e => e.on && e.def.boss && e.st !== 4);
        const dodge = bs && (bs.st === 2 || bs.st === 6 || bs.st === 7) && Math.hypot(H.x - bs.x, H.y - bs.y) < 46;
        if (dodge) { mx = H.x - bs.x + (bs.st === 7 ? bs.chy * 40 : 0); my = H.y - bs.y - (bs.st === 7 ? bs.chx * 40 : 0); }
        else if (ax || ay) { mx = ax; my = ay; if (dash && G.time - lastDash > dGap && F.tryDash(ax, ay)) { lastDash = G.time; dashes++; } }
        else if (F.KEEP.cage && !F.KEEP.cage.used && F.RT.cur === F.KEEP.cage.room && !G.travel) { mx = F.KEEP.cage.x - H.x; my = F.KEEP.cage.y + 2 - H.y; }
        else if (fount && nd > 50 && (function () { let fo = null, fd = 220; for (const o of F.OBJ) { if (o.k !== 'fountain' || o.used || !objActive(o)) continue; const d = Math.hypot(o.x - H.x, o.y - H.y); if (d < fd) { fd = d; fo = o; } } if (fo) { mx = fo.x - H.x; my = fo.y - H.y; } return !!fo; })()) { }
        else if (ne && nd > 20) { mx = ne.x - H.x; my = ne.y - H.y; }
        else if (G.travel) { const g = F.routeGoal(); if (g) { mx = g.x - H.x; my = g.y - H.y; } }
        else if (F.ORBS) { let no = null, od = 1e9; for (const o of F.ORBS) { if (!o.on) continue; const d = Math.hypot(o.x - H.x, o.y - H.y); if (d < od) { od = d; no = o; } } if (no && od < 120) { mx = no.x - H.x; my = no.y - H.y; } }
      }
      if (dIdle && G.time - lastDash < dIdle) { mx = 0; my = 0; }   // the finger is lifted after a release flick
      const l = Math.hypot(mx, my); F.input.mx = l ? mx / l : 0; F.input.my = l ? my / l : 0;
    }
    if (G.state === 1) { runF++; if (F.AI.buf.atk > 0) atkF++; }
    if (G.state === 1) { const r = H.hp / H.mhp; if (r < minHp) minHp = r; if (!hpAt[G.wave]) hpAt[G.wave] = Math.round(r * 100); }
    F.update(F.STEP);
    if (G.wave === 12 && bossT0 < 0 && F.ENEMIES.some(e => e.on && e.def.boss)) { const D = F.dmg(); const t = D[0] + D[1] + D[2] + D[3]; G.shareNB = t ? +(D[3] / t * 100).toFixed(1) : 0; bossT0 = G.time; bossTri = G.stats.triples; pw = F.power(); }
    { const b = F.ENEMIES.find(e => e.on && e.def.boss && e.st !== 4); if (b && b.lastS === 2 && hpBlow < 0) hpBlow = Math.round(H.hp / H.mhp * 100); if (b) { bossMax = b.mhp || bossMax; bossHp = b.hp; } }
    if (bossT0 >= 0 && bossT < 0) { if (bPrev >= 0) { const dh = H.hp - bPrev; if (dh < 0) bHurt -= dh; else bHeal += dh; } bPrev = H.hp; if (H.shield > bShield) bShield = H.shield; }
    if (G.victoryT > 0 && bossT < 0) bossT = Math.round(G.time - bossT0);
    if ((G.victory || G.victoryT > 0) && hpWin < 0) hpWin = Math.round(H.hp / H.mhp * 100);
  }
  const win = G.depth >= 2 || G.victoryT > 0;   // R17 endless: the first tyrant down = a clear
  return { atkUp: runF ? +(atkF / runF * 100).toFixed(2) : 0, founts: F.OBJ.filter(o => o.k === 'fountain' && o.used).length, wave: G.wave, win: !!win, dead: G.state === 3 && !win, hp: win ? hpWin : 0, boss: hpAt[12] === undefined ? -1 : hpAt[12], min: Math.round(minHp * 100), t: Math.round(G.time), cls: H.cls, gear: G.gear ? G.gear.w + '/' + G.gear.a : '', asked, bossT, bossLeft: bossMax ? Math.round(bossHp / bossMax * 100) : -1, bossTri: G.stats.triples - bossTri, pw, hpBlow, bHurt: Math.round(bHurt), bHeal: Math.round(bHeal), mhp: Math.round(H.mhp), hpAt: hpAt.join(','), keepW: F.KEEP.st === 'joined' ? F.KEEP.joinW : -1, how: F.KEEP.how, share: (function () { const D = F.dmg(); const t = D[0] + D[1] + D[2] + D[3]; return t ? +(D[3] / t * 100).toFixed(1) : 0; })(), shareNB: G.shareNB >= 0 ? G.shareNB : null, icpt: F.FT.icpt, intr: F.FT.intr, zones: F.FT.zones, hits: G.hitN | 0, dashes };
};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  if (process.env.SETUP) await page.evaluate((c) => window.__ff.tune(c), process.env.SETUP);
  const runs = [];
  for (let i = 0; i < N; i++) { const r = await page.evaluate(BOT, [MODE, KEEPER, DASH, process.env.FOUNT === '1']); runs.push(r); console.log(JSON.stringify(r)); }
  const wins = runs.filter(r => r.win), hp = wins.map(r => r.hp).sort((a, b) => a - b);
  const deaths = runs.filter(r => !r.win).map(r => r.wave).sort((a, b) => a - b);
  const avg = (k) => +(runs.reduce((a, r) => a + (+r[k] || 0), 0) / N).toFixed(1);
  console.log('KEEPER=' + KEEPER + ' DASH=' + DASH + ' share%=' + avg('share') + ' shareNoBoss%=' + (function () { const L = runs.filter(r => r.shareNB !== null); return L.length ? +(L.reduce((a, r) => a + r.shareNB, 0) / L.length).toFixed(1) : '-'; })() + ' icpt=' + avg('icpt') + ' intr=' + avg('intr') + ' zones=' + avg('zones') + ' hits=' + avg('hits') + ' dashes=' + avg('dashes') + ' atkUp%=' + avg('atkUp') + ' fountsUsed=' + avg('founts') + ' joinWave=' + JSON.stringify(runs.map(r => r.keepW)));
  console.log('SUMMARY mode=' + MODE + ' runs=' + N + ' wins=' + wins.length + ' (' + Math.round(wins.length / N * 100) + '%) winHP=' + JSON.stringify(hp) + ' median=' + (hp.length ? hp[hp.length >> 1] : '-') + ' deathWaves=' + JSON.stringify(deaths) + ' errs=' + errs.length);
  await browser.close();
})();

// R15 measurement: three bots x meta presets, per-wave tables. No game code is changed: the probes wrap
// spawnEnemy / damageEnemy / killEnemy / hurtHero from inside the game closure (window.__ff.tune).
//
// Usage
//   node tests/sim_r15.js prog [RUNS]               progression: fresh save, the 'dodge' bot plays, extracts after a clear,
//                                                   then buys like a player ([전부 강화] + reel levels). Writes
//                                                   tests/presets/meta_{new,10,30,100}.json and tests/out/r15/prog.json
//   node tests/sim_r15.js cell PRESET BOT N         N runs of BOT on PRESET (meta restored before every run), always
//                                                   descending after a clear (depth cap 15). Writes tests/out/r15/PRESET_BOT.json
// Bots
//   stand  : never moves while a foe is in the room (walks only between rooms / to the cage / to orbs); auto-attack + spins
//   move   : walks to the nearest foe and stands in it; no stepping away, no dash
//   step   : dodge without the dash (separates footwork from dash invulnerability)
//   dodge  : steps out of crowds, side-steps foe shots, steps out of the tyrant's wind-ups, release-flick dash
//            (DASH=2 rule: one per 0.45 s, empty stick 0.15 s after), stays in the keeper's light when it is near;
//            R16 builds (STRIKE_WIN exists): also dashes in at a lone foe 30-70 px away for the dash strike
// R15OUT=dir writes to tests/out/dir instead of tests/out/r15
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(__dirname, 'out', process.env.R15OUT || 'r15'), PRE = path.resolve(__dirname, 'presets');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PRE, { recursive: true });
const CMD = process.argv[2] || 'cell';

// installed once per page: the probes write into window.R15
const INSTR = `(function () {
  if (window.R15I) return 1; window.R15I = 1;
  const R = window.R15 = { w: {} };
  R.W = function () { const k = G.depth > 1 ? 'd' + G.depth : String(G.wave); return R.w[k] || (R.w[k] = { t: 0, out: 0, sw: 0, slot: 0, comp: 0, oth: 0, hpSp: 0, nSp: 0, taken: 0, hurt: 0, kills: 0, ttk: 0, ttkF: 0, pre: 0, post: 0, preA: 0, postA: 0, sh: 0, shHit: 0 }); };
  const _sp = spawnEnemy;
  spawnEnemy = function (t, x, y, vr) { const e = _sp(t, x, y, vr); if (e) { e.r15t0 = G.time; e.r15fh = -1; e.r15fa = -1; e.r15ct = -1; e.r15c = 0; e.r15a = 0; if (!e.def.boss && !e.gob && !e.chest) { const w = R.W(); w.hpSp += e.mhp; w.nSp++; } } return e; };
  R.melee = function (e) { return !e.def.boss && !e.def.ranged && !e.gob && !e.chest; };
  const _de = damageEnemy;
  damageEnemy = function (e, dmg, crit, kx, ky, melee) {
    const live = e.on && e.st !== E_DIE && e.st !== E_SPAWN, h0 = e.hp, src = DSRC;
    const r = _de(e, dmg, crit, kx, ky, melee);
    if (live && r) {
      const d = Math.max(0, h0 - Math.max(0, e.hp)), w = R.W();
      w.out += d; if (src === 0) w.sw += d; else if (src === 1) w.slot += d; else if (src === 3) w.comp += d; else w.oth += d;
      if (e.r15t0 !== undefined && d > 0) {
        if (src === 0 && e.r15fh < 0) { e.r15fh = G.time; if (!e.r15c && R.melee(e)) { e.r15c = 1; if (e.r15ct < 0) w.pre++; } }
        if (src !== 3 && e.r15fa < 0) { e.r15fa = G.time; if (!e.r15a && R.melee(e)) { e.r15a = 1; if (e.r15ct < 0) w.preA++; } }
      }
    }
    return r;
  };
  const _ke = killEnemy;
  killEnemy = function (e) { if (e.r15t0 !== undefined && !e.def.boss && !e.gob && !e.chest) { const w = R.W(); w.kills++; w.ttk += G.time - e.r15t0; w.ttkF += G.time - (e.r15fa >= 0 ? e.r15fa : G.time); } return _ke(e); };
  const _hh = hurtHero;
  hurtHero = function (dmg, src, fx_, fy_) { const h0 = H.hp, s0 = H.shield; const r = _hh(dmg, src, fx_, fy_); const lost = Math.max(0, h0 - H.hp), sh = Math.max(0, s0 - H.shield); if (lost > 0 || sh > 0) { const w = R.W(); w.taken += lost; w.sh += sh; w.hurt++; } return r; };
  // contact: a melee foe within its own reach of the hero (the distance at which it starts its blow)
  R.contact = function () {
    for (let i = 0; i < ENEMIES.length; i++) {
      const e = ENEMIES[i]; if (!e.on || e.st === E_DIE || e.st === E_SPAWN || e.r15t0 === undefined || e.r15ct >= 0 || !R.melee(e)) continue;
      const dx = H.x - e.x, dy = H.y - e.y;
      if (dx * dx + dy * dy < (e.def.atkR + 5) * (e.def.atkR + 5)) { e.r15ct = G.time; const w = R.W(); if (!e.r15c) { e.r15c = 1; w.post++; } if (!e.r15a) { e.r15a = 1; w.postA++; } }
    }
  };
  return 1;
})()`;

const BOT = function ([bot, preset, descend, depthCap]) {
  const F = window.__ff, G = F.G, H = F.H, R = window.R15;
  F.setMeta(JSON.parse(preset)); F.meta().tutDone = true; F.meta().explOff = true;
  F.KEEP.testOff = true; F.start(true);
  R.w = {};
  const PROJ = F.tune('PROJ'), STEP = F.STEP, DASHIN = bot === 'dodge' && F.tune('typeof STRIKE_WIN') !== 'undefined';
  let lastDash = -9, dashes = 0, cleared = false, clearT = -1, clearHp = -1, maxDepth = 1, lightF = 0, battleF = 0;
  for (let i = 0; i < 60 * 3600; i++) {
    if (F.EXPL.cur) F.explClose();
    if (G.state === 9 && G.ev) F.eventChoose(0, true);
    if (G.depth > maxDepth || (G.victoryT > 0 && !cleared)) {   // R17 endless: the tyrant fell -> the next floor starts by itself
      if (!cleared) { cleared = true; clearT = Math.round(G.time); clearHp = Math.round(H.hp / H.mhp * 100); }
      if (G.depth > maxDepth) maxDepth = G.depth;
      if (!descend || G.depth > depthCap) break;   // stop measuring here (floor 1 only, or past the depth cap)
    }
    if (G.state !== 1 && G.state !== 10 && G.state !== 9 && G.state !== 4) break;
    if (F.ASK.cur) { const k = F.ASK.cur.kind; F.askAnswer(k === 'hold' ? 0 : H.hp / H.mhp < 0.4 ? 0 : 1); }
    if (G.state === 1) {
      R.contact();
      const fighting = !G.travel && G.breakT <= 0 && F.ENEMIES.some(e => e.on && e.st !== 4 && !e.chest);
      if (fighting) { R.W().t += STEP; battleF++; if (F.inLight()) lightF++; }
    }
    if (i % 6 === 0 && G.state === 1) {
      let mx = 0, my = 0;
      if (F.SLOT.mom > 0 && !F.SLOT.spinning && F.SLOT.resolveT <= 0 && G.focusT <= 0) F.trySpin();
      let ne = null, nd = 1e9, ax = 0, ay = 0, nFoes = 0;
      for (const e of F.ENEMIES) { if (!e.on || e.st === 4 || e.chest) continue; nFoes++; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 24) { ax += dx / d / d; ay += dy / d / d; } }
      const travel = () => { if (G.travel) { const g = F.routeGoal(); if (g) { mx = g.x - H.x; my = g.y - H.y; } return true; } return false; };
      const orbs = () => { let no = null, od = 1e9; for (const o of F.ORBS) { if (!o.on) continue; const d = Math.hypot(o.x - H.x, o.y - H.y); if (d < od) { od = d; no = o; } } if (no && od < 120) { mx = no.x - H.x; my = no.y - H.y; return true; } return false; };
      const cage = () => { if (F.KEEP.cage && !F.KEEP.cage.used && F.RT.cur === F.KEEP.cage.room && !G.travel) { mx = F.KEEP.cage.x - H.x; my = F.KEEP.cage.y + 2 - H.y; return true; } return false; };
      if (bot === 'stand') {
        if (!nFoes) { travel() || cage() || orbs(); }
      } else if (bot === 'move') {
        if (ne && nd > 8) { mx = ne.x - H.x; my = ne.y - H.y; } else if (!ne) { travel() || cage() || orbs(); }
      } else {   // dodge
        const bs = F.ENEMIES.find(e => e.on && e.def.boss && e.st !== 4);
        const bossDodge = bs && (bs.st === 2 || bs.st === 6 || bs.st === 7) && Math.hypot(H.x - bs.x, H.y - bs.y) < 46;
        let px = 0, py = 0;   // incoming foe shots within 34 px heading at the hero: step sideways
        for (const p of PROJ) { if (!p.on || p.k !== 2) continue; const dx = H.x - p.x, dy = (H.y - 7) - p.y, d = Math.hypot(dx, dy); if (d > 34) continue; const v = Math.hypot(p.vx, p.vy) || 1; if ((p.vx * dx + p.vy * dy) / v / d < 0.6) continue; const s = (p.vx * dy - p.vy * dx) > 0 ? -1 : 1; px += -p.vy / v * s; py += p.vx / v * s; }
        const z = F.FT.zone, zoneNear = z && F.COMP.on && !F.inLight() && Math.hypot(z.x - H.x, z.y - H.y) < z.r + 50;
        const dashOk = bot !== 'step' && G.time - lastDash > 0.45;   // step = the same player without the dash
        if (bossDodge) { mx = H.x - bs.x + (bs.st === 7 ? bs.chy * 40 : 0); my = H.y - bs.y - (bs.st === 7 ? bs.chx * 40 : 0); if (dashOk && F.tryDash(mx, my)) { lastDash = G.time; dashes++; } }
        else if (px || py) { mx = px; my = py; }
        else if (ax || ay) { mx = ax; my = ay; if (dashOk && F.tryDash(ax, ay)) { lastDash = G.time; dashes++; } }
        else if (cage()) { }
        else if (DASHIN && dashOk && ne && !ne.def.boss && nd > 30 && nd < 70 && F.tryDash(ne.x - H.x, ne.y - H.y)) { lastDash = G.time; dashes++; mx = ne.x - H.x; my = ne.y - H.y; }   // R16: dash in for the strike
        else if (zoneNear && nd > 14) { mx = z.x - H.x; my = z.y - H.y; }
        else if (ne && nd > 20) { mx = ne.x - H.x; my = ne.y - H.y; }
        else if (!ne) { travel() || orbs(); }
        if (G.time - lastDash < 0.15) { mx = 0; my = 0; }
      }
      const l = Math.hypot(mx, my); F.input.mx = l ? mx / l : 0; F.input.my = l ? my / l : 0;
    }
    F.update(STEP);
    if (G.depth > maxDepth) maxDepth = G.depth;
  }
  const W = {};
  for (const k in R.w) { const w = R.w[k]; W[k] = Object.assign({}, w); }
  return { win: cleared, wave: G.wave, depth: maxDepth, deadDepth: cleared ? G.depth : 1, t: Math.round(G.time), clearT, clearHp, cls: H.cls, dashes, light: battleF ? +(lightF / battleF).toFixed(3) : 0, keeper: F.KEEP.st === 'joined', strikes: G.stats.strikes | 0, strikeHits: G.stats.strikeHits | 0, blade: F.meta().blade, W };
};

async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.evaluate((c) => window.__ff.tune(c), INSTR);
  return { page, errs };
}

async function cell(preset, bot, N) {
  const browser = await chromium.launch();
  const { page, errs } = await newPage(browser);
  const meta = fs.readFileSync(path.join(PRE, 'meta_' + preset + '.json'), 'utf8');
  const runs = [];
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const r = await page.evaluate(BOT, [bot, meta, true, 15]);
    runs.push(r);
    if ((i + 1) % 25 === 0) console.log(preset, bot, i + 1, '/', N, 'wins', runs.filter(x => x.win).length, Math.round((Date.now() - t0) / 1000) + 's');
  }
  fs.writeFileSync(path.join(OUT, preset + '_' + bot + '.json'), JSON.stringify({ preset, bot, N, errs: errs.length, runs }));
  const w = runs.filter(r => r.win).length;
  console.log('CELL', preset, bot, 'N=' + N, 'clear=' + Math.round(w / N * 100) + '%', 'maxDepthAvg=' + (runs.reduce((a, r) => a + r.depth, 0) / N).toFixed(2), 'errs=' + errs.length);
  await browser.close();
}

// progression: what a player's save looks like after 10 / 30 / 100 sorties
const PROG = function ([metaIn]) {
  const F = window.__ff, G = F.G, H = F.H;
  if (metaIn) F.setMeta(JSON.parse(metaIn));
  F.meta().tutDone = true; F.meta().explOff = true; F.KEEP.testOff = true; F.start(true);
  const before = { souls: F.meta().souls, ore: F.meta().ore };
  for (let i = 0; i < 60 * 1500; i++) {
    if (F.EXPL.cur) F.explClose();
    if (G.state === 9 && G.ev) F.eventChoose(0, true);
    if (G.depth >= 2 && !G.cleared1) G.cleared1 = true;   // R17 endless: a clear = the first tyrant down; the run goes on until the hero falls
    if (G.state !== 1 && G.state !== 10 && G.state !== 9 && G.state !== 4) break;
    if (F.ASK.cur) { const k = F.ASK.cur.kind; F.askAnswer(k === 'hold' ? 0 : H.hp / H.mhp < 0.4 ? 0 : 1); }
    if (i % 6 === 0 && G.state === 1) {
      let mx = 0, my = 0;
      if (F.SLOT.mom > 0 && !F.SLOT.spinning && F.SLOT.resolveT <= 0 && G.focusT <= 0) F.trySpin();
      let ne = null, nd = 1e9, ax = 0, ay = 0;
      for (const e of F.ENEMIES) { if (!e.on || e.st === 4 || e.chest) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 24) { ax += dx / d / d; ay += dy / d / d; } }
      const bs = F.ENEMIES.find(e => e.on && e.def.boss && e.st !== 4);
      if (bs && (bs.st === 2 || bs.st === 6 || bs.st === 7) && Math.hypot(H.x - bs.x, H.y - bs.y) < 46) { mx = H.x - bs.x; my = H.y - bs.y; }
      else if (ax || ay) { mx = ax; my = ay; }
      else if (F.KEEP.cage && !F.KEEP.cage.used && F.RT.cur === F.KEEP.cage.room && !G.travel) { mx = F.KEEP.cage.x - H.x; my = F.KEEP.cage.y + 2 - H.y; }
      else if (ne && nd > 20) { mx = ne.x - H.x; my = ne.y - H.y; }
      else if (G.travel) { const g = F.routeGoal(); if (g) { mx = g.x - H.x; my = g.y - H.y; } }
      const l = Math.hypot(mx, my); F.input.mx = l ? mx / l : 0; F.input.my = l ? my / l : 0;
    }
    F.update(F.STEP);
  }
  if (G.state === 1 || G.state === 4 || G.state === 9 || G.state === 10) F.tune('endRun(false)');   // safety: a stuck run still banks
  const win = !!G.cleared1 || G.depth >= 2;
  const earned = { souls: F.meta().souls - before.souls, ore: F.meta().ore - before.ore };
  // buy like a player: [전부 강화], then reel levels on the featured reels with what is left
  F.forge.all();
  for (let k = 0; k < 3; k++) while (F.meta().reels[k].l < 3 && F.meta().souls >= 120 && F.forge.reelUp(k)) { }
  const m = F.meta();
  return { win, wave: G.wave, t: Math.round(G.time), earned, meta: JSON.stringify(m), blade: m.blade, life: m.life, ward: m.ward, relics: Object.assign({}, m.relics), reels: m.reels.map(r => r.l), power: F.metaPower(), keeper: m.keeper | 0 };
};

async function prog(RUNS) {
  const browser = await chromium.launch();
  const { page, errs } = await newPage(browser);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });
  const fresh = await page.evaluate(() => { const m = window.__ff.meta(); m.tutDone = true; m.explOff = true; return JSON.stringify(m); });
  fs.writeFileSync(path.join(PRE, 'meta_new.json'), fresh);
  const log = []; let meta = fresh, maxedAt = -1;
  for (let i = 1; i <= RUNS; i++) {
    const r = await page.evaluate(PROG, [meta]);
    meta = r.meta; delete r.meta; r.run = i; log.push(r);
    if ([3, 5, 10, 30, 100].includes(i)) fs.writeFileSync(path.join(PRE, 'meta_' + i + '.json'), meta);
    const allMax = r.blade === 5 && r.life === 8 && r.ward === 5 && r.relics.fate === 3 && r.relics.breath === 3 && r.relics.furnace === 3 && r.reels.every(l => l === 3);
    if (allMax && maxedAt < 0) maxedAt = i;
    if (i % 10 === 0) console.log('run', i, 'win', r.win, 'blade', r.blade, 'life', r.life, 'ward', r.ward, 'relics', JSON.stringify(r.relics), 'reels', r.reels.join(''), 'power', r.power, 'wins so far', log.filter(x => x.win).length);
  }
  fs.writeFileSync(path.join(OUT, 'prog.json'), JSON.stringify({ RUNS, maxedAt, errs: errs.length, log }));
  console.log('PROG done maxedAt=' + maxedAt + ' errs=' + errs.length);
  await browser.close();
}

(async () => {
  if (CMD === 'prog') await prog(+(process.argv[3] || 100));
  else await cell(process.argv[3] || 'new', process.argv[4] || 'dodge', +(process.argv[5] || 20));
})();

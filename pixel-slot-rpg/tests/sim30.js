// R30.1 early-game sim: 4 save presets x 2 bots, fixed steps as fast as the CPU allows.
//   presets: fresh (new save) · mid (운명검 3, 생명 4, 수호 2, 릴 1) · hero7 (mid + 7 worn 영웅 +5) · legend7 (운명검 4, 생명 6, 수호 3, 릴 2 + 7 worn 전설 +10)
//   bots: walk = the R27 sim27 player (walks to the nearest foe, steps away, dashes only when one is on top — it barely dashes)
//         dash = the same, plus a strike dash at the nearest foe whenever the blade charge is full (mixes basic hits and strikes)
// Per run: wave reached, first hit (s), waves 1..4 time (s, until wave 5 starts), HP% entering the last wave reached, dead.
// Usage: node tests/sim30.js [runsPerCell=40] [presets=fresh,mid,hero7,legend7] [bots=walk,dash] [maxS=900] [index.html]
// As a module: require('./sim30').run({ runs, presets, bots, maxS, idx }) -> { cells, errs }
const { chromium } = require('playwright');
const path = require('path');

const PRESET = {
  fresh: '',
  mid: 'm.blade = 3; m.life = 4; m.ward = 2; m.symc = 1;',
  hero7: 'm.blade = 3; m.life = 4; m.ward = 2; m.symc = 1; for (let s = 0; s < 7; s++) { const it = F.gearMake(3, s); it.e = 5; F.invAdd(it); F.gearWear(it.u); }',
  legend7: 'm.blade = 4; m.life = 6; m.ward = 3; m.symc = 2; for (let s = 0; s < 7; s++) { const it = F.gearMake(4, s); it.e = 10; F.invAdd(it); F.gearWear(it.u); }',
};
const RUN = (preset, bot, maxS) => `(async () => {
  const F = window.__ff, G = F.G, H = F.H, I = F.input, t = F.tune;
  localStorage.clear(); F.reloadMeta(); F.legacy(false); F.curseForce('none');
  const m = F.meta(); m.tutDone = true; m.explOff = true;
  ${preset === 'fresh' ? '' : 'm.stats.runs = 30;'}   // a fresh save has played no run
  ${PRESET[preset]}
  F.CLS.testAuto = true; F.start(true); F.setAutoSpin(true);
  I.bot = true; I.bx = 0; I.by = 0;
  const rush = !!G.rush, dashBot = '${bot}' === 'dash';
  let dashes = 0;
  const tick = () => {
    if (G.piece) F.placePiece(-1, false);
    if (G.pick) F.fatePick(H.hp < H.mhp * 0.4 ? 2 : 0, false);
    if (G.state === 9 && G.ev && !G.ev.done && G.ev.rt <= 0 && G.ev.t > 0.6) F.eventChoose(G.ev.id === 'fork' ? (H.hp < H.mhp * 0.5 ? 1 : 0) : G.ev.id === 'altar' ? 2 : (G.ev.spins ? 9 : 0), false);
    if (F.EXPL.cur) F.explClose(); F.tfSkip();
    if (G.state === 7 && G.dec && F.doDescend) F.doDescend();
    if (G.state !== 1) return;
    let nx = 0, ny = 0, ne = null, nd = 1e9;
    for (const e of F.ENEMIES) { if (!e.on || e.st === 4) continue; const dx = H.x - e.x, dy = H.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < nd) { nd = d; ne = e; } if (d < 22) { nx += dx / d / d; ny += dy / d / d; } }
    if (!nx && !ny && ne && nd > 18) { nx = (ne.x - H.x) / nd; ny = (ne.y - H.y) / nd; }
    if (!nx && !ny && G.travel) { const g = F.routeGoal(); if (g) { nx = g.x - H.x; ny = g.y - H.y; } }
    const l = Math.hypot(nx, ny); I.bx = I.mx = l ? nx / l : 0; I.by = I.my = l ? ny / l : 0;
    if (nd < 12 && H.dashCd <= 0) { F.tryDash(); dashes++; }
    else if (dashBot && ne && nd < 40 && H.dashT <= 0 && G.edge >= t('edgeMax()') - 1e-6) { t('tryDash(' + ((ne.x - H.x) / nd).toFixed(3) + ',' + ((ne.y - H.y) / nd).toFixed(3) + ')'); dashes++; }
  };
  let s = 0, wv = t('waveNo()'), w0 = wv, hpIn = Math.round(H.hp / H.mhp * 100), firstHit = -1, w4t = -1, lastHp = H.hp;
  while (s < ${maxS}) {
    for (let k = 0; k < 60; k++) {
      if (k % 2 === 0) tick();
      F.update(F.STEP); s += F.STEP;
      if (H.hp < lastHp - 1e-6 && firstHit < 0) firstHit = s; lastHp = H.hp;
      const wn = t('waveNo()'); if (wn > wv) { hpIn = Math.round(H.hp / H.mhp * 100); wv = wn; if (w4t < 0 && wn >= 5) w4t = s; }
      if (G.state === 3) break;
    }
    if (G.state === 3) break;
    await new Promise(r => setTimeout(r, 0));
  }
  I.bot = false;
  return { wave: t('waveNo()'), t: Math.round(s), dead: G.state === 3, endHp: hpIn, firstHit: Math.round(firstHit * 10) / 10, w4t: Math.round(w4t * 10) / 10, rush, rushN: G.rushN | 0, dashes, strikes: G.stats.strikes | 0 };
})()`;

async function batch(browser, idx, jobs) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await require('./_pre')(page, { curse: 'none', legacy: false });
  await page.goto(idx); await page.waitForFunction(() => window.__ff && window.__ff.META);
  const out = [];
  for (const j of jobs) out.push(Object.assign({ preset: j.preset, bot: j.bot }, await page.evaluate(RUN(j.preset, j.bot, j.maxS))));
  await page.close();
  return { out, errs };
}
async function run(o) {
  const idx = 'file://' + path.resolve(o.idx || path.resolve(__dirname, '..', 'index.html'));
  const jobs = [];
  for (const p of o.presets) for (const b of o.bots) for (let r = 0; r < o.runs; r++) jobs.push({ preset: p, bot: b, maxS: o.maxS });
  const P = o.pages || 4, parts = [...Array(P)].map(() => []);
  jobs.forEach((j, i) => parts[i % P].push(j));
  const browser = o.browser || await chromium.launch();
  const res = await Promise.all(parts.map(pt => batch(browser, idx, pt)));
  if (!o.browser) await browser.close();
  const all = [].concat(...res.map(r => r.out)), errs = [].concat(...res.map(r => r.errs));
  const cells = {};
  for (const p of o.presets) for (const b of o.bots) {
    const R = all.filter(x => x.preset === p && x.bot === b), avg = (f) => Math.round(R.reduce((a, x) => a + f(x), 0) / R.length * 10) / 10;
    const fh = R.filter(x => x.firstHit >= 0), w4 = R.filter(x => x.w4t >= 0);
    cells[p + '/' + b] = { n: R.length, wave: avg(x => x.wave), endHp: avg(x => x.endHp), firstHit: fh.length ? Math.round(fh.reduce((a, x) => a + x.firstHit, 0) / fh.length * 10) / 10 : -1, firstHitMax: fh.length ? Math.max(...fh.map(x => x.firstHit)) : -1,
      w4t: w4.length ? Math.round(w4.reduce((a, x) => a + x.w4t, 0) / w4.length * 10) / 10 : -1, dead: R.filter(x => x.dead).length, rush: R.filter(x => x.rush).length, dashes: avg(x => x.dashes), strikes: avg(x => x.strikes), t: avg(x => x.t) };
  }
  return { cells, errs, all };
}
module.exports = { run };
if (require.main === module) {
  const a = process.argv;
  run({ runs: +a[2] || 40, presets: (a[3] || 'fresh,mid,hero7,legend7').split(','), bots: (a[4] || 'walk,dash').split(','), maxS: +a[5] || 900, idx: a[6] }).then(r => {
    for (const k in r.cells) console.log('CELL ' + k + ' ' + JSON.stringify(r.cells[k]));
    if (process.env.SIM30_OUT) require('fs').writeFileSync(process.env.SIM30_OUT, JSON.stringify(r));
    console.log('errors ' + r.errs.length + ' ' + r.errs.slice(0, 2).join(' | '));
  });
}

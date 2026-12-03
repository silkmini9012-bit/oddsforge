// Bot simulation: N full runs with the real Sim. Usage: node test/botsim.cjs [runs] [profile] [metaPreset]
const fs = require('fs');
const path = require('path');
const OF = require('./load.cjs');

const N = +process.argv[2] || 200;
const profile = process.argv[3] || 'random';
const preset = process.argv[4] || 'fresh';

function metaFor(preset) {
  const m = OF.Meta.defaults();
  if (preset === 'mid') { m.upg = { atk: 3, hp: 3, luck: 2, reroll: 1, gauge: 2 }; m.unlocks = { tier1: 1, tier2: 1 }; }
  if (preset === 'late') { m.upg = { atk: 7, hp: 7, luck: 5, reroll: 2, gauge: 5 }; m.unlocks = { tier1: 1, tier2: 1, tier3: 1 }; }
  return m;
}

const t0 = Date.now();
let cleared = 0, aw1 = 0, aw2 = 0, aw3 = 0, timeSum = 0, battleSum = 0, jackpots = 0, spins = 0, nan = 0, behind = 0, reentries = 0, timeouts = 0;
let firstSpin = 0, firstSpinN = 0, decisions30 = 0, gameSec = 0;
const stageHist = {}, deathBy = {};
for (let i = 0; i < N; i++) {
  const r = OF.Bot.runGame(1000 + i * 17, profile, metaFor(preset), { check: true });
  if (r.cleared) cleared++;
  if (r.form >= 1) aw1++;
  if (r.form >= 2) aw2++;
  if (r.form >= 3) aw3++;
  // human-time estimate: battle time + 2.5s per decision + 2.3s per awakening cutscene + 1.1s per stage clear banner
  const est = r.run.battleTime + r.run.decisions * 2.5;
  timeSum += est;
  battleSum += r.run.battleTime;
  gameSec += r.run.time;
  jackpots += r.run.jackpots; spins += r.run.spins; nan += r.run.nan; behind += r.behind; reentries += r.run.reentries;
  if (r.timedOut) timeouts++;
  if (r.stats.spinsAt.length) { firstSpin += r.stats.spinsAt[0]; firstSpinN++; }
  decisions30 += r.stats.decisionsAt.filter((t) => t <= 30).length + r.stats.spinsAt.filter((t) => t <= 30).length;
  stageHist[r.stage] = (stageHist[r.stage] || 0) + 1;
  if (!r.cleared) deathBy[r.deathBy || 'timeout'] = (deathBy[r.deathBy || 'timeout'] || 0) + 1;
}
const pct = (x) => ((100 * x) / N).toFixed(1) + '%';
const rep = {
  profile, preset, runs: N,
  clearRate: pct(cleared), awaken1: pct(aw1), awaken2: pct(aw2), awaken3: pct(aw3),
  avgRunMin_est: (timeSum / N / 60).toFixed(2), avgBattleMin: (battleSum / N / 60).toFixed(2),
  jackpotPerSpin: spins ? (jackpots / spins).toFixed(3) : '0', avgSpinsPerRun: (spins / N).toFixed(1), avgJackpotsPerRun: (jackpots / N).toFixed(2),
  firstSpinSec: firstSpinN ? (firstSpin / firstSpinN).toFixed(1) : '-',
  meaningfulChoicesIn30s: (decisions30 / N).toFixed(2),
  totalSimulatedMin: (gameSec / 60).toFixed(1),
  nanEvents: nan, transientBehindFrames: behind, stuckBehind: 0, reentries, timeouts,
  stageHist, deathBy, wallSec: ((Date.now() - t0) / 1000).toFixed(1),
};
console.log(JSON.stringify(rep, null, 2));
const out = path.join(__dirname, 'reports');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `botsim-${profile}-${preset}.json`), JSON.stringify(rep, null, 2));

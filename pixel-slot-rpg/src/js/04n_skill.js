/* ================================================================
   R20: growth that is not a number. (docs/R20_GROWTH.md)
   A) 간발 회피 — a lone dash that started at most PERF_WIN s before an enemy blow it then covers = "간발!":
      0.4 s slow motion, the next swing is a strike, slot gauge +25. Chained dashes have no cover, so no 간발.
   B) 문양 조합 — three different symbols (no blank) are one of ten named combos (COMBOS, 04b). The three singles
      still fire; the combo is a bonus at the level of its weakest symbol. The first sighting ever = "새 조합 발견!"
      and a codex entry (silhouette + one hint symbol until then).
   C) 실력 기록 — 간발, clean rooms (no damage taken), combos found: shown at the run's end against your best.
   ================================================================ */
const PERF_WIN = 0.2, PERF_CD = 1, PERF_GAUGE = 25;
function perfReset() { G.skill = null; G.perfCd = 0; G.perfN = 0; G.cleanN = 0; G.comboNew = 0; G.comboN = 0; G.critBuffT = 0; G.waveHit0 = 0; }
// called by hurtHero when a blow is blocked: was it blocked by a fresh lone dash?
function perfCheck(src, bolt) {
  if (!(src && src.def) && !bolt) return false;
  if (H.dashInv === false || G.time - H.lastDash > PERF_WIN || (G.perfCd || 0) > 0) return false;
  G.perfCd = PERF_CD; G.perfN = (G.perfN | 0) + 1; G.stats.perfect = (G.stats.perfect | 0) + 1;
  G.slowT = Math.max(G.slowT, 0.4); H.strikeT = Math.max(H.strikeT, 0.6); H.atkCd = Math.min(H.atkCd, 0);
  gaugeAdd(PERF_GAUGE);
  numS(H.x, H.y - 30, '간발!', 'y');
  ring(H.x, H.y - 6, 4, 34, 0.3, C.YL, 0); flash(C.CR, 0.15); sfx('variant');
  explain('perfect');
  return true;
}
function perfTick(dt) {
  if (G.perfCd > 0) G.perfCd -= dt;
  if (G.critBuffT > 0) G.critBuffT -= dt;
}
function comboCrit() { return G.critBuffT > 0 ? 0.25 : 0; }
// clean rooms: no damage taken from the wave's start to its end
function cleanStart() { G.waveHit0 = G.hitN | 0; }
function cleanEnd() { if ((G.hitN | 0) === (G.waveHit0 | 0)) G.cleanN = (G.cleanN | 0) + 1; }

/* ---------------- B) combos ---------------- */
function comboOf(r) {
  const a = r[0], b = r[1], c = r[2];
  if (a === b || b === c || a === c || a > 4 || b > 4 || c > 4) return -1;
  const k = [a, b, c].sort().join('');
  for (let i = 0; i < COMBOS.length; i++) if (COMBOS[i].k === k) return i;
  return -1;
}
function comboLv(i) { const s = COMBOS[i].s; return Math.min(symLv(s[0]), symLv(s[1]), symLv(s[2])); }
function comboEffect(i) {
  const lv = comboLv(i);
  if (i === 0) { for (let j = 0; j < ENEMIES.length; j++) { const e = ENEMIES[j]; if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue; const dx = e.x - H.x, dy = e.y - H.y; if (dx * dx + dy * dy < 60 * 60) e.stunT = Math.max(e.stunT || 0, 1 + 0.25 * lv); } ring(H.x, H.y - 6, 4, 60, 0.4, C.B3, 0); }
  else if (i === 1) { H.strikeT = Math.max(H.strikeT, 1.5); H.atkCd = Math.min(H.atkCd, 0); H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * 0.04 * lv); }
  else if (i === 2) gaugeAdd(20 + 10 * lv);
  else if (i === 3) summonMinions(1 + Math.ceil(lv / 2), 8);
  else if (i === 4) G.healKillT = Math.max(G.healKillT || 0, 2 + lv);
  else if (i === 5) G.critBuffT = Math.max(G.critBuffT, 3 + lv);
  else if (i === 6) healHero(H.mhp * (0.03 + 0.015 * lv), true);
  else if (i === 7) { H.iT = Math.max(H.iT, 0.6 + 0.15 * lv); H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * 0.05 * lv); }
  else if (i === 8) addMult(0.5 + 0.25 * lv);
  else { SLOT.bank = Math.min(5, SLOT.bank + 1 + Math.floor(lv / 2)); checkBank(); }
}
// the all-different branch of applySpin: returns the combo index or -1
function comboSpin(r) {
  const i = comboOf(r); if (i < 0) return -1;
  G.comboN = (G.comboN | 0) + 1; G.stats.combos = (G.stats.combos | 0) + 1;
  DSRC = 1; comboEffect(i); DSRC = 2;
  const key = 'combo_' + i;
  if (!codexHas(key)) {
    codexAdd(key, COMBOS[i].n); G.comboNew = (G.comboNew | 0) + 1;
    banner('새 조합 발견!', 'y', COMBOS[i].n + ' · ' + COMBOS[i].d, 'w', 1.6, 'icon_star', 3); sfx('rare');
    explain('combo');
  }
  return i;
}
function combosFound() { let n = 0; for (let i = 0; i < COMBOS.length; i++) if (codexHas('combo_' + i)) n++; return n; }

/* ---------------- C) the skill record (run end) ---------------- */
// returns rows {k, v, best, nb (new best)} and saves the bests
function skillRecord() {
  const S = MS.stats; const rows = [];
  const add = function (k, v, key) { const b = S[key] | 0, nb = v > b && v > 0; if (nb) S[key] = v; rows.push({ k: k, v: v, best: Math.max(b, v), nb: nb }); };
  add('간발 회피', G.perfN | 0, 'bestPerf');
  add('무피격 방', G.cleanN | 0, 'bestClean');
  rows.push({ k: '문양 조합', v: combosFound(), best: COMBOS.length, nb: (G.comboNew | 0) > 0, total: true });
  add('합동 일격', MIND.callHits | 0, 'bestJoint');   // R21
  rows.push({ k: '비밀 발견', v: secretsFound(), best: SECRETS.length, nb: SEC.found.some(function (id) { return SEC.n[id] > 0 && G.secNew && G.secNew[id]; }), total: true });
  return rows;
}

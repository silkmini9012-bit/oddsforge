/* =========================================================================
   R30.1 초반 압살: three structures, no new controls (taps on the sortie chips only). BAL27 / R29.5 numbers untouched.
   1) 출발 층 — the sortie chip cycles 1 -> ... -> (deepest - 1) floor; 2+ needs a tyrant kill. A run started on floor f
      begins at wave 7 of that floor (its depthHp / depthDmg), in the wave-7 room, the keeper already reunited.
      Souls bank x(1 + 0.1 x floor) and gear grade +(floor - 1) come from G.depth as before.
   2) 돌파 구간 — floor-1 start and metaPower x gearDmg (x the worn gear's attack) at least RUSH_K x the wave's baseline
      (a fresh save's power x waveHpM(w)): waves 1..4 run as one stretch — the same enemies at RUSH_SPD x the spawn rate,
      no breather between waves; rewards and 숙련 unchanged.
   3) 심연 등급 0..20 (after the first tyrant): per grade enemy HP +8% / damage +5%; at 5 / 10 / 15 / 20 one rule each
      (정예 +1 / 폭군 격노 30초 / 샘 회복 절반 / 숙적 확정); souls and 강화석 +6% per grade, gear grade +1 per 10 grades.
      The best grade cleared (the tyrant falls) is kept per class: MS.ascBest[cls] (its title shows on the sortie tab).
   Save: MS.startFloor, MS.asc, MS.ascBest only (fields added).
   ========================================================================= */
const ASC_MAX = 20, ASC_HP = 0.08, ASC_DMG = 0.05, ASC_REW = 0.06, SF_WAVE = 7, RUSH_K = 2, RUSH_SPD = 1.8, RUSH_LAST = 4;
const ASC_RULES = [[5, '정예 하나 더'], [10, '폭군 격노 30초'], [15, '샘 회복 절반'], [20, '숙적 확정']];
const RUSH_P0 = 100;   // metaPowerOf() of a fresh save (blade 1, nothing else): the baseline's wave-1 value
function r30On() { return !R27.legacy && !G.daily && !TUT.on; }
function bossKillsN() { return (MS.prog && MS.prog.bossKills) | 0; }
// ---- 1) start floor
function sfMax() { return Math.max(1, (MS.stats.deepest | 0) - 1); }
function sfOpen() { return bossKillsN() >= 1 && sfMax() >= 2; }
function sfPick() { const f = MS.startFloor | 0; return sfOpen() && f >= 2 && f <= sfMax() ? f : 1; }
function sfCycle() {
  if (!sfOpen()) { toast(bossKillsN() ? '3층에 닿으면 2층부터 출발할 수 있습니다' : '폭군을 쓰러뜨리면 열립니다', 'd'); sfx('miss'); return false; }
  const f = sfPick(); MS.startFloor = f >= sfMax() ? 1 : f + 1;
  saveMeta(); sfx('tick'); uiDirty(); return true;
}
// ---- 3) ascension
function ascOpen() { return bossKillsN() >= 1; }
function ascPick() { return ascOpen() ? clamp(MS.asc | 0, 0, ASC_MAX) : 0; }
function ascCycle() {
  if (!ascOpen()) { toast('첫 폭군을 쓰러뜨리면 심연 등급이 열립니다', 'd'); sfx('miss'); return false; }
  MS.asc = (ascPick() + 1) % (ASC_MAX + 1);
  saveMeta(); sfx('tick'); uiDirty(); return true;
}
function ascNow() { return G.asc | 0; }
function ascRule(lv) { return ascNow() >= lv; }
function ascHpMul() { return 1 + ASC_HP * ascNow(); }
function ascDmgMul() { return 1 + ASC_DMG * ascNow(); }
function ascRew() { return 1 + ASC_REW * ascNow(); }
function ascGearShift() { return Math.floor(ascNow() / 10); }
function ascBestOf(cls) { return (MS.ascBest && MS.ascBest[cls]) | 0; }
function ascBestAll() { let b = 0; if (MS.ascBest) for (const k in MS.ascBest) b = Math.max(b, MS.ascBest[k] | 0); return b; }
function ascTitle(n) { return n > 0 ? '심연 ' + n + '등급 정복자' : ''; }
function ascRuleList(a) { return ASC_RULES.filter(function (r) { return a >= r[0]; }).map(function (r) { return r[1]; }); }
function bossEnrageT() { return ascRule(10) ? 30 : BOSS_ENRAGE_T; }
// the tyrant fell on this grade: the class record (and its title)
function ascOnBoss() {
  const a = ascNow(); if (!a) return;
  if (!MS.ascBest) MS.ascBest = {};
  if (a > ascBestOf(H.cls)) { MS.ascBest[H.cls] = a; G.ascRec = a; voxLater('asc_rec', { n: a }, 'wow', 12, 2.5); banner('심연 등급 기록', 'y', CLASSES[H.cls].title + ' · ' + ascTitle(a), 'w', 1.8, 'icon_star', 3); saveMeta(); }
}
// ---- 2) the rush
function rushPow() { return metaPower() * gearDmg() * gAtk(); }
function rushBase(w) { return RUSH_P0 * waveHpM(w); }
function rushOk(w) { return r30On() && (G.sf | 0) <= 1 && (G.depth || 1) === 1 && w >= 1 && w <= RUSH_LAST && rushPow() >= RUSH_K * rushBase(w); }
// startWave hook: the stretch holds while every wave of it passes the check; it ends after wave 4 (or the first wave that fails)
function r30Wave(w) {
  const was = !!G.rush;
  G.rush = w <= RUSH_LAST && (w === 1 || was) && rushOk(w);
  if (G.rush && !was) { G.rushN = (G.rushN | 0) + 1; G.rushT0 = G.time; G.rushMsg = '돌파 · 약한 적은 빨리 지나갑니다'; banner('돌파', 'y', '약한 적은 빨리 지나갑니다', 'w', 1.6, 'icon_kills', 3); voxLater('rush_break', null, 'cheer', 8, 1.2); }
  if (was && !G.rush) G.rushEnd = { w: w, t: G.time };
  // 심연 등급 5: one more elite in every room fight from wave 3
  if (ascRule(5) && w >= 3 && !WAVES[w - 1].boss) { const q = G.queue[G.qLen++]; q.t = Math.random() < 0.5 ? T_ELITE_A : T_ELITE_B; edgePoint(q); q.vr = 0; }
}
function rushRate() { return G.rush ? RUSH_SPD : 1; }
// ---- run start (end of resetRun): the grade and the start floor of this run
function r30RunStart() {
  G.sf = 1; G.asc = 0; G.ascRec = 0;              // G.rush: already decided by startWave(1) (metaResetRun cleared it)
  if (!r30On()) { G.rush = false; return; }
  G.asc = ascPick();
  const f = sfPick();
  if (G.asc >= 20 && f === 1) nemPlace();          // 숙적 확정 on the first floor too
  if (f > 1) {
    G.sf = f; G.depth = f; G.rush = false;
    for (let i = VOX.q.length - 1; i >= 0; i--) if (VOX.q[i].k === 'rush_break') VOX.q.splice(i, 1);
    clearPool(ENEMIES); clearPool(PROJ); clearPool(ORBS);
    nemPlace();                                     // this floor's nemeses (placed for floor 1 by worldReset)
    const zs = RT.rooms.filter(function (r) { return r.kind === 'zone' && r.tier === TIER_OF[SF_WAVE]; });
    const z = zs[rndi(0, zs.length - 1)];
    for (const r of RT.rooms) if (r.tier < z.tier) r.seen = r.visited = true;
    for (const c of RT.cors) if (RT.rooms[c.to].tier <= z.tier && c.to !== z.id) c.shut = true;
    H.x = Math.round(z.cx); H.y = Math.round(z.wy1 - 34); RT.cur = z.id;
    G.wave = SF_WAVE - 1; enterRoom(z); camSnap();
    // the keeper: already reunited (no cage on a deep start)
    const cage = OBJ.find(function (o) { return o.k === 'cage'; }); if (cage) OBJ.splice(OBJ.indexOf(cage), 1);
    if (KEEP.st !== 'joined') keeperJoin(true, 'reunion');
    if (COMP.on) { COMP.x = H.x - 14; COMP.y = H.y + 4; }
    banner('심연 ' + f + '층 출발', 'r', waveNo() + ' 웨이브부터 · 영혼 ×' + (1 + 0.1 * f).toFixed(1), 'w', 2, 'icon_kills');
    voxLater('start_floor', { f: f }, 'cheer', 10, 2);
  }
  if (G.asc > 0) {
    voxLater('asc_start', { n: G.asc }, 'worry', 30, f > 1 ? 5 : 2);
    const R = ascRuleList(G.asc); if (R.length) voxLater('asc_rule', { m: R[R.length - 1] }, 'worry', 40, f > 1 ? 9 : 6);
  }
}
// bank: souls x the grade (stones from this run's melted gear too)
function ascBankSouls(kept) { return ascNow() ? Math.round(kept * ascRew()) : kept; }
function ascBankStones(before) { const d = (MS.stone | 0) - (before | 0); if (ascNow() && d > 0) MS.stone += Math.round(d * (ascRew() - 1)); }
// the sortie tab: two chips (tap = next value)
function sortieChips() {
  if (!ascOpen()) return '';                       // both chips appear with the first tyrant kill (a new save sees the tab as before)
  const f = sfPick(), a = ascPick(), so = sfOpen(), ao = true, all = ascBestAll();
  let h = '<div class="srt">';
  h += '<button class="chip2' + (so ? '' : ' lk') + '" data-a="sfc"><span class="cap">출발 층</span><b class="num">' + f + '층</b><small>' + (so ? (f > 1 ? SF_WAVE + '웨이브부터 · 동료 함께' : '처음부터') : '3층에 닿으면 열림') + '</small></button>';
  if (ao) h += '<button class="chip2 asc' + (a ? ' on' : '') + '" data-a="ascc"><span class="cap">심연 등급</span><b class="num">' + a + '등급</b><small>' + (a ? '적 체력 +' + Math.round(ASC_HP * a * 100) + '% · 보상 +' + Math.round(ASC_REW * a * 100) + '%' : '보통') + '</small></button>';
  h += '</div>';
  if (ao && (a >= 5 || all > 0)) h += '<div class="srtr">' + (a >= 5 ? '규칙 · ' + ascRuleList(a).join(' · ') : '') + (all > 0 ? (a >= 5 ? '<br>' : '') + '최고 · «' + ascTitle(all) + '»' : '') + '</div>';
  return h;
}

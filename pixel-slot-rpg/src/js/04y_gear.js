/* ================================================================
   R27: permanent gear. 7 slots × 6 grades × 8 bases = 336 named items (GEAR_CAT), each drop rolls its main stat,
   sub stats (by grade) and, from 희귀 up, a skill. Kept in MS.inv, worn in MS.eq. Enhance +0..+15 with 강화석 + 영혼
   (falling success rates; from +10 a failure drops one level). Dismantle -> 강화석. Sets (영웅+): 2 / 4 pieces.
   Where it comes from: elites, the tyrant, golden goblins, field chests, the run's end. Rare and slow by design.
   R27.legacy = true (tests of older rounds): no gear, no skills, the R26 balance — everything returns its neutral value.
   ================================================================ */
const R27 = { legacy: false };
// ---- balance (R27: a weaker start, slower growth). legacy restores the R26 numbers ----
const BAL27 = { hp: 0.75, life: 12, atk: 0.7, slot: 0.74, cost: 2, ward: 0.95, ore: 1.5 };
const BAL_OLD = { hp: 1, life: 20, atk: 1, slot: 1, cost: 1, ward: 0.92, ore: 1 };
function bal() { return R27.legacy ? BAL_OLD : BAL27; }

const GSLOTS = [
  { id: 'wpn', n: '무기', main: 'atk', mv: [3, 6, 10, 15, 22, 32] },
  { id: 'helm', n: '투구', main: 'hp', mv: [6, 12, 20, 32, 48, 72] },
  { id: 'armor', n: '갑옷', main: 'dr', mv: [2, 3, 4.5, 6.5, 8.5, 11] },
  { id: 'glove', n: '장갑', main: 'aspd', mv: [2, 4, 6, 9, 12, 16] },
  { id: 'boots', n: '신발', main: 'spd', mv: [2, 4, 6, 8, 10, 13] },
  { id: 'ring', n: '반지', main: 'crit', mv: [1, 2, 3, 4.5, 6.5, 9] },
  { id: 'neck', n: '목걸이', main: 'slot', mv: [3, 5, 8, 12, 17, 24] },
  // R30: five more slots (appended, so the 336 old catalog indices never move). Elites, the tyrant and chests only.
  { id: 'off', n: '보조무기', main: 'atk', mv: [2, 4, 6.5, 10, 14, 20], nw: 1 },
  { id: 'ear', n: '귀걸이', main: 'critD', mv: [4, 8, 13, 19, 27, 38], nw: 1 },
  { id: 'cape', n: '망토', main: 'eva', mv: [1, 2, 3, 4.5, 6, 8], nw: 1 },
  { id: 'belt', n: '벨트', main: 'hpP', mv: [2, 4, 6, 9, 12, 16], nw: 1 },
  { id: 'ring2', n: '반지 둘째', main: 'crit', mv: [0.8, 1.6, 2.5, 3.8, 5.5, 7.5], nw: 1 },
];
const GSLOT_OLD = 7;   // R30: the R27 slots (the run's end, golden goblins and the old tests only roll these)
const GSLOT_IDX = {}; GSLOTS.forEach(function (s, i) { GSLOT_IDX[s.id] = i; });
const GPRE = [
  ['낡은', '녹슨', '투박한', '헐거운', '갈라진', '무딘', '빛바랜', '허름한'],
  ['단단한', '강철', '숙련공의', '날렵한', '견고한', '정교한', '순례자의', '파수꾼의'],
  ['서리 맺힌', '불꽃 어린', '폭풍의', '달빛', '독니', '그림자', '바람결', '수정'],
  ['용사의', '기사단장의', '사냥왕의', '맹세의', '영웅왕의', '폭군 사냥꾼의', '심연 탐험가의', '성기사의'],
  ['고대 왕의', '별을 삼킨', '용의 숨결', '잊힌 신의', '천둥군주의', '영겁의', '피의 군주', '여명의'],
  ['운명을 벤', '세계수의', '시간을 묶은', '별이 잠든', '심연을 삼킨', '신살자의', '영원한 불꽃의', '창세의'],
];
const GNOUN = {
  wpn: ['단검', '장검', '대검', '도끼', '창', '낫', '철퇴', '쌍검'],
  helm: ['두건', '투구', '철모', '왕관', '가면', '머리띠', '뿔투구', '관'],
  armor: ['가죽옷', '사슬갑옷', '판금갑옷', '로브', '흉갑', '망토', '비늘갑옷', '전투복'],
  glove: ['장갑', '건틀릿', '손목대', '손싸개', '주먹보호대', '팔찌', '완갑', '손등갑'],
  boots: ['신발', '장화', '각반', '경갑화', '샌들', '발싸개', '철화', '질주화'],
  ring: ['반지', '인장 반지', '고리', '쌍가락지', '원환', '가락지', '문장 반지', '맹약의 고리'],
  neck: ['목걸이', '부적', '펜던트', '성표', '메달', '목장식', '호부', '염주'],
  off: ['방패', '단궁', '마도서', '수정구', '투척검', '원형 방패', '부채', '등불'],
  ear: ['귀걸이', '귀고리', '귀장식', '귀찌', '진주 귀걸이', '늘어진 귀걸이', '별 귀고리', '귓불 장식'],
  cape: ['외투', '어깨망토', '두루마기', '덧망토', '장포', '휘장', '긴 외투', '깃털 망토'],
  belt: ['허리띠', '벨트', '요대', '가죽띠', '사슬띠', '장식띠', '혁대', '전대'],
  ring2: ['둘째 반지', '손가락 고리', '은가락지', '봉인 반지', '쌍둥이 반지', '약지 반지', '새끼 반지', '언약 반지'],
};
// stat keys: name, unit, sub-stat value per grade [min..max at 일반, scaled by grade]
const GSTAT = {
  atk: { n: '공격력', u: '%', sub: 1.5 }, hp: { n: '최대 체력', u: '', sub: 5 }, hpP: { n: '최대 체력', u: '%', sub: 1.5 },
  dr: { n: '받는 피해 감소', u: '%', sub: 0.8 }, crit: { n: '치명타 확률', u: '%', sub: 0.8 }, critD: { n: '치명타 피해', u: '%', sub: 4 },
  aspd: { n: '공격 속도', u: '%', sub: 1.2 }, spd: { n: '이동 속도', u: '%', sub: 1 }, gauge: { n: '게이지 충전', u: '%', sub: 1.5 },
  soul: { n: '영혼 획득', u: '%', sub: 2 }, gold: { n: '금화 획득', u: '%', sub: 3 }, vamp: { n: '처치 시 회복', u: '', sub: 0.3 },
  dash: { n: '대시 피해', u: '%', sub: 3 }, slot: { n: '슬롯 피해', u: '%', sub: 1.5 }, boss: { n: '정예·폭군 피해', u: '%', sub: 2.5 },
  eva: { n: '회피', u: '%', sub: 0.6 },   // R30: the 망토's main stat (not a sub stat; capped at 40%)
};
const GSUB_KEYS = ['atk', 'hp', 'hpP', 'dr', 'crit', 'critD', 'aspd', 'spd', 'gauge', 'soul', 'gold', 'vamp', 'dash', 'slot', 'boss'];
const GSUB_N = [0, 1, 1, 2, 3, 4];
const GSUB_GM = [1, 1.5, 2.2, 3, 4, 5.5];          // sub-stat size by grade
// sets: 영웅+ items, base index % 4
const GSETS = [
  { n: '폭풍', b2: { aspd: 8 }, b4sk: ['thunder', 3], d2: '공격 속도 +8%', d4: '천둥 일격 3단계' },
  { n: '철벽', b2: { dr: 6 }, b4sk: ['guardian', 4], d2: '받는 피해 -6%', d4: '수호의 빛 4단계' },
  { n: '혈월', b2: { vamp: 2 }, b4sk: ['berserk', 4], d2: '처치 시 회복 +2', d4: '광전사 4단계' },
  { n: '성운', b2: { gauge: 10 }, b4sk: ['spinpow', 4], d2: '게이지 충전 +10%', d4: '운명 증폭 4단계' },
];
// the catalog: index = slot*48 + grade*8 + i
const GEAR_CAT = [];
for (let s = 0; s < GSLOTS.length; s++) for (let g = 0; g < 6; g++) for (let i = 0; i < 8; i++) {
  const S = GSLOTS[s];
  GEAR_CAT.push({ c: GEAR_CAT.length, s: s, sl: S.id, g: g, i: i, n: GPRE[g][i] + ' ' + GNOUN[S.id][i], mv: S.mv[g] * (0.92 + 0.02 * i), set: g >= 3 ? i % 4 : -1 });
}
const GEAR_N = GEAR_CAT.length;   // R30: 576 (12 slots × 6 grades × 8)
// drops: grade weights (shifted up by the source and the floor)
const GEAR_GP = [0.55, 0.28, 0.12, 0.04, 0.009, 0.001];
const GEAR_DROP = { elite: 0.18, boss: 1, gob: 0.25, chest: 0.05 };
const BOOK_DROP = { elite: 0.06, boss: 0.5, gob: 0.1, chest: 0.04 };
const INV_MAX = 80;
const ENH_MAX = 15;
const ENH_P = [1, 1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.33, 0.27, 0.2, 0.15, 0.1, 0.06];
const DIS_STONE = [1, 2, 5, 12, 30, 80];
function gearOn() { return !R27.legacy; }
function enhCost(it) { const n = it.e | 0; return { stone: Math.ceil((n + 1) * (it.g + 1) * 1.2), soul: Math.round(15 * Math.pow(n + 1, 1.5) * (1 + it.g * 0.6)) }; }
function rollGearGrade(shift) {
  let r = Math.random(), g = 0;
  const w = GEAR_GP.slice();
  for (let k = 0; k < (shift | 0); k++) { for (let j = 5; j > 0; j--) { const mv = w[j - 1] * 0.35; w[j] += mv; w[j - 1] -= mv; } }
  for (g = 0; g < 5; g++) { if (r < w[g]) break; r -= w[g]; }
  return g;
}
// one new item of grade g (a random slot unless given)
function gearMake(g, slot) {
  const s = slot === undefined ? rndi(0, GSLOT_OLD - 1) : slot, i = rndi(0, 7);
  const B = GEAR_CAT[s * 48 + g * 8 + i];
  const it = { u: 0, c: B.c, g: g, sl: B.sl, e: 0, m: +(0.9 + Math.random() * 0.2).toFixed(3), s: [], k: '', lk: false };
  const keys = GSUB_KEYS.filter(function (k) { return k !== GSLOTS[s].main; });
  for (let n = 0; n < GSUB_N[g]; n++) {
    const k = keys.splice(rndi(0, keys.length - 1), 1)[0];
    const v = GSTAT[k].sub * GSUB_GM[g] * (0.7 + Math.random() * 0.6);
    it.s.push([k, k === 'hp' ? Math.round(v) : +v.toFixed(1)]);
  }
  if (g >= 2) it.k = skRollFor(B.sl, g, i);
  return it;
}
function gearBase(it) { return GEAR_CAT[it.c]; }
function gearMain(it) { const B = gearBase(it); const v = B.mv * it.m * (1 + 0.06 * (it.e | 0)); return GSLOTS[B.s].main === 'hp' ? Math.round(v) : +v.toFixed(1); }
function gearName(it) { return gearBase(it).n + ((it.e | 0) ? ' +' + it.e : ''); }
function gearSkLv(it) { return it.k ? Math.min(5, Math.max(1, it.g - 1) + ((it.e | 0) >= 10 ? 1 : 0)) : 0; }
function gearScore(it) {   // one number to compare items (the bag sorts by it)
  let p = gearMain(it) * (GSLOTS[gearBase(it).s].main === 'hp' ? 0.25 : 1);
  for (const sv of it.s) p += sv[1] * (sv[0] === 'hp' ? 0.25 : 1) * 0.8;
  return Math.round((p + (it.k ? 6 * gearSkLv(it) : 0)) * 10) / 10;
}
/* ---------------- save ---------------- */
function gearMeta() {
  if (!Array.isArray(MS.inv)) MS.inv = [];
  if (!MS.eq || typeof MS.eq !== 'object') MS.eq = {};
  for (const S of GSLOTS) if (!(S.id in MS.eq)) MS.eq[S.id] = 0;
  MS.stone = MS.stone | 0; MS.uid = Math.max(1, MS.uid | 0);
  if (!MS.gearSeen || typeof MS.gearSeen !== 'object') MS.gearSeen = {};
  MS.inv = MS.inv.filter(function (it) { return it && GEAR_CAT[it.c]; });
  for (const k in MS.eq) if (MS.eq[k] && !MS.inv.some(function (it) { return it.u === MS.eq[k]; })) MS.eq[k] = 0;
  skMeta(); cls2Meta();
}
let GEAR_MELT = 0;   // R28: items the full bag melted (the result line counts the run's end)
function invAdd(it) {
  gearMeta();
  it.u = MS.uid++;
  MS.inv.push(it); MS.gearSeen[it.c] = 1;
  if (MS.inv.length > INV_MAX) {   // full: the weakest unworn, unlocked item is melted
    let wi = -1, ws = 1e9;
    MS.inv.forEach(function (x, i) { if (x.lk || gearWorn(x.u) || x === it) return; const sc = x.g * 100 + gearScore(x); if (sc < ws) { ws = sc; wi = i; } });
    if (wi >= 0) { MS.stone += DIS_STONE[MS.inv[wi].g]; MS.inv.splice(wi, 1); GEAR_MELT++; }
  }
  return it;
}
function gearWorn(u) { if (!MS.eq) return false; for (const k in MS.eq) if (MS.eq[k] === u) return k; return false; }
function invGet(u) { return (MS.inv || []).find(function (x) { return x.u === u; }) || null; }
function gearEquipped() { gearMeta(); const o = [], re = gearRunEqOn() ? G.runEq : null; for (const S of GSLOTS) { const it = (re && re[S.id]) || invGet(MS.eq[S.id]); if (it) o.push(it); } return o; }
// R30: in a run, a better drop is worn for the rest of the run (G.runEq; MS.eq is never touched; cleared at the run's end)
function gearRunEqOn() { return !!(typeof G !== 'undefined' && G.runEq && G.state !== ST_FORGE && G.state !== ST_TITLE); }
function gearWear(u) {
  const it = invGet(u); if (!it) return false;
  MS.eq[it.sl] = it.u; saveMeta(); gearCalc(); uiDirty(); sfx('buy');
  return true;
}
function gearTakeOff(sl) { if (!MS.eq || !MS.eq[sl]) return false; MS.eq[sl] = 0; saveMeta(); gearCalc(); uiDirty(); sfx('tick'); return true; }
function gearLock(u) { const it = invGet(u); if (!it) return false; it.lk = !it.lk; saveMeta(); uiDirty(); return it.lk; }
function gearDisStone(it) { let st = DIS_STONE[it.g]; for (let n = 0; n < (it.e | 0); n++) st += Math.floor(enhCostAt(it.g, n).stone / 2); return st; }
function gearDismantle(u, quiet) {
  const i = (MS.inv || []).findIndex(function (x) { return x.u === u; }); if (i < 0) return 0;
  const it = MS.inv[i]; if (it.lk || gearWorn(u)) { if (!quiet) toast(it.lk ? '잠긴 장비입니다' : '착용 중인 장비입니다', 'd'); return 0; }
  const st = gearDisStone(it);
  MS.inv.splice(i, 1); MS.stone += st;
  if (!quiet) { saveMeta(); toast('분해 · 강화석 +' + st, 'c', 'icon_gem'); sfx('tick'); uiDirty(); }
  return st;
}
function enhCostAt(g, n) { return enhCost({ g: g, e: n }); }
function gearDismantleLow(maxG) {   // 일괄 분해: unworn, unlocked, grade <= maxG
  let n = 0, st = 0;
  for (const it of (MS.inv || []).slice()) if (it.g <= maxG && !it.lk && !gearWorn(it.u)) { st += gearDismantle(it.u, true); n++; }
  if (n) { saveMeta(); toast(n + '개 분해 · 강화석 +' + st, 'c', 'icon_gem'); sfx('buy'); uiDirty(); } else toast('분해할 장비가 없습니다', 'd');
  return { n: n, st: st };
}
/* ---------------- R29: the 영웅 tab's helpers (compare, ▲ / 새, 추천 장착, 일괄 분해 plan, 강화 preview) ---------------- */
// what wearing `it` changes: every stat (the same gearCalc the game uses), set counts, active skill levels
function gearSnap() { gearCalc(); return { gs: Object.assign({}, GS), sk: Object.assign({}, GSK), sets: gearSets() }; }
function gearCompare(it) {
  gearMeta();
  const sl = it.sl, old = MS.eq[sl] | 0;
  const a = gearSnap();
  MS.eq[sl] = it.u; const b = gearSnap();
  MS.eq[sl] = old; gearCalc();
  const r = { stats: [], sets: [], sk: [], a: a, b: b };
  for (const k in GSTAT) { const d = Math.round((b.gs[k] - a.gs[k]) * 10) / 10; if (d) r.stats.push([k, d]); }
  for (let i = 0; i < 4; i++) if (a.sets[i] !== b.sets[i]) r.sets.push([i, a.sets[i], b.sets[i]]);
  const ids = {}; for (const id in a.sk) ids[id] = 1; for (const id in b.sk) ids[id] = 1;
  for (const id in ids) if ((a.sk[id] | 0) !== (b.sk[id] | 0)) r.sk.push([id, a.sk[id] | 0, b.sk[id] | 0]);
  return r;
}
// ▲: better (gearScore) than what is worn in its slot (or the slot is empty); never on a worn item
function gearIsUp(it) {
  if (!it || gearWorn(it.u)) return false;
  const cur = MS.eq && MS.eq[it.sl] ? invGet(MS.eq[it.sl]) : null;
  return !cur || gearScore(it) > gearScore(cur);
}
// 새: brought home by the last run (the same list the 출정 tab's camp_gear count reads)
function gearNewSet() { const o = {}; for (const L of (G.loot27Done || [])) if (L.t === 'gear' && L.it && L.it.u) o[L.it.u] = 1; return o; }
function gearIsNew(it) { return !!gearNewSet()[it.u] && !!invGet(it.u); }
// 추천 장착: per slot the best gearScore (locked or not); a swap that breaks a 2 / 4 set bonus is skipped
function gearRecommend(quiet) {
  gearMeta(); let n = 0; const changed = [];
  for (const S of GSLOTS) {
    const cur = invGet(MS.eq[S.id]);
    let best = null; for (const it of MS.inv) if (it.sl === S.id && (!best || gearScore(it) > gearScore(best))) best = it;
    if (!best || best === cur || (cur && gearScore(best) <= gearScore(cur))) continue;
    const s0 = gearSets(), old = MS.eq[S.id];
    MS.eq[S.id] = best.u;
    const s1 = gearSets(); let brk = false;
    for (let i = 0; i < 4; i++) if ((s0[i] >= 2 && s1[i] < 2) || (s0[i] >= 4 && s1[i] < 4)) brk = true;
    if (brk) { MS.eq[S.id] = old; continue; }
    n++; changed.push(S.id);
  }
  saveMeta(); gearCalc(); uiDirty();
  if (!quiet) { if (n) { toast('추천 장착 · ' + n + '칸 바뀜', 'y', 'icon_star'); sfx('buy'); } else { toast('이미 가장 좋은 장비를 입고 있습니다', 'd'); sfx('tick'); } }
  return { n: n, slots: changed };
}
// 일괄 분해: the plan the preview shows is the list that is dismantled
function gearDisPlan(maxG, exclUp) {
  const p = { list: [], st: 0, lk: 0, worn: 0, up: 0, maxG: maxG };
  for (const it of (MS.inv || [])) {
    if (it.g > maxG) continue;
    if (gearWorn(it.u)) { p.worn++; continue; }
    if (it.lk) { p.lk++; continue; }
    if (exclUp && gearIsUp(it)) { p.up++; continue; }
    p.list.push(it.u); p.st += gearDisStone(it);
  }
  return p;
}
function gearDisRun(maxG, exclUp) {
  const p = gearDisPlan(maxG, exclUp); let n = 0, st = 0;
  for (const u of p.list) { const s = gearDismantle(u, true); if (s) { n++; st += s; } }
  if (n) { saveMeta(); toast(n + '개 분해 · 강화석 +' + st, 'c', 'icon_gem'); sfx('buy'); uiDirty(); } else toast('분해할 장비가 없습니다', 'd');
  return { n: n, st: st, plan: p.list.length };
}
// 강화 preview: cost, what is short, success, main stat a -> b, the +10 warning
function enhInfo(it) {
  const n = it.e | 0; if (n >= ENH_MAX) return { max: true };
  const c = enhCost(it), ns = Math.max(0, c.stone - (MS.stone | 0)), nl = Math.max(0, c.soul - (MS.souls | 0));
  const B = gearBase(it), k = GSLOTS[B.s].main, nx = Object.assign({}, it, { e: n + 1 });
  return { cost: c, ns: ns, nl: nl, poor: ns > 0 || nl > 0, p: Math.round(ENH_P[n] * 100), k: k, a: gearMain(it), b: gearMain(nx), warn: n >= 10 };
}
// enhance: returns 'ok' | 'fail' | 'down' | 'max' | 'poor'
function gearEnhance(u, rnd01) {
  const it = invGet(u); if (!it) return '';
  const n = it.e | 0; if (n >= ENH_MAX) { toast('이미 최고 강화', 'd'); return 'max'; }
  const c = enhCost(it);
  if (MS.stone < c.stone || MS.souls < c.soul) { toast(MS.stone < c.stone ? '강화석 ' + (c.stone - MS.stone) + ' 부족' : '영혼 ' + (c.soul - MS.souls) + ' 부족', 'r'); sfx('miss'); return 'poor'; }
  MS.stone -= c.stone; MS.souls -= c.soul;
  const r = rnd01 === undefined ? Math.random() : rnd01;
  let res;
  if (r < ENH_P[n]) { it.e = n + 1; res = 'ok'; toast('강화 성공 · ' + gearName(it), 'y', 'icon_star'); sfx('rare'); }
  else if (n >= 10) { it.e = n - 1; res = 'down'; toast('강화 실패 · 단계 하락 +' + it.e, 'r'); sfx('miss'); }
  else { res = 'fail'; toast('강화 실패 · 단계 유지', 'd'); sfx('miss'); }
  MS.stats.enh = (MS.stats.enh | 0) + 1;
  if (res === 'ok') campSay(n >= 10 ? 'enh_big' : 'enh_ok', { n: it.e }, 'hero');   // R28: the keeper's bubble on the 영웅 tab
  else if (res === 'down') campSay('enh_down', { n: it.e }, 'hero');
  else campSay('enh_fail', null, 'hero');
  saveMeta(); gearCalc(); uiDirty();
  return res;
}
/* ---------------- stats: everything worn (+ skills + class) folded into one object ---------------- */
function gsZero() { const o = {}; for (const k in GSTAT) o[k] = 0; return o; }
let GS = gsZero();
let GSK = {};          // active skills this run: id -> level
function gearCalc() {
  GS = gsZero(); GSK = {};
  if (!gearOn() || typeof MS === 'undefined' || !MS) return GS;
  gearMeta();
  const sets = [0, 0, 0, 0];
  for (const it of gearEquipped()) {
    const B = gearBase(it);
    GS[GSLOTS[B.s].main] += gearMain(it);
    for (const sv of it.s) GS[sv[0]] += sv[1];
    if (it.k) skGrant(it.k, gearSkLv(it));
    if (B.set >= 0) sets[B.set]++;
  }
  sets.forEach(function (n, i) {
    const S = GSETS[i];
    if (n >= 2) for (const k in S.b2) GS[k] += S.b2[k];
    if (n >= 4) skGrant(S.b4sk[0], S.b4sk[1]);
  });
  skCalcLearned();
  cls2Calc();
  for (const id in GSK) { const D = SKILLS[id]; if (D && D.stat) D.stat(GSK[id], GS); }
  GS.dr = Math.min(GS.dr, 60); GS.crit = Math.min(GS.crit, 60); GS.eva = Math.min(GS.eva, 40);
  return GS;
}
function gearSets() { const sets = [0, 0, 0, 0]; for (const it of gearEquipped()) { const B = gearBase(it); if (B.set >= 0) sets[B.set]++; } return sets; }
// hooks (all neutral in legacy)
function gAtk() { return gearOn() ? (1 + GS.atk / 100) * skAtkMul() * lootMomMul() : 1; }
function gSlot() { return gearOn() ? 1 + GS.slot / 100 : 1; }
function gHp(base) { return gearOn() ? (base + GS.hp) * (1 + GS.hpP / 100) : base; }
function gTaken() { return gearOn() ? (1 - GS.dr / 100) * skTakenMul() : 1; }
function gCrit() { return gearOn() ? GS.crit / 100 : 0; }
function gCritX() { return 2 + (gearOn() ? GS.critD / 100 : 0); }
function gAspd() { return gearOn() ? Math.max(0.5, 1 + GS.aspd / 100 + skAspdAdd()) : 1; }
function gSpd() { return gearOn() ? 1 + GS.spd / 100 + skSpdAdd() : 1; }
function gGauge() { return gearOn() ? 1 + GS.gauge / 100 : 1; }
function gGold(n) { return gearOn() && n > 0 ? Math.round(n * (1 + GS.gold / 100)) : n; }
function gSoul() { return gearOn() ? 1 + GS.soul / 100 : 1; }
function gDash() { return gearOn() ? 1 + GS.dash / 100 : 1; }
function gFoe(e) { if (!gearOn()) return 1; let m = 1; if (e.def.boss || e.def.elite) m *= 1 + GS.boss / 100; return m * skFoeMul(e); }
function gearPower() {   // shown on the hero tab
  const g = GS; return Math.round(100 * (1 + g.atk / 100) * (1 + g.slot / 200) * (1 + g.crit / 100 * (1 + g.critD / 100)) * (1 + g.aspd / 200) * (1 + (g.hp / 100 + g.hpP / 100) / 2) / (1 - g.dr / 100) - 100);
}
/* ---------------- drops in a run ---------------- */
// src: 'elite' | 'boss' | 'gob' | 'chest' | 'end'
function gearDrop(src, x, y, force) {
  if (!gearOn() || TUT.on || G.daily) return null;
  if (!G.loot27) G.loot27 = [];
  const out = [];
  if (gearNewFirstDue(src)) force = true;   // R30: the first of the five new slots lands at waves 6..8
  if (force || Math.random() < (GEAR_DROP[src] || 0)) {
    const shift = (src === 'boss' ? 2 : src === 'elite' ? 1 : 0) + Math.max(0, (G.depth || 1) - 1) + ascGearShift();   // R30.1: +1 every 10 grades
    let g = rollGearGrade(shift); if (src === 'boss') g = Math.max(1, g);
    const it = gearMake(g, gearDropSlot(src));
    G.loot27.push({ t: 'gear', it: it, src: src });
    out.push(it);
    if (GSLOTS[GSLOT_IDX[it.sl]].nw) MS.gearNw1 = Math.max(MS.gearNw1 | 0, waveNo());
    if (x !== undefined) { ring(x, y, 4, 26, 0.4, GRADES[g].pc, 0); numS(x, y - 18, GSLOTS[GSLOT_IDX[it.sl]].n, GRADES[g].c); lootPillar(x, y, it); }
    lootTry(it);   // R30: better -> worn for this run; weaker -> 득템 기세
    if (g >= 2) { toast('장비 · ' + GRADES[g].n + ' ' + gearBase(it).n + '\n판 끝에 가방으로', GRADES[g].c, 'icon_gem', 2, 1.8); sayKey('gdrop_' + Math.min(5, g), { m: GSLOTS[GSLOT_IDX[it.sl]].n }, 'wow'); }   // R28   // R29: the toast says it is not worn now
  }
  if (Math.random() < (BOOK_DROP[src] || 0)) {
    const id = SK_IDS[rndi(0, SK_IDS.length - 1)];
    G.loot27.push({ t: 'book', id: id, src: src });
    toast('스킬서 · ' + SKILLS[id].n, 'c', 'icon_star', 2, 1.8);
    sayKey('gbook', { m: SKILLS[id].n }, 'cheer');   // R28
  }
  return out;
}
// the run's end: one item from wave 4, one more from wave 8, one per tyrant felled (kept even on a fall)
function gearRunEnd() {
  G.loot27 = G.loot27 || [];
  if (!gearOn() || G.daily) return [];
  const w = waveNo(), got = [];
  let n = (w >= 4 ? 1 : 0) + (w >= 8 ? 1 : 0);
  for (let k = 0; k < n; k++) { const it = gearMake(rollGearGrade(Math.floor(w / 12))); G.loot27.push({ t: 'gear', it: it, src: 'end' }); }
  if (w >= 6 && Math.random() < 0.25) G.loot27.push({ t: 'book', id: SK_IDS[rndi(0, SK_IDS.length - 1)] });
  const m0 = GEAR_MELT; G.campGearSaid = false;
  for (const L of G.loot27) {
    if (L.t === 'gear') { invAdd(L.it); got.push(L); }
    else if (L.t === 'book') { skBook(L.id); got.push(L); }
  }
  G.loot27Done = got; G.bagMelt = GEAR_MELT - m0; G.newSeen = false;   // R29: the 가방 dot until the bag is opened
  G.loot27 = []; G.runEq = null; G.lootMom = []; G.pills = [];   // R30
  return got;
}
// one line for the exit screen
function gearRunLine() {
  const L = G.loot27Done || []; if (!L.length) return '';
  const best = L.filter(function (x) { return x.t === 'gear'; }).sort(function (a, b) { return b.it.g - a.it.g; })[0];
  const bk = L.filter(function (x) { return x.t === 'book'; }).length;
  return '얻은 장비 ' + L.filter(function (x) { return x.t === 'gear'; }).length + '개' + (best ? ' · 최고 ' + GRADES[best.it.g].n + ' ' + gearBase(best.it).n : '') + (bk ? ' · 스킬서 ' + bk + '권' : '');
}
/* ---------------- item icons: R30 — the shared 16×16 pixel set (04x_icons.js), tinted by grade ---------------- */
function gearIcoURL(sl, g) { return pixURL(sl, GRADES[g].css); }
function gearIco(sl, g, sc) { const z = 16 * (sc || 2); return '<img class="gi" alt="" src="' + gearIcoURL(sl, g) + '" style="width:' + z + 'px;height:' + z + 'px">'; }

/* ================================================================
   R30: drops for the five new slots, the starter kit, the run's loot feel (pillar, temp wear, 득템 기세)
   ================================================================ */
const GEAR_NW_SRC = { elite: 1, boss: 1, chest: 1 };
function gearNwHave() { return !!(MS.gearNw1 | 0) || (MS.inv || []).some(function (it) { return GSLOTS[GSLOT_IDX[it.sl]].nw; }); }
// the first new-slot item: forced on an elite / tyrant / chest drop from wave 6 (waves 6..8 hold the first elite duo)
function gearNewFirstDue(src) { return !!GEAR_NW_SRC[src] && !gearNwHave() && waveNo() >= 6 && !(G.loot27 || []).some(function (L) { return L.t === 'gear' && GSLOTS[GSLOT_IDX[L.it.sl]].nw; }); }
// which slot a drop is for: gob / end -> the old 7; elite / boss / chest -> all 12 (new slots weighted 40% once wave 6 is reached, the first one forced)
function gearDropSlot(src) {
  if (!GEAR_NW_SRC[src] || waveNo() < 6) return rndi(0, GSLOT_OLD - 1);
  if (gearNewFirstDue(src) || Math.random() < 0.4) return rndi(GSLOT_OLD, GSLOTS.length - 1);
  return rndi(0, GSLOT_OLD - 1);
}
// the starter kit: 3 일반 pieces (무기 · 투구 · 갑옷), worn in empty slots. A new player on the first hub visit, or an older save once.
var GEAR_OLD_SAVE = GEAR_OLD_SAVE || false;   // var: loadMeta (04b) runs before this file
function gearStarter() {
  if (!gearOn() || typeof MS === 'undefined' || !MS || MS.st30) return 0;
  if (!(MS.stats && (MS.stats.runs | 0) === 0) && !GEAR_OLD_SAVE) return 0;
  gearMeta(); MS.st30 = 1; let n = 0;
  for (const sl of ['wpn', 'helm', 'armor']) {
    const it = invAdd(gearMake(0, GSLOT_IDX[sl])); it.st = 1; n++;
    if (!MS.eq[sl]) MS.eq[sl] = it.u;
  }
  saveMeta(); gearCalc();
  return n;
}
// the light pillar: height 40 + 12 × grade (art px), 1.2 s, 3 at most; the icon hops at its foot
const PILL_T = 1.2, PILL_MAX = 3;
function lootPillar(x, y, it) {
  if (!G.pills) G.pills = [];
  if (G.pills.length >= PILL_MAX) G.pills.shift();
  G.pills.push({ x: x, y: y, g: it.g, sl: it.sl, t: 0, h: 40 + 12 * it.g });
  sfx(['land', 'land', 'rare', 'hero', 'legend', 'myth'][it.g]);
}
function lootTick(dt) {
  if (G.pills && G.pills.length) { for (const p of G.pills) p.t += dt; G.pills = G.pills.filter(function (p) { return p.t < PILL_T; }); }
  if (G.lootMom && G.lootMom.length) G.lootMom = G.lootMom.filter(function (m) { return m.end > G.time; });
}
const PILL_IMG = {};
function pillImg(sl, g) { const k = sl + g; if (!PILL_IMG[k]) { const im = new Image(); im.src = gearIcoURL(sl, g); PILL_IMG[k] = im; } return PILL_IMG[k]; }
function drawPills() {
  if (!G.pills || !G.pills.length) return;
  for (const p of G.pills) {
    const u = p.t / PILL_T, x = Math.round(p.x + camX), y = Math.round(p.y + camY), a = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.6) / 0.4);
    const h = Math.round(p.h * Math.min(1, u * 5)), w = p.g >= 4 ? 4 : p.g >= 2 ? 3 : 2;
    v.globalAlpha = 0.35 * a; rectP(x - w - 2, y - h, w * 2 + 4, h, GRADES[p.g].pc);
    v.globalAlpha = 0.9 * a; rectP(x - (w >> 1), y - h, Math.max(1, w), h, C.CR); v.globalAlpha = 1;
    const im = pillImg(p.sl, p.g), hop = Math.round(Math.abs(Math.sin(u * Math.PI * 3)) * 8 * (1 - u));
    if (im.complete && im.width) { v.globalAlpha = Math.min(1, a * 1.5); v.drawImage(im, x - (im.width >> 1), y - im.height - 4 - hop); v.globalAlpha = 1; }
  }
}
// better than what is worn (the run's view of it) -> worn now, for this run only; weaker -> 득템 기세 (10 s, +4% × grade attack, 3 stacks)
function lootTry(it) {
  if (!gearOn() || typeof G === 'undefined') return '';
  const re = G.runEq || {}, cur = re[it.sl] || invGet(MS.eq && MS.eq[it.sl]);
  if (!cur || gearScore(it) > gearScore(cur)) {
    G.runEq = re; re[it.sl] = it; gearCalc();
    if (typeof toast === 'function') toast('임시 착용 · ' + gearBase(it).n + '\n이번 판 동안만', GRADES[it.g].c, 'icon_star', 2, 1.6);
    return 'wear';
  }
  if (!G.lootMom) G.lootMom = [];
  G.lootMom.push({ g: it.g, end: G.time + 10 }); if (G.lootMom.length > 3) G.lootMom.shift();
  if (typeof numS === 'function' && typeof H !== 'undefined') numS(H.x, H.y - 30, '득템 기세', 'y');
  return 'mom';
}
function lootMomMul() { let m = 0; if (typeof G === 'undefined' || !G.lootMom) return 1; for (const x of G.lootMom) if (x.end > G.time) m += 0.04 * Math.max(1, x.g); return 1 + m; }

/* ================================================================
   R26: one curse per run, told quietly (a 2.2 s toast, one HUD line, a glossary entry).
   Each curse has a rule (shown), a hidden use (not shown) and a flip (a goal; reaching it lifts the curse into a boon).
   Not in the tutorial or the forge. Kept across floors; cleared when the run ends or a new one starts.
   A run without a curse (curseForce('none')) plays exactly as R25: every hook returns its neutral value.
   ================================================================ */
const CURSE_DEF = {
  fearless: {
    n: '겁 없는 발', expl: 'curse_fearless',
    rule: '대시 무적 없음',
    dashMul: 1.8, killGauge: 12,                               // hidden: dash damage x1.8, +12 gauge per dash kill
    flipN: 8, flipDash: 1.5, flipIF: 0.10, flipHeal: 1,        // flip: 8 dash kills -> dash damage +50%, 0.10 s cover back, +1 HP per dash kill
  },
  greed: {
    n: '탐욕의 저주', expl: 'curse_greed',
    rule: '금화마다 체력 감소',
    hpCost: 0.004, floor: 0.3, goldMul: 1.5,                   // rule: -0.4% max HP per gold (min 1), never below 30%; gold +50%
    lowAtk: 1.3, soulP: 0.2,                                   // hidden: attack +30% at 30% HP or less; 20% chance of +1 soul per gold
    flipN: 40, flipHeal: 0.2, flipGold: 0.5,                   // flip: 40 golds at 30% HP or less -> heal 20% max HP, gold +50% more
  },
  overhand: {
    n: '과한 손', expl: 'curse_overhand',
    rule: '스핀 1개까지만',
    maxMom: 1, gaugeMul: 1.6, overSoul: 3,                     // rule: hold 1 spin; gauge +60%. hidden: each 100 gauge over the top = 3 souls
    flipN: 20, flipSouls: 50, flipGauge: 0.2,                  // flip: 20 spins this run -> souls +50, gauge +20% more
  },
};
const CURSE_IDS = ['fearless', 'greed', 'overhand'];
let CURSE_FORCE = null;                                        // debug / tests: an id or 'none'
function curseOn(id) { return !!(G.curse && G.curse.id === id); }
function curseDef() { return G.curse ? CURSE_DEF[G.curse.id] : null; }
// its own little random (the run's Math.random sequence stays exactly what it was)
let _crsSeed = (Date.now() ^ 0x5f3759df) >>> 0;
function curseRnd() { _crsSeed = (_crsSeed * 1664525 + 1013904223) >>> 0; return _crsSeed / 4294967296; }
// resetRun: pick one (never the last run's), tell it quietly
function curseStart() {
  G.curse = null;
  if (TUT.on) return null;
  let id = CURSE_FORCE;
  if (id === 'none') return null;
  if (!id || !CURSE_DEF[id]) {
    const pool = CURSE_IDS.filter(function (k) { return k !== MS.lastCurse; });
    id = pool[Math.floor(curseRnd() * pool.length) % pool.length];
  }
  const D = CURSE_DEF[id];
  G.curse = { id: id, n: D.n, rule: D.rule, cnt: 0, flipped: false, flipAt: -1, over: 0, fx: 0, said: 0 };
  MS.lastCurse = id; saveMeta();
  toast('저주 · ' + D.n + ' · ' + D.rule, 'p', 'icon_mom', 2, 2.2);
  G.curse.said++;
  explMark(D.expl);
  return G.curse;
}
function curseClear() { G.curse = null; }
function curseFlip(sub) {
  const C_ = G.curse; if (!C_ || C_.flipped) return;
  C_.flipped = true; C_.flipAt = G.ct;
  banner(C_.n + ' · 저주를 뒤집었다', 'y', sub, 'w', 1.4, 'icon_star', 3);
  cntAdd('curseflip', 1);
}

/* ---------------- hooks (neutral without a curse) ---------------- */
// fearless: the dash
function curseDashIF(chain) {
  if (!curseOn('fearless')) return chain ? 0 : DASH_IF;
  return !chain && G.curse.flipped ? CURSE_DEF.fearless.flipIF : 0;
}
function curseDashCover() { return !curseOn('fearless'); }      // false: being hit mid-dash lands
function curseDashMul() {
  if (!curseOn('fearless')) return 1;
  const D = CURSE_DEF.fearless; return D.dashMul * (G.curse.flipped ? D.flipDash : 1);
}
function curseDashKill() {
  if (!curseOn('fearless')) return;
  const D = CURSE_DEF.fearless, C_ = G.curse;
  C_.fx++; gaugeAdd(D.killGauge / GAUGE_K);
  if (C_.flipped) { H.hp = Math.min(H.mhp, H.hp + D.flipHeal); return; }
  C_.cnt++;
  if (C_.cnt >= D.flipN) curseFlip('대시 피해 +50% · 대시 무적 0.10초 · 대시 처치마다 체력 +1');
}
// greed: gold
function curseGold(n) {
  if (!curseOn('greed') || !(n > 0)) return n;
  const D = CURSE_DEF.greed, C_ = G.curse;
  const out = Math.round(n * (D.goldMul + (C_.flipped ? D.flipGold : 0)));
  const fl = H.mhp * D.floor;
  if (H.hp > fl && H.st !== H_DEAD) { H.hp = Math.max(fl, H.hp - Math.max(1, H.mhp * D.hpCost)); C_.fx++; }
  if (Math.random() < D.soulP) addSouls(1);
  if (!C_.flipped && H.hp <= fl + 1e-6) { C_.cnt++; if (C_.cnt >= D.flipN) { H.hp = Math.min(H.mhp, H.hp + H.mhp * D.flipHeal); curseFlip('최대 체력 20% 회복 · 금화 획득 +100%'); } }
  return out;
}
function curseAtkMul() {
  if (!curseOn('greed')) return 1;
  return H.hp <= H.mhp * CURSE_DEF.greed.floor + 1e-6 ? CURSE_DEF.greed.lowAtk : 1;
}
// overhand: the gauge
function curseMaxMom(base) { return curseOn('overhand') ? CURSE_DEF.overhand.maxMom : base; }
function curseGaugeMul() {
  if (!curseOn('overhand')) return 1;
  const D = CURSE_DEF.overhand; return D.gaugeMul + (G.curse.flipped ? D.flipGauge : 0);
}
function curseOverflow(g) {   // gauge that had nowhere to go
  if (!curseOn('overhand') || !(g > 0)) return;
  const C_ = G.curse; C_.over += g;
  while (C_.over >= 100) { C_.over -= 100; addSouls(CURSE_DEF.overhand.overSoul); C_.fx++; }
}
function curseSpin() {
  if (!curseOn('overhand') || G.curse.flipped) return;
  G.curse.cnt++;
  if (G.curse.cnt >= CURSE_DEF.overhand.flipN) { addSouls(CURSE_DEF.overhand.flipSouls); curseFlip('영혼 +50 · 게이지 충전 +20%'); }
}
// the HUD line (≤ 40% of the width): the name and the flip progress
function curseLine() {
  const C_ = G.curse; if (!C_) return '';
  const D = CURSE_DEF[C_.id];
  return '저주 · ' + C_.n + (C_.flipped ? ' · 뒤집음' : ' · ' + Math.min(C_.cnt, D.flipN) + '/' + D.flipN);
}

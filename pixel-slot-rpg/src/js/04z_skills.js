/* ================================================================
   R27: skills. 40 passive / triggered skills (levels 1..5, a source can push one to 10 by stacking).
   Sources: 스킬서 learned into up to 4 slots (MS.skills / MS.skEq), a 희귀+ item's own skill, a 4-piece set, the 2nd class.
   Everything fires on its own (no new buttons): on a hit, a kill, a hurt, a dash, a spin, a triple, a wave start, a timer.
   ================================================================ */
// d(lv) = the one-line description; slots = which items may carry it; stat(lv, GS) = a plain stat skill
const SKILLS = {
  thunder: { n: '천둥 일격', d: function (l) { return '적중 시 ' + (8 + 2 * l) + '% 확률로 번개'; }, slots: 'wpn glove' },
  flamekill: { n: '화염 폭발', d: function (l) { return '처치 시 ' + (10 + 3 * l) + '% 확률로 주변 폭발'; }, slots: 'wpn neck' },
  frost: { n: '서리 손길', d: function (l) { return '적중 시 ' + (10 + 3 * l) + '% 확률로 둔화'; }, slots: 'glove wpn' },
  bleed: { n: '출혈', d: function (l) { return '적중 시 3초간 공격력의 ' + (20 + 10 * l) + '% 지속 피해'; }, slots: 'wpn' },
  vampire: { n: '피의 갈증', d: function (l) { return '처치 시 체력 ' + (1 + l) + ' 회복'; }, slots: 'neck ring armor ring2' },
  berserk: { n: '광전사', d: function (l) { return '체력 50% 이하일 때 공격력 +' + (8 + 4 * l) + '%'; }, slots: 'helm wpn' },
  guardian: { n: '수호의 빛', d: function (l) { return '웨이브 시작 시 보호막 (최대 체력의 ' + (4 + 2 * l) + '%)'; }, slots: 'armor helm off belt' },
  thorns: { n: '가시 갑옷', d: function (l) { return '맞으면 받은 피해의 ' + (30 + 15 * l) + '% 반사'; }, slots: 'armor' },
  dodge: { n: '그림자 걸음', d: function (l) { return '맞을 때 ' + (4 + 2 * l) + '% 확률로 피해 무시'; }, slots: 'boots armor cape' },
  swift: { n: '바람 걸음', d: function (l) { return '대시 후 2초간 이동 속도 +' + (15 + 5 * l) + '%'; }, slots: 'boots cape' },
  dashblade: { n: '질풍 베기', d: function (l) { return '대시 피해 +' + (15 + 10 * l) + '%'; }, slots: 'boots glove', stat: function (l, s) { s.dash += 15 + 10 * l; } },
  dashshield: { n: '대시 보호막', d: function (l) { return '대시할 때 보호막 (최대 체력의 ' + (1 + l * 0.5) + '%, 3초마다)'; }, slots: 'boots armor cape' },
  luck: { n: '행운', d: function (l) { return '영혼 획득 +' + (5 + 3 * l) + '%'; }, slots: 'ring neck helm ear ring2', stat: function (l, s) { s.soul += 5 + 3 * l; } },
  greedy: { n: '황금 손', d: function (l) { return '금화 획득 +' + (8 + 4 * l) + '%'; }, slots: 'glove ring ring2', stat: function (l, s) { s.gold += 8 + 4 * l; } },
  critup: { n: '매의 눈', d: function (l) { return '치명타 확률 +' + (2 + 1.5 * l) + '%'; }, slots: 'ring helm ear ring2', stat: function (l, s) { s.crit += 2 + 1.5 * l; } },
  critdmg: { n: '급소 찌르기', d: function (l) { return '치명타 피해 +' + (10 + 8 * l) + '%'; }, slots: 'wpn ring ear ring2', stat: function (l, s) { s.critD += 10 + 8 * l; } },
  spinpow: { n: '운명 증폭', d: function (l) { return '슬롯 피해 +' + (5 + 4 * l) + '%'; }, slots: 'neck ring ring2', stat: function (l, s) { s.slot += 5 + 4 * l; } },
  gaugeup: { n: '빠른 충전', d: function (l) { return '게이지 충전 +' + (5 + 3 * l) + '%'; }, slots: 'neck glove ear', stat: function (l, s) { s.gauge += 5 + 3 * l; } },
  tripleheal: { n: '행운의 치유', d: function (l) { return '트리플 시 체력 ' + (3 + 2 * l) + '% 회복'; }, slots: 'neck helm belt' },
  triplebolt: { n: '운명의 벼락', d: function (l) { return '트리플 시 적 ' + (4 + l) + '명에게 벼락'; }, slots: 'neck wpn' },
  spinshield: { n: '회전 방패', d: function (l) { return '스핀마다 보호막 (최대 체력의 ' + (1 + 0.5 * l) + '%)'; }, slots: 'armor ring ring2' },
  execute: { n: '처형', d: function (l) { return '체력 15% 이하인 적에게 피해 +' + (20 + 10 * l) + '%'; }, slots: 'wpn glove off' },
  bossbane: { n: '폭군 사냥꾼', d: function (l) { return '정예·폭군 피해 +' + (8 + 5 * l) + '%'; }, slots: 'wpn helm off', stat: function (l, s) { s.boss += 8 + 5 * l; } },
  regen: { n: '재생', d: function (l) { return '5초마다 체력 ' + (0.5 + 0.3 * l).toFixed(1) + '% 회복'; }, slots: 'armor helm neck belt' },
  lastward: { n: '불굴', d: function (l) { return '체력 25% 이하일 때 받는 피해 -' + (8 + 4 * l) + '%'; }, slots: 'armor helm belt' },
  rage: { n: '분노', d: function (l) { return '맞을 때마다 3초간 공격력 +' + (3 + 2 * l) + '% (5번 중첩)'; }, slots: 'helm glove' },
  chain: { n: '연쇄 처치', d: function (l) { return '처치마다 2초간 공격 속도 +' + (2 * l) + '% (5번 중첩)'; }, slots: 'glove boots' },
  soulharvest: { n: '영혼 수확', d: function (l) { return '처치 시 ' + (3 + l) + '% 확률로 영혼 +1'; }, slots: 'ring neck ear ring2' },
  shockwave: { n: '충격파', d: function (l) { return '6초마다 주변 적을 밀치고 공격력 ' + (100 + 30 * l) + '% 피해'; }, slots: 'armor wpn off' },
  starfall: { n: '별똥별', d: function (l) { return '8초마다 적 3명에게 공격력 ' + (150 + 40 * l) + '% 별 낙하'; }, slots: 'neck helm' },
  poisonaura: { n: '독 장막', d: function (l) { return '2초마다 주변 적에게 공격력 ' + (40 + 15 * l) + '% 독 피해'; }, slots: 'armor neck' },
  minion: { n: '망령 소환', d: function (l) { return '웨이브 시작 시 해골 병사 ' + (l >= 3 ? 2 : 1) + '기 소환'; }, slots: 'neck ring ring2' },
  ironskin: { n: '강철 피부', d: function (l) { return '받는 피해 -' + (2 + 1.5 * l) + '%'; }, slots: 'armor helm boots cape', stat: function (l, s) { s.dr += 2 + 1.5 * l; } },
  vigor: { n: '활력', d: function (l) { return '최대 체력 +' + (4 + 3 * l) + '%'; }, slots: 'helm armor belt', stat: function (l, s) { s.hpP += 4 + 3 * l; } },
  fury: { n: '맹공', d: function (l) { return '공격 속도 +' + (3 + 2 * l) + '%'; }, slots: 'glove wpn', stat: function (l, s) { s.aspd += 3 + 2 * l; } },
  might: { n: '완력', d: function (l) { return '공격력 +' + (3 + 2 * l) + '%'; }, slots: 'wpn glove off', stat: function (l, s) { s.atk += 3 + 2 * l; } },
  phoenix: { n: '불사조', d: function (l) { return '판마다 한 번, 쓰러질 때 체력 ' + (10 + 5 * l) + '%로 부활'; }, slots: 'neck armor' },
  timewarp: { n: '시간 왜곡', d: function (l) { return '맞을 때 ' + (10 + 3 * l) + '% 확률로 주변 적 1초 기절'; }, slots: 'boots ring cape ring2' },
  echo: { n: '메아리 일격', d: function (l) { return '적중 시 ' + (6 + 2 * l) + '% 확률로 한 번 더 타격'; }, slots: 'wpn glove off' },
  goldrain: { n: '금빛 비', d: function (l) { return '처치 시 ' + (3 + l) + '% 확률로 금화 추가'; }, slots: 'ring boots ring2' },
};
const SK_IDS = Object.keys(SKILLS);   // 40
const SK_MAX = 5, SK_TOP = 10;
const SK_SLOT_N = 4;
// a 희귀+ item's skill: one of those its slot may carry (the same base always leans to the same skill)
function skRollFor(sl, g, i) {
  const pool = SK_IDS.filter(function (id) { return SKILLS[id].slots.split(' ').indexOf(sl) >= 0; });
  if (g >= 5) return pool[i % pool.length];   // a mythic always carries its own
  return pool[rndi(0, pool.length - 1)];
}
function skGrant(id, lv) { if (!SKILLS[id] || !(lv > 0)) return; GSK[id] = Math.min(SK_TOP, (GSK[id] | 0) + lv); }
function skLv(id) { return gearOn() ? GSK[id] | 0 : 0; }
/* ---------------- learned skills (스킬서) ---------------- */
function skMeta() {
  if (!MS.skills || typeof MS.skills !== 'object') MS.skills = {};
  if (!Array.isArray(MS.skEq)) MS.skEq = [];
  while (MS.skEq.length < SK_SLOT_N) MS.skEq.push('');
  MS.skEq.length = SK_SLOT_N;
  for (let i = 0; i < SK_SLOT_N; i++) if (MS.skEq[i] && !MS.skills[MS.skEq[i]]) MS.skEq[i] = '';
}
// slot unlocks: 1 from the start, 2 at best wave 8, 3 after a tyrant falls, 4 on floor 3
const SK_UNLOCK = [
  { d: '처음부터', ok: function () { return true; } },
  { d: '최고 기록 8웨이브', ok: function () { return (MS.stats.bestWave | 0) >= 8; } },
  { d: '폭군 1회 처치', ok: function () { return ((MS.prog && MS.prog.bossKills) | 0) >= 1; } },
  { d: '심연 3층 도달', ok: function () { return (MS.stats.deepest | 0) >= 3; } },
];
function skSlotOpen(i) { return !!(SK_UNLOCK[i] && SK_UNLOCK[i].ok()); }
function skBook(id) {
  skMeta();
  const S = MS.skills[id];
  if (!S) { MS.skills[id] = { lv: 1, xp: 0 }; const free = MS.skEq.findIndex(function (x, i) { return !x && skSlotOpen(i); }); if (free >= 0) MS.skEq[free] = id; }
  else S.xp = (S.xp | 0) + 1;
  return MS.skills[id];
}
function skUpCost(lv) { return { xp: lv, soul: 120 * lv * lv }; }
function skLevelUp(id) {
  skMeta(); const S = MS.skills[id]; if (!S) return false;
  if (S.lv >= SK_MAX) { toast('이미 최고 단계', 'd'); return false; }
  const c = skUpCost(S.lv);
  if ((S.xp | 0) < c.xp) { toast('같은 스킬서 ' + (c.xp - (S.xp | 0)) + '권 더 필요', 'r'); sfx('miss'); return false; }
  if (MS.souls < c.soul) { toast('영혼 ' + (c.soul - MS.souls) + ' 부족', 'r'); sfx('miss'); return false; }
  S.xp -= c.xp; MS.souls -= c.soul; S.lv++;
  campSay('sk_up', { n: S.lv }, 'hero');   // R28
  saveMeta(); gearCalc(); uiDirty(); sfx('rare'); toast(SKILLS[id].n + ' ' + S.lv + '단계', 'y', 'icon_star');
  return true;
}
function skEquip(id, slot) {
  skMeta(); if (!MS.skills[id]) return false;
  if (slot === undefined) slot = MS.skEq.findIndex(function (x, i) { return !x && skSlotOpen(i); });
  if (slot < 0 || !skSlotOpen(slot)) { toast('빈 스킬 칸이 없습니다', 'd'); return false; }
  for (let i = 0; i < SK_SLOT_N; i++) if (MS.skEq[i] === id) MS.skEq[i] = '';
  MS.skEq[slot] = id; saveMeta(); gearCalc(); uiDirty(); sfx('buy');
  campSay('sk_slot', { n: slot + 1 }, 'hero');   // R28
  return true;
}
function skUnequip(slot) { skMeta(); if (!MS.skEq[slot]) return false; MS.skEq[slot] = ''; saveMeta(); gearCalc(); uiDirty(); sfx('tick'); return true; }
function skCalcLearned() { skMeta(); for (let i = 0; i < SK_SLOT_N; i++) { const id = MS.skEq[i]; if (id && skSlotOpen(i) && MS.skills[id]) skGrant(id, MS.skills[id].lv); } }
// where an active skill comes from (the skill tab lists it)
function skSources() {
  const o = {};
  const add = function (id, s, lv) { (o[id] = o[id] || []).push(s + ' ' + lv); };
  skMeta();
  for (let i = 0; i < SK_SLOT_N; i++) { const id = MS.skEq[i]; if (id && skSlotOpen(i) && MS.skills[id]) add(id, '스킬서', MS.skills[id].lv); }
  for (const it of gearEquipped()) if (it.k) add(it.k, GSLOTS[GSLOT_IDX[it.sl]].n, gearSkLv(it));
  gearSets().forEach(function (n, i) { if (n >= 4) add(GSETS[i].b4sk[0], GSETS[i].n + ' 세트', GSETS[i].b4sk[1]); });
  return o;
}
/* ---------------- in a run ---------------- */
const SKR = { cd: {}, rage: 0, rageT: 0, chain: 0, chainT: 0, swiftT: 0, phoenix: false, regenT: 0, n: {} };
function skReset() {
  SKR.cd = {}; SKR.rage = 0; SKR.rageT = 0; SKR.chain = 0; SKR.chainT = 0; SKR.swiftT = 0; SKR.phoenix = false; SKR.regenT = 5; SKR.n = {};
  gearCalc();
}
function skCount(id) { SKR.n[id] = (SKR.n[id] | 0) + 1; if (SKR.n[id] === 1) voxSkill(id); }   // R28: a skill's first time this run
function skReady(id, cd) { const t = SKR.cd[id] || 0; if (G.time < t) return false; SKR.cd[id] = G.time + cd; return true; }
function skBase() { return H.def.dmg * swordMult(); }
function skBolt(e, dmg) {
  const b = grab(BOLTS); if (b) { b.x0 = e.x + rnd(-6, 6); b.y0 = e.y - 60; b.x1 = e.x; b.y1 = e.y - e.def.h * 0.5; b.t = 0; }
  const d0 = DSRC; DSRC = 3; damageEnemy(e, dmg, false, 0, 0, false); DSRC = d0;
}
function skFoes(n, near) {
  const o = [];
  for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (e.on && e.st !== E_DIE && e.st !== E_SPAWN) o.push(e); }
  if (near) o.sort(function (a, b) { return (a.x - H.x) * (a.x - H.x) + (a.y - H.y) * (a.y - H.y) - (b.x - H.x) * (b.x - H.x) - (b.y - H.y) * (b.y - H.y); });
  else for (let i = o.length - 1; i > 0; i--) { const j = rndi(0, i), t = o[i]; o[i] = o[j]; o[j] = t; }
  return o.slice(0, n);
}
// multipliers read by the damage / taken code
function skAtkMul() {
  let m = 1;
  const b = skLv('berserk'); if (b && H.hp <= H.mhp * 0.5) m *= 1 + (8 + 4 * b) / 100;
  const r = skLv('rage'); if (r && SKR.rageT > 0) m *= 1 + SKR.rage * (3 + 2 * r) / 100;
  return m;
}
function skTakenMul() { const l = skLv('lastward'); return l && H.hp <= H.mhp * 0.25 ? 1 - (8 + 4 * l) / 100 : 1; }
function skAspdAdd() { const l = skLv('chain'); return l && SKR.chainT > 0 ? SKR.chain * 2 * l / 100 : 0; }
function skSpdAdd() { const l = skLv('swift'); return l && SKR.swiftT > 0 ? (15 + 5 * l) / 100 : 0; }
function skFoeMul(e) { const l = skLv('execute'); return l && e.hp <= e.mhp * 0.15 ? 1 + (20 + 10 * l) / 100 : 1; }
// a melee hit landed (heroStrike)
let SK_IN = false;
function skHit(e, dmg) {
  if (!gearOn() || SK_IN || !e) return;
  SK_IN = true;
  let l;
  if ((l = skLv('thunder')) && Math.random() < (8 + 2 * l) / 100 && e.on) { skBolt(e, skBase() * (2 + 0.5 * l)); skCount('thunder'); }
  if ((l = skLv('frost')) && Math.random() < (10 + 3 * l) / 100 && e.on) { e.slowT = Math.max(e.slowT, 1.5); skCount('frost'); }
  if ((l = skLv('bleed')) && e.on) { e.bleedT = 3; e.bleedD = skBase() * (0.2 + 0.1 * l) / 3; e.bleedTick = 1; }
  if ((l = skLv('echo')) && Math.random() < (6 + 2 * l) / 100 && e.on) { const d0 = DSRC; DSRC = 0; damageEnemy(e, dmg, false, 0, 0, true); DSRC = d0; skCount('echo'); }
  SK_IN = false;
}
function skKill(e) {
  if (!gearOn() || H.st === H_DEAD) return;
  let l;
  if (GS.vamp > 0) healHero(GS.vamp, false);
  if ((l = skLv('vampire'))) { healHero(1 + l, false); skCount('vampire'); }
  if ((l = skLv('flamekill')) && Math.random() < (10 + 3 * l) / 100 && !SK_IN) {
    SK_IN = true; ring(e.x, e.y - 4, 4, 30, 0.3, C.OR, 0); const d0 = DSRC; DSRC = 3; areaDamage(e.x, e.y, 28, skBase() * (1.5 + 0.4 * l), 90, false); DSRC = d0; SK_IN = false; skCount('flamekill');
  }
  if ((l = skLv('chain'))) { SKR.chain = Math.min(5, (SKR.chainT > 0 ? SKR.chain : 0) + 1); SKR.chainT = 2; }
  if ((l = skLv('soulharvest')) && Math.random() < (3 + l) / 100) { addSouls(1); skCount('soulharvest'); }
  if ((l = skLv('goldrain')) && Math.random() < (3 + l) / 100) { orb(0, e.x, e.y - 4, Math.max(1, G.wave), 0); skCount('goldrain'); }
}
// before the hit lands: true = the blow is ignored
function skDodge() {
  if (gearOn() && GS.eva > 0 && Math.random() < GS.eva / 100) { numS(H.x, H.y - 26, '회피', 'c'); return true; }   // R30: the 망토
  const l = skLv('dodge');
  if (l && Math.random() < (4 + 2 * l) / 100) { numS(H.x, H.y - 26, '회피', 'c'); skCount('dodge'); return true; }
  return false;
}
function skHurt(src, dmg) {
  if (!gearOn() || H.st === H_DEAD) return;
  let l;
  if ((l = skLv('thorns')) && src && src.on && src.def) { const d0 = DSRC; DSRC = 3; damageEnemy(src, dmg * (30 + 15 * l) / 100 * gAtk(), false, 0, 0, false); DSRC = d0; skCount('thorns'); }
  if ((l = skLv('rage'))) { SKR.rage = Math.min(5, (SKR.rageT > 0 ? SKR.rage : 0) + 1); SKR.rageT = 3; }
  if ((l = skLv('timewarp')) && Math.random() < (10 + 3 * l) / 100 && skReady('timewarp', 4)) {
    for (const e of skFoes(99, true)) { const dx = e.x - H.x, dy = e.y - H.y; if (dx * dx + dy * dy < 50 * 50) e.stunT = Math.max(e.stunT || 0, 1); }
    ring(H.x, H.y - 6, 4, 50, 0.35, C.B3, 0); skCount('timewarp');
  }
}
// the hero falls: 불사조
function skPhoenix() {
  const l = skLv('phoenix'); if (!l || SKR.phoenix) return false;
  SKR.phoenix = true; H.hp = Math.max(1, Math.round(H.mhp * (10 + 5 * l) / 100)); H.iT = 1.5;
  banner('불사조', 'o', '체력 ' + (10 + 5 * l) + '%로 일어섰다', 'w', 1.4, 'icon_heart', 3); sfx('rare');
  ring(H.x, H.y - 6, 4, 40, 0.5, C.OR, 0); skCount('phoenix');
  sayKey('sk_phoenix', { p: 10 + 5 * l }, 'wow');   // R28 (the fate intervention keeps 'revive')
  return true;
}
function skDash() {
  if (!gearOn()) return;
  let l;
  if ((l = skLv('swift'))) SKR.swiftT = 2;
  if ((l = skLv('dashshield')) && skReady('dashshield', 3)) { H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * (1 + 0.5 * l) / 100); skCount('dashshield'); }
}
function skSpin() {
  if (!gearOn()) return;
  const l = skLv('spinshield'); if (l) { H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * (1 + 0.5 * l) / 100); skCount('spinshield'); }
}
function skTriple() {
  if (!gearOn()) return;
  let l;
  if ((l = skLv('tripleheal'))) { healHero(H.mhp * (3 + 2 * l) / 100, true); skCount('tripleheal'); }
  if ((l = skLv('triplebolt'))) { for (const e of skFoes(4 + l, false)) skBolt(e, skBase() * 3); skCount('triplebolt'); }
}
function skWave() {
  if (!gearOn()) return;
  let l;
  if ((l = skLv('guardian'))) { H.shield = Math.min(H.mhp * 0.6, H.shield + H.mhp * (4 + 2 * l) / 100); skCount('guardian'); }
  if ((l = skLv('minion'))) { summonMinions(l >= 3 ? 2 : 1, 12); skCount('minion'); }
}
function skTick(dt) {
  if (!gearOn() || H.st === H_DEAD || G.state !== ST_RUN) return;
  if (SKR.rageT > 0) SKR.rageT -= dt;
  if (SKR.chainT > 0) SKR.chainT -= dt;
  if (SKR.swiftT > 0) SKR.swiftT -= dt;
  let l;
  if ((l = skLv('regen'))) { SKR.regenT -= dt; if (SKR.regenT <= 0) { SKR.regenT = 5; healHero(H.mhp * (0.5 + 0.3 * l) / 100, false); skCount('regen'); } }
  const fight = skFoes(1, true).length > 0;
  if (fight && (l = skLv('shockwave')) && skReady('shockwave', 6)) {
    ring(H.x, H.y - 4, 4, 44, 0.3, C.CR, 0); const d0 = DSRC; DSRC = 3; areaDamage(H.x, H.y, 40, skBase() * (1 + 0.3 * l), 160, false); DSRC = d0; skCount('shockwave');
  }
  if (fight && (l = skLv('starfall')) && skReady('starfall', 8)) { for (const e of skFoes(3, false)) { skBolt(e, skBase() * (1.5 + 0.4 * l)); ring(e.x, e.y - 2, 2, 16, 0.3, C.V2, 0); } skCount('starfall'); }
  if (fight && (l = skLv('poisonaura')) && skReady('poisonaura', 2)) { ring(H.x, H.y - 2, 6, 32, 0.4, C.G3, 0); const d0 = DSRC; DSRC = 3; areaDamage(H.x, H.y, 30, skBase() * (0.4 + 0.15 * l), 0, false); DSRC = d0; skCount('poisonaura'); }
  // bleeding foes
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || !(e.bleedT > 0) || e.st === E_DIE) continue;
    e.bleedT -= dt; e.bleedTick -= dt;
    if (e.bleedTick <= 0) { e.bleedTick = 1; const d0 = DSRC; DSRC = 3; damageEnemy(e, e.bleedD, false, 0, 0, false); DSRC = d0; }
  }
}

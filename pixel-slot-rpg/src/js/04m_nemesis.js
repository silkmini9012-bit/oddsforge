/* ================================================================
   R18 숙적 — the abyss remembers you.
   - What kills you becomes a named nemesis that LEARNS YOUR BUILD: the damage source you leaned on in that run
     (sword / slot / keeper / auras) becomes its resistance. A one-trick build stops being enough.
   - It waits on the floor where it won. The fork's floor text names it ("숙적 잿불 그락"): revenge or detour.
     Left alone it grows (every 3 sorties +1). If it kills you again it levels up and learns your newest build.
   - Below 20% HP it may flee (25%, up to level 5) and come back stronger.
   - Killing one is the only way to get 각인 (trophies): pick one of its traits in the forge. 11 kinds, grade 1..5,
     a limited number equipped (1, 2 at 3 kills, 3 at 7 kills).
   Save: MS.nem = { list, nid, slay, pend, tro, eq }.
   ================================================================ */
const NEM_MAX = 5, NEM_FLEE = 0.25, NEM_FLEE_AT = 0.2, NEM_GROW_RUNS = 3;
// traits: c = a counter (learned from your build): it takes mul x the damage from that source
const NEM_TR = {
  sw: { n: '검 내성', c: 1, src: 0, mul: 0.5, taunt: '네 칼은 이제 안 통해' },
  sl: { n: '운명 내성', c: 1, src: 1, mul: 0.55, taunt: '네 운명은 다 읽었다' },
  ot: { n: '불길 내성', c: 1, src: 2, mul: 0.5, taunt: '불은 날 못 태운다' },
  cp: { n: '등불 사냥꾼', c: 1, src: 3, mul: 0.3, taunt: '그 등불부터 꺼주마' },
  rg: { n: '재생', taunt: '상처는 금방 아문다' },
  vp: { n: '흡혈', taunt: '네 피는 달콤했다' },
  hs: { n: '질풍', taunt: '넌 날 못 따라온다' },
  sp: { n: '분열', taunt: '하나를 베면 셋이 온다' },
  th: { n: '가시', taunt: '날 때릴수록 아플 거다' },
  ar: { n: '철갑', taunt: '네 공격은 간지럽다' },
  rs: { n: '분노', taunt: '쓰러질 때가 제일 무섭지' },
};
const NEM_CTR = ['sw', 'sl', 'ot', 'cp'];                 // index = damage source (DSRC)
const NEM_RND = ['rg', 'vp', 'hs', 'sp', 'th', 'ar', 'rs'];
// trophies (각인): one per trait, grade 1..5
const TROPHY = {
  sw: { n: '부러진 송곳니', d: function (g) { return '검 피해 +' + 15 * g + '%'; } },
  sl: { n: '깨진 주사위', d: function (g) { return '슬롯 피해 +' + 10 * g + '%'; } },
  ot: { n: '잿불 심장', d: function (g) { return '오라·불길 피해 +' + 20 * g + '%'; } },
  cp: { n: '꺼진 등잔', d: function (g) { return '동료 피해 +' + 20 * g + '%'; } },
  rg: { n: '이끼 비늘', d: function (g) { return '웨이브 클리어 때 체력 ' + 3 * g + '% 회복'; } },
  vp: { n: '핏빛 이빨', d: function (g) { return '처치 때 체력 ' + (0.4 * g).toFixed(1) + '% 회복'; } },
  hs: { n: '바람 깃털', d: function (g) { return '이동 속도 +' + 5 * g + '%'; } },
  sp: { n: '갈라진 핵', d: function (g) { return '처치 때 ' + 8 * g + '% 확률로 폭발'; } },
  th: { n: '가시 껍질', d: function (g) { return '맞으면 주변 적에게 반격 ×' + g; } },
  ar: { n: '철갑 조각', d: function (g) { return '받는 피해 -' + 4 * g + '%'; } },
  rs: { n: '분노의 뿔', d: function (g) { return '체력 30% 아래 공격력 +' + 12 * g + '%'; } },
};
const TRO_KEYS = Object.keys(TROPHY);
const NEM_PRE = ['잿불', '서리', '핏빛', '공허', '녹슨', '검은', '뼈', '독니', '그늘', '쇠발톱'];
const NEM_CORE = ['그락', '무르크', '자칼', '브로그', '쉬르', '카쉬', '도르', '라즈', '고르', '바르그', '크롤', '즈나'];
const NEM_ORG = ['고블린', '박쥐', '해골 병사', '슬라임', '망령', '붉은 정예', '푸른 정예', '폭군의 그림자'];

function nemDefault() { return { list: [], nid: 1, slay: 0, pend: [], tro: {}, eq: [] }; }
function nemFix(raw) {
  const d = nemDefault();
  if (!raw || typeof raw !== 'object') return d;
  if (Array.isArray(raw.list)) d.list = raw.list.filter(function (r) { return r && typeof r.nm === 'string' && Array.isArray(r.tr); }).slice(0, NEM_MAX).map(function (r) {
    return { id: r.id | 0, nm: r.nm, org: clamp(r.org | 0, 0, 7), lv: Math.max(1, r.lv | 0), tr: r.tr.filter(function (t) { return NEM_TR[t]; }).slice(0, 3), fl: Math.max(1, r.fl | 0), kills: Math.max(0, r.kills | 0), runs: Math.max(0, r.runs | 0), esc: Math.max(0, r.esc | 0) };
  });
  d.nid = Math.max(1, raw.nid | 0); d.slay = Math.max(0, raw.slay | 0);
  if (Array.isArray(raw.pend)) d.pend = raw.pend.filter(function (p) { return p && Array.isArray(p.tr); }).slice(0, 12).map(function (p) { return { nm: '' + p.nm, tr: p.tr.filter(function (t) { return TROPHY[t]; }), g: clamp(p.g | 0, 1, 5) }; });
  if (raw.tro && typeof raw.tro === 'object') for (const k of TRO_KEYS) if (raw.tro[k]) d.tro[k] = clamp(raw.tro[k] | 0, 0, 5);
  if (Array.isArray(raw.eq)) d.eq = raw.eq.filter(function (k, i, a) { return d.tro[k] && a.indexOf(k) === i; });
  d.eq = d.eq.slice(0, nemSlotsFor(d.slay));
  return d;
}
let NEM_OK = null;   // the save loads before this file's consts exist: validate on first use (again after a reload)
function NM() { if (NEM_OK !== MS) { MS.nem = nemFix(MS.nem); NEM_OK = MS; } return MS.nem; }
function nemSlotsFor(slay) { return 1 + (slay >= 3 ? 1 : 0) + (slay >= 7 ? 1 : 0); }
function nemSlots() { return nemSlotsFor(NM().slay); }
function nemSlotNext() { const s = NM().slay; return s < 3 ? 3 : s < 7 ? 7 : 0; }
// the grade of an equipped trophy (0 = not equipped)
function tro(k) { const N = NM(); return N.eq.indexOf(k) >= 0 ? (N.tro[k] | 0) : 0; }
function nemName() {
  const N = NM(), used = N.list.map(function (r) { return r.nm; });
  for (let i = 0; i < 30; i++) { const n = NEM_PRE[rndi(0, NEM_PRE.length - 1)] + ' ' + NEM_CORE[rndi(0, NEM_CORE.length - 1)]; if (used.indexOf(n) < 0) return n; }
  return NEM_PRE[0] + ' ' + NEM_CORE[N.nid % NEM_CORE.length];
}
function nemById(id) { return NM().list.find(function (r) { return r.id === id; }) || null; }
function nemCounter(r) { for (const t of r.tr) if (NEM_TR[t].c) return t; return ''; }
function nemTraitsTxt(r) { return r.tr.map(function (t) { return NEM_TR[t].n; }).join(' · '); }
// the build of this run: the damage source you leaned on most
function runCounter() { let b = 0; for (let i = 1; i < 4; i++) if (G.dmg[i] > G.dmg[b]) b = i; return NEM_CTR[b]; }
function nemLearn(r, ctr) {   // the counter it learned goes first; at most 3 traits
  r.tr = r.tr.filter(function (t) { return !NEM_TR[t].c; });
  r.tr.unshift(ctr);
  if (r.tr.length < 3 && r.lv >= 3) nemAddRandom(r);
  r.tr = r.tr.slice(0, 3);
}
function nemAddRandom(r) { const left = NEM_RND.filter(function (t) { return r.tr.indexOf(t) < 0; }); if (left.length) r.tr.push(left[rndi(0, left.length - 1)]); }

/* ---- run start: the ones you left alone grew ---- */
function nemRunStart() {
  G.nemEvt = null; G.nemMet = {}; G.nemRef = null; G.nemSlain = [];
  for (const r of NM().list) { r.runs++; if (r.runs % NEM_GROW_RUNS === 0) r.lv++; }
}
/* ---- a new floor map: each nemesis of this floor waits in one zone room (a fork's side: you can choose) ---- */
function nemPlace() {
  for (const r of RT.rooms) r.nem = 0;
  let here = NM().list.filter(function (n) { return n.fl === (G.depth || 1) && !(G.nemMet && G.nemMet[n.id]); });
  if (!here.length && ascRule(20)) here = NM().list.filter(function (n) { return !(G.nemMet && G.nemMet[n.id]); }).sort(function (a, b) { return b.lv - a.lv; }).slice(0, 1);   // R30.1: 심연 등급 20 — a nemesis for sure
  if (!here.length) return;
  const zones = shuf(RT.rooms.filter(function (r) { return r.kind === 'zone'; }));
  const tiers = {};
  for (const n of here) {
    const r = zones.find(function (z) { return !z.nem && !tiers[z.tier]; });
    if (!r) break;
    r.nem = n.id; tiers[r.tier] = 1;
  }
}
/* ---- entering its room: it steps out (instead of the room's elite) ---- */
function nemEnter(room) {
  const rec = room.nem ? nemById(room.nem) : null;
  if (!rec || (G.nemMet && G.nemMet[rec.id])) return false;
  G.nemMet[rec.id] = 1;
  const q = { x: 0, y: 0 }; routePoint(q);
  const e = spawnEnemy(rec.org === 6 || rec.org === 1 || rec.org === 3 ? T_ELITE_B : T_ELITE_A, q.x, q.y, 0);
  if (!e) return false;
  nemApply(e, rec);
  explain('nemesis');
  banner('숙적 ' + rec.nm, 'r', (rec.kills ? '너를 ' + rec.kills + '번 쓰러뜨렸다' : '처음 보는 얼굴') + ' · ' + rec.lv + '단계', 'w', 2.2, 'icon_kills', 4);
  sfx('boss'); shake(0.4);
  lifeNem(rec);   // R22
  return true;
}
function nemApply(e, rec) {
  e.nem = rec; e.nemHalf = false; e.nemFled = false; e.nemQuiet = 0;
  e.hp = e.mhp = Math.round(e.mhp * (1.6 + 0.35 * rec.lv));
  e.dmg *= 1 + 0.12 * rec.lv; e.dmg0 = e.dmg;
  if (rec.tr.indexOf('hs') >= 0) e.spd *= 1.35;
  G.nemRef = e;
}
// damage it takes: its counter (your build) and armour
function nemTake(e, src) {
  let m = 1;
  for (const t of e.nem.tr) { const T = NEM_TR[t]; if (T.c && T.src === src) m *= T.mul; }
  if (e.nem.tr.indexOf('ar') >= 0) m *= 0.75;
  return m;
}
function nemTick(e, dt) {
  const r = e.nem;
  e.nemQuiet += dt;
  if (r.tr.indexOf('rg') >= 0 && e.nemQuiet > 2 && e.hp < e.mhp) e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.015 * dt);
  if (r.tr.indexOf('rs') >= 0 && e.hp < e.mhp * 0.3 && !e.nemRage) { e.nemRage = true; e.dmg = e.dmg0 * 1.5; e.spd *= 1.3; toast(r.nm + ' 분노!', 'r', 'icon_kills', 1.6); }
  if (r.tr.indexOf('sp') >= 0 && !e.nemHalf && e.hp < e.mhp * 0.5) {
    e.nemHalf = true;
    for (let i = 0; i < 3; i++) { const m = spawnEnemy(rndi(0, 2), e.x + rnd(-14, 14), e.y + rnd(-10, 10), 0); if (m) m.st = E_SPAWN; }
    toast(r.nm + '이(가) 갈라졌다', 'r', undefined, 1.4);
  }
}
// called from damageEnemy after the hit lands (still alive)
function nemHit(e, dmg, melee) {
  e.nemQuiet = 0;
  const r = e.nem;
  if (r.tr.indexOf('th') >= 0 && melee && dmg > 0 && !(G.time - (e.thT || -9) < 0.5)) { e.thT = G.time; hurtHero(Math.min(dmg * 0.1, H.mhp * 0.04), e); }
  if (!e.nemFled && e.hp > 0 && e.hp < e.mhp * NEM_FLEE_AT) {
    e.nemFled = true;
    if (r.lv < 5 && (NEM.roll >= 0 ? NEM.roll : Math.random()) < NEM_FLEE) nemFlee(e);
  }
}
const NEM = { roll: -1 };   // tests force the flee roll
function nemFlee(e) {
  const r = e.nem;
  e.on = false; if (G.nemRef === e) G.nemRef = null;
  burst(e.x, e.y - 8, 16, [C.D3, C.P1, C.R2], 70, 0.5); flash(C.P1, 0.2);
  r.lv++; r.esc++; if (r.tr.length < 3) nemAddRandom(r);
  sayKey('nem_flee', { m: r.nm }, 'worry');   // R24
  addSouls(30 * r.lv * soulMul());
  banner(r.nm + '이(가) 달아났다', 'p', '다음엔 더 강해져서 온다 · ' + r.lv + '단계', 'w', 2, undefined, 4);
  saveMeta();
}
function nemKilled(e) {
  const r = e.nem, N = NM();
  if (G.nemRef === e) G.nemRef = null;
  lifeNemDown();   // R22
  cntAdd('nem', 1);   // R23
  const i = N.list.indexOf(r); if (i >= 0) N.list.splice(i, 1);
  N.slay++;
  N.pend.push({ nm: r.nm, tr: r.tr.slice(), g: clamp(r.lv, 1, 5) });
  G.nemSlain.push(r.nm);
  addSouls(100 * r.lv * soulMul());
  banner('복수 성공!', 'y', '숙적 ' + r.nm + ' 처치 · 주조장에서 각인 선택', 'w', 2.4, 'icon_star', 4);
  sfx('jackpot'); shake(0.6); flash(C.YL, 0.3);
  if (nemSlots() > nemSlotsFor(N.slay - 1)) toast('각인 칸이 늘었다 · ' + nemSlots() + '칸', 'y', 'icon_star', 2.4);
  saveMeta();
}
/* ---- the hero fell: the killer becomes (or grows as) a nemesis that learned this run's build ---- */
function nemOnDeath() {
  const N = NM(), src = G.lastSrc, ctr = runCounter();
  if (!src) return;
  let rec = src.nem ? nemById(src.nem) : null, kind;
  if (rec) { rec.lv++; rec.kills++; rec.fl = G.depth || 1; nemLearn(rec, ctr); kind = 'up'; }
  else if (N.list.length < NEM_MAX) {
    rec = { id: N.nid++, nm: nemName(), org: clamp(src.t, 0, 7), lv: 1 + Math.floor(((G.depth || 1) - 1) / 2), tr: [], fl: G.depth || 1, kills: 1, runs: 0, esc: 0 };
    nemLearn(rec, ctr); nemAddRandom(rec); rec.tr = rec.tr.slice(0, 3);
    N.list.push(rec); kind = 'new';
  } else {   // the board is full: the strongest takes the credit
    rec = N.list.slice().sort(function (a, b) { return b.lv - a.lv; })[0];
    rec.lv++; rec.kills++; nemLearn(rec, ctr); kind = 'steal';
  }
  G.nemEvt = { kind: kind, id: rec.id, nm: rec.nm, lv: rec.lv, tr: rec.tr.slice(), fl: rec.fl, org: rec.org, taunt: NEM_TR[rec.tr[0]].taunt };
}
/* ---- trophies ---- */
function trophyClaim(pi, t) {
  const N = NM(), p = N.pend[pi];
  if (!p || p.tr.indexOf(t) < 0 || !TROPHY[t]) return false;
  const cur = N.tro[t] | 0;
  N.tro[t] = Math.min(5, p.g > cur ? p.g : cur + 1);   // a better one replaces it; an equal or lower one adds a grade
  N.pend.splice(pi, 1);
  if (N.eq.indexOf(t) < 0 && N.eq.length < nemSlots()) N.eq.push(t);
  saveMeta(); sfx('buy');
  return true;
}
function trophyToggle(t) {
  const N = NM();
  if (!(N.tro[t] > 0)) return false;
  const i = N.eq.indexOf(t);
  if (i >= 0) N.eq.splice(i, 1);
  else { if (N.eq.length >= nemSlots()) N.eq.shift(); N.eq.push(t); }
  saveMeta(); sfx('tick');
  return true;
}
/* ---- trophy effects (hooks) ---- */
function troDmg(src) {
  let m = 1;
  if (src === 0) m *= 1 + 0.15 * tro('sw');
  else if (src === 1) m *= 1 + 0.10 * tro('sl');
  else if (src === 2) m *= 1 + 0.20 * tro('ot');
  else if (src === 3) m *= 1 + 0.20 * tro('cp');
  if (tro('rs') && H.hp < H.mhp * 0.3) m *= 1 + 0.12 * tro('rs');
  return m;
}
function troTaken() { return 1 - 0.04 * tro('ar'); }
function troSpd() { return 1 + 0.05 * tro('hs'); }
function troOnKill(e) {
  const v = tro('vp'); if (v && H.st !== H_DEAD) H.hp = Math.min(H.mhp, H.hp + H.mhp * 0.004 * v);
  const s = tro('sp');
  if (s && Math.random() < 0.08 * s) {
    burst(e.x, e.y - 4, 10, [C.OR, C.YL, C.R2], 60, 0.35); ring(e.x, e.y - 2, 3, C.OR, 0.25, 26);
    const u = unitU(), od = DSRC; DSRC = 2;
    for (const o of ENEMIES) if (o.on && o !== e && o.st !== E_DIE && o.st !== E_SPAWN && Math.hypot(o.x - e.x, o.y - e.y) < 26) damageEnemy(o, u, false, 0, 0, false);
    DSRC = od;
  }
}
function troOnHurt(src) {
  const g = tro('th'); if (!g) return;
  const u = unitU() * 0.6 * g, od = DSRC; DSRC = 2;
  for (const o of ENEMIES) if (o.on && o.st !== E_DIE && o.st !== E_SPAWN && Math.hypot(o.x - H.x, o.y - H.y) < 34) damageEnemy(o, u, false, 0, 0, false);
  DSRC = od;
}
function troOnWaveEnd() { const g = tro('rg'); if (g) healHero(H.mhp * 0.03 * g, true); }

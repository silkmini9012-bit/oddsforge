/* ================================================================
   R10-2: the adventure route. No square arena any more: every run builds a new path that goes UP the screen
     야영지(1~2웨이브) → 갈림길(3) → 구역 방(4~5) → 갈림길(6) → 구역 방(7~8) → 갈림길(9) → 구역 방(10~11) → 폭군의 방(12)
   - a room's last wave opens its door(s); walking into the next room starts the next wave and the doors behind close
   - at a fork the two doors carry name tags (what is inside, elite chance %); passing one shuts the other
   - zone rooms are drawn at random per run (폐허 · 보물고 · 제단실 · 샘터 · 둥지), sizes and offsets jitter
   - every uncertain result shows its odds on screen (torch 50/30/20, altar 70%, chest 30%, elite %)
   Enemies spawn inside the hero's current room. The bonus room (secret portal) is a walled room off the route.
   ================================================================ */
const OBJ = [];
const OBJ_NAME = { altar: '피의 제단', stele: '고대 비석', chest: '봉인된 보물상자', smith: '떠돌이 대장장이', torch: '횃불', fountain: '버프 샘', portal: '비밀 포탈', cage: '갇힌 등불지기' };
const OBJ_PIN = { altar: '피의 제단', stele: '고대 비석', chest: '보물상자', smith: '대장장이', torch: '횃불 퍼즐', fountain: '버프 샘', portal: '비밀 포탈', cage: '갇힌 등불지기' };
const OBJ_CSS = { altar: '#ff6b6b', stele: '#a68cff', chest: '#ffd166', smith: '#ff8a5b', torch: '#ffb347', fountain: '#4aa8ff', portal: '#8ee6ff', cage: '#8ee6ff' };
// the walled bonus room (feet rect) and its walls: set per run, bottom-left, off the route
const BR = { x0: 22, y0: 0, x1: 142, y1: 0 }, BRW = { x0: 12, y0: 0, x1: 152, y1: 0 };
// run-only relics sold by the wandering smith (ore 50, pick 1 of 3, auto after 5 s)
const RRELICS = [
  { id: 'ember', n: '불씨 칼날', d: '공격 +20%' },
  { id: 'gale', n: '질풍 장화', d: '이동 속도 +15%' },
  { id: 'leech', n: '흡혈 반지', d: '처치 시 체력 1% 회복' },
  { id: 'coin', n: '운명 동전', d: '슬롯 피해 +15%' },
  { id: 'plate', n: '두꺼운 갑옷', d: '받는 피해 -15%' },
];
const SMITH_COST = 50;
// R11: the ore you can spend in a run = the bank + what this run already picked up (run ore is always banked at the
// end, so it is yours already). The battle HUD shows this number; the smith spends run ore first.
function oreHave() { return (MS.ore | 0) + (G.oreRun | 0); }
function orePay(n) { const r = Math.min(G.oreRun | 0, n); G.oreRun -= r; MS.ore -= n - r; }
function rrDmg() { return G.rr && G.rr.ember ? 1.2 : 1; }
function rrSpd() { return G.rr && G.rr.gale ? 1.15 : 1; }
function rrSlot() { return G.rr && G.rr.coin ? 1.15 : 1; }
function cursed() { return !!(G.curseW && G.wave <= G.curseW) && !(FT.cleanT > 0 && COMP.on); }   // R11: the keeper lifts it for a while
function rrTaken() { return (G.rr && G.rr.plate ? 0.85 : 1) * (cursed() ? 1.25 : 1); }

const WD = { built: false, cv: null, torch: { t: 0, cd: 0, lit: 0 }, near: null, nearKey: '', id: 1, props: [], braz: [], amb: null, roll: -1, torchRes: '' };
// every uncertain result rolls here; tests may force the next roll with WD.roll = 0..1
function wroll() { if (WD.roll >= 0) { const r = WD.roll; WD.roll = -1; return r; } return Math.random(); }

/* ---------------- the route ---------------- */
const ZONES = {
  ruin:   { n: '폐허',   ci: C.OR, css: '#ffb347', el: 0.3, rew: '보너스방', risk: '횃불 퍼즐', odds: '횃불: 포탈 50% · 매복 30% · 저주+유물 20%' },
  vault:  { n: '보물고', ci: C.YL, css: '#ffd166', el: 0.5, rew: '상자 2개', risk: '수호자 3기', odds: '봉인 상자 2개 · 영웅 등급 이상 30%' },
  shrine: { n: '제단실', ci: C.R3, css: '#ff6b6b', el: 0.3, rew: '슬롯 피해 2배', risk: '체력 소모', odds: '피의 제단: 성공 70% · 비석' },
  spring: { n: '샘터',   ci: C.B3, css: '#4aa8ff', el: 0,   rew: '버프 샘 2개', risk: '', odds: '버프 샘 2개 · 비석' },
  nest:   { n: '둥지',   ci: C.V2, css: '#a68cff', el: 1,   rew: '상자 확정', risk: '', odds: '방을 비우면 등급 상자 100%' },
};
const ZONE_KEYS = ['ruin', 'vault', 'shrine', 'spring', 'nest'];
// wave -> tier (0 camp, odd = fork, 2/4/6 = zone room, 7 = the tyrant's room); TIER_END: that wave opens the path
const TIER_OF = [0, 0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7];
const TIER_END = [0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0];
let ROOM_HEAL = 0.13;   // R11: the keeper fights now (about 9% of the damage, intercepts, light) -> rooms heal less
const RT = { rooms: [], cors: [], walk: [], act: {}, node: 0, cur: 0, from: -1, pick: -1, start: { x: 300, y: 300 } };
function shuf(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function rmk(kind, tier, x0, y0, w, h, extra) {
  const r = Object.assign({ id: RT.rooms.length, kind: kind, tier: tier, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x0 + w), y1: Math.round(y0 + h), seen: false, visited: false, zone: '', side: -1, exits: [], ins: [], elRoll: false }, extra || {});
  RT.rooms.push(r); return r;
}
function cmk(a, b, x) {            // a vertical corridor from room a (below) up to room b (above), centred on x
  const c = { id: RT.cors.length, from: a.id, to: b.id, cx: Math.round(x), x0: Math.round(x) - 17, x1: Math.round(x) + 17, y0: b.y1 - 2, y1: a.y0 + 2, open: false, shut: false };
  a.exits.push(c.id); b.ins.push(c.id); RT.cors.push(c); return c;
}
function rfin(r) { r.cx = (r.x0 + r.x1) / 2; r.cy = (r.y0 + r.y1) / 2; r.wx0 = r.x0 + 7; r.wx1 = r.x1 - 7; r.wy0 = r.y0 + 14; r.wy1 = r.y1 - 5; }
function zoneSlots() {
  for (let t = 0; t < 60; t++) {
    const a = shuf(ZONE_KEYS.slice().concat([['vault', 'shrine', 'spring', 'nest'][rndi(0, 3)]]));
    if (a[0] !== a[1] && a[2] !== a[3] && a[4] !== a[5]) return a;
  }
  return ['ruin', 'vault', 'shrine', 'spring', 'nest', 'vault'];
}
function routeBuild() {
  RT.rooms.length = 0; RT.cors.length = 0; RT.from = -1; RT.pick = -1;
  const slots = zoneSlots();
  const c0 = 300 + rnd(-25, 25), chh = rndi(280, 320);
  const camp = rmk('camp', 0, c0 - 95, -chh, 190, chh);
  let cx = clamp(c0 + rnd(-30, 30), camp.x0 + 40, camp.x1 - 40), top = camp.y0, prev = [camp], fc = 300;
  for (let t = 0; t < 3; t++) {
    const L = rndi(56, 90), fh = rndi(180, 214);
    fc = t === 0 ? clamp(cx + rnd(-28, 28), 256, 344) : clamp(fc + rnd(-22, 22), 256, 344);
    const fork = rmk('fork', 1 + 2 * t, fc - 100, top - L - fh, 200, fh);
    if (t === 0) cmk(camp, fork, cx); else { cmk(prev[0], fork, prev[0].x1 - 33); cmk(prev[1], fork, prev[1].x0 + 33); }
    const L2 = rndi(50, 80), zy1 = fork.y0 - L2;
    const wl = rndi(196, 226), hl = rndi(250, 320), wr = rndi(196, 226), hr = rndi(250, 320);
    const zl = rmk('zone', 2 + 2 * t, fc - 12 - wl, zy1 - hl, wl, hl, { side: 0, zone: slots[2 * t] });
    const zr = rmk('zone', 2 + 2 * t, fc + 12, zy1 - hr, wr, hr, { side: 1, zone: slots[2 * t + 1] });
    cmk(fork, zl, fc - 70); cmk(fork, zr, fc + 70);
    prev = [zl, zr]; top = Math.min(zl.y0, zr.y0);
  }
  const L = rndi(60, 90), bh = rndi(280, 310), bc = clamp(fc + rnd(-15, 15), 140, 460);
  const boss = rmk('boss', 7, bc - 125, top - L - bh, 250, bh);
  cmk(prev[0], boss, prev[0].x1 - 33); cmk(prev[1], boss, prev[1].x0 + 33);
  // shift everything so the top wall is at y >= 40 and leave room below for the bonus room
  const dy = 44 - boss.y0;
  for (const r of RT.rooms) { r.y0 += dy; r.y1 += dy; rfin(r); }
  for (const c of RT.cors) { c.y0 += dy; c.y1 += dy; const a = RT.rooms[c.from], b = RT.rooms[c.to]; c.wx0 = c.x0 + 6; c.wx1 = c.x1 - 6; c.wy0 = b.wy1 - 12; c.wy1 = a.wy0 + 12; }
  WORLD.w = 600; WORLD.h = camp.y1 + 40;
  BRW.y1 = WORLD.h - 14; BRW.y0 = BRW.y1 - 190; BR.y0 = BRW.y0 + 20; BR.y1 = BRW.y1 - 12;
  AR.x0 = 8; AR.y0 = 8; AR.x1 = WORLD.w - 8; AR.y1 = WORLD.h - 8;
  HAR.x0 = 10; HAR.y0 = 10; HAR.x1 = WORLD.w - 10; HAR.y1 = WORLD.h - 10;
  RT.start = { x: Math.round(camp.cx), y: camp.y1 - 62 };
  RT.node = camp.id; RT.cur = camp.id; camp.seen = camp.visited = true; RT.rooms[1].seen = true; RT.act = {}; RT.act[camp.id] = 1;
  // camp decor: four pillars, a campfire brazier at the top and one on each side
  WD.props = [
    { k: 'prop_pillar', x: camp.x0 + 10, y: camp.y0 + 26 }, { k: 'prop_pillar', x: camp.x1 - 10, y: camp.y0 + 26 },
    { k: 'prop_pillar', x: camp.x0 + 10, y: camp.y1 - 10 }, { k: 'prop_pillar', x: camp.x1 - 10, y: camp.y1 - 10 },
    { k: 'prop_brazier', x: camp.x0 + 9, y: Math.round(camp.cy) }, { k: 'prop_brazier', x: camp.x1 - 9, y: Math.round(camp.cy) },
  ];
  WD.braz = [[camp.x0 + 9, Math.round(camp.cy) - 6], [camp.x1 - 9, Math.round(camp.cy) - 6]];
  for (const r of RT.rooms) if (r.kind === 'boss') { WD.props.push({ k: 'prop_brazier', x: r.x0 + 12, y: r.y1 - 30 }, { k: 'prop_brazier', x: r.x1 - 12, y: r.y1 - 30 }); WD.braz.push([r.x0 + 12, r.y1 - 36], [r.x1 - 12, r.y1 - 36]); }
  routeWalk();
}
// the walkable set = the active room(s) + the open corridors (feet rects). Active = the room of this wave, plus the
// rooms behind open doors while the path is open. Nothing can be knocked across a gap into another room.
function routeWalk() {
  RT.walk.length = 0;
  for (const c of RT.cors) if (c.open) { RT.act[c.from] = 1; RT.act[c.to] = 1; }
  for (const r of RT.rooms) if (RT.act[r.id]) RT.walk.push([r.wx0, r.wy0, r.wx1, r.wy1]);
  for (const c of RT.cors) if (c.open) RT.walk.push([c.wx0, c.wy0, c.wx1, c.wy1]);
}
function routeAct(id) { RT.act = {}; RT.act[id] = 1; routeWalk(); }
function walkIn(x, y, m) { m = m || 0; const L = RT.walk; for (let i = 0; i < L.length; i++) { const r = L[i]; if (x >= r[0] - m && x <= r[2] + m && y >= r[1] - m && y <= r[3] + m) return true; } return !L.length; }
function walkFix(e) {
  const L = RT.walk; if (!L.length) return;
  let bd = 1e12, bx = e.x, by = e.y;
  for (let i = 0; i < L.length; i++) {
    const r = L[i];
    if (e.x >= r[0] && e.x <= r[2] && e.y >= r[1] && e.y <= r[3]) return;
    const x = clamp(e.x, r[0], r[2]), y = clamp(e.y, r[1], r[3]), d = (x - e.x) * (x - e.x) + (y - e.y) * (y - e.y);
    if (d < bd) { bd = d; bx = x; by = y; }
  }
  e.x = bx; e.y = by;
}
function roomAt(x, y) { for (const r of RT.rooms) if (x >= r.wx0 - 1 && x <= r.wx1 + 1 && y >= r.wy0 - 1 && y <= r.wy1 + 1) return r; return null; }
function roomName(r) { return !r ? '' : r.kind === 'camp' ? '야영지' : r.kind === 'fork' ? '갈림길' : r.kind === 'boss' ? '폭군의 방' : ZONES[r.zone].n; }
// R14: the fork door card — the one place the choice is shown. 3 lines: where (side + room), the reward, the risk.
// Elite: a scouted room says only what is there (나옴! / 없음); before scouting the zone's chance (certain = said plainly)
function forkElite(r) { const z = ZONES[r.zone]; if (r.scouted && r.elPre !== undefined) return r.elPre ? '정예 나옴!' : '정예 없음'; return z.el >= 1 ? '정예 나옴!' : z.el <= 0 ? '정예 없음' : '정예 ' + Math.round(z.el * 100) + '%'; }
function forkCard(r, left) {
  const z = ZONES[r.zone], nm = r.nem && !(G.nemMet && G.nemMet[r.nem]) ? nemById(r.nem) : null;
  return { name: z.n, title: left ? '◀ ' + z.n : z.n + ' ▶', rew: z.rew, risk: nm ? '숙적 ' + nm.nm + ' · ' + nm.lv + '단계' : forkElite(r) + (z.risk ? ' · ' + z.risk : ''), css: z.css, nem: !!nm };
}
// a spawn point inside the hero's room: off-screen when the room allows it, never closer than 70
function routePoint(q) {
  const r = RT.rooms[RT.cur >= 0 ? RT.cur : RT.node] || RT.rooms[RT.node];
  if (!r) { q.x = H.x; q.y = H.y - 90; return; }
  let bs = -1, bx = r.cx, by = r.wy0 + 8;
  for (let i = 0; i < 16; i++) {
    const x = rnd(r.wx0 + 6, r.wx1 - 6), y = rnd(r.wy0 + 6, r.wy1 - 6), dx = x - H.x, dy = y - H.y, d2 = dx * dx + dy * dy;
    if (d2 < 70 * 70) continue;
    const off = x < VIS.x0 - 6 || x > VIS.x1 + 6 || y < VIS.y0 - 6 || y > VIS.y1 + 6;
    const sc = off ? 4e6 - d2 : d2;              // off-screen and near first, else as far as the room allows
    if (sc > bs) { bs = sc; bx = x; by = y; }
  }
  q.x = bx; q.y = by;
}
function bossPoint(q) { const r = RT.rooms[RT.rooms.length - 1]; if (!r || roomAt(H.x, H.y) !== r) { routePoint(q); q.y = Math.min(q.y, H.y - 60); return; } q.x = r.cx; q.y = r.wy0 + 34; }
// the last wave of a room: open its door(s). Returns false when this wave does not end a room.
function routeEnd(w) {
  if (!TIER_END[w] || !RT.rooms.length) return false;
  const r = RT.rooms[RT.cur >= 0 ? RT.cur : RT.node];
  if (!r || !r.exits.length || r.tier !== TIER_OF[w]) return false;
  let n = 0;
  for (const id of r.exits) { const c = RT.cors[id]; if (c.shut) continue; c.open = true; RT.rooms[c.to].seen = true; n++; }
  if (!n) return false;
  routeWalk(); G.travel = true; RT.from = r.id; RT.pick = -1;
  if (r.zone === 'nest') { dropLoot(H.x, H.y - 10, rndi(2, 3), 'chest'); }
  healHero(H.mhp * ROOM_HEAL, true);              // a cleared room = a short rest
  const fork = r.kind === 'fork', gate = r.tier === 6;
  const hl = '체력 ' + Math.round(ROOM_HEAL * 100) + '% 회복';
  banner(w + ' 웨이브 클리어', 'g', r.zone === 'nest' ? '둥지 보상 · 등급 상자 · ' + hl : fork ? hl : gate ? hl + ' · 폭군의 문이 열렸습니다' : hl + ' · 길이 열렸습니다', 'w', 1.8, 'icon_star', 3);
  explain(fork ? 'fork' : 'path');
  partyScout(r);                                  // R10-3: the keeper flies ahead and reports
  return true;
}
// fork: choose a door (tap on the prompt, or walk into its corridor). The other door shuts for good.
function forkPick(i) {
  const f = RT.rooms[RT.from];
  if (!G.travel || !f || f.kind !== 'fork') return false;
  const c = RT.cors[f.exits[i | 0]]; if (!c || c.shut) return false;
  if (RT.pick === (i | 0)) return true;
  for (const id of f.exits) if (id !== c.id) { RT.cors[id].shut = true; RT.cors[id].open = false; }
  RT.act = {}; RT.act[f.id] = 1; routeWalk(); RT.pick = i | 0;
  const t = RT.rooms[c.to];
  banner(ZONES[t.zone].n + '로 갑니다', 'y', '보상 ' + ZONES[t.zone].rew, 'w', 1.6, 'icon_star', 4);   // R14: a short summary
  FKU.pickT = G.time;
  sfx('card');
  return true;
}
// walking into the next room starts its first wave; every door closes behind the hero
function enterRoom(r) {
  funEnd(false); FUN.wait = 0;                    // R23: a happening stays in its room
  for (const c of RT.cors) { if (c.open) c.open = false; if (c.to !== r.id && RT.rooms[c.to].tier === r.tier) c.shut = true; }
  routeAct(r.id);
  RT.node = r.id; r.visited = r.seen = true; G.travel = false; RT.from = -1;
  const w = G.wave + 1;
  startWave(w);
  let el = false;
  const nemOn = r.kind === 'zone' && r.nem && !(G.nemMet && G.nemMet[r.nem]) && !!nemById(r.nem);
  if (r.kind === 'zone' && !nemOn) {
    const z = ZONES[r.zone];
    if (r.elPre !== undefined ? r.elPre : z.el > 0 && Math.random() < z.el) { const q = G.queue[G.qLen++]; q.t = Math.random() < 0.5 ? T_ELITE_A : T_ELITE_B; routePoint(q); q.vr = 0; el = true; }
  }
  r.elRoll = el;
  banner(waveNo() + ' 웨이브 · ' + roomName(r), w === WAVE_COUNT ? 'r' : 'y', w === WAVE_COUNT ? '폭군이 깨어난다 · 이 방에서는 회복 절반' : '적 ' + G.waveN + '마리' + (r.kind === 'zone' ? (nemOn ? ' · 숙적!' : ' · 정예 ' + (el ? '출현!' : '없음')) : ''), 'w', 1.5, undefined, 3);
  if (w === WAVE_COUNT) healHero(H.mhp * BOSS_REST_HEAL, true);
  lifeRoom(r);                                    // R22: the keeper's briefing
  if (nemOn) nemEnter(r);                         // R18: the nemesis steps out (in place of the room's elite)
}
function routeTravel() {
  const r = RT.cur >= 0 ? RT.rooms[RT.cur] : null;
  if (r && r.tier === TIER_OF[G.wave] + 1 && H.y < r.wy1 - 16) enterRoom(r);
}
// where to walk now (the arrow and the test bots use it): the open door, then the next room
function routeGoal() {
  if (!G.travel) return null;
  const f = RT.rooms[RT.from]; if (!f) return null;
  let c = null; for (const id of f.exits) { const k = RT.cors[id]; if (k.open && !k.shut) { if (!c || (RT.pick >= 0 && f.exits[RT.pick] === id)) c = k; } }
  if (!c) return null;
  const t = RT.rooms[c.to];
  if (RT.cur === f.id) return { x: c.cx, y: f.wy0 - 4, c: c.id, n: f.exits.filter(function (id) { return !RT.cors[id].shut; }).length };
  return { x: c.cx, y: Math.min(t.wy1 - 30, t.cy + 40), c: c.id, n: 1 };
}
function corAt(x, y) { for (const c of RT.cors) if (c.open && x >= c.wx0 && x <= c.wx1 && y >= c.wy0 && y <= c.wy1) return c; return null; }

/* ---------------- placement ---------------- */
function objAdd(k, x, y, extra) {
  const o = Object.assign({ id: WD.id++, k: k, x: Math.round(x), y: Math.round(y), used: false, found: false, st: 0, t: 0, room: -1 }, extra || {});
  OBJ.push(o); return o;
}
function objFree(x, y, minD) {
  for (const o of OBJ) { const dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy < minD * minD) return false; }
  return true;
}
// fx/fy = 0..1 across the room's usable middle; jitter and spacing keep objects apart and away from the doors
function objIn(k, r, fx, fy, extra) {
  const x0 = r.wx0 + 22, x1 = r.wx1 - 22, y0 = r.wy0 + 30, y1 = r.wy1 - 18;
  for (let i = 0; i < 30; i++) {
    const x = x0 + (x1 - x0) * clamp(fx + rnd(-0.1, 0.1), 0, 1), y = y0 + (y1 - y0) * clamp(fy + rnd(-0.08, 0.08), 0, 1);
    if (objFree(x, y, 44)) return objAdd(k, x, y, Object.assign({ room: r.id }, extra || {}));
  }
  return objAdd(k, x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy, Object.assign({ room: r.id }, extra || {}));
}
function pick3() { return shuf(RRELICS.map(function (r) { return r.id; })).slice(0, 3); }
function objPlace() {
  OBJ.length = 0; WD.id = 1;
  for (const r of RT.rooms) {
    if (r.kind === 'camp') objIn('smith', r, 0.5, 0.18, { opts: pick3() });
    else if (r.kind === 'fork' && r.tier === 1) objIn('cage', r, 0.5, 0.32);   // R11: the keeper waits here (removed when not needed)
    else if (r.zone === 'ruin') { objIn('torch', r, 0.12, 0.2); objIn('torch', r, 0.88, 0.32); objIn('torch', r, 0.5, 0.85); objIn('stele', r, 0.1, 0.9); }
    else if (r.zone === 'vault') { objIn('chest', r, 0.25, 0.35); objIn('chest', r, 0.75, 0.6); }
    else if (r.zone === 'shrine') { objIn('altar', r, 0.5, 0.3); objIn('stele', r, 0.18, 0.78); }
    else if (r.zone === 'spring') { objIn('fountain', r, 0.28, 0.4); objIn('fountain', r, 0.72, 0.66); objIn('stele', r, 0.82, 0.12); }
  }
}
function worldReset() {
  routeBuild();
  buildWorldFloor();
  objPlace();
  propsBuild();                                   // R21b: pots, crates, barrels, bones, candles, webs, puddles
  nemPlace();                                     // R18: nemeses of this floor wait in zone rooms
  funEnd(false); FUN.wait = 0;
  G.bonusT = 0; G.bonusRet = null; G.rr = {}; G.travel = false; G.curseW = 0; WD.near = null; WD.nearKey = ''; WD.amb = null; WD.roll = -1; WD.torchRes = '';
  WD.torch.t = 0; WD.torch.cd = 0; WD.torch.lit = 0;
  camSnap();
}

/* ---------------- collisions: rooms, open corridors, the bonus room ---------------- */
function roomBlock(e, hero) {
  if (hero && G.bonusT > 0) { e.x = clamp(e.x, BR.x0, BR.x1); e.y = clamp(e.y, BR.y0, BR.y1); return; }
  if (hero) { const r = roomAt(e.x, e.y); if (r && !RT.act[r.id]) { RT.node = r.id; routeAct(r.id); } }   // placed in another room (a jump / a test): that room is the one now
  walkFix(e);
}

/* ---------------- per-frame ---------------- */
function nearObj(o, r) { const dx = o.x - H.x, dy = o.y - H.y; return dx * dx + dy * dy < r * r; }
function worldUpdate(dt) {
  WD.near = null;
  if (H.st === H_DEAD) return;
  if (G.bonusT > 0) {
    G.bonusT -= dt;
    let left = 0; for (const o of ORBS) if (o.on && (o.k === 6 || o.k === 7) && o.x > BRW.x0 && o.x < BRW.x1 && o.y > BRW.y0 && o.y < BRW.y1) left++;
    WD.near = { key: 'bonus' + Math.ceil(G.bonusT), s: '보너스 방 · ' + Math.ceil(G.bonusT) + '초' };   // R20: short prompts only (they covered the field)
    if (G.bonusT <= 0 || (left === 0 && G.bonusT < 27)) bonusExit();
    return;
  }
  // where am I on the route
  const here = roomAt(H.x, H.y);
  RT.cur = here ? here.id : -1;
  if (here && !here.seen) here.seen = true;
  if (G.travel) {
    const f = RT.rooms[RT.from];
    if (f && f.kind === 'fork' && RT.pick < 0) { const c = corAt(H.x, H.y); if (c && c.from === f.id) forkPick(f.exits.indexOf(c.id)); }
  }
  // ambush (torch result): all ambushers down -> a graded chest
  if (WD.amb && WD.amb.on) {
    let n = 0; for (const e of ENEMIES) if (e.on && e.chest === -1 && e.st !== E_DIE) n++;
    if (n === 0) { WD.amb.on = false; dropLoot(WD.amb.x, WD.amb.y, rndi(2, 3), 'chest'); banner('매복 격퇴', 'y', '등급 상자가 나왔습니다', 'w', 1.4, 'icon_gold', 3); sfx('jackpot'); sayKey('ambush_clear', null, 'joy'); }
  }
  const T = WD.torch;
  if (T.cd > 0) { T.cd -= dt; if (T.cd <= 0) toast('횃불을 다시 밝힐 수 있습니다', 'c'); }
  if (T.t > 0) { T.t -= dt; if (T.t <= 0 && T.lit < 3) torchFail(); }
  for (const o of OBJ) {
    if (o.used && o.k !== 'chest') continue;
    if (EXPLS[o.k] && !explSeen(o.k) && nearObj(o, 46) && explain(o.k)) continue;   // R10: first meeting explains it first
    if (o.k === 'altar' && nearObj(o, 26)) {
      WD.near = { key: 'altar' + o.id + '_' + (G.gold | 0), s: '피의 제단', b: [['altar', o.id * 10, '피 바치기', '체력 25% · 성공 70%'], ['altar', o.id * 10 + 1, '금화 걸기', '금화 ' + (G.gold | 0) + ' · 반반']] };
    } else if (o.k === 'stele') {
      if (nearObj(o, 20)) {
        o.t += dt;
        WD.near = { key: 'stele' + o.id + '_' + Math.ceil((2 - o.t) * 10), s: '해독 중 ' + Math.max(0, 2 - o.t).toFixed(1) + '초' };
        if (o.t >= 2) steleRead(o);
      } else if (o.t > 0) o.t = Math.max(0, o.t - dt * 2);
    } else if (o.k === 'chest') {
      if (o.st === 0 && nearObj(o, 18)) chestUnseal(o);
      else if (o.st === 0 && nearObj(o, 44)) WD.near = { key: 'chs' + o.id, s: '봉인된 상자 · 수호자 3기' };
      else if (o.st === 1) {
        let n = 0; for (const e of ENEMIES) if (e.on && e.chest === o.id && e.st !== E_DIE) n++;
        if (nearObj(o, 70)) WD.near = { key: 'chest' + o.id + '_' + n, s: '수호자 ' + n + '기 남음' };
        if (n === 0) chestOpen(o);
      }
    } else if (o.k === 'smith' && nearObj(o, 26)) {
      const have = oreHave(), can = have >= SMITH_COST;
      if (can) {
        o.t += dt;
        const b = o.opts.map(function (id, i) { const r = RRELICS.find(function (x) { return x.id === id; }); return ['smith', i, r.n, r.d]; });
        WD.near = { key: 'smith' + o.id + Math.ceil(5 - o.t) + '_' + have, s: '대장장이 · 광석 ' + SMITH_COST + ' · ' + Math.max(1, Math.ceil(5 - o.t)) + '초 뒤 자동', b: b, smith: true };
        if (o.t >= 5) smithBuy(o, 0);
      } else {
        // R11: not enough ore -> no buttons, nothing to tap; one line with the real numbers, the shortfall in colour
        o.t = 0;
        WD.near = { key: 'smithx' + o.id + '_' + have, s: '광석 ' + SMITH_COST + ' 필요 · ', short: (SMITH_COST - have) + ' 부족', smith: true, poor: true };
      }
    } else if (o.k === 'smith') o.t = 0;
    else if (o.k === 'torch' && T.cd <= 0 && !o.used && nearObj(o, 16)) torchLight(o);
    else if (o.k === 'torch' && T.cd <= 0 && !o.used && T.lit === 0 && nearObj(o, 40)) WD.near = { key: 'tq' + o.id, s: '횃불 3개 · 20초' };
    else if (o.k === 'fountain' && nearObj(o, 15)) fountainUse(o);
    else if (o.k === 'portal' && nearObj(o, 14)) bonusEnter(o);
  }
  if (!WD.near && (T.t > 0 || T.cd > 0) && OBJ.some(function (o) { return o.k === 'torch' && nearObj(o, 140); })) {
    WD.near = T.cd > 0 ? { key: 'tcd' + Math.ceil(T.cd), s: '횃불 꺼짐 · ' + Math.ceil(T.cd) + '초' } : { key: 'tt' + T.lit + Math.ceil(T.t), s: '횃불 ' + T.lit + '/3 · ' + Math.ceil(T.t) + '초' };
  }
  // the route prompt: which way, and what is behind each door
  if (!WD.near && G.travel) {
    const f = RT.rooms[RT.from];
    if (f && f.kind === 'fork' && RT.pick < 0 && RT.cur === f.id) {
      // R14: no prompt at a fork — the door cards are the choice (one place only)
    } else if (f && RT.cur === f.id) {
      WD.near = { key: 'path' + f.id, s: f.tier === 6 ? '폭군의 문' : '길이 열렸다' };
    }
  }
}

/* ---------------- object actions ---------------- */
function objById(id) { return OBJ.find(function (o) { return o.id === +id; }); }
// R10-2: the altar is a gamble with its odds on the button: blood (70% slot x2 for 3 waves) or gold (50/50)
function altarOffer(o, i) {
  if (!o || o.used || G.state !== ST_RUN) return false;
  if ((i | 0) === 1) {
    if ((G.gold | 0) <= 0) { toast('걸 금화가 없습니다', 'd', undefined, 4); return false; }
    o.used = true; const bet = G.gold | 0;
    if (wroll() < 0.5) { G.gold += bet; o.res = 'gold_win'; banner('도박 성공', 'y', '확률 50% · 금화 ' + bet + ' → ' + (bet * 2), 'w', 1.6, 'icon_gold', 4); sfx('jackpot'); }
    else { G.gold = 0; o.res = 'gold_lose'; banner('도박 실패', 'r', '확률 50% · 금화를 모두 잃었습니다', 'w', 1.6, 'icon_gold', 4); sfx('miss'); }
    ring(o.x, o.y - 6, 4, 40, 0.5, C.YL, 0);
    lifeSay(o.res === 'gold_win' ? 'alt_gw' : 'alt_gl', null, o.res === 'gold_win' ? 'wow' : 'worry', 2);   // R22
    return true;
  }
  o.used = true;
  H.hp = Math.max(1, H.hp - H.mhp * 0.25);
  if (wroll() < 0.7) { G.altarT = 3 * WAVE_T; o.res = 'blood_win'; buffFrom(o.x, o.y); banner('제단이 응답했다', 'r', '성공(70%) · 3웨이브 동안 슬롯 피해 2배', 'w', 1.0, 'icon_heart', 4); }   // R12: a chip appears → 1.0 s banner
  else { o.res = 'blood_lose'; banner('제단이 침묵했다', 'd', '실패(30%) · 체력만 잃었습니다', 'w', 1.8, 'icon_heart', 4); }
  flash(C.R2, 0.3); shake(0.4); sfx('hurt'); ring(o.x, o.y - 6, 4, 40, 0.5, C.R3, 0);
  burst(o.x, o.y - 8, 16, [C.R2, C.R3, C.OR], 60, 0.6);
  lifeSay(o.res === 'blood_win' ? 'alt_bw' : 'alt_bl', null, o.res === 'blood_win' ? 'cheer' : 'worry', 2);   // R22
  return true;
}
function steleRead(o) {
  o.used = true; o.t = 2;
  const s = 15 + 5 * G.wave; addSouls(s); MS.frag = (MS.frag | 0) + 1; saveMeta();
  toast('비석 해독 · 영혼 +' + s + ' · 도감 조각 +1', 'p', 'icon_gem', 4);
  ring(o.x, o.y - 10, 4, 34, 0.45, C.V2, 0); sfx('rare');
  compSay('stele', null, 'wow', 2);
}
function chestUnseal(o) {
  o.st = 1;
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, e = spawnEnemy(2, o.x + Math.cos(a) * 26, o.y + Math.sin(a) * 20, i === 0 ? 1 : 0); if (e) e.chest = o.id; }
  banner('봉인 해제', 'y', '수호자 3기를 물리치면 열립니다', 'w', 1.6, 'icon_kills', 4);
  keeperBind(o);
  sfx('boss'); shake(0.3);
}
function chestOpen(o) {
  cntAdd('chest', 1);   // R23
  o.st = 2; o.used = true;
  const g = wroll() < 0.3 ? (Math.random() < 0.2 ? 4 : 3) : 2; o.grade = g;
  dropLoot(o.x, o.y + 6, g, 'chest');
  // R25: the chest's grade is told through revealFx (the longer the wait, the better the chest)
  revealFx(g, 'wchest', { onReveal: function () {
    banner('보물상자 개방', 'y', GRADES[g].n + ' 상자' + (g >= 3 ? ' · 30%를 뚫었습니다!' : ' · 영웅 이상은 30%'), 'w', 1.6, 'icon_gold', 3);
    burst(o.x, o.y - 6, 18, [C.YL, C.BR3, C.CR], 70, 0.6);
    lifeSay('chestopen', null, 'joy', 2);   // R22
  } });
}
function smithBuy(o, i) {
  if (!o || o.used || G.state !== ST_RUN) return false;
  if (oreHave() < SMITH_COST) return false;
  const r = RRELICS.find(function (x) { return x.id === o.opts[i | 0]; }); if (!r) return false;
  orePay(SMITH_COST); saveMeta();
  G.rr[r.id] = 1; o.used = true;
  lifeSay('smithbuy', null, 'cheer', 2);   // R22
  banner(r.n, 'y', '이번 판 유물 · ' + r.d, 'w', 1.8, 'icon_mom', 4); sfx('buy'); powerBump();
  for (let k = 0; k < 10; k++) particle(o.x + rnd(-4, 4), o.y - 10, rnd(-50, 50), rnd(-80, -30), 160, 0.5, k & 1 ? C.OR : C.YL, 1);
  return true;
}
function torchLight(o) {
  const T = WD.torch;
  o.used = true; T.lit++; sfx('ding');
  burst(o.x, o.y - 14, 8, [C.OR, C.YL], 40, 0.4);
  if (T.lit === 1) T.t = 20;
  if (T.lit >= 3) { T.t = 0; torchOutcome(); if (WD.torchRes) lifeSay('torch_' + WD.torchRes, null, WD.torchRes === 'portal' ? 'wow' : 'worry', 2); }   // R22
  else toast('횃불 ' + T.lit + ' / 3 · 20초 안에 모두 밝히세요', 'y', undefined, 4);
}
// R10-2: three torches are no longer a sure secret room: portal 50% / ambush 30% / curse + relic 20%
function torchOutcome() {
  let cx = 0, cy = 0, n = 0, room = -1; for (const t of OBJ) if (t.k === 'torch') { cx += t.x; cy += t.y; n++; room = t.room; }
  cx /= n; cy /= n;
  const r = wroll();
  if (r < 0.5) {
    WD.torchRes = 'portal';
    const p = objAdd('portal', cx, cy, { room: room });
    banner('비밀 포탈', 'c', '확률 50% · 보너스 방이 열렸습니다', 'w', 1.8, 'icon_star', 4); sfx('fate'); ring(p.x, p.y - 6, 4, 50, 0.6, C.B3, 0);
  } else if (r < 0.8) {
    WD.torchRes = 'ambush'; WD.amb = { x: cx, y: cy, on: true };
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4, e = spawnEnemy(randomFoe(), cx + Math.cos(a) * 44, cy + Math.sin(a) * 32, 0); if (e) e.chest = -1; }
    const el = spawnEnemy(Math.random() < 0.5 ? T_ELITE_A : T_ELITE_B, cx, cy - 26, 0); if (el) el.chest = -1;
    banner('매복!', 'r', '확률 30% · 모두 쓰러뜨리면 등급 상자', 'w', 1.8, 'icon_kills', 4); sfx('boss'); shake(0.45); flash(C.R2, 0.25);
  } else {
    WD.torchRes = 'curse';
    G.curseW = G.wave + 2; buffFrom(cx, cy);
    const free = RRELICS.filter(function (x) { return !G.rr[x.id]; });
    if (free.length) { const rel = free[rndi(0, free.length - 1)]; G.rr[rel.id] = 1; powerBump(); banner('저주와 유물', 'p', '확률 20% · ' + rel.n + '(' + rel.d + ') · 3웨이브 동안 받는 피해 +25%', 'w', 1.0, 'icon_mom', 4); }
    else { addSouls(40); banner('저주와 유물', 'p', '확률 20% · 영혼 +40 · 3웨이브 동안 받는 피해 +25%', 'w', 1.0, 'icon_mom', 4); }
    sfx('thud'); flash(C.V2, 0.15); ring(cx, cy - 6, 4, 50, 0.6, C.V2, 0);   // R26: a curse is a low single thud, not a fanfare
  }
}
function torchFail() {
  const T = WD.torch; T.lit = 0; T.cd = 15;
  for (const o of OBJ) if (o.k === 'torch') o.used = false;
  toast('횃불이 꺼졌습니다 · 15초 뒤 다시 도전', 'd', undefined, 3); sfx('miss');
}
function fountainUse(o) {
  cntAdd('fountain', 1);   // R23
  o.used = true;
  // R12: the heal is a popup only (no chip); the attack buff is a chip → popup + fly-in, 1.0 s banner
  lifeFountain(H.hp < H.mhp * 0.7);   // R22
  const fh = ascRule(15) ? 0.15 : 0.3, fp = Math.round(fh * 100);   // R30.1: 심연 등급 15 halves the spring
  if (H.hp < H.mhp * 0.7) { H.hp = Math.min(H.mhp, H.hp + H.mhp * fh); buffPopup(o.x, o.y, '체력 +' + fp + '%', '#6ff2b0'); banner('버프 샘', 'g', '체력 ' + fp + '% 회복', 'w', 1.4, 'icon_heart', 4); sfx('buff'); }
  else { AI.buf.atk = 8; buffFrom(o.x, o.y); banner('버프 샘', 'c', '8초 동안 공격 +25%', 'w', 1.0, 'icon_atk', 4); sfx('buff'); }
  ring(o.x, o.y - 2, 4, 30, 0.45, C.B3, 0);
}
function bonusEnter(o) {
  o.used = true;
  LIFE.bonusT = 1.2;   // R22: a line once inside
  G.bonusRet = { x: o.x, y: o.y + 22 };
  G.bonusT = 30;
  H.x = (BR.x0 + BR.x1) / 2; H.y = BR.y1 - 12; camSnap();
  for (let i = 0; i < 14; i++) { const g = Math.random() < 0.12 ? 4 : Math.random() < 0.35 ? 3 : Math.random() < 0.6 ? 2 : 1; const l = dropLoot(rnd(BR.x0 + 8, BR.x1 - 8), rnd(BR.y0 + 8, BR.y1 - 40), g, 'loot'); if (l) { l.vx = 0; l.vy = 0; } }
  dropLoot((BR.x0 + BR.x1) / 2, BR.y0 + 14, 3, 'chest');
  banner('보너스 방', 'c', '30초 동안 전리품을 모으세요', 'w', 1.0, 'icon_gold', 4); sfx('legend'); flash(C.B3, 0.3);
}
function bonusExit() {
  G.bonusT = 0;
  for (const o of ORBS) if (o.on && (o.k === 6 || o.k === 7) && o.x > BRW.x0 && o.x < BRW.x1 && o.y > BRW.y0 && o.y < BRW.y1) { o.pull = true; o.x = H.x; o.y = H.y; }  // leftovers come along
  const r = G.bonusRet || { x: arenaCX(), y: arenaCY() };
  H.x = r.x; H.y = r.y; camSnap();
  toast('보너스 방을 나왔습니다', 'c', undefined, 3); flash(C.B3, 0.2);
}
function objAct(id, i) { const o = objById(id); if (o && o.k === 'altar') return altarOffer(o, i); return false; }

/* ---------------- FateAI view of the world objects ---------------- */
function worldObjects(hx, hy) {
  const r = [];
  for (const o of OBJ) {
    if (o.k === 'portal' && o.used) continue;
    if (o.room >= 0 && RT.rooms[o.room] && !RT.rooms[o.room].seen) continue;   // R10-2: rooms not yet seen stay hidden
    const dx = o.x - hx, dy = o.y - hy;
    r.push({ kind: o.k, name: OBJ_NAME[o.k], used: !!o.used, found: !!o.found, x: o.x, y: o.y, dist: Math.round(Math.sqrt(dx * dx + dy * dy)), id: o.id });
  }
  return r;
}

/* ---------------- floor (pre-rendered once per run: the route changes every run) ---------------- */
function buildWorldFloor() {
  const W = WORLD.w, Hh = WORLD.h;
  let cv = WD.cv; if (!cv || cv.width !== W || cv.height !== Hh) { cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; }
  const f = cv.getContext('2d'); noSmooth(f);
  const P = function (ci, x, y, w, h) { f.fillStyle = PAL[ci]; f.fillRect(x, y, w, h); };
  let seed = 11 + ((Math.random() * 1e6) | 0);
  function hr() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  P(C.K, 0, 0, W, Hh);
  for (let i = 0; i < 1400; i++) P(hr() < 0.6 ? C.D1 : C.D2, (hr() * W) | 0, (hr() * Hh) | 0, 1, 1);   // the dark around the route
  const TL = ['tile_0', 'tile_1', 'tile_2', 'tile_3'];
  const tiles = function (x0, y0, x1, y1) {
    f.save(); f.beginPath(); f.rect(x0, y0, x1 - x0, y1 - y0); f.clip();
    for (let ty = Math.floor(y0 / 16); ty * 16 < y1; ty++) for (let tx = Math.floor(x0 / 16); tx * 16 < x1; tx++) {
      const r = hr(), name = r < 0.05 ? 'tile_crack_0' : r < 0.09 ? 'tile_crack_1' : TL[(r * 997 | 0) % 4];
      const fr = META[name].frames[0]; f.drawImage(sheet, fr[0], fr[1], 16, 16, tx * 16, ty * 16, 16, 16);
    }
    f.restore();
  };
  const wallRow = function (x0, x1, y) {
    f.save(); f.beginPath(); f.rect(x0, y - 18, x1 - x0, 18); f.clip();
    const fr = META.tile_wall.frames[0]; for (let x = Math.floor(x0 / 16) * 16; x < x1; x += 16) f.drawImage(sheet, fr[0], fr[1], 16, 16, x, y - 16, 16, 16);
    f.restore(); P(C.K, x0, y - 18, x1 - x0, 2); P(C.K, x0, y, x1 - x0, 1); P(C.D1, x0, y + 1, x1 - x0, 2);
  };
  const ring_ = function (cx, cy, r, c1, c2) { for (let a = 0; a < 360; a += 3) { const x = cx + Math.cos(a * Math.PI / 180) * r, y = cy + Math.sin(a * Math.PI / 180) * r * 0.8; P((a / 3) % 4 === 0 ? c1 : c2, Math.round(x), Math.round(y), 1, 1); } };
  const bones = META.prop_bones.frames[0];
  for (const r of RT.rooms) {
    tiles(r.x0, r.y0, r.x1, r.y1);
    wallRow(r.x0 - 4, r.x1 + 4, r.y0);
    P(C.D1, r.x0 - 4, r.y0 - 18, 4, r.y1 - r.y0 + 22); P(C.D1, r.x1, r.y0 - 18, 4, r.y1 - r.y0 + 22); P(C.D1, r.x0 - 4, r.y1, r.x1 - r.x0 + 8, 4);
    P(C.D3, r.x0, r.y0, 1, r.y1 - r.y0); P(C.D3, r.x1 - 1, r.y0, 1, r.y1 - r.y0); P(C.K, r.x0 - 5, r.y0 - 18, 1, r.y1 - r.y0 + 22); P(C.K, r.x1 + 4, r.y0 - 18, 1, r.y1 - r.y0 + 22);
    const zc = r.kind === 'zone' ? ZONES[r.zone].ci : r.kind === 'boss' ? C.R2 : r.kind === 'fork' ? C.P2 : C.P1;
    ring_(r.cx, r.cy, 46, zc, C.D3); ring_(r.cx, r.cy, 30, C.D3, C.D2);
    if (r.kind === 'boss') { ring_(r.cx, r.cy - 30, 70, C.R1, C.D3); ring_(r.cx, r.cy - 30, 58, C.R2, C.D2); }
    const nb = r.kind === 'camp' ? 0 : r.kind === 'boss' ? 6 : 3;
    for (let i = 0; i < nb; i++) f.drawImage(sheet, bones[0], bones[1], 16, 16, (r.x0 + 12 + hr() * (r.x1 - r.x0 - 40)) | 0, (r.y0 + 18 + hr() * (r.y1 - r.y0 - 40)) | 0, 16, 16);
  }
  for (const c of RT.cors) {
    tiles(c.x0, c.y0, c.x1, c.y1);
    P(C.D1, c.x0 - 3, c.y0, 3, c.y1 - c.y0); P(C.D1, c.x1, c.y0, 3, c.y1 - c.y0); P(C.D3, c.x0, c.y0, 1, c.y1 - c.y0); P(C.D3, c.x1 - 1, c.y0, 1, c.y1 - c.y0);
    for (let y = c.y0 + 4; y < c.y1 - 2; y += 6) P((y / 6) & 1 ? C.D3 : C.P1, c.cx - 1, y, 2, 1);   // a worn runner up the middle
  }
  // the bonus room: walls, a richer floor inside
  P(C.D2, BRW.x0 + 4, BRW.y0 + 4, BRW.x1 - BRW.x0 - 8, BRW.y1 - BRW.y0 - 8);
  for (let y = BRW.y0 + 6; y < BRW.y1 - 6; y += 8) for (let x = BRW.x0 + 6; x < BRW.x1 - 6; x += 8) P(((x + y) >> 3) & 1 ? C.D3 : C.P1, x, y, 7, 7);
  P(C.K, BRW.x0, BRW.y0, BRW.x1 - BRW.x0, 4); P(C.K, BRW.x0, BRW.y1 - 4, BRW.x1 - BRW.x0, 4); P(C.K, BRW.x0, BRW.y0, 4, BRW.y1 - BRW.y0); P(C.K, BRW.x1 - 4, BRW.y0, 4, BRW.y1 - BRW.y0);
  P(C.P2, BRW.x0, BRW.y0 + 4, BRW.x1 - BRW.x0, 1); P(C.P2, BRW.x0 + 4, BRW.y1 - 1, BRW.x1 - BRW.x0 - 8, 1);
  ring_((BR.x0 + BR.x1) / 2, (BR.y0 + BR.y1) / 2, 38, C.YL, C.BR1);
  WD.cv = cv; WD.built = true;
}
function drawWorldFloor() {
  const sx = Math.max(0, -camX), sy = Math.max(0, -camY), w = Math.min(VW - Math.max(0, camX), WORLD.w - sx), h = Math.min(VH - Math.max(0, camY), WORLD.h - sy);
  if (w > 0 && h > 0) v.drawImage(WD.cv, sx, sy, w, h, sx + camX, sy + camY, w, h);
  const fl = ((G.time * 8) | 0) & 1;
  for (let i = 0; i < WD.braz.length; i++) { const b = WD.braz[i]; if (onScreen(b[0], b[1], 30)) v.drawImage(glowCv[fl], b[0] - 24 + camX, b[1] - 22 + camY); }
  for (let i = 0; i < WD.props.length; i++) { const p = WD.props[i]; if (onScreen(p.x, p.y, 30)) sprA(M[p.k], G.time + i * 0.3, p.x, p.y, false, false, true); }
}
// doors: a gate at each end of every corridor. Closed = bars, shut for good (the fork you did not take) = red bars.
function drawDoors() {
  for (const c of RT.cors) {
    const a = RT.rooms[c.from], b = RT.rooms[c.to], boss = b.kind === 'boss';
    for (let k = 0; k < 2; k++) {
      const wy = k === 0 ? a.y0 : b.y1 + 2;                 // the lower room's top wall / the upper room's bottom edge
      if (!onScreen(c.cx, wy, 40)) continue;
      const x0 = Math.round(c.x0 + camX), x1 = Math.round(c.x1 + camX), y = Math.round(wy + camY), w = x1 - x0;
      const post = boss ? C.R1 : C.P2, lint = boss ? C.R2 : C.P3;
      rectP(x0 - 3, y - 18, 4, 19, post); rectP(x1 - 1, y - 18, 4, 19, post); rectP(x0 - 3, y - 20, w + 6, 3, lint); rectP(x0 - 3, y - 17, w + 6, 1, C.K);
      if (k === 0 && a.kind === 'fork' && b.kind === 'zone') { const zc = ZONES[b.zone].ci; rectP(c.cx - 5 + camX, y - 17, 10, 6, zc); rectP(c.cx - 4 + camX, y - 11, 8, 2, zc); rectP(c.cx - 1 + camX, y - 15, 2, 2, C.K); }
      if (boss && k === 0) { rectP(c.cx - 3 + camX, y - 17, 6, 4, C.CR); rectP(c.cx - 2 + camX, y - 16, 1, 1, C.K); rectP(c.cx + 1 + camX, y - 16, 1, 1, C.K); }
      if (!c.open) {
        const bc = c.shut ? C.R2 : C.SV;
        for (let x = x0 + 2; x < x1 - 1; x += 4) rectP(x, y - 16, 1, 17, bc);
        rectP(x0 + 1, y - 11, w - 2, 1, bc); rectP(x0 + 1, y - 4, w - 2, 1, bc);
      } else if (G.travel && k === 0 && c.from === RT.from && !c.shut) {
        const gl = ((G.time * 4) | 0) & 1;                  // an open door glows while the path is open
        rectP(x0 + 1, y - 1, w - 2, 1, gl ? C.YL : C.G3);
      }
    }
  }
}

/* ---------------- objects (canvas) ---------------- */
function drawObjects() {
  drawDoors();
  for (const o of OBJ) {
    if (!onScreen(o.x, o.y, 30)) continue;
    const x = Math.round(o.x + camX), y = Math.round(o.y + camY), t = G.time, fl = ((t * 8 + o.id) | 0) & 1;
    spr(M.shadow_m, 0, o.x, o.y + 1, false, false, true);
    if (o.k === 'altar') {
      rectP(x - 8, y - 9, 16, 9, o.used ? C.D3 : C.P2); rectP(x - 9, y - 11, 18, 3, o.used ? C.P1 : C.P3); rectP(x - 8, y - 9, 16, 1, C.K);
      if (!o.used) { rectP(x - 6, y - 12, 12, 1, C.R2); rectP(x - 2, y - 8, 1, 4, C.R2); rectP(x + 3, y - 8, 1, 3, C.R2); rectP(x - 1, y - 16 - fl, 2, 4, fl ? C.OR : C.YL); rectP(x - 2, y - 13, 4, 1, C.R3); }
    } else if (o.k === 'stele') {
      rectP(x - 4, y - 20, 9, 20, o.used ? C.D3 : C.P1); rectP(x - 3, y - 22, 7, 2, o.used ? C.D3 : C.P1); rectP(x - 4, y - 20, 1, 20, C.K);
      const gc = o.used ? C.P2 : (fl ? C.V2 : C.V1);
      rectP(x - 1, y - 18, 3, 1, gc); rectP(x - 2, y - 15, 2, 1, gc); rectP(x + 1, y - 13, 2, 1, gc); rectP(x - 1, y - 10, 3, 1, gc); rectP(x, y - 7, 1, 2, gc);
      if (!o.used && o.t > 0) { const n = Math.round(o.t / 2 * 24); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / 24 * 6.283; rectP(x + Math.cos(a) * 12, y - 10 + Math.sin(a) * 12, 1, 1, C.V2); } }
    } else if (o.k === 'chest') {
      const open = o.st === 2;
      rectP(x - 7, y - 9, 14, 9, C.BR1); rectP(x - 7, y - (open ? 14 : 11), 14, 3, C.BR2); rectP(x - 1, y - 7, 2, 3, open ? C.YL : C.SV);
      rectP(x - 7, y - 11, 14, 1, C.K); rectP(x - 8, y - 9, 1, 9, C.K); rectP(x + 7, y - 9, 1, 9, C.K);
      if (o.st === 0) { rectP(x - 7, y - 6, 14, 1, C.SV); rectP(x - 3, y - 11, 1, 11, C.SV); rectP(x + 3, y - 11, 1, 11, C.SV); }
      if (o.st === 1) ringP(o.x, o.y - 4, 12 + Math.sin(t * 6) * 2, C.R3, 2, t * 60, true);
      if (open) for (let i = 0; i < 2; i++) rectP(x - 4 + rnd(0, 8), y - 16 - rnd(0, 6), 1, 1, C.YL);
    } else if (o.k === 'smith') {
      rectP(x - 7, y - 5, 14, 3, C.D3); rectP(x - 4, y - 2, 8, 2, C.D3); rectP(x - 8, y - 6, 16, 1, C.P2);   // anvil
      const hx = x + 10, hy = y - 2;
      rectP(hx - 3, hy - 12, 7, 10, C.BR1); rectP(hx - 2, hy - 15, 5, 4, C.OR); rectP(hx - 2, hy - 11, 5, 6, C.BR0); rectP(hx - 1, hy - 14, 1, 1, C.K); rectP(hx + 1, hy - 14, 1, 1, C.K);
      const sw = ((t * 3) | 0) & 1; rectP(hx - 5 - (sw ? 2 : 0), hy - (sw ? 12 : 8), 2, 6, C.SV);
      if (sw && !o.used) for (let i = 0; i < 2; i++) rectP(x - 4 + rnd(0, 6), y - 8 - rnd(0, 6), 1, 1, C.YL);
    } else if (o.k === 'torch') {
      rectP(x - 1, y - 14, 2, 14, C.BR1); rectP(x - 3, y - 16, 6, 2, C.D3);
      if (o.used) sprA(M.fx_fire, t + o.id * 0.2, o.x, o.y - 16, false, false, true); else rectP(x - 1, y - 17, 2, 1, C.P1);
    } else if (o.k === 'portal') {
      if (o.used) continue;
      for (let k = 0; k < 3; k++) ringP(o.x, o.y - 8, 6 + k * 3 + Math.sin(t * 4 + k) * 1.5, k & 1 ? C.V2 : C.B3, 1, t * (60 + k * 30), true);
      rectP(x - 1, y - 9, 2, 2, C.CR);
    } else if (o.k === 'cage') {
      drawCage(o, x, y, t);
    } else if (o.k === 'fountain') {
      rectP(x - 9, y - 4, 18, 5, C.P2); rectP(x - 8, y - 5, 16, 1, C.P3); rectP(x - 7, y - 4, 14, 3, o.used ? C.D3 : (fl ? C.B2 : C.B3));
      if (!o.used) { rectP(x - 1, y - 10, 2, 6, C.B3); rectP(x - 1, y - 12 - fl, 2, 2, C.B4 || C.CR); }
    }
  }
}

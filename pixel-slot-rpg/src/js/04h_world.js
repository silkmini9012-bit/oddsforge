/* ================================================================
   R9-2: the wide battlefield — 3x3 cells of 195x422 (world 585x1266).
   Centre cell = the start arena. Outer zones: north = altar, west = steles, east = chests, south = fountains.
   Top-right corner = the torch puzzle, top-left corner = the walled bonus room (reached only by the secret portal).
   Interactive objects (9 on the map; the torch puzzle counts as one): no modal in battle — touch, a timed stand,
   or one tap on the one-line prompt. All of them are on the minimap and in FateAI.read().objects.
   ================================================================ */
const OBJ = [];
const OBJ_NAME = { altar: '피의 제단', stele: '고대 비석', chest: '봉인된 보물상자', smith: '떠돌이 대장장이', torch: '횃불', fountain: '버프 샘', portal: '비밀 포탈' };
const OBJ_PIN = { altar: '피의 제단', stele: '고대 비석', chest: '보물상자', smith: '대장장이', torch: '횃불 퍼즐', fountain: '버프 샘', portal: '비밀 포탈' };
const OBJ_LINE = { altar: '저기 제단이 있어!', stele: '비석이 보여!', chest: '보물상자 발견!', smith: '대장장이가 있네!', torch: '횃불을 밝혀 봐!', fountain: '샘을 찾았어!', portal: '포탈이 열렸어!' };
const OBJ_CSS = { altar: '#ff6b6b', stele: '#a68cff', chest: '#ffd166', smith: '#ff8a5b', torch: '#ffb347', fountain: '#4aa8ff', portal: '#8ee6ff' };
// the walled bonus room in the top-left cell (feet rect) and its walls
const BR = { x0: 36, y0: 76, x1: 164, y1: 236 }, BRW = { x0: 26, y0: 56, x1: 174, y1: 252 };
// run-only relics sold by the wandering smith (ore 50, pick 1 of 3, auto after 5 s)
const RRELICS = [
  { id: 'ember', n: '불씨 칼날', d: '공격 +20%' },
  { id: 'gale', n: '질풍 장화', d: '이동 속도 +15%' },
  { id: 'leech', n: '흡혈 반지', d: '처치 시 체력 1% 회복' },
  { id: 'coin', n: '운명 동전', d: '슬롯 피해 +15%' },
  { id: 'plate', n: '두꺼운 갑옷', d: '받는 피해 -15%' },
];
const SMITH_COST = 50;
function rrDmg() { return G.rr && G.rr.ember ? 1.2 : 1; }
function rrSpd() { return G.rr && G.rr.gale ? 1.15 : 1; }
function rrSlot() { return G.rr && G.rr.coin ? 1.15 : 1; }
function rrTaken() { return G.rr && G.rr.plate ? 0.85 : 1; }

const WD = { built: false, cv: null, torch: { t: 0, cd: 0, lit: 0 }, near: null, nearKey: '', id: 1 };

/* ---------------- placement ---------------- */
function objAdd(k, x, y, extra) {
  const o = Object.assign({ id: WD.id++, k: k, x: Math.round(x), y: Math.round(y), used: false, found: false, st: 0, t: 0 }, extra || {});
  OBJ.push(o); return o;
}
function objFree(x, y, minD) {
  for (const o of OBJ) { const dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy < minD * minD) return false; }
  const hx = arenaCX() - x, hy = arenaCY() + 20 - y;
  return hx * hx + hy * hy > 60 * 60;
}
function objPlaceAt(k, cx, cy, j, extra) {
  for (let i = 0; i < 30; i++) { const x = cx + rnd(-j, j), y = cy + rnd(-j, j); if (objFree(x, y, 44)) return objAdd(k, x, y, extra); }
  return objAdd(k, cx, cy, extra);
}
function pick3() { const a = RRELICS.map(function (r) { return r.id; }); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a.slice(0, 3); }
function objPlace() {
  OBJ.length = 0; WD.id = 1;
  const cw = WORLD.cw, ch = WORLD.ch;
  objAdd('smith', cw * 1.5, ch * 1.5 - 58, { opts: pick3() });             // just above the start: the tutorial pin
  objPlaceAt('altar', cw * 1.5, ch * 0.5 + 10, 26);
  objPlaceAt('stele', cw * 0.5, ch * 1.5 - 60, 22); objPlaceAt('stele', cw * 0.5 + 10, ch * 1.5 + 70, 22);
  objPlaceAt('chest', cw * 2.5, ch * 1.5 - 60, 22); objPlaceAt('chest', cw * 2.5 - 10, ch * 1.5 + 70, 22);
  objPlaceAt('fountain', cw * 1.5 - 50, ch * 2.5 - 20, 20); objPlaceAt('fountain', cw * 1.5 + 50, ch * 2.5 + 60, 20);
  objAdd('torch', cw * 2.2, ch * 0.33); objAdd('torch', cw * 2.78, ch * 0.4); objAdd('torch', cw * 2.5, ch * 0.68);
}
function worldReset() {
  if (!WD.built) buildWorldFloor();
  objPlace();
  G.bonusT = 0; G.bonusRet = null; G.rr = {}; WD.near = null; WD.nearKey = '';
  WD.torch.t = 0; WD.torch.cd = 0; WD.torch.lit = 0;
  camSnap();
}

/* ---------------- collisions with the bonus room walls ---------------- */
function roomBlock(e, hero) {
  if (hero && G.bonusT > 0) { e.x = clamp(e.x, BR.x0, BR.x1); e.y = clamp(e.y, BR.y0, BR.y1); return; }
  const p = 5;
  if (e.x > BRW.x0 - p && e.x < BRW.x1 + p && e.y > BRW.y0 - p && e.y < BRW.y1 + p) {
    const dl = e.x - (BRW.x0 - p), dr = BRW.x1 + p - e.x, dt = e.y - (BRW.y0 - p), db = BRW.y1 + p - e.y, m = Math.min(dl, dr, dt, db);
    if (m === dr) e.x = BRW.x1 + p; else if (m === db) e.y = BRW.y1 + p; else if (m === dl) e.x = BRW.x0 - p; else e.y = BRW.y0 - p;
  }
}

/* ---------------- per-frame ---------------- */
function nearObj(o, r) { const dx = o.x - H.x, dy = o.y - H.y; return dx * dx + dy * dy < r * r; }
function worldUpdate(dt) {
  WD.near = null;
  if (H.st === H_DEAD) return;
  if (G.bonusT > 0) {
    G.bonusT -= dt;
    let left = 0; for (const o of ORBS) if (o.on && (o.k === 6 || o.k === 7) && o.x < BRW.x1 && o.y < BRW.y1) left++;
    WD.near = { key: 'bonus' + Math.ceil(G.bonusT), s: '보너스 방 · 남은 시간 ' + Math.ceil(G.bonusT) + '초 · 전리품 ' + left + '개' };
    if (G.bonusT <= 0 || (left === 0 && G.bonusT < 27)) bonusExit();
    return;
  }
  const T = WD.torch;
  if (T.cd > 0) { T.cd -= dt; if (T.cd <= 0) toast('횃불을 다시 밝힐 수 있습니다', 'c'); }
  if (T.t > 0) { T.t -= dt; if (T.t <= 0 && T.lit < 3) torchFail(); }
  for (const o of OBJ) {
    if (o.used && o.k !== 'chest') continue;
    if (EXPLS[o.k] && !explSeen(o.k) && nearObj(o, 46) && explain(o.k)) continue;   // R10: first meeting explains it first
    if (o.k === 'altar' && nearObj(o, 24)) { WD.near = { key: 'altar' + o.id, s: '피의 제단 · 체력 25%를 바치면 3웨이브 동안 슬롯 피해 2배', b: [['objact', o.id, '체력 25% 바치기']] }; }
    else if (o.k === 'stele') {
      if (nearObj(o, 20)) {
        o.t += dt;
        WD.near = { key: 'stele' + o.id + '_' + Math.ceil((2 - o.t) * 10), s: '고대 비석 해독 중 · ' + Math.max(0, 2 - o.t).toFixed(1) + '초' };
        if (o.t >= 2) steleRead(o);
      } else if (o.t > 0) o.t = Math.max(0, o.t - dt * 2);
    } else if (o.k === 'chest') {
      if (o.st === 0 && nearObj(o, 18)) chestUnseal(o);
      else if (o.st === 1) {
        let n = 0; for (const e of ENEMIES) if (e.on && e.chest === o.id && e.st !== E_DIE) n++;
        if (nearObj(o, 70)) WD.near = { key: 'chest' + o.id + '_' + n, s: '봉인된 보물상자 · 수호자 ' + n + '기를 물리치면 열립니다' };
        if (n === 0) chestOpen(o);
      }
    } else if (o.k === 'smith' && nearObj(o, 26)) {
      const can = MS.ore >= SMITH_COST;
      if (can) o.t += dt; else o.t = 0;
      const b = o.opts.map(function (id, i) { const r = RRELICS.find(function (x) { return x.id === id; }); return ['smith', i, r.n + ' · ' + r.d]; });
      WD.near = { key: 'smith' + o.id + (can ? Math.ceil(5 - o.t) : 'x'), s: '떠돌이 대장장이 · 광석 ' + SMITH_COST + ' · 런 한정 유물 ' + (can ? '· ' + Math.max(1, Math.ceil(5 - o.t)) + '초 뒤 자동' : '· 광석이 부족합니다 (보유 ' + (MS.ore | 0) + ')'), b: b, smith: true };
      if (can && o.t >= 5) smithBuy(o, 0);
    } else if (o.k === 'smith') o.t = 0;
    else if (o.k === 'torch' && T.cd <= 0 && !o.used && nearObj(o, 16)) torchLight(o);
    else if (o.k === 'fountain' && nearObj(o, 15)) fountainUse(o);
    else if (o.k === 'portal' && nearObj(o, 14)) bonusEnter(o);
  }
  if (!WD.near && (T.t > 0 || T.cd > 0) && OBJ.some(function (o) { return o.k === 'torch' && nearObj(o, 120); })) {
    WD.near = T.cd > 0 ? { key: 'tcd' + Math.ceil(T.cd), s: '횃불이 꺼졌습니다 · ' + Math.ceil(T.cd) + '초 뒤 다시' } : { key: 'tt' + T.lit + Math.ceil(T.t), s: '횃불 ' + T.lit + ' / 3 · 남은 시간 ' + Math.ceil(T.t) + '초' };
  }
}

/* ---------------- object actions ---------------- */
function objById(id) { return OBJ.find(function (o) { return o.id === +id; }); }
function altarOffer(o) {
  if (!o || o.used || G.state !== ST_RUN) return false;
  o.used = true;
  H.hp = Math.max(1, H.hp - H.mhp * 0.25); G.altarT = 3 * WAVE_T;
  banner('피의 제단', 'r', '3웨이브 동안 슬롯 피해 2배', 'w', 1.6, 'icon_heart', 4);
  flash(C.R2, 0.3); shake(0.4); sfx('hurt'); ring(o.x, o.y - 6, 4, 40, 0.5, C.R3, 0);
  burst(o.x, o.y - 8, 16, [C.R2, C.R3, C.OR], 60, 0.6);
  return true;
}
function steleRead(o) {
  o.used = true; o.t = 2;
  const s = 15 + 5 * G.wave; addSouls(s); MS.frag = (MS.frag | 0) + 1; saveMeta();
  toast('비석 해독 · 영혼 +' + s + ' · 도감 조각 +1', 'p', 'icon_gem', 4);
  ring(o.x, o.y - 10, 4, 34, 0.45, C.V2, 0); sfx('rare');
  FateAI.act({ cmd: 'say', text: '옛 글씨를 읽었어!', mood: 'wow', prio: 2 });
}
function chestUnseal(o) {
  o.st = 1;
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, e = spawnEnemy(2, clamp(o.x + Math.cos(a) * 26, AR.x0, AR.x1), clamp(o.y + Math.sin(a) * 20, AR.y0, AR.y1), i === 0 ? 1 : 0); if (e) e.chest = o.id; }
  banner('봉인 해제', 'y', '수호자 3기를 물리치면 열립니다', 'w', 1.6, 'icon_kills', 4);
  sfx('boss'); shake(0.3);
}
function chestOpen(o) {
  o.st = 2; o.used = true;
  dropLoot(o.x, o.y + 6, rndi(2, 3), 'chest');
  banner('보물상자 개방', 'y', '등급 상자가 나왔습니다', 'w', 1.4, 'icon_gold', 3); sfx('jackpot');
  burst(o.x, o.y - 6, 18, [C.YL, C.BR3, C.CR], 70, 0.6);
}
function smithBuy(o, i) {
  if (!o || o.used || G.state !== ST_RUN) return false;
  if (MS.ore < SMITH_COST) { toast('광석이 부족합니다 · ' + SMITH_COST + ' 필요', 'd', undefined, 4); return false; }
  const r = RRELICS.find(function (x) { return x.id === o.opts[i | 0]; }); if (!r) return false;
  MS.ore -= SMITH_COST; saveMeta();
  G.rr[r.id] = 1; o.used = true;
  banner(r.n, 'y', '이번 판 유물 · ' + r.d, 'w', 1.8, 'icon_mom', 4); sfx('buy'); powerBump();
  for (let k = 0; k < 10; k++) particle(o.x + rnd(-4, 4), o.y - 10, rnd(-50, 50), rnd(-80, -30), 160, 0.5, k & 1 ? C.OR : C.YL, 1);
  return true;
}
function torchLight(o) {
  const T = WD.torch;
  o.used = true; T.lit++; sfx('ding');
  burst(o.x, o.y - 14, 8, [C.OR, C.YL], 40, 0.4);
  if (T.lit === 1) T.t = 20;
  if (T.lit >= 3) {
    T.t = 0;
    let cx = 0, cy = 0, n = 0; for (const t of OBJ) if (t.k === 'torch') { cx += t.x; cy += t.y; n++; }
    const p = objAdd('portal', cx / n, cy / n);
    banner('비밀 포탈', 'c', '보너스 방이 열렸습니다', 'w', 1.6, 'icon_star', 4); sfx('fate'); ring(p.x, p.y - 6, 4, 50, 0.6, C.B3, 0);
  } else toast('횃불 ' + T.lit + ' / 3 · 20초 안에 모두 밝히세요', 'y', undefined, 4);
}
function torchFail() {
  const T = WD.torch; T.lit = 0; T.cd = 15;
  for (const o of OBJ) if (o.k === 'torch') o.used = false;
  toast('횃불이 꺼졌습니다 · 15초 뒤 다시 도전', 'd', undefined, 3); sfx('miss');
}
function fountainUse(o) {
  o.used = true;
  if (H.hp < H.mhp * 0.7) { H.hp = Math.min(H.mhp, H.hp + H.mhp * 0.3); banner('버프 샘', 'g', '체력 30% 회복', 'w', 1.4, 'icon_heart', 4); sfx('buff'); }
  else { AI.buf.atk = 8; banner('버프 샘', 'c', '8초 동안 공격 +25%', 'w', 1.4, 'icon_atk', 4); sfx('buff'); }
  ring(o.x, o.y - 2, 4, 30, 0.45, C.B3, 0);
}
function bonusEnter(o) {
  o.used = true;
  G.bonusRet = { x: o.x, y: o.y + 22 };
  G.bonusT = 30;
  H.x = (BR.x0 + BR.x1) / 2; H.y = BR.y1 - 12; camSnap();
  for (let i = 0; i < 14; i++) { const g = Math.random() < 0.12 ? 4 : Math.random() < 0.35 ? 3 : Math.random() < 0.6 ? 2 : 1; const l = dropLoot(rnd(BR.x0 + 8, BR.x1 - 8), rnd(BR.y0 + 8, BR.y1 - 40), g, 'loot'); if (l) { l.vx = 0; l.vy = 0; } }
  dropLoot((BR.x0 + BR.x1) / 2, BR.y0 + 14, 3, 'chest');
  banner('보너스 방', 'c', '30초 동안 전리품을 모으세요', 'w', 1.8, 'icon_gold', 4); sfx('legend'); flash(C.B3, 0.3);
}
function bonusExit() {
  G.bonusT = 0;
  for (const o of ORBS) if (o.on && (o.k === 6 || o.k === 7) && o.x < BRW.x1 && o.y < BRW.y1) { o.pull = true; o.x = H.x; o.y = H.y; }  // leftovers come along
  const r = G.bonusRet || { x: arenaCX(), y: arenaCY() };
  H.x = r.x; H.y = r.y; camSnap();
  toast('보너스 방을 나왔습니다', 'c', undefined, 3); flash(C.B3, 0.2);
}
function objAct(id) { const o = objById(id); if (o && o.k === 'altar') return altarOffer(o); return false; }

/* ---------------- FateAI view of the world objects ---------------- */
function worldObjects(hx, hy) {
  const r = [];
  for (const o of OBJ) {
    if (o.k === 'portal' && o.used) continue;
    const dx = o.x - hx, dy = o.y - hy;
    r.push({ kind: o.k, name: OBJ_NAME[o.k], used: !!o.used, found: !!o.found, x: o.x, y: o.y, dist: Math.round(Math.sqrt(dx * dx + dy * dy)), id: o.id });
  }
  return r;
}

/* ---------------- floor (pre-rendered once) ---------------- */
function buildWorldFloor() {
  const W = WORLD.w, Hh = WORLD.h, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const f = cv.getContext('2d'); noSmooth(f);
  const T = ['tile_0', 'tile_1', 'tile_2', 'tile_3'];
  let seed = 11;
  function hr() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (let ty = 0; ty * 16 < Hh; ty++) for (let tx = 0; tx * 16 < W; tx++) {
    const r = hr(), name = ty === 0 ? 'tile_wall' : r < 0.05 ? 'tile_crack_0' : r < 0.09 ? 'tile_crack_1' : T[(r * 997 | 0) % 4];
    const fr = META[name].frames[0]; f.drawImage(sheet, fr[0], fr[1], 16, 16, tx * 16, ty * 16 + (ty === 0 ? 0 : 2), 16, 16);
  }
  const P = function (ci, x, y, w, h) { f.fillStyle = PAL[ci]; f.fillRect(x, y, w, h); };
  P(C.K, 0, 18, W, 1); P(C.D1, 0, 19, W, 2); P(C.D1, 0, 0, 6, Hh); P(C.D1, W - 6, 0, 6, Hh); P(C.D3, 6, 18, 1, Hh); P(C.D3, W - 7, 18, 1, Hh); P(C.D1, 0, Hh - 6, W, 6);
  // zone runes (dithered rings) and dotted paths from the centre
  const ring_ = function (cx, cy, r, c1, c2) { for (let a = 0; a < 360; a += 3) { const x = cx + Math.cos(a * Math.PI / 180) * r, y = cy + Math.sin(a * Math.PI / 180) * r * 0.8; P((a / 3) % 4 === 0 ? c1 : c2, Math.round(x), Math.round(y), 1, 1); } };
  const cw = WORLD.cw, ch = WORLD.ch, mx = cw * 1.5, my = ch * 1.5;
  ring_(mx, my, 46, C.P1, C.D3); ring_(mx, my, 30, C.D3, C.D2);
  ring_(mx, ch * 0.5 + 10, 40, C.R1, C.D3); ring_(cw * 0.5, my, 40, C.V1, C.D3); ring_(cw * 2.5, my, 40, C.BR1, C.D3); ring_(mx, ch * 2.5 + 20, 40, C.B1, C.D3); ring_(cw * 2.5, ch * 0.47, 44, C.BR1, C.D2);
  const path = function (x0, y0, x1, y1) { const n = Math.hypot(x1 - x0, y1 - y0) / 6; for (let i = 0; i < n; i++) { const u = i / n; P(i & 1 ? C.D3 : C.P1, Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u), 2, 1); } };
  path(mx, my - 50, mx, ch * 0.5 + 50); path(mx - 50, my, cw * 0.5 + 44, my); path(mx + 50, my, cw * 2.5 - 44, my); path(mx, my + 50, mx, ch * 2.5 - 20); path(mx + 40, my - 40, cw * 2.5 - 30, ch * 0.47 + 40);
  // scattered bones
  const bones = META.prop_bones.frames[0];
  for (let i = 0; i < 26; i++) { const x = (hr() * (W - 40) + 20) | 0, y = (hr() * (Hh - 60) + 40) | 0; if (x < BRW.x1 + 8 && y < BRW.y1 + 8) continue; f.drawImage(sheet, bones[0], bones[1], 16, 16, x, y, 16, 16); }
  // the bonus room: walls with a sealed rune door, a richer floor inside
  P(C.D2, BRW.x0 + 4, BRW.y0 + 4, BRW.x1 - BRW.x0 - 8, BRW.y1 - BRW.y0 - 8);
  for (let y = BRW.y0 + 6; y < BRW.y1 - 6; y += 8) for (let x = BRW.x0 + 6; x < BRW.x1 - 6; x += 8) P(((x + y) >> 3) & 1 ? C.D3 : C.P1, x, y, 7, 7);
  P(C.K, BRW.x0, BRW.y0, BRW.x1 - BRW.x0, 4); P(C.K, BRW.x0, BRW.y1 - 4, BRW.x1 - BRW.x0, 4); P(C.K, BRW.x0, BRW.y0, 4, BRW.y1 - BRW.y0); P(C.K, BRW.x1 - 4, BRW.y0, 4, BRW.y1 - BRW.y0);
  P(C.P2, BRW.x0, BRW.y0 + 4, BRW.x1 - BRW.x0, 1); P(C.P2, BRW.x0 + 4, BRW.y1 - 1, BRW.x1 - BRW.x0 - 8, 1);
  const dx = (BRW.x0 + BRW.x1) / 2 - 10; P(C.V1, dx, BRW.y1 - 4, 20, 4); P(C.B3, dx + 9, BRW.y1 - 4, 2, 4);
  ring_((BR.x0 + BR.x1) / 2, (BR.y0 + BR.y1) / 2, 38, C.YL, C.BR1);
  WD.cv = cv; WD.built = true;
}
function drawWorldFloor() {
  const sx = Math.max(0, -camX), sy = Math.max(0, -camY), w = Math.min(VW - Math.max(0, camX), WORLD.w - sx), h = Math.min(VH - Math.max(0, camY), WORLD.h - sy);
  if (w > 0 && h > 0) v.drawImage(WD.cv, sx, sy, w, h, sx + camX, sy + camY, w, h);
  const fl = ((G.time * 8) | 0) & 1, ox = WORLD.cw, oy = WORLD.ch;
  for (let i = 0; i < BRAZ.length; i++) v.drawImage(glowCv[fl], BRAZ[i][0] + ox - 24 + camX, BRAZ[i][1] + oy - 22 + camY);
  for (let i = 0; i < PROPS.length; i++) { const p = PROPS[i]; sprA(M[p.k], G.time + i * 0.3, p.x + ox, p.y + oy, false, false, true); }
}

/* ---------------- objects (canvas) ---------------- */
function drawObjects() {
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
    } else if (o.k === 'fountain') {
      rectP(x - 9, y - 4, 18, 5, C.P2); rectP(x - 8, y - 5, 16, 1, C.P3); rectP(x - 7, y - 4, 14, 3, o.used ? C.D3 : (fl ? C.B2 : C.B3));
      if (!o.used) { rectP(x - 1, y - 10, 2, 6, C.B3); rectP(x - 1, y - 12 - fl, 2, 2, C.B4 || C.CR); }
    }
  }
}

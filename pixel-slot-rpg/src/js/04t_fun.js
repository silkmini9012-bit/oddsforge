/* ================================================================
   R23: 즐길거리. Two simple things to enjoy and use up, nothing to learn.
   1) 방 사건 — after a room is cleared, now and then (45%) a short happening starts in it (8-15 s). Walking and the
      dash are all it takes; leaving the room ends it. One at a time, never the same twice in a row.
        rain   금화 비      coins fall around you; each one picked up is gold and a soul
        pots   도깨비 항아리  five shining pots; break them for a prize (coins, souls, a heal, a spin, ore, or a dud)
        shroom 행운 버섯     three mushrooms; stepping on one makes you stronger for the rest of the run
        star   별똥별       three stars fall one after another; stand in the glowing circle to catch them
        sack   보물 주머니    a treasure sack runs from you; catch it (corner it, dash) for a graded chest
        jelly  금빛 젤리     eight harmless jellies wobble about; touch one and it pops into coins
   2) 임무 — three missions a day (easy · normal · hard, the same for everyone that day) and a bonus for all three;
      achievements in tiers, each tier a reward and a title to wear on the sortie screen.
   ================================================================ */
const FUN_DEFS = {
  rain:   { n: '금화 비', s: '금화비', d: '떨어지는 금화를 주우세요', dur: 8 },
  pots:   { n: '도깨비 항아리', s: '항아리', d: '반짝이는 항아리를 깨 보세요', dur: 15 },
  shroom: { n: '행운 버섯', s: '버섯', d: '버섯을 밟으면 이번 판 내내 강해집니다', dur: 15 },
  star:   { n: '별똥별', s: '별똥별', d: '빛나는 원 안에 서 있으세요', dur: 12 },
  sack:   { n: '보물 주머니', s: '주머니', d: '도망치는 주머니를 잡으세요', dur: 10 },
  jelly:  { n: '금빛 젤리', s: '젤리', d: '젤리를 건드리면 금화가 터집니다', dur: 12 },
};
const FUN_KEYS = ['rain', 'pots', 'shroom', 'star', 'sack', 'jelly'];
const SHROOM = [
  { k: 'atk', ci: C.R3, n: '공격 +5%' },
  { k: 'hp', ci: C.G3, n: '최대 체력 +10' },
  { k: 'soul', ci: C.YL, n: '영혼' },
];
const FUN = { on: false, k: '', t: 0, dur: 0, room: -1, last: '', wait: 0, got: 0, tot: 0, items: [], acc: 0, star: null, starN: 0, chance: 0.45, off: false, force: '', log: [], res: [] };
function funReset() {
  FUN.on = false; FUN.k = ''; FUN.wait = 0; FUN.items.length = 0; FUN.star = null; FUN.res.length = 0;
  G.funAtk = 0; G.funHp = 0;
}
function funDmg() { return 1 + (G.funAtk || 0); }
function funRoomRect() { const r = RT.rooms[FUN.room]; return r || null; }
function funPt(r, m) { return { x: rnd(r.wx0 + m, r.wx1 - m), y: rnd(r.wy0 + m + 10, r.wy1 - m) }; }
// a room was cleared: maybe a happening (not in the tyrant's room, not while the tutorial holds the run)
function funRoom() {
  if (FUN.off || FUN.on || FUN.wait > 0 || G.state !== ST_RUN) return false;
  const r = RT.rooms[RT.from]; if (!r || r.kind === 'boss') return false;
  if (typeof TUT !== 'undefined' && TUT.on) return false;
  if (!FUN.force && Math.random() >= FUN.chance) return false;
  FUN.wait = FUN.force ? 0.05 : 2.4; FUN.room = r.id;   // 2.4 s: after the clear banner has left the screen
  return true;
}
function funStart(k, roomId) {
  if (FUN.on) funEnd(false);
  const r = RT.rooms[roomId !== undefined ? roomId : FUN.room]; if (!r) return false;
  if (!k) { const a = FUN_KEYS.filter(function (x) { return x !== FUN.last; }); k = a[(Math.random() * a.length) | 0]; }
  const D = FUN_DEFS[k]; if (!D) return false;
  FUN.on = true; FUN.k = k; FUN.last = k; FUN.room = r.id; FUN.t = 0; FUN.dur = D.dur; FUN.got = 0; FUN.tot = 0; FUN.acc = 0; FUN.items.length = 0; FUN.star = null; FUN.starN = 0; FUN.res.length = 0; FUN.next = 0;
  if (k === 'pots') {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.283 + rnd(-0.2, 0.2), x = clamp(r.cx + Math.cos(a) * 46, r.wx0 + 14, r.wx1 - 14), y = clamp(r.cy + Math.sin(a) * 34, r.wy0 + 24, r.wy1 - 12);
      const p = propAdd('pot', x, y, r.id); p.gold = true; FUN.items.push(p);
    }
    FUN.tot = 5;
  } else if (k === 'shroom') {
    for (let i = 0; i < 3; i++) { const q = funPt(r, 24); FUN.items.push({ x: q.x, y: q.y, s: i, on: true, ph: Math.random() * 6 }); }
    FUN.tot = 3;
  } else if (k === 'sack') {
    const q = funPt(r, 30); FUN.items.push({ x: q.x, y: q.y, vx: 0, vy: 0, on: true, hop: 0 }); FUN.tot = 1;
  } else if (k === 'jelly') {
    for (let i = 0; i < 8; i++) { const q = funPt(r, 18); const a = Math.random() * 6.283; FUN.items.push({ x: q.x, y: q.y, vx: Math.cos(a) * 14, vy: Math.sin(a) * 10, on: true, ph: Math.random() * 6 }); }
    FUN.tot = 8;
  } else if (k === 'star') { FUN.tot = 3; funStarNext(); }
  banner(D.n, 'y', D.d, 'w', 1.6, 'icon_star', 3);   // key: it has to be seen to be played (8-15 s)
  sfx('variant');
  if (COMP.on) lifeSay('fun_' + k, null, 'wow', 2);
  return true;
}
function funStarNext() {
  const r = funRoomRect(); if (!r) return;
  let x = H.x, y = H.y;
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = rnd(36, 64); x = clamp(H.x + Math.cos(a) * d, r.wx0 + 16, r.wx1 - 16); y = clamp(H.y + Math.sin(a) * d * 0.8, r.wy0 + 22, r.wy1 - 12); if (Math.hypot(x - H.x, y - H.y) > 28) break; }
  FUN.star = { x: x, y: y, t: 0, fall: 1.9 };
}
function funGot(n, x, y, s, col) { FUN.got += n; if (s) numS(x, y - 10, s, col || 'y'); }
function funEnd(show) {
  if (!FUN.on) return;
  const k = FUN.k, D = FUN_DEFS[k];
  for (const p of FUN.items) if (p.gold && !p.broke) { const i = RPROPS.indexOf(p); if (i >= 0) RPROPS.splice(i, 1); burst(p.x, p.y - 4, 4, [C.L1, C.L2], 30, 0.4); }
  const good = k === 'rain' ? FUN.got >= Math.max(1, FUN.tot * 0.6) : k === 'sack' ? FUN.got >= 1 : k === 'pots' ? FUN.got >= 4 : k === 'star' ? FUN.got >= 2 : k === 'jelly' ? FUN.got >= 6 : FUN.got >= 3;
  FUN.log.push({ k: k, got: FUN.got, tot: FUN.tot, good: good, show: !!show });
  if (FUN.log.length > 40) FUN.log.shift();
  FUN.on = false; FUN.items.length = 0; FUN.star = null;
  if (!show) return;
  if (FUN.got > 0) cntAdd('fun', 1);
  const sum = FUN.res.length ? FUN.res.join(' · ') : '아무것도 못 챙겼다';
  toast(D.n + ' · ' + sum, good ? 'y' : 'd', 'icon_star', 2);
  if (COMP.on) lifeSay(good ? 'fun_good' : 'fun_meh', null, good ? 'joy' : 'calm', 2);
}
function funRes(s) { if (FUN.res.indexOf(s) < 0 && FUN.res.length < 3) FUN.res.push(s); }
// the prize in a goblin pot
function funPot(p) {
  cntAdd('pot', 1);
  const x = Math.random(), w = Math.max(1, G.wave);
  ring(p.x, p.y - 4, 2, 14, 0.35, C.YL, 0);
  if (x < 0.35) { for (let i = 0; i < 6; i++) { const o = orb(0, p.x, p.y - 3, w, 0); if (o) o.fun = 1; } funGot(1, p.x, p.y, '금화!', 'y'); funRes('금화'); sfx('coin'); }
  else if (x < 0.55) { const s = 4 * w * soulMul(); addSouls(s); funGot(1, p.x, p.y, '영혼 +' + s, 'c'); funRes('영혼 +' + s); sfx('ding'); }
  else if (x < 0.70) { healHero(H.mhp * 0.15, true); funGot(1, p.x, p.y, '회복!', 'g'); funRes('회복'); sfx('buff'); }
  else if (x < 0.85) { gaugeAdd(100); funGot(1, p.x, p.y, '슬롯 +1', 'p'); funRes('슬롯 +1'); sfx('variant'); }
  else if (x < 0.95) { G.oreRun = (G.oreRun | 0) + 2; funGot(1, p.x, p.y, '광석 +2', 'o'); funRes('광석'); sfx('buy'); }
  else { burst(p.x, p.y - 6, 10, [C.L2, C.P3], 40, 0.6); funGot(1, p.x, p.y, '꽝!', 'w'); sfx('miss'); }
}
function funUpdate(dt) {
  if (FUN.wait > 0) {
    FUN.wait -= dt;
    if (FUN.wait <= 0) { const k = FUN.force || ''; FUN.force = ''; if (G.travel && RT.cur === FUN.room) funStart(k); }
    return;
  }
  if (!FUN.on) return;
  const r = funRoomRect();
  if (!r || G.state !== ST_RUN || H.st === H_DEAD || !G.travel || RT.node !== FUN.room) { funEnd(false); return; }
  FUN.t += dt;
  const k = FUN.k, w = Math.max(1, G.wave);
  if (k === 'rain') {
    if (FUN.t < FUN.dur - 0.8) {
      FUN.acc += dt * 5;
      while (FUN.acc >= 1) {
        FUN.acc -= 1;
        const a = Math.random() * 6.283, d = rnd(10, 70);
        const o = orb(0, clamp(H.x + Math.cos(a) * d, r.wx0 + 6, r.wx1 - 6), clamp(H.y + Math.sin(a) * d * 0.7, r.wy0 + 14, r.wy1 - 4), w, 0);
        if (o) { o.fun = 1; o.vx = 0; o.vy = 0; o.z = rnd(50, 80); o.vz = -30; o.life = 14; FUN.tot++; }
      }
    }
  } else if (k === 'pots') {
    if (FUN.items.every(function (p) { return p.broke; })) { funEnd(true); return; }
  } else if (k === 'shroom') {
    for (const m of FUN.items) {
      if (!m.on) continue;
      if (Math.hypot(m.x - H.x, m.y - H.y) < 9) {
        m.on = false; cntAdd('shroom', 1); const S = SHROOM[m.s];
        if (S.k === 'atk') { G.funAtk = (G.funAtk || 0) + 0.05; funGot(1, m.x, m.y, '공격 +5%', 'o'); funRes('공격 +5%'); }
        else if (S.k === 'hp') { G.funHp = (G.funHp | 0) + 10; H.mhp += 10; healHero(10, false); funGot(1, m.x, m.y, '최대 체력 +10', 'g'); funRes('최대 체력 +10'); }
        else { const s = 6 * w * soulMul(); addSouls(s); funGot(1, m.x, m.y, '영혼 +' + s, 'c'); funRes('영혼 +' + s); }
        burst(m.x, m.y - 4, 8, [S.ci, C.CR], 40, 0.5); sfx('buff');
      }
    }
    if (FUN.items.every(function (m) { return !m.on; })) { funEnd(true); return; }
  } else if (k === 'star') {
    const S = FUN.star;
    if (S) {
      S.t += dt;
      if (S.t >= S.fall) {
        FUN.starN++;
        if (Math.hypot(S.x - H.x, S.y - H.y) < 16) {
          cntAdd('star', 1); gaugeAdd(35); const s = 3 * w * soulMul(); addSouls(s);
          funGot(1, S.x, S.y, '별 +1', 'y'); funRes('별 ' + FUN.got + '개'); FUN.res[0] = '별 ' + FUN.got + '개';
          ring(S.x, S.y, 2, 26, 0.5, C.YL, 0); burst(S.x, S.y - 3, 16, [C.YL, C.CR, C.OR], 70, 0.7); sfx('jackpot'); shake(0.15);
        } else { burst(S.x, S.y - 2, 8, [C.L2, C.P3], 30, 0.5); sfx('miss'); }
        FUN.star = null;
        if (FUN.starN < 3) { FUN.items.length = 0; setTimeout0(funStarNext, 0.5); } else { funEnd(true); return; }
      }
    }
    if (FUN.next > 0) { FUN.next -= dt; if (FUN.next <= 0 && FUN.on && !FUN.star) funStarNext(); }
  } else if (k === 'sack') {
    const s = FUN.items[0];
    if (s && s.on) {
      const dx = s.x - H.x, dy = s.y - H.y, d = Math.hypot(dx, dy) || 1;
      if (d < 9 || (H.dashT > 0 && d < 14)) {
        s.on = false; cntAdd('sack', 1); funGot(1, s.x, s.y, '잡았다!', 'y'); funRes('등급 상자');
        dropLoot(s.x, s.y - 4, rndi(2, 3), 'chest'); for (let i = 0; i < 4; i++) { const o = orb(0, s.x, s.y - 3, w, 0); if (o) o.fun = 1; }
        sfx('jackpot'); shake(0.2); funEnd(true); return;
      }
      s.hop += dt;
      if (d < 64) { const sp = heroSpeed() * 0.82; s.vx += (dx / d * sp - s.vx) * Math.min(1, dt * 6); s.vy += (dy / d * sp - s.vy) * Math.min(1, dt * 6); }
      else { s.vx *= Math.pow(0.1, dt); s.vy *= Math.pow(0.1, dt); }
      s.x += s.vx * dt; s.y += s.vy * dt;
      // the walls stop it; sliding along them it gets cornered
      if (s.x < r.wx0 + 6) { s.x = r.wx0 + 6; s.vx = Math.abs(s.vx) * 0.2; } if (s.x > r.wx1 - 6) { s.x = r.wx1 - 6; s.vx = -Math.abs(s.vx) * 0.2; }
      if (s.y < r.wy0 + 16) { s.y = r.wy0 + 16; s.vy = Math.abs(s.vy) * 0.2; } if (s.y > r.wy1 - 4) { s.y = r.wy1 - 4; s.vy = -Math.abs(s.vy) * 0.2; }
      if (Math.random() < dt * 3) particle(s.x, s.y - 2, rnd(-10, 10), -10, 40, 0.4, C.YL, 1);
    }
  } else if (k === 'jelly') {
    for (const j of FUN.items) {
      if (!j.on) continue;
      j.ph += dt * 5; j.x += j.vx * dt; j.y += j.vy * dt;
      if (Math.random() < dt * 0.8) { const a = Math.random() * 6.283; j.vx = Math.cos(a) * 14; j.vy = Math.sin(a) * 10; }
      if (j.x < r.wx0 + 6 || j.x > r.wx1 - 6) { j.vx = -j.vx; j.x = clamp(j.x, r.wx0 + 6, r.wx1 - 6); }
      if (j.y < r.wy0 + 16 || j.y > r.wy1 - 4) { j.vy = -j.vy; j.y = clamp(j.y, r.wy0 + 16, r.wy1 - 4); }
      if (Math.hypot(j.x - H.x, j.y - H.y) < 9) {
        j.on = false; cntAdd('jelly', 1); funGot(1, j.x, j.y, '퐁!', 'y'); FUN.res[0] = '젤리 ' + FUN.got + '개';
        for (let i = 0; i < 2; i++) { const o = orb(0, j.x, j.y - 3, w, 0); if (o) o.fun = 1; }
        burst(j.x, j.y - 3, 10, [C.YL, C.OR, C.CR], 50, 0.5); sfx('coin');
      }
    }
    if (FUN.items.every(function (j) { return !j.on; })) { funEnd(true); return; }
  }
  if (FUN.t >= FUN.dur) {
    if (k === 'rain') { const n = FUN.got; if (n) { FUN.res.length = 0; FUN.res.push('금화 ' + n + '닢', '영혼 +' + n * soulMul()); } }
    funEnd(true);
  }
}
// a short wait without timers (the game clock can be paused or slowed)
function setTimeout0(fn, s) { FUN.next = s; }
// a fun coin was picked up (collectOrb): gold as usual and a soul
function funCoin(o) { if (FUN.k === 'rain' && FUN.on) FUN.got++; addSouls(soulMul()); }

/* ---------------- drawing (on the floor, under the actors) ---------------- */
function drawFun() {
  for (const p of RPROPS) {
    if (!p.gold || p.broke || !onScreen(p.x, p.y, 20)) continue;
    const x = Math.round(p.x + camX), y = Math.round(p.y + camY);
    rectP(x - 3, y - 6, 6, 6, C.OR); rectP(x - 2, y - 8, 4, 2, C.YL); rectP(x - 2, y - 5, 1, 3, C.CR); rectP(x - 3, y, 6, 1, C.K);
    if (((G.time * 6 + p.x) | 0) % 4 === 0) rectP(x + 2 + rnd(-1, 1), y - 10 + rnd(-2, 2), 1, 1, C.CR);
  }
  if (!FUN.on) return;
  const k = FUN.k, t = G.time;
  if (k === 'shroom') for (const m of FUN.items) {
    if (!m.on || !onScreen(m.x, m.y, 20)) continue;
    const x = Math.round(m.x + camX), y = Math.round(m.y + camY), b = Math.round(Math.sin(t * 3 + m.ph)), S = SHROOM[m.s];
    rectP(x - 1, y - 3, 2, 3, C.CR); rectP(x - 3, y - 6 + b, 6, 3, S.ci); rectP(x - 2, y - 7 + b, 4, 1, S.ci); rectP(x - 2, y - 5 + b, 1, 1, C.CR); rectP(x + 1, y - 6 + b, 1, 1, C.CR); rectP(x - 3, y, 6, 1, C.K);
    v.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4 + m.ph); ringP(m.x, m.y - 3, 7, S.ci, 2, t * 40, true); v.globalAlpha = 1;
  }
  else if (k === 'jelly') for (const j of FUN.items) {
    if (!j.on || !onScreen(j.x, j.y, 20)) continue;
    const x = Math.round(j.x + camX), y = Math.round(j.y + camY), sq = Math.round(Math.sin(j.ph));
    rectP(x - 4 - sq, y - 4 + sq, 8 + sq * 2, 4 - sq, C.YL); rectP(x - 3, y - 5 + sq, 6, 1, C.YL); rectP(x - 2, y - 3 + sq, 1, 1, C.K); rectP(x + 1, y - 3 + sq, 1, 1, C.K); rectP(x - 3, y - 4 + sq, 1, 1, C.CR); rectP(x - 4, y, 8, 1, C.OR);
  }
  else if (k === 'sack') { const s = FUN.items[0]; if (s && s.on) {
    const hop = Math.abs(Math.sin(s.hop * 12)) * (Math.abs(s.vx) + Math.abs(s.vy) > 8 ? 3 : 1);
    spr(M.shadow_m, 0, s.x, s.y + 1, false, false, true);
    const x = Math.round(s.x + camX), y = Math.round(s.y + camY - hop);
    rectP(x - 4, y - 7, 8, 7, C.BR2); rectP(x - 3, y - 8, 6, 1, C.BR2); rectP(x - 2, y - 10, 4, 2, C.BR1); rectP(x - 1, y - 11, 2, 1, C.YL); rectP(x - 2, y - 5, 1, 2, C.BR3); rectP(x + 1, y - 4, 2, 2, C.YL);
    rectP(x - 4, y - 1, 8, 1, C.BR1);
  } }
  else if (k === 'star' && FUN.star) {
    const S = FUN.star, u = S.t / S.fall;
    ringP(S.x, S.y, 16, C.YL, 2, t * 60, true);
    v.globalAlpha = 0.6; ringP(S.x, S.y, Math.max(1, 16 * (1 - u)), C.CR, 1, 0, true); v.globalAlpha = 0.15; ringP(S.x, S.y, 12, C.YL, 1, 0, true); ringP(S.x, S.y, 8, C.YL, 1, 0, true); v.globalAlpha = 1;
    if (u > 0.55) { const f = (u - 0.55) / 0.45, sx = S.x + 40 * (1 - f), sy = S.y - 110 * (1 - f); lineP(sx, sy, sx + 10, sy - 26, C.OR, true); rectP(Math.round(sx + camX) - 1, Math.round(sy + camY) - 1, 3, 3, C.CR); }
  }
}

/* ================================================================
   임무: counters (lifetime in MS.cnt), today's three missions (MS.q), achievements (MS.ach = tiers claimed), titles
   ================================================================ */
const QPOOL = [
  { k: 'kill', n: [120, 250, 450], t: '적 {n}마리 처치' },
  { k: 'elite', n: [2, 4, 7], t: '정예 {n}마리 처치' },
  { k: 'spin', n: [25, 50, 90], t: '슬롯 {n}번 돌리기' },
  { k: 'triple', n: [3, 6, 10], t: '트리플 {n}번' },
  { k: 'room', n: [6, 12, 20], t: '방 {n}개 비우기' },
  { k: 'fun', n: [2, 4, 7], t: '방 사건 {n}번 즐기기' },
  { k: 'gold', n: [300, 800, 1600], t: '금화 {n} 모으기' },
  { k: 'prop', n: [10, 25, 45], t: '방의 물건 {n}개 부수기' },
  { k: 'hi5', n: [1, 3, 5], t: '동료와 하이파이브 {n}번' },
  { k: 'gob', n: [1, 2, 4], t: '황금 고블린 {n}마리 잡기' },
  { k: 'boss', n: [1, 1, 2], t: '폭군 {n}번 쓰러뜨리기' },
  { k: 'chest', n: [1, 2, 4], t: '봉인된 상자 {n}개 열기' },
  { k: 'fountain', n: [1, 2, 4], t: '버프 샘 {n}번 쓰기' },
  { k: 'run', n: [1, 2, 3], t: '출정 {n}번' },
  { k: 'floor', n: [1, 1, 2], t: '심연 아래로 {n}번 내려가기' },
];
const Q_REW = [{ s: 80, o: 15 }, { s: 150, o: 25 }, { s: 250, o: 40 }], Q_BONUS = { s: 200, o: 50 };
const ACH = [
  { k: 'kill', at: [100, 1000, 5000, 20000], t: '적 {n}마리 처치', ti: ['풋내기 사냥꾼', '노련한 사냥꾼', '학살자', '심연의 칼날'] },
  { k: 'elite', at: [5, 30, 100], t: '정예 {n}마리 처치', ti: ['정예 사냥꾼', '정예 파괴자', '정예의 악몽'] },
  { k: 'boss', at: [1, 5, 20], t: '폭군 {n}번 처치', ti: ['폭군 사냥꾼', '폭군의 천적', '폭군 학살자'] },
  { k: 'gob', at: [3, 15, 50], t: '황금 고블린 {n}마리', ti: ['금빛 추격자', '고블린 수집가', '황금 손아귀'] },
  { k: 'spin', at: [50, 500, 2000], t: '슬롯 {n}번 돌리기', ti: ['릴 견습생', '릴 장인', '운명의 손잡이'] },
  { k: 'triple', at: [10, 100, 500], t: '트리플 {n}번', ti: ['행운아', '세 개의 별', '운명의 총아'] },
  { k: 'room', at: [20, 150, 600], t: '방 {n}개 비우기', ti: ['길잡이', '탐험가', '심연의 지도'] },
  { k: 'fun', at: [5, 30, 100], t: '방 사건 {n}번', ti: ['구경꾼', '축제 손님', '사건 수집가'] },
  { k: 'gold', at: [1000, 10000, 100000], t: '금화 {n} 모으기', ti: ['동전 줍기', '금화 부자', '황금 산'] },
  { k: 'prop', at: [30, 300, 1000], t: '물건 {n}개 부수기', ti: ['말썽꾼', '파괴왕', '항아리의 적'] },
  { k: 'hi5', at: [3, 20, 100], t: '하이파이브 {n}번', ti: ['손바닥 친구', '짝꿍', '영혼의 단짝'] },
  { k: 'nem', at: [1, 5, 15], t: '숙적 {n}명 처치', ti: ['복수자', '숙적 사냥꾼', '원한의 끝'] },
  { k: 'run', at: [5, 30, 100], t: '출정 {n}번', ti: ['떠돌이 모험가', '단골 모험가', '끝없는 발걸음'] },
  { k: 'chest', at: [3, 20, 60], t: '봉인된 상자 {n}개', ti: ['자물쇠 따개', '보물 사냥꾼', '보물고 주인'] },
  { k: 'deep', at: [2, 3, 5], t: '심연 {n}층 도달', ti: ['심연 방문자', '심연 탐사자', '심연 걷는 자'] },
  { k: 'star', at: [5, 30, 100], t: '별똥별 {n}개 받기', ti: ['별 줍는 아이', '별지기', '별똥별 사냥꾼'] },
  { k: 'pot', at: [10, 60, 200], t: '도깨비 항아리 {n}개', ti: ['항아리 깨기', '도깨비 친구', '도깨비 대장'] },
  { k: 'sack', at: [3, 15, 50], t: '보물 주머니 {n}번 잡기', ti: ['날쌘 손', '주머니 사냥꾼', '보따리 도둑'] },
  { k: 'jelly', at: [20, 150, 500], t: '금빛 젤리 {n}개', ti: ['말랑 손', '젤리 장수', '젤리 왕'] },
  { k: 'shroom', at: [5, 30, 100], t: '행운 버섯 {n}개', ti: ['버섯 맛보기', '버섯 미식가', '버섯 박사'] },
  { k: 'lore', at: [100, 500, 1500, 3000], t: '동료 어록 {n}줄', ti: ['말동무', '수다 친구', '귀 밝은 자', '어록의 주인'] },   // R24
];
const ACH_REW = [{ s: 100, o: 10 }, { s: 400, o: 30 }, { s: 1200, o: 80 }, { s: 3000, o: 150 }];
const ACH_TOTAL = ACH.reduce(function (a, x) { return a + x.at.length; }, 0);
function questMeta() {
  if (!MS.cnt || typeof MS.cnt !== 'object' || Array.isArray(MS.cnt)) MS.cnt = {};
  if (!MS.ach || typeof MS.ach !== 'object' || Array.isArray(MS.ach)) MS.ach = {};
  if (!MS.achSeen || typeof MS.achSeen !== 'object') MS.achSeen = {};
  if (typeof MS.title !== 'string') MS.title = '';
  questEnsure();
}
function cntOf(k) { return k === 'deep' ? (MS.stats.deepest | 0) : k === 'lore' ? (MS.heardN | 0) : (MS.cnt[k] | 0); }
// today's missions: the same three for everyone that day (seeded by the day), one of each difficulty
function questToday(day) {
  const rnd_ = seededRandom(day * 104729 + 7), idx = [];
  while (idx.length < 3) { const i = (rnd_() * QPOOL.length) | 0; if (idx.indexOf(i) < 0) idx.push(i); }
  return idx.map(function (i, d) { return { i: i, d: d, c: 0, got: 0 }; });
}
function questEnsure() {
  const day = dayIndex();
  if (!MS.q || typeof MS.q !== 'object' || MS.q.day !== day || !Array.isArray(MS.q.l) || MS.q.l.length !== 3) MS.q = { day: day, l: questToday(day), bonus: 0 };
}
function questInfo(q) { const P = QPOOL[q.i], n = P.n[q.d]; return { k: P.k, n: n, c: Math.min(n, q.c | 0), t: P.t.replace('{n}', fmt(n)), done: (q.c | 0) >= n, rew: Q_REW[q.d] }; }
function cntAdd(k, n) {
  n = n || 1;
  questMeta();
  MS.cnt[k] = (MS.cnt[k] | 0) + n;
  for (const q of MS.q.l) {
    if (QPOOL[q.i].k !== k) continue;
    const need = QPOOL[q.i].n[q.d], was = q.c | 0;
    q.c = Math.min(need, was + n);
    if (was < need && q.c >= need && G.state === ST_RUN) { toast('임무 완료 · ' + questInfo(q).t, 'g', 'icon_star', 1); if (COMP.on) lifeSay('quest_done', null, 'cheer', 1); }
  }
  achCheck(k);
}
function achCheck(k) {
  questMeta();
  for (const A of ACH) {
    if (A.k !== k) continue;
    const v = cntOf(k), seen = MS.achSeen[k] | 0;
    let tier = 0; while (tier < A.at.length && v >= A.at[tier]) tier++;
    if (tier > seen) { MS.achSeen[k] = tier; if (G.state === ST_RUN) toast('업적 · ' + A.ti[tier - 1], 'y', 'icon_star', 1); }
  }
}
function achInfo(A) {
  const got = MS.ach[A.k] | 0, v = cntOf(A.k);
  if (got >= A.at.length) return { A: A, got: got, done: true, ready: false, v: v, n: A.at[A.at.length - 1] };
  const n = A.at[got];
  return { A: A, got: got, done: false, ready: v >= n, v: Math.min(v, n), n: n, t: A.t.replace('{n}', fmt(n)), ti: A.ti[got], rew: ACH_REW[got] };
}
function questClaim(i) {
  questEnsure();
  const q = MS.q.l[i | 0]; if (!q) return false;
  const I = questInfo(q); if (!I.done || q.got) return false;
  q.got = 1; MS.souls += I.rew.s; MS.ore += I.rew.o; saveMeta(); sfx('buy'); uiDirty();
  toast('보상 · 영혼 +' + I.rew.s + ' · 광석 +' + I.rew.o, 'y', 'icon_gem');
  return true;
}
function questBonus() {
  questEnsure();
  if (MS.q.bonus || !MS.q.l.every(function (q) { return q.got; })) return false;
  MS.q.bonus = 1; MS.souls += Q_BONUS.s; MS.ore += Q_BONUS.o; saveMeta(); sfx('jackpot'); uiDirty();
  toast('오늘의 임무 모두 완료 · 영혼 +' + Q_BONUS.s + ' · 광석 +' + Q_BONUS.o, 'y', 'icon_gem');
  return true;
}
function achClaim(k) {
  const A = ACH.find(function (x) { return x.k === k; }); if (!A) return false;
  const I = achInfo(A); if (!I.ready) return false;
  MS.ach[k] = I.got + 1; MS.souls += I.rew.s; MS.ore += I.rew.o;
  if (!MS.title) MS.title = I.ti;
  saveMeta(); sfx('legend'); uiDirty();
  toast('칭호 «' + I.ti + '» · 영혼 +' + I.rew.s + ' · 광석 +' + I.rew.o, 'y', 'icon_star');
  return true;
}
function titlesOwned() { const r = []; for (const A of ACH) { const g = MS.ach[A.k] | 0; for (let i = 0; i < g; i++) r.push(A.ti[i]); } for (const M of LORE_MILE) if (MS.lore && MS.lore[M.p]) r.push(M.t); return r; }
function titleSet(t) { if (t && titlesOwned().indexOf(t) < 0) return false; MS.title = t || ''; saveMeta(); uiDirty(); sfx('tick'); return true; }
function questClaimable() {
  questMeta();
  for (const q of MS.q.l) if (!q.got && questInfo(q).done) return true;
  if (!MS.q.bonus && MS.q.l.every(function (q) { return q.got; })) return true;
  for (const A of ACH) if (achInfo(A).ready) return true;
  return false;
}
function achDone() { let n = 0; for (const A of ACH) n += Math.min(A.at.length, MS.ach[A.k] | 0); return n; }

/* ---------------- the 임무 tab ---------------- */
function tabQuest() {
  questMeta();
  let h = '<div class="h1">임무</div>';
  if (unlocked('daily')) {
    const r = dailyRule(), done = MS.dailyDone === todayKey();
    h += '<div class="panel qp"><div class="row qr"><div><div class="cap">일일 도전 · 오늘의 규칙</div><div class="nm">' + r.n + '</div><div class="ef">' + r.d + '</div><div class="cap">' + (done ? '오늘 보상 받음 · 연습은 언제든' : '오늘 처음 마치면 영혼 2배') + '</div></div><button class="btn gold qb" data-a="daily">도전</button></div></div>';
  }
  h += '<div class="panel qp"><div class="row qh"><div class="nm">오늘의 임무</div><div class="cap">날마다 바뀝니다</div></div>';
  const LV = ['쉬움', '보통', '어려움'];
  for (let i = 0; i < 3; i++) {
    const q = MS.q.l[i], I = questInfo(q);
    const btn = q.got ? '<span class="qok">받음</span>' : I.done ? '<button class="btn gold qb" data-a="qclaim" data-v="' + i + '">받기</button>' : '<span class="qrw num">' + ICO.soul() + I.rew.s + ' ' + ICO.ore() + I.rew.o + '</span>';
    h += '<div class="qrow' + (I.done && !q.got ? ' rdy' : '') + '"><div class="tx"><div class="ef"><b class="qlv l' + i + '">' + LV[i] + '</b> ' + I.t + '</div><div class="bar"><i style="width:' + Math.round(I.c / I.n * 100) + '%"></i></div><div class="cap num">' + fmt(I.c) + '/' + fmt(I.n) + '</div></div>' + btn + '</div>';
  }
  const all = MS.q.l.every(function (q) { return q.got; });
  h += '<div class="qrow bonus"><div class="tx"><div class="ef">셋 모두 완료 보너스</div><div class="cap">영혼 ' + Q_BONUS.s + ' · 광석 ' + Q_BONUS.o + '</div></div>' + (MS.q.bonus ? '<span class="qok">받음</span>' : all ? '<button class="btn gold qb" data-a="qbonus">받기</button>' : '<span class="qrw">임무 ' + MS.q.l.filter(function (q) { return q.got; }).length + '/3</span>') + '</div></div>';
  // titles
  const own = titlesOwned();
  h += '<div class="panel qp"><div class="row qh"><div class="nm">칭호</div><div class="cap">' + (MS.title ? '지금 «' + MS.title + '»' : '업적을 받으면 칭호가 생깁니다') + '</div></div>';
  if (own.length) { h += '<div class="tchips">'; for (const t of own) h += '<button class="tchip' + (MS.title === t ? ' on' : '') + '" data-a="ttlset" data-v="' + t + '">' + t + '</button>'; h += (MS.title ? '<button class="tchip off" data-a="ttlset" data-v="">떼기</button>' : '') + '</div>'; }
  h += '</div>';
  // achievements: ready first, then in progress (closest first), then done
  const L = ACH.map(achInfo).sort(function (a, b) { return (b.ready - a.ready) || (a.done - b.done) || ((b.v / b.n) - (a.v / a.n)); });
  h += '<div class="panel qp"><div class="row qh"><div class="nm">업적</div><div class="cap num">' + achDone() + '/' + ACH_TOTAL + '</div></div>';
  for (const I of L) {
    const A = I.A, pips = A.at.map(function (x, i) { return '<i class="' + (i < I.got ? 'f' : '') + '"></i>'; }).join('');
    if (I.done) { h += '<div class="qrow dn"><div class="tx"><div class="ef">' + A.ti[A.ti.length - 1] + ' <span class="qpips">' + pips + '</span></div><div class="cap">' + A.t.replace('{n}', fmt(I.n)) + ' · 모두 완료</div></div><span class="qok">완료</span></div>'; continue; }
    const btn = I.ready ? '<button class="btn gold qb" data-a="aclaim" data-v="' + A.k + '">받기</button>' : '<span class="qrw num">' + ICO.soul() + fmt(I.rew.s) + '</span>';
    h += '<div class="qrow' + (I.ready ? ' rdy' : '') + '"><div class="tx"><div class="ef">' + I.t + ' <span class="qpips">' + pips + '</span></div><div class="bar"><i style="width:' + Math.round(I.v / I.n * 100) + '%"></i></div><div class="cap num">' + fmt(I.v) + '/' + fmt(I.n) + ' · 칭호 «' + I.ti + '»</div></div>' + btn + '</div>';
  }
  h += '</div>';
  return h;
}
// the sortie tab: a one-line mission card (what is left today, or a reward waiting)
function questCard() {
  questMeta();
  const left = MS.q.l.filter(function (q) { return !questInfo(q).done; }).length, rdy = questClaimable();
  return '<button class="qcard panel' + (rdy ? ' rdy' : '') + '" data-a="qtab"><div class="ic">' + sp('icon_star', 4) + '</div><div class="tx"><div class="cap">오늘의 임무</div><div class="ef">' + (rdy ? '받을 보상이 있습니다' : left ? '남은 임무 ' + left + '개' : '오늘 임무 모두 완료') + '</div></div><span class="sw">' + (rdy ? '받기' : '보기') + '</span></button>';
}

questMeta();
loreMeta();   // R24: every bank is in by now

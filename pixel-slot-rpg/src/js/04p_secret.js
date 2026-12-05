/* ================================================================
   R21: hidden gimmicks. Nothing on screen tells you about them; the world just behaves the way it would.
   Each one is found by doing it once (MS.secrets, "비밀 발견 n/8" + the keeper reacts), and listed on the run's end.
     fire    불붙은 발   step on a lit torch: your feet catch fire, you leave burning steps (stand still to put it out)
     spread  불 번짐     a burning dash sets foes alight; a burning foe sets the ones it touches alight
     wet     젖은 발     step in a fountain: dripping footprints, and it puts out fire with a hiss of steam
     bonk    벽에 쿵     dash into a wall: thud, dust, the dash stops
     crack   벽 틈 금화   hit the same wall spot three times: it cracks, gold falls out (once a room)
     slam    벽에 처박기  knock a foe into a wall: extra damage and a short daze
     bowl    볼링        knock a foe into another foe: both take it, the second one flies
     reflect 되받아치기   swing your sword at an incoming bolt: it flies back, harder
   ================================================================ */
const SECRETS = [
  { id: 'fire', n: '불붙은 발', say: '발에 불 붙었어! 뛰어다녀 봐' },
  { id: 'spread', n: '불 번짐', say: '불이 옮겨붙었어!' },
  { id: 'wet', n: '젖은 발', say: '흠뻑 젖었네' },
  { id: 'bonk', n: '벽에 쿵', say: '괜찮아? 거기 벽이야' },
  { id: 'crack', n: '벽 틈 금화', say: '벽 틈에 뭐가 있었네!' },
  { id: 'slam', n: '벽에 처박기', say: '벽에 박아 버렸네!' },
  { id: 'bowl', n: '볼링', say: '볼링이다!' },
  { id: 'reflect', n: '되받아치기', say: '그걸 되받아쳤어?!' },
];
const SEC = { found: [], bonks: [], crackRoom: {}, trailT: 0, stillT: 0, stepT: 0, n: { fire: 0, spread: 0, wet: 0, bonk: 0, crack: 0, slam: 0, bowl: 0, reflect: 0 } };
const _sq = { x: 0, y: 0 };
function secReset() {
  SEC.found.length = 0; SEC.bonks.length = 0; SEC.crackRoom = {}; SEC.trailT = 0; SEC.stillT = 0; SEC.stepT = 0;
  for (const k in SEC.n) SEC.n[k] = 0;
  H.burnT = 0; H.wetT = 0; G.secNew = {};
}
function secretsFound() { let n = 0; for (const s of SECRETS) if (MS.secrets && MS.secrets[s.id]) n++; return n; }
// every gimmick goes through here: counted per run, the first time ever = "비밀 발견"
function secret(id, x, y) {
  SEC.n[id] = (SEC.n[id] | 0) + 1;
  const S = SECRETS.find(function (s) { return s.id === id; });
  if (SEC.found.indexOf(id) < 0) SEC.found.push(id);
  if (!MS.secrets) MS.secrets = {};
  if (MS.secrets[id]) { if (SEC.n[id] === 1) compSay('sec_' + id, S.say, 'cheer', 1); return false; }
  MS.secrets[id] = 1; saveMeta(); G.secNew = G.secNew || {}; G.secNew[id] = 1;
  numS(x === undefined ? H.x : x, (y === undefined ? H.y : y) - 34, S.n + ' ' + secretsFound() + '/' + SECRETS.length, 'y');   // on the field only: no toast (the channel belongs to the fight)
  compSay('sec_' + id, S.say, 'wow', 1);   // flavor: the toast already took the slot
  sfx('rare');
  return true;
}

/* ---------------- hero: fire, water, walls ---------------- */
function litTorchAt(x, y, r) {
  for (const o of OBJ) { if (o.k !== 'torch' || !o.used) continue; const dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy < r * r) return o; }
  return null;
}
function fountainAt(x, y, r) {
  for (const o of OBJ) { if (o.k !== 'fountain') continue; const dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy < r * r) return o; }
  return null;
}
function ignite() {
  if (H.wetT > 0) { steam(H.x, H.y); return; }   // wet feet do not catch
  const first = !(H.burnT > 0); H.burnT = 6;
  if (first) { burst(H.x, H.y - 2, 10, [C.OR, C.YL, C.R3], 50, 0.4); sfx('nova'); secret('fire'); }
}
function steam(x, y) { for (let k = 0; k < 10; k++) particle(x + rnd(-5, 5), y - rnd(0, 6), rnd(-12, 12), rnd(-40, -18), -10, rnd(0.5, 0.9), k & 1 ? C.L1 : C.L2, 2); sfx('tick'); }
function secHero(dt) {
  if (H.st === H_DEAD) return;
  const moving = H.moving || H.dashT > 0;
  // fire
  if (litTorchAt(H.x, H.y, 7)) ignite();
  if (H.burnT > 0) {
    H.burnT -= dt;
    if (!moving) { SEC.stillT += dt; if (SEC.stillT > 1.2) { H.burnT = 0; steam(H.x, H.y); compSay('fireout', '휴, 불 껐다', 'calm', 1); } } else SEC.stillT = 0;
    if (Math.random() < 0.6) particle(H.x + rnd(-3, 3), H.y - rnd(0, 3), rnd(-6, 6), rnd(-30, -12), -20, 0.35, Math.random() < 0.5 ? C.OR : C.YL, 1);
    SEC.trailT -= dt;
    if (moving && SEC.trailT <= 0) {
      SEC.trailT = 0.08;
      const hz = grab(HAZ); if (hz) { hz.x = H.x; hz.y = H.y; hz.t = 0; hz.life = 1.6; hz.tick = 0; hz.dmg = H.def.dmg * swordMult() * 0.35 / Math.max(0.5, heroDmgMult()); hz.burn = 1; }
    }
  } else SEC.stillT = 0;
  // water
  const f = fountainAt(H.x, H.y, 13);
  if (f) {
    if (H.burnT > 0) { H.burnT = 0; steam(H.x, H.y); }
    if (!(H.wetT > 0)) secret('wet');
    H.wetT = 10;
  }
  if (H.wetT > 0) {
    H.wetT -= dt;
    SEC.stepT -= dt;
    if (moving && SEC.stepT <= 0) { SEC.stepT = 0.18; particle(H.x + rnd(-2, 2), H.y + 1, 0, 0, 0, 1.4, C.B2, 1); if (Math.random() < 0.4) particle(H.x, H.y - 8, rnd(-8, 8), 10, 120, 0.4, C.B3, 1); }
  }
}
// called by updateHero after the walls clamp the hero: px/py = where the dash wanted to be
function secHeroWall(px, py) {
  if (!(H.dashT > 0)) return;
  const dx = px - H.x, dy = py - H.y;
  if (dx * dx + dy * dy < 1.5 * 1.5) return;
  // a thud: the dash stops, dust off the wall, a small kick back
  H.dashT = 0; H.lunge = false;
  const wx = H.x + H.dx * 4, wy = H.y + H.dy * 4;
  for (let k = 0; k < 9; k++) particle(wx + rnd(-3, 3), wy - rnd(0, 8), -H.dx * rnd(10, 40) + rnd(-15, 15), rnd(-30, -5), 60, rnd(0.35, 0.6), k % 3 ? C.L2 : C.BR2, k & 1 ? 1 : 2);
  H.x -= H.dx * 2; H.y -= H.dy * 2; walkFix(H);
  shake(0.35); sfx('hurt'); numS(wx, wy - 18, '쿵!', 'w');
  secret('bonk', wx, wy);
  // the same spot three times: the wall cracks
  const now = G.time;
  SEC.bonks.push({ x: wx, y: wy, t: now });
  while (SEC.bonks.length && now - SEC.bonks[0].t > 30) SEC.bonks.shift();
  let n = 0; for (const b of SEC.bonks) if (Math.abs(b.x - wx) < 18 && Math.abs(b.y - wy) < 18) n++;
  const r = roomAt(H.x, H.y), rid = r ? r.id : -1;
  if (n >= 3 && !SEC.crackRoom[rid]) {
    SEC.crackRoom[rid] = true; SEC.bonks.length = 0;
    for (let k = 0; k < 14; k++) particle(wx + rnd(-4, 4), wy - rnd(0, 10), rnd(-40, 40), rnd(-60, -10), 160, rnd(0.4, 0.8), k & 1 ? C.L1 : C.BR1, 2);
    for (let k = 0; k < 6; k++) { const o = orb(0, H.x + rnd(-6, 6), H.y - 4, Math.max(1, G.wave) * 2, 0); if (o) { o.vz = 70; o.pull = true; } }
    dropLoot(H.x, H.y - 8, 2, 'loot');
    shake(0.6); sfx('rare');
    secret('crack', wx, wy);
  }
}

/* ---------------- foes: walls, each other, fire ---------------- */
function secFoes(dt) {
  for (const e of ENEMIES) {
    if (!liveFoe(e)) continue;
    if (e.slamCd > 0) e.slamCd -= dt;
    // burning foes
    if (e.burnT > 0) {
      e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt;
      if (Math.random() < 0.4) particle(e.x + rnd(-3, 3), e.y - rnd(2, e.def.h), rnd(-5, 5), -25, -20, 0.3, Math.random() < 0.5 ? C.OR : C.YL, 1);
      if (e.burnTick <= 0) { e.burnTick = 0.5; DSRC = 2; damageEnemy(e, H.def.dmg * swordMult() * 0.4, false, 0, 0, false); }
      for (const b of ENEMIES) {
        if (b === e || !liveFoe(b) || b.burnT > 0 || b.def.boss) continue;
        const dx = b.x - e.x, dy = b.y - e.y, rr = e.def.r + b.def.r + 1;
        if (dx * dx + dy * dy < rr * rr) { b.burnT = 2.5; SEC.n.spread++; secret('spread', b.x, b.y); }
      }
      if (!e.on) continue;
    }
    // knocked hard: into a wall, or into another foe
    if (e.def.boss || e.slamCd > 0) continue;
    const sp = Math.sqrt(e.kx * e.kx + e.ky * e.ky);
    if (sp < 100) continue;   // only a real shove (a dash cut, a strike), not a bolt's nudge
    _sq.x = e.x + e.kx * 0.03; _sq.y = e.y + e.ky * 0.03; walkFix(_sq);
    const mx = _sq.x - (e.x + e.kx * 0.03), my = _sq.y - (e.y + e.ky * 0.03);
    if (mx * mx + my * my > 1) {
      e.slamCd = 0.5;
      const bx = e.kx, by = e.ky; e.kx = -bx * 0.2; e.ky = -by * 0.2;
      DSRC = 0; damageEnemy(e, H.def.dmg * swordMult() * 1.2, false, 0, 0, false); DSRC = 2;
      e.stunT = Math.max(e.stunT || 0, 0.8);
      for (let k = 0; k < 7; k++) particle(e.x + bx / sp * 4, e.y - rnd(0, 8), -bx / sp * rnd(10, 30) + rnd(-12, 12), rnd(-30, -5), 60, 0.45, k % 2 ? C.L2 : C.BR2, 2);
      shake(0.25); numS(e.x, e.y - e.def.h - 8, '쾅!', 'w'); sfx('hit');
      secret('slam', e.x, e.y);
      continue;
    }
    for (const b of ENEMIES) {
      if (b === e || !liveFoe(b) || b.def.boss) continue;
      const dx = b.x - e.x, dy = b.y - e.y, rr = e.def.r + b.def.r + 2;
      if (dx * dx + dy * dy >= rr * rr || (dx * e.kx + dy * e.ky) <= 0) continue;   // only what it flies into
      e.slamCd = 0.4; b.slamCd = 0.2;
      b.kx += e.kx * 0.8; b.ky += e.ky * 0.8; e.kx *= 0.25; e.ky *= 0.25;
      DSRC = 0; const dm = H.def.dmg * swordMult() * 0.8; damageEnemy(e, dm, false, 0, 0, false); damageEnemy(b, dm, false, 0, 0, false); DSRC = 2;
      if (e.burnT > 0 && !(b.burnT > 0)) b.burnT = 2.5;
      burst((e.x + b.x) / 2, (e.y + b.y) / 2 - 6, 6, [C.L1, C.YL], 40, 0.3); sfx('hit');
      numS(b.x, b.y - b.def.h - 8, '퍽!', 'w');
      secret('bowl', b.x, b.y);
      break;
    }
  }
}
// burning ground lights foes (HAZ with .burn); called from the HAZ tick in 04_game
function hazBurn(h, e) { if (h.burn && !e.def.boss && !(e.burnT > 0)) { e.burnT = 2.5; secret('spread', e.x, e.y); } }
// a dash cut by burning feet lights the foe
function dashBurn(e) { if (H.burnT > 0 && !e.def.boss) { e.burnT = 3; secret('spread', e.x, e.y); } }
// the sword swing meets an incoming bolt: it flies back (from heroStrike)
function secReflect(cx, cy, range, half) {
  let n = 0;
  for (const p of PROJ) {
    if (!p.on || p.k !== 2) continue;
    const dx = p.x - cx, dy = p.y - cy, d = Math.sqrt(dx * dx + dy * dy);
    if (d > range + 4) continue;
    let da = Math.atan2(dy, dx) - H.atkAng; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
    if (Math.abs(da) > half + 0.3) continue;
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 1.6 || 120;
    p.k = 3; p.src = 0; p.vx = Math.cos(H.atkAng) * sp; p.vy = Math.sin(H.atkAng) * sp; p.t = 0; p.life = 1.2; p.hn = 0;
    p.dmg = p.dmg * 3 + H.def.dmg * swordMult() * 2;
    ring(p.x, p.y, 2, 10, 0.2, C.YL, 0); sfx('swing');
    n++;
  }
  if (n) { numS(cx, cy - 22, '팅!', 'y'); secret('reflect', cx, cy); }
  return n;
}
function secUpdate(dt) {
  if (G.state !== ST_RUN) return;
  secHero(dt);
  secFoes(dt);
}
function secRead() { const o = {}; for (const s of SECRETS) o[s.id] = SEC.n[s.id] | 0; return o; }

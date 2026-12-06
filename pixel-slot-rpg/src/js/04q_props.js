/* ================================================================
   R21b: the room is made of things, and things react. No counters, no "found n/8": it is just there, the way a
   real place would behave, for the player to notice (or not).
     pot     항아리   a swing, a dash, a slot blast or a flung foe breaks it: shards, a clink, sometimes a coin
     crate   나무 상자  walk into it and it slides (heavy, slower than you); a dash or a strike splinters it; fire burns it
     barrel  통      hit it and it rolls the way it was hit, bowling foes over, thuds into the wall; on fire it bursts into flame
     bones   뼈 더미   walking through scatters them with a clatter; the skull rolls off on its own
     candle  촛대     a dash past it blows it out (a wisp of smoke); it lights again after a while; burning feet relight it
     web     거미줄    walking through tears it; strands trail behind you for a moment
     puddle  물웅덩이   footsteps splash, a dash sends a sheet of water up; fire steps hiss out in it
   ================================================================ */
const RPROPS = [];
const RPROP_R = { pot: 4, crate: 6, barrel: 5, bones: 6, candle: 3, web: 7, puddle: 9 };
const RPROP_W = [['pot', 3], ['crate', 2], ['barrel', 1.5], ['bones', 2], ['candle', 1.5], ['web', 1], ['puddle', 1.2]];
function propKind() { let t = 0; for (const w of RPROP_W) t += w[1]; let r = Math.random() * t; for (const w of RPROP_W) { r -= w[1]; if (r < 0) return w[0]; } return 'pot'; }
function propAdd(k, x, y, room) { const p = { k: k, x: x, y: y, room: room, vx: 0, vy: 0, hp: k === 'barrel' ? 2 : 1, broke: false, t: 0, off: 0, fire: 0, sx: 0, sy: 0, ang: 0 }; RPROPS.push(p); return p; }
// along the walls and in the corners, away from objects and doors
function propsBuild() {
  RPROPS.length = 0;
  for (const r of RT.rooms) {
    if (r.kind === 'boss') continue;
    const n = 4 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const k = propKind();
      for (let tries = 0; tries < 20; tries++) {
        const side = (Math.random() * 4) | 0, m = k === 'puddle' ? 30 : 9;
        let x = rnd(r.wx0 + m, r.wx1 - m), y = rnd(r.wy0 + 16, r.wy1 - m);
        if (k !== 'puddle') { if (side === 0) x = r.wx0 + m; else if (side === 1) x = r.wx1 - m; else if (side === 2) y = r.wy0 + 16; else y = r.wy1 - m; }
        if (k === 'web') { x = Math.random() < 0.5 ? r.wx0 + 6 : r.wx1 - 6; y = r.wy0 + 12; }
        if (Math.abs(x - r.cx) < 20 && (y < r.wy0 + 24 || y > r.wy1 - 20)) continue;   // keep doorways clear
        if (!objFree(x, y, 22)) continue;
        if (RPROPS.some(function (p) { return Math.abs(p.x - x) < 12 && Math.abs(p.y - y) < 12; })) continue;
        propAdd(k, x, y, r.id); break;
      }
    }
  }
}
function propsReset() { for (const p of RPROPS) { p.vx = p.vy = 0; } }

/* ---------------- breaking things ---------------- */
function shards(x, y, n, c1, c2, spd) { for (let k = 0; k < n; k++) particle(x + rnd(-2, 2), y - rnd(1, 6), rnd(-spd, spd), rnd(-spd * 1.2, -10), 200, rnd(0.35, 0.7), k & 1 ? c1 : c2, k % 3 ? 1 : 2); }
function propBreak(p, dx, dy) {
  if (p.broke) return;
  if (p.gold) { p.broke = true; shards(p.x, p.y, 14, C.YL, C.OR, 55); sfx('hit'); funPot(p); return; }   // R23: a goblin pot
  lifeProp(p.k === 'skull' ? 'bones' : p.k);   // R22: the keeper notices, now and then
  if (p.k === 'pot' || p.k === 'crate' || p.k === 'bones') cntAdd('prop', 1);
  if (p.k === 'pot') {
    p.broke = true; shards(p.x, p.y, 12, C.BR2, C.BR1, 50); sfx('hit');
    if (Math.random() < 0.3) { const o = orb(0, p.x, p.y - 3, Math.max(1, G.wave), 0); if (o) o.vz = 50; }
  } else if (p.k === 'crate') {
    p.broke = true; shards(p.x, p.y, 14, C.BR2, C.BR3, 60); for (let k = 0; k < 4; k++) particle(p.x, p.y - 4, rnd(-50, 50), rnd(-70, -20), 220, 0.8, C.BR1, 2); sfx('hit');
    if (Math.random() < 0.2) { const o = orb(0, p.x, p.y - 3, Math.max(1, G.wave) * 2, 0); if (o) o.vz = 60; }
  } else if (p.k === 'barrel') {
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    if (p.fire > 0) { propBurst(p); return; }
    p.hp--;
    if (p.hp <= 0 && Math.abs(p.vx) + Math.abs(p.vy) < 20) { p.broke = true; shards(p.x, p.y, 14, C.BR2, C.BR1, 60); sfx('hit'); cntAdd('prop', 1); return; }
    p.vx = dx / l * 150; p.vy = dy / l * 150; sfx('swing');
  } else if (p.k === 'bones') { bonesScatter(p, dx, dy, 1.6); }
  else if (p.k === 'candle') { candleOut(p); }
  else if (p.k === 'web') { webTear(p); }
}
function propBurst(p) {
  p.broke = true; p.fire = 0;
  for (let k = 0; k < 6; k++) { const hz = grab(HAZ); if (hz) { const a = k / 6 * 6.283; hz.x = p.x + Math.cos(a) * 9; hz.y = p.y + Math.sin(a) * 6; hz.t = 0; hz.life = 2.5; hz.tick = 0; hz.dmg = H.def.dmg * 0.5; hz.burn = 1; } }
  burst(p.x, p.y - 4, 16, [C.OR, C.YL, C.R3], 70, 0.5); ring(p.x, p.y - 4, 4, 26, 0.35, C.OR, 0); shake(0.4); sfx('nova');
  DSRC = 2; areaDamage(p.x, p.y - 4, 26, H.def.dmg * swordMult() * 1.5, 140, false);
}
function bonesScatter(p, dx, dy, k) {
  lifeProp('bones');
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  for (let i = 0; i < 6; i++) particle(p.x + rnd(-4, 4), p.y - 1, dx / l * rnd(20, 60) * k + rnd(-20, 20), rnd(-40, -10), 220, rnd(0.4, 0.7), i & 1 ? C.L1 : C.L2, 2);
  if (!p.broke) { p.broke = true; const s = propAdd('skull', p.x, p.y, p.room); s.vx = dx / l * 60 * k + rnd(-10, 10); s.vy = dy / l * 40 * k + rnd(-8, 8); }
  sfx('tick');
}
function candleOut(p) { if (p.off > 0) return; lifeProp('candle'); p.off = 6 + Math.random() * 3; for (let i = 0; i < 4; i++) particle(p.x, p.y - 9, rnd(-4, 4), rnd(-24, -12), -8, rnd(0.6, 1.0), C.L2, 1); }
function webTear(p) { if (p.broke) return; lifeProp('web'); p.broke = true; p.t = 1.2; for (let i = 0; i < 8; i++) particle(p.x + rnd(-5, 5), p.y - rnd(0, 6), rnd(-20, 20), rnd(-10, 20), 30, 0.8, C.L1, 1); }

/* ---------------- hooks from the fight ---------------- */
// the sword arc (heroStrike)
function propArc(cx, cy, range, half) {
  for (const p of RPROPS) {
    if (p.broke || p.k === 'puddle' || p.k === 'skull') continue;
    const dx = p.x - cx, dy = (p.y - 4) - cy, d = Math.sqrt(dx * dx + dy * dy);
    if (d > range + RPROP_R[p.k]) continue;
    let da = Math.atan2(dy, dx) - H.atkAng; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
    if (Math.abs(da) > half + 0.2) continue;
    if (p.k === 'crate' && !H.strikeNow && !H.strikeSw) { p.vx += dx / (d || 1) * 30; p.vy += dy / (d || 1) * 30; sfx('tick'); continue; }   // a plain swing only nudges a crate
    propBreak(p, dx, dy);
  }
}
// a blast (slot, joint strike, burst barrel): everything fragile inside breaks, barrels are flung
function propBlast(x, y, r) {
  for (const p of RPROPS) {
    if (p.broke || p.k === 'puddle') continue;
    const dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy > (r + 4) * (r + 4)) continue;
    if (p.k === 'skull') { const l = Math.sqrt(dx * dx + dy * dy) || 1; p.vx += dx / l * 80; p.vy += dy / l * 60; continue; }
    propBreak(p, dx || 1, dy);
  }
}
/* ---------------- per frame ---------------- */
function propsUpdate(dt) {
  if (G.state !== ST_RUN || H.st === H_DEAD) return;
  const dash = H.dashT > 0, mv = H.moving || dash;
  for (const p of RPROPS) {
    if (p.t > 0) p.t -= dt;
    if (p.off > 0) { p.off -= dt; if (H.burnT > 0 && Math.abs(H.x - p.x) < 8 && Math.abs(H.y - p.y) < 8) p.off = 0; }
    // moving things (pushed crates, rolling barrels, a loose skull)
    if (p.vx || p.vy) {
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      _sq.x = nx; _sq.y = ny; walkFix(_sq);
      if (Math.abs(_sq.x - nx) + Math.abs(_sq.y - ny) > 0.5) {   // hit a wall
        if (p.k === 'barrel' && Math.abs(p.vx) + Math.abs(p.vy) > 60) { shake(0.2); sfx('hit'); shards(_sq.x, _sq.y, 5, C.L2, C.BR2, 30); if (p.fire > 0) { propBurst(p); continue; } }
        p.vx *= -0.25; p.vy *= -0.25;
      }
      p.x = _sq.x; p.y = _sq.y;
      const fr = p.k === 'barrel' ? 0.6 : p.k === 'skull' ? 0.15 : 0.02;   // barrels roll on, crates scrape to a stop
      const kf = Math.pow(fr, dt); p.vx *= kf; p.vy *= kf;
      p.ang += (p.vx + p.vy) * dt * 0.2;
      if (Math.abs(p.vx) + Math.abs(p.vy) < 3) { p.vx = 0; p.vy = 0; }
      // a rolling barrel bowls foes over
      if (p.k === 'barrel' && Math.abs(p.vx) + Math.abs(p.vy) > 50) {
        for (const e of ENEMIES) {
          if (!liveFoe(e) || e.def.boss || e.slamCd > 0) continue;
          const dx = e.x - p.x, dy = e.y - p.y, rr = e.def.r + 5;
          if (dx * dx + dy * dy < rr * rr) { e.slamCd = 0.4; DSRC = 2; damageEnemy(e, H.def.dmg * swordMult() * 1.0, false, p.vx * 0.8, p.vy * 0.8, false); if (p.fire > 0 && !e.def.boss) e.burnT = 2.5; numS(e.x, e.y - e.def.h - 6, '퍽!', 'w'); lifeProp('barrel'); p.vx *= 0.7; p.vy *= 0.7; }
        }
      }
    }
    if (p.broke && p.k !== 'web') continue;
    // fire catches wood
    if ((p.k === 'crate' || p.k === 'barrel') && !(p.fire > 0)) {
      for (const h of HAZ) { if (h.on && h.burn && Math.abs(h.x - p.x) < 7 && Math.abs(h.y - p.y) < 6) { p.fire = 2.2; break; } }
    }
    if (p.fire > 0) {
      p.fire -= dt;
      if (Math.random() < 0.5) particle(p.x + rnd(-3, 3), p.y - rnd(4, 10), rnd(-4, 4), -26, -20, 0.4, Math.random() < 0.5 ? C.OR : C.YL, 1);
      if (p.fire <= 0) { if (p.k === 'barrel') propBurst(p); else { p.broke = true; shards(p.x, p.y, 10, C.K, C.BR1, 30); } continue; }
    }
    // the hero touching it
    const dx = p.x - H.x, dy = p.y - H.y, rr = RPROP_R[p.k] + 3;
    const touch = dx * dx + dy * dy < rr * rr;
    if (p.k === 'candle' && dash && !(p.off > 0) && dx * dx + dy * dy < 16 * 16) candleOut(p);   // the wind of a dash
    if (!touch) continue;
    if (p.k === 'pot') { if (dash) propBreak(p, H.dx, H.dy); }
    else if (p.k === 'crate') {
      if (dash && H.lunge) propBreak(p, H.dx, H.dy);
      else if (mv) { const l = Math.sqrt(dx * dx + dy * dy) || 1; p.vx = dx / l * heroSpeed() * 0.45; p.vy = dy / l * heroSpeed() * 0.45; H.x = p.x - dx / l * rr; H.y = p.y - dy / l * rr; lifeProp('crate'); if (Math.random() < 0.08) particle(p.x - dx / l * 5, p.y, rnd(-8, 8), -6, 0, 0.4, C.L2, 1); }
    }
    else if (p.k === 'barrel') { if (dash) propBreak(p, H.dx, H.dy); else if (mv) { const l = Math.sqrt(dx * dx + dy * dy) || 1; p.vx = dx / l * 40; p.vy = dy / l * 40; } }
    else if (p.k === 'bones') { if (mv) bonesScatter(p, H.mvx || H.dx, H.mvy || H.dy, dash ? 1.8 : 0.7); }
    else if (p.k === 'skull') { if (mv) { const l = Math.sqrt(dx * dx + dy * dy) || 1; p.vx = dx / l * (dash ? 120 : 50); p.vy = dy / l * (dash ? 90 : 35); sfx('tick'); } }
    else if (p.k === 'web') { if (!p.broke && mv) webTear(p); }
    else if (p.k === 'puddle') {
      if (mv && Math.random() < (dash ? 0.9 : 0.25)) for (let i = 0; i < (dash ? 3 : 1); i++) particle(H.x + rnd(-3, 3), H.y, rnd(-30, 30) * (dash ? 1.6 : 1), rnd(-50, -20), 220, 0.4, i & 1 ? C.B3 : C.B2, 1);
      if (H.burnT > 0) { H.burnT = 0; steam(H.x, H.y); }
      if (mv) lifeProp('puddle');
    }
  }
  // strands trail behind the hero after tearing a web
  for (const p of RPROPS) if (p.k === 'web' && p.t > 0 && Math.random() < 0.5) particle(H.x + rnd(-3, 3), H.y - rnd(3, 10), -H.mvx * 10, 6, 0, 0.5, C.L1, 1);
  // foes flung hard into fragile things
  for (const e of ENEMIES) {
    if (!liveFoe(e)) continue; const sp = Math.abs(e.kx) + Math.abs(e.ky); if (sp < 90) continue;
    for (const p of RPROPS) { if (p.broke || p.k === 'puddle' || p.k === 'web') continue; const dx = p.x - e.x, dy = p.y - e.y, rr = RPROP_R[p.k] + e.def.r; if (dx * dx + dy * dy < rr * rr) propBreak(p, e.kx, e.ky); }
  }
}

/* ---------------- drawing (under the actors) ---------------- */
function drawProps() {
  for (const p of RPROPS) {
    if (!onScreen(p.x, p.y, 20)) continue;
    const x = Math.round(p.x + camX), y = Math.round(p.y + camY);
    if (p.k === 'puddle') { v.globalAlpha = 0.55; v.fillStyle = PAL[C.B1]; for (let yy = -3; yy <= 3; yy++) { const w = Math.round(9 * Math.sqrt(1 - (yy * yy) / 10)); v.fillRect(x - w, y + yy, w * 2, 1); } v.globalAlpha = 0.35; rectP(x - 4, y - 1, 3, 1, C.B3); v.globalAlpha = 1; continue; }
    if (p.k === 'web') { if (p.broke) { v.globalAlpha = 0.4; lineP(p.x - 5, p.y - 6, p.x - 2, p.y + 2, C.L2, true); v.globalAlpha = 1; continue; } v.globalAlpha = 0.6; for (let k = 0; k < 4; k++) lineP(p.x, p.y - 8, p.x - 7 + k * 4.6, p.y + 3, C.L1, true); lineP(p.x - 5, p.y - 2, p.x + 5, p.y - 2, C.L1, true); lineP(p.x - 3, p.y - 5, p.x + 3, p.y - 5, C.L1, true); v.globalAlpha = 1; continue; }
    if (p.gold && !p.broke) continue;   // R23: drawn by drawFun
    if (p.broke && p.k !== 'skull') { rectP(x - 3, y, 2, 1, p.k === 'bones' ? C.L2 : C.BR1); rectP(x + 1, y - 1, 2, 1, p.k === 'bones' ? C.L1 : C.BR2); continue; }
    if (p.k === 'pot') { rectP(x - 3, y - 6, 6, 6, C.BR2); rectP(x - 2, y - 8, 4, 2, C.BR1); rectP(x - 2, y - 5, 1, 3, C.BR3); rectP(x - 3, y, 6, 1, C.K); }
    else if (p.k === 'crate') { rectP(x - 5, y - 9, 10, 9, C.BR1); rectP(x - 5, y - 9, 10, 1, C.BR3); rectP(x - 5, y - 5, 10, 1, C.BR2); lineP(p.x - 5, p.y - 9, p.x + 4, p.y - 1, C.BR2, true); rectP(x - 5, y, 10, 1, C.K); }
    else if (p.k === 'barrel') { const sh = (((p.ang * 4) | 0) & 1); rectP(x - 4, y - 9, 8, 9, C.BR2); rectP(x - 4, y - 8 + sh, 8, 1, C.L2); rectP(x - 4, y - 3 + sh, 8, 1, C.L2); rectP(x - 3, y - 9, 6, 1, C.BR3); rectP(x - 4, y, 8, 1, C.K); }
    else if (p.k === 'bones') { rectP(x - 5, y - 2, 4, 1, C.L1); rectP(x + 1, y - 1, 4, 1, C.L2); rectP(x - 2, y - 4, 4, 3, C.L1); rectP(x - 1, y - 3, 1, 1, C.K); rectP(x + 1, y - 3, 1, 1, C.K); }
    else if (p.k === 'skull') { rectP(x - 2, y - 4, 4, 3, C.L1); rectP(x - 1, y - 3, 1, 1, C.K); rectP(x + 1, y - 3, 1, 1, C.K); rectP(x - 1, y - 1, 2, 1, C.L2); }
    else if (p.k === 'candle') { rectP(x - 2, y - 1, 4, 1, C.BR1); rectP(x, y - 7, 1, 6, C.L1); if (!(p.off > 0)) { const fl = ((G.time * 9 + p.x) | 0) & 1; rectP(x, y - 9 - fl, 1, 2, fl ? C.YL : C.OR); v.globalAlpha = 0.12; ringP(p.x, p.y - 8, 6, C.YL, 1, 0, true); v.globalAlpha = 1; } }
    if (p.fire > 0) { const fl = ((G.time * 12) | 0) & 1; rectP(x - 2, y - 12 - fl, 4, 3, fl ? C.OR : C.YL); }
  }
}

/* ================================================================
   Rendering: world, HUD, console, overlays
   ================================================================ */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let floorCv = null, vignCv = null, glowCv = [null, null], dimCv = null;
const PROPS = [
  { k: 'prop_pillar', x: 9, y: 50 }, { k: 'prop_pillar', x: 186, y: 50 },
  { k: 'prop_pillar', x: 9, y: 328 }, { k: 'prop_pillar', x: 186, y: 328 },
  { k: 'prop_brazier', x: 97, y: 44 }, { k: 'prop_brazier', x: 7, y: 190 }, { k: 'prop_brazier', x: 188, y: 190 },
];
const BRAZ = [[97, 38], [7, 184], [188, 184]];

function buildStatic() {
  const W = VW + 8, Hh = ARENA_BOT - ARENA_TOP + 8;
  floorCv = document.createElement('canvas'); floorCv.width = W; floorCv.height = Hh;
  const f = floorCv.getContext('2d'); noSmooth(f);
  const T = ['tile_0', 'tile_1', 'tile_2', 'tile_3'];
  let seed = 7;
  function hr() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (let ty = 0; ty * 16 < Hh; ty++) {
    for (let tx = 0; tx * 16 < W; tx++) {
      const r = hr();
      let name = r < 0.06 ? 'tile_crack_0' : r < 0.11 ? 'tile_crack_1' : T[(r * 997 | 0) % 4];
      if (ty === 0 || ty === 1 && false) name = 'tile_wall';
      const m = META[name], fr = m.frames[0];
      f.drawImage(sheet, fr[0], fr[1], 16, 16, tx * 16, ty * 16 + (ty === 0 ? 0 : 2), 16, 16);
    }
  }
  // wall cap + side borders
  f.fillStyle = PAL[C.K]; f.fillRect(0, 18, W, 1);
  f.fillStyle = PAL[C.D1]; f.fillRect(0, 19, W, 2);
  f.fillStyle = PAL[C.D1]; f.fillRect(0, 0, 6, Hh); f.fillRect(W - 6, 0, 6, Hh);
  f.fillStyle = PAL[C.D3]; f.fillRect(6, 18, 1, Hh); f.fillRect(W - 7, 18, 1, Hh);
  f.fillStyle = PAL[C.D1]; f.fillRect(0, Hh - 6, W, 6);
  // scattered bones (static decor)
  const bones = META.prop_bones.frames[0];
  const bp = [[40, 120], [150, 240], [70, 270], [130, 90]];
  for (let i = 0; i < bp.length; i++) f.drawImage(sheet, bones[0], bones[1], 16, 16, bp[i][0] - 8 + 4, bp[i][1] - 13 - ARENA_TOP + 4, 16, 16);
  // floor rune circle (dithered)
  for (let a = 0; a < 360; a += 3) {
    const rr = 46, x = 101 + Math.cos(a * Math.PI / 180) * rr, y = 168 + Math.sin(a * Math.PI / 180) * rr * 0.8;
    f.fillStyle = PAL[(a / 3) % 4 === 0 ? C.P1 : C.D3]; f.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  // brazier glow (palette-only, ordered dither)
  for (let g = 0; g < 2; g++) {
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48;
    const c = cv.getContext('2d');
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const d = Math.sqrt((x - 24) * (x - 24) + (y - 24) * (y - 24) * 1.4) / (11 + g);
      if (d >= 1) continue;
      const th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const dens = (1 - d) * 0.3;
      if (th < dens * 0.35) { c.fillStyle = PAL[C.OR]; c.fillRect(x, y, 1, 1); }
      else if (th < dens) { c.fillStyle = PAL[d < 0.55 ? C.R2 : C.R1]; c.fillRect(x, y, 1, 1); }
    }
    glowCv[g] = cv;
  }
  // vignette over arena
  vignCv = document.createElement('canvas'); vignCv.width = VW; vignCv.height = ARENA_BOT - ARENA_TOP;
  const vc = vignCv.getContext('2d'); vc.fillStyle = PAL[C.K];
  const vh = vignCv.height;
  for (let y = 0; y < vh; y++) for (let x = 0; x < VW; x++) {
    const ex = Math.min(x, VW - 1 - x) / 12, ey = Math.min(y, vh - 1 - y) / 12;
    const e = Math.min(ex, ey);
    if (e >= 1) continue;
    const th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
    if (th > e * 1.6 + 0.45) vc.fillRect(x, y, 1, 1);
  }
  // full-screen dither dim
  dimCv = document.createElement('canvas'); dimCv.width = VW; dimCv.height = VH;
  const dc = dimCv.getContext('2d'); dc.fillStyle = PAL[C.K];
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if ((x + y) & 1) dc.fillRect(x, y, 1, 1);
}

/* ---------------- world ---------------- */
let parX = 0, parY = 0;
function drawFloor() {
  parX = Math.round(clamp(-(H.x - 97) / 45, -2, 2));
  parY = Math.round(clamp(-(H.y - 185) / 70, -2, 2));
  v.drawImage(floorCv, Math.round(-4 + parX + camX), Math.round(ARENA_TOP - 4 + parY + camY));
  const fl = ((G.time * 8) | 0) & 1;
  for (let i = 0; i < BRAZ.length; i++) v.drawImage(glowCv[fl], BRAZ[i][0] - 24 + camX, BRAZ[i][1] - 22 + camY);
  for (let i = 0; i < PROPS.length; i++) { const p = PROPS[i]; sprA(M[p.k], G.time + i * 0.3, p.x, p.y, false, false, true); }
}

function drawEnemy(e) {
  const d = e.def, m = e.m;
  if (e.st === E_SPAWN) {
    sprA(M.telegraph, e.at, e.x, e.y - 4, false, false, true);
    if (((e.at * 20) | 0) & 1) ringP(e.x, e.y - 2, d.r + 4 - e.at * 4, C.R3, 2, 0, true);
    return;
  }
  let meta = m.run, t = e.at;
  if (e.st === E_ATK) meta = m.attack;
  else if (e.st === E_HURT) meta = m.hurt;
  else if (e.st === E_DIE) meta = m.death;
  else if (e.st === E_CAST) meta = m.cast;
  else if (e.st === E_WIND) meta = m.idle;
  else if (e.st === E_MOVE && (d.boss || d.elite) && e.cd > 0.6 && false) meta = m.idle;
  else t = G.time + e.wob;
  if (e.st === E_CHARGE) t = G.time * 2;
  const flip = e.face < 0;
  let yo = 0;
  if (d.fly && e.st !== E_DIE) yo = -6 + Math.sin(G.time * 6 + e.wob) * 1.5;
  sprA(meta, t, e.x, e.y + yo, flip, e.flash > 0, true);
  if (e.st === E_DIE) return;
  if (e.vr) {
    const sm = e.vr === 1 ? M.sparkle_gold : M.sparkle_void;
    const ph = (G.time * 3 + e.wob) % 1;
    spr(sm, ((G.time * 6) | 0) & 1, e.x + Math.sin(e.wob + G.time * 2) * 7, e.y - d.h * ph - 2, false, false, true);
    if (e.vr === 2) ringP(e.x, e.y - 4, 26 * (1 - e.pulse / 2.2), C.V1, 3, G.time * 20, true);
  }
  if (d.elite) {
    const a = G.time * 3;
    sprA(M['aura_' + AB[e.ab].id], G.time, e.x + Math.cos(a) * 12, e.y - 10 + Math.sin(a) * 8, false, false, true);
    // hp bar
    const w = 20, f = Math.max(0, e.hp / e.mhp);
    rectP(e.x - w / 2 + camX, e.y - d.h - 6 + camY, w, 3, C.K);
    rectP(e.x - w / 2 + 1 + camX, e.y - d.h - 5 + camY, Math.round((w - 2) * f), 1, C.R3);
    if (e.st === E_ATK && e.at < 3 / m.attack.fps) ringP(e.x + e.face * 10, e.y - 2, 22, C.R3, 1, G.time * 30, true);
  }
  if (d.boss && e.st === E_WIND) {
    if (((G.time * 16) | 0) & 1) for (let k = 1; k < 14; k++) rectP(e.x + e.chx * k * 9 + camX, e.y + e.chy * k * 9 - 2 + camY, 2, 2, C.R3);
  }
  if (d.boss && e.st === E_CAST) ringP(e.x, e.y - 14, 10 + e.at * 20, e.tB ? C.V2 : C.R3, 2, G.time * 40, true);
}

function drawHero() {
  // ghosts / afterimages
  for (let i = 0; i < GHOSTS.length; i++) {
    const g = GHOSTS[i]; if (!g.on) continue;
    v.globalAlpha = 0.45 * (1 - g.t / 0.2);
    spr(g.m, g.fi, g.x, g.y, g.flip, true, true);
  }
  v.globalAlpha = 1;
  drawTierAura();
  drawMythicFx();
  const m = heroMeta();
  const flip = H.face < 0 && (H.dir === 0 || H.st === H_ATK || H.st === H_HURT || H.st === H_DEAD || H.st === H_IDLE);
  const blink = H.iT > 0 && H.dashT <= 0 && H.st !== H_DEAD && (((G.time * 16) | 0) & 1);
  const bobX = (H.st === H_RUN && H.dir === 0) ? Math.round(Math.sin(H.at * 12 * Math.PI / 3) * 1.5) * H.face : 0;
  if (!blink) sprA(m, H.at, H.x + bobX, H.y, flip, H.flash > 0 || (H.absorbT > 0 && (((G.time * 20) | 0) & 1)), true);
  if (H.shield > 0 && H.st !== H_DEAD) ringP(H.x, H.y - 8, 12, C.B3, 2, G.time * 30, true);
  if (H.rushT > 0 && Math.random() < 0.5) particle(H.x + rnd(-8, 8), H.y - rnd(0, 20), 0, -20, 0, 0.4, Math.random() < 0.5 ? C.YL : C.V2, 1);
  if (H.absorbT > 0) ringP(H.x, H.y - 8, 4 + H.absorbT * 30, C.V2, 1, G.time * 50, true);
}

function drawAuras() {
  if (H.st === H_DEAD) return;
  if (H.cls === 'reaper') { ringP(H.x, H.y - 4, 22, C.G1, 2, G.time * 25, true); spr(M.fx_skull, ((G.time * 6) | 0) & 1, H.x + Math.cos(G.time * 2) * 22, H.y - 4 + Math.sin(G.time * 2) * 17, false, false, true); }
  if (H.cls === 'starseer') ringP(H.x, H.y - 4, 38, C.V1, 3, -G.time * 15, true);
  for (let ai = 0; ai < H.auras.length; ai++) {
    const k = H.auras[ai], n = AURA_N[k], m = M['aura_' + AB[k].id];
    for (let o = 0; o < n; o++) {
      auraPos(k, o, n, _ap);
      sprA(m, G.time + o * 0.2, _ap[0], _ap[1], false, false, true);
    }
    if (k === 3) ringP(H.x, H.y - 4, 28, C.G1, 4, G.time * 10, true);
  }
}

function insertSort() {
  sortN = 0;
  for (let i = 0; i < ENEMIES.length; i++) if (ENEMIES[i].on) SORT[sortN++] = ENEMIES[i];
  SORT[sortN++] = H;
  for (let i = 1; i < sortN; i++) {
    const x = SORT[i]; let j = i - 1;
    while (j >= 0 && SORT[j].y > x.y) { SORT[j + 1] = SORT[j]; j--; }
    SORT[j + 1] = x;
  }
}

function drawWorld() {
  const s = G.trauma * G.trauma * 4;
  camX = s > 0.3 ? Math.round(rnd(-s, s)) : 0;
  camY = s > 0.3 ? Math.round(rnd(-s, s)) : 0;
  drawFloor();
  // hazards
  for (let i = 0; i < HAZ.length; i++) { const h = HAZ[i]; if (h.on) sprA(M.fx_fire, h.t + i * 0.1, h.x, h.y, false, false, true); }
  // next-wave telegraph during breather
  if (G.state === ST_WAVE_CLEAR && G.wc === 2) {
    const n = Math.min(G.qLen, 10);
    for (let i = 0; i < n; i++) { const q = G.queue[i]; sprA(M.telegraph, G.time + i * 0.2, q.x, q.y - 4, false, false, true); }
  }
  // shadows
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_SPAWN || (e.st === E_DIE && e.at > 0.3)) continue;
    spr(M[e.def.sh], 0, e.x, e.y + 1, false, false, true);
  }
  if (H.st !== H_DEAD || H.at < 0.5) spr(M.shadow_hero, 0, H.x, H.y + 1, false, false, true);
  // orbs
  for (let i = 0; i < ORBS.length; i++) {
    const o = ORBS[i]; if (!o.on) continue;
    if (o.life - o.t < 3 && (((G.time * 10) | 0) & 1)) continue;
    const m = o.k === 0 ? M.fx_coin : o.k === 1 ? M.fx_heal : o.k === 2 ? M.gem_core : o.k === 3 ? M.gem_gamble : M['mote_' + AB[o.ab].id];
    sprA(m, o.t + i * 0.1, o.x, o.y - o.z - (o.k === 4 ? 4 + Math.sin(G.time * 4) * 2 : 0), false, false, true);
  }
  // rings beneath actors
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i]; if (!r.on) continue;
    const u = r.t / r.dur, rr = r.r0 + (r.r1 - r.r0) * u;
    ringP(r.x, r.y, rr, r.col, 1, r.t * 60, true);
    if (rr > 6) ringP(r.x, r.y, rr - 2, r.col === C.B3 ? C.B2 : r.col === C.G3 ? C.G2 : C.CR, 2, r.t * 60, true);
  }
  // actors (y-sorted)
  insertSort();
  for (let i = 0; i < sortN; i++) { const a = SORT[i]; if (a === H) drawHero(); else drawEnemy(a); }
  drawAuras();
  // projectiles
  for (let i = 0; i < PROJ.length; i++) {
    const p = PROJ[i]; if (!p.on) continue;
    if (p.k === 1) sprRot(p.m, ((p.t * 15) | 0) % 3, p.x, p.y, p.ang, 2, true);
    else if (p.k === 4) sprA(p.m, p.t, p.x, p.y, false, false, true);
    else sprA(p.m, p.t, p.x, p.y, false, false, true);
  }
  // fx
  for (let i = 0; i < FX.length; i++) {
    const f = FX[i]; if (!f.on || !f.m) continue;
    const fi = animFrame(f.m, f.t);
    if (f.ang !== 0 || f.sc !== 1) sprRot(f.m, fi, f.x, f.y, f.ang, f.sc, true);
    else spr(f.m, fi, f.x, f.y, f.flip, false, true);
  }
  // lightning
  for (let i = 0; i < BOLTS.length; i++) {
    const b = BOLTS[i]; if (!b.on) continue;
    let px = b.x0, py = b.y0;
    for (let k = 1; k <= 4; k++) {
      const u = k / 4;
      const nx = b.x0 + (b.x1 - b.x0) * u + (k < 4 ? rnd(-4, 4) : 0), ny = b.y0 + (b.y1 - b.y0) * u + (k < 4 ? rnd(-4, 4) : 0);
      lineP(px, py, nx, ny, k & 1 ? C.YL : C.CR, true);
      px = nx; py = ny;
    }
  }
  // particles
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i]; if (!p.on) continue;
    v.fillStyle = PAL[p.col];
    v.fillRect(Math.round(p.x + camX), Math.round(p.y + camY), p.sz, p.sz);
  }
  // damage numbers
  for (let i = 0; i < NUMS.length; i++) {
    const n = NUMS[i]; if (!n.on) continue;
    const pop = n.t < 0.017 ? -1 : 0;
    v.globalAlpha = n.t < 0.25 ? 1 : Math.max(0, 1 - (n.t - 0.25) / 0.25);
    text(n.s, n.x + camX, n.y + camY + pop, n.col, 1, 1);
    v.globalAlpha = 1;
  }
  // vignette + tints
  v.drawImage(vignCv, 0, ARENA_TOP);
  if (H.rushT > 0) {
    v.globalAlpha = 0.16 + 0.05 * Math.sin(G.time * 10);
    v.fillStyle = PAL[C.V1]; v.fillRect(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP);
    v.globalAlpha = 1;
  }
  if (G.lineT > 0) { rectP(0, Math.round(H.y - 8 + camY), VW, 1, C.CR); rectP(0, Math.round(H.y - 6 + camY), VW, 1, C.YL); }
  if (H.hp > 0 && H.hp < H.mhp * 0.25 && (((G.time * 3) | 0) & 1)) { v.globalAlpha = 0.12; v.fillStyle = PAL[C.R1]; v.fillRect(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP); v.globalAlpha = 1; }
}

/* ---------------- HUD ---------------- */
function drawHUD() {
  rectP(0, 0, VW, ARENA_TOP, C.D1);
  rectP(0, ARENA_TOP - 1, VW, 1, C.D3);
  spr(M.icon_heart, 0, 6, 7);
  spr(M.ui_hpframe, 0, 12, 3);
  const f = clamp(H.hp / H.mhp, 0, 1);
  const w = Math.round(68 * f);
  if (w > 0) { rectP(14, 5, w, 4, C.R2); rectP(14, 5, w, 1, C.R3); }
  if (H.shield > 0) { const sw = Math.round(68 * clamp(H.shield / H.mhp, 0, 1)); rectP(14, 8, sw, 1, C.B3); rectP(14, 5, Math.min(sw, 68), 1, C.B2); }
  text('' + Math.ceil(H.hp), 87, 3, H.hp < H.mhp * 0.3 ? 'r' : 'w', 0);
  text('W' + G.wave + '/' + WAVE_COUNT, 178, 3, 'y', 2);
  spr(M[Snd.muted ? 'icon_sound_off' : 'icon_sound_on'], 0, 187, 7);
  spr(M.icon_gold, 0, 6, 18);
  text('' + G.gold, 12, 14, 'y', 0);
  spr(M.icon_gem, 0, 46, 18);
  text(fmtN(G.souls || 0), 52, 14, 'p', 0);
  // cores row
  let x = 84;
  for (let i = 0; i < 8; i++) {
    const n = H.cores[i]; if (!n) continue;
    spr(M['icon_' + CORES[i].id], 0, x + 4, 17);
    for (let k = 0; k < n; k++) rectP(x + 1 + k * 3, 22, 2, 1, C.YL);
    x += 11;
  }
  // buffs (arena top-left)
  let bx = 4;
  if (H.buffDmgT > 0) { spr(M.icon_atk, 0, bx + 4, 30); bx += 10; }
  if (H.buffCritT > 0) { spr(M.icon_crit, 0, bx + 4, 30); bx += 10; }
  if (H.magnetT > 0) { spr(M.icon_gold, 0, bx + 4, 30); bx += 10; }
  if (H.rushT > 0) { text('FATE RUSH ' + Math.ceil(H.rushT), bx, 27, 'y', 0); }
  // boss bar
  const b = G.bossRef;
  if (b && b.on && b.st !== E_DIE) {
    spr(M.ui_bossframe, 0, 22, ARENA_TOP + 4);
    const bw = Math.round(146 * clamp(b.hp / b.mhp, 0, 1));
    rectP(24, ARENA_TOP + 6, bw, 4, C.R2); rectP(24, ARENA_TOP + 6, bw, 1, C.OR);
    text('TYRANT', 97, ARENA_TOP + 13, 'r', 1);
  }
  if (G.state !== ST_DUMMY) { drawHudMeta(); drawPowerHud(); }
}

/* ---------------- console (slot, buttons) ---------------- */
const BTN_SPIN = { x: 164, y: 398, r: 26 };
const BTN_DASH = { x: 121, y: 404, r: 16 };
const BTN_MUTE = { x: 187, y: 7, r: 10 };
// pixel offsets inside the dash button, sorted clockwise from 12 o'clock (for the cooldown sweep)
const DASH_SWEEP = (function () {
  const pts = [];
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
    if (x * x + y * y > 12.5 * 12.5) continue;
    let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2;
    pts.push([a, x, y]);
  }
  pts.sort(function (p, q) { return p[0] - q[0]; });
  const out = new Int8Array(pts.length * 2);
  for (let i = 0; i < pts.length; i++) { out[i * 2] = pts[i][1]; out[i * 2 + 1] = pts[i][2]; }
  return out;
})();
const DASH_SWEEP_N = DASH_SWEEP.length / 2;
function drawConsole() {
  const y0 = ARENA_BOT;
  rectP(0, y0, VW, VH - y0, C.D1);
  rectP(0, y0, VW, 1, C.P1);
  rectP(0, y0 + 1, VW, 1, C.D3);
  for (let yy = y0 + 8; yy < VH; yy += 8) for (let xx = ((yy >> 3) & 1) * 8; xx < 80; xx += 16) rectP(xx, yy, 1, 1, C.D2);
  // left panel: portrait + icon/bar rows
  rectP(3, y0 + 4, 20, 20, C.K);
  rectP(4, y0 + 5, 18, 18, H.evolved ? C.D3 : C.D2);
  rectP(4, y0 + 5, 18, 1, H.evolved ? C.BR2 : C.P1);
  spr(M['portrait_' + H.cls], 0, 13, y0 + 14);
  if (H.cls === 'blademaster') { text('BLADE', 26, y0 + 6, 'y', 0); text('MASTER', 26, y0 + 15, 'y', 0); }
  else { text(CLASSES[H.cls].title, 26, y0 + 6, H.evolved ? 'y' : 'w', 0); text(H.evolved ? 'EVOLVED' : 'NOVICE', 26, y0 + 15, 'd', 0); }
  const RY = y0 + 28;
  // EVO pips
  spr(M.icon_mom, 0, 7, RY + 4);
  for (let i = 0; i < 3; i++) spr(M[i < H.charges ? 'icon_star' : 'icon_star_off'], 0, 19 + i * 9, RY + 4);
  // SPIN pips
  spr(M.icon_gem, 0, 7, RY + 14);
  const mm = maxMom();
  for (let i = 0; i < mm; i++) spr(M[i < SLOT.mom ? 'icon_gem' : 'icon_gem_off'], 0, 19 + i * 9, RY + 14);
  // FATE bar (pity)
  spr(M.icon_fate, 0, 7, RY + 24);
  rectP(14, RY + 21, 44, 6, C.K); rectP(15, RY + 22, 42, 4, C.D2);
  const pw = Math.round(42 * Math.min(1, SLOT.pity / 4));
  if (pw > 0) { rectP(15, RY + 22, pw, 4, SLOT.pity >= 4 ? C.YL : C.R2); rectP(15, RY + 22, pw, 1, SLOT.pity >= 4 ? C.CR : C.R3); }
  for (let i = 1; i < 4; i++) rectP(15 + Math.round(42 * i / 4), RY + 22, 1, 4, C.K);
  // COMBO + JACKPOTS on one row
  spr(M.icon_ember, 0, 7, RY + 34);
  text('x', 13, RY + 31, 'd', 0);
  text('' + SLOT.combo, 19, RY + 31, SLOT.combo > 0 ? 'o' : 'd', 0);
  spr(M.icon_star, 0, 41, RY + 34);
  text('' + G.stats.triples, 47, RY + 31, 'y', 0);
  // auras
  for (let i = 0; i < H.auras.length; i++) {
    const k = H.auras[i];
    sprA(M['aura_' + AB[k].id], G.time, 8 + i * 13, y0 + 80);
    for (let l = 0; l < H.auraLv[k]; l++) rectP(4 + i * 13 + l * 3, y0 + 86, 2, 1, C.V2);
  }
  // reels
  const rx = 81, ry = y0 + 3;
  rectP(rx + 2, ry + 2, 108, 38, C.D2);
  for (let k = 0; k < 3; k++) {
    const wx = rx + 4 + k * 36, wy = ry + 4;
    rectP(wx, wy, 32, 34, C.K);
    v.save();
    v.beginPath(); v.rect(wx, wy, 32, 34); v.clip();
    const pos = SLOT.pos[k], base = Math.floor(pos), fr = pos - base;
    for (let j = -1; j <= 1; j++) {
      const idx = ((base + j) % 16 + 16) % 16;
      const sy = wy + 1 + (fr - j) * 32;
      spr(M[SYM_SPR[SLOT.strips[k][idx]]], 0, wx + 16, sy + 16);
    }
    if (SLOT.spinning && !SLOT.stopped[k]) { v.globalAlpha = 0.35; v.drawImage(dimCv, 0, 0, 32, 34, wx, wy, 32, 34); v.globalAlpha = 1; }
    v.restore();
    if (SLOT.glow > 0 && !SLOT.spinning && (((G.time * 12) | 0) & 1)) {
      const r = SLOT.res; const hit = (r[k] === r[(k + 1) % 3]) || (r[k] === r[(k + 2) % 3]);
      if (hit) { rectP(wx - 1, wy - 1, 34, 1, C.YL); rectP(wx - 1, wy + 34, 34, 1, C.YL); rectP(wx - 1, wy, 1, 34, C.YL); rectP(wx + 32, wy, 1, 34, C.YL); }
    }
  }
  spr(M.ui_reels, 0, rx, ry);
  // buttons
  const canSpin = SLOT.mom > 0 && !SLOT.spinning && SLOT.resolveT <= 0 && G.state === ST_RUN;
  spr(M.ui_spin, input.spinPressed > 0 ? 1 : canSpin ? 0 : 2, BTN_SPIN.x, BTN_SPIN.y);
  if (canSpin && Math.sin(G.time * 7) > -0.2) { // pulsing 1px outline when a spin is available
    v.fillStyle = PAL[Math.sin(G.time * 7) > 0.5 ? C.CR : C.YL];
    for (let i = 0; i < 96; i++) { const a = i / 96 * 6.2832; v.fillRect(Math.round(BTN_SPIN.x - 0.5 + Math.cos(a) * 24.5), Math.round(BTN_SPIN.y - 0.5 + Math.sin(a) * 24.5), 1, 1); }
  }
  text('SPIN', BTN_SPIN.x, BTN_SPIN.y - 5 + (input.spinPressed > 0 ? 1 : 0), canSpin ? 'y' : 'd', 1);
  text('x' + SLOT.mom, BTN_SPIN.x, BTN_SPIN.y + 5 + (input.spinPressed > 0 ? 1 : 0), canSpin ? 'w' : 'd', 1);
  const dashReady = H.dashCd <= 0;
  spr(M.ui_dash, input.dashPressed > 0 ? 1 : dashReady ? 0 : 2, BTN_DASH.x, BTN_DASH.y);
  if (!dashReady) { // radial cooldown sweep
    const n = Math.round(DASH_SWEEP_N * clamp(H.dashCd / 1.4, 0, 1));
    v.globalAlpha = 0.6; v.fillStyle = PAL[C.K];
    for (let i = 0; i < n; i++) v.fillRect(BTN_DASH.x + DASH_SWEEP[i * 2], BTN_DASH.y + DASH_SWEEP[i * 2 + 1], 1, 1);
    v.globalAlpha = 1;
  }
  text('DASH', BTN_DASH.x, BTN_DASH.y - 25, dashReady ? 'c' : 'd', 1);
  // virtual stick
  if (input.stickId >= 0) {
    spr(M.ui_stick_base, 0, input.sx, input.sy);
    spr(M.ui_stick_knob, 0, input.sx + input.kx, input.sy + input.ky);
  }
}

/* ---------------- banners / overlays ---------------- */
// compact banner pill: icon + one line of 8px text, max 140px wide
function drawPill(s, sub, col, scol, icon, yy) {
  let full = sub ? s + ' ' + sub : s;
  if (textW(full) > 122) full = s;
  if (textW(full) > 122) full = full.slice(0, 20);
  const w = Math.min(140, textW(full) + 18), x0 = 97 - (w >> 1);
  v.globalAlpha = 0.8; rectP(x0, yy, w, 11, C.K); v.globalAlpha = 1;
  rectP(x0, yy, w, 1, C.D3); rectP(x0, yy + 10, w, 1, C.D3);
  spr(M[icon] || M.icon_star, 0, x0 + 6, yy + 5);
  text(full, x0 + 12, yy + 2, col, 0, 1);
  if (sub && full !== s) text(sub, x0 + 12 + textW(s) + 6, yy + 2, scol, 0, 1);
}
function drawBanner() {
  const b = G.banner;
  if (b.t < b.dur && b.s) {
    const u = b.t / b.dur;
    if (!(u > 0.85 && (((b.t * 20) | 0) & 1))) {
      const yy = 46 - (b.t < 0.06 ? 3 : 0);
      drawPill(b.s, b.sub, b.col, b.scol, b.icon, yy);
    }
  }
  const t = G.toast;
  if (t.t < 0.9 && t.s && !(t.t > 0.75 && (((t.t * 20) | 0) & 1))) drawPill(t.s, '', t.col, 'w', t.icon, 60);
}

function dimArena(a) {
  v.drawImage(dimCv, 0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP, 0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP);
  v.globalAlpha = a; rectP(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP, C.K); v.globalAlpha = 1;
}
const CARD_W = 58, CARD_H = 84, CARD_TXT = 52; // inner text width (px)
// fit a string into the card: never wider than CARD_TXT (drops trailing chars)
function fitCard(s) { while (s.length > 1 && textW(s) > CARD_TXT) s = s.slice(0, -1); return s; }
function cardTitleLines(t) {
  if (textW(t) <= CARD_TXT) return [t];
  const sp = t.indexOf(' ');
  return sp > 0 ? [fitCard(t.slice(0, sp)), fitCard(t.slice(sp + 1))] : [fitCard(t)];
}
// fixed layout (offsets from the card top): kind 5, icon centre 21, title 32/41 (one line: 36),
// description 2 lines at 53/62, stat line 73. Every line is <= 52px wide, the card is 58x84.
const CARD_Y = { kind: 5, icon: 21, t1: 32, t2: 41, t: 36, d1: 53, d2: 62, stat: 73 };
function cardInfo(c) {
  if (c.kind === 0) return { title: CORES[c.id].name, lines: CORES[c.id].l, icon: M['icon_' + CORES[c.id].id] };
  if (c.kind === 1) return { title: AB[c.id].name, lines: AB_DESC[c.id], icon: M['aura_' + AB[c.id].id] };
  return { title: c.id === 1 ? 'TREASURE' : 'MEND', lines: c.id === 1 ? ['+60 GOLD'] : ['+35% HP', '+25 GOLD'], icon: M.icon_heart };
}
function drawCards() {
  dimArena(0.3);
  text('CHOOSE A FATE', 97, 96, 'y', 1, 1);
  text('WAVE ' + G.wave + ' CLEARED', 97, 108, 'd', 1, 1);
  for (let i = 0; i < 3; i++) {
    const c = G.cards[i];
    const x = 6 + i * 62, y = 124 + Math.round(Math.sin(G.time * 3 + i) * 1.5);
    spr(M[c.kind === 0 ? 'ui_card_core' : c.kind === 1 ? 'ui_card_aura' : 'ui_card_heal'], 0, x, y);
    const cx = x + 29, info = cardInfo(c);
    text(c.kind === 0 ? 'CORE' : c.kind === 1 ? 'AURA' : 'MEND', cx, y + CARD_Y.kind, c.kind === 0 ? 'c' : c.kind === 1 ? 'p' : 'g', 1);
    sprScaled(info.icon, ((G.time * 4) | 0) % info.icon.frames.length, cx, y + CARD_Y.icon, 2);
    const tl = cardTitleLines(info.title);
    if (tl.length > 1) { text(tl[0], cx, y + CARD_Y.t1, 'w', 1); text(tl[1], cx, y + CARD_Y.t2, 'w', 1); }
    else text(tl[0], cx, y + CARD_Y.t, 'w', 1);
    for (let l = 0; l < info.lines.length && l < 2; l++) text(fitCard(info.lines[l]), cx, y + (l ? CARD_Y.d2 : CARD_Y.d1), 'y', 1);
    let stat = '', sc = 'd';
    if (c.kind === 0 && H.cores[c.id]) stat = 'x' + H.cores[c.id] + '>' + (H.cores[c.id] + 1);
    if (c.kind === 1 && H.auraLv[c.id]) stat = 'LV UP';
    if (c.kind === 1 && !H.auraLv[c.id] && H.auras.length >= 3) { stat = 'REPLACE'; sc = 'r'; }
    if (stat) text(fitCard(stat), cx, y + CARD_Y.stat, sc, 1);
  }
  drawShop();
}

function drawEvolve() {
  const t = G.evo.t;
  dimArena(0.45);
  const sg = M['sigil_' + G.evo.cls];
  const sc = t < 0.25 ? 1 + (t / 0.25) * 2 : 3;
  sprScaled(sg, ((t * 8) | 0) & 1, 97, 150, Math.round(sc));
  const hm = HM[G.evo.cls].attack;
  sprScaled(hm, animFrame(hm, H.at), 97, 236, 3);
  if (t > 0.15) {
    text(CLASSES[G.evo.cls].title, 97, 248, 'y', 1, 2);
    const L = CLASS_LINES[G.evo.cls];
    for (let i = 0; i < L.length; i++) if (t > 0.3 + i * 0.12) text(L[i], 97, 270 + i * 10, 'w', 1);
  }
  text('EVOLUTION', 97, 92, ((t * 10) | 0) & 1 ? 'y' : 'o', 1);
  if (t < 0.12) { v.globalAlpha = 1 - t / 0.12; rectP(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP, C.CR); v.globalAlpha = 1; }
}

function drawTitle() {
  camX = 0; camY = 0;
  drawFloor();
  v.drawImage(vignCv, 0, ARENA_TOP);
  v.drawImage(dimCv, 0, 0);
  v.globalAlpha = 0.5; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1;
  rectP(0, 0, VW, ARENA_TOP, C.K);
  // breathing boss silhouette behind the logo
  const bm = EM[T_BOSS][0].idle;
  const bf = bm.frames[animFrame(bm, G.time * 0.8)];
  const bs = 2 + (Math.sin(G.time * 1.6) > 0.6 ? 0 : 0);
  v.drawImage(shadeSheet, bf[0], bf[1], bf[2], bf[3], 97 - bm.anchor[0] * bs, 92 - bm.anchor[1] * bs + Math.round(Math.sin(G.time * 1.6)), bf[2] * bs, bf[3] * bs);
  text('FATE', 97, 22, 'y', 1, 3);
  text('FOUNDRY', 97, 48, 'o', 1, 3);
  // ledge + hero line-up (idle loop, occasional swing)
  rectP(6, 122, VW - 12, 3, C.D3); rectP(6, 125, VW - 12, 1, C.K);
  for (let i = 0; i < CLASS_IDS.length; i++) {
    const c = CLASS_IDS[i];
    const st = ((G.time * 0.4 + i * 0.37) | 0) % 4;
    const m = st === 1 ? HM[c].attack : st === 3 ? HM[c].run : HM[c].idle;
    spr(M.shadow_hero, 0, 22 + i * 38, 121);
    sprA(m, G.time + i * 0.13, 22 + i * 38, 120, false, false, false);
  }
  // reels showcase (134..176) — clear gap to the enemy row below
  spr(M.ui_reels, 0, 41, 134);
  for (let k = 0; k < 3; k++) { rectP(45 + k * 36, 138, 32, 34, C.K); spr(M[SYM_SPR[(((G.time * 2) | 0) + k * 2) % 5]], 0, 61 + k * 36, 155); }
  // enemy line-up: feet on a ledge at 206 (sprites 188..204, bat hovers at 198)
  rectP(6, 206, VW - 12, 3, C.D3); rectP(6, 209, VW - 12, 1, C.K);
  for (let i = 0; i < 5; i++) {
    const m = ((G.time * 0.7 + i * 0.5) | 0) % 2 ? EM[i][0].attack : EM[i][0].run;
    sprA(m, G.time + i * 0.21, 22 + i * 38, 204 - (i === 1 ? 6 : 0), true, false, false);
  }
  // elites flank the caption from above it, caption sits below them (no overlap)
  sprA(EM[T_ELITE_A][0].idle, G.time + 0.3, 62, 236, false, false, false);
  sprA(EM[T_ELITE_B][0].idle, G.time + 0.6, 133, 236, true, false, false);
  rectP(44, 238, 107, 11, C.K);
  text('ELITES DROP AURAS', 97, 240, 'p', 1);
  // clean dark band for the call to action: nothing is drawn behind these lines
  rectP(0, 252, VW, 46, C.K); rectP(0, 252, VW, 1, C.D3);
  if (((G.time * 2) | 0) & 1) text(MS.stats.runs > 0 ? 'ENTER FORGE' : 'TAP TO START', 97, 257, 'w', 1, 2);
  text(sndOk() ? (Snd.muted ? 'SOUND OFF' : 'SOUND ON') : 'TAP TO SOUND ON', 97, 276, 'c', 1);
  const b = G.best;
  text(b ? 'BEST W' + b.wave + '  ' + b.score : 'NO BEST YET', 97, 287, 'y', 1);
  // controls footer + rules
  rectP(0, 298, VW, VH - 298, C.D1);
  rectP(0, 298, VW, 1, C.P1);
  if (MS.stats.runs > 0) { drawTitleMeta(); }
  else {
  text('HOW TO PLAY', 97, 305, 'o', 1);
  const rows = [['icon_heart', 'DRAG LEFT SIDE TO MOVE'], ['icon_atk', 'AUTO ATTACK + DASH'], ['icon_gem', 'SPIN THE FATE SLOT'],
    ['icon_star', '3 OF A KIND = JACKPOT'], ['icon_mom', '3 TRIPLES = EVOLVE'], ['icon_kills', '12 WAVES + TYRANT']];
  for (let i = 0; i < rows.length; i++) {
    const yy = 318 + i * 12 + (i >= 2 ? 6 : 0);
    spr(M[rows[i][0]], 0, 26, yy + 4);
    text(rows[i][1], 34, yy, i >= 2 ? 'w' : 'd', 0);
  }
  }
  text('F3 DEBUG  M MUTE', 97, 410, 'd', 1);
  if (G.offline) drawOfflineModal();
  if (G.claimT > 0) drawClaim();
  spr(M[Snd.muted ? 'icon_sound_off' : 'icon_sound_on'], 0, 187, 7);
}

function drawGameOver() {
  dimArena(0.35);
  const t = G.goT;
  text(G.victory ? 'VICTORY' : 'FALLEN', 97, 92, G.victory ? 'y' : 'r', 1, 3);
  const rows = [['WAVE', G.wave + '/' + WAVE_COUNT], ['KILLS', '' + G.kills], ['GOLD', '' + G.gold], ['SCORE', '' + G.score], ['CLASS', CLASSES[H.cls].title], ['JACKPOTS', '' + G.stats.triples]];
  for (let i = 0; i < rows.length; i++) {
    if (t < 0.2 + i * 0.1) break;
    text(rows[i][0], 30, 132 + i * 13, 'd', 0);
    text(rows[i][1], 165, 132 + i * 13, 'w', 2);
  }
  const b = G.best;
  if (t > 0.9 && b) {
    text(G.newBest ? 'NEW BEST!' : 'BEST W' + b.wave + ' ' + b.score, 97, 222, G.newBest ? 'y' : 'd', 1);
  }
  const hm = HM[H.cls];
  sprA(G.victory ? hm.idle : hm.death, G.victory ? G.time : 9, 97, 268, false, false, false);
  if (t > 1 && (((G.time * 2) | 0) & 1)) text('TAP TO RETRY', 97, 292, 'w', 1);
}

let fpsEMA = 60, lastFrameMs = 16.7;
function drawDebug() {
  if (!G.debug) return;
  let np = 0; for (let i = 0; i < PARTS.length; i++) if (PARTS[i].on) np++;
  let ne = 0; for (let i = 0; i < ENEMIES.length; i++) if (ENEMIES[i].on) ne++;
  v.globalAlpha = 0.75; rectP(2, ARENA_TOP + 18, 92, 34, C.K); v.globalAlpha = 1;
  text('FPS ' + Math.round(fpsEMA), 4, ARENA_TOP + 20, fpsEMA >= 55 ? 'g' : 'r', 0);
  text('E ' + ne + ' P ' + np, 4, ARENA_TOP + 30, 'w', 0);
  text(STATE_NAMES[G.state] + ' ' + SCALE + 'X', 4, ARENA_TOP + 40, 'c', 0);
}

function resetV() {
  v.setTransform(1, 0, 0, 1, 0, 0);
  v.globalAlpha = 1;
  v.globalCompositeOperation = 'source-over';
  if (v.filter !== undefined && v.filter !== 'none') v.filter = 'none';
  v.imageSmoothingEnabled = false;
}
function render() {
  resetV();
  metaStateGuard();
  rectP(0, 0, VW, VH, C.K);
  if (!spritesReady) { present(); return; }
  if (G.state === ST_TITLE) {
    drawTitle();
    if (G.offline) setKo('', '', 0); else setKo('title', '<b>운명의 주조장</b> · 슬롯으로 운명을 주조하라', 73);
  } else if (G.state === ST_FORGE) { setKo('', '', 0); resetV(); drawForge(); }
  else if (G.state === ST_CODEX) { setKo('', '', 0); resetV(); drawCodex(); }
  else if (G.state === ST_DUMMY) { setKo('', '', 0); drawWorld(); resetV(); camX = 0; camY = 0; drawDummyUI(); }
  else {
    drawWorld();
    // banners/toasts are small text: never draw them under the overlay dither
    if (G.state === ST_RUN || (G.state === ST_WAVE_CLEAR && G.wc !== 1)) drawBanner();
    if (G.flash > 0) { v.globalAlpha = Math.min(G.flashFull ? 0.95 : 0.6, G.flash * 2); if (G.flashFull) rectP(0, 0, VW, VH, G.flashCol); else rectP(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP, G.flashCol); v.globalAlpha = 1; } else G.flashFull = false;
    if (G.state === ST_WAVE_CLEAR && G.wc === 1) drawCards();
    if (G.state === ST_WAVE_CLEAR && G.wc === 2) text('NEXT WAVE IN ' + Math.ceil(3 - G.wcT), 97, 150, 'r', 1);
    if (G.state === ST_EVOLVE) drawEvolve();
    if (G.state === ST_DECIDE) drawDecide();
    if (G.state === ST_GAMEOVER) { drawRunSummary(); setKo('go', G.victory ? '<b>주조 완료!</b> 폭군을 쓰러뜨렸다' : '운명이 다했다… 탭하여 재도전', 306); }
    else setKo('', '', 0);
    // HUD + console last: clean state, no dim/dither/transform over the small text
    resetV(); camX = 0; camY = 0;
    drawHUD();
    drawConsole();
  }
  resetV();
  drawDebug();
  present();
}
function present() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  noSmooth(ctx);
  ctx.drawImage(view, 0, 0, VW * SCALE, VH * SCALE);
}

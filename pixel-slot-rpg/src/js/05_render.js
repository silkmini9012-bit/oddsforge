/* ================================================================
   Rendering: world, HUD, console, overlays
   ================================================================ */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let floorCv = null, vignCv = null, glowCv = [null, null], dimCv = null;
const PROPS = [
  { k: 'prop_pillar', x: 18, y: 54 }, { k: 'prop_pillar', x: 177, y: 54 },
  { k: 'prop_pillar', x: 18, y: 322 }, { k: 'prop_pillar', x: 177, y: 322 },
  { k: 'prop_brazier', x: 97, y: 50 }, { k: 'prop_brazier', x: 14, y: 190 }, { k: 'prop_brazier', x: 181, y: 190 },
];
const BRAZ = [[97, 44], [14, 184], [181, 184]];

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
      const d = Math.sqrt((x - 24) * (x - 24) + (y - 24) * (y - 24) * 1.4) / (22 + g * 2);
      if (d >= 1) continue;
      const th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const dens = (1 - d) * 0.75;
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
    const ex = Math.min(x, VW - 1 - x) / 26, ey = Math.min(y, vh - 1 - y) / 26;
    const e = Math.min(ex, ey);
    if (e >= 1) continue;
    const th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
    if (th > e * 1.35 + 0.15) vc.fillRect(x, y, 1, 1);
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
  v.drawImage(floorCv, -4 + parX + camX, ARENA_TOP - 4 + parY + camY);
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
  const m = heroMeta();
  const flip = H.face < 0 && (H.dir === 0 || H.st === H_ATK || H.st === H_HURT || H.st === H_DEAD || H.st === H_IDLE);
  const blink = H.iT > 0 && H.dashT <= 0 && H.st !== H_DEAD && (((G.time * 16) | 0) & 1);
  if (!blink) sprA(m, H.at, H.x, H.y, flip, H.flash > 0 || (H.absorbT > 0 && (((G.time * 20) | 0) & 1)), true);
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
  if (H.st !== H_DEAD || H.at < 0.5) spr(M.shadow_s, 0, H.x, H.y + 1, false, false, true);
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
    if (n.t > 0.6 && (((n.t * 20) | 0) & 1)) continue;
    const pop = n.t < 0.08 ? -2 : 0;
    text(n.s, n.x + camX, n.y + camY + pop, n.col, 1, n.sc);
  }
  // vignette + tints
  v.drawImage(vignCv, 0, ARENA_TOP);
  if (H.rushT > 0) {
    v.globalAlpha = 0.16 + 0.05 * Math.sin(G.time * 10);
    v.fillStyle = PAL[C.V1]; v.fillRect(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP);
    v.globalAlpha = 1;
  }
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
  spr(M.icon_kills, 0, 46, 18);
  text('' + G.kills, 52, 14, 'w', 0);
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
}

/* ---------------- console (slot, buttons) ---------------- */
const BTN_SPIN = { x: 164, y: 398, r: 26 };
const BTN_DASH = { x: 121, y: 404, r: 16 };
const BTN_MUTE = { x: 187, y: 7, r: 10 };
function drawConsole() {
  const y0 = ARENA_BOT;
  rectP(0, y0, VW, VH - y0, C.D1);
  rectP(0, y0, VW, 1, C.P1);
  rectP(0, y0 + 1, VW, 1, C.D3);
  for (let yy = y0 + 8; yy < VH; yy += 8) for (let xx = ((yy >> 3) & 1) * 8; xx < 80; xx += 16) rectP(xx, yy, 1, 1, C.D2);
  // left column info
  text(CLASSES[H.cls].title, 4, y0 + 5, H.evolved ? 'y' : 'w', 0);
  text('EVO', 4, y0 + 16, 'd', 0);
  for (let i = 0; i < 3; i++) spr(M[i < H.charges ? 'icon_star' : 'icon_star_off'], 0, 28 + i * 10, y0 + 20);
  text('SPIN', 4, y0 + 27, 'd', 0);
  const mm = maxMom();
  for (let i = 0; i < mm; i++) spr(M[i < SLOT.mom ? 'icon_gem' : 'icon_gem_off'], 0, 32 + i * 9, y0 + 31);
  text('FATE', 4, y0 + 38, 'd', 0);
  for (let i = 0; i < 5; i++) rectP(31 + i * 6, y0 + 40, 4, 4, i < SLOT.pity ? C.R3 : C.D3);
  if (SLOT.combo > 0) text('COMBO x' + SLOT.combo, 4, y0 + 49, 'o', 0);
  text('JKP ' + G.stats.triples, 4, y0 + 59, 'd', 0);
  // auras
  for (let i = 0; i < H.auras.length; i++) {
    const k = H.auras[i];
    sprA(M['aura_' + AB[k].id], G.time, 8 + i * 13, y0 + 76);
    for (let l = 0; l < H.auraLv[k]; l++) rectP(4 + i * 13 + l * 3, y0 + 82, 2, 1, C.V2);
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
  text('SPIN', BTN_SPIN.x, BTN_SPIN.y - 5 + (input.spinPressed > 0 ? 1 : 0), canSpin ? 'y' : 'd', 1);
  text('x' + SLOT.mom, BTN_SPIN.x, BTN_SPIN.y + 5 + (input.spinPressed > 0 ? 1 : 0), canSpin ? 'w' : 'd', 1);
  const dashReady = H.dashCd <= 0;
  spr(M.ui_dash, input.dashPressed > 0 ? 1 : dashReady ? 0 : 2, BTN_DASH.x, BTN_DASH.y);
  text(dashReady ? 'DASH' : '' + Math.ceil(H.dashCd * 10) / 10, BTN_DASH.x, BTN_DASH.y - 25, dashReady ? 'c' : 'd', 1);
  // virtual stick
  if (input.stickId >= 0) {
    spr(M.ui_stick_base, 0, input.sx, input.sy);
    spr(M.ui_stick_knob, 0, input.sx + input.kx, input.sy + input.ky);
  }
}

/* ---------------- banners / overlays ---------------- */
function drawBanner() {
  const b = G.banner;
  if (b.t < b.dur && b.s) {
    const u = b.t / b.dur;
    if (!(u > 0.85 && (((b.t * 20) | 0) & 1))) {
      const yy = 112 - (b.t < 0.1 ? (0.1 - b.t) * 80 : 0);
      v.globalAlpha = 0.7; rectP(0, yy - 4, VW, b.sub ? 30 : 22, C.K); v.globalAlpha = 1;
      const sc = textW(b.s, 2) > VW - 6 ? 1 : 2;
      text(b.s, 97, yy + (sc === 1 ? 4 : 0), b.col, 1, sc);
      if (b.sub) text(b.sub, 97, yy + 16, b.scol, 1, 1);
    }
  }
  const t = G.toast;
  if (t.t < 1.3 && t.s && !(t.t > 1 && (((t.t * 20) | 0) & 1))) text(t.s, 97, 64, t.col, 1, 1);
}

function drawCards() {
  v.drawImage(dimCv, 0, 0); v.globalAlpha = 0.3; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1;
  text('CHOOSE A FATE', 97, 96, 'y', 1, 1);
  text('WAVE ' + G.wave + ' CLEARED', 97, 108, 'd', 1, 1);
  for (let i = 0; i < 3; i++) {
    const c = G.cards[i];
    const x = 6 + i * 62, y = 124 + Math.round(Math.sin(G.time * 3 + i) * 1.5);
    spr(M[c.kind === 0 ? 'ui_card_core' : c.kind === 1 ? 'ui_card_aura' : 'ui_card_heal'], 0, x, y);
    const cx = x + 29;
    text(c.kind === 0 ? 'CORE' : c.kind === 1 ? 'AURA' : 'MEND', cx, y + 7, c.kind === 0 ? 'c' : c.kind === 1 ? 'p' : 'g', 1);
    let title, lines, icon;
    if (c.kind === 0) { title = CORES[c.id].name; lines = CORES[c.id].l; icon = M['icon_' + CORES[c.id].id]; }
    else if (c.kind === 1) { title = AB[c.id].name; lines = AB_DESC[c.id]; icon = M['aura_' + AB[c.id].id]; }
    else { title = c.id === 1 ? 'TREASURE' : 'MEND'; lines = c.id === 1 ? ['+60 GOLD'] : ['+35% HP', '+25 GOLD']; icon = M.icon_heart; }
    sprScaled(icon, ((G.time * 4) | 0) % icon.frames.length, cx, y + 30, 2);
    // title (split long names onto two lines)
    const sp = title.indexOf(' ');
    if (textW(title) > 50 && sp > 0) { text(title.slice(0, sp), cx, y + 42, 'w', 1); text(title.slice(sp + 1), cx, y + 51, 'w', 1); }
    else text(title, cx, y + 46, 'w', 1);
    for (let l = 0; l < lines.length; l++) text(lines[l], cx, y + 61 + l * 8, 'y', 1);
    if (c.kind === 0 && H.cores[c.id]) text('x' + H.cores[c.id] + '>' + (H.cores[c.id] + 1), cx, y + 88, 'd', 1);
    if (c.kind === 1 && H.auraLv[c.id]) text('LV UP', cx, y + 88, 'd', 1);
    if (c.kind === 1 && !H.auraLv[c.id] && H.auras.length >= 3) text('REPLACE', cx, y + 88, 'r', 1);
  }
  text('TAP A CARD', 97, 222, ((G.time * 2) | 0) & 1 ? 'w' : 'd', 1);
}

function drawEvolve() {
  const t = G.evo.t;
  v.drawImage(dimCv, 0, 0); v.globalAlpha = 0.45; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1;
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
  if (t < 0.12) { v.globalAlpha = 1 - t / 0.12; rectP(0, 0, VW, VH, C.CR); v.globalAlpha = 1; }
}

function drawTitle() {
  camX = 0; camY = 0;
  drawFloor();
  v.drawImage(vignCv, 0, ARENA_TOP);
  v.drawImage(dimCv, 0, 0);
  rectP(0, 0, VW, ARENA_TOP, C.K);
  rectP(0, ARENA_BOT, VW, VH - ARENA_BOT, C.K);
  text('FATE', 97, 44, 'y', 1, 3);
  text('FOUNDRY', 97, 70, 'o', 1, 3);
  // parade of animated actors
  for (let i = 0; i < CLASS_IDS.length; i++) {
    const c = CLASS_IDS[i];
    const st = ((G.time * 0.5 + i * 0.37) | 0) % 3;
    const m = st === 0 ? HM[c].run : st === 1 ? HM[c].attack : HM[c].idle;
    sprA(m, G.time + i * 0.13, 22 + i * 38, 168, false, false, false);
  }
  const en = ['goblin', 'bat', 'skeleton', 'slime', 'wraith'];
  for (let i = 0; i < 5; i++) {
    const m = ((G.time * 0.7 + i * 0.5) | 0) % 2 ? EM[i][0].attack : EM[i][0].run;
    sprA(m, G.time + i * 0.21, 22 + i * 38, 210 - (i === 1 ? 6 : 0), true, false, false);
  }
  sprA(EM[T_BOSS][0].idle, G.time, 97, 262, true, false, false);
  sprA(EM[T_ELITE_A][0].idle, G.time + 0.3, 50, 258, false, false, false);
  sprA(EM[T_ELITE_B][0].idle, G.time + 0.6, 144, 258, true, false, false);
  for (let k = 0; k < 3; k++) spr(M[SYM_SPR[(((G.time * 2) | 0) + k * 3) % 5]], 0, 61 + k * 36, 302);
  if (((G.time * 2) | 0) & 1) text('TAP TO START', 97, 330, 'w', 1);
  if (!sndOk()) text('TAP TO SOUND ON', 97, 344, 'c', 1);
  const b = G.best;
  if (b) text('BEST W' + b.wave + ' ' + b.score, 97, 358, 'y', 1);
  text('DRAG LEFT SIDE: MOVE', 97, 376, 'd', 1);
  text('SPIN: FATE SLOT  DASH: EVADE', 97, 386, 'd', 1);
  text('12 WAVES + TYRANT', 97, 396, 'd', 1);
  spr(M[Snd.muted ? 'icon_sound_off' : 'icon_sound_on'], 0, 187, 7);
}

function drawGameOver() {
  v.drawImage(dimCv, 0, 0); v.globalAlpha = 0.35; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1;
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

function render() {
  v.setTransform(1, 0, 0, 1, 0, 0);
  v.globalAlpha = 1;
  rectP(0, 0, VW, VH, C.K);
  if (!spritesReady) { present(); return; }
  if (G.state === ST_TITLE) {
    drawTitle();
    setKo('title', '<b>운명의 주조장</b><br>슬롯으로 운명을 주조하라', 92);
  } else {
    drawWorld();
    drawBanner();
    if (G.flash > 0) { v.globalAlpha = Math.min(0.6, G.flash * 2); rectP(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP, G.flashCol); v.globalAlpha = 1; }
    drawHUD();
    drawConsole();
    if (G.state === ST_WAVE_CLEAR && G.wc === 1) drawCards();
    if (G.state === ST_WAVE_CLEAR && G.wc === 2) text('NEXT WAVE IN ' + Math.ceil(3 - G.wcT), 97, 150, 'r', 1);
    if (G.state === ST_EVOLVE) drawEvolve();
    if (G.state === ST_GAMEOVER) { drawGameOver(); setKo('go', G.victory ? '<b>주조 완료!</b> 폭군을 쓰러뜨렸다' : '운명이 다했다… 탭하여 재도전', 306); }
    else setKo('', '', 0);
  }
  drawDebug();
  present();
}
function present() {
  noSmooth(ctx);
  ctx.drawImage(view, 0, 0, VW * SCALE, VH * SCALE);
}

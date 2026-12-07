/* ================================================================
   Rendering (canvas = battle art only; HUD, menus and every word are DOM)
   ================================================================ */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let floorCv = null, vignCv = null, glowCv = [null, null], dimCv = null;
const PROPS = [
  { k: 'prop_pillar', x: 9, y: 50 }, { k: 'prop_pillar', x: 186, y: 50 },
  { k: 'prop_pillar', x: 9, y: 380 }, { k: 'prop_pillar', x: 186, y: 380 },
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
  if (!onScreen(e.x, e.y, 40)) return;   // R9-2 culling
  const d = e.def, m = e.m;
  if (e.st === E_SPAWN) {
    sprA(M.telegraph, e.at, e.x, e.y - 4, false, false, true);
    if (((e.at * 20) | 0) & 1) ringP(e.x, e.y - 2, d.r + 4 - e.at * 4, C.R3, 2, 0, true);
    return;
  }
  if (e.nem && e.st !== E_DIE) { ringP(e.x, e.y - 1, d.r + 6 + Math.sin(G.time * 6) * 1.5, C.R2, 1, G.time * 40, true); ringP(e.x, e.y - 1, d.r + 3, C.D3, 1, -G.time * 30, true); }   // R18: a nemesis wears a red double ring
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
  if (e.stunT > 0) for (let k = 0; k < 3; k++) { const a = G.time * 6 + k * 2.09; rectP(e.x + Math.cos(a) * 5 + camX, e.y - d.h - 3 + Math.sin(a) * 2 + camY, 1, 1, k === 1 ? C.CR : C.YL); }
  if (e.gob) ringP(e.x, e.y - 2, 9, C.YL, 2, G.time * 40, true);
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
    buffEnemyMark(Math.round(e.x + camX), Math.round(e.y - d.h - 10 + camY));   // R12: risky path = a small red up-triangle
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
    v.globalAlpha = 0.45 * (g.a === undefined ? 1 : g.a) * (1 - g.t / 0.2);
    spr(g.m, g.fi, g.x, g.y, g.flip, true, true);
  }
  v.globalAlpha = 1;
  drawTierAura();
  if (H.strikeT > 0 && H.dashT <= 0 && H.st !== H_DEAD) ringP(H.x, H.y - 2, 12, C.CR, 1, G.time * 30, true);   // R16: a strike is ready
  drawMythicFx();
  const m = heroMeta();
  const flip = H.face < 0 && (H.dir === 0 || H.st === H_ATK || H.st === H_HURT || H.st === H_DEAD || H.st === H_IDLE);
  const blink = H.iT > 0 && H.dashT <= 0 && H.st !== H_DEAD && (((G.time * 16) | 0) & 1);
  const bobX = (H.st === H_RUN && H.dir === 0) ? Math.round(Math.sin(H.at * 12 * Math.PI / 3) * 1.5) * H.face : 0;
  drawGear(false);
  if (!blink) buffDrawHero(m, flip, bobX);   // R12: white outline blink while invulnerable (철벽 / 보너스 방)
  if (!blink) sprA(m, H.at, H.x + bobX, H.y, flip, H.flash > 0 || (H.absorbT > 0 && (((G.time * 20) | 0) & 1)), true);
  if (!blink) drawGear(true);
  if (H.shield > 0 && H.st !== H_DEAD) ringP(H.x, H.y - 8, 12, C.B3, 2, G.time * 30, true);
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
  camX = (s > 0.3 ? Math.round(rnd(-s, s)) : 0) + (BVIEW.on ? BVIEW.bx - Math.round(CAM.x) : 0);   // R9-2 camera
  camY = (s > 0.3 ? Math.round(rnd(-s, s)) : 0) + (BVIEW.on ? BVIEW.by - Math.round(CAM.y) : 0);
  if (BVIEW.on && WD.built) drawWorldFloor(); else drawFloor();
  // hazards
  for (let i = 0; i < HAZ.length; i++) { const h = HAZ[i]; if (h.on) sprA(M.fx_fire, h.t + i * 0.1, h.x, h.y, false, false, true); }
  // shadows
  for (let i = 0; i < ENEMIES.length; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_SPAWN || (e.st === E_DIE && e.at > 0.3) || !onScreen(e.x, e.y, 30)) continue;
    spr(M[e.def.sh], 0, e.x, e.y + 1, false, false, true);
  }
  if (H.st !== H_DEAD || H.at < 0.5) spr(M.shadow_hero, 0, H.x, H.y + 1, false, false, true);
  // orbs (R7: graded spoils stand in a light pillar of their grade colour)
  for (let i = 0; i < ORBS.length; i++) {
    const o = ORBS[i]; if (!o.on) continue;
    if (!onScreen(o.x, o.y, 40) && !(o.k === 6 && o.val >= 4)) continue;
    if (o.life - o.t < 3 && !o.pull && (((G.time * 10) | 0) & 1)) continue;
    if (o.k === 6 || o.k === 7) { drawLoot(o, i); continue; }
    if (o.k === 8) { drawPieceOrb(o); continue; }
    const m = o.k === 0 ? M.fx_coin : o.k === 1 ? M.fx_heal : o.k === 2 ? M.gem_core : o.k === 3 ? M.gem_gamble : o.k === 5 ? M.fx_star : M['mote_' + AB[o.ab].id];
    sprA(m, o.t + i * 0.1, o.x, o.y - o.z - (o.k === 4 ? 4 + Math.sin(G.time * 4) * 2 : 0), false, false, true);
    if (o.k === 5) ringP(o.x, o.y - o.z - 3, 5, C.V2, 2, G.time * 40, true);
  }
  drawProps();   // R21b
  drawFun();     // R23
  // rings beneath actors
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i]; if (!r.on) continue;
    const u = r.t / r.dur, rr = r.r0 + (r.r1 - r.r0) * u;
    ringP(r.x, r.y, rr, r.col, 1, r.t * 60, true);
    if (rr > 6) ringP(r.x, r.y, rr - 2, r.col === C.B3 ? C.B2 : r.col === C.G3 ? C.G2 : C.CR, 2, r.t * 60, true);
  }
  drawObjects();
  drawKeeperFx();
  drawPills();   // R30: the drop's light pillar
  // actors (y-sorted)
  insertSort();
  for (let i = 0; i < sortN; i++) { const a = SORT[i]; if (a === H) drawHero(); else drawEnemy(a); }
  drawComp(); drawMind();
  drawParty();
  drawMinions();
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
    text(n.s, n.x + camX, n.y + camY + pop, n.col, 1, n.sc || 1);
    if (n.tri >= 0) numTri(Math.round(n.x + camX + textW(n.s, n.sc || 1) / 2 + 4), Math.round(n.y + camY + pop - 2), n.tri);
    v.globalAlpha = 1;
  }
  // absorb combo counter over the hero
  if (G.comboShow > 0 && G.combo >= 3) text('+' + G.combo, H.x + camX, H.y - 34 + camY, G.combo >= 13 ? 'y' : 'w', 1, 1);
  // vignette + tints
  v.drawImage(vignCv, 0, ARENA_TOP);
  drawEdge();
  buffDrawScreen();   // R12: the faint violet curse vignette
  if (G.lineT > 0) { rectP(0, Math.round(H.y - 8 + camY), VW, 1, C.CR); rectP(0, Math.round(H.y - 6 + camY), VW, 1, C.YL); }
  if (H.hp > 0 && H.hp < H.mhp * 0.25 && (((G.time * 3) | 0) & 1)) { v.globalAlpha = 0.12; v.fillStyle = PAL[C.R1]; v.fillRect(0, ARENA_TOP, VW, ARENA_BOT - ARENA_TOP); v.globalAlpha = 1; }
}

/* ---------------- canvas-side overlays (no text: all words live in the DOM layer, 05b_ui.js) ---------------- */
function drawTierAura() {
  const T = bladeT(), B = BLADE[T];
  if (T < 2 || H.st === H_DEAD) return;
  ringP(H.x, H.y, 7 + T * 2, B.ring, T >= 4 ? 1 : 2, G.time * (10 + T * 6), true);
  if (T >= 5 && (((G.time * 4) | 0) & 1)) ringP(H.x, H.y, 7 + T * 2 + 3, C.PK, 3, -G.time * 20, true);
}
function drawMythicFx() {
  if (G.mythic < 0 || H.st === H_DEAD) return;
  const m = MYTHICS[G.mythic];
  ringP(H.x, H.y, 22, m.col, 3, G.time * 40, true);
  if (m.id === 'aegis') for (let k = 0; k < 3; k++) { const a = G.time * 3 + k * 2.094; spr(M.icon_shield, 0, H.x + Math.cos(a) * 20, H.y - 6 + Math.sin(a) * 16, false, false, true); }
}
function drawStick() {
  if (input.stickId < 0) return;
  spr(M.ui_stick_base, 0, input.sx, input.sy);
  // R11: the dash line. Same radius the input judges with (stickR); crossing it fast = a dash, inside = steering only
  const R = stickR(); v.globalAlpha = 0.6; v.fillStyle = PAL[C.CR];
  for (let i = 0; i < 40; i += 2) { const a = i / 40 * Math.PI * 2; v.fillRect(Math.round(input.sx + Math.cos(a) * R), Math.round(input.sy + Math.sin(a) * R), 1, 1); }
  v.globalAlpha = 1;
  spr(M.ui_stick_knob, 0, input.sx + input.kx, input.sy + input.ky);
}
function dimAll(a) { v.globalAlpha = a; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1; }
function drawEvolveFx() {
  const t = G.evo.t;
  dimAll(0.55);
  const sg = M['sigil_' + G.evo.cls];
  const sc = t < 0.25 ? 1 + (t / 0.25) * 2 : 3;
  sprScaled(sg, ((t * 8) | 0) & 1, 97, 150, Math.round(sc));
  const hm = HM[G.evo.cls].attack;
  sprScaled(hm, animFrame(hm, H.at), 97, 250, 3);
  if (t < 0.12) { v.globalAlpha = 1 - t / 0.12; rectP(0, 0, VW, VH, C.CR); v.globalAlpha = 1; }
}
// title / forge background: the dungeon floor, dimmed, with the cast idling
function drawTitleBg() {
  camX = 0; camY = 0;
  drawFloor();
  v.drawImage(vignCv, 0, ARENA_TOP);
  const bm = EM[T_BOSS][0].idle;
  const bf = bm.frames[animFrame(bm, G.time * 0.8)];
  v.drawImage(shadeSheet, bf[0], bf[1], bf[2], bf[3], 97 - bm.anchor[0] * 2, 196 - bm.anchor[1] * 2 + Math.round(Math.sin(G.time * 1.6)), bf[2] * 2, bf[3] * 2);
  for (let i = 0; i < CLASS_IDS.length; i++) {
    const c = CLASS_IDS[i];
    spr(M.shadow_hero, 0, 22 + i * 38, 291);
    sprA(HM[c].idle, G.time + i * 0.13, 22 + i * 38, 290, false, false, false);
  }
  for (let i = 0; i < 5; i++) sprA(EM[i][0].run, G.time + i * 0.21, 22 + i * 38, 324 - (i === 1 ? 6 : 0), true, false, false);
  dimAll(0.45);
}
function drawHubBg() { camX = 0; camY = 0; drawFloor(); v.drawImage(vignCv, 0, ARENA_TOP); dimAll(0.7); }

let fpsEMA = 60, lastFrameMs = 16.7;
function drawDebug() { // digits only: fps / enemies / particles
  if (!G.debug) return;
  let np = 0; for (let i = 0; i < PARTS.length; i++) if (PARTS[i].on) np++;
  let ne = 0; for (let i = 0; i < ENEMIES.length; i++) if (ENEMIES[i].on) ne++;
  v.globalAlpha = 0.75; rectP(2, ARENA_TOP + 30, 40, 24, C.K); v.globalAlpha = 1;
  text('' + Math.round(fpsEMA), 4, ARENA_TOP + 32, fpsEMA >= 55 ? 'g' : 'r', 0);
  text(ne + ' ' + np, 4, ARENA_TOP + 42, 'w', 0);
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
  setBattleView(spritesReady && G.state !== ST_TITLE && G.state !== ST_FORGE && G.state !== ST_CODEX);
  if (!spritesReady) { present(); return; }
  if (G.state === ST_TITLE) drawTitleBg();
  else if (G.state === ST_FORGE) drawHubBg();
  else {
    drawWorld();
    if (G.flash > 0) { v.globalAlpha = Math.min(G.flashFull ? 0.95 : 0.6, G.flash * 2); rectP(0, 0, VW, VH, G.flashCol); v.globalAlpha = 1; } else G.flashFull = false;
    drawTf();
    if (G.state === ST_EVOLVE) drawEvolveFx();
    else if (G.state === ST_DECIDE || G.state === ST_GAMEOVER) dimAll(0.5);
    else if (G.state === ST_EVENT) dimAll(0.35);
    resetV(); camX = 0; camY = 0;
    if (G.state === ST_RUN) drawStick();
  }
  resetV();
  drawDebug();
  present();
  uiSync();
}
function present() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  noSmooth(ctx);
  if (BVIEW.on) ctx.drawImage(view, BVIEW.bx, BVIEW.by, BVIEW.bw, BVIEW.bh, 0, 0, BVIEW.bw * SCALE, BVIEW.bh * SCALE);
  else ctx.drawImage(view, 0, 0, VW * SCALE, VH * SCALE);
}

/* ---------------- R7 world pieces ---------------- */
// graded spoil: a light pillar of the grade colour, height by grade (mythic reaches the top of the screen)
function drawLoot(o, i) {
  const g = o.val | 0, G6 = GRADES[g], x = o.x + camX, y = o.y - o.z + camY;
  const fl = ((G.time * 12 + i) | 0) & 1;
  if (G6.h > 0) {
    const h = Math.min(G6.h, y - BVIEW.by), w = g >= 4 ? 3 : g >= 3 ? 2 : 1;
    v.globalAlpha = 0.35 + 0.15 * fl; rectP(x - w - 1, y - h, w * 2 + 2, h, G6.pc); v.globalAlpha = 0.85; rectP(x - (w >> 1), y - h, Math.max(1, w), h, C.CR); v.globalAlpha = 1;
    if (g >= 4) ringP(o.x, o.y, 8 + Math.sin(G.time * 5) * 2, G6.pc, 1, G.time * 30, true);
    if (g >= 2 && Math.random() < 0.2 * g) particle(o.x + rnd(-3, 3), o.y - rnd(0, h * 0.6), 0, -24, 0, 0.5, G6.pc, 1);
  }
  if (o.k === 7) { // chest
    rectP(x - 5, y - 7, 10, 7, C.BR1); rectP(x - 5, y - 8, 10, 2, C.BR2); rectP(x - 1, y - 6, 2, 3, G6.pc);
    rectP(x - 5, y - 8, 10, 1, C.K); rectP(x - 6, y - 7, 1, 7, C.K); rectP(x + 5, y - 7, 1, 7, C.K);
  } else {
    const m = g >= 3 ? M.gem_gamble : M.gem_core;
    sprA(m, o.t + i * 0.1, o.x, o.y - o.z, false, false, true);
  }
}
function drawPieceOrb(o) {
  const y = o.y - o.z - 2 + Math.sin(G.time * 5) * 1.5;
  ringP(o.x, y - 4, 7, C.B3, 1, G.time * 50, true);
  const s = o.ab, m = M[SYM_SPR[s]];
  if (m) { const f = m.frames[0]; v.drawImage(sheet, f[0], f[1], f[2], f[3], Math.round(o.x - 6 + camX), Math.round(y - 10 + camY), 12, 12); }
}
function drawMinions() {
  const m = EM[2][0];
  for (let i = 0; i < MINIONS.length; i++) {
    const q = MINIONS[i]; if (!q.on) continue;
    const left = q.life - q.t;
    if (left < 1 && (((G.time * 12) | 0) & 1)) continue;
    spr(M.shadow_s, 0, q.x, q.y + 1, false, false, true);
    sprA(q.atk && q.at < 0.25 ? m.attack : m.run, q.atk ? q.at : G.time + i * 0.2, q.x, q.y, q.face < 0, false, true);
    ringP(q.x, q.y, 6, C.G3, 2, G.time * 30 + i * 7, true);
  }
}
// the arena edge (the zoomed window crops the side walls): a dark dithered frame + red pulse while an elite raid is warned
function drawEdge() {
  if (!BVIEW.on) return;
  const x0 = BVIEW.bx, x1 = BVIEW.bx + BVIEW.bw, y1 = BVIEW.by + BVIEW.bh;
  v.globalAlpha = 0.5; rectP(x0, BVIEW.by, 3, BVIEW.bh, C.K); rectP(x1 - 3, BVIEW.by, 3, BVIEW.bh, C.K); rectP(x0, y1 - 4, BVIEW.bw, 4, C.K); v.globalAlpha = 1;
  if (G.raidT > 0 && (((G.time * 6) | 0) & 1)) { rectP(x0, BVIEW.by, BVIEW.bw, 2, C.R3); rectP(x0, y1 - 2, BVIEW.bw, 2, C.R3); rectP(x0, BVIEW.by, 2, BVIEW.bh, C.R3); rectP(x1 - 2, BVIEW.by, 2, BVIEW.bh, C.R3); }
  if (G.feverT > 0) { const c = [C.R3, C.OR, C.YL, C.G3, C.B3, C.V2][((G.time * 10) | 0) % 6]; rectP(x0, BVIEW.by, BVIEW.bw, 1, c); rectP(x0, y1 - 1, BVIEW.bw, 1, c); rectP(x0, BVIEW.by, 1, BVIEW.bh, c); rectP(x1 - 1, BVIEW.by, 1, BVIEW.bh, c); }
}

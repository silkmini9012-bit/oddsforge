'use strict';
/* ================================================================
   FATE FOUNDRY / 운명의 주조장 — engine: canvas, sprites, font, input
   ================================================================ */
const VW = 195, VH = 422;
const STEP_MS = 1000 / 60;
// locked palette (index -> css)
const PAL = ['#0b0a0f', '#16131c', '#221e2b', '#2f2940', '#433a55', '#5a4d6e', '#7a6a8f', '#a89bb5',
  '#d8cfe0', '#f2e8d5', '#3a0d12', '#6b1520', '#a32230', '#e0424a', '#ff8a5b', '#ffd166',
  '#7a5cff', '#4a33b8', '#1f6b4a', '#2fae7a', '#6ff2b0', '#0d2a4a', '#1e5f8c', '#3fa9d8',
  '#8ee6ff', '#4a2a12', '#8a5a20', '#c98a2e', '#f0b94a', '#8c1d3a', '#ff5fa2', '#b8b8c8'];
const C = {
  K: 0, D1: 1, D2: 2, D3: 3, P1: 4, P2: 5, P3: 6, L1: 7, L2: 8, CR: 9, R0: 10, R1: 11, R2: 12, R3: 13, OR: 14, YL: 15,
  V2: 16, V1: 17, G1: 18, G2: 19, G3: 20, B0: 21, B1: 22, B2: 23, B3: 24, BR0: 25, BR1: 26, BR2: 27, BR3: 28, M1: 29, PK: 30, SV: 31
};
// play field bounds (feet positions). R7/R8: the battle shows a zoomed window (everything above the slim slot bar,
// 15% bigger sprites); the arena is recomputed from that window in resize() (layoutArena).
// R9-2: a scrolling world. R10-2: its size is set per run by the route builder (camp -> forks -> rooms -> boss gate). AR/HAR = world feet bounds; the camera (CAM = world
// position of the battle window's top-left) follows the hero; VIS = the visible feet rect; SAR = the spawn ring
// just outside the screen (clamped to the world).
const WORLD = { w: 585, h: 1266, cw: 195, ch: 422 };
const AR = { x0: 16, y0: 40, x1: 569, y1: 1250 };
const HAR = { x0: 24, y0: 48, x1: 561, y1: 1242 };  // hero is clamped 8px inside the world
const SAR = { x0: 22, y0: 48, x1: 173, y1: 242 };  // spawn ring (recomputed every frame)
const CAM = { x: 0, y: 0, tx: 0, ty: 0 };
const VIS = { x0: 16, y0: 44, x1: 179, y1: 252 };
const ARENA_TOP = 24, ARENA_BOT = 422;
const PANEL_FR = 0.15, PANEL_MIN = 104;
// R21: 화면 크기 setting (pause menu): 넓게 / 보통 / 가까이. Index saved in MS.zoom; applied by setZoom().
const ZOOMS = [1.0, 1.15, 1.35], ZOOM_N = ['넓게', '보통', '가까이'];
let BATTLE_ZOOM = 1.15;
function setZoom(i) { i = Math.max(0, Math.min(ZOOMS.length - 1, i | 0)); BATTLE_ZOOM = ZOOMS[i]; resize(); return i; }   // R8 slim slot bar = bottom 15% (min 104 css px)
function panelPx(ch) { return Math.max(ch * PANEL_FR, PANEL_MIN); }
// battle window into the 195x422 view buffer: source rect (bx,by,bw,bh) in virtual px
const BVIEW = { on: false, bx: 13, by: 18, bw: 170, bh: 243, s: 2.3 };
function layoutArena() { visUpdate(); }
function visUpdate() {
  VIS.x0 = CAM.x + 3; VIS.x1 = CAM.x + BVIEW.bw - 3; VIS.y0 = CAM.y + 26; VIS.y1 = CAM.y + BVIEW.bh - 9;
  SAR.x0 = Math.max(AR.x0 + 4, VIS.x0 - 22); SAR.x1 = Math.min(AR.x1 - 4, VIS.x1 + 22);
  SAR.y0 = Math.max(AR.y0 + 4, VIS.y0 - 24); SAR.y1 = Math.min(AR.y1 - 4, VIS.y1 + 24);
}
// camera: follows the hero with a 0.12 s lag, clamped to the world
function camTarget() {
  CAM.tx = clamp(H.x - BVIEW.bw / 2, 0, WORLD.w - BVIEW.bw);
  CAM.ty = clamp(H.y - BVIEW.bh * 0.55, 0, WORLD.h - BVIEW.bh);
}
function camSnap() { camTarget(); CAM.x = CAM.tx; CAM.y = CAM.ty; visUpdate(); }
function camUpdate(dt) {
  camTarget();
  const k = 1 - Math.exp(-dt / 0.12);
  CAM.x += (CAM.tx - CAM.x) * k; CAM.y += (CAM.ty - CAM.y) * k;
  visUpdate();
}
// R10-2: the start point is the camp of this run's route (04h_world.js builds it)
function arenaCX() { return RT.start.x; }
function arenaCY() { return RT.start.y - 20; }
function visCX() { return (VIS.x0 + VIS.x1) / 2; }
function visCY() { return (VIS.y0 + VIS.y1) / 2; }
function onScreen(x, y, m) { return x > CAM.x - m && x < CAM.x + BVIEW.bw + m && y > CAM.y - m && y < CAM.y + BVIEW.bh + m; }

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const view = document.createElement('canvas');
view.width = VW; view.height = VH;
const v = view.getContext('2d');
let SCALE = 1, DPR = 1;
// cover fit: css px per virtual px, and the canvas offset inside the window (may be negative = cropped)
const VIEWP = { s: 1, ox: 0, oy: 0, w: 0, h: 0 };

function noSmooth(c) { c.imageSmoothingEnabled = false; }
noSmooth(v); noSmooth(ctx);

function resize() {
  DPR = Math.max(1, window.devicePixelRatio || 1);
  const cw = window.innerWidth, ch = window.innerHeight;
  const s = Math.max(cw / VW, ch / VH);                // cover: no letterbox, the overflow is cropped evenly
  // battle window: same width basis zoomed 15%, height = the screen above the slot panel
  // pick an integer device-pixel scale near the 15% zoom (crisp pixels on phones); DPR 1 keeps the exact zoom
  let sb = s * BATTLE_ZOOM;
  const kz = Math.round(sb * DPR);
  const zlo = BATTLE_ZOOM - 0.06, zhi = BATTLE_ZOOM + 0.12;
  if (kz >= s * DPR * zlo && kz <= s * DPR * zhi) sb = kz / DPR;
  else { const ku = Math.ceil(s * DPR * zlo); if (ku <= s * DPR * zhi) sb = ku / DPR; }
  sb = Math.max(sb, s);   // never wider than the virtual screen
  const arenaCss = ch - panelPx(ch);
  BVIEW.s = sb;
  BVIEW.bw = Math.min(VW, Math.ceil(cw / sb));
  BVIEW.bx = Math.max(0, Math.round(VW / 2 - BVIEW.bw / 2));
  BVIEW.bh = Math.min(VH - BVIEW.by, Math.ceil(arenaCss / sb));
  layoutArena();
  if (BVIEW.on) {
    SCALE = Math.max(1, Math.ceil(sb * DPR - 0.001));
    canvas.width = BVIEW.bw * SCALE; canvas.height = BVIEW.bh * SCALE;
    VIEWP.s = sb; VIEWP.w = BVIEW.bw * sb; VIEWP.h = BVIEW.bh * sb;
    VIEWP.ox = Math.round((cw - VIEWP.w) / 2); VIEWP.oy = 0;
  } else {
    SCALE = Math.max(1, Math.ceil(s * DPR - 0.01));      // integer backing scale (crisp pixels)
    canvas.width = VW * SCALE; canvas.height = VH * SCALE;
    VIEWP.s = s; VIEWP.w = VW * s; VIEWP.h = VH * s;
    VIEWP.ox = Math.round((cw - VIEWP.w) / 2); VIEWP.oy = Math.round((ch - VIEWP.h) / 2);
  }
  canvas.style.width = VIEWP.w + 'px';
  canvas.style.height = VIEWP.h + 'px';
  canvas.style.left = VIEWP.ox + 'px';
  canvas.style.top = VIEWP.oy + 'px';
  noSmooth(ctx);
}
function setBattleView(on) { if (BVIEW.on !== on) { BVIEW.on = on; resize(); } }
// world (virtual) -> css px on screen
function worldToScreen(x, y, out) {
  if (BVIEW.on) { out[0] = VIEWP.ox + (x - Math.round(CAM.x)) * VIEWP.s; out[1] = VIEWP.oy + (y - Math.round(CAM.y)) * VIEWP.s; }
  else { out[0] = VIEWP.ox + x * VIEWP.s; out[1] = VIEWP.oy + y * VIEWP.s; }
  return out;
}

/* ---------------- sprites ---------------- */
const sheet = new Image();
let flashSheet = null, shadeSheet = null;
let spritesReady = false;
const FONT_IDX = new Int16Array(128).fill(-1);

function prepareSheet() {
  flashSheet = document.createElement('canvas');
  flashSheet.width = sheet.width; flashSheet.height = sheet.height;
  const f = flashSheet.getContext('2d');
  f.drawImage(sheet, 0, 0);
  f.globalCompositeOperation = 'source-in';
  f.fillStyle = PAL[C.CR];
  f.fillRect(0, 0, sheet.width, sheet.height);
  shadeSheet = document.createElement('canvas');
  shadeSheet.width = sheet.width; shadeSheet.height = sheet.height;
  const sh = shadeSheet.getContext('2d');
  sh.drawImage(sheet, 0, 0);
  sh.globalCompositeOperation = 'source-in';
  sh.fillStyle = PAL[C.P1];
  sh.fillRect(0, 0, sheet.width, sheet.height);
  const chars = META.font_w.chars;
  for (let i = 0; i < chars.length; i++) FONT_IDX[chars.charCodeAt(i)] = i;
  spritesReady = true;
}

let camX = 0, camY = 0; // world draw offset (shake)

function animFrame(m, t) {
  const n = m.frames.length;
  let i = (t * m.fps) | 0;
  if (i < 0) i = 0;
  return m.loop ? i % n : (i < n ? i : n - 1);
}
function animDone(m, t) { return t * m.fps >= m.frames.length; }
function animLen(m) { return m.frames.length / m.fps; }

// draw sprite frame fi of meta m at feet (x,y). world=true applies camera shake.
function spr(m, fi, x, y, flip, white, world) {
  if (!m) return;
  const f = m.frames[fi] || m.frames[0];
  if (!f) return;
  if (world) { x += camX; y += camY; }
  if (!(x === x) || !(y === y)) return; // NaN guard
  x = Math.round(x); y = Math.round(y);
  const img = white ? flashSheet : sheet;
  if (!flip) {
    v.drawImage(img, f[0], f[1], f[2], f[3], x - m.anchor[0], y - m.anchor[1], f[2], f[3]);
  } else {
    v.setTransform(-1, 0, 0, 1, x, 0);
    v.drawImage(img, f[0], f[1], f[2], f[3], -m.anchor[0], y - m.anchor[1], f[2], f[3]);
    v.setTransform(1, 0, 0, 1, 0, 0);
  }
}
function sprA(m, t, x, y, flip, white, world) { if (m) spr(m, animFrame(m, t), x, y, flip, white, world); }
// rotated / scaled (effects)
function sprRot(m, fi, x, y, ang, sc, world) {
  if (!m) return;
  const f = m.frames[fi] || m.frames[0];
  if (world) { x += camX; y += camY; }
  if (!(x === x) || !(y === y) || !(ang === ang)) return;
  const c = Math.cos(ang) * sc, s = Math.sin(ang) * sc;
  v.setTransform(c, s, -s, c, Math.round(x), Math.round(y));
  v.drawImage(sheet, f[0], f[1], f[2], f[3], -m.anchor[0], -m.anchor[1], f[2], f[3]);
  v.setTransform(1, 0, 0, 1, 0, 0);
}
function sprScaled(m, fi, x, y, sc) {
  if (!m) return;
  const f = m.frames[fi] || m.frames[0];
  v.drawImage(sheet, f[0], f[1], f[2], f[3], Math.round(x - m.anchor[0] * sc), Math.round(y - m.anchor[1] * sc), f[2] * sc, f[3] * sc);
}

/* ---------------- bitmap font (5x7 hand drawn, outlined 7x9 cells) ---------------- */
const FONT_M = {};
function fontM(col) { return FONT_M[col] || (FONT_M[col] = META['font_' + col]); }
function textW(s, sc) { sc = sc || 1; return s.length ? (s.length * 6 - 1) * sc : 0; }
// align: 0 left, 1 centre, 2 right
function text(s, x, y, col, align, sc) {
  sc = sc || 1;
  const m = fontM(col || 'w');
  if (!m) return;
  if (align === 1) x -= (textW(s, sc) >> 1);
  else if (align === 2) x -= textW(s, sc);
  x = Math.round(x); y = Math.round(y);
  const fr = m.frames;
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code >= 97 && code <= 122 && code !== 120) code -= 32; // lower -> upper (x kept)
    const gi = code < 128 ? FONT_IDX[code] : -1;
    if (gi > 0 || gi === 0) {
      const f = fr[gi];
      v.drawImage(sheet, f[0], f[1], f[2], f[3], x - sc, y - sc, f[2] * sc, f[3] * sc);
    }
    x += 6 * sc;
  }
}

/* ---------------- palette pixel helpers ---------------- */
function rectP(x, y, w, h, ci) { v.fillStyle = PAL[ci]; v.fillRect(Math.round(x), Math.round(y), w, h); }
// unit circle tables for dotted rings (no per-frame trig allocation)
const RING_N = 48;
const RCOS = new Float32Array(RING_N), RSIN = new Float32Array(RING_N);
for (let i = 0; i < RING_N; i++) { RCOS[i] = Math.cos(i / RING_N * Math.PI * 2); RSIN[i] = Math.sin(i / RING_N * Math.PI * 2); }
function ringP(x, y, r, ci, step, phase, world) {
  if (!(r > 0) || !(x === x)) return;
  if (world) { x += camX; y += camY; }
  v.fillStyle = PAL[ci];
  const n = r < 12 ? 16 : r < 30 ? 32 : 48;
  const st = RING_N / n;
  for (let i = 0; i < n; i += (step || 1)) {
    const k = ((i * st + (phase | 0)) | 0) % RING_N;
    v.fillRect(Math.round(x + RCOS[k] * r), Math.round(y + RSIN[k] * r * 0.8), 1, 1);
  }
}
function lineP(x0, y0, x1, y1, ci, world) {
  if (world) { x0 += camX; y0 += camY; x1 += camX; y1 += camY; }
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  v.fillStyle = PAL[ci];
  while (n++ < 400) {
    v.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/* ---------------- RNG ---------------- */
function rnd(a, b) { return a + Math.random() * (b - a); }
function rndi(a, b) { return (a + Math.random() * (b - a + 1)) | 0; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function fin(x, d) { return (x === x && x !== Infinity && x !== -Infinity) ? x : d; }

/* ---------------- storage ---------------- */
function lsGet(k, d) { try { const s = localStorage.getItem(k); return s == null ? d : JSON.parse(s); } catch (e) { return d; } }
function lsSet(k, val) { try { localStorage.setItem(k, JSON.stringify(val)); } catch (e) { /* private mode */ } }

/* ---------------- input ---------------- */
const input = {
  stickId: -1, sx: 0, sy: 0, kx: 0, ky: 0, mx: 0, my: 0, active: false,
  keys: Object.create(null), spinPressed: 0, dashPressed: 0, lastTap: null
};
// window px -> virtual px under the cover fit (offset + scale; works for the cropped edges too)
function toView(e) {
  const ox = BVIEW.on ? BVIEW.bx : 0, oy = BVIEW.on ? BVIEW.by : 0;
  return [(e.clientX - VIEWP.ox) / VIEWP.s + ox, (e.clientY - VIEWP.oy) / VIEWP.s + oy];
}

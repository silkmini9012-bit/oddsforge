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
// play field bounds (feet positions)
const AR = { x0: 10, y0: 46, x1: 185, y1: 322 };
const HAR = { x0: AR.x0 + 8, y0: AR.y0 + 8, x1: AR.x1 - 8, y1: AR.y1 - 8 }; // hero is clamped 8px inside the arena
const SAR = { x0: AR.x0 + 6, y0: AR.y0 + 4, x1: AR.x1 - 6, y1: AR.y1 - 10 }; // spawn rect: visible, above the console
const ARENA_TOP = 24, ARENA_BOT = 330;

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const view = document.createElement('canvas');
view.width = VW; view.height = VH;
const v = view.getContext('2d');
let SCALE = 1, DPR = 1;
const koEl = document.getElementById('ko');
const wrap = document.getElementById('wrap');

function noSmooth(c) { c.imageSmoothingEnabled = false; }
noSmooth(v); noSmooth(ctx);

function resize() {
  DPR = Math.max(1, window.devicePixelRatio || 1);
  const cw = wrap.clientWidth || window.innerWidth;
  const ch = wrap.clientHeight || window.innerHeight;
  SCALE = Math.max(1, Math.floor(Math.min(cw * DPR / VW, ch * DPR / VH)));
  canvas.width = VW * SCALE;
  canvas.height = VH * SCALE;
  canvas.style.width = (VW * SCALE / DPR) + 'px';
  canvas.style.height = (VH * SCALE / DPR) + 'px';
  noSmooth(ctx);
  placeKo();
}
function placeKo() {
  const r = canvas.getBoundingClientRect();
  koEl.style.left = r.left + 'px';
  koEl.style.width = r.width + 'px';
  koEl.dataset.top = r.top;
  koEl.dataset.h = r.height;
  koEl.style.fontSize = Math.max(10, Math.round(r.width / 195 * 7)) + 'px';
}
let koKey = '';
function setKo(key, html, vy) {
  if (koKey === key + vy) return;
  koKey = key + vy;
  koEl.innerHTML = html;
  const top = +koEl.dataset.top || 0, h = +koEl.dataset.h || VH;
  koEl.style.top = (top + h * vy / VH) + 'px';
  koEl.style.display = html ? 'block' : 'none';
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
function toView(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH];
}

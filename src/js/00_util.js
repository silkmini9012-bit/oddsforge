/* ODDSFORGE — util: numeric guards, RNG, easing, geometry. No DOM. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = (OF.U = {});

  U.W = 390;
  U.H = 844;
  U.STEP = 1 / 60;

  /** Finite guard: returns d when v is NaN/Infinity/non-number. */
  U.fin = function (v, d) {
    return typeof v === 'number' && Number.isFinite(v) ? v : d === undefined ? 0 : d;
  };
  U.clamp = function (v, a, b) {
    v = U.fin(v, a);
    return v < a ? a : v > b ? b : v;
  };
  U.clamp01 = (v) => U.clamp(v, 0, 1);
  U.lerp = (a, b, t) => U.fin(a + (b - a) * t, a);
  U.safeDiv = function (a, b, d) {
    if (!b) return d === undefined ? 0 : d;
    const r = a / b;
    return Number.isFinite(r) ? r : d === undefined ? 0 : d;
  };
  /** Multiply with a hard cap so stacked multipliers cannot explode. */
  U.mulCap = function (list, lo, hi) {
    let m = 1;
    for (let i = 0; i < list.length; i++) m *= U.fin(list[i], 1);
    return U.clamp(m, lo === undefined ? 0 : lo, hi === undefined ? 50 : hi);
  };
  U.dist2 = (ax, ay, bx, by) => {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  };
  U.dist = (ax, ay, bx, by) => Math.sqrt(U.dist2(ax, ay, bx, by));
  U.angDiff = function (a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  /** mulberry32 — returns (0,1); never exactly 0 (re-rolled), never NaN. */
  U.RNG = function (seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    const f = function () {
      for (let k = 0; k < 4; k++) {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        if (r > 0 && r < 1) return r;
      }
      return 0.5;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f()); // inclusive
    f.pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(f() * arr.length))];
    f.chance = (p) => f() < U.fin(p, 0);
    f.weighted = function (items, wf) {
      let tot = 0;
      for (const it of items) tot += Math.max(0, U.fin(wf(it), 0));
      if (tot <= 0) return items[0];
      let r = f() * tot;
      for (const it of items) {
        r -= Math.max(0, U.fin(wf(it), 0));
        if (r <= 0) return it;
      }
      return items[items.length - 1];
    };
    f.shuffle = function (arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(f() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    };
    return f;
  };

  /** Math.random replacement that re-rolls exact 0. */
  U.rand = function () {
    let r = Math.random();
    let n = 0;
    while (!(r > 0) && n++ < 5) r = Math.random();
    return r > 0 ? r : 0.5;
  };

  U.ease = {
    outCubic: (t) => 1 - Math.pow(1 - U.clamp01(t), 3),
    inCubic: (t) => Math.pow(U.clamp01(t), 3),
    outBack: (t) => {
      t = U.clamp01(t);
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outElastic: (t) => {
      t = U.clamp01(t);
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    },
    inOutSine: (t) => -(Math.cos(Math.PI * U.clamp01(t)) - 1) / 2,
  };

  U.fmt = function (n) {
    n = Math.round(U.fin(n, 0));
    if (Math.abs(n) >= 100000) return (n / 1000).toFixed(0) + 'k';
    if (Math.abs(n) >= 10000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  };
  U.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(U.fin(sec, 0)));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = OF;
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ODDSFORGE — art: asset loading (inline data URIs), baking, procedural fallbacks, hero rig. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D;
  const PAL = D.PALETTE;
  const A = (OF.Art = { img: {}, cache: {}, dpr: 1, loaded: false });

  A.KEYS = ['title', 'hero_1', 'hero_2', 'hero_3', 'boss_1', 'boss_2', 'boss_3', 'boss_4', 'bg_1', 'bg_2', 'bg_3', 'fx_halo',
    'sym_01', 'sym_02', 'sym_03', 'sym_04', 'sym_05', 'sym_06', 'sym_07', 'sym_08',
    'foe_01', 'foe_02', 'foe_03', 'foe_04', 'foe_05', 'foe_06', 'foe_07', 'foe_08',
    'hb_1', 'hb_2', 'hb_3', 'hb_1_atk', 'hb_2_atk', 'hb_3_atk', 'bb_1', 'bb_2', 'bb_3', 'bb_4', 'npc_dealer',
    'fb_01', 'fb_02', 'fb_03', 'fb_04', 'fb_05', 'fb_06', 'fb_07', 'fb_08'];
  A.BATTLE_BOSS = { dokkaebi: 'bb_1', gumiho: 'bb_2', bride: 'bb_3', imugi: 'bb_4' };
  A.SYM_FILE = { sword: 'sym_01', eye: 'sym_02', moon: 'sym_03', charm: 'sym_04', skull: 'sym_05', bell: 'sym_06', fire: 'sym_07', water: 'sym_08' };
  A.BOSS_FILE = { dokkaebi: 'boss_1', gumiho: 'boss_2', bride: 'boss_3', imugi: 'boss_4' };

  A.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  /** Load all inline assets. Missing → procedural fallback. Never throws. */
  A.load = function (done) {
    const src = G.OF_ASSETS || null;
    const base = G.OF_ASSET_BASE || null;
    let pending = 0, finished = false;
    const finish = () => {
      if (finished) return;
      finished = true; A.loaded = true;
      A.cache = {}; // drop anything baked from fallbacks before the art arrived
      if (OF.UI) OF.UI.imgCache = {};
      done && done();
    };
    for (const k of A.KEYS) {
      let url = src && src[k] ? src[k] : null;
      if (!url && base && !src) url = base + (/^(hb|bb|fb|npc)_/.test(k) ? 'battle/' : '') + k + '.webp';
      if (!url) continue;
      pending++;
      const im = new Image();
      im.onload = () => { if (im.naturalWidth > 0) A.img[k] = im; if (--pending === 0) finish(); };
      im.onerror = () => { if (--pending === 0) finish(); };
      im.src = url;
    }
    if (!pending) finish();
    setTimeout(finish, 5000);
  };
  A.has = (k) => !!A.img[k];

  /* ------------------------------------------------------------ helpers */
  A.glow = function (color, size) {
    const key = 'glow' + color + size;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(size, size), g = c.getContext('2d');
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, color);
    gr.addColorStop(0.25, hexA(color, 0.55));
    gr.addColorStop(0.6, hexA(color, 0.14));
    gr.addColorStop(1, hexA(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return (A.cache[key] = c);
  };
  function hexA(hex, a) {
    if (hex[0] !== '#') return hex;
    const n = parseInt(hex.length === 4 ? hex.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3').slice(1) : hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + U.clamp01(a) + ')';
  }
  A.hexA = hexA;

  A.coverDraw = function (g, img, w, h, fx, fy) {
    const s = Math.max(w / img.width, h / img.height);
    const dw = img.width * s, dh = img.height * s;
    g.drawImage(img, (w - dw) * (fx === undefined ? 0.5 : fx), (h - dh) * (fy === undefined ? 0.5 : fy), dw, dh);
  };

  function radialMask(g, w, h, inner, outer) {
    g.globalCompositeOperation = 'destination-in';
    const r = Math.min(w, h) / 2;
    const gr = g.createRadialGradient(w / 2, h / 2, r * inner, w / 2, h / 2, r * outer);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }

  function whiteOf(src) {
    const c = A.canvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function tintOf(src, color, a) {
    const c = A.canvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = a; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /* ------------------------------------------------------------ enemy sprites */
  /** Returns {img, white, size} where size is the drawn size in logical px for radius 1 scaling (img square). */
  A.foe = function (type, mut) {
    const key = 'foe:' + type + ':' + (mut || '');
    if (A.cache[key]) return A.cache[key];
    let base;
    if (!mut) {
      const F = D.FOES[type];
      const file = F ? 'foe_0' + F.no : type === 'illusion' ? 'boss_2' : null;
      const S = 192;
      base = A.canvas(S, S);
      const g = base.getContext('2d');
      if (type === 'ledger') drawLedger(g, S);
      else if (file && A.img[file]) {
        g.drawImage(A.img[file], -S * 0.06, -S * 0.06, S * 1.12, S * 1.12);
        // ink-dissolve edge + colour grade toward palette
        // lift the dark painting so it reads on the battlefield
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28;
        g.drawImage(A.img[file], -S * 0.06, -S * 0.06, S * 1.12, S * 1.12);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        radialMask(g, S, S, type === 'illusion' ? 0.5 : 0.56, 0.98);
      } else drawFoeFallback(g, S, type);
    } else {
      const b = A.foe(type, null).img;
      const M = D.MUTATIONS[mut];
      base = tintOf(b, M.color, mut === 'glass' ? 0.38 : 0.3);
    }
    const out = { img: base, white: whiteOf(base) };
    A.cache[key] = out;
    return out;
  };

  A.boss = function (id) {
    const key = 'boss:' + id;
    if (A.cache[key]) return A.cache[key];
    const S = 320;
    const c = A.canvas(S, S), g = c.getContext('2d');
    const file = A.BOSS_FILE[id];
    if (A.img[file]) {
      g.drawImage(A.img[file], -S * 0.04, -S * 0.04, S * 1.08, S * 1.08);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.2;
      g.drawImage(A.img[file], -S * 0.04, -S * 0.04, S * 1.08, S * 1.08);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      radialMask(g, S, S, 0.6, 0.99);
    } else drawBossFallback(g, S, id);
    const out = { img: c, white: whiteOf(c) };
    return (A.cache[key] = out);
  };

  function drawLedger(g, S) {
    const c = S / 2;
    g.save(); g.translate(c, c);
    const gl = g.createRadialGradient(0, 0, 4, 0, 0, S * 0.45);
    gl.addColorStop(0, 'rgba(194,38,59,0.6)'); gl.addColorStop(1, 'rgba(194,38,59,0)');
    g.fillStyle = gl; g.fillRect(-c, -c, S, S);
    g.rotate(-0.08);
    g.fillStyle = '#e9dcc0'; g.strokeStyle = PAL.gold; g.lineWidth = 3;
    g.fillRect(-34, -58, 68, 116); g.strokeRect(-34, -58, 68, 116);
    g.fillStyle = '#9b1b2c';
    g.font = 'bold 34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('婚', 0, -24); g.fillText('書', 0, 18);
    g.strokeStyle = '#9b1b2c'; g.lineWidth = 2; g.strokeRect(-26, -50, 52, 100);
    g.restore();
  }

  function eyes(g, x, y, sp, r, col) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      const gr = g.createRadialGradient(x + s * sp, y, 0, x + s * sp, y, r * 3);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x + s * sp, y, r * 3, 0, 7); g.fill();
    }
    g.restore();
  }
  function inkBody(g, pts, top, bot) {
    const gr = g.createLinearGradient(0, -60, 0, 60);
    gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 6) g.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]);
    g.closePath(); g.fill();
  }

  function drawFoeFallback(g, S, type) {
    const c = S / 2;
    g.save(); g.translate(c, c); g.scale(S / 192, S / 192);
    const F = D.FOES[type] || { color: PAL.violet };
    const halo = g.createRadialGradient(0, 0, 10, 0, 0, 90);
    halo.addColorStop(0, hexA(F.color, 0.35)); halo.addColorStop(1, hexA(F.color, 0));
    g.fillStyle = halo; g.fillRect(-96, -96, 192, 192);
    g.lineJoin = 'round';
    switch (type) {
      case 'grunt':
        inkBody(g, [-40, 50, -50, 10, -40, -30, -20, -40, 0, -50, 20, -50, 30, -40, 45, -20, 50, 20, 40, 50], '#4a3a2a', '#120e0a');
        g.fillStyle = '#d9c9a0';
        g.beginPath(); g.moveTo(-26, -42); g.lineTo(-36, -76); g.lineTo(-14, -48); g.fill();
        g.beginPath(); g.moveTo(26, -42); g.lineTo(36, -76); g.lineTo(14, -48); g.fill();
        eyes(g, 0, -16, 15, 5, '#FFD45A');
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-18, 6); g.lineTo(18, 6); g.lineTo(10, 14); g.lineTo(0, 8); g.lineTo(-10, 14); g.fill();
        g.strokeStyle = '#8a8a8a'; g.lineWidth = 6; g.beginPath(); g.moveTo(44, 20); g.lineTo(70, -40); g.stroke();
        break;
      case 'paper':
        g.fillStyle = '#efe4c8';
        g.beginPath(); g.moveTo(-40, -60); g.bezierCurveTo(0, -70, 30, -50, 44, -56); g.bezierCurveTo(30, 0, 50, 30, 30, 66);
        g.bezierCurveTo(10, 50, -20, 70, -36, 56); g.bezierCurveTo(-50, 20, -30, -20, -40, -60); g.fill();
        g.fillStyle = '#b52130';
        g.beginPath(); g.ellipse(-14, -14, 9, 4, -0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(14, -14, 9, 4, 0.3, 0, 7); g.fill();
        g.beginPath(); g.arc(-22, 6, 7, 0, 7); g.arc(22, 6, 7, 0, 7); g.fill();
        g.fillStyle = '#111'; g.fillRect(-4, 14, 8, 6);
        break;
      case 'lantern':
        inkBody(g, [-38, -50, -50, -10, -50, 30, -30, 60, 0, 70, 30, 60, 50, 30, 50, -10, 38, -50, 20, -60, -20, -60, -38, -50], '#e0b060', '#7a3a10');
        g.strokeStyle = 'rgba(80,40,10,0.6)'; g.lineWidth = 2;
        for (let i = -40; i <= 50; i += 14) { g.beginPath(); g.moveTo(-46, i); g.quadraticCurveTo(0, i + 6, 46, i); g.stroke(); }
        g.fillStyle = '#1a0a05'; g.beginPath(); g.ellipse(0, 18, 18, 24, 0, 0, 7); g.fill();
        g.fillStyle = '#b52130'; g.beginPath(); g.ellipse(4, 36, 8, 16, 0.2, 0, 7); g.fill();
        eyes(g, 0, -16, 16, 5, '#FF6B2C');
        break;
      case 'monk':
        inkBody(g, [-56, 70, -50, 10, -40, -10, -20, -20, 0, -24, 20, -20, 40, -10, 50, 10, 56, 70], '#3a3028', '#0d0a08');
        g.fillStyle = '#8a7a6a'; g.beginPath(); g.arc(0, -40, 24, 0, 7); g.fill();
        g.fillStyle = '#2a201a'; g.fillRect(-12, -42, 10, 3); g.fillRect(2, -42, 10, 3);
        g.fillStyle = PAL.gold;
        for (let i = 0; i < 12; i++) { const a = Math.PI * 0.15 + (i / 11) * Math.PI * 0.7; g.beginPath(); g.arc(Math.cos(a) * 30, -10 + Math.sin(a) * 30, 4, 0, 7); g.fill(); }
        break;
      case 'crow':
        for (const [x, y, s] of [[-26, 10, 1], [24, -6, 0.9], [0, -36, 0.8]]) {
          g.save(); g.translate(x, y); g.scale(s, s);
          g.fillStyle = '#0d0b12';
          g.beginPath(); g.moveTo(0, -10); g.bezierCurveTo(-30, -30, -50, -10, -60, 6); g.bezierCurveTo(-30, 0, -12, 10, 0, 18);
          g.bezierCurveTo(12, 10, 30, 0, 60, 6); g.bezierCurveTo(50, -10, 30, -30, 0, -10); g.fill();
          g.fillStyle = '#2a2236'; g.beginPath(); g.arc(0, -4, 10, 0, 7); g.fill();
          eyes(g, 0, -6, 4, 2, PAL.violet);
          g.restore();
        }
        break;
      case 'archer':
        inkBody(g, [-44, 66, -46, 10, -34, -26, 0, -40, 34, -26, 46, 10, 44, 66], '#5a2a1a', '#140806');
        g.fillStyle = '#d9c9a0';
        g.beginPath(); g.moveTo(-20, -38); g.lineTo(-30, -72); g.lineTo(-8, -42); g.fill();
        g.beginPath(); g.moveTo(20, -38); g.lineTo(30, -72); g.lineTo(8, -42); g.fill();
        eyes(g, 0, -20, 12, 4, '#FF6B2C');
        g.strokeStyle = '#a07a40'; g.lineWidth = 5; g.beginPath(); g.arc(-56, 0, 60, -1.0, 1.0); g.stroke();
        g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-24, -50); g.lineTo(-24, 50); g.stroke();
        break;
      case 'hound':
        inkBody(g, [-60, 40, -56, 0, -40, -30, -10, -40, 20, -44, 50, -30, 62, 0, 56, 40, 30, 56, -30, 56, -60, 40], '#6a1a1a', '#1a0505');
        g.strokeStyle = '#a02a2a'; g.lineWidth = 3;
        for (let i = -50; i <= 50; i += 10) { g.beginPath(); g.moveTo(i, -30 - Math.abs(i) * 0.1); g.lineTo(i + 4, -54 - Math.abs(i) * 0.1); g.stroke(); }
        eyes(g, 0, -8, 18, 5, '#FF3B2C');
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-14, 14); g.lineTo(14, 14); g.lineTo(0, 30); g.fill();
        break;
      case 'effigy':
        inkBody(g, [-20, 70, -36, 20, -30, -20, -16, -50, 0, -60, 16, -50, 30, -20, 36, 20, 20, 70], '#b08a40', '#4a3410');
        g.strokeStyle = '#7a5a20'; g.lineWidth = 2;
        for (let i = -26; i < 26; i += 6) { g.beginPath(); g.moveTo(i, -50); g.lineTo(i * 1.3, 68); g.stroke(); }
        g.strokeStyle = '#b52130'; g.lineWidth = 6;
        for (const y of [-30, 10, 44]) { g.beginPath(); g.moveTo(-32, y); g.lineTo(32, y + 4); g.stroke(); }
        g.strokeStyle = '#ccc'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -10); g.lineTo(24, -36); g.stroke();
        eyes(g, 0, -38, 8, 3, PAL.jade);
        break;
      default:
        inkBody(g, [-40, 50, -50, 0, 0, -50, 50, 0, 40, 50, 0, 60, -40, 50], '#3a2a4a', '#0b0a0f');
        eyes(g, 0, -10, 14, 5, PAL.violet);
    }
    g.restore();
  }

  function drawBossFallback(g, S, id) {
    const c = S / 2;
    g.save(); g.translate(c, c); g.scale(S / 320, S / 320);
    const B = D.BOSSES[id];
    const halo = g.createRadialGradient(0, 0, 20, 0, 0, 160);
    halo.addColorStop(0, hexA(B.color, 0.4)); halo.addColorStop(1, hexA(B.color, 0));
    g.fillStyle = halo; g.fillRect(-160, -160, 320, 320);
    if (id === 'dokkaebi') {
      inkBody(g, [-110, 120, -120, 20, -80, -60, -40, -80, 0, -90, 40, -80, 80, -60, 120, 20, 110, 120], '#7a2a14', '#1a0804');
      g.fillStyle = '#e8d8a8';
      g.beginPath(); g.moveTo(-40, -76); g.lineTo(-70, -140); g.lineTo(-16, -84); g.fill();
      g.beginPath(); g.moveTo(40, -76); g.lineTo(70, -140); g.lineTo(16, -84); g.fill();
      eyes(g, 0, -40, 30, 9, '#FFD45A');
      g.fillStyle = '#fff'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 12 - 5, 0); g.lineTo(i * 12 + 5, 0); g.lineTo(i * 12, 16); g.fill(); }
      g.fillStyle = '#4a2a10'; g.beginPath(); g.ellipse(0, 70, 70, 26, 0, 0, 7); g.fill();
      g.strokeStyle = PAL.gold; g.lineWidth = 4; g.stroke();
    } else if (id === 'gumiho') {
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.32;
        g.fillStyle = i % 2 ? '#f2e8d5' : '#d8cbb0';
        g.beginPath(); g.ellipse(Math.cos(a) * 90, Math.sin(a) * 90 + 30, 22, 70, a + Math.PI / 2, 0, 7); g.fill();
      }
      inkBody(g, [-60, 140, -50, 20, -30, -40, 0, -50, 30, -40, 50, 20, 60, 140], '#f2e8d5', '#9b2a2a');
      g.fillStyle = '#f2e8d5'; g.beginPath(); g.arc(0, -70, 30, 0, 7); g.fill();
      eyes(g, 0, -72, 12, 4, '#FF6B2C');
    } else if (id === 'bride') {
      inkBody(g, [-90, 150, -70, 20, -40, -70, 0, -100, 40, -70, 70, 20, 90, 150], '#f0e6da', '#6a1020');
      g.fillStyle = 'rgba(20,10,10,0.85)'; g.beginPath(); g.ellipse(0, -40, 34, 60, 0, 0, 7); g.fill();
      g.strokeStyle = '#9b1b2c'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, -20); g.lineTo(-14, 110); g.moveTo(12, -20); g.lineTo(16, 120); g.stroke();
      g.fillStyle = PAL.gold; for (let i = -4; i <= 4; i++) { g.beginPath(); g.arc(i * 12, -98 - Math.abs(i) * -2, 5, 0, 7); g.fill(); }
      eyes(g, 0, -50, 10, 3, '#FF3B2C');
    } else {
      g.strokeStyle = '#141018'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { g.lineWidth = 46 - i * 5; g.beginPath(); g.arc(0, 30, 60 + i * 10, i, i + 2.4); g.stroke(); }
      g.fillStyle = '#1a1820'; g.beginPath(); g.ellipse(0, -60, 50, 36, 0, 0, 7); g.fill();
      g.fillStyle = '#e8e0c8'; g.beginPath(); g.ellipse(0, -66, 24, 30, 0, 0, 7); g.fill();
      eyes(g, 0, -70, 12, 4, PAL.jade);
      g.strokeStyle = PAL.gold; g.lineWidth = 3; g.beginPath(); g.moveTo(-30, -80); g.quadraticCurveTo(-90, -120, -110, -60); g.moveTo(30, -80); g.quadraticCurveTo(90, -120, 110, -60); g.stroke();
    }
    g.restore();
  }

  /* ------------------------------------------------------------ symbols */
  A.sym = function (id, size) {
    const key = 'sym:' + id + ':' + size;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(size, size), g = c.getContext('2d');
    const file = A.SYM_FILE[id];
    if (A.img[file]) g.drawImage(A.img[file], 0, 0, size, size);
    else drawSymFallback(g, size, id);
    return (A.cache[key] = c);
  };
  A.symGold = function (id, size) {
    const key = 'symg:' + id + ':' + size;
    if (A.cache[key]) return A.cache[key];
    const base = A.sym(id, size);
    const c = A.canvas(size, size), g = c.getContext('2d');
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'color';
    g.fillStyle = '#FFC93A'; g.globalAlpha = 0.85; g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; g.drawImage(base, 0, 0);
    return (A.cache[key] = c);
  };
  function drawSymFallback(g, S, id) {
    const c = S / 2, sym = OF.Slot.symbol(id);
    const bg = g.createRadialGradient(c, c * 0.8, 4, c, c, c);
    bg.addColorStop(0, '#2a2430'); bg.addColorStop(1, '#0b0a0f');
    g.fillStyle = bg; g.beginPath(); g.arc(c, c, c * 0.94, 0, 7); g.fill();
    g.strokeStyle = PAL.gold; g.lineWidth = S * 0.04; g.stroke();
    g.lineWidth = S * 0.012; g.beginPath(); g.arc(c, c, c * 0.82, 0, 7); g.stroke();
    g.fillStyle = sym.color; g.strokeStyle = sym.color;
    g.save(); g.translate(c, c); g.scale(S / 256, S / 256);
    g.lineWidth = 10; g.lineCap = 'round';
    switch (id) {
      case 'sword': g.fillRect(-7, -80, 14, 120); g.fillRect(-36, 34, 72, 12); g.fillRect(-6, 46, 12, 34); break;
      case 'eye': g.beginPath(); g.moveTo(-80, 0); g.quadraticCurveTo(0, -70, 80, 0); g.quadraticCurveTo(0, 70, -80, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); break;
      case 'moon': g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(30, -18, 62, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; break;
      case 'charm': g.fillRect(-40, -80, 80, 160); g.fillStyle = '#7a1010'; g.font = 'bold 70px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('符', 0, 0); break;
      case 'skull': g.beginPath(); g.arc(0, -14, 62, 0, 7); g.fill(); g.fillRect(-36, 30, 72, 40); g.fillStyle = '#0b0a0f'; g.beginPath(); g.arc(-24, -14, 16, 0, 7); g.arc(24, -14, 16, 0, 7); g.fill(); break;
      case 'bell': g.beginPath(); g.moveTo(-60, 50); g.quadraticCurveTo(-56, -70, 0, -70); g.quadraticCurveTo(56, -70, 60, 50); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 60, 14, 0, 7); g.fill(); break;
      case 'fire': g.beginPath(); g.moveTo(0, -84); g.bezierCurveTo(60, -20, 60, 70, 0, 76); g.bezierCurveTo(-60, 70, -60, -10, 0, -84); g.fill(); break;
      case 'water': g.beginPath(); g.moveTo(0, -84); g.bezierCurveTo(30, -30, 60, 10, 50, 40); g.bezierCurveTo(40, 80, -40, 80, -50, 40); g.bezierCurveTo(-60, 10, -30, -30, 0, -84); g.fill(); break;
    }
    g.restore();
  }

  /* ------------------------------------------------------------ battle-field sprites (pack 2) */
  /**
   * Baked battle sprite for an actor, sized for `h` CSS px at the current device scale.
   * kind: 'hero' (id = form), 'foe' (id = foe type), 'boss' (id = boss id).
   * Returns { img, white, rim, tint, w, h, art } — all canvases share img's size; w/h are CSS px.
   * Uses the cut-out pack when present; otherwise the card art / procedural fallback.
   */
  A.battle = function (kind, id, mut, h, aura) {
    const k = Math.max(1, Math.min(3, A.dpr || 1));
    const key = 'bt:' + kind + ':' + id + ':' + (mut || '') + ':' + Math.round(h) + ':' + k.toFixed(2) + ':' + (aura || '');
    if (A.cache[key]) return A.cache[key];
    let src = null, aspect = 1, art = false;
    if (kind === 'hero') {
      // mut 'atk' → the attack pose (hb_N_atk), held for 0.12s at the start of each strike
      src = (mut === 'atk' && A.img['hb_' + Math.max(1, id) + '_atk']) || A.img['hb_' + Math.max(1, id)] || null;
    } else if (kind === 'boss') {
      src = A.img[A.BATTLE_BOSS[id]] || null;
    } else {
      const F = D.FOES[id];
      if (F) src = A.img['fb_0' + F.no] || null;
      else if (id === 'illusion') src = A.img.bb_2 || null;
    }
    let base;
    if (src) {
      art = true;
      aspect = src.width / src.height;
      const ph = Math.round(h * k), pw = Math.max(1, Math.round(ph * aspect));
      base = A.canvas(pw, ph);
      const g = base.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, pw, ph);
      if (kind !== 'hero') { // lift the dark paintings a touch so they read on the ink background
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = kind === 'boss' ? 0.1 : 0.16;
        g.drawImage(src, 0, 0, pw, ph);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      if (kind === 'hero' && id === 0) { // wandering swordsman: the 1st-awakening body, ink-washed and unlit
        g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(0, 0, pw, ph);
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(201,162,39,0.08)'; g.fillRect(0, 0, pw, ph);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0, pw, ph);
        g.globalCompositeOperation = 'source-over';
      }
      if (id === 'illusion') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(242,232,213,0.25)'; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'source-over'; }
    } else {
      // fallback: square card (foe/boss) or a baked procedural hero pose
      const ph = Math.round(h * k);
      base = A.canvas(ph, ph);
      const g = base.getContext('2d');
      if (kind === 'hero') {
        const s = ph / 220;
        g.setTransform(s * 1.28, 0, 0, s * 1.28, 110 * s, 150 * s);
        A.drawHero(g, { form: id, t: 0, lean: 0, swing: null, charge: 0, chargeLv: 0, hurt: 0, dead: false, deadT: 0, fever: false, dash: false });
        g.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        const card = kind === 'boss' ? A.boss(id).img : A.foe(id, null).img;
        g.drawImage(card, 0, 0, ph, ph);
      }
    }
    if (mut && D.MUTATIONS[mut]) base = tintOf(base, D.MUTATIONS[mut].color, mut === 'glass' ? 0.38 : 0.3);
    const tintCol = kind === 'hero' ? D.FORMS[id].glow : PAL.gold;
    // rim light: a 1px gold OUTLINE only (offset 1px up-right, alpha 0.28), cut by a hard body mask so it never
    // tints the interior of soft / semi-transparent painted areas — interior brightness is untouched.
    const pad = 3, pp = Math.round(pad * k);
    const withPad = (src2) => { const c = A.canvas(base.width + pp * 2, base.height + pp * 2); c.getContext('2d').drawImage(src2, pp, pp); return c; };
    const plain = withPad(base);
    const img = withPad(base);
    try {
      const W2 = plain.width, H2 = plain.height;
      const pg = plain.getContext('2d');
      const src3 = pg.getImageData(0, 0, W2, H2).data;
      const rim = pg.createImageData(W2, H2), rd = rim.data;
      const off = Math.max(1, Math.round(k)), th = 40;
      for (let y = 0; y < H2; y++) {
        for (let x = 0; x < W2; x++) {
          const i = (y * W2 + x) * 4;
          if (src3[i + 3] > th) continue;
          const sx = x - off, sy = y + off; // pixel to the lower-left belongs to the body → this pixel is the up-right edge
          if (sx < 0 || sy >= H2) continue;
          if (src3[(sy * W2 + sx) * 4 + 3] > th) { rd[i] = 232; rd[i + 1] = 194; rd[i + 2] = 90; rd[i + 3] = 71; } // 0.28 alpha
        }
      }
      const rc = A.canvas(W2, H2); rc.getContext('2d').putImageData(rim, 0, 0);
      img.getContext('2d').drawImage(rc, 0, 0);
    } catch (e) { /* tainted canvas (file:// dev) → no rim, body stays original */ }
    const bw = base.width / k, bh = base.height / k;
    // under-layer: radial dark patch behind the body + ground contact shadow (+ boss back-glow), one blit per frame
    const uk = k * 0.5, uw = Math.max(bw * 1.8, kind === "boss" ? bh * 1.3 : 0), uh = bh * 1.0 + 14;
    const under = A.canvas(uw * uk, uh * uk);
    { const g = under.getContext('2d');
      g.setTransform(uk, 0, 0, uk, 0, 0);
      g.globalAlpha = kind === 'boss' ? 0.55 : 0.5;
      g.drawImage(A.glow('#000000', 128), 0, -bh * 0.02, uw, bh * 1.2);
      const auraCol = kind === 'boss' && D.BOSSES[id] ? D.BOSSES[id].color : aura;
      if (auraCol) { // static back-glow (boss colour, elite / mutation / curse colour, awakened-form colour)
        const as = kind === 'boss' ? bh * 1.3 : Math.min(uw, bh * 1.15);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = kind === 'boss' ? 0.45 : 0.36;
        g.drawImage(A.glow(auraCol, 128), uw / 2 - as / 2, bh * 0.5 - as / 2, as, as);
        g.globalCompositeOperation = 'source-over';
      }
      const sw = Math.max(34, bw * 0.78) * (kind === 'boss' ? 1.1 : 1);
      g.globalAlpha = 0.75; g.drawImage(A.glow('#000000', 64), uw / 2 - sw / 2, bh - 9, sw, 18);
    }
    // hero only: a dark 1px outline (silhouette dilated 1px) drawn behind the body, so the hero reads over any foe / white effigy
    let edge = null;
    if (kind === 'hero') {
      const sil = A.canvas(base.width, base.height), sg = sil.getContext('2d');
      sg.drawImage(base, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#07060a'; sg.fillRect(0, 0, sil.width, sil.height);
      edge = A.canvas(base.width + pp * 2, base.height + pp * 2);
      const eg = edge.getContext('2d'), o = Math.max(1, Math.round(k));
      for (const [ox, oy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) eg.drawImage(sil, pp + ox, pp + oy);
      eg.globalCompositeOperation = 'source-over';
    }
    const out = {
      img, plain, edge, white: withPad(whiteOf(base)), tint: withPad(tintOf(base, tintCol, 1)), under,
      w: bw, h: bh, pad, cw: plain.width / k, ch: plain.height / k, uw, uh, art,
    };
    return (A.cache[key] = out);
  };

  /* ------------------------------------------------------------ portraits & cut-ins */
  /** Circular HUD portrait. form 0 uses the 1st-awakening art as an ink-sealed silhouette. */
  A.portrait = function (form, size) {
    const key = 'por:' + form + ':' + size;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(size, size), g = c.getContext('2d');
    const file = 'hero_' + Math.max(1, form);
    g.save();
    g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, 7); g.clip();
    const bg = g.createRadialGradient(size / 2, size * 0.4, 2, size / 2, size / 2, size / 2);
    const col = D.FORMS[form].glow;
    bg.addColorStop(0, hexA(col, 0.55)); bg.addColorStop(1, '#0b0a0f');
    g.fillStyle = bg; g.fillRect(0, 0, size, size);
    if (A.img[file]) {
      const im = A.img[file];
      // crop the head/shoulders: upper 40% of the full-body art
      const cw = im.width * 0.5, sx = im.width * 0.25, sy = im.height * (form === 3 ? 0.04 : 0.06);
      g.drawImage(im, sx, sy, cw, cw, 0, 0, size, size);
      if (form === 0) {
        g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
        g.globalCompositeOperation = 'multiply'; g.fillStyle = '#4a4050'; g.fillRect(0, 0, size, size);
        g.globalCompositeOperation = 'source-over';
      }
    } else {
      drawHeroBust(g, size, form);
    }
    g.restore();
    return (A.cache[key] = c);
  };
  function drawHeroBust(g, S, form) {
    const f = D.FORMS[form];
    g.save(); g.translate(S / 2, S * 0.62); g.scale(S / 100, S / 100);
    g.fillStyle = '#16121c'; g.beginPath(); g.moveTo(-46, 50); g.quadraticCurveTo(-40, 0, 0, -4); g.quadraticCurveTo(40, 0, 46, 50); g.fill();
    g.strokeStyle = f.glow; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#d8c2a0'; g.beginPath(); g.ellipse(0, -22, 14, 17, 0, 0, 7); g.fill();
    g.fillStyle = '#0b0a0f';
    if (form <= 1) { g.beginPath(); g.ellipse(0, -36, 34, 8, 0, 0, 7); g.fill(); g.fillRect(-11, -56, 22, 20); }
    else if (form === 2) { g.beginPath(); g.moveTo(-18, -34); g.lineTo(-30, -62); g.lineTo(-8, -42); g.lineTo(8, -42); g.lineTo(30, -62); g.lineTo(18, -34); g.fill(); }
    else { g.fillStyle = PAL.gold; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 7 - 3, -38); g.lineTo(i * 7, -58 - (4 - Math.abs(i)) * 4); g.lineTo(i * 7 + 3, -38); g.fill(); } }
    g.restore();
  }

  /* ------------------------------------------------------------ backgrounds */
  /** Battlefield backdrop for a journey theme, procedural (sky, celestial, silhouettes, mist).
   *  variant 0..3 = position inside the theme's 4 stages: small shifts only (≤8% of the picture). */
  A.bg = function (theme, w, h, variant) {
    variant = variant | 0;
    const key = 'bg:' + theme + ':' + variant + ':' + w + 'x' + h;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(w, h), g = c.getContext('2d');
    drawTheme(g, w, h, theme, variant);
    const vg = g.createRadialGradient(w / 2, h * 0.5, h * 0.25, w / 2, h * 0.5, h * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,4,8,0.7)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    return (A.cache[key] = c);
  };
  // drop older theme canvases so at most the current + previous stay alive
  A.dropBg = function (keep) {
    for (const k of Object.keys(A.cache)) if (k.startsWith('bg:') && keep.indexOf(k.split(':').slice(1, 3).join(':')) < 0) delete A.cache[k];
  };

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    const gg = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (gg << 8) | bl).toString(16).slice(1);
  }
  A.mix = mix;

  function drawTheme(g, w, h, theme, v) {
    const th = D.THEMES[theme] || D.THEMES[0];
    const s = w / 390, sy = h / 844;
    const X = (x) => x * s, Y = (y) => y * sy;
    const off = (v - 1.5) * 10 * s; // variant: silhouettes slide a few px
    // 1) sky: 3-stop gradient
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, th.sky[0]); sky.addColorStop(0.5, th.sky[1]); sky.addColorStop(1, th.sky[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // painted texture (where one exists) taken for its brush detail only: luminosity over the theme's sky colours
    if (th.paint && A.img[th.paint]) {
      g.save(); g.globalCompositeOperation = 'luminosity'; g.globalAlpha = 0.5;
      A.coverDraw(g, A.img[th.paint], w, h, 0.5, 0.5);
      g.restore();
    }
    const dark = mix(th.sky[0], '#000000', 0.45);
    const far = mix(th.sky[1], th.sky[2], 0.35), mid = mix(th.sky[0], th.sky[1], 0.55);
    // 2) celestial
    const cel = (x, y, r, col, a) => {
      const gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), X(r * 3.6));
      gr.addColorStop(0, A.hexA(col, a * 0.55)); gr.addColorStop(1, A.hexA(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = A.hexA(col, a); g.beginPath(); g.arc(X(x), Y(y), X(r), 0, 7); g.fill();
    };
    if (th.sil === 'ridge') cel(285, 170, 40, '#F2E8D5', 0.8);
    else if (th.sil === 'temple') cel(110, 190, 30, '#F0C070', 0.55);
    else if (th.sil === 'pine') cel(200, 150, 70, '#FFFFFF', 0.28);
    else if (th.sil === 'ferry') cel(300, 200, 26, '#DFF6F0', 0.55);
    else {
      g.save(); g.strokeStyle = A.hexA(th.accent, 0.85); g.lineWidth = X(3); g.shadowColor = th.accent; g.shadowBlur = X(22);
      const r = U.RNG(9); let x = X(195), y = 0; g.beginPath(); g.moveTo(x, y);
      while (y < Y(380)) { x += (r() - 0.5) * X(46); y += Y(28); g.lineTo(x, y); }
      g.stroke(); g.restore();
    }
    // 3) far ridges (all themes) with a fog band at their feet
    const ridge = (base, amp, col, seed, rough) => mountain(g, w, h, Y(base), X(amp), col, seed + theme * 17, X(rough));
    g.save(); g.translate(off * 0.3, 0);
    if (th.sil === 'pine') { g.save(); g.translate(0, -Y(5)); ridge(300, 70, 'rgba(240,248,255,0.4)', 1, 14); g.restore(); } // snow rim above the far range
    ridge(300, 70, A.hexA(far, 0.75), 1, 14);
    ridge(380, 60, A.hexA(mid, 0.85), 2, 12);
    g.restore();
    band(g, w, Y(380), Y(70), th.fog, 0.09);
    // 4) theme silhouettes
    g.save(); g.translate(off, 0);
    const sil = th.sil;
    if (sil === 'ridge') {
      ridge(470, 70, A.hexA(mix(th.sky[0], '#000000', 0.2), 0.9), 3, 16);
      ridge(640, 50, A.hexA(dark, 0.95), 4, 14);
      // lone ink pine on a crag
      g.fillStyle = dark; g.beginPath(); g.moveTo(X(-20), Y(844)); g.lineTo(X(-20), Y(600)); g.quadraticCurveTo(X(40), Y(580), X(80), Y(640)); g.lineTo(X(110), Y(844)); g.fill();
      g.strokeStyle = dark; g.lineWidth = X(4); g.beginPath(); g.moveTo(X(40), Y(600)); g.quadraticCurveTo(X(60), Y(540), X(100), Y(520)); g.stroke();
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(X(78 + i * 16), Y(520 - i * 8), X(26 - i * 4), Y(7), -0.15, 0, 7); g.fill(); }
    } else if (sil === 'temple') {
      ridge(470, 50, A.hexA(mix(th.sky[0], '#000000', 0.2), 0.85), 3, 12);
      // stone pagoda (far right)
      const px = X(318), pb = Y(470);
      g.fillStyle = A.hexA(mix(th.sky[1], '#000000', 0.5), 0.95);
      for (let i = 0; i < 5; i++) {
        const tw = X(44 - i * 6), ty = pb - Y(i * 26);
        g.fillRect(px - tw * 0.32, ty - Y(18), tw * 0.64, Y(18));
        g.beginPath(); g.moveTo(px - tw / 2 - X(6), ty - Y(18)); g.quadraticCurveTo(px, ty - Y(26), px + tw / 2 + X(6), ty - Y(18)); g.lineTo(px + tw / 2, ty - Y(14)); g.lineTo(px - tw / 2, ty - Y(14)); g.fill();
      }
      g.fillRect(px - X(2), pb - Y(150), X(4), Y(22));
      // broken pillars framing the edges
      g.fillStyle = dark;
      const pillar = (x, top, wd) => { g.fillRect(X(x), Y(top), X(wd), h - Y(top)); g.beginPath(); g.moveTo(X(x), Y(top)); g.lineTo(X(x + wd * 0.4), Y(top - 14)); g.lineTo(X(x + wd), Y(top + 4)); g.fill(); g.fillRect(X(x - 5), Y(top + 22), X(wd + 10), Y(8)); };
      pillar(4, 300, 26); pillar(358, 360, 28); pillar(54, 540, 18);
      // fallen roof beam
      g.save(); g.translate(X(260), Y(700)); g.rotate(-0.12); g.fillRect(-X(140), 0, X(260), Y(14)); g.restore();
      ridge(700, 26, A.hexA(dark, 0.9), 5, 8);
    } else if (sil === 'pine') {
      ridge(480, 60, A.hexA(mix(th.sky[1], '#000000', 0.25), 0.85), 3, 12);
      const pine = (x, base, ht, col, snow) => {
        g.fillStyle = col;
        for (let i = 0; i < 4; i++) {
          const wy = base - ht * (i / 4), ww = ht * (0.42 - i * 0.08);
          g.beginPath(); g.moveTo(X(x - ww), Y(wy)); g.lineTo(X(x), Y(wy - ht * 0.42)); g.lineTo(X(x + ww), Y(wy)); g.fill();
          if (snow) { g.fillStyle = 'rgba(236,244,255,0.75)'; g.beginPath(); g.moveTo(X(x - ww * 0.55), Y(wy - ht * 0.18)); g.lineTo(X(x), Y(wy - ht * 0.42)); g.lineTo(X(x + ww * 0.55), Y(wy - ht * 0.18)); g.fill(); g.fillStyle = col; }
        }
        g.fillRect(X(x - 3), Y(base), X(6), Y(ht * 0.18));
      };
      const pr = U.RNG(31);
      for (let i = 0; i < 9; i++) pine(12 + i * 46 + pr() * 14, 470 + pr() * 14, 46 + pr() * 18, A.hexA(mix(th.sky[1], '#000000', 0.45), 0.9), true);
      pine(22, 820, 230, dark, true); pine(372, 790, 200, dark, true);
      // snow ground
      g.fillStyle = 'rgba(220,232,248,0.16)'; g.beginPath(); g.moveTo(0, Y(720)); g.quadraticCurveTo(X(195), Y(690), w, Y(730)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    } else if (sil === 'ferry' || sil === 'bones') {
      // water surface from y 470 down: banded reflection
      const wg = g.createLinearGradient(0, Y(470), 0, h);
      wg.addColorStop(0, A.hexA(mix(th.sky[2], th.sky[1], 0.4), 0.55)); wg.addColorStop(1, A.hexA(th.sky[0], 0.9));
      g.fillStyle = wg; g.fillRect(0, Y(470), w, h - Y(470));
      g.strokeStyle = A.hexA(th.fog, 0.12); g.lineWidth = Y(1.5);
      const wr = U.RNG(50 + theme);
      for (let i = 0; i < 26; i++) { const yy = Y(480 + i * 14 + wr() * 6), xx = wr() * w; g.beginPath(); g.moveTo(xx - X(30 + wr() * 50), yy); g.lineTo(xx + X(30 + wr() * 50), yy); g.stroke(); }
      if (sil === 'ferry') {
        // moon path on the water
        g.fillStyle = 'rgba(223,246,240,0.08)'; g.fillRect(X(286), Y(470), X(28), h - Y(470));
        // ferry posts + rope
        g.fillStyle = dark;
        const posts = [[18, 420, 12], [62, 450, 9], [100, 470, 7], [352, 600, 14]];
        for (const q of posts) g.fillRect(X(q[0]), Y(q[1]), X(q[2]), h - Y(q[1]));
        g.strokeStyle = A.hexA(dark, 0.9); g.lineWidth = X(2); g.beginPath(); g.moveTo(X(24), Y(440)); g.quadraticCurveTo(X(45), Y(470), X(66), Y(462)); g.quadraticCurveTo(X(84), Y(484), X(103), Y(480)); g.stroke();
        // straw-hat boatman
        const bx = X(240), by = Y(468);
        g.fillStyle = A.hexA(mix(th.sky[0], '#000000', 0.3), 0.95);
        g.beginPath(); g.moveTo(bx - X(56), by); g.quadraticCurveTo(bx, by + Y(14), bx + X(60), by - Y(6)); g.lineTo(bx + X(48), by + Y(4)); g.quadraticCurveTo(bx, by + Y(20), bx - X(46), by + Y(6)); g.fill();
        g.fillRect(bx - X(4), by - Y(30), X(8), Y(30));
        g.beginPath(); g.moveTo(bx - X(18), by - Y(28)); g.lineTo(bx, by - Y(40)); g.lineTo(bx + X(18), by - Y(28)); g.fill();
        g.lineWidth = X(2); g.beginPath(); g.moveTo(bx + X(6), by - Y(22)); g.lineTo(bx + X(40), by + Y(24)); g.stroke();
        ridge(760, 20, A.hexA(dark, 0.95), 6, 6);
      } else {
        // imugi spine: ribs breaking the surface + a skull at the right edge
        g.strokeStyle = A.hexA(mix(th.sky[2], '#d8d0c0', 0.5), 0.55); g.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const x = 40 + i * 42, ht = 70 - Math.abs(i - 3.5) * 9, base = 520 + Math.sin(i * 0.9) * 8;
          g.lineWidth = X(6 - Math.abs(i - 3.5) * 0.5);
          g.beginPath(); g.moveTo(X(x - 14), Y(base)); g.quadraticCurveTo(X(x - 10), Y(base - ht), X(x + 10), Y(base - ht * 0.9)); g.stroke();
        }
        g.lineWidth = X(5); g.beginPath(); g.moveTo(X(20), Y(522)); g.quadraticCurveTo(X(190), Y(500), X(360), Y(528)); g.stroke();
        g.fillStyle = dark;
        g.beginPath(); g.ellipse(X(380), Y(660), X(70), Y(46), -0.3, 0, 7); g.fill();
        g.fillStyle = A.hexA(th.accent, 0.5); g.beginPath(); g.arc(X(352), Y(650), X(6), 0, 7); g.fill();
        g.fillStyle = dark; g.beginPath(); g.moveTo(X(-10), Y(844)); g.lineTo(X(-10), Y(640)); g.quadraticCurveTo(X(30), Y(700), X(70), Y(844)); g.fill();
      }
    }
    g.restore();
    band(g, w, Y(600), Y(90), th.fog, 0.07);
    if (v) { g.fillStyle = 'rgba(0,0,0,' + (v * 0.015) + ')'; g.fillRect(0, 0, w, h); } // later stages of a theme dim slightly
  }
  function band(g, w, y, hh, col, a) {
    const gr = g.createLinearGradient(0, y - hh / 2, 0, y + hh / 2);
    gr.addColorStop(0, A.hexA(col, 0)); gr.addColorStop(0.5, A.hexA(col, a)); gr.addColorStop(1, A.hexA(col, 0));
    g.fillStyle = gr; g.fillRect(0, y - hh / 2, w, hh);
  }

  /** Soft fog strip used for the per-frame parallax layers (tiles horizontally). */
  A.fogStrip = function (theme, i) {
    const key = 'fog:' + theme + ':' + i;
    if (A.cache[key]) return A.cache[key];
    const th = D.THEMES[theme] || D.THEMES[0];
    const c = A.canvas(256, 48), g = c.getContext('2d');
    const r = U.RNG(70 + theme * 5 + i);
    for (let k = 0; k < 14; k++) {
      const x = r() * 256, y = 16 + r() * 16, rr = 14 + r() * 22;
      for (const dx of [-256, 0, 256]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, rr);
        gr.addColorStop(0, A.hexA(th.fog, 0.55)); gr.addColorStop(1, A.hexA(th.fog, 0));
        g.fillStyle = gr; g.fillRect(x + dx - rr, y - rr, rr * 2, rr * 2);
      }
    }
    return (A.cache[key] = c);
  };

  function mountain(g, w, h, baseY, amp, col, seed, rough) {
    const rng = U.RNG(seed);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, h);
    let y = baseY;
    for (let x = 0; x <= w + 10; x += 10) {
      y += (rng() - 0.5) * rough;
      y = U.clamp(y, baseY - amp, baseY + amp * 0.4);
      const peak = Math.sin(x * 0.012 + seed) * amp * 0.6;
      g.lineTo(x, y - peak);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  }

  function drawBgFallback(g, w, h, theme) {
    const th = D.THEMES[theme] || D.THEMES[0];
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, th.sky[0]); sky.addColorStop(0.55, th.sky[1]); sky.addColorStop(1, th.sky[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const s = w / 390;
    if (theme === 0) {
      g.fillStyle = 'rgba(242,232,213,0.85)'; g.beginPath(); g.arc(w * 0.72, h * 0.14, 46 * s, 0, 7); g.fill();
      const mg = g.createRadialGradient(w * 0.72, h * 0.14, 40 * s, w * 0.72, h * 0.14, 160 * s);
      mg.addColorStop(0, 'rgba(242,232,213,0.25)'); mg.addColorStop(1, 'rgba(242,232,213,0)');
      g.fillStyle = mg; g.fillRect(0, 0, w, h);
    } else if (theme === 2) {
      g.strokeStyle = 'rgba(122,92,255,0.8)'; g.lineWidth = 3 * s; g.shadowColor = '#7A5CFF'; g.shadowBlur = 20 * s;
      g.beginPath(); let x = w * 0.5, y = 0; g.moveTo(x, y);
      const r = U.RNG(9);
      while (y < h * 0.55) { x += (r() - 0.5) * 50 * s; y += 30 * s; g.lineTo(x, y); }
      g.stroke(); g.shadowBlur = 0;
    }
    const layers = [[0.34, 60, 'rgba(60,52,70,0.5)'], [0.46, 70, 'rgba(36,30,44,0.75)'], [0.6, 60, 'rgba(20,16,26,0.9)'], [0.78, 40, 'rgba(11,10,15,1)']];
    layers.forEach((L, i) => {
      mountain(g, w, h, h * L[0], L[1] * s, L[2], theme * 10 + i + 1, 14 * s);
      const fog = g.createLinearGradient(0, h * L[0] - 20 * s, 0, h * L[0] + 60 * s);
      fog.addColorStop(0, 'rgba(242,232,213,0)'); fog.addColorStop(0.5, 'rgba(242,232,213,0.06)'); fog.addColorStop(1, 'rgba(242,232,213,0)');
      g.fillStyle = fog; g.fillRect(0, h * L[0] - 20 * s, w, 80 * s);
    });
    if (theme === 1) {
      g.fillStyle = '#0b0a0f';
      const bx = w * 0.5, by = h * 0.42;
      g.beginPath(); g.moveTo(bx - 90 * s, by); g.quadraticCurveTo(bx, by - 30 * s, bx + 90 * s, by); g.lineTo(bx + 60 * s, by + 10 * s); g.lineTo(bx - 60 * s, by + 10 * s); g.fill();
      g.fillRect(bx - 50 * s, by + 10 * s, 100 * s, 50 * s);
    }
  }

  A.title = function (w, h) {
    const key = 'title:' + w + 'x' + h;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(w, h), g = c.getContext('2d');
    if (A.img.title) A.coverDraw(g, A.img.title, w, h, 0.5, 0.4);
    else drawBgFallback(g, w, h, 0);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(11,10,15,0.55)'); gr.addColorStop(0.3, 'rgba(11,10,15,0.05)'); gr.addColorStop(0.62, 'rgba(11,10,15,0.15)'); gr.addColorStop(1, 'rgba(11,10,15,0.92)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    return (A.cache[key] = c);
  };

  A.halo = function (size) {
    const key = 'halo:' + size;
    if (A.cache[key]) return A.cache[key];
    const c = A.canvas(size, size), g = c.getContext('2d');
    if (A.img.fx_halo) {
      g.drawImage(A.img.fx_halo, 0, 0, size, size);
    } else {
      g.translate(size / 2, size / 2);
      for (let i = 0; i < 48; i++) {
        g.rotate((Math.PI * 2) / 48);
        const gr = g.createLinearGradient(0, 0, size / 2, 0);
        gr.addColorStop(0, 'rgba(255,200,90,0.9)'); gr.addColorStop(1, 'rgba(255,107,44,0)');
        g.fillStyle = gr; g.fillRect(0, -1.5 - (i % 3), size / 2, 3 + (i % 3) * 2);
      }
      const r = g.createRadialGradient(0, 0, 0, 0, 0, size / 2);
      r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(0.2, 'rgba(255,160,60,0.5)'); r.addColorStop(1, 'rgba(122,92,255,0)');
      g.fillStyle = r; g.fillRect(-size / 2, -size / 2, size, size);
    }
    return (A.cache[key] = c);
  };

  /** Ink/paper noise texture (data URL) for DOM panels. */
  A.paperURL = function () {
    if (A.cache.paperURL) return A.cache.paperURL;
    try {
      const c = A.canvas(128, 128), g = c.getContext('2d');
      const im = g.createImageData(128, 128);
      const r = U.RNG(77);
      for (let i = 0; i < im.data.length; i += 4) {
        const v = 20 + r() * 30;
        im.data[i] = v; im.data[i + 1] = v * 0.9; im.data[i + 2] = v * 1.1; im.data[i + 3] = 40;
      }
      g.putImageData(im, 0, 0);
      A.cache.paperURL = c.toDataURL();
    } catch (e) { A.cache.paperURL = ''; }
    return A.cache.paperURL;
  };

  /* ------------------------------------------------------------ hero rig (procedural, back view: always faces up) */
  /**
   * Draws the hero centred at (0,0) (feet at +18). st: {form, t, lean, swing, charge, chargeLv, hurt, dead, deadT, dash, fever, heavyT}
   */
  A.drawHero = function (g, st) {
    const f = D.FORMS[st.form];
    const t = st.t;
    let sx = 1, sy = 1, rot = st.lean * 0.18, oy = Math.sin(t * 7) * 0.8;
    const sw = st.swing;
    let wAng = -1.05; // weapon angle (radians, 0 = right, -PI/2 = up)
    let trail = null;
    if (sw) {
      const k = U.clamp01(sw.t / sw.dur);
      const ant = 0.2;
      if (sw.kind === 'heavy') {
        const e = U.ease.outCubic(U.clamp01((k - 0.05) / 0.5));
        sx = k < 0.08 ? 1.12 : 1 - 0.08 * (1 - e); sy = k < 0.08 ? 0.86 : 1 + 0.12 * (1 - e);
        wAng = U.lerp(-Math.PI / 2 - 0.2, -0.2, e);
        trail = { a0: -Math.PI / 2 - 1.4, a1: U.lerp(-Math.PI / 2 - 1.4, -0.1, e), heavy: true, k };
      } else if (sw.step === 2) {
        const e = k < ant ? 0 : U.ease.outCubic((k - ant) / (1 - ant));
        sy = k < ant ? 0.93 : 1 + 0.08 * (1 - e); sx = k < ant ? 1.05 : 1 - 0.04 * (1 - e);
        wAng = -Math.PI / 2;
        trail = { thrust: true, k: e };
        oy -= k < ant ? -3 : 6 * (1 - e);
      } else {
        const dir = sw.step === 0 ? -1 : 1;
        const from = dir < 0 ? -0.15 : -Math.PI + 0.15, to = dir < 0 ? -Math.PI + 0.15 : -0.15;
        const e = k < ant ? 0 : U.ease.outCubic((k - ant) / (1 - ant));
        wAng = k < ant ? from + dir * -0.25 * (k / ant) : U.lerp(from, to, e);
        sx = k < ant ? 1.06 : 1 - 0.03 * (1 - e); sy = k < ant ? 0.95 : 1 + 0.05 * (1 - e);
        trail = { a0: from, a1: wAng, k: e };
        rot += dir * 0.12 * (1 - e);
      }
    } else if (st.charge > 0) {
      const lv = st.chargeLv;
      sy = 0.9 - lv * 0.02; sx = 1.08;
      wAng = -Math.PI / 2 - 0.9 - Math.sin(t * 40) * 0.03 * (lv + 1);
      rot += Math.sin(t * 50) * 0.015 * (lv + 1);
    }
    if (st.hurt > 0) { rot += 0.25 * st.hurt; sx *= 1.05; }
    g.save();
    if (st.dead) {
      const k = U.clamp01(st.deadT / 0.7);
      g.globalAlpha *= 1 - U.clamp01((st.deadT - 0.6) / 1.0);
      g.translate(0, 10 * k); g.rotate(1.3 * U.ease.outCubic(k));
    }
    g.translate(0, oy);
    g.rotate(rot);
    g.scale(sx, sy);
    // aura
    const glowCol = st.fever ? '#FFD45A' : f.glow;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.45 + (st.charge > 0 ? 0.25 * st.chargeLv : 0);
    const gs = A.glow(glowCol, 128); g.drawImage(gs, -64, -70, 128, 128); g.restore();

    const ink = '#1c1626', ink2 = '#3a2f48';
    const flut = Math.sin(t * 9) * 3 + st.lean * -8;
    const wide = st.form === 3 ? 1.15 : st.form === 2 ? 1.1 : 1;
    // cape / long ribbons behind (form 2 red cape, form 3 five-colour ribbons)
    if (st.form === 2) {
      g.fillStyle = '#7a1414';
      g.beginPath(); g.moveTo(-14, -14); g.quadraticCurveTo(-24 + flut, 10, -20 + flut * 1.5, 30); g.lineTo(20 + flut * 1.5, 30); g.quadraticCurveTo(24 + flut, 10, 14, -14); g.fill();
    }
    if (st.form === 3) {
      const cols = ['#C2263B', '#35E0A1', '#F2E8D5', '#C9A227', '#5BB8FF'];
      g.lineWidth = 3; g.lineCap = 'round';
      cols.forEach((c, i) => {
        g.strokeStyle = c;
        const ox = (i - 2) * 5;
        g.beginPath(); g.moveTo(ox, -22);
        g.bezierCurveTo(ox + flut * 0.8 + Math.sin(t * 6 + i) * 6, 0, ox + flut * 1.6 + Math.sin(t * 5 + i) * 10, 18, ox + flut * 2.2 + Math.sin(t * 4 + i) * 12, 36);
        g.stroke();
      });
    }
    // robe (back of durumagi)
    const robe = g.createLinearGradient(0, -16, 0, 20);
    robe.addColorStop(0, ink2); robe.addColorStop(1, ink);
    g.fillStyle = robe;
    g.beginPath();
    g.moveTo(-12 * wide, -15);
    g.quadraticCurveTo(-16 * wide, 2, -19 * wide + flut * 0.4, 18);
    g.quadraticCurveTo(-6, 21 + Math.sin(t * 9 + 1) * 1.5, 0, 19);
    g.quadraticCurveTo(6, 21 + Math.sin(t * 9 + 2) * 1.5, 19 * wide + flut * 0.4, 18);
    g.quadraticCurveTo(16 * wide, 2, 12 * wide, -15);
    g.closePath(); g.fill();
    // gold trim + seam
    g.strokeStyle = PAL.gold; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-19 * wide + flut * 0.4, 18); g.quadraticCurveTo(-6, 21, 0, 19); g.quadraticCurveTo(6, 21, 19 * wide + flut * 0.4, 18); g.stroke();
    g.globalAlpha *= 0.6; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, 18); g.stroke(); g.globalAlpha /= 0.6;
    // sash
    g.fillStyle = f.accent; g.fillRect(-11 * wide, -3, 22 * wide, 3.2);
    g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(8 + flut, 10, 6 + flut * 1.3, 20); g.lineTo(9 + flut * 1.3, 20); g.quadraticCurveTo(11 + flut, 10, 8, 0); g.fill();
    // shoulders / armour
    if (st.form === 2) {
      g.fillStyle = '#3a2a22'; g.strokeStyle = PAL.gold; g.lineWidth = 1;
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 12, -14, 8, 5, s * 0.3, 0, 7); g.fill(); g.stroke(); }
    }
    // sleeves (trail opposite to lean)
    g.fillStyle = ink2;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 10 * wide, -14);
      g.quadraticCurveTo(s * 22 * wide, -8, s * (20 * wide) + flut * 0.6, 4 + Math.sin(t * 8 + s) * 2);
      g.lineTo(s * 13 * wide + flut * 0.4, 2);
      g.closePath(); g.fill();
    }
    // weapon (behind head when raised)
    drawWeapon(g, st, f, wAng, trail);
    // head
    g.fillStyle = '#0d0a10';
    g.beginPath(); g.ellipse(0, -21, 7.5, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#c9b090'; g.beginPath(); g.ellipse(0, -15.5, 4.5, 2.2, 0, 0, Math.PI); g.fill(); // nape
    if (st.form <= 1) {
      // gat (wide-brim horsehair hat), translucent brim
      g.fillStyle = 'rgba(8,6,10,0.78)';
      g.beginPath(); g.ellipse(0, -25, 17, 6.2, 0, 0, 7); g.fill();
      g.strokeStyle = st.form === 1 ? PAL.jade : PAL.gold; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#08060a'; g.beginPath(); g.ellipse(0, -28, 6.5, 3, 0, 0, 7); g.fill();
      g.fillRect(-6.5, -34, 13, 6); g.beginPath(); g.ellipse(0, -34, 6.5, 2.6, 0, 0, 7); g.fill();
      // bead string
      g.fillStyle = st.form === 1 ? PAL.jade : PAL.ember;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(7 + i * 0.6 + flut * 0.1 * i, -22 + i * 3, 1.3, 0, 7); g.fill(); }
    } else if (st.form === 2) {
      g.fillStyle = '#2a1d18'; g.beginPath(); g.ellipse(0, -24, 8.5, 7.5, 0, 0, 7); g.fill();
      g.strokeStyle = PAL.gold; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = PAL.gold;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 5, -29); g.quadraticCurveTo(s * 14, -36, s * 12, -44); g.quadraticCurveTo(s * 9, -36, s * 2, -31); g.fill(); }
      g.fillStyle = PAL.ember; g.beginPath(); g.moveTo(-2, -31); g.quadraticCurveTo(0, -42 + Math.sin(t * 12) * 2, 2, -31); g.fill();
    } else {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.drawImage(A.glow('#FFD45A', 48), -24, -50, 48, 48); g.restore();
      g.fillStyle = PAL.gold;
      for (let i = -4; i <= 4; i++) {
        const h = 9 + (4 - Math.abs(i)) * 2.2;
        g.beginPath(); g.moveTo(i * 2.4 - 1.4, -27); g.lineTo(i * 3.1, -27 - h); g.lineTo(i * 2.4 + 1.4, -27); g.fill();
      }
      g.fillStyle = PAL.jade; g.beginPath(); g.arc(0, -31, 1.8, 0, 7); g.fill();
    }
    // rim light (right side) for silhouette readability
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = hexA(glowCol, 0.75); g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(12 * wide, -15); g.quadraticCurveTo(16 * wide, 2, 19 * wide + flut * 0.4, 18); g.stroke();
    g.beginPath(); g.moveTo(-12 * wide, -15); g.quadraticCurveTo(-16 * wide, 2, -19 * wide + flut * 0.4, 18); g.globalAlpha *= 0.4; g.stroke();
    g.restore();
    g.restore();
  };

  function drawWeapon(g, st, f, ang, trail) {
    const hx = 9, hy = -12; // right hand
    const glow = st.fever ? '#FFD45A' : f.glow;
    // slash trail (crescent)
    if (trail && !trail.thrust && st.form !== 3) {
      const R = st.form === 1 ? 60 : st.form === 2 ? 50 : 44;
      const a0 = trail.a0, a1 = trail.a1;
      const fade = 1 - U.clamp01((trail.k - 0.55) / 0.45);
      if (fade > 0.01 && Math.abs(a1 - a0) > 0.05) {
        g.save(); g.globalCompositeOperation = 'lighter';
        const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
        const gr = g.createRadialGradient(hx, hy, R * 0.35, hx, hy, R * (trail.heavy ? 1.5 : 1.1));
        gr.addColorStop(0, hexA(glow, 0)); gr.addColorStop(0.7, hexA(glow, 0.55 * fade)); gr.addColorStop(0.92, hexA('#ffffff', 0.85 * fade)); gr.addColorStop(1, hexA(glow, 0));
        g.fillStyle = gr;
        g.beginPath(); g.arc(hx, hy, R * (trail.heavy ? 1.5 : 1.1), lo, hi); g.arc(hx, hy, R * 0.45, hi, lo, true); g.closePath(); g.fill();
        g.restore();
      }
    }
    g.save();
    g.translate(hx, hy);
    g.rotate(ang);
    if (st.form === 0) {
      g.fillStyle = '#3a2a1a'; g.fillRect(-6, -1.6, 8, 3.2);
      g.fillStyle = PAL.gold; g.fillRect(1.5, -3, 2, 6);
      const bl = g.createLinearGradient(0, -2, 0, 2); bl.addColorStop(0, '#fff'); bl.addColorStop(1, '#8a92a8');
      g.fillStyle = bl; g.beginPath(); g.moveTo(3.5, -1.6); g.lineTo(36, -0.6); g.lineTo(40, 0.6); g.lineTo(3.5, 1.6); g.fill();
    } else if (st.form === 1) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(A.glow(PAL.jade, 64), 8, -32, 64, 64); g.restore();
      g.fillStyle = '#1a2a24'; g.fillRect(-7, -2, 9, 4);
      g.fillStyle = PAL.gold; g.fillRect(1, -5, 3, 10);
      const bl = g.createLinearGradient(0, -5, 0, 5); bl.addColorStop(0, '#E8FFF5'); bl.addColorStop(0.5, PAL.jade); bl.addColorStop(1, '#0e5a40');
      g.fillStyle = bl; g.beginPath(); g.moveTo(4, -4.5); g.lineTo(48, -3); g.lineTo(56, 0); g.lineTo(48, 3); g.lineTo(4, 4.5); g.fill();
    } else if (st.form === 2) {
      g.fillStyle = '#2a1a12'; g.fillRect(-14, -1.5, 40, 3);
      g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(A.glow(PAL.ember, 56), 14, -28, 56, 56); g.restore();
      const bl = g.createLinearGradient(26, 0, 46, 0); bl.addColorStop(0, '#FFE2A0'); bl.addColorStop(1, PAL.ember);
      g.fillStyle = bl; g.beginPath(); g.moveTo(26, -2); g.quadraticCurveTo(40, -12, 48, -2); g.quadraticCurveTo(44, 2, 26, 3); g.fill();
    } else {
      // bell rattle (mudang bangul)
      g.strokeStyle = PAL.gold; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); g.stroke();
      g.fillStyle = PAL.gold;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(18 + (i % 2) * 3, -5 + i * 2.5, 2.4, 0, 7); g.fill(); }
      g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(A.glow('#FFD45A', 40), 0, -20, 40, 40); g.restore();
    }
    g.restore();
    if (st.form === 3) {
      // fan in left hand
      g.save(); g.translate(-10, -10); g.rotate(-2.3 + Math.sin(st.t * 3) * 0.1);
      const fg = g.createLinearGradient(0, 0, 18, 0); fg.addColorStop(0, '#C2263B'); fg.addColorStop(1, '#F2E8D5');
      g.fillStyle = fg; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 18, -0.6, 0.6); g.closePath(); g.fill();
      g.strokeStyle = PAL.gold; g.lineWidth = 0.8; g.stroke(); g.restore();
    }
    if (trail && trail.thrust) {
      const k = trail.k;
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(hx, hy, hx, hy - 70);
      gr.addColorStop(0, hexA(glow, 0)); gr.addColorStop(0.6, hexA(glow, 0.7 * (1 - k))); gr.addColorStop(1, hexA('#fff', 0.9 * (1 - k)));
      g.fillStyle = gr; g.beginPath(); g.moveTo(hx - 5, hy); g.lineTo(hx, hy - 30 - 50 * k); g.lineTo(hx + 5, hy); g.fill();
      g.restore();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

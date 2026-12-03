/* ODDSFORGE — WebAudio synthesis only. Silent no-op when AudioContext is unavailable. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U;
  const A = (OF.Audio = { ctx: null, master: null, muted: false, ok: false, last: {}, noiseBuf: null, beatT: 0 });

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {}); return; }
    try {
      const AC = G.AudioContext || G.webkitAudioContext;
      if (!AC) return;
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.55;
      const comp = A.ctx.createDynamicsCompressor();
      A.master.connect(comp); comp.connect(A.ctx.destination);
      const len = A.ctx.sampleRate * 0.5;
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      const d = A.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = U.rand() * 2 - 1;
      A.ok = true;
      if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
    } catch (e) { A.ok = false; }
  };
  A.setMute = function (m) {
    A.muted = !!m;
    if (A.master) A.master.gain.value = A.muted ? 0 : 0.55;
  };

  function tone(type, f0, f1, dur, vol, when, q) {
    const c = A.ctx, t = c.currentTime + (when || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    if (q) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = q; g.connect(f); f.connect(A.master); }
    else g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, type, when) {
    const c = A.ctx, t = c.currentTime + (when || 0);
    const s = c.createBufferSource(); s.buffer = A.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(A.master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const PENT = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  const hz = (semi) => 220 * Math.pow(2, semi / 12);

  /** play(name, opts). Throttled per name. */
  A.play = function (name, o) {
    if (!A.ok || A.muted || !A.ctx || A.ctx.state !== 'running') return;
    o = o || {};
    const now = A.ctx.currentTime;
    const gap = { hit: 0.035, crit: 0.05, kill: 0.04, reel: 0.03, coin: 0.05, block: 0.12 }[name] || 0.02;
    if (A.last[name] && now - A.last[name] < gap) return;
    A.last[name] = now;
    const combo = U.fin(o.combo, 0);
    const pitch = 1 + Math.min(1.2, combo / 80);
    try {
      switch (name) {
        case 'swing': noise(0.09, 0.18, 2400 * pitch, 'highpass'); break;
        case 'hit': noise(0.06, 0.32, 900, 'bandpass'); tone('triangle', 330 * pitch, 160, 0.08, 0.16); break;
        case 'crit': noise(0.1, 0.4, 1800, 'bandpass'); tone('square', 660 * pitch, 990 * pitch, 0.12, 0.12, 0, 3000); break;
        case 'heavy': tone('sine', 120, 38, 0.5, 0.7); noise(0.35, 0.5, 300, 'lowpass'); tone('sawtooth', 80, 40, 0.3, 0.2, 0, 600); break;
        case 'heavy1': tone('sine', 160, 60, 0.3, 0.5); noise(0.2, 0.35, 500, 'lowpass'); break;
        case 'charge': tone('sine', 300 + U.fin(o.lv, 1) * 200, 600 + U.fin(o.lv, 1) * 300, 0.18, 0.15); break;
        case 'kill': tone('triangle', 520 * pitch, 260, 0.14, 0.14); noise(0.12, 0.2, 600); break;
        case 'dash': noise(0.16, 0.25, 1500, 'bandpass'); tone('sine', 900, 300, 0.12, 0.05); break;
        case 'hurt': tone('sawtooth', 200, 70, 0.25, 0.3, 0, 900); noise(0.15, 0.3, 400, 'lowpass'); break;
        case 'block': tone('square', 1400, 1200, 0.06, 0.09, 0, 4000); tone('square', 1900, 1700, 0.05, 0.06, 0.03, 4000); break;
        case 'shield': noise(0.4, 0.5, 2500, 'highpass'); tone('triangle', 1600, 400, 0.4, 0.2); break;
        case 'reel': tone('square', 880, 880, 0.03, 0.05, 0, 2500); break;
        case 'reelStop': tone('triangle', 440 + U.fin(o.i, 0) * 110, 0, 0.12, 0.25); noise(0.05, 0.2, 3000); break;
        case 'near': for (let i = 0; i < 4; i++) tone('sine', 700 + i * 60, 0, 0.08, 0.08, i * 0.07); break;
        case 'jackpot':
          for (let i = 0; i < 8; i++) tone('triangle', hz(PENT[i] + 12), 0, 0.28, 0.22, i * 0.06);
          tone('sine', 110, 55, 1.2, 0.5); noise(0.8, 0.25, 4000, 'highpass', 0.05);
          break;
        case 'pair': tone('triangle', hz(12), 0, 0.15, 0.2); tone('triangle', hz(19), 0, 0.2, 0.2, 0.08); break;
        case 'none': tone('sine', 300, 180, 0.25, 0.15); break;
        case 'gong': tone('sine', 98, 92, 2.2, 0.5); tone('sine', 196.5, 190, 1.6, 0.22); tone('sine', 293, 290, 1.2, 0.1); break;
        case 'boss': tone('sawtooth', 70, 45, 1.4, 0.35, 0, 500); noise(1.2, 0.3, 200, 'lowpass'); break;
        case 'awaken':
          tone('sine', 55, 55, 2, 0.5);
          [0, 7, 12, 16, 19, 24].forEach((s, i) => tone('triangle', hz(s), 0, 1.4, 0.16, i * 0.09));
          noise(1.4, 0.2, 5000, 'highpass', 0.3);
          break;
        case 'tier': for (let i = 0; i < 3; i++) tone('square', hz(PENT[(U.fin(o.tier, 0) * 2 + i) % PENT.length] + 12), 0, 0.12, 0.09, i * 0.05, 3500); break;
        case 'coin': tone('square', 1320, 1320, 0.05, 0.06, 0, 5000); tone('square', 1760, 1760, 0.08, 0.06, 0.05, 5000); break;
        case 'ui': tone('triangle', 660, 520, 0.07, 0.12); break;
        case 'hong': tone('sine', 196, 194, 1.4, 0.4); [0, 7, 12, 19].forEach((q, i) => tone('triangle', hz(q + 12), 0, 0.5, 0.16, i * 0.06)); noise(0.3, 0.35, 900, 'bandpass'); break; // red-grade relic: low bell + rising pentatonic
        case 'goldGrade': [0, 7].forEach((q, i) => tone('triangle', hz(q + 14), 0, 0.3, 0.12, i * 0.07)); break;
        case 'setBonus': tone('sawtooth', 110, 55, 0.6, 0.3, 0, 900); noise(0.5, 0.5, 400, 'lowpass'); [0, 4, 7, 12, 16].forEach((q, i) => tone('square', hz(q + 12), 0, 0.18, 0.08, 0.1 + i * 0.05, 3500)); break;
        case 'heart': tone('sine', 60, 40, 0.14, 0.5); tone('sine', 55, 38, 0.12, 0.38, 0.18); break;
        case 'explode': noise(0.5, 0.6, 250, 'lowpass'); tone('sine', 90, 30, 0.5, 0.5); break;
        case 'ult': tone('sawtooth', 220, 880, 0.5, 0.2, 0, 3000); noise(0.7, 0.3, 3000, 'highpass'); tone('sine', 80, 40, 0.9, 0.5, 0.2); break;
        case 'win': [0, 4, 7, 12].forEach((s, i) => tone('triangle', hz(s + 12), 0, 0.3, 0.2, i * 0.1)); break;
        case 'lose': [7, 3, 0].forEach((s, i) => tone('triangle', hz(s), 0, 0.3, 0.2, i * 0.12)); break;
        case 'death': tone('sawtooth', 220, 40, 1.4, 0.3, 0, 800); tone('sine', 110, 30, 1.6, 0.4); break;
      }
    } catch (e) { /* ignore audio errors */ }
  };

  /** ambient drum pulse: called every frame with battle state */
  A.tick = function (dt, state) {
    if (!A.ok || A.muted || !A.ctx || A.ctx.state !== 'running') return;
    A.beatT -= dt;
    if (state.lowHp) {
      if (A.beatT <= 0) { A.play('heart'); A.beatT = 0.75; }
    } else if (state.battle) {
      if (A.beatT <= 0) {
        A.beatT = state.fever ? 0.3 : 0.6;
        try { tone('sine', state.fever ? 90 : 70, 40, 0.18, state.fever ? 0.22 : 0.12); if (state.fever) noise(0.05, 0.08, 6000, 'highpass'); } catch (e) { /* noop */ }
      }
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ================================================================
   WebAudio chiptune synth: BGM sequencer + SFX
   ================================================================ */
const Snd = {
  ctx: null, master: null, music: null, sfx: null, noise: null,
  muted: !!lsGet('fatefoundry.mute', false), started: false, failed: false,
  step: 0, bar: 0, nextT: 0, boss: false, playing: false, lastHit: 0, lastTick: 0
};

function sndInit() {
  if (Snd.started || Snd.failed) { sndResume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { Snd.failed = true; return; }
    const c = new AC();
    Snd.ctx = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 6; comp.ratio.value = 12;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    Snd.master = c.createGain();
    Snd.master.gain.value = Snd.muted ? 0 : 0.55;
    Snd.master.connect(comp); comp.connect(c.destination);
    Snd.music = c.createGain(); Snd.music.gain.value = 0.2; Snd.music.connect(Snd.master);
    Snd.sfx = c.createGain(); Snd.sfx.gain.value = 0.42; Snd.sfx.connect(Snd.master);
    const len = c.sampleRate | 0;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    Snd.noise = buf;
    Snd.started = true;
    Snd.nextT = c.currentTime + 0.1;
    sndResume();
  } catch (e) { Snd.failed = true; }
}
function sndResume() {
  const c = Snd.ctx;
  if (c && c.state === 'suspended') {
    try { const p = c.resume(); if (p && p.catch) p.catch(function () { }); } catch (e) { /* ignore */ }
  }
}
function sndOk() { return Snd.started && Snd.ctx && Snd.ctx.state === 'running'; }
function setMute(m) {
  Snd.muted = m;
  lsSet('fatefoundry.mute', m);
  if (Snd.master) Snd.master.gain.setTargetAtTime(m ? 0 : 0.55, Snd.ctx.currentTime, 0.02);
}
function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }

function tone(type, f0, f1, t, dur, vol, dest) {
  const c = Snd.ctx;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || Snd.sfx);
  o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(t, dur, vol, ftype, f0, f1, dest) {
  const c = Snd.ctx;
  const s = c.createBufferSource(); s.buffer = Snd.noise;
  const fl = c.createBiquadFilter(); fl.type = ftype || 'highpass';
  fl.frequency.setValueAtTime(f0 || 2000, t);
  if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(dest || Snd.sfx);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const SFX = {
  swing(p) { p = p || 1; const t = Snd.ctx.currentTime; noiseHit(t, 0.09, 0.25, 'bandpass', 1800 * p, 5000 * p); },   // R29.5: p = pitch (combo hit 1 -> 3)
  hit(p) {
    p = p || 1; const t = Snd.ctx.currentTime; if (t - Snd.lastHit < 0.04) return; Snd.lastHit = t;
    tone('square', 260 * p, 90 * p, t, 0.08, 0.18); noiseHit(t, 0.05, 0.2, 'highpass', 3000 * p);
  },
  crit(p) {
    p = p || 1; const t = Snd.ctx.currentTime; Snd.lastHit = t;
    tone('square', 880 * p, 440 * p, t, 0.1, 0.16); tone('square', 1320 * p, 660 * p, t + 0.03, 0.1, 0.12); noiseHit(t, 0.12, 0.3, 'highpass', 4000);
  },
  kill() { const t = Snd.ctx.currentTime; noiseHit(t, 0.18, 0.28, 'lowpass', 3000, 200); tone('triangle', 300, 60, t, 0.15, 0.15); },
  hurt() { const t = Snd.ctx.currentTime; tone('sawtooth', 200, 55, t, 0.22, 0.2); noiseHit(t, 0.1, 0.25, 'lowpass', 1500); },
  tick() { const t = Snd.ctx.currentTime; if (t - Snd.lastTick < 0.03) return; Snd.lastTick = t; tone('square', 1500, 1400, t, 0.02, 0.06); },
  stop() { const t = Snd.ctx.currentTime; tone('square', 520, 380, t, 0.07, 0.16); noiseHit(t, 0.03, 0.3, 'highpass', 5000); },
  spin() { const t = Snd.ctx.currentTime; tone('triangle', 300, 900, t, 0.25, 0.14); },
  jackpot() {
    const t = Snd.ctx.currentTime; const n = [72, 76, 79, 84, 88, 91, 96];
    for (let i = 0; i < n.length; i++) tone('square', mtof(n[i]), 0, t + i * 0.06, 0.18, 0.13);
    tone('triangle', mtof(48), 0, t, 0.6, 0.2);
  },
  evolve() {
    const t = Snd.ctx.currentTime;
    tone('sawtooth', 110, 880, t, 1.1, 0.12);
    const n = [57, 60, 64, 69, 72, 76, 81];
    for (let i = 0; i < n.length; i++) tone('square', mtof(n[i]), 0, t + 0.3 + i * 0.08, 0.25, 0.11);
    noiseHit(t + 0.9, 0.4, 0.2, 'bandpass', 600, 6000);
  },
  coin() { const t = Snd.ctx.currentTime; if (t - Snd.lastTick < 0.025) return; Snd.lastTick = t; tone('square', 988, 0, t, 0.05, 0.08); tone('square', 1319, 0, t + 0.04, 0.09, 0.08); },
  wave() { const t = Snd.ctx.currentTime; const n = [69, 72, 76, 81]; for (let i = 0; i < 4; i++) tone('square', mtof(n[i]), 0, t + i * 0.09, 0.2, 0.12); },
  card() { const t = Snd.ctx.currentTime; tone('triangle', 660, 990, t, 0.12, 0.2); },
  dash() { const t = Snd.ctx.currentTime; noiseHit(t, 0.16, 0.25, 'bandpass', 800, 3500); },
  absorb() { const t = Snd.ctx.currentTime; tone('sine', 300, 1200, t, 0.5, 0.18); tone('square', 600, 2400, t + 0.1, 0.4, 0.06); },
  variant() { const t = Snd.ctx.currentTime; tone('square', 1568, 0, t, 0.08, 0.1); tone('square', 2093, 0, t + 0.08, 0.15, 0.1); },
  buff() { const t = Snd.ctx.currentTime; tone('triangle', 440, 880, t, 0.15, 0.16); },
  nova() { const t = Snd.ctx.currentTime; noiseHit(t, 0.35, 0.3, 'lowpass', 4000, 150); tone('sine', 160, 40, t, 0.35, 0.25); },
  heart() { const t = Snd.ctx.currentTime; tone('sine', 70, 45, t, 0.12, 0.3); tone('sine', 65, 40, t + 0.16, 0.14, 0.24); },
  fate() { const t = Snd.ctx.currentTime; noiseHit(t, 0.5, 0.35, 'highpass', 2000, 9000); tone('triangle', 1760, 220, t, 0.8, 0.2); },
  buy() { const t = Snd.ctx.currentTime; tone('square', 784, 0, t, 0.06, 0.1); tone('square', 1175, 0, t + 0.06, 0.06, 0.1); tone('square', 1568, 0, t + 0.12, 0.12, 0.1); },
  miss() { const t = Snd.ctx.currentTime; tone('square', 220, 160, t, 0.15, 0.1); },
  boss() { const t = Snd.ctx.currentTime; tone('sawtooth', 55, 40, t, 0.9, 0.25); noiseHit(t, 0.9, 0.2, 'lowpass', 600, 80); },
  // R7: triple = low thud + a rising 3-note arpeggio in the symbol's key + its own colour
  thud() { const t = Snd.ctx.currentTime; tone('sine', 60, 38, t, 0.18, 0.5); noiseHit(t, 0.12, 0.3, 'lowpass', 900, 120); },
  tri0() { triArp(60, 'square'); const t = Snd.ctx.currentTime; noiseHit(t + 0.3, 0.4, 0.22, 'bandpass', 3000, 9000); },
  tri1() { triArp(55, 'square'); const t = Snd.ctx.currentTime; tone('triangle', 880, 440, t + 0.3, 0.5, 0.16); tone('square', 1320, 660, t + 0.32, 0.4, 0.06); },
  tri2() { triArp(57, 'sawtooth'); const t = Snd.ctx.currentTime; tone('sawtooth', 220, 110, t + 0.3, 0.6, 0.1); tone('sawtooth', 277, 138, t + 0.3, 0.6, 0.08); },
  tri3() { triArp(64, 'triangle'); const t = Snd.ctx.currentTime; for (let i = 0; i < 6; i++) tone('sine', mtof(88 + (i % 3) * 4), 0, t + 0.3 + i * 0.07, 0.3, 0.08); },
  tri4() { triArp(62, 'square'); const t = Snd.ctx.currentTime; for (let i = 0; i < 8; i++) { tone('square', 988 + i * 60, 0, t + 0.3 + i * 0.05, 0.05, 0.07); tone('square', 1319 + i * 60, 0, t + 0.33 + i * 0.05, 0.07, 0.06); } },
  tri5() { triArp(52, 'triangle'); const t = Snd.ctx.currentTime; tone('sine', 400, 60, t + 0.3, 0.8, 0.2); },
  land() { const t = Snd.ctx.currentTime; tone('triangle', 784, 523, t, 0.07, 0.1); },   // R25: the short landing for 일반 / 고급 reveals (0.07 s)
  ding() { const t = Snd.ctx.currentTime; tone('triangle', 1568, 0, t, 0.25, 0.12); },
  rare() { const t = Snd.ctx.currentTime; tone('triangle', 1175, 0, t, 0.2, 0.13); tone('triangle', 1568, 0, t + 0.09, 0.3, 0.13); },
  hero() { const t = Snd.ctx.currentTime; tone('sine', 110, 55, t, 0.3, 0.3); const n = [76, 79, 84]; for (let i = 0; i < 3; i++) tone('square', mtof(n[i]), 0, t + i * 0.08, 0.25, 0.12); },
  legend() { const t = Snd.ctx.currentTime; tone('sine', 98, 49, t, 0.4, 0.32); const n = [72, 76, 79, 84, 88]; for (let i = 0; i < 5; i++) tone('square', mtof(n[i]), 0, t + i * 0.07, 0.35, 0.12); tone('triangle', mtof(96), 0, t + 0.4, 0.8, 0.1); },
  myth() { const t = Snd.ctx.currentTime; tone('sawtooth', 65, 33, t, 0.8, 0.25); const n = [69, 73, 76, 81, 85, 88]; for (let i = 0; i < 6; i++) { tone('triangle', mtof(n[i]), 0, t + i * 0.09, 0.9, 0.09); tone('sine', mtof(n[i] + 12), 0, t + i * 0.09, 0.9, 0.05); } noiseHit(t + 0.5, 0.8, 0.15, 'bandpass', 2000, 8000); },
};
function triArp(root, type) {
  const t = Snd.ctx.currentTime;
  const n = [root + 12, root + 16, root + 19];
  for (let i = 0; i < 3; i++) tone(type, mtof(n[i]), 0, t + 0.08 + i * 0.07, 0.22, 0.14);
}
// absorb combo: one semitone higher per pickup (12 steps), then a shimmer
function sfxCombo(n) {
  if (!sndOk() || Snd.muted) return;
  const t = Snd.ctx.currentTime; if (t - Snd.lastTick < 0.03) return; Snd.lastTick = t;
  try {
    const k = Math.min(12, n - 1);
    tone('square', 988 * Math.pow(2, k / 12), 0, t, 0.05, 0.07);
    if (n === 13) { for (let i = 0; i < 4; i++) tone('triangle', 1976 * Math.pow(2, i / 12 * 4), 0, t + 0.04 + i * 0.04, 0.12, 0.06); }
  } catch (e) { /* ignore */ }
}
/* ---- R25: BGM duck — the half second of silence before a 희귀+ reveal ----
   duckStart(holdMs): BGM down to 10% of its base in 0.06 s (never 0), held for holdMs.
   duckRelease(): called in the same frame as the reveal sound; back to the base 0.2 in 0.15 s.
   Nested calls keep the longest hold. Safe muted / before the audio starts (only the logical state moves).
   duckGuard() (every frame) and duckReset() (pause, floor, death, hidden tab, run end) make sure it never stays low. */
const DUCK_BASE = 0.2, DUCK_LOW = 0.1, DUCK_IN = 0.06, DUCK_OUT = 0.15;
const DUCK = { on: false, until: 0, t0: 0, n: 0, log: [] };
function duckNow() { return performance.now(); }
function duckGain(v, sec) {
  const g = Snd.music; if (!g || !Snd.ctx) return;
  try {
    const t = Snd.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
    if (sec > 0) g.gain.linearRampToValueAtTime(v, t + sec); else g.gain.setValueAtTime(v, t);
  } catch (e) { /* ignore */ }
}
function duckStart(holdMs) {
  const now = duckNow(), end = now + Math.max(0, +holdMs || 0);
  if (DUCK.on) { if (end > DUCK.until) DUCK.until = end; return; }
  DUCK.on = true; DUCK.until = end; DUCK.t0 = now; DUCK.n++;
  DUCK.log.push({ t: now, ev: 'start', hold: holdMs | 0 }); if (DUCK.log.length > 60) DUCK.log.shift();
  duckGain(DUCK_BASE * DUCK_LOW, DUCK_IN);
}
function duckRelease() {
  if (!DUCK.on) return;
  DUCK.on = false;
  DUCK.log.push({ t: duckNow(), ev: 'release', held: Math.round(duckNow() - DUCK.t0) }); if (DUCK.log.length > 60) DUCK.log.shift();
  duckGain(DUCK_BASE, DUCK_OUT);
}
function duckReset() {
  if (DUCK.on) { DUCK.on = false; DUCK.log.push({ t: duckNow(), ev: 'reset' }); }
  duckGain(DUCK_BASE, 0);
}
// a hold that nobody released (the reveal was dropped) lets go 0.25 s after its hold
function duckGuard() { if (DUCK.on && duckNow() > DUCK.until + 250) duckRelease(); }
function duckLevel() { return DUCK.on ? DUCK_BASE * DUCK_LOW : DUCK_BASE; }
function sfx(name, p) { if (window.__snd) window.__snd.push({ n: name, t: performance.now(), p: p || 1 });   // R25 test log (off unless a test sets it); R29.5: p = pitch
  if (sndOk() && !Snd.muted) { try { SFX[name](p); } catch (e) { /* ignore */ } } }

/* ---- BGM: 16-step patterns, A minor, A/B sections; boss theme at 1.5x tempo ---- */
const _ = -1;
const MUS = {
  leadA: [69, _, 72, _, 76, _, 74, 72, 71, _, 72, 74, 76, _, _, _],
  leadA2: [69, _, 72, _, 76, _, 79, 77, 76, _, 74, _, 72, _, 71, _],
  leadB: [77, _, 76, 74, 72, _, 74, _, 76, _, 72, _, 69, _, 68, _],
  leadB2: [74, _, 72, 71, 69, _, 71, _, 72, _, 71, _, 68, _, 64, _],
  bassA: [45, _, 45, _, 45, _, 52, _, 41, _, 41, _, 43, _, 43, _],
  bassB: [38, _, 38, _, 41, _, 41, _, 40, _, 40, _, 44, _, 44, _],
  bossL: [69, 70, 69, _, 75, _, 74, _, 69, 70, 69, _, 77, 76, 75, _],
  bossL2: [81, _, 80, _, 77, _, 76, _, 75, _, 74, _, 70, _, 69, _],
  bossB: [33, _, 33, 45, 33, _, 34, 46, 33, _, 33, 45, 39, _, 38, _],
  kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  bkick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
};
function musicTick() {
  duckGuard();
  if (!sndOk() || !Snd.playing) return;
  const c = Snd.ctx;
  const bpm = Snd.boss ? 168 : 112;
  const sixteenth = 60 / bpm / 4;
  if (Snd.nextT < c.currentTime - 0.2) Snd.nextT = c.currentTime + 0.05; // resync after stall
  let guard = 0;
  while (Snd.nextT < c.currentTime + 0.12 && guard++ < 8) {
    const t = Snd.nextT, s = Snd.step, sec = Snd.bar & 3;
    let lead, bass, kick;
    if (Snd.boss) { lead = (sec & 1) ? MUS.bossL2 : MUS.bossL; bass = MUS.bossB; kick = MUS.bkick; }
    else {
      lead = sec === 0 ? MUS.leadA : sec === 1 ? MUS.leadA2 : sec === 2 ? MUS.leadB : MUS.leadB2;
      bass = sec < 2 ? MUS.bassA : MUS.bassB; kick = MUS.kick;
    }
    if (lead[s] > 0) tone('square', mtof(lead[s]), 0, t, sixteenth * 1.8, 0.11, Snd.music);
    if (bass[s] > 0) tone('triangle', mtof(bass[s]), 0, t, sixteenth * 1.9, 0.32, Snd.music);
    if (kick[s]) { tone('sine', 150, 40, t, 0.12, 0.45, Snd.music); }
    if (MUS.snare[s]) noiseHit(t, 0.1, 0.22, 'bandpass', 1800, 900, Snd.music);
    if (s & 1) noiseHit(t, 0.03, 0.08, 'highpass', 7000, 0, Snd.music);
    Snd.nextT += sixteenth;
    Snd.step = (s + 1) & 15;
    if (Snd.step === 0) Snd.bar++;
  }
}
function musicSet(playing, boss) {
  if (boss !== Snd.boss) { Snd.boss = boss; Snd.step = 0; Snd.bar = 0; }
  Snd.playing = playing;
}

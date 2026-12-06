/* ================================================================
   R9-A: transformation cut (1.8 s) — class change, fate blade tier 2..5, mythic fusion, reel awakening.
   0.00-0.25 blackout (the game runs at 0.3x for the whole cut)
   0.25-0.70 magic circle + lightning, the old silhouette trembles
   0.70      the old silhouette shatters into 12 shards
   1.00-1.80 a light pillar, the new silhouette rises inside it
   1.30-1.80 '이전 → 이후' comparison card (DOM)
   tap anywhere = skip. Afterwards a HUD badge for 3 s ("검기 +40% · 대상 2명").
   Blade / awakening are earned outside battle: they queue and play right after the next sortie starts.
   ================================================================ */
const TF_DUR = 1.8;   // canonical length; R25: real time is warped so the reveal (canonical 1.0) lands at the grade's REVEAL_T total
const TF = { on: false, t: 0, rt: 0, R: 1, P: 0.75, d: null, q: [], id: 0, n: 0, badge: '', badgeT: 0, bid: 0, shards: [], log: [] };
for (let i = 0; i < 12; i++) TF.shards.push({ x: 0, y: 0, vx: 0, vy: 0, w: 2, c: 0 });

function tfStart(d) {
  if (TF.on) { TF.q.push(d); return; }
  TF.on = true; TF.t = 0; TF.rt = 0; TF.d = d; TF.id++; TF.n++;
  TF.log.push(d.kind);
  // R25: one reveal per cut. Grade: blade = its new tier (2..5), mythic fusion 5, reel awakening 4, class change 3
  const g = tfGrade(d), rv = revealFx(g, 'tf_' + d.kind, { onReveal: function () { flash(C.CR, 0.25); } });
  TF.g = g; TF.R = rv.totalMs / 1000; TF.P = (rv.totalMs - rv.duckMs) / 1000;
  flash(C.K, 0.1); if (TF.P >= 1.1) sfx('evolve');   // the 1.1 s build-up only where it ends before the silence
  if (typeof aiEmit === 'function') aiEmit('transform', { kind: d.kind, title: d.title });
}
function tfGrade(d) { return d.kind === 'blade' ? clamp(d.t1 | 0, 2, 5) : d.kind === 'mythic' ? 5 : d.kind === 'wake' ? 4 : 3; }
// real seconds -> canonical cut time: [0, P] -> [0, 0.75] (circle, lightning, shatter), [P, R] -> [0.75, 1.0] (silence), then 1:1
function tfWarp(rt) {
  const P = TF.P, R = TF.R;
  if (rt < P) return rt / P * 0.75;
  if (rt < R) return 0.75 + (rt - P) / Math.max(0.001, R - P) * 0.25;
  return 1.0 + (rt - R);
}
function tfCenter(out) {
  out[0] = BVIEW.on ? BVIEW.bx + BVIEW.bw / 2 : VW / 2;
  out[1] = BVIEW.on ? BVIEW.by + BVIEW.bh * 0.42 : VH * 0.4;
  return out;
}
const _tfc = [0, 0];
function tfUpdate(rdt) {
  if (TF.badgeT > 0) TF.badgeT -= rdt;
  if (!TF.on) {
    if (TF.q.length && G.state === ST_RUN && !TUT.on && G.ct > 0.6 && H.st !== H_DEAD) tfStart(TF.q.shift());
    return;
  }
  const t0 = TF.t; TF.rt += rdt; TF.t = tfWarp(TF.rt);
  tfCenter(_tfc);
  if (t0 < 0.25 && TF.t >= 0.25) { shake(0.25); sfx('nova'); }
  if (t0 < 0.7 && TF.t >= 0.7) {                     // shatter
    sfx('thud'); shake(0.4);
    for (let i = 0; i < 12; i++) {
      const s = TF.shards[i], a = i / 12 * 6.283 + rnd(-0.2, 0.2), sp = rnd(70, 130);
      s.x = _tfc[0] + rnd(-6, 6); s.y = _tfc[1] - 4 + rnd(-14, 10); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp - 40; s.w = 2 + (i % 3); s.c = i & 1 ? C.CR : TF.d.col;
    }
  }
  // canonical 1.0 = the reveal: its sound and flash come from revealFx in this same frame
  if (TF.t > 0.7) for (let i = 0; i < 12; i++) { const s = TF.shards[i]; s.x += s.vx * rdt; s.y += s.vy * rdt; s.vy += 160 * rdt; s.vx *= 0.97; }
  if (TF.t >= TF_DUR) tfEnd();
}
function tfEnd() {
  const d = TF.d; if (!d) return;
  revNow('tf_');   // R25: a skipped cut reveals at once
  TF.on = false; TF.d = null;
  TF.badge = d.badge; TF.badgeT = 3; TF.bid++;
  if (d.done) d.done();
}
function tfSkip() { if (TF.on && TF.t > 0.12) { tfEnd(); return true; } return false; }
function tfSlow() { return TF.on && G.state === ST_RUN; }
function tfReset() { TF.on = false; TF.d = null; TF.q.length = 0; TF.badgeT = 0; }

/* ---------------- what each transformation shows ---------------- */
function pctUp(a, b) { return Math.round((b / a - 1) * 100); }
function tfEvolve(oldCls, newCls, done) {
  const B = BLADE[bladeT()], bo = CLASS_BONUS[oldCls] || [0, 0], bn = CLASS_BONUS[newCls] || [0, 0];
  const r0 = B.range + bo[1], r1 = B.range + bn[1], a0 = B.arc + bo[0], a1 = B.arc + bn[0];
  const L = CLASS_LINES[newCls] || ['', '', ''];
  return {
    kind: 'evolve', title: '전직 · ' + CLASSES[newCls].title, col: C.YL, oldCls: oldCls, newCls: newCls,
    rows: [['직업', CLASSES[oldCls].title, CLASSES[newCls].title], ['검기 길이', r0, r1], ['참격 각도', a0 + '°', a1 + '°'], ['대상 수', B.hits + '명', B.hits + '명']],
    line: '새 효과 · ' + L[0] + ' · ' + L[1],
    badge: (r1 !== r0 ? '검기 ' + (r1 > r0 ? '+' : '') + pctUp(r0, r1) + '% · ' : '') + '참격 ' + a1 + '° · ' + L[0], done: done,
  };
}
function tfBlade(t0, t1) {
  const A = BLADE[t0], B = BLADE[t1];
  return {
    kind: 'blade', title: '운명검 ' + t1 + '단계', col: B.col, oldCls: H.cls, newCls: H.cls, t0: t0, t1: t1,
    rows: [['단계', t0 + '단계', t1 + '단계'], ['검기 길이', A.range, B.range], ['대상 수', A.hits + '명', B.hits + '명'], ['검기 발사', A.proj + '개', B.proj + '개']],
    line: '새 효과 · ' + B.d,
    badge: '검기 +' + pctUp(A.range, B.range) + '% · 대상 ' + B.hits + '명',
  };
}
function tfMythic(m) {
  return {
    kind: 'mythic', title: '신화 융합 · ' + m.n, col: m.col, oldCls: H.cls, newCls: H.cls,
    rows: [['힘', '오라 · 트리플', m.n], ['받는 피해', '보통', m.id === 'aegis' ? '-30%' : '보통']],
    line: '새 효과 · ' + m.d,
    badge: m.n + ' · ' + m.d,
  };
}
function tfWake(lv) {
  return {
    kind: 'wake', title: '릴 각성 ' + lv, col: C.V2, oldCls: H.cls, newCls: H.cls,
    rows: [['릴 효과', '+' + (lv - 1) * 10 + '%', '+' + lv * 10 + '%'], ['각성', (lv - 1) + '단계', lv + '단계']],
    line: '새 효과 · 모든 릴 효과 ' + lv * 10 + '% 증가',
    badge: '릴 효과 +' + lv * 10 + '% · 각성 ' + lv + '단계',
  };
}
function wakeLv() { return (MS.unl.wake1 ? 1 : 0) + (MS.unl.wake2 ? 1 : 0); }
function wakeMul() { return 1 + 0.1 * wakeLv(); }
// called at the start of every sortie: blade tiers bought / awakenings earned since the last cut play now
function tfQueueMeta() {
  TF.q.length = 0;
  if (!MS.tfSeen) { MS.tfSeen = { blade: bladeT(), wake: wakeLv() }; saveMeta(); return; }
  const t = bladeT(), w = wakeLv();
  if (t > MS.tfSeen.blade) TF.q.push(tfBlade(Math.max(1, MS.tfSeen.blade), t));
  if (w > MS.tfSeen.wake) TF.q.push(tfWake(w));
  if (t !== MS.tfSeen.blade || w !== MS.tfSeen.wake) { MS.tfSeen.blade = t; MS.tfSeen.wake = w; saveMeta(); }
}

/* ---------------- canvas part ---------------- */
function sprScaledW(m, fi, x, y, sc) {
  if (!m) return;
  const f = m.frames[fi] || m.frames[0];
  v.drawImage(flashSheet, f[0], f[1], f[2], f[3], Math.round(x - m.anchor[0] * sc), Math.round(y - m.anchor[1] * sc), f[2] * sc, f[3] * sc);
}
function drawTf() {
  if (!TF.on) return;
  const d = TF.d, t = TF.t, c = tfCenter(_tfc), cx = c[0], cy = c[1], fy = cy + 22;
  v.globalAlpha = Math.min(1, t / 0.25) * 0.84; rectP(0, 0, VW, VH, C.K); v.globalAlpha = 1;
  if (t >= 0.25) { // magic circle
    const k = Math.min(1, (t - 0.25) / 0.3), r = 10 + 26 * k;
    ringP(cx, fy, r, d.col, 1, t * 90, false); ringP(cx, fy, r - 5, C.CR, 2, -t * 140, false); ringP(cx, fy, r * 0.55, d.col, 3, t * 200, false);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + t * 2; rectP(cx + Math.cos(a) * r * 0.8 - 1, fy + Math.sin(a) * r * 0.32 - 1, 2, 2, C.CR); }
  }
  if (t >= 0.25 && t < 1.05 && (((t * 30) | 0) % 3) !== 0) { // lightning
    for (let b = 0; b < 2; b++) {
      let x = cx + rnd(-50, 50), y = BVIEW.on ? BVIEW.by : 0;
      while (y < cy - 6) { const nx = x + rnd(-8, 8) + (cx - x) * 0.18, ny = y + rnd(8, 16); lineP(x, y, nx, ny, b ? d.col : C.CR, false); x = nx; y = ny; }
    }
  }
  const om = HM[d.oldCls] ? HM[d.oldCls].idle : null, nm = HM[d.newCls] ? HM[d.newCls].attack : null;
  if (t >= 0.25 && t < 0.7) { const j = (t - 0.25) / 0.45; sprScaledW(om, 0, cx + rnd(-j, j) * 2, cy + 18, 3); }
  if (t >= 0.7 && t < 1.4) { v.globalAlpha = Math.max(0, 1 - (t - 0.7) / 0.7); for (let i = 0; i < 12; i++) { const s = TF.shards[i]; rectP(s.x, s.y, s.w, s.w, s.c); } v.globalAlpha = 1; }
  if (t >= 1.0) { // light pillar + the new silhouette rising
    const k = Math.min(1, (t - 1.0) / 0.25), w = Math.round(4 + 14 * k), top = BVIEW.on ? BVIEW.by : 0;
    v.globalAlpha = 0.35; rectP(cx - w, top, w * 2, fy - top, d.col); v.globalAlpha = 0.8; rectP(cx - (w >> 2) - 1, top, (w >> 1) + 2, fy - top, C.CR); v.globalAlpha = 1;
    const e = Math.min(1, (t - 1.0) / 0.35), yy = cy + 18 + (1 - e) * (1 - e) * 22;
    if (t < 1.12) sprScaledW(nm, 0, cx, yy, 3); else sprScaled(nm, nm ? animFrame(nm, t - 1.12) : 0, cx, yy, 3);
    for (let i = 0; i < 5; i++) rectP(cx + rnd(-w - 6, w + 6), yy - ((t * 120 + i * 23) % 70), 1, 2, i & 1 ? d.col : C.CR);
  }
}

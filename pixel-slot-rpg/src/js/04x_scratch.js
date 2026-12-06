/* ================================================================
   R26: the scratch card — the player holds the speed of a 희귀+ reveal (spoils, chests, the forge chest, the event wheel).
   [trigger] → the table's silence (unchanged) → the card rises (0.12 s) + duckRelease → scratch to 100% → reveal sound + onReveal.
   The wait until the card is REVEAL_T's; the card itself never adds a wait: a tap opens it, 5 s alone opens it.
   Physics (visible track 150 px, per frame):
     progress 0 → 0.55: 0.55 × finger travel; 0.55 → 0.68: 0.42 × (a short resistance); 0.68: held for 8 px of travel (the detent),
     then a 0.05 s low click and past 0.70 the game finishes it: 0.18 s to 1.03, 0.07 s back to 1.00. Reveal at 0.97.
     Let go before 0.70: back to 0 in 0.18 s (nothing revealed, try again).
   While the card is up: world time ×0.15, the hero cannot be hurt. Back to ×1 at the reveal, the auto open or any run end.
   Real input (pointerdown/move/up on the card) and the test hooks (__ff.scr) call the same functions.
   ================================================================ */
const SCR_KINDS = { loot: 1, chest: 1, wchest: 1, fchest: 1, event: 1 };
const SCR_TRACK = 150, SCR_K1 = 0.55, SCR_P1 = 0.55, SCR_K2 = 0.42, SCR_P2 = 0.68, SCR_HOLD = 8, SCR_GO = 0.70;
const SCR_D1 = SCR_P1 * SCR_TRACK / SCR_K1;                          // 150 px of finger: progress 0.55
const SCR_D2 = SCR_D1 + (SCR_P2 - SCR_P1) * SCR_TRACK / SCR_K2;      // ~196 px: progress 0.68
const SCR_D3 = SCR_D2 + SCR_HOLD;                                    // ~204 px: the detent gives
const SCR_AUTO = 0.18, SCR_SETTLE = 0.07, SCR_OVER = 1.03, SCR_SHOW = 0.97, SCR_BACK = 0.18;
const SCR_TAP_PX = 8, SCR_TAP_MS = 220, SCR_HINT0 = 1.0, SCR_HINT1 = 3.0, SCR_IDLE_OPEN = 5.0, SCR_RISE = 0.12, SCR_SLOW = 0.15;
const SCR = { up: false, r: null, q: [], p: 0, ph: '', d: 0, dmax: 0, down: false, downT: 0, downX: 0, moved: 0, idle: 0, anim: 0, a0: 0, res: '', revealed: false, closeT: 0, upT: 0, upAt: 0, rise: 0, held: false, off: false, el: null, n: 0 };
if (typeof window !== 'undefined') window.__scr = window.__scr || [];
function scrWanted(kind, g) { return !SCR.off && !!SCR_KINDS[kind] && g >= 2; }
function scrSlow() { return SCR.up && !SCR.revealed; }
// finger travel (px, to the right) -> progress while following
function scrMap(d) {
  if (d <= SCR_D1) return d * SCR_K1 / SCR_TRACK;
  if (d <= SCR_D2) return SCR_P1 + (d - SCR_D1) * SCR_K2 / SCR_TRACK;
  return SCR_P2;
}
function scrStats() { if (!G.stats.scr) G.stats.scr = { n: 0, drag: 0, tap: 0, auto: 0, maxMs: 0 }; return G.stats.scr; }
function scrEnqueue(r) { if (SCR.up) SCR.q.push(r); else scrShow(r); }
function scrShow(r) {
  SCR.up = true; SCR.r = r; SCR.p = 0; SCR.ph = 'follow'; SCR.d = 0; SCR.dmax = 0; SCR.down = false; SCR.moved = 0; SCR.idle = 0;
  SCR.anim = 0; SCR.res = ''; SCR.revealed = false; SCR.closeT = 0; SCR.upAt = performance.now(); SCR.rise = 0; SCR.held = false; SCR.n++;
  scrStats().n++;
  scrBuild(r);
}
function scrDown(x) {
  if (!SCR.up || SCR.revealed || SCR.ph === 'auto' || SCR.ph === 'settled') return false;
  SCR.down = true; SCR.downT = performance.now(); SCR.downX = +x || 0; SCR.d = 0; SCR.moved = 0;   // the 5 s clock only stops for a finger that really pushes the cover
  if (SCR.ph === 'spring') { SCR.ph = 'follow'; }
  return true;
}
function scrMove(x) {
  if (!SCR.down || SCR.ph !== 'follow') return false;
  const dx = (+x || 0) - SCR.downX;
  SCR.moved = Math.max(SCR.moved, Math.abs(dx)); SCR.d = Math.max(0, dx); SCR.dmax = Math.max(SCR.dmax, SCR.d); if (SCR.d > 0) SCR.idle = 0;
  if (SCR.d >= SCR_D3) { SCR.p = SCR_GO; scrGo('drag'); sfx('detent'); return true; }
  SCR.held = SCR.d >= SCR_D2;
  SCR.p = scrMap(SCR.d);
  return true;
}
function scrUp() {
  if (!SCR.down) return false;
  SCR.down = false;
  const ms = performance.now() - SCR.downT;
  if (SCR.ph !== 'follow') return true;
  if (SCR.moved < SCR_TAP_PX && ms < SCR_TAP_MS) { SCR.p = 1; SCR.ph = 'settled'; scrReveal('tap'); return true; }
  if (SCR.p > 0) { SCR.ph = 'spring'; SCR.a0 = SCR.p; SCR.anim = 0; }
  SCR.held = false;
  return true;
}
function scrGo(res) { SCR.ph = 'auto'; SCR.a0 = SCR.p; SCR.anim = 0; SCR.res = res; SCR.down = false; SCR.held = false; }
function scrTick(rdt) {
  if (!SCR.up) return;
  SCR.rise = Math.min(1, SCR.rise + rdt / SCR_RISE);
  if (SCR.revealed) {
    if (SCR.ph === 'auto') scrAnim(rdt);
    SCR.closeT -= rdt;
    if (SCR.closeT <= 0) { scrHide(); const nx = SCR.q.shift(); if (nx) scrShow(nx); return; }
    scrPaint(); return;
  }
  if (!(SCR.down && SCR.d > 0)) SCR.idle += rdt;   // swipes that do not push the cover (other directions, dash flicks) never hold the card up past 5 s
  if (SCR.ph === 'follow' && SCR.idle >= SCR_IDLE_OPEN) scrGo('auto');
  if (SCR.ph === 'spring') {
    SCR.anim += rdt;
    SCR.p = SCR.anim >= SCR_BACK ? 0 : SCR.a0 * (1 - SCR.anim / SCR_BACK);
    if (SCR.anim >= SCR_BACK) SCR.ph = 'follow';
    if (SCR.idle >= SCR_IDLE_OPEN) scrGo('auto');
  }
  if (SCR.ph === 'auto') scrAnim(rdt);
  scrPaint();
}
function scrAnim(rdt) {
  SCR.anim += rdt;
  const a = SCR.anim;
  if (a < SCR_AUTO) { const u = a / SCR_AUTO, e = 1 - (1 - u) * (1 - u); SCR.p = SCR.a0 + (SCR_OVER - SCR.a0) * e; }
  else if (a < SCR_AUTO + SCR_SETTLE) SCR.p = SCR_OVER - (SCR_OVER - 1) * (a - SCR_AUTO) / SCR_SETTLE;
  else { SCR.p = 1; SCR.ph = 'settled'; }
  if (!SCR.revealed && SCR.p >= SCR_SHOW) scrReveal(SCR.res || 'drag');
}
// the reveal: sound + onReveal in this frame (through revealFx's own fire), world back to x1
function scrReveal(res) {
  if (SCR.revealed || !SCR.r) return;
  SCR.revealed = true; SCR.closeT = 0.7;
  const r = SCR.r, ms = Math.round(performance.now() - SCR.upAt);
  REV.q = REV.q.filter(function (x) { return x !== r; });
  revFire(r, false);
  const S = scrStats(); S[res] = (S[res] | 0) + 1; S.maxMs = Math.max(S.maxMs, ms);
  window.__scr.push({ t: Math.round(performance.now()), id: r.id, kind: r.kind, grade: r.g, ms: ms, dist: Math.round(SCR.dmax), res: res, prog: +SCR.p.toFixed(3) });
  if (window.__scr.length > 400) window.__scr.shift();
  scrPaint();
}
// pause / death / floor / run end: the card closes at once (the reveal itself is done quietly by revFlush)
function scrCloseAll() { SCR.q.length = 0; scrHide(); }
function scrHide() { SCR.up = false; SCR.r = null; SCR.down = false; SCR.revealed = false; if (SCR.el) SCR.el.classList.remove('on'); }

/* ---------------- the card (DOM) ---------------- */
function scrEl() {
  if (SCR.el) return SCR.el;
  const el = document.getElementById('scr'); if (!el) return null;
  SCR.el = el;
  const card = el.querySelector('.sc');
  card.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); try { card.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } scrDown(e.clientX); });
  card.addEventListener('pointermove', function (e) { e.preventDefault(); e.stopPropagation(); scrMove(e.clientX); });
  card.addEventListener('pointerup', function (e) { e.preventDefault(); e.stopPropagation(); scrUp(); });
  card.addEventListener('pointercancel', function (e) { e.stopPropagation(); scrUp(); });
  card.addEventListener('click', function (e) { e.stopPropagation(); });
  return el;
}
function scrBuild(r) {
  const el = scrEl(); if (!el) return;
  const c = r.o.card || {}, g = r.g, ico = c.ico && META[c.ico] ? c.ico : 'icon_gem';
  const card = el.querySelector('.sc');
  card.style.borderColor = GRADES[g].css;
  card.querySelector('.sil').innerHTML = sp(ico, 6);
  card.querySelector('.edg').innerHTML = sp(ico, 6);
  card.querySelector('.res').innerHTML = '';
  card.classList.remove('rv');
  el.classList.add('on');
  scrPaint();
}
function scrPaint() {
  const el = SCR.el; if (!el || !SCR.up) return;
  const card = el.querySelector('.sc');
  const y = Math.round((1 - SCR.rise) * 18);
  card.style.transform = 'translateY(' + y + 'px)';
  card.style.opacity = String(0.4 + 0.6 * SCR.rise);
  card.querySelector('.cov').style.transform = 'translateX(' + Math.round(Math.min(SCR.p, 1.03) * SCR_TRACK) + 'px)';
  card.querySelector('.cov').style.opacity = SCR.revealed ? '0' : '1';
  const hint = card.querySelector('.hnt');
  const showH = !SCR.revealed && SCR.idle >= SCR_HINT0 && SCR.idle < SCR_HINT1 && !SCR.down;
  hint.style.opacity = showH ? '1' : '0';
  hint.classList.toggle('pl', showH && (Math.floor((SCR.idle - SCR_HINT0) / 0.25) & 1) === 1);
  if (SCR.revealed && !card.classList.contains('rv')) {
    const c = SCR.r ? (SCR.r.o.card || {}) : {};
    card.classList.add('rv');
    card.querySelector('.res').innerHTML = '<div class="rn" style="color:' + GRADES[SCR.r ? SCR.r.g : 2].css + '">' + (c.n || GRADES[SCR.r ? SCR.r.g : 2].n) + '</div>' + (c.e ? '<div class="re">' + c.e + '</div>' : '');
  }
}
function scrState() {
  return { up: SCR.up, p: +SCR.p.toFixed(4), px: +(SCR.p * SCR_TRACK).toFixed(2), ph: SCR.ph, d: SCR.d, held: SCR.held, revealed: SCR.revealed, idle: +SCR.idle.toFixed(2), kind: SCR.r ? SCR.r.kind : '', grade: SCR.r ? SCR.r.g : -1, ts: scrSlow() ? SCR_SLOW : 1, q: SCR.q.length, hint: !!(SCR.el && SCR.el.querySelector('.hnt').style.opacity === '1') };
}

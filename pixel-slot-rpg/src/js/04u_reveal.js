/* ================================================================
   R25: honest reveals. Every reward reveal goes through revealFx(grade, kind, opts).
   One table (REVEAL_T): the longer a reveal takes, the rarer it really is.
     duck  = ms of silence (BGM ducked) right before the reveal
     total = ms from the trigger to the moment the result is on screen
   Order per reveal: [trigger] … [duckStart] → silence → [reveal sound + onReveal + duckRelease] in one frame.
   Timers run on real time (they ignore slow motion), ticked at the top of update().
   ================================================================ */
const REVEAL_T = [
  { n: '일반', duck: 0, total: 100, max: 150, snd: 'land' },
  { n: '고급', duck: 0, total: 200, max: 250, snd: 'land' },
  { n: '희귀', duck: 300, total: 700, min: 600, max: 800, snd: 'rare' },
  { n: '영웅', duck: 350, total: 1100, min: 1000, max: 1200, snd: 'hero' },
  { n: '전설', duck: 400, total: 1500, min: 1400, max: 1600, snd: 'legend' },
  { n: '신화', duck: 500, total: 1900, min: 1800, max: 2000, snd: 'myth' },
];
const REV = { q: [], gen: 0, id: 0, batch: null, rides: 0 };
if (typeof window !== 'undefined') window.__rv = window.__rv || [];
function revT(g) { return REVEAL_T[clamp(g | 0, 0, 5)]; }
// R28.1: one silence at a time. A reveal that arrives while a silence holds rides along:
// it runs its own length, starts no silence of its own and pays out quietly.
function revSilent() { return DUCK.on || REV.q.some(function (r) { return r.ducked; }); }
// opts: { snd: name | [names] | '' (silent), onReveal: fn, quiet: bool }
function revealFx(grade, kind, opts) {
  const g = clamp(grade | 0, 0, 5), T = REVEAL_T[g], o = opts || {};
  const now = performance.now();
  const r = { id: ++REV.id, gen: REV.gen, g: g, kind: kind || '', left: T.total / 1000, duckAt: T.duck ? (T.total - T.duck) / 1000 : -1, ducked: false, o: o, t0: now, d0: 0, tl: now };
  r.ride = revSilent();
  if (r.ride) REV.rides++;
  const rec = { t: Math.round(now), kind: r.kind, grade: g, duckMs: T.duck, totalMs: T.total, resultMs: 0, presenter: 'timer', ride: r.ride, id: r.id, act: null };
  r.rec = rec;
  window.__rv.push(rec); if (window.__rv.length > 400) window.__rv.shift();
  REV.q.push(r);
  if (r.duckAt === 0) revDuck(r);
  return { duckMs: T.duck, totalMs: T.total };
}
function revDuck(r) {
  if (r.ride || revSilent()) { r.ride = true; r.rec.ride = true; return; }   // R28.1: never a second silence on top of one
  r.ducked = true; r.d0 = performance.now(); duckStart(REVEAL_T[r.g].duck);
}
// R28.1: the reveal sounds of one frame -> only the highest grade's plays
function revSound(r) {
  const T = REVEAL_T[r.g], o = r.o, s = o.snd === undefined ? T.snd : o.snd;
  if (!s || (Array.isArray(s) && !s.length)) return;
  if (REV.batch) { if (!REV.batch.best || r.g > REV.batch.best.g) REV.batch.best = { g: r.g, s: s }; REV.batch.n++; return; }
  if (Array.isArray(s)) for (const n of s) sfx(n); else sfx(s);
}
function revBatchStart() { REV.batch = { best: null, n: 0 }; }
function revBatchEnd() {
  const b = REV.batch; REV.batch = null;
  if (!b || !b.best) return;
  if (Array.isArray(b.best.s)) for (const n of b.best.s) sfx(n); else sfx(b.best.s);
  if (typeof window !== 'undefined') { window.__rvSnd = window.__rvSnd || []; window.__rvSnd.push({ g: b.best.g, n: b.n, t: Math.round(performance.now()) }); if (window.__rvSnd.length > 200) window.__rvSnd.shift(); }
}
function revFire(r, quiet) {
  const o = r.o, now = performance.now();
  const q = !!quiet || !!o.quiet || !!r.ride;
  if (!q) revSound(r);
  if (o.onReveal) { try { o.onReveal(); } catch (e) { if (typeof console !== 'undefined') console.error(e); } }
  r.done = true;
  if (r.ducked) duckRelease();
  r.rec.resultMs = Math.round(now - r.t0);
  r.rec.act = { total: Math.round(now - r.t0), duck: r.ducked ? Math.round(now - r.d0) : 0, quiet: q };
}
function revTick(rdt) {
  if (!REV.q.length) return;
  revBatchStart();
  const now = performance.now();
  for (let i = 0; i < REV.q.length; i++) {
    const r = REV.q[i];
    if (r.gen !== REV.gen) { r.done = true; continue; }
    if (r.done) continue;
    // R28.1: a reveal triggered mid-frame counts only the time since its trigger (not the whole frame before it)
    r.left -= r.tl ? Math.min(rdt, Math.max(0, (now - r.tl) / 1000)) : rdt; r.tl = 0;
    if (!r.ducked && !r.ride && r.duckAt >= 0 && REVEAL_T[r.g].total / 1000 - r.left >= r.duckAt - 1e-6) revDuck(r);
    if (r.left <= 1e-6) revFire(r, false);
  }
  revBatchEnd();
  REV.q = REV.q.filter(function (r) { return !r.done; });
  if (!REV.q.some(function (r) { return r.ducked; }) && DUCK.on) duckRelease();
}
// pause / hidden tab / floor change / death: every pending reveal happens now, without its sound; the BGM goes back up
function revFlush() {
  const q = REV.q; REV.q = [];
  for (const r of q) if (r.gen === REV.gen) revFire(r, true);
  duckReset();
}
// a run ends or a new one starts: pending reveals belong to a world that is gone
function revCancel() { REV.q = []; REV.gen++; duckReset(); }
// a skipped cut: its reveal happens now, with its sound (the silence, if any, ends with it)
function revNow(prefix) {
  const keep = [], now = [];
  for (const r of REV.q) (r.gen === REV.gen && r.kind.indexOf(prefix) === 0 ? now : keep).push(r);
  REV.q = keep;
  revBatchStart();
  for (const r of now) revFire(r, false);
  revBatchEnd();
  if (!REV.q.some(function (r) { return r.ducked; })) duckRelease();
}
function revBusy(kind) { return REV.q.some(function (r) { return !kind || r.kind === kind; }); }

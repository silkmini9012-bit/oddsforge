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
const REV = { q: [], gen: 0, id: 0 };
if (typeof window !== 'undefined') window.__rv = window.__rv || [];
function revT(g) { return REVEAL_T[clamp(g | 0, 0, 5)]; }
// opts: { snd: name | [names] | '' (silent), onReveal: fn, quiet: bool }
function revealFx(grade, kind, opts) {
  const g = clamp(grade | 0, 0, 5), T = REVEAL_T[g], o = opts || {};
  const now = performance.now();
  const r = { id: ++REV.id, gen: REV.gen, g: g, kind: kind || '', left: T.total / 1000, duckAt: T.duck ? (T.total - T.duck) / 1000 : -1, ducked: false, o: o, t0: now, d0: 0 };
  r.scr = scrWanted(r.kind, g) && !o.noScratch;   // R26: 희귀+ spoils / chests / the wheel open by the player's hand
  const rec = { t: Math.round(now), kind: r.kind, grade: g, duckMs: T.duck, totalMs: T.total, resultMs: 0, presenter: r.scr ? 'scratch' : 'timer', id: r.id, act: null };
  r.rec = rec;
  window.__rv.push(rec); if (window.__rv.length > 400) window.__rv.shift();
  REV.q.push(r);
  if (r.duckAt === 0) revDuck(r);
  return { duckMs: T.duck, totalMs: T.total };
}
function revDuck(r) { r.ducked = true; r.d0 = performance.now(); duckStart(REVEAL_T[r.g].duck); }
function revFire(r, quiet) {
  const T = REVEAL_T[r.g], o = r.o, now = performance.now();
  if (!quiet && !o.quiet) {
    const s = o.snd === undefined ? T.snd : o.snd;
    if (s) { if (Array.isArray(s)) for (const n of s) sfx(n); else sfx(s); }
  }
  if (o.onReveal) { try { o.onReveal(); } catch (e) { if (typeof console !== 'undefined') console.error(e); } }
  r.done = true;
  if (r.cardAt) { r.rec.resultMs = Math.round(now - r.cardAt); r.rec.act.quiet = !!quiet; return; }   // R26: totalMs stays trigger -> card
  if (r.ducked) duckRelease();
  r.rec.act = { total: Math.round(now - r.t0), duck: r.ducked ? Math.round(now - r.d0) : 0, quiet: !!quiet };
}
// R26: the silence ends with the card rising (the result waits for the player's hand)
function revCard(r) {
  const now = performance.now();
  r.awaiting = true; r.cardAt = now;
  r.rec.act = { total: Math.round(now - r.t0), duck: r.ducked ? Math.round(now - r.d0) : 0, quiet: false };
  if (r.ducked) { r.ducked = false; duckRelease(); }
  scrEnqueue(r);
}
function revTick(rdt) {
  if (!REV.q.length) return;
  for (let i = 0; i < REV.q.length; i++) {
    const r = REV.q[i];
    if (r.gen !== REV.gen) { r.done = true; continue; }
    if (r.awaiting) continue;
    r.left -= rdt;
    if (!r.ducked && r.duckAt >= 0 && REVEAL_T[r.g].total / 1000 - r.left >= r.duckAt - 1e-6) revDuck(r);
    if (r.left <= 1e-6) { if (r.scr) revCard(r); else { r.done = true; revFire(r, false); } }
  }
  REV.q = REV.q.filter(function (r) { return !r.done; });
  if (!REV.q.some(function (r) { return r.ducked; }) && DUCK.on) duckRelease();
}
// pause / hidden tab / floor change / death: every pending reveal happens now, without its sound; the BGM goes back up
function revFlush() {
  const q = REV.q; REV.q = [];
  for (const r of q) if (r.gen === REV.gen) revFire(r, true);
  scrCloseAll();   // R26: a card up is opened quietly and closed
  duckReset();
}
// a run ends or a new one starts: pending reveals belong to a world that is gone
function revCancel() { REV.q = []; REV.gen++; scrCloseAll(); duckReset(); }
// a skipped cut: its reveal happens now, with its sound (the silence, if any, ends with it)
function revNow(prefix) {
  const keep = [], now = [];
  for (const r of REV.q) (r.gen === REV.gen && r.kind.indexOf(prefix) === 0 ? now : keep).push(r);
  REV.q = keep;
  for (const r of now) revFire(r, false);
  if (!REV.q.some(function (r) { return r.ducked; })) duckRelease();
}
function revBusy(kind) { return REV.q.some(function (r) { return !kind || r.kind === kind; }); }

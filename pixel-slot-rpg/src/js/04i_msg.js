/* ================================================================
   R10-1: ONE message channel. A player reads one thing at a time.
   banner / toast / companion bubble all go through this queue:
   - one message on screen at a time (toast and bubble stay 2.4 s), 0.35 s gap between them
   - at most 3 ordinary messages per 10 s (flavor only when fewer than 2); priority 3 (wave, boss, death) skips that limit
   - priority 4 = direct answer to the player's own tap: replaces whatever is showing, right now
   - stale low-priority lines are dropped instead of piling up (flavor 3 s, normal 7 s)
   - nothing is shown while the tutorial box, a hint or an explanation card is up
   Outside a battle (forge, title) everything shows immediately.
   ================================================================ */
const MSG = { q: [], cur: null, hist: [], gap: 0, shown: 0, dropped: 0 };
const MSG_GAP = 0.35, MSG_TOAST = 2.4, MSG_PER10 = 3;
function msgLive() { return G.state === ST_RUN || G.state === ST_EVENT || G.state === ST_EVOLVE; }
function msgReset() { MSG.q.length = 0; MSG.cur = null; MSG.hist.length = 0; MSG.gap = 0; }
function msgBusy() { return !!MSG.cur || !!HINT.cur || (TUT.on && G.state === ST_RUN) || !!EXPL.cur || !!ASK.cur; }   // R21b: the gear pill no longer holds the channel   // R10-3: the keeper's question holds the channel too
function msgPush(kind, prio, d) {
  const key = kind + '|' + d.s + '|' + (d.sub || '');
  if (G.state === ST_CLASS) { if (!MSG.q.some(function (m) { return m.key === key; })) MSG.q.push({ kind: kind, prio: prio, d: d, key: key, age: 0 }); return; }   // R27-5: nothing over the class cards; it waits for the pick
  if (!msgLive()) { msgShow({ kind: kind, prio: prio, d: d, key: key }); return; }
  if (prio >= 4) { MSG.q = MSG.q.filter(function (m) { return m.key !== key; }); msgShow({ kind: kind, prio: prio, d: d, key: key }); return; }
  if (MSG.cur && MSG.cur.key === key) return;
  for (let i = 0; i < MSG.q.length; i++) if (MSG.q[i].key === key) return;
  MSG.q.push({ kind: kind, prio: prio, d: d, key: key, age: 0 });
  if (MSG.q.length > 5) {                     // too many waiting: drop the least important (oldest first)
    let wi = 0; for (let i = 1; i < MSG.q.length; i++) if (MSG.q[i].prio < MSG.q[wi].prio) wi = i;
    MSG.q.splice(wi, 1); MSG.dropped++;
  }
}
// R27-5: the class cards open: the banner / toast on screen (a wave clear) leaves at once and comes back after the pick
function msgHoldForCards() {
  const c = MSG.cur;
  if (c && (c.kind === 'ban' || c.kind === 'toast')) {
    const left = c.kind === 'ban' ? G.banner.t < G.banner.dur : G.toast.t < (G.toast.dur || MSG_TOAST);
    if (left && !MSG.q.some(function (m) { return m.key === c.key; })) MSG.q.unshift({ kind: c.kind, prio: c.prio, d: c.d, key: c.key, age: 0 });
  }
  MSG.q = MSG.q.filter(function (m) { return m.d.s.indexOf('숙련 가득') !== 0; });   // the "clear the room to change" notice is answered by the cards
  MSG.cur = null; MSG.gap = 0; G.banner.t = 99; G.toast.t = 99; COMP.bub.t = 0;
}
function msgShow(m) {
  const d = m.d;
  if (m.kind === 'ban') { bannerNow(d.s, d.col, d.sub, d.scol, d.dur, d.icon); m.dur = G.banner.dur; G.toast.t = 99; COMP.bub.t = 0; }
  else if (m.kind === 'toast') { toastNow(d.s, d.col, d.icon, d.dur); m.dur = G.toast.dur; G.banner.t = 99; COMP.bub.t = 0; }
  else { COMP.bub.s = d.s; COMP.bub.mood = d.mood; COMP.bub.t = MSG_TOAST; COMP.bub.id++; m.dur = MSG_TOAST; G.banner.t = 99; G.toast.t = 99; }
  m.t = 0;
  if (msgLive()) { MSG.cur = m; MSG.shown++; if (m.prio < 3) MSG.hist.push(G.time); }
}
function msgUpdate(rdt) {
  if (G.state === ST_CLASS) return;   // R27-5: the queue (and its ages) wait behind the class cards
  for (let i = MSG.hist.length - 1; i >= 0; i--) if (G.time - MSG.hist[i] > 10) MSG.hist.splice(i, 1);
  for (let i = MSG.q.length - 1; i >= 0; i--) {
    const m = MSG.q[i]; m.age += rdt;
    if ((m.prio <= 1 && m.age > 3) || (m.prio === 2 && m.age > 7)) { MSG.q.splice(i, 1); MSG.dropped++; }
  }
  if (!msgLive()) { MSG.cur = null; return; }
  if (MSG.cur) {
    MSG.cur.t += rdt;
    // R10-2: banner / toast clocks run on game time (slower during the slot focus): the slot stays taken until the
    // text has really left the screen, so a hint can never appear on top of it
    const k = MSG.cur.kind, gone = k === 'ban' ? G.banner.t >= G.banner.dur : k === 'toast' ? G.toast.t >= (G.toast.dur || MSG_TOAST) : true;
    if (MSG.cur.t >= MSG.cur.dur && gone) { MSG.cur = null; MSG.gap = MSG_GAP; }
    // R22: chatter yields: a flavour bubble (prio 1) that has been read for a moment gives the slot to real news
    else if (MSG.cur.kind === 'bub' && MSG.cur.prio <= 1 && MSG.cur.t > 0.9 && MSG.q.some(function (m) { return m.prio >= 2; })) { COMP.bub.t = Math.min(COMP.bub.t, 0.15); MSG.cur = null; MSG.gap = MSG_GAP; }
    return;
  }
  if (MSG.gap > 0) { MSG.gap -= rdt; return; }
  if (msgBusy() || !MSG.q.length) return;
  let bi = -1;
  for (let i = 0; i < MSG.q.length; i++) {
    const m = MSG.q[i];
    if (m.prio < 3 && MSG.hist.length >= MSG_PER10) continue;
    if (m.prio <= 1 && MSG.hist.length >= 2) continue;          // flavor (chatter, pickups) only into a quiet moment
    if (bi < 0 || m.prio > MSG.q[bi].prio) bi = i;
  }
  if (bi < 0) return;
  msgShow(MSG.q.splice(bi, 1)[0]);
}

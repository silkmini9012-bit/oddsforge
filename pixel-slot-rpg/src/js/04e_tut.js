/* ================================================================
   R8: first-sortie interactive tutorial (3 steps), one-line situational hints (once each),
   pause menu with the guide. Every word is Korean.
   ================================================================ */
const TUT_STEPS = [
  '화면을 드래그하면 그 방향으로 움직입니다',
  '빠르게 튕기면 그 방향으로 회피합니다',
  '가만히 있어도 슬롯이 차서 저절로 돕니다. 트리플이 터지면 화면이 터집니다',
  '동료가 알려 준 곳으로 가 보세요',
];
const HINTS = [
  { id: 'loot', s: '등급이 높을수록 빛기둥이 높습니다 · 다가가면 자동으로 들어옵니다', c: '첫 고급 이상 득템' },
  { id: 'absorb', s: '웨이브가 끝나면 전장의 전리품이 자동으로 모입니다', c: '첫 웨이브 종료' },
  { id: 'auto', s: '자동 회전 중 · 왼쪽 스위치로 직접 돌릴 수 있습니다', c: '자동 스핀 5회 후' },
  { id: 'decide', s: '귀환은 안전 정산, 돌파는 보상 2배 대신 쓰러지면 미정산 35%만 남습니다', c: '폭군 격파 후' },
];
const TUT = { on: false, step: 0, t: 0, ok: 0, x0: 0, y0: 0, dash0: 0, tri0: 0, pin0: 0 };
const HINT = { q: [], cur: null, t: 0, id: 0 };

/* ---------------- tutorial ---------------- */
function tutStart() {
  TUT.on = false;
  if (MS.tutDone || G.daily) return;
  TUT.on = true; TUT.ok = 0;
  tutStep(0);
}
function tutStep(i) {
  TUT.step = i; TUT.t = 0; TUT.x0 = H.x; TUT.y0 = H.y; TUT.dash0 = G.swipeDash | 0; TUT.tri0 = G.stats.triples;
  if (i === 2) SLOT.gauge = Math.max(SLOT.gauge, 55);    // the first auto spin lands inside the 6 s of step 3
  if (i === 3) { TUT.pin0 = AI.pinHit; tutPin(); }
}
function tutUpdate(dt) {
  if (!TUT.on) return;
  if (TUT.ok > 0) {                                       // "좋아요!" for 0.8 s, then the next step
    TUT.ok -= dt;
    if (TUT.ok <= 0) { if (TUT.step >= TUT_STEPS.length - 1) tutEnd(false); else tutStep(TUT.step + 1); }
    return;
  }
  TUT.t += dt;
  let pass = false;
  if (TUT.step === 0) { const dx = H.x - TUT.x0, dy = H.y - TUT.y0; pass = Math.sqrt(dx * dx + dy * dy) * VIEWP.s >= 40; }
  else if (TUT.step === 1) pass = (G.swipeDash | 0) > TUT.dash0;
  else if (TUT.step === 2) pass = TUT.t >= 6 || G.stats.triples > TUT.tri0;
  else { pass = AI.pinHit > TUT.pin0; if (!pass && !AI.pins.length) tutPin(); }
  if (pass) { TUT.ok = 0.8; sfx('buy'); }
}
// step 4: the keeper pins the nearest unused object (re-pinned if the 8 s pin runs out)
function tutPin() {
  let best = null, bd = 1e9;
  for (const o of OBJ) { if (o.used || o.k === 'portal') continue; const d = Math.hypot(o.x - H.x, o.y - H.y); if (d < bd) { bd = d; best = o; } }
  if (!best) { AI.pinHit++; return; }
  FateAI.act({ cmd: 'pin', x: best.x, y: best.y, label: OBJ_PIN[best.k] });
  FateAI.act({ cmd: 'say', text: '이쪽으로 와 봐!', mood: 'cheer' });
}
function tutEnd(skipped) {
  if (!TUT.on) return;
  TUT.on = false; MS.tutDone = true; saveMeta();
  if (skipped) toast('안내는 일시정지 메뉴에서 다시 볼 수 있습니다', 'd');
}
// the battle waits while the tutorial runs: no new enemies, the wave clock stops, the hero takes no damage
function tutHold() { return TUT.on && G.state === ST_RUN; }

/* ---------------- one-line hints (once each, 3 s) ---------------- */
function hint(id) {
  if (!MS.hints) MS.hints = {};
  if (MS.hints[id]) return;
  const h = HINTS.find(function (x) { return x.id === id; }); if (!h) return;
  MS.hints[id] = 1; saveMeta();
  HINT.q.push(h.s);
}
function hintUpdate(rdt) {
  if (HINT.cur) { HINT.t -= rdt; if (HINT.t <= 0) HINT.cur = null; }
  if (!HINT.cur && HINT.q.length && !TUT.on) { HINT.cur = HINT.q.shift(); HINT.t = 3; HINT.id++; }
}
function hintReset() { HINT.q.length = 0; HINT.cur = null; }

/* ---------------- pause ---------------- */
function pauseOpen() {
  if (G.state !== ST_RUN && G.state !== ST_EVENT) return false;
  G.paused = true; UI.pauseView = 0;
  input.stickId = -1; input.kx = input.ky = 0;
  sfx('tick'); return true;
}
function pauseClose() { G.paused = false; UI.pauseView = 0; }
function pauseToForge() {
  G.paused = false; TUT.on = false; hintReset();
  endRun(false);
  enterForge();
}

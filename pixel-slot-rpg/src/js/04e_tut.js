/* ================================================================
   R8: first-sortie interactive tutorial (3 steps), one-line situational hints (once each),
   pause menu with the guide. Every word is Korean.
   ================================================================ */
// R10: the tutorial teaches what the game IS, not only the controls: goal card -> move -> dodge -> spin the slot on
// practice enemies -> how to read the slot -> clear the practice enemies -> wave 1. Enemies do no damage meanwhile.
const TUT_STEPS = [
  '화면을 드래그하면 그쪽으로 걸어갑니다. 움직여 보세요',
  '링 밖으로 빠르게 튕기면서 손을 떼면 회피합니다. 한 번 해 보세요',
  '게이지가 찼습니다! 아래 빛나는 [돌리기]를 누르세요',
  '연습 적을 모두 쓰러뜨리세요 · 게이지가 차면 또 돌리세요',
];
const HINTS = [
  { id: 'loot', s: '등급이 높을수록 빛기둥이 높습니다 · 다가가면 자동으로 들어옵니다', c: '첫 고급 이상 득템' },
  { id: 'absorb', s: '웨이브가 끝나면 전장의 전리품이 자동으로 모입니다', c: '첫 웨이브 종료' },
  { id: 'auto', s: '자동 회전 중 · 왼쪽 스위치로 직접 돌릴 수 있습니다', c: '자동 스핀 5회 후' },
  { id: 'decide', s: '귀환은 안전 정산, 돌파는 보상 2배 대신 쓰러지면 미정산 35%만 남습니다', c: '폭군 격파 후' },
];
const TUT = { on: false, step: 0, t: 0, ok: 0, x0: 0, y0: 0, dash0: 0, spin0: 0, card: '' };
const HINT = { q: [], cur: null, t: 0, id: 0 };

/* ---------------- tutorial ---------------- */
function tutStart() {
  TUT.on = false;
  if (MS.tutDone || G.daily) return;
  TUT.on = true; TUT.ok = 0;
  tutStep(0);
  explForce('intro');                                   // the goal first, then the controls
}
function tutStep(i) {
  TUT.step = i; TUT.t = 0; TUT.x0 = H.x; TUT.y0 = H.y; TUT.dash0 = G.swipeDash | 0; TUT.spin0 = G.stats.spins;
  if (i === 2) { tutPractice(); SLOT.mom = Math.max(1, SLOT.mom); SLOT.gauge = 100; explMark('spin'); }
}
// four slow practice enemies around the hero (they cannot hurt during the tutorial)
function tutPractice() {
  const U = unitU();
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + (k - 1.5) * 0.7, d = 58;
    const e = spawnEnemy(k & 1 ? 3 : 0, clamp(H.x + Math.cos(a) * d, AR.x0 + 10, AR.x1 - 10), clamp(H.y + Math.sin(a) * d, AR.y0 + 10, AR.y1 - 10), 0);
    if (e) { e.prac = true; e.hp = e.mhp = Math.round(U * 1.4); e.spd *= 0.4; }
  }
}
function tutPracLeft() { let n = 0; for (const e of ENEMIES) if (e.on && e.prac && e.st !== E_DIE) n++; return n; }
function tutUpdate(dt) {
  if (!TUT.on) return;
  if (TUT.ok > 0) {                                       // "좋아요!" for 0.8 s, then the next step
    TUT.ok -= dt;
    if (TUT.ok <= 0) {
      if (TUT.step >= TUT_STEPS.length - 1) tutEnd(false);
      else { if (TUT.step === 2) explForce('reels'); tutStep(TUT.step + 1); }
    }
    return;
  }
  TUT.t += dt;
  let pass = false;
  if (TUT.step === 0) { const dx = H.x - TUT.x0, dy = H.y - TUT.y0; pass = Math.sqrt(dx * dx + dy * dy) * VIEWP.s >= 40; }
  else if (TUT.step === 1) pass = (G.swipeDash | 0) > TUT.dash0;
  else if (TUT.step === 2) { pass = G.stats.spins > TUT.spin0 && !SLOT.spinning && SLOT.resolveT <= 0 && G.focusT <= 0; if (!SLOT.spinning && SLOT.mom <= 0 && !pass) SLOT.mom = 1; }
  else { pass = tutPracLeft() === 0; if (!pass && SLOT.mom <= 0 && !SLOT.spinning) gaugeAdd(35 * dt); }
  if (pass) { TUT.ok = 0.8; sfx('buy'); }
}
function tutEnd(skipped) {
  if (!TUT.on) return;
  TUT.on = false; MS.tutDone = true; saveMeta();
  if (EXPL.cur === 'intro' || EXPL.cur === 'reels') explClose();     // skipping also drops the tutorial's own cards
  EXPL.q = EXPL.q.filter(function (k) { return k !== 'intro' && k !== 'reels'; });
  for (const e of ENEMIES) if (e.on && e.prac) e.on = false;
  explMark('spin'); explMark('wave');
  if (skipped) toast('안내는 일시정지 메뉴의 가이드에서 다시 볼 수 있습니다', 'd', undefined, 4);
  else banner('준비 완료!', 'g', '1웨이브 시작 · 적 ' + (G.waveN | 0) + '마리', 'w', 1.8, 'icon_star', 3);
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
  if (!HINT.cur && HINT.q.length && !TUT.on && !MSG.cur && !EXPL.cur && !ASK.cur) { HINT.cur = HINT.q.shift(); HINT.t = 3; HINT.id++; }
}
function hintReset() { HINT.q.length = 0; HINT.cur = null; }

/* ---------------- pause ---------------- */
function pauseOpen() {
  if (G.state !== ST_RUN && G.state !== ST_EVENT) return false;
  G.paused = true; UI.pauseView = 0;
  revFlush();   // R25
  input.stickId = -1; input.kx = input.ky = 0;
  sfx('tick'); return true;
}
function pauseClose() { G.paused = false; UI.pauseView = 0; }
function pauseToForge() {
  G.paused = false; TUT.on = false; hintReset();
  endRun(false);
  enterForge();
}

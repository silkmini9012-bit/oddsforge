/* ================================================================
   R21: the game reads the player, in real time, and says so.
   A) 습관 (MIND.h)      — what this player actually does: dash sides, what hits them, slot vs sword kills, standing still.
   B) 심연의 눈 (director) — every ~14 s of fighting it picks a counter-plan from those habits, announces it (red chip,
                          ≤12 chars) and really bends the spawns for 10 s:
                          측면 = foes come from the side the player dodges to · 원거리 = wraiths for a melee hugger ·
                          떼 = pairs for a slot player · 포위 = both sides for a player who stands still ·
                          숨 고르기 = a hurt player gets fewer foes (it is not cruel, it is reading).
   C) 등불지기의 판단 (utility AI, every 0.4 s) — scores what helps most right now and does it; its intent is a small tag
                          over its head (막는다 / 활잡이부터 / 빛을 켠다 / 여기로!). It warns about the director's plan
                          and says each habit it has learned about you once ("너 오른쪽으로 자주 피하더라").
   D) 합동 신호 — the keeper marks a clump of foes with a ring and calls "지금!". Dash through the ring within the time
                          = 합동 일격 (big hit, both of you). Bond (MS.bond) grows with it and makes the keeper better.
   The external hook stays FateAI (04g): read() now carries mind: { plan, habits, intent }.
   ================================================================ */
const MIND = {
  h: { dash: [0, 0, 0, 0], hitM: 0, hitR: 0, hitE: 0, killS: 0, killW: 0, stillT: 0, moveT: 0 },
  plan: null, planCd: 12, plans: 0, log: [],
  intent: { k: '', s: '', id: 0 }, iT: 0, ilog: [],
  call: null, callCd: 9, calls: 0, callHits: 0, callMiss: 0,
  learned: {}, idleT: 0, warnT: 0,
};
const DIRW = ['왼쪽', '오른쪽', '위쪽', '아래쪽'];
const PLANS = {
  flank: { s: function (p) { return DIRW[p.side] + '을 노린다'; } },
  range: { s: function () { return '멀리서 쏜다'; } },
  swarm: { s: function () { return '떼로 덮친다'; } },
  ring:  { s: function () { return '멈추면 포위'; } },
  rest:  { s: function () { return '잠시 물러난다'; } },
};
const PLAN_LIFE = 10, PLAN_EVERY = 14;
function mindReset() {
  const h = MIND.h; h.dash.fill(0); h.hitM = h.hitR = h.hitE = h.killS = h.killW = 0; h.stillT = h.moveT = 0;
  MIND.plan = null; MIND.planCd = 12; MIND.plans = 0; MIND.log.length = 0;
  MIND.intent.k = ''; MIND.intent.s = ''; MIND.iT = 0; MIND.ilog.length = 0;
  MIND.call = null; MIND.callCd = 9; MIND.calls = 0; MIND.callHits = 0; MIND.callMiss = 0;
  MIND.learned = {}; MIND.idleT = 0; MIND.warnT = 0;
}
/* ---------------- A) habits (hooks from the game) ---------------- */
function mindDash(dx, dy) { const h = MIND.h; if (Math.abs(dx) >= Math.abs(dy)) h.dash[dx < 0 ? 0 : 1]++; else h.dash[dy < 0 ? 2 : 3]++; }
function mindHurt(kind) { const h = MIND.h; if (kind === 'ranged') h.hitR++; else if (kind === 'elite' || kind === 'boss') h.hitE++; else h.hitM++; }
function mindKill() { if (DSRC === 1) MIND.h.killS++; else if (DSRC === 0) MIND.h.killW++; }
function favSide() {
  const d = MIND.h.dash; let b = 0; for (let i = 1; i < 4; i++) if (d[i] > d[b]) b = i;
  const opp = b ^ 1;
  return d[b] >= 6 && d[b] >= d[opp] * 2 ? b : -1;
}
function stillRatio() { const h = MIND.h, t = h.stillT + h.moveT; return t > 20 ? h.stillT / t : 0; }

/* ---------------- B) the director ---------------- */
function fighting() { return G.state === ST_RUN && !G.travel && !(G.breakT > 0) && !(G.bonusT > 0) && H.st !== H_DEAD && !tutHold(); }
function planScores() {
  const h = MIND.h, hp = H.hp / H.mhp, sc = {};
  const fs = favSide();
  sc.flank = fs >= 0 ? 2 + MIND.h.dash[fs] / 6 : 0;
  sc.range = h.hitM >= 5 && h.hitM >= (h.hitR + 1) * 3 ? 2 + h.hitM / 8 : 0;
  sc.swarm = h.killS >= 12 && h.killS >= h.killW * 1.5 ? 2 + h.killS / 30 : 0;
  sc.ring = stillRatio() > 0.45 ? 2 + stillRatio() * 3 : 0;
  sc.rest = hp < 0.3 ? 9 : 0;
  return sc;
}
function planPick() {
  const sc = planScores(); let best = '', bs = 0;
  for (const k in sc) { let s = sc[k]; if (MIND.log.length && MIND.log[MIND.log.length - 1].k === k && k !== 'rest') s *= 0.4; if (s > bs) { bs = s; best = k; } }
  return best;
}
function planStart(k) {
  const p = { k: k, side: favSide(), t: PLAN_LIFE, warned: false, id: MIND.plans + 1 };
  if (k === 'flank' && p.side < 0) return null;
  MIND.plan = p; MIND.plans++; MIND.log.push({ k: k, w: G.wave, s: PLANS[k].s(p) }); if (MIND.log.length > 30) MIND.log.shift();
  sfx(k === 'rest' ? 'tick' : 'variant');
  aiLogPush('plan:' + k);
  return p;
}
function planText() { const p = MIND.plan; return p ? PLANS[p.k].s(p) : ''; }
// stream spawns: the plan bends where they come from and what they are
function mindFoe(t, q) {
  const p = MIND.plan; if (!p || !fighting()) return t;
  if (p.k === 'flank') {
    const a = [[-1, 0], [1, 0], [0, -1], [0, 1]][p.side];
    q.x = H.x + a[0] * rnd(80, 100) + (a[0] ? 0 : rnd(-30, 30)); q.y = H.y + a[1] * rnd(80, 100) + (a[1] ? 0 : rnd(-20, 20));
    walkFix(q);
  } else if (p.k === 'ring') {
    const ang = (MIND.ringK = ((MIND.ringK | 0) + 1) % 4) * 1.5708 + rnd(-0.3, 0.3);
    q.x = H.x + Math.cos(ang) * 75; q.y = H.y + Math.sin(ang) * 75; walkFix(q);
  } else if (p.k === 'range' && Math.random() < 0.55) return 4;   // wraith
  return t;
}
function mindRate() { const p = MIND.plan; return p && p.k === 'rest' ? 0.55 : p && p.k === 'swarm' ? 1.35 : 1; }
function directorUpdate(dt) {
  const p = MIND.plan;
  if (p) { p.t -= dt; if (p.t <= 0 || (p.k === 'rest' && H.hp / H.mhp > 0.6)) MIND.plan = null; }
  if (!fighting() || G.waveSp >= G.waveN) return;
  if (MIND.planCd > 0) { MIND.planCd -= dt; if (!(H.hp / H.mhp < 0.3 && !MIND.plan && MIND.planCd < PLAN_EVERY - 4)) return; }
  if (MIND.plan) return;
  const k = planPick(); MIND.planCd = PLAN_EVERY;
  if (k) planStart(k);
}

/* ---------------- C) the keeper decides ---------------- */
function rangedFoe(r) {
  let best = null, bd = r * r;
  for (const e of ENEMIES) { if (!liveFoe(e) || !e.def.ranged) continue; const dx = e.x - COMP.x, dy = e.y - COMP.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = e; } }
  return best;
}
// the densest clump of 3+ foes (around a foe, radius 26) at least 24 px from the hero
const CLUMP = { x: 0, y: 0, n: 0 };
function clump() {
  CLUMP.n = 0;
  for (const a of ENEMIES) {
    if (!liveFoe(a) || a.def.boss) continue;
    let n = 0, sx = 0, sy = 0;
    for (const b of ENEMIES) { if (!liveFoe(b) || b.def.boss) continue; const dx = b.x - a.x, dy = b.y - a.y; if (dx * dx + dy * dy < 26 * 26) { n++; sx += b.x; sy += b.y; } }
    if (n > CLUMP.n) { const cx = sx / n, cy = sy / n, hd = Math.hypot(cx - H.x, cy - H.y); if (hd > 24 && hd < 110) { CLUMP.n = n; CLUMP.x = cx; CLUMP.y = cy; } }
  }
  return CLUMP.n >= 3 ? CLUMP : null;
}
function bondLv() { const b = MS.bond | 0; return b >= 15 ? 2 : b >= 5 ? 1 : 0; }
const INTENT_S = { guard: '막는다', snipe: '활잡이부터', light: '빛을 켠다', call: '여기로!', rest: '숨 돌려', warn: '조심해' };
function setIntent(k) {
  const I = MIND.intent; if (I.k === k) return;
  I.k = k; I.s = INTENT_S[k] || ''; I.id++;
  if (k) { MIND.ilog.push({ t: +G.time.toFixed(1), k: k }); if (MIND.ilog.length > 60) MIND.ilog.shift(); }
}
function keeperMind(dt) {
  if (!COMP.on) return;
  if (!fighting()) { setIntent(''); return; }
  MIND.iT -= dt; if (MIND.iT > 0) return; MIND.iT = 0.4;
  const hp = H.hp / H.mhp, near = foesNear(90), p = MIND.plan;
  const sc = { guard: 0, snipe: 0, light: 0, call: 0, rest: 0 };
  if (p && p.k === 'flank') sc.guard = 3;
  if (FT.icptE && liveFoe(FT.icptE)) sc.guard = Math.max(sc.guard, 2.5);
  const rf = rangedFoe(120); if (rf) sc.snipe = 2.7 + (p && p.k === 'range' ? 2 : 0) + (MIND.h.hitR >= 3 ? 1 : 0);
  if (hp < 0.5 && near >= 2 && !FT.zone) sc.light = 4 - hp * 4;
  const cl = MIND.callCd <= 0 && !MIND.call ? clump() : null; if (cl) sc.call = 2.2 + cl.n * 0.4 + (p && p.k === 'swarm' ? 1.5 : 0);
  if (p && p.k === 'rest') sc.rest = 1.5;
  let best = '', bs = 0.9; for (const k in sc) if (sc[k] > bs) { bs = sc[k]; best = k; }
  if (best === 'light') { FT.zone = { x: H.x, y: H.y, r: KEEP_LIGHT.r, t: KEEP_LIGHT.life }; FT.zoneCd = KEEP_LIGHT.every; FT.zones++; ring(H.x, H.y, 4, KEEP_LIGHT.r, 0.4, C.YL, 0); sfx('buff'); compSay('mlight', '다쳤어, 빛 안에 있어', 'worry', 1); }
  if (best === 'snipe') MIND.snipe = rf; else MIND.snipe = null;
  if (best === 'call') callStart(cl);
  setIntent(best);
  // the plan, said out loud once (1 s after it starts, so the chip is read first)
  if (p && !p.warned && p.t < PLAN_LIFE - 1) {
    p.warned = true;
    const L = { flank: '심연이 ' + DIRW[p.side] + '을 노려, 내가 막을게', range: '활잡이가 온다, 먼저 쏠게', swarm: '떼로 온다, 뭉치면 신호 줄게', ring: '멈추지 마, 둘러싸여', rest: '심연이 물러났어, 숨 돌려' };
    compSay('plan_' + p.k, L[p.k], p.k === 'rest' ? 'calm' : 'worry', p.k === 'rest' ? 1 : 2);
  }
  learnLines();
}
// each habit, said once a run, only when the evidence is there
function learnLines() {
  const h = MIND.h, L = MIND.learned;
  if (!sayFree() || msgBusy() || MSG.hist.length >= 2) return;   // a habit line never pushes a reaction back
  const fs = favSide();
  const say = function (k, s, m) { if (L[k]) return false; if (compSay('learn_' + k, s, m || 'calm', 2)) { L[k] = true; aiLogPush('learn:' + k); return true; } return false; };
  if (fs >= 0 && say('dash', '너 ' + DIRW[fs] + '으로 자주 피하더라')) return;
  if (h.hitM >= 6 && h.hitR === 0 && say('melee', '붙어서 싸우는 걸 좋아하네')) return;
  if (h.hitR >= 4 && say('ranged', '활잡이한테 자꾸 맞아, 먼저 잡자', 'worry')) return;
  if (h.killS >= 15 && h.killS > h.killW * 2 && say('slot', '슬롯을 믿는구나, 나도 믿어')) return;
  if (h.killW >= 20 && h.killW > h.killS * 1.5 && say('sword', '칼솜씨가 늘었어')) return;
  if (stillRatio() > 0.5 && say('still', '가만히 서 있으면 위험해', 'worry')) return;
  if (MIND.callMiss >= 3 && !MIND.callHits && say('callhow', '내 신호에 대쉬로 뛰어들어')) return;
}
// the keeper's bolt prefers what it decided to snipe (called from compUpdate through mindBolt)
function mindBolt() {
  const e = MIND.snipe;
  if (!e || !liveFoe(e)) return false;
  const dx = e.x - COMP.x, dy = e.y - COMP.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  if (d > 120) return false;
  COMP.atkT = 0.7; COMP.beam.t = 0.12; COMP.beam.x = e.x; COMP.beam.y = e.y - e.def.h * 0.5;
  DSRC = 3; damageEnemy(e, H.def.dmg * heroDmgMult() * (keeperLit() ? KEEP_BOLT : 0.6) * 1.4, false, dx / d * 50, dy / d * 50, false); DSRC = 2;
  e.slowT = Math.max(e.slowT, 0.6);
  return true;
}
// where the keeper stands: guarding = between the hero and the plan's side
function mindTarget(o) {
  const p = MIND.plan;
  if (MIND.intent.k === 'guard' && p && p.k === 'flank' && !(FT.icptE && liveFoe(FT.icptE))) {
    const a = [[-1, 0], [1, 0], [0, -1], [0, 1]][p.side]; o.x = H.x + a[0] * 22; o.y = H.y + a[1] * 16; return true;
  }
  if (MIND.call) { o.x = MIND.call.x + (H.x < MIND.call.x ? 16 : -16); o.y = MIND.call.y - 4; return true; }
  if (MIND.intent.k === '' && MIND.idleT > 6) { o.x = H.x - 12; o.y = H.y + 2; return true; }   // sits down beside you
  return false;
}

/* ---------------- D) the joint call ---------------- */
function callStart(cl) {
  const life = bondLv() >= 2 ? 2.4 : 1.8;
  MIND.call = { x: cl.x, y: cl.y, r: 22, t: life, life: life, n: cl.n };
  MIND.callCd = 11; MIND.calls++;
  sfx('variant');
  numS(cl.x, cl.y - 24, '지금!', 'y');   // on the field, whatever the bubble is busy with
  compSay('call', '지금! 고리로 대쉬해', 'cheer', 3);
  aiLogPush('call');
}
function callHit() {
  const c = MIND.call; MIND.call = null; MIND.callHits++;
  const mul = 7 * (1 + 0.25 * bondLv());
  DSRC = 3; areaDamage(c.x, c.y - 4, 40, H.def.dmg * swordMult() * mul, 170, true); DSRC = 2;
  ring(c.x, c.y - 4, 6, 44, 0.5, C.YL, 0); ring(COMP.x, COMP.y - 10, 4, 30, 0.4, C.OR, 0);
  lineFlash(c.x, c.y);
  G.flashFull = true; flash(C.CR, 0.25); shake(0.6); sfx('nova'); G.hitstop = Math.max(G.hitstop, 0.08); G.slowT = Math.max(G.slowT || 0, 0.3);
  numS(c.x, c.y - 26, '합동 일격!', 'y');
  gaugeAdd(30);
  MS.bond = Math.min(999, (MS.bond | 0) + 1);
  G.stats.joints = (G.stats.joints | 0) + 1;
  if ((MS.bond | 0) === 5 || (MS.bond | 0) === 15) { compSay('bond' + MS.bond, MS.bond >= 15 ? '이제 눈빛만 봐도 알겠어' : '우리 손발이 맞기 시작했어', 'joy', 3); toast(MS.bond >= 15 ? '유대 · 전우' : '유대 · 동료', 'y', 'icon_heart', 2); }
  else compSay('callok', ['좋았어!', '바로 그거야!', '완벽해!'][MIND.callHits % 3], 'joy', 2);
  explain('joint');
}
function lineFlash(x, y) { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; particle(x, y - 4, Math.cos(a) * 90, Math.sin(a) * 60, 0, 0.35, k & 1 ? C.YL : C.CR, 2); } }
function callUpdate(dt) {
  if (MIND.callCd > 0) MIND.callCd -= dt;
  const c = MIND.call; if (!c) return;
  c.t -= dt;
  const dx = H.x - c.x, dy = H.y - c.y;
  if (H.dashT > 0 && dx * dx + dy * dy < (c.r + 8) * (c.r + 8)) { callHit(); return; }
  if (c.t <= 0) { MIND.call = null; MIND.callMiss++; if (MIND.callMiss % 2 === 1) compSay('callx', '아깝다, 다음엔 같이 가자', 'calm', 1); }
}

/* ---------------- per frame ---------------- */
function mindUpdate(dt) {
  if (G.state !== ST_RUN) return;
  const h = MIND.h;
  if (fighting()) { if (H.moving || H.dashT > 0) h.moveT += dt; else h.stillT += dt; }
  // idle: no input and no foe for a while -> the keeper sits, then yawns (a small human touch)
  if (!H.moving && H.dashT <= 0 && !ENEMIES.some(liveFoe)) MIND.idleT += dt; else MIND.idleT = 0;
  if (COMP.on && MIND.idleT > 7 && MIND.idleT - dt <= 7) compSay('idle1', '잠깐 앉았다 갈까', 'calm', 1);
  if (COMP.on && MIND.idleT > 18 && MIND.idleT - dt <= 18) compSay('idle2', '하암… 자는 거 아니지?', 'calm', 1);
  directorUpdate(dt);
  keeperMind(dt);
  callUpdate(dt);
}
function mindRead() {
  const h = MIND.h;
  return { plan: MIND.plan ? { kind: MIND.plan.k, text: planText(), left: +MIND.plan.t.toFixed(1) } : null,
    habits: { dash: { left: h.dash[0], right: h.dash[1], up: h.dash[2], down: h.dash[3] }, hitMelee: h.hitM, hitRanged: h.hitR, hitElite: h.hitE, slotKills: h.killS, swordKills: h.killW, stillRatio: +stillRatio().toFixed(2) },
    intent: MIND.intent.k, call: MIND.call ? { x: Math.round(MIND.call.x), y: Math.round(MIND.call.y), left: +MIND.call.t.toFixed(1) } : null, bond: MS.bond | 0 };
}
/* ---------------- drawing (canvas): the call ring, the sitting keeper's z ---------------- */
function drawMind() {
  const c = MIND.call;
  if (c) {
    const k = c.t / c.life, pul = ((G.time * 8) | 0) & 1;
    v.globalAlpha = 0.25; v.fillStyle = PAL[C.YL];
    for (let yy = -c.r; yy <= c.r; yy += 2) { const w = Math.sqrt(c.r * c.r - yy * yy); v.fillRect(Math.round(c.x - w + camX), Math.round(c.y + yy * 0.7 + camY), Math.round(w * 2), 1); }
    v.globalAlpha = 1; ringP(c.x, c.y, c.r, pul ? C.CR : C.YL, 2, G.time * 60, true);
    ringP(c.x, c.y, Math.max(2, c.r * k), C.OR, 1, 0, true);   // shrinking timer ring
    lineP(COMP.x, COMP.y - 12, c.x, c.y - 2, pul ? C.YL : C.OR, true);
  }
  if (COMP.on && MIND.idleT > 7 && ((G.time * 2) | 0) % 3 === 0) particle(COMP.x + 3, COMP.y - 16, 4, -10, 0, 0.6, C.L2, 1);
}

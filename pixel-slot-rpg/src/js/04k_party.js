/* ================================================================
   R10-3: the companion acts, loot you can see, a class you choose.
   A) 등불지기 행동 (not only talk):
      - 도발: an elite near the hero is taunted for 4 s — it chases the keeper instead of the hero (cooldown 16 s)
      - 릴 고정 제안: in danger (HP < 45%, a spin in hand, foes close) it offers to hold two reels on 방패 → the next spin
        is a guaranteed shield pair. The player answers; the answer changes the next spin.
      - 회복 vs 저축: HP < 55% with a spin in hand → [지금 회복: 스핀 1개 → 체력 +30%] / [저축: 스핀 유지 · 다음 슬롯 위력 +0.5]
      - 정찰: when a door opens the keeper flies to it and reports what is really behind (the elite roll is made then)
      One question at a time, in the message channel's quiet moments; 7 s to answer, then the safer default.
   B) 장비: a 영웅+ spoil also brings a weapon or armour piece. It changes the hero's look (blade glow / cape and
      pauldrons in the grade colour), and a big card shows 전 → 후 numbers. Pillar of light + sound + short slow-mo.
   C) 전직: once 숙련 is full (wave 7+) and a room is cleared, the battle stops and the player picks one of two classes — one attack, one defence —
      with the numbers that change and the situation each one answers. A recommendation follows the run so far.
   ================================================================ */

/* ---------------- A) questions (one at a time) ---------------- */
const ASK = { cur: null, t: 0, cd: 0, n: 0, log: [], id: 0 };
const ASK_TIME = 7;
function askReset() { ASK.cur = null; ASK.t = 0; ASK.cd = 12; ASK.log.length = 0; }
// opts: [{ l: label, s: small line }], def = default index when time runs out, fn(i, auto)
function askOpen(kind, text, opts, def, fn) {
  if (ASK.cur || G.state !== ST_RUN) return false;
  ASK.cur = { kind: kind, text: text, opts: opts, def: def, fn: fn }; ASK.t = 0; ASK.id++; ASK.n++;
  sfx('card');
  return true;
}
function askAnswer(i, auto) {
  const A = ASK.cur; if (!A) return false;
  i = clamp(i | 0, 0, A.opts.length - 1);
  ASK.cur = null; ASK.cd = 18;
  ASK.log.push({ kind: A.kind, pick: i, auto: !!auto, t: Math.round(G.time) });
  A.fn(i, !!auto);
  return true;
}
function askUpdate(rdt) {
  if (ASK.cd > 0) ASK.cd -= rdt;
  if (!ASK.cur) return;
  if (G.state !== ST_RUN) return;
  ASK.t += rdt;
  if (ASK.t >= ASK_TIME) askAnswer(ASK.cur.def, true);
}
function askCanOpen() { return !ASK.cur && ASK.cd <= 0 && !MSG.cur && !EXPL.cur && !HINT.cur && !TUT.on && G.state === ST_RUN && !G.travel && G.bonusT <= 0 && !TF.on; }

/* ---------------- A) companion actions ---------------- */
const PARTY = { tauntCd: 6, tauntT: 0, tauntE: null, scoutT: 0, scoutX: 0, scoutY: 0, scoutMsg: '', hold: null, holdUsed: 0, taunts: 0, scouts: 0 };
function partyReset() {
  PARTY.tauntCd = 6; PARTY.tauntT = 0; PARTY.tauntE = null; PARTY.scoutT = 0; PARTY.hold = null; PARTY.holdUsed = 0; PARTY.taunts = 0; PARTY.scouts = 0;
  askReset();
}
function foesNear(r) { let n = 0; for (const e of ENEMIES) { if (!e.on || e.st === E_DIE) continue; const dx = e.x - H.x, dy = e.y - H.y; if (dx * dx + dy * dy < r * r) n++; } return n; }
function partyUpdate(dt) {
  if (!COMP.on || H.st === H_DEAD || tutHold()) return;
  if (PARTY.tauntCd > 0) PARTY.tauntCd -= dt;
  // taunt: the nearest elite within 110 of the hero
  if (PARTY.tauntT > 0) {
    PARTY.tauntT -= dt;
    const e = PARTY.tauntE;
    if (!e || !e.on || e.st === E_DIE || PARTY.tauntT <= 0) { if (e) e.tauntT = 0; PARTY.tauntE = null; PARTY.tauntT = 0; }
  } else if (PARTY.tauntCd <= 0 && G.state === ST_RUN) {
    let best = null, bd = 110 * 110;
    for (const e of ENEMIES) { if (!e.on || e.st === E_DIE || e.st === E_SPAWN || !e.def.elite) continue; const dx = e.x - H.x, dy = e.y - H.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = e; } }
    if (best) compTaunt(best);
  }
  // questions, only in a quiet moment of a fight
  if (askCanOpen() && SLOT.mom >= 1 && !SLOT.spinning && SLOT.resolveT <= 0) {
    const hp = H.hp / H.mhp, near = foesNear(60);
    if (hp < 0.45 && near >= 3 && !PARTY.hold) askHold();
    else if (hp < 0.55) askHealSave();
  }
}
function compTaunt(e) {
  PARTY.tauntE = e; PARTY.tauntT = 4; PARTY.tauntCd = 16; PARTY.taunts++;
  e.tauntT = 4;
  ring(e.x, e.y - e.def.h * 0.6, 4, 26, 0.4, C.R3, 0); sfx('nova');
  compSay('taunt', null, 'worry', 2);
  aiLogPush('taunt');
}
// where the keeper stands: next to the taunted elite, at the scouted door, or behind the hero
function compTarget(o) {
  if (PARTY.scoutT > 0) { o.x = PARTY.scoutX; o.y = PARTY.scoutY; return; }
  if (FT.torchO) { fightTarget(o); return; }               // R11: lighting a torch
  const e = PARTY.tauntE;
  if (PARTY.tauntT > 0 && e && e.on) { o.x = e.x + (e.x < H.x ? -16 : 16); o.y = e.y - 2; return; }
  if (fightTarget(o)) return;                              // R11: between the hero and a flanker
  if (mindTarget(o)) return;                               // R21: guarding the plan's side / at the call ring / sitting
  o.x = H.x - H.face * 15; o.y = H.y - 3;
}
function aiLogPush(k) { AI.log.push({ t: +G.time.toFixed(1), k: 'party:' + k, ok: true }); if (AI.log.length > 60) AI.log.shift(); }
// reel hold: two reels on 방패 for the next spin
function askHold() {
  askOpen('hold', '위험해! 다음 스핀 릴 두 칸을 방패로 고정할까?', [
    { l: '고정하기', s: '다음 스핀 방패 짝 확정 · 보호막 + 밀쳐내기' },
    { l: '운에 맡기기', s: '그대로 · 트리플 ' + Math.round(runTripleChance() * 100) + '% 노림' },
  ], 0, function (i, auto) {
    if (i === 0) { PARTY.hold = { sym: S_SHIELD, reels: [0, 1] }; banner('릴 고정', 'c', '다음 스핀: 1·2번 릴 방패', 'w', 1.3, 'icon_shield', 4); sfx('buff'); }
    else toast('운에 맡긴다!', 'y', undefined, 4);
    aiLogPush('hold:' + i + (auto ? ':auto' : ''));
  });
}
// called by trySpin after the roll
function partyHoldApply(r) {
  const h = PARTY.hold; if (!h) return false;
  for (const k of h.reels) r[k] = h.sym;
  PARTY.hold = null; PARTY.holdUsed++;
  return true;
}
// heal now or save the spin
function askHealSave() {
  const hp = H.hp / H.mhp;
  askOpen('heal', '체력이 ' + Math.round(hp * 100) + '%야. 스핀을 써서 지금 회복할까, 아껴 둘까?', [
    { l: '지금 회복', s: '스핀 1개 → 체력 +30%' },
    { l: '스핀 저축', s: '스핀 유지 · 다음 슬롯 위력 +0.5' },
  ], hp < 0.35 ? 0 : 1, function (i, auto) {
    if (i === 0) {
      if (SLOT.mom > 0) { SLOT.mom--; healHero(H.mhp * 0.3, true); banner('등불의 치유', 'g', '스핀 1개 → 체력 +30%', 'w', 1.3, 'icon_heart', 4); sfx('buff'); ring(H.x, H.y - 8, 4, 30, 0.45, C.G3, 0); }
    } else { SLOT.mult = Math.min(MULT_MAX + 2, SLOT.mult + 0.5); banner('스핀 저축', 'y', '다음 슬롯 위력 ×' + SLOT.mult.toFixed(1), 'w', 1.3, 'icon_star', 4); sfx('ding'); }
    aiLogPush('heal:' + i + (auto ? ':auto' : ''));
  });
}
// scouting: when a door opens the keeper flies to it and reports. At a fork the elite of each room is rolled now
// (the room keeps that result), so the report is the truth, not a guess.
function partyScout(from) {
  if (!COMP.on || !from) return;
  const lines = [];
  for (const id of from.exits) {
    const c = RT.cors[id]; if (c.shut) continue;
    const t = RT.rooms[c.to];
    if (t.kind === 'zone') {
      if (t.elPre === undefined) t.elPre = ZONES[t.zone].el > 0 && Math.random() < ZONES[t.zone].el;
      t.scouted = true;
      lines.push('문 뒤를 살펴봤어!');   // R14: the result is on the door cards, not in the bubble
    } else if (t.kind === 'boss') { t.scouted = true; lines.push('폭군이 기다려 · 그 방은 회복 절반'); }
  }
  if (!lines.length) return;   // only forks and the tyrant's gate are worth a report
  const c0 = RT.cors[from.exits.find(function (id) { return !RT.cors[id].shut; })];
  PARTY.scoutT = 2.2; PARTY.scoutX = c0.cx; PARTY.scoutY = from.wy0 + 6; PARTY.scouts++;
  PARTY.scoutMsg = lnPick(from.kind === 'fork' ? 'scout_fork' : 'scout_boss');   // R22: one of 20 (the door cards carry the facts)
  compSay('scout' + from.id, PARTY.scoutMsg, 'cheer', 3);
  aiLogPush('scout');
}
function partyTick(dt) { if (PARTY.scoutT > 0) PARTY.scoutT -= dt; }

/* ---------------- B) gear ---------------- */
const GEAR_W = [1, 1, 1, 1.25, 1.45, 1.7];          // weapon: attack x (영웅 / 전설 / 신화)
const GEAR_A = [0, 0, 0, 25, 45, 80];               // armour: max HP +
const GEAR_T = [1, 1, 1, 0.92, 0.85, 0.78];         // armour: damage taken x
const GEAR_WN = ['', '', '', '영웅의 검', '전설의 검', '신화의 검'];
const GEAR_AN = ['', '', '', '영웅의 갑옷', '전설의 갑옷', '신화의 갑옷'];
function gearDmg() { return G.gear ? GEAR_W[Math.max(0, G.gear.w)] : 1; }
function gearHp() { return G.gear ? GEAR_A[Math.max(0, G.gear.a)] : 0; }
function gearTaken() { return G.gear ? GEAR_T[Math.max(0, G.gear.a)] : 1; }
function gearReset() { G.gear = { w: -1, a: -1, n: 0 }; G.gearHold = {}; G.gearCard = null; }
function atkShown() { return Math.round(H.def.dmg * heroDmgMult() * 10); }
// a hero+ spoil: weapon or armour (the weaker slot first). Better than what is worn -> equip + the 전 → 후 card.
function gearGet(g, x, y) {
  if (g < 3 || !G.gear) return null;
  const slot = G.gear.w <= G.gear.a ? 'w' : 'a';
  const cur = G.gear[slot];
  if (g <= cur) { const other = slot === 'w' ? 'a' : 'w'; if (g > G.gear[other]) return gearEquip(other, g, x, y); addSouls(10); return null; }
  return gearEquip(slot, g, x, y);
}
function gearEquip(slot, g, x, y) {
  let rows;
  const prevG = G.gear[slot];
  if (slot === 'w') {
    const a0 = atkShown(); G.gear.w = g; const a1 = atkShown();
    rows = [['공격력', a0, a1], ['검의 빛', G.gear.w > 3 ? '강함' : '보통', GRADES[g].n]];
    rows.length = 1;
  } else {
    const h0 = Math.round(H.mhp), t0 = Math.round((1 - gearTaken()) * 100);
    G.gear.a = g;
    const ratio = H.hp / H.mhp; H.mhp = heroMaxHpBase(H.cls); H.hp = Math.min(H.mhp, H.hp + (H.mhp - h0)); if (H.hp < H.mhp * ratio) H.hp = H.mhp * ratio;
    rows = [['최대 체력', h0, Math.round(H.mhp)], ['받는 피해 감소', t0 + '%', Math.round((1 - gearTaken()) * 100) + '%']];
  }
  G.gear.n++;
  const name = slot === 'w' ? GEAR_WN[g] : GEAR_AN[g];
  aiLogPush('gear:' + slot + g);
  // R25: the stats are worn now; the card, the light, the look on the hero and the companion's word wait for the reveal (lootGet → revealFx)
  const c = { g: g, slot: slot, name: name, rows: rows, t: 0, id: 0 };
  if (!G.gearHold) G.gearHold = {};
  if (G.gearHold[slot] === undefined) G.gearHold[slot] = prevG;
  c.show = function () {
    if (G.gearHold) delete G.gearHold[slot];
    c.id = (G.gearCard ? G.gearCard.id : 0) + 1; c.t = 0; G.gearCard = c;
    G.gearBeam = { x: H.x, y: H.y, t: 0, g: g };
    G.lootSlowT = Math.max(G.lootSlowT || 0, 0.45);
    shake(0.35);   // R21b: no screen flash (it covered the whole field); the grade sound is revealFx's
    ring(H.x, H.y - 8, 4, 50, 0.55, GRADES[g].pc, 0);
    for (let k = 0; k < 16; k++) particle(H.x + rnd(-6, 6), H.y - rnd(0, 20), rnd(-30, 30), rnd(-110, -40), 0, 0.8, k & 1 ? GRADES[g].pc : C.CR, 1);
    lifeGear(g);   // R22
    powerBump();
  };
  return c;
}
function gearTick(rdt) {
  if (G.gearCard) { G.gearCard.t += rdt; if (G.gearCard.t > 2.6) G.gearCard = null; }
  if (G.gearBeam) { G.gearBeam.t += rdt; if (G.gearBeam.t > 0.9) G.gearBeam = null; }
}
// the look: cape + pauldrons (armour) behind/over the body, a glowing blade (weapon) in front
function drawGear(front) {
  if (!G.gear || H.st === H_DEAD) return;
  const HD = G.gearHold || {}, GV = { w: HD.w !== undefined ? HD.w : G.gear.w, a: HD.a !== undefined ? HD.a : G.gear.a };   // R25: a new piece shows on the hero at its reveal
  const x = Math.round(H.x + camX), y = Math.round(H.y + camY), f = H.face, t = G.time;
  if (!front) {
    if (G.gearBeam) {   // pillar of light on the hero for the pickup moment
      const b = G.gearBeam, a = 1 - b.t / 0.9, w = 6 + Math.round(b.t * 10);
      v.globalAlpha = a * 0.7; rectP(x - (w >> 1), 0, w, y, GRADES[b.g].pc); v.globalAlpha = a; rectP(x - 1, 0, 2, y, C.CR); v.globalAlpha = 1;
    }
    if (GV.a >= 3) {
      const c = GRADES[GV.a].pc, sw = Math.round(Math.sin(t * 6) * 1);
      rectP(x - f * 3 - (f > 0 ? 3 : 0), y - 14, 4, 11 + sw, c); rectP(x - f * 3 - (f > 0 ? 3 : 0), y - 4 + sw, 4, 1, C.K);
      if (GV.a >= 4) { v.globalAlpha = 0.25 + 0.1 * Math.sin(t * 5); ringP(H.x, H.y, 9, c, 1, t * 40, true); v.globalAlpha = 1; }
    }
    return;
  }
  if (GV.a >= 3) { const c = GRADES[GV.a].pc; rectP(x - 5, y - 14, 3, 2, c); rectP(x + 2, y - 14, 3, 2, c); rectP(x - 5, y - 15, 3, 1, C.CR); rectP(x + 2, y - 15, 3, 1, C.CR); }
  if (GV.w >= 3) {
    const c = GRADES[GV.w].pc, bx = x + f * 6, by = y - 8, fl = ((t * 10) | 0) & 1;
    for (let i = 0; i < 9; i++) rectP(bx + f * Math.round(i * 0.5), by - i, 1, 1, i > 6 && fl ? C.CR : c);
    rectP(bx - 1, by + 1, 3, 1, C.BR2);
    if (GV.w >= 4 && Math.random() < 0.3) particle(H.x + f * 8, H.y - 12 - rnd(0, 6), rnd(-8, 8), -20, 0, 0.35, c, 1);
  }
}

/* ---------------- C) the earned class choice ---------------- */
const ST_CLASS = 10;
const CLS_INFO = {
  blademaster: { role: '공격형', why: '적이 많을 때 · 넓게 빠르게 쓸어 담는다', tag: '무리 사냥' },
  reaper:      { role: '공격형', why: '오래 버티는 싸움 · 때릴수록 체력이 찬다', tag: '흡혈 사냥' },
  warden:      { role: '방어형', why: '정예·폭군 앞 · 맞아도 버티고 되돌려 준다', tag: '단단한 벽' },
  starseer:    { role: '지원형', why: '빠른 적이 많을 때 · 멀리서 쏘고 느리게 만든다', tag: '원거리 제어' },
};
const CLS = { on: false, opts: [], rec: 0, t: 0, picked: '' };
// R18 pacing: the class is earned, not handed out at wave 4. 숙련 fills from the fight (kills, elites, triples, cleared
// rooms); when it is full (and from wave MASTER_MINW) the choice opens once the room is cleared — never mid-fight.
let MASTER_NEED = 150, MASTER_MINW = 7;
const MASTER_PTS = { kill: 0.6, elite: 10, triple: 5, clear: 3 };
function masterAdd(k) { if (H.evolved) master2Add(k); if (H.evolved || G.daily) return; G.master = Math.min(MASTER_NEED, (G.master || 0) + MASTER_PTS[k]); masterCheck(); }
function masterCheck() {
  if (H.evolved || G.daily || G.clsPend || G.masterFull) return;
  if ((G.master || 0) >= MASTER_NEED && waveNo() >= MASTER_MINW) { G.clsPend = true; G.masterFull = true; toast('숙련 가득 · 방을 비우면 전직', 'y', 'icon_star', 2.4); }
}
function masterPct() { return Math.floor((G.master || 0) / MASTER_NEED * 100); }
function clsReset() { CLS.tier = 1; CLS.on = false; CLS.opts = []; CLS.t = 0; CLS.picked = ''; }
// one attack class and one defence/support class; which ones follows the symbols fate gave this run
function clsOffer() {
  const c = H.counts || [0, 0, 0, 0];
  const atk = (c[S_SKULL] | 0) > (c[S_SWORD] | 0) ? 'reaper' : 'blademaster';
  const def = (c[S_STAR] | 0) > (c[S_SHIELD] | 0) ? 'starseer' : 'warden';
  return [atk, def];
}
function clsOpen() {
  if (H.evolved || G.daily || CLS.on) return false;
  CLS.opts = clsOffer();
  // recommendation: low HP or an elite-heavy run -> the defence pick; otherwise the attack pick
  CLS.rec = H.hp / H.mhp < 0.6 ? 1 : 0;
  msgHoldForCards();   // R27-5: the wave clear waits behind the cards
  CLS.on = true; CLS.t = 0; G.state = ST_CLASS;
  input.stickId = -1; input.kx = input.ky = 0;
  sfx('card');
  return true;
}
function clsRows(cls) {
  const A = CLASSES[H.cls], B = CLASSES[cls];
  const hp0 = Math.round(H.mhp), hp1 = Math.round(gHp(B.hp * bal().hp + bal().life * (MS.life | 0)) + gearHp());
  return [
    ['공격력', Math.round(A.dmg * 10), Math.round(B.dmg * 10)],
    ['공격 속도', (1 / A.cd).toFixed(1), (1 / B.cd).toFixed(1)],
    ['베기 범위', A.arc + '°', B.arc + '°'],
    ['최대 체력', hp0, hp1],
  ];
}
function clsPick(i, auto) {
  if (!CLS.on) return false;
  if (CLS.tier === 2) return cls2Pick(CLS.opts[clamp(i | 0, 0, CLS.opts.length - 1)], auto);   // R27
  const cls = CLS.opts[clamp(i | 0, 0, 1)];
  CLS.on = false; CLS.picked = cls; G.state = ST_RUN;
  G.stats.clsPick = cls; G.stats.clsAuto = !!auto;
  evolveTo(cls);
  return true;
}
function clsUpdate(rdt) { if (!CLS.on) return; CLS.t += rdt; if (CLS.t >= 25) clsPick(CLS.rec, true); }
// the taunt tether (keeper → elite) and a red mark over the taunted elite; the scouting flight leaves a trail
function drawParty() {
  if (!COMP.on) return;
  const e = PARTY.tauntE;
  if (PARTY.tauntT > 0 && e && e.on) {
    const fl = ((G.time * 8) | 0) & 1;
    lineP(COMP.x, COMP.y - 10, e.x, e.y - e.def.h * 0.6, fl ? C.R3 : C.YL, true);
    const mx = Math.round(e.x + camX), my = Math.round(e.y - e.def.h - 8 + camY + Math.sin(G.time * 8) * 1.5);
    rectP(mx - 1, my - 6, 3, 5, C.R3); rectP(mx - 1, my + 1, 3, 2, C.R3); rectP(mx - 2, my - 7, 5, 1, C.K);
  }
  if (PARTY.scoutT > 0 && Math.random() < 0.5) particle(COMP.x + rnd(-3, 3), COMP.y - 8 + rnd(-3, 3), 0, 6, 0, 0.5, C.YL, 1);
}

/* ================================================================
   R22: the keeper's life. More moments it notices (each with a bank of 20+ lines in 04r_lines), small gestures over
   its head, and two things to do together.
   1) 새 상황: a room briefing a moment after the room's banner · the room cleared · a kill streak · a slot that drops
      several at once · the first kill of a run · a big hit taken · new gear · a deeper floor · the first sight of each
      kind of foe · the nemesis stepping out and falling · a class change · the fountain · the tyrant at half HP · a
      full gauge · the room's things (small chance) · quiet-time chatter by depth · a long idle · the hero falling.
   2) 몸짓: every line shows a small icon over the keeper (♥ ★ ! ♪ …), idle has its own little routine.
   3) 함께: dash through the keeper when no foe is near = a high five. After a cleared room the keeper sometimes
      brings a small find (gold, a herb, ore) and hands it over.
   4) 적의 말: the tyrant and the nemesis bark now and then (12 characters at most, floating over them).
   ================================================================ */
const LIFE = {
  briefT: 0, briefK: '', chatT: 0, chatK: '', floorT: 0, nemT: 0, nemNm: '', seen: {}, foeQ: [], kills: [], streakCd: 0,
  multiN: 0, multiT: 0, firstDone: false, hitCd: 0, readyCd: 0, readyWas: false, bossHalf: false, hi5Cd: 0, hi5: 0,
  flavAt: -99, gifts: 0, giftT: 0, gifted: 0, barkT: 4, nbarkT: 5, bossHp: 1, idleStep: 0, idleT: 0, propCd: {}, downSaid: false, log: [],
};
const EMO = { k: '', t: 0, life: 1 };
const EMO_OF = { joy: 'heart', cheer: 'star', worry: 'bang', calm: 'note', wow: 'star' };
function emote(k, t) { if (!k) return; EMO.k = k; EMO.t = EMO.life = t || 1.6; }
function lifeReset() {
  LIFE.briefT = 0; LIFE.chatT = 0; LIFE.floorT = 0; LIFE.nemT = 0; LIFE.seen = {}; LIFE.foeQ.length = 0; LIFE.kills.length = 0;
  LIFE.streakCd = 0; LIFE.multiN = 0; LIFE.multiT = 0; LIFE.firstDone = false; LIFE.hitCd = 0; LIFE.readyCd = 20; LIFE.readyWas = false;
  LIFE.bossHalf = false; LIFE.hi5Cd = 0; LIFE.hi5 = 0; LIFE.gifts = 0; LIFE.giftT = 0; LIFE.gifted = 0; LIFE.barkT = 4; LIFE.nbarkT = 5; LIFE.bossHp = 1;
  LIFE.flavAt = -99; LIFE.idleStep = 0; LIFE.idleT = 0; LIFE.propCd = {}; LIFE.downSaid = false; LIFE.log.length = 0; EMO.k = ''; EMO.t = 0;
  LIFE.cleanN = 0; LIFE.riskQ = false; LIFE.lowRoom = false; LIFE.curseWas = false; LIFE.floorRec = false;
  lnReset(); sitReset(); voxReset();
}
function lifeLog(k) { LIFE.log.push({ t: +G.time.toFixed(1), k: k }); if (LIFE.log.length > 80) LIFE.log.shift(); }
// flavour never pushes news aside: at most one flavour line per 12 s, only when nothing else was shown for 10 s, and not while the keeper
// has something real to say (an object nearby not yet told about, an unannounced elite, low HP). The moments the player
// caused (a high five, a gift and its amount), the tyrant at half, floors, the
// nemesis, the briefing) are not flavour.
const LIFE_CORE = { fun_rain: 1, fun_pots: 1, fun_shroom: 1, fun_star: 1, fun_sack: 1, fun_jelly: 1, fun_good: 1, fun_meh: 1, highfive: 1, gift_gold: 1, gift_heal: 1, gift_ore: 1, boss_half: 1, descend: 1, nem: 1, nemdown: 1, down: 1 };
for (const k in SIT) if (SIT[k].cls === 'N') LIFE_CORE[k] = 1;   // R24: every news situation of the registry
function keeperNews() {
  if (H.hp < H.mhp * 0.35) return true;
  for (const o of OBJ) if (!o.talked && o.k !== 'cage' && (!o.used || o.k === 'smith') && objActive(o) && nearObj(o, 200)) return true;
  for (const e of ENEMIES) if (liveFoe(e) && e.def.elite && !e.annc) return true;
  return false;
}
function lifeSay(key, v, mood, prio) {
  const flav = !LIFE_CORE[key] && (prio || 1) < 3;
  if (flav && (G.time - LIFE.flavAt < 12 || MSG.hist.length > 0 || keeperNews())) return false;   // only into a 10 s with nothing else shown
  const ok = compSay(key, v, mood, flav ? 1 : prio);
  if (ok) { lifeLog(key); if (flav) LIFE.flavAt = G.time; }
  return ok;
}

/* ---------------- hooks from the game ---------------- */
function lifeRoom(r) {
  if (!r) return;
  LIFE.lowRoom = false;   // R24: hp_back counts within one room
  LIFE.briefK = r.kind === 'zone' ? 'brief_' + r.zone : 'brief_' + r.kind;
  if (r.nem && G.nemRef) return;                     // the nemesis line takes the moment
  LIFE.briefT = 2.2;
}
function lifeClear() {
  if (!COMP.on) return;
  // R24: a close call and a clean room have their own lines (clear stays the fallback)
  const p = Math.round(H.hp / H.mhp * 100), clean = (G.cleanN | 0) > (LIFE.cleanN | 0); LIFE.cleanN = G.cleanN | 0;
  if (H.hp > 0 && p <= 20) sayKey('clear_close', { p: p }, 'worry');
  else if (clean && (LIFE.force || Math.random() < 0.5)) sayKey('clear_clean', null, 'joy');
  else if (LIFE.force || Math.random() < 0.7) lifeSay('clear', null, 'joy', 2);
  LIFE.chatT = 13 + Math.random() * 3;   // after the 12 s flavour gap of the 'done' line
  LIFE.chatK = G.depth >= 3 ? 'chat3' : G.depth === 2 ? 'chat2' : 'chat1';
  // a small find, now and then (two a floor at most)
  if (LIFE.gifts < 2 && Math.random() < (LIFE.force ? 1 : 0.22)) LIFE.giftT = 2.5;
}
function lifeKill(e) {
  const now = G.time;
  LIFE.kills.push(now); while (LIFE.kills.length && now - LIFE.kills[0] > 3) LIFE.kills.shift();
  if (!COMP.on) return;
  if (!LIFE.firstDone) { LIFE.firstDone = true; lifeSay('firstkill', null, 'cheer', 1); return; }
  if (DSRC === 1) { LIFE.multiN++; LIFE.multiT = 0.25; }
  if (LIFE.kills.length >= 6 && LIFE.streakCd <= 0 && DSRC !== 1) { LIFE.streakCd = 25; lifeSay('streak', null, 'wow', 2); }
  if (e && e.def.boss) LIFE.bossHalf = true;
}
function lifeHurt(dmg) {
  if (!COMP.on || LIFE.hitCd > 0 || H.hp <= 0) return;
  if (dmg >= H.mhp * 0.22) { LIFE.hitCd = 15; lifeSay('bighit', null, 'worry', 2); emote('sweat', 1.6); }
}
function lifeDown() {
  if (!COMP.on || LIFE.downSaid) return;
  LIFE.downSaid = true;
  const k = G.lastHit === 'boss' ? 'down_boss' : G.lastHit === 'elite' ? 'down_elite' : '';   // R24: who did it
  if (k) sayKey(k, null, 'worry'); else { compSay('down', null, 'worry', 3); lifeLog('down'); }
}
function lifeFloor() {
  // R24: a new deepest floor this run (past the best at the start): a toast now, the keeper's line with the floor line
  LIFE.floorRec = false;
  if (!G.recFDone && G.depth > (G.recF0 | 0)) { G.recFDone = true; LIFE.floorRec = true; }   // the toast comes with the line (after the floor's banner)
  LIFE.floorT = 1.6; LIFE.gifts = 0; LIFE.bossHalf = false; LIFE.bossHp = 1; }
function lifeNem(rec) { LIFE.nemT = 1.4; LIFE.nemNm = rec.nm; LIFE.briefT = 0; }
function lifeNemDown() { if (COMP.on) lifeSay('nemdown', null, 'joy', 3); }
function lifeFountain(heal) { if (COMP.on) lifeSay(heal ? 'heal' : 'buff', null, heal ? 'joy' : 'cheer', 1); }
function lifeGear(g) { if (COMP.on && g >= 1 && g <= 3) lifeSay('gear', { g: GRADES[g].n }, 'cheer', 2); }
function lifeClass(cls) { if (COMP.on && cls !== 'wanderer' && CLASSES[cls]) lifeSay('classup', { c: CLASSES[cls].title }, 'wow', 2); }
// the room's things: a small chance, and the same kind not again for 20 s
function lifeProp(k) {
  if (!COMP.on || G.state !== ST_RUN) return;
  if (LIFE.propCd[k] && G.time - LIFE.propCd[k] < 20) return;
  if (Math.random() > (LIFE.force ? 1 : 0.3)) return;
  LIFE.propCd[k] = G.time;
  lifeSay('prop_' + k, null, k === 'web' || k === 'bones' ? 'worry' : 'calm', 1);
}

/* ---------------- per frame ---------------- */
function lifeUpdate(dt) {
  if (EMO.t > 0) EMO.t -= dt;
  loreUpdate(dt);
  if (G.state !== ST_RUN) return;
  if (H.st === H_DEAD) { lifeDown(); return; }
  if (LIFE.streakCd > 0) LIFE.streakCd -= dt;
  if (LIFE.hitCd > 0) LIFE.hitCd -= dt;
  if (LIFE.readyCd > 0) LIFE.readyCd -= dt;
  if (LIFE.hi5Cd > 0) LIFE.hi5Cd -= dt;
  // a slot that dropped several at once: counted over a short window
  if (LIFE.multiT > 0) { LIFE.multiT -= dt; if (LIFE.multiT <= 0) { if (LIFE.multiN >= 4 && COMP.on) lifeSay('multi', { n: LIFE.multiN }, 'wow', 2); LIFE.multiN = 0; } }
  if (!COMP.on) return;
  voxUpdate(dt);   // R28: lines that wait for their moment (sets, a skill's first time, class2 stones, class record)
  // the floor line, the nemesis line, the room briefing: a moment after their banners
  if (LIFE.floorT > 0) {
    LIFE.floorT -= dt;
    if (LIFE.floorT <= 0) {   // R24: the record first, then what this depth brings (depthIdx 2/3/4), descend as the fallback
      if (LIFE.floorRec) toast('신기록 · 심연 ' + G.depth + '층', 'y', 'icon_star', 2);
      const di = depthIdx(G.depth), k = LIFE.floorRec ? 'rec_floor' : di === 2 ? 'descend_fast' : di === 3 ? 'boom' : di >= 4 ? 'abyss' : '';
      if (!k || !sayKey(k, { f: G.depth }, 'worry')) lifeSay('descend', { f: G.depth }, 'worry', 3);
    }
  }
  // R24: a new best wave this run (once), HP back from the brink within one room, the curse running out
  if (!G.recWDone && (G.recW0 | 0) > 0 && waveNo() > (G.recW0 | 0)) { G.recWDone = true; toast('신기록 · ' + waveNo() + '웨이브', 'y', 'icon_star', 2); sayKey('rec_wave', { n: waveNo() }, 'wow'); }
  if (H.hp > 0 && H.hp < H.mhp * 0.35) LIFE.lowRoom = true;
  else if (LIFE.lowRoom && H.hp >= H.mhp * 0.7) { LIFE.lowRoom = false; sayKey('hp_back', { p: Math.round(H.hp / H.mhp * 100) }, 'joy'); }
  if (LIFE.riskQ) { LIFE.riskQ = false; sayKey('risk', null, 'worry'); }   // chosen on the event screen: said back in the room
  const curse = !!(G.curseW && G.wave <= G.curseW);
  if (LIFE.curseWas && !curse) sayKey('curse_end', null, 'joy');
  LIFE.curseWas = curse;
  if (LIFE.nemT > 0) { LIFE.nemT -= dt; if (LIFE.nemT <= 0) lifeSay('nem', { m: LIFE.nemNm }, 'worry', 3); }
  if (LIFE.briefT > 0) { LIFE.briefT -= dt; if (LIFE.briefT <= 0 && LN[LIFE.briefK]) lifeSay('brief', { L: LIFE.briefK }, 'calm', 2); }
  // first sight of each kind of foe (once a run, while it is still on the field)
  for (const e of ENEMIES) {
    if (!liveFoe(e) || e.def.elite || e.def.boss) continue;
    const id = e.def.id; if (LIFE.seen[id]) continue;
    LIFE.seen[id] = 1; LIFE.foeQ.push({ k: 'foe_' + id, t: 6 });
  }
  if (LIFE.foeQ.length) {
    const q = LIFE.foeQ[0]; q.t -= dt;
    if (q.t <= 0) LIFE.foeQ.shift();
    else if (sayFree() && (SIT[q.k] && SIT[q.k].cls !== 'L' ? sayKey(q.k, null, 'wow') : lifeSay(q.k, null, 'worry', 1))) LIFE.foeQ.shift();
  }
  // the tyrant at half: R24 — updateBoss says boss_ph2 at that moment (boss_half stays only as the bank it was)
  // a full gauge: once in a while, only when it was not full a moment ago
  const full = SLOT.mom >= maxMom();
  if (full && !LIFE.readyWas && LIFE.readyCd <= 0 && !autoSpinOn() && ENEMIES.some(liveFoe)) { if (lifeSay('slotready', null, 'cheer', 1)) LIFE.readyCd = 45; }
  LIFE.readyWas = full;
  // quiet-time chatter while walking on
  if (LIFE.chatT > 0) { LIFE.chatT -= dt; if (LIFE.chatT <= 0 && !ENEMIES.some(liveFoe) && (LIFE.force || Math.random() < 0.55)) lifeSay('chat', { L: LIFE.chatK }, 'calm', 1); }
  // a gift after a cleared room
  if (LIFE.giftT > 0) { LIFE.giftT -= dt; if (LIFE.giftT <= 0) lifeGift(); }
  if (LIFE.bonusT > 0) { LIFE.bonusT -= dt; if (LIFE.bonusT <= 0) lifeSay('bonus', null, 'wow', 2); }
  // a long idle: the third line, and a small routine of gestures
  if (MIND.idleT > 35 && MIND.idleT - dt <= 35) lifeSay('idle3', null, 'calm', 1);
  if (MIND.idleT > 6) {
    LIFE.idleT -= dt;
    if (LIFE.idleT <= 0) { LIFE.idleT = 2.6 + Math.random() * 2; LIFE.idleStep++; emote(['note', 'zz', 'q', 'note', 'heart', 'zz'][LIFE.idleStep % 6], 1.8); }
  } else LIFE.idleT = 1;
  // a high five: dash through the keeper when no foe is near
  if (H.dashT > 0 && LIFE.hi5Cd <= 0 && !ENEMIES.some(liveFoe)) {   // between fights only
    const dx = H.x - COMP.x, dy = H.y - COMP.y;
    if (dx * dx + dy * dy < 11 * 11) lifeHighFive();
  }
  lifeBarks(dt);
}
function lifeHighFive() {
  LIFE.hi5Cd = 12; LIFE.hi5++; G.stats.hi5 = (G.stats.hi5 | 0) + 1; cntAdd('hi5', 1);
  const mx = (H.x + COMP.x) / 2, my = (H.y + COMP.y) / 2 - 12;
  numS(mx, my - 6, '짝!', 'y');
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; particle(mx, my, Math.cos(a) * 50, Math.sin(a) * 40, 60, 0.4, k & 1 ? C.YL : C.CR, 1); }
  sfx('ding'); shake(0.08);
  lifeSay('highfive', null, 'joy', 2); emote('heart', 2);
  aiLogPush('hi5');
}
function lifeGift() {
  if (!COMP.on || H.st === H_DEAD) return;
  const r = Math.random(), d = Math.max(1, G.depth | 0);
  let key, n;
  if (H.hp < H.mhp * 0.6 && r < 0.5) { key = 'gift_heal'; n = Math.round(H.mhp * 0.12); healHero(n, true); }
  else if (r < 0.75) { key = 'gift_gold'; n = curseGold(rndi(6, 14) * d); G.gold += n; num(H.x, H.y - 26, n, 'y', 1); }
  else { key = 'gift_ore'; n = rndi(1, 3); G.oreRun = (G.oreRun | 0) + n; numS(H.x, H.y - 26, '광석 +' + n, 'y'); }
  LIFE.gifts++; LIFE.gifted++;
  for (let k = 0; k < 8; k++) particle(COMP.x, COMP.y - 10, (H.x - COMP.x) * 2 + rnd(-10, 10), (H.y - COMP.y) * 2 - 30 + rnd(-10, 10), 40, 0.5, C.YL, 1);
  sfx('coin');
  if (!lifeSay(key, { n: n }, 'joy', 1)) lifeLog(key);   // the amount is on the field anyway; the line only into a quiet moment
  emote('gift', 2);
}
// the tyrant and the nemesis say something now and then (12 characters, over their heads)
function lifeBarks(dt) {
  const b = G.bossRef;
  if (b && b.on && b.st !== E_DIE && b.st !== E_SPAWN) {
    LIFE.barkT -= dt;
    const fr = b.hp / b.mhp;
    if (LIFE.bossHp - fr > 0.12 && LIFE.barkT < 4) { LIFE.bossHp = fr; LIFE.barkT = 5 + Math.random() * 2; const t = lnPick('tyr_hurt'); numS(b.x, b.y - b.def.h - 12, t, 'r'); lnShown(t); lifeLog('tyr_hurt'); }
    else if (LIFE.barkT <= 0) { LIFE.barkT = 5 + Math.random() * 3; const t = lnPick('tyr'); numS(b.x, b.y - b.def.h - 12, t, 'r'); lnShown(t); lifeLog('tyr'); }
  }
  const e = G.nemRef;
  if (e && e.on && e.st !== E_DIE && e.st !== E_SPAWN) {
    LIFE.nbarkT -= dt;
    if (LIFE.nbarkT <= 0) {
      LIFE.nbarkT = 7 + Math.random() * 4;
      const tr = e.nem && e.nem.tr && e.nem.tr.length ? NEM_TR[e.nem.tr[(Math.random() * e.nem.tr.length) | 0]] : null;
      const t = tr && tr.taunt && Math.random() < 0.4 ? tr.taunt : lnPick('nemb'); numS(e.x, e.y - e.def.h - 10, t, 'p'); lnShown(t); lifeLog('nemb');
    }
  }
}

/* ---------------- the gesture over the keeper's head ---------------- */
function drawEmote(x, y) {
  if (EMO.t <= 0 || !EMO.k) return;
  const a = Math.min(1, EMO.t / 0.3, (EMO.life - EMO.t) / 0.15 + 0.2);
  const yy = y - 17 - Math.round(Math.min(1, (EMO.life - EMO.t) * 6) * 2), xx = x - 11;   // beside the hood (the bubble sits above)
  v.globalAlpha = Math.max(0, a);
  rectP(xx - 4, yy - 4, 9, 8, C.K); rectP(xx - 3, yy - 3, 7, 6, C.CR); rectP(xx - 2, yy + 4, 2, 1, C.K);   // a small speech blob
  const k = EMO.k, P = function (dx, dy, w, h, c) { rectP(xx + dx, yy + dy, w, h, c); };
  if (k === 'heart') { P(-2, -2, 2, 2, C.R3); P(1, -2, 2, 2, C.R3); P(-2, -1, 5, 2, C.R3); P(-1, 1, 3, 1, C.R3); P(0, 2, 1, 1, C.R3); }
  else if (k === 'star') { P(0, -2, 1, 5, C.OR); P(-2, 0, 5, 1, C.OR); P(-1, -1, 3, 3, C.YL); }
  else if (k === 'bang') { P(0, -2, 1, 3, C.R2); P(0, 2, 1, 1, C.R2); }
  else if (k === 'note') { P(1, -2, 1, 4, C.V1); P(1, -2, 2, 1, C.V1); P(-1, 1, 2, 2, C.V1); }
  else if (k === 'zz') { P(-2, -2, 3, 1, C.B2); P(-1, -1, 1, 1, C.B2); P(-2, 0, 3, 1, C.B2); P(1, 0, 2, 1, C.B1); P(2, 1, 1, 1, C.B1); P(1, 2, 2, 1, C.B1); }
  else if (k === 'q') { P(-1, -2, 3, 1, C.V1); P(1, -1, 1, 1, C.V1); P(0, 0, 1, 1, C.V1); P(0, 2, 1, 1, C.V1); }
  else if (k === 'sweat') { P(0, -2, 1, 1, C.B3); P(-1, -1, 3, 2, C.B3); P(0, 1, 1, 1, C.B2); }
  else if (k === 'gift') { P(-2, -1, 5, 4, C.R2); P(0, -1, 1, 4, C.YL); P(-2, 0, 5, 1, C.YL); P(-1, -2, 1, 1, C.YL); P(1, -2, 1, 1, C.YL); }
  v.globalAlpha = 1;
}

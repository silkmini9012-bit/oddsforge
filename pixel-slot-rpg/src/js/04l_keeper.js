/* ================================================================
   R11: the lantern keeper (등불지기) is earned, reads the room, and fights.
   1) 해금: every run starts with the hero alone (no lines, taunts, questions or scouting). On a new save the keeper
      sits in a cage in the fork room (the 2nd room, waves 2-3): two guardians wake when the hero comes close; pick the
      lock (stand on the cage 2 s) or beat the guardians -> a short join scene (light, a line, the name) and it joins.
      Once rescued the bond is saved (MS.keeper): later runs still start alone, and the keeper catches up in the camp a
      few seconds in ("재회") — so the first room never feels like it was always there, and the rescue is never repeated.
   2) 상황 대사: one line at a time, read from real state (ore vs the smith's price, HP, foes around, elites and where,
      what each object does right now, open doors, torches, curse). The same line at most once per 12 s, never the same
      line twice in a row, and a line that calls for going somewhere only when that thing can be used.
   3) 전투: intercepts foes on the hero's flank / back (moves between, real damage, knockback + slow), cuts an elite's
      heavy blow on the hero (taunt + knockback), plants a light zone (attack speed + crit inside), lifts the curse for a
      while, lights one torch of the puzzle, binds one chest guardian, and pins the fountain / an affordable smith.
   ================================================================ */
const KEEP = { hintTxt: '', st: 'alone', testJoin: false, testOff: false, cage: null, reunT: 0, sceneT: 0, joinW: 0, joinT: -1, how: '', hintDone: false, noIcpt: false };
const KEEP_LIGHT = { as: 1.5, crit: 0.15, r: 30, life: 6, every: 13 };
function keeperStart() {
  KEEP.st = 'alone'; KEEP.cage = null; KEEP.reunT = 0; KEEP.sceneT = 0; KEEP.joinW = 0; KEEP.joinT = -1; KEEP.how = ''; KEEP.hintDone = false; KEEP.hintTxt = '';
  COMP.on = false;
  sayReset(); fightReset();
  const cage = OBJ.find(function (o) { return o.k === 'cage'; });
  if (KEEP.testJoin) {                                  // tests that are about something else start with the keeper at hand
    if (cage) OBJ.splice(OBJ.indexOf(cage), 1);
    keeperJoin(true, 'test');
    return;
  }
  if (MS.keeper) { if (cage) OBJ.splice(OBJ.indexOf(cage), 1); KEEP.reunT = 3.5; return; }
  KEEP.cage = cage || null;
}
// R11 balance: the lantern burns on fate. If no spin was made for KEEP_DIM s the keeper only throws its old weak bolt
// (no intercepts, no light zone) — an idle player is not carried through the camp by the keeper.
const KEEP_DIM = 20;
function keeperLit() { return G.time - (G.spinAt || 0) < KEEP_DIM; }
function keeperJoin(instant, how, x, y) {
  if (KEEP.st === 'joined') return false;
  KEEP.st = 'joined'; KEEP.how = how; KEEP.joinW = G.wave; KEEP.joinT = G.time;
  COMP.on = true;
  COMP.x = x !== undefined ? x : H.x - 14; COMP.y = y !== undefined ? y : H.y - 2;
  COMP.atkT = 1; COMP.bub.t = 0;
  PARTY.tauntCd = Math.max(PARTY.tauntCd, 6); ASK.cd = Math.max(ASK.cd, 14);
  if (how !== 'test' && !MS.keeper) { MS.keeper = 1; saveMeta(); }
  if (instant) return true;
  KEEP.sceneT = 1.8;
  G.slowT = Math.max(G.slowT || 0, 0.6);
  flash(C.YL, 0.3); sfx('legend');
  for (let k = 0; k < 3; k++) ring(COMP.x, COMP.y - 8, 4 + k * 3, 46 + k * 14, 0.6 + k * 0.15, k & 1 ? C.OR : C.YL, 0);
  burst(COMP.x, COMP.y - 10, 22, [C.YL, C.OR, C.CR], 70, 0.7);
  banner('등불지기 합류', 'y', how === 'reunion' ? '다시 만난 등불지기가 함께 갑니다' : '갇혀 있던 등불지기가 동료가 되었습니다', 'w', 1.8, 'icon_star', 3);
  compSay('join', how !== 'reunion' ? { L: 'join_rescue' } : (MS.stats && MS.stats.deepest >= 2 && Math.random() < 0.4 ? { L: 'join_reunion_m', f: MS.stats.deepest } : { L: 'join_reunion' }), 'joy', 3);
  return true;
}
// the cage (new save) / the reunion (bonded save)
function keeperUpdate(dt, rdt) {
  if (rdt === undefined) rdt = dt;
  if (KEEP.sceneT > 0) KEEP.sceneT -= dt;
  if (G.state !== ST_RUN || H.st === H_DEAD) return;
  if (KEEP.st === 'joined') { fightUpdate(dt); return; }
  if (KEEP.reunT > 0) {
    const camp = RT.rooms[0];
    if (!TUT.on && camp && RT.cur === camp.id && G.bonusT <= 0) { KEEP.reunT -= dt; if (KEEP.reunT <= 0) keeperJoin(false, 'reunion', camp.cx, camp.wy1 - 6); }
    return;
  }
  const o = KEEP.cage; if (!o || o.used) return;
  // first run: when the camp opens, a pin on the cage and one guiding line (the keeper is not here to say it)
  if (!KEEP.hintDone && G.travel && RT.from === 0 && RT.rooms[o.room]) {
    KEEP.hintDone = true;
    AI.pins.push({ x: o.x, y: o.y, label: '갇힌 등불지기', t: 1e9, id: -1, keep: true });
    if (!MS.keeperHint) { MS.keeperHint = 1; saveMeta(); KEEP.hintTxt = '갈림길 방에 등불지기가 갇혀 있다 · 핀 쪽으로 가서 구해 주세요'; HINT.q.push(KEEP.hintTxt); }
  }
  if (RT.cur !== o.room) { o.t = Math.max(0, o.t - dt); return; }
  const dx = o.x - H.x, dy = o.y - H.y, d = Math.sqrt(dx * dx + dy * dy);
  if (o.st === 0 && d < 90) {
    o.st = 1;
    for (let i = 0; i < 2; i++) { const a = i * 3.1416 + 0.3, e = spawnEnemy(2, o.x + Math.cos(a) * 26, o.y + Math.sin(a) * 18, i === 0 ? 1 : 0); if (e) e.cage = o.id; }
    banner('갇힌 등불지기', 'c', '자물쇠를 2초 풀거나 수호자 2기를 물리치세요', 'w', 1.6, 'icon_star', 3);
    sfx('boss'); shake(0.25);
  }
  let left = 0; if (o.st === 1) for (const e of ENEMIES) if (e.on && e.cage === o.id && e.st !== E_DIE) left++;
  if (d < 22) {
    o.t += rdt;                                   // real seconds: slow-motion never stretches the lock
    if (!WD.near) WD.near = { key: 'cage' + o.id + '_' + Math.ceil((2 - o.t) * 10), s: '갇힌 등불지기 · 자물쇠 푸는 중 ' + Math.max(0, 2 - o.t).toFixed(1) + '초' };
    if (o.t >= 2) return keeperFree(o, 'lock');
  } else {
    o.t = Math.max(0, o.t - rdt * 0.5);             // a bump off the cage does not throw the progress away
    if (!WD.near && d < 70) WD.near = { key: 'cagef' + o.id + '_' + left, s: '갇힌 등불지기 · 우리 위에 2초 서 있거나 수호자 ' + left + '기를 물리치세요' };
  }
  if (o.st === 1 && left === 0) keeperFree(o, 'guards');
}
function keeperFree(o, how) {
  o.used = true; o.st = 2; o.res = how;
  for (let i = AI.pins.length - 1; i >= 0; i--) if (AI.pins[i].keep) AI.pins.splice(i, 1);
  keeperJoin(false, 'rescue', o.x, o.y + 4);
  return true;
}
function drawCage(o, x, y, t) {
  const fl = ((t * 6) | 0) & 1;
  if (!o.used) {
    // the keeper inside, lantern dim
    rectP(x - 3, y - 12, 7, 10, C.V1); rectP(x - 3, y - 14, 7, 3, C.V2); rectP(x - 2, y - 11, 5, 3, C.K); rectP(x, y - 10, 2, 1, C.YL);
    rectP(x + 5, y - 9, 2, 3, fl ? C.OR : C.BR2);
    for (let k = -7; k <= 7; k += 3) rectP(x + k, y - 20, 1, 20, C.SV);
    rectP(x - 8, y - 21, 17, 2, C.SV); rectP(x - 8, y - 1, 17, 2, C.D3);
    if (o.t > 0) { const n = Math.round(o.t / 2 * 24); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / 24 * 6.283; rectP(x + Math.cos(a) * 13, y - 10 + Math.sin(a) * 13, 1, 1, C.YL); } }
    // the rescue pin, always over the cage
    const py = y - 30 - Math.round(Math.abs(Math.sin(t * 4)) * 3);
    rectP(x - 3, py - 6, 7, 6, C.B3); rectP(x - 2, py - 5, 5, 4, C.CR); rectP(x - 1, py, 3, 2, C.B3); rectP(x, py + 2, 1, 2, C.B3);
  } else {
    rectP(x - 8, y - 1, 17, 2, C.D3); for (let k = -7; k <= 7; k += 3) rectP(x + k, y - 4 - (k & 2), 1, 3 + (k & 2), C.SV);
  }
}

/* ---------------- 2) situational lines ---------------- */
const SAY = { k: {}, tx: {}, lastK: '', lastTx: '', log: [], gap: 0, t: 0 };
function sayReset() { SAY.k = {}; SAY.tx = {}; SAY.lastK = ''; SAY.lastTx = ''; SAY.log.length = 0; SAY.gap = 2; SAY.t = 0; }
// every keeper line goes through here: the same line (by key or by text) at most once per 12 s, never twice in a row
function compSay(key, text, mood, prio) {
  if (!COMP.on) return false;
  const now = G.time;
  if (key === SAY.lastK) return false;
  // chatter (prio 1) only into a quiet channel, so it never crowds out a reaction (prio 2+) in the 3-per-10 s budget
  if ((prio || 1) <= 1 && (msgBusy() || MSG.q.length || MSG.hist.length >= 2)) return false;
  if (SAY.k[key] !== undefined && now - SAY.k[key] < 12) return false;
  // R22: no text (or the facts as an object) -> one line drawn from the key's bank of 20+ (04r_lines)
  const raw = text === undefined || text === null || typeof text === 'object' ? lnPick((text && text.L) || key, text) : text;
  const s = aiText(raw, 24);
  if (!s || s === SAY.lastTx) return false;
  if (SAY.tx[s] !== undefined && now - SAY.tx[s] < 12) return false;
  const r = aiAct({ cmd: 'say', text: s, mood: mood || 'calm', prio: prio || 1 });
  if (!r.ok) { LN_LAST = null; return false; }
  SAY.k[key] = now; SAY.tx[s] = now; SAY.lastK = key; SAY.lastTx = s; SAY.gap = 3;
  SAY.log.push({ t: +now.toFixed(1), k: key, s: s }); if (SAY.log.length > 80) SAY.log.shift();
  if (typeof lnShown === 'function') SAY.fresh = lnShown(raw);   // R24: 동료 어록 (true = heard for the first time)
  if (SAY.fresh) LORE.newT = 1.2;
  if (typeof emote === 'function') emote(EMO_OF[mood] || '', 1.6);
  return true;
}
function dirWord(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? '왼쪽' : '오른쪽') : (dy < 0 ? '위쪽' : '아래쪽'); }
function objActive(o) { return o.room < 0 || !!RT.act[o.room]; }
function sayFree() { return !MSG.cur && !MSG.q.length && !ASK.cur && !EXPL.cur && !TUT.on && SAY.gap <= 0; }
// the facts right now -> at most one line (highest first). Every branch says only what is true at this moment.
function keeperLines(dt) {
  if (SAY.gap > 0) SAY.gap -= dt;
  SAY.t -= dt; if (SAY.t > 0) return; SAY.t = 0.5;
  if (!COMP.on || G.state !== ST_RUN || H.st === H_DEAD || KEEP.sceneT > 0 || !sayFree()) return;
  // walking to the next room: the room's own banner comes at the door, so the keeper only explains a fork it stands at
  if (G.travel) {
    const f = RT.rooms[RT.from];
    // R14: no fork line here (the door cards and the first explanation say it)
    return;
  }
  const hp = H.hp / H.mhp, pct = Math.round(hp * 100), have = oreHave();
  let foes = 0, q = [0, 0, 0, 0], elite = null;
  for (const e of ENEMIES) {
    if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue;
    const dx = e.x - H.x, dy = e.y - H.y, d2 = dx * dx + dy * dy;
    if (d2 < 48 * 48) { foes++; q[(dx < 0 ? 0 : 1) + (dy < 0 ? 0 : 2)] = 1; }
    if (e.def.elite && !e.annc && d2 < 160 * 160) elite = e;
  }
  const quads = q[0] + q[1] + q[2] + q[3];
  // HP low: the fountain if one is usable nearby, else a plain warning
  if (hp < 0.35) {
    const f = OBJ.find(function (o) { return o.k === 'fountain' && !o.used && objActive(o) && nearObj(o, 260); });
    if (f) { if (compSay('hpf', { p: pct }, 'worry', 2)) aiAct({ cmd: 'pin', x: f.x, y: f.y, label: '버프 샘' }); return; }
    if (foes >= 2 && compSay('hp', { p: pct }, 'worry', 2)) return;
  }
  // surrounded: the keeper really pulls the closest three
  if (foes >= 4 && quads >= 3 && FT.mobCd <= 0) { if (compSay('mob', null, 'worry', 2)) fightMobTaunt(); return; }
  if (elite) { elite.annc = true; if (compSay('elite', { d: dirWord(elite.x - H.x, elite.y - H.y) }, 'worry', 2)) return; }
  // objects near the hero, each said once, only what it does right now
  for (const o of OBJ) {
    if (o.talked || !objActive(o) || !nearObj(o, 200)) continue;
    if (o.k === 'smith' && !o.used) {
      if (have < SMITH_COST) { if (compSay('smithx', { n: SMITH_COST - have }, 'calm', 1)) { o.talked = true; return; } }
      else if (compSay('smith', { n: have }, 'cheer', 1)) { o.talked = true; aiAct({ cmd: 'pin', x: o.x, y: o.y, label: '대장장이' }); return; }
      continue;
    }
    if (o.used || o.k === 'cage') continue;
    let s = '', k = 'o_' + o.k;
    if (o.k === 'altar') s = '피의 제단이야, 성공 확률 70%';
    else if (o.k === 'stele') s = '비석 앞에 2초 서 있으면 읽혀';
    else if (o.k === 'chest' && o.st === 0) s = '봉인 상자야, 건드리면 수호자 3기';
    else if (o.k === 'fountain') { s = hp < 0.7 ? '샘을 쓰면 체력 30% 회복돼' : '샘은 지금 쓰면 공격 +25%야'; k += hp < 0.7 ? 'h' : 'a'; }
    else if (o.k === 'torch' && WD.torch.cd <= 0 && WD.torch.lit === 0) s = '횃불 3개를 20초 안에 밝혀야 해';
    else if (o.k === 'portal') s = '포탈이 열렸어, 들어가자';
    if (s && compSay(k, null, 'cheer', 1)) { o.talked = true; o.found = true; aiAct({ cmd: 'pin', x: o.x, y: o.y, label: OBJ_PIN[o.k] }); return; }
  }
  const T = WD.torch;
  if (T.t > 0 && T.t < 9 && T.lit < 3 && compSay('torcht', { n: 3 - T.lit, s: Math.ceil(T.t) }, 'worry', 1)) return;
  if (cursed() && !(FT.cleanT > 0) && compSay('curse', null, 'worry', 1)) return;
}

/* ---------------- 3) the keeper fights ---------------- */
const FT = { icpt: 0, icptE: null, icptT: 0, icptCd: 0, intr: 0, intrCd: 0, zone: null, zoneCd: 6, zones: 0, cleanT: 0, cleanCd: 0, cleans: 0, torchO: null, torchDone: false, torchLit: 0, binds: 0, mobCd: 0, mobs: 0, swIn: 0, swOut: 0, tIn: 0, tOut: 0 };
function fightReset() {
  FT.icpt = 0; FT.icptE = null; FT.icptT = 0; FT.icptCd = 0; FT.intr = 0; FT.intrCd = 0; FT.zone = null; FT.zoneCd = 6; FT.zones = 0;
  FT.cleanT = 0; FT.cleanCd = 0; FT.cleans = 0; FT.torchO = null; FT.torchDone = false; FT.torchLit = 0; FT.binds = 0; FT.mobCd = 0; FT.mobs = 0;
  FT.swIn = 0; FT.swOut = 0; FT.tIn = 0; FT.tOut = 0;
}
function liveFoe(e) { return e && e.on && e.st !== E_DIE && e.st !== E_SPAWN; }
// a foe on the hero's flank or back: within 56 of the hero, at least 70 degrees off where the hero faces
function flanker() {
  let fx = H.mvx, fy = H.mvy; if (!fx && !fy) { fx = H.face; fy = 0; }
  const fl = Math.sqrt(fx * fx + fy * fy) || 1; fx /= fl; fy /= fl;
  let best = null, bd = 56 * 56;
  for (const e of ENEMIES) {
    if (!liveFoe(e) || e.def.boss || e.stunT > 0 || (e.tauntT > 0.3 && e !== FT.icptE)) continue;   // already pulled off the hero
    const dx = e.x - H.x, dy = e.y - H.y, d2 = dx * dx + dy * dy;
    if (d2 >= bd) continue;
    const d = Math.sqrt(d2) || 1;
    if ((dx * fx + dy * fy) / d > 0.34) continue;          // in front: the hero handles it
    best = e; bd = d2;
  }
  return best;
}
function inLight() { const z = FT.zone; if (!z || !COMP.on) return false; const dx = H.x - z.x, dy = H.y - z.y; return dx * dx + dy * dy < z.r * z.r; }
function lightAs() { return inLight() ? KEEP_LIGHT.as : 1; }
function lightCrit() { return inLight() ? KEEP_LIGHT.crit : 0; }
function fightUpdate(dt) {
  if (tutHold()) return;
  if (FT.icptCd > 0) FT.icptCd -= dt;
  if (FT.intrCd > 0) FT.intrCd -= dt;
  if (FT.mobCd > 0) FT.mobCd -= dt;
  if (FT.cleanCd > 0) FT.cleanCd -= dt;
  if (FT.cleanT > 0) FT.cleanT -= dt;
  const anyFoe = ENEMIES.some(liveFoe);
  // intercept the flank / the back
  if (FT.icptE && (!liveFoe(FT.icptE) || FT.icptT <= 0)) FT.icptE = null;
  // pulled away from the hero (chasing the keeper, 50+ px off): move on to the next flanker
  if (FT.icptE && FT.icptE.tauntT > 0.3 && Math.hypot(FT.icptE.x - H.x, FT.icptE.y - H.y) > 50) FT.icptE = null;
  if (FT.icptT > 0) FT.icptT -= dt;
  const lit = keeperLit();
  if (!lit) FT.icptE = null;
  if (!lit && !FT.dimSaid && anyFoe && !G.travel && compSay('dim', null, 'worry', 1)) FT.dimSaid = true;
  if (lit) FT.dimSaid = false;
  if (lit && !FT.icptE && !KEEP.noIcpt && PARTY.scoutT <= 0 && !FT.torchO) {
    const e = flanker();
    if (e) {
      FT.icptE = e; FT.icptT = 2.2;
      if (e.icpt !== true) { e.icpt = true; FT.icpt++; }
      if (FT.icptCd <= 0) { FT.icptCd = 10; compSay('icpt', null, 'worry', 1); }
    }
  }
  // cut an elite's heavy blow aimed at the hero: taunt + knockback, the swing never lands
  if (FT.intrCd <= 0) {
    for (const e of ENEMIES) {
      if (!liveFoe(e) || !e.def.elite || e.st !== E_ATK || e.struck || e.tauntT > 0) continue;
      const dx = e.x - H.x, dy = e.y - H.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 34) continue;
      e.st = E_MOVE; e.at = 0; e.cd = 1.6; e.tauntT = 2.5;
      e.kx += dx / d * 260; e.ky += dy / d * 260;
      COMP.x = e.x - dx / d * 10; COMP.y = e.y - dy / d * 6;
      ring(e.x, e.y - e.def.h * 0.6, 4, 28, 0.4, C.YL, 0); burst(e.x, e.y - 8, 10, [C.YL, C.CR], 60, 0.4); sfx('nova'); shake(0.2);
      FT.intr++; FT.intrCd = 6;
      compSay('intr', null, 'cheer', 2);
      aiLogPush('interrupt');
      break;
    }
  }
  // the light zone: in a fight, every KEEP_LIGHT.every s, where the hero stands
  if (FT.zone) { FT.zone.t -= dt; if (FT.zone.t <= 0) FT.zone = null; }
  if (FT.zoneCd > 0) FT.zoneCd -= dt;
  else if (lit && anyFoe && !G.travel && foesNear(90) >= 2) {
    FT.zone = { x: H.x, y: H.y, r: KEEP_LIGHT.r, t: KEEP_LIGHT.life }; FT.zoneCd = KEEP_LIGHT.every; FT.zones++;
    ring(H.x, H.y, 4, KEEP_LIGHT.r, 0.4, C.YL, 0); sfx('buff');
    compSay('zone', null, 'cheer', 1);
  }
  if (inLight()) FT.tIn += dt; else FT.tOut += dt;
  // the curse: lifted for 6 s every 16 s
  if (G.curseW && G.wave <= G.curseW && FT.cleanCd <= 0 && FT.cleanT <= 0) {
    FT.cleanT = 6; FT.cleanCd = 16; FT.cleans++;
    ring(H.x, H.y - 6, 4, 36, 0.5, C.CR, 0); sfx('buff');
    compSay('clean', null, 'calm', 2);
  }
  // the torch puzzle: once it is running, the keeper lights the unlit torch farthest from the hero (once per attempt)
  const T = WD.torch;
  if (T.lit === 0) FT.torchDone = false;
  if (!FT.torchO && !FT.torchDone && !KEEP.noTorch && T.t > 0 && T.lit >= 1 && T.lit < 3) {
    let best = null, bd = -1;
    for (const o of OBJ) { if (o.k !== 'torch' || o.used || !objActive(o)) continue; const d = (o.x - H.x) * (o.x - H.x) + (o.y - H.y) * (o.y - H.y); if (d > bd) { bd = d; best = o; } }
    if (best) { FT.torchO = best; FT.torchDone = true; compSay('torch', null, 'cheer', 2); }
  }
  if (FT.torchO) {
    const o = FT.torchO;
    if (o.used || T.t <= 0) FT.torchO = null;
    else if (Math.abs(COMP.x - o.x) < 7 && Math.abs(COMP.y - (o.y + 2)) < 7) { FT.torchO = null; FT.torchLit++; torchLight(o); }
  }
}
// called from compUpdate's target choice: the torch errand, then the interception spot
function fightTarget(o) {
  if (FT.torchO) { o.x = FT.torchO.x; o.y = FT.torchO.y + 2; return true; }
  const e = FT.icptE;
  if (e && liveFoe(e)) { const dx = H.x - e.x, dy = H.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1; o.x = e.x + dx / d * 9; o.y = e.y + dy / d * 6; return true; }
  return false;
}
// the keeper's bolt: the intercepted foe first (faster, harder, pushes it off the hero), else the nearest
function fightBolt() {
  const e = FT.icptE;
  if (e && liveFoe(e)) {
    const dx = e.x - COMP.x, dy = e.y - COMP.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 60) {
      const hx = e.x - H.x, hy = e.y - H.y, hl = Math.sqrt(hx * hx + hy * hy) || 1;
      COMP.atkT = 0.55; COMP.beam.t = 0.12; COMP.beam.x = e.x; COMP.beam.y = e.y - e.def.h * 0.5;
      DSRC = 3; damageEnemy(e, H.def.dmg * heroDmgMult() * KEEP_ICPT, false, hx / hl * 70, hy / hl * 70, false); DSRC = 2;
      e.slowT = Math.max(e.slowT, 0.8);
      e.tauntT = Math.max(e.tauntT || 0, 1.0);          // it turns on the keeper instead of the hero's back
      return true;
    }
  }
  return false;
}
// surrounded: the three closest non-elite foes chase the keeper for 2.5 s
function fightMobTaunt() {
  const L = ENEMIES.filter(function (e) { return liveFoe(e) && !e.def.boss && !e.def.elite; }).sort(function (a, b) { return Math.hypot(a.x - H.x, a.y - H.y) - Math.hypot(b.x - H.x, b.y - H.y); }).slice(0, 3);
  for (const e of L) { e.tauntT = 2.5; ring(e.x, e.y - 6, 3, 14, 0.3, C.R3, 0); }
  FT.mobCd = 14; FT.mobs++;
  aiLogPush('mob');
}
// a sealed chest: one guardian is bound in light for 7 s
function keeperBind(o) {
  if (!COMP.on) return false;
  const e = ENEMIES.find(function (e) { return e.on && e.chest === o.id && e.st !== E_DIE; });
  if (!e) return false;
  e.stunT = 7; e.bound = true; FT.binds++;
  if (e.st === E_SPAWN) { e.st = E_MOVE; e.at = 0; }   // a stunned foe skips its spawn step: it must stay hittable
  compSay('bind', null, 'cheer', 2);
  return true;
}
function drawKeeperFx() {
  const z = FT.zone;
  if (z && COMP.on) {
    const a = Math.min(1, z.t / 0.6);
    v.globalAlpha = 0.18 * a; v.fillStyle = PAL[C.YL];
    for (let yy = -z.r; yy <= z.r; yy += 2) { const w = Math.sqrt(z.r * z.r - yy * yy); v.fillRect(Math.round(z.x - w + camX), Math.round(z.y + yy * 0.8 + camY), Math.round(w * 2), 1); }
    v.globalAlpha = 0.8 * a; ringP(z.x, z.y, z.r, C.YL, 2, G.time * 30, true); v.globalAlpha = 1;
  }
  if (!COMP.on) return;
  const e = FT.icptE;
  if (e && liveFoe(e)) { const mx = Math.round(e.x + camX), my = Math.round(e.y - e.def.h - 5 + camY); rectP(mx - 2, my, 5, 1, C.B3); rectP(mx, my - 2, 1, 5, C.B3); }
  for (const b of ENEMIES) if (b.on && b.bound && b.stunT > 0) lineP(COMP.x, COMP.y - 10, b.x, b.y - b.def.h * 0.5, ((G.time * 10) | 0) & 1 ? C.YL : C.CR, true);
}

/* ================================================================
   R9-B/C: window.FateAI — one intervention interface for every brain.

   CONTRACT (the built-in CompanionBrain and any external LLM adapter use exactly this, nothing else):
     FateAI.read()      -> plain JSON snapshot (safe to JSON.stringify and send to a model):
                           { v, t, state, paused, hero{hp,mhp,hpPct,x,y,cls,title,invuln,dashReady},
                             wave, waves, depth, camera{x,y,w,h},
                             build{blade,wake,mythic,cores[],auras[],reels[],relics{},class},
                             enemies[{kind,x,y,dist,hpPct,danger,elite,boss}] (nearest 8), enemyCount,
                             boss{hpPct,x,y,dist}|null, objects[{kind,grade,x,y,dist}] (nearest 8), pins[],
                             events[{t,type,data}] (last 12), companion{x,y,rescueReady,jointReady,triples,bubble} }
     FateAI.act(cmd)    -> {ok:true} | {ok:false, err}. cmd = { cmd: name, ...args }:
                           say{text,mood}      mood: joy|cheer|worry|calm|wow — a 1-line bubble over the companion
                           joint{skillId}      'lantern_strike' — only when companion.jointReady (3 triples banked)
                           rescue{}            once per sortie, only at hero HP <= 20%: 3 s invulnerable + 0.8 s cut-in
                           spawn{kind,n}       kind: swarm (n 1..8) | elite (n 1..2) | goblin (n 1) — 10 s cooldown
                           pin{x,y,label}      a discovery pin in world coords (max 3, 8 s)
                           buff{kind,dur}      kind: atk (+25% dmg) | speed (+30%) | shield (25% max HP) | regen (3%/s); dur 1..10 s
                           reward{grade}       drop a spoil of grade 1..4 next to the hero — 20 s cooldown
                           hint{text}          a one-line hint (3 s)
                           Anything else is ignored and written to FateAI.log (never thrown, never console.error).
                           Text is Korean only: Latin letters are stripped; empty text is rejected.
     FateAI.on(ev, fn)  -> unsubscribe function. ev: legendary | lowhp | boss | jackpot | triple3
                           (also: survive | nohit | transform). fn(data, ev). Errors inside fn are logged.
   ================================================================ */
const AI_EVENTS = ['legendary', 'lowhp', 'boss', 'jackpot', 'triple3', 'survive', 'nohit', 'transform'];
const AI_MOODS = { joy: 'icon_heart', cheer: 'icon_star', worry: 'icon_shield', calm: 'icon_gem', wow: 'icon_gold' };
const AI = { subs: {}, evq: [], log: [], buf: { atk: 0, speed: 0, regen: 0 }, pins: [], spawnCd: 0, rewardCd: 0, nAct: 0, debug: false, pinHit: 0 };

function aiLog(cmd, ok, err) {
  const e = { t: +G.time.toFixed(2), cmd: cmd, ok: ok }; if (err) e.err = err;
  AI.log.push(e); if (AI.log.length > 60) AI.log.shift();
  if (AI.debug) console.info('[FateAI.act]', JSON.stringify(e));
  return ok ? { ok: true } : { ok: false, err: err };
}
function aiEmit(type, data) {
  AI.evq.push({ t: +G.time.toFixed(2), type: type, data: data || {} }); if (AI.evq.length > 12) AI.evq.shift();
  const L = AI.subs[type]; if (!L) return;
  for (const fn of L.slice()) { try { fn(data || {}, type); } catch (e) { aiLog('on:' + type, false, 'handler_error'); } }
}
function aiText(s, max) { return String(s == null ? '' : s).replace(/[A-Za-z]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }
function aiReset() {
  AI.evq.length = 0; AI.pins.length = 0; AI.buf.atk = AI.buf.speed = AI.buf.regen = 0; AI.spawnCd = 0; AI.rewardCd = 0;
  compReset();
}
function aiUpdate(dt) {
  if (AI.spawnCd > 0) AI.spawnCd -= dt;
  if (AI.rewardCd > 0) AI.rewardCd -= dt;
  for (const k in AI.buf) if (AI.buf[k] > 0) AI.buf[k] -= dt;
  if (AI.buf.regen > 0 && H.st !== H_DEAD) H.hp = Math.min(H.mhp, H.hp + H.mhp * 0.03 * dt);
  for (let i = AI.pins.length - 1; i >= 0; i--) {
    const p = AI.pins[i], dx = p.x - H.x, dy = p.y - H.y;
    if (p.keep) continue;                                  // R11: the rescue pin stays until the keeper is free
    p.t -= dt;
    if (dx * dx + dy * dy < 22 * 22) { AI.pins.splice(i, 1); AI.pinHit++; sfx('ding'); continue; }   // the hero reached it
    if (p.t <= 0) AI.pins.splice(i, 1);
  }
}
function aiDmgMul() { return AI.buf.atk > 0 ? 1.25 : 1; }
function aiSpdMul() { return AI.buf.speed > 0 ? 1.3 : 1; }

function aiRead() {
  const hx = H.x, hy = H.y, en = [];
  let cnt = 0;
  for (const e of ENEMIES) {
    if (!e.on || e.st === E_DIE) continue; cnt++;
    const dx = e.x - hx, dy = e.y - hy, d = Math.sqrt(dx * dx + dy * dy);
    en.push({ kind: e.def.id || 'enemy', x: Math.round(e.x), y: Math.round(e.y), dist: Math.round(d), hpPct: +(e.hp / (e.mhp || e.hp || 1)).toFixed(2), danger: +clamp((e.def.boss ? 1 : e.def.elite ? 0.7 : 0.3) + (60 - d) / 120, 0, 1).toFixed(2), elite: !!e.def.elite, boss: !!e.def.boss });
  }
  en.sort(function (a, b) { return a.dist - b.dist; });
  const ob = [];
  for (const o of ORBS) {
    if (!o.on || (o.k !== 6 && o.k !== 7)) continue;
    const dx = o.x - hx, dy = o.y - hy;
    ob.push({ kind: o.k === 7 ? 'chest' : 'loot', grade: o.val | 0, x: Math.round(o.x), y: Math.round(o.y), dist: Math.round(Math.sqrt(dx * dx + dy * dy)) });
  }
  for (const w of worldObjects(hx, hy)) ob.push(w);    // R9-2: altars, steles, chests, smith, torches, fountains, portal
  ob.sort(function (a, b) { return a.dist - b.dist; });
  const b = G.bossRef && G.bossRef.on && G.bossRef.st !== E_DIE ? G.bossRef : null;
  const SN = { 0: 'title', 1: 'run', 3: 'gameover', 4: 'evolve', 5: 'forge', 7: 'decide', 9: 'event' };
  return {
    mind: mindRead(), secrets: secRead(),   // R21
    v: 1, t: +G.time.toFixed(2), state: SN[G.state] || String(G.state), paused: !!G.paused,
    hero: { hp: Math.round(H.hp), mhp: Math.round(H.mhp), hpPct: +(H.hp / H.mhp).toFixed(3), x: Math.round(hx), y: Math.round(hy), cls: H.cls, title: CLASSES[H.cls].title, invuln: H.iT > 0 || H.dashT > 0, dashReady: true },
    wave: G.wave, waves: WAVE_COUNT, depth: G.depth || 1,
    camera: { x: Math.round(CAM.x), y: Math.round(CAM.y), w: BVIEW.bw, h: BVIEW.bh },  // world coords, same space as hero.x/y
    build: { class: H.cls, blade: bladeT(), wake: wakeLv(), mythic: G.mythic >= 0 ? MYTHICS[G.mythic].id : null, cores: Array.from(H.cores), auras: Array.from(H.auraLv), reels: MS.reels.map(function (r) { return { sym: r.s, lv: r.l }; }), relics: Object.assign({}, MS.relics) },
    enemies: en.slice(0, 8), enemyCount: cnt,
    boss: b ? { hpPct: +(b.hp / (b.mhp || 1)).toFixed(3), x: Math.round(b.x), y: Math.round(b.y), dist: Math.round(Math.hypot(b.x - hx, b.y - hy)) } : null,
    objects: ob.slice(0, 12), pins: AI.pins.map(function (p) { return { x: p.x, y: p.y, label: p.label, t: +p.t.toFixed(1) }; }),
    events: AI.evq.map(function (e) { return { t: e.t, type: e.type, data: e.data }; }),
    companion: { x: Math.round(COMP.x), y: Math.round(COMP.y), rescueReady: !COMP.rescued, jointReady: COMP.tri >= 3, triples: COMP.tri, bubble: COMP.bub.t > 0 ? COMP.bub.s : '' },
  };
}

function aiAct(c) {
  AI.nAct++;
  if (!c || typeof c !== 'object' || typeof c.cmd !== 'string') return aiLog('?', false, 'bad_command');
  const k = c.cmd, run = G.state === ST_RUN && H.st !== H_DEAD;
  if (k === 'say') {
    const s = aiText(c.text, 24); if (!s) return aiLog(k, false, 'empty_text');
    if (!COMP.on) return aiLog(k, false, 'no_companion');   // R11: no keeper yet, no lines
    const mood = AI_MOODS[c.mood] ? c.mood : 'calm';
    msgPush('bub', c.prio >= 1 && c.prio <= 3 ? c.prio | 0 : 1, { s: s, mood: mood });   // R10: chatter 1, reactions 2, rescue 3
    return aiLog(k, true);
  }
  if (k === 'hint') {
    const s = aiText(c.text, 40); if (!s) return aiLog(k, false, 'empty_text');
    if (HINT.q.length > 1) return aiLog(k, false, 'busy');
    HINT.q.push(s); return aiLog(k, true);
  }
  if (!run) return aiLog(k, false, 'not_in_battle');
  if ((k === 'joint' || k === 'rescue') && !COMP.on) return aiLog(k, false, 'no_companion');
  if (k === 'joint') {
    if (c.skillId !== 'lantern_strike') return aiLog(k, false, 'unknown_skill');
    if (COMP.tri < 3) return aiLog(k, false, 'not_ready');
    if (COMP.jointT > 0) return aiLog(k, false, 'busy');
    compJoint(); return aiLog(k, true);
  }
  if (k === 'rescue') {
    if (COMP.rescued) return aiLog(k, false, 'used');
    if (H.hp > H.mhp * 0.2) return aiLog(k, false, 'hp_not_low');
    compRescue(); return aiLog(k, true);
  }
  if (k === 'spawn') {
    if (AI.spawnCd > 0) return aiLog(k, false, 'cooldown');
    const n = c.n | 0;
    if (c.kind === 'swarm' && n >= 1 && n <= 8) { for (let i = 0; i < n; i++) { const e = spawnEnemy(i % 5, rnd(VIS.x0, VIS.x1), rnd(VIS.y0, VIS.y0 + 30), 0); if (e) e.st = E_MOVE; } }
    else if (c.kind === 'elite' && n >= 1 && n <= 2) { for (let i = 0; i < n; i++) spawnEnemy(i ? T_ELITE_B : T_ELITE_A, rnd(VIS.x0 + 20, VIS.x1 - 20), VIS.y0 + 16, 0); }
    else if (c.kind === 'goblin' && n === 1) spawnGoblin();
    else return aiLog(k, false, 'bad_args');
    AI.spawnCd = 10; return aiLog(k, true);
  }
  if (k === 'pin') {
    const x = +c.x, y = +c.y, s = aiText(c.label, 10);
    if (!(x === x) || !(y === y) || x < AR.x0 || x > AR.x1 || y < AR.y0 || y > AR.y1 || !walkIn(x, y)) return aiLog(k, false, 'out_of_arena');
    if (!s) return aiLog(k, false, 'empty_text');
    if (AI.pins.length >= 3) AI.pins.shift();
    AI.pins.push({ x: Math.round(x), y: Math.round(y), label: s, t: 8, id: (AI.nAct) });
    for (const o of OBJ) if (Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 3) o.found = true;   // a pinned object counts as discovered
    sfx('ding'); return aiLog(k, true);
  }
  if (k === 'buff') {
    const dur = +c.dur;
    if (!(dur >= 1 && dur <= 10)) return aiLog(k, false, 'bad_duration');
    if (c.kind === 'shield') { H.shield = Math.max(H.shield, Math.round(H.mhp * 0.25)); sfx('buff'); return aiLog(k, true); }
    if (!(c.kind in AI.buf)) return aiLog(k, false, 'unknown_buff');
    AI.buf[c.kind] = dur; sfx('buff'); ring(H.x, H.y - 6, 4, 26, 0.35, C.B3, 0);
    return aiLog(k, true);
  }
  if (k === 'reward') {
    const g = c.grade | 0;
    if (g < 1 || g > 4) return aiLog(k, false, 'bad_grade');
    if (AI.rewardCd > 0) return aiLog(k, false, 'cooldown');
    dropLoot(clamp(H.x + rnd(-18, 18), AR.x0 + 6, AR.x1 - 6), clamp(H.y - 22, AR.y0 + 6, AR.y1), g, 'loot');
    AI.rewardCd = 20; return aiLog(k, true);
  }
  return aiLog(k, false, 'unknown_command');
}
function aiOn(ev, fn) {
  if (AI_EVENTS.indexOf(ev) < 0 || typeof fn !== 'function') { aiLog('on:' + ev, false, 'unknown_event'); return function () { }; }
  (AI.subs[ev] || (AI.subs[ev] = [])).push(fn);
  return function () { const L = AI.subs[ev]; const i = L.indexOf(fn); if (i >= 0) L.splice(i, 1); };
}
window.FateAI = { read: aiRead, act: aiAct, on: aiOn, log: AI.log, events: AI_EVENTS, setDebug: function (on) { AI.debug = !!on; } };

/* ================================================================
   C: the lantern keeper (등불지기) — follows, shoots nearby enemies, rescues once, joint strike after 3 triples.
   ================================================================ */
const COMP = { on: false, x: 0, y: 0, face: 1, atkT: 0, beam: { t: 0, x: 0, y: 0 }, rescued: false, tri: 0, jointT: 0, cutT: 0, saveT: 0,
  noHit: 0, streak: 0, bub: { s: '', mood: 'calm', t: 0, id: 0 }, said: {} };
function compReset() {
  COMP.on = true; COMP.x = H.x - 14; COMP.y = H.y - 2; COMP.atkT = 1; COMP.beam.t = 0; COMP.rescued = false; COMP.tri = 0;
  COMP.jointT = 0; COMP.cutT = 0; COMP.saveT = 0; COMP.noHit = 0; COMP.streak = 0; COMP.bub.t = 0; COMP.said = {};
}
const CT_O = { x: 0, y: 0 };
function compUpdate(dt, rdt) {
  if (!COMP.on) return;
  if (COMP.bub.t > 0) COMP.bub.t -= rdt;
  if (COMP.cutT > 0) COMP.cutT -= rdt;
  compTarget(CT_O); const tx = CT_O.x, ty = CT_O.y;
  const fk = PARTY.scoutT > 0 || PARTY.tauntT > 0 ? 6 : 4;
  COMP.x += (tx - COMP.x) * Math.min(1, dt * fk); COMP.y += (ty - COMP.y) * Math.min(1, dt * fk);
  COMP.face = H.x >= COMP.x ? 1 : -1;
  if (COMP.beam.t > 0) COMP.beam.t -= dt;
  if (H.st === H_DEAD || tutHold()) return;
  // lantern bolt: the nearest enemy within 50 px, every 0.8 s
  COMP.atkT -= dt;
  if (COMP.atkT <= 0) {
    let best = null, bd = 50 * 50;
    for (const e of ENEMIES) { if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue; const dx = e.x - COMP.x, dy = e.y - COMP.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = e; } }
    if (MIND.intent.k === 'snipe' && mindBolt()) { /* R21: the keeper decided: the shooter first */ }
    else if (fightBolt()) { /* R11: the intercepted flanker first */ }
    else if (best) {
      COMP.atkT = 0.8; COMP.beam.t = 0.12; COMP.beam.x = best.x; COMP.beam.y = best.y - best.def.h * 0.5;
      const dx = best.x - COMP.x, dy = best.y - COMP.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
      DSRC = 3; damageEnemy(best, H.def.dmg * heroDmgMult() * (keeperLit() ? KEEP_BOLT : 0.6), false, dx / l * 30, dy / l * 30, false); DSRC = 2;
    } else COMP.atkT = 0.25;
  }
  if (COMP.jointT > 0) {
    const t0 = COMP.jointT; COMP.jointT -= dt;
    if (t0 > 0.45 && COMP.jointT <= 0.45) { // the strike lands
      const r = 80, dmg = H.def.dmg * heroDmgMult() * 9 * SLOT_BLADE[bladeT()];
      DSRC = 3; areaDamage(H.x, H.y - 6, r, dmg, 160, false); DSRC = 2;
      ring(H.x, H.y - 6, 6, r, 0.5, C.YL, 0); ring(COMP.x, COMP.y - 10, 4, r * 0.8, 0.45, C.OR, 0);
      G.flashFull = true; flash(C.CR, 0.35); shake(0.8); sfx('nova'); G.hitstop = 0.06;
    }
  }
  if (COMP.saveT > 0) { COMP.saveT -= dt; if (COMP.saveT <= 0 && H.hp > 0) aiEmit('survive', { hp: Math.round(H.hp) }); }
  COMP.noHit += dt;
  if (COMP.noHit >= 5 && G.ct > 6 && ENEMIES.some(function (e) { return e.on && e.st !== E_DIE; })) { COMP.noHit = -25; aiEmit('nohit', { sec: 5 }); }
}
function compJoint() {
  COMP.tri = 0; COMP.jointT = 0.9;
  banner('합동 일격', 'y', '등불지기와 함께', 'w', 1.4, 'icon_star');
  sfx('legend'); G.slowT = Math.max(G.slowT || 0, 0.45);
}
function compRescue() {
  COMP.rescued = true; COMP.cutT = 0.8; COMP.saveT = 3;
  H.hp = Math.max(H.hp, 1); H.iT = Math.max(H.iT, 3);
  G.slowT = Math.max(G.slowT || 0, 0.8);
  ring(H.x, H.y - 8, 4, 50, 0.5, C.OR, 0); areaDamage(H.x, H.y - 6, 40, 0.01, 180, false);
  flash(C.OR, 0.3); sfx('fate');
  compSay('rescue', null, 'worry', 3);
}
// game hooks
function aiOnHurt() { COMP.noHit = Math.min(COMP.noHit, 0); if (COMP.noHit > 0) COMP.noHit = 0; }
function aiLowHp() {   // from hurtHero, after the damage: true when the hero was saved
  if (H.hp > H.mhp * 0.2) return false;
  const was = COMP.rescued;
  aiEmit('lowhp', { hp: Math.max(0, Math.round(H.hp)), hpPct: +(Math.max(0, H.hp) / H.mhp).toFixed(3) });
  return !was && COMP.rescued;
}
function aiOnSpin(triple, sym) {
  if (!triple) { COMP.streak = 0; return; }
  COMP.streak++; COMP.tri++;
  if (sym === S_COIN) aiEmit('jackpot', { sym: sym });
  if (COMP.streak === 3) aiEmit('triple3', { streak: 3 });
}

/* ---------------- the built-in brain: read() every 0.5 s, act() only ---------------- */
const BRAIN = { t: 0, pinT: 0, on: true, discT: 0 };
const BRAIN_LINES = {
  legendary: ['전설이다! 대박!', 'wow'], bosskill: ['폭군을 쓰러뜨렸다!', 'cheer'], bossspawn: ['폭군이다, 조심해!', 'worry'],
  survive: ['휴, 살았다!', 'joy'], jackpot: ['금화가 쏟아진다!', 'wow'], triple3: ['세 번 연속이야!', 'cheer'], nohit: ['한 대도 안 맞네!', 'joy'],
};
function brainSay(key) {
  const L = BRAIN_LINES[key]; compSay('ev_' + key, null, L[1], key === 'legendary' || key === 'bosskill' || key === 'bossspawn' ? 3 : 2);   // R21: the big moments are never dropped
}
function brainInit() {
  FateAI.on('lowhp', function () { if (BRAIN.on) FateAI.act({ cmd: 'rescue' }); });   // event-driven so a killing blow is caught
  FateAI.on('legendary', function () { brainSay('legendary'); });
  FateAI.on('boss', function (d) {
    // R24: a close win and a deep tyrant have their own lines (the old ones stay as the fallback)
    if (d.phase === 'kill') { const p = Math.round(H.hp / H.mhp * 100); if (H.hp > 0 && p <= 20 && sayKey('bosskill_close', { p: p }, 'wow')) return; brainSay('bosskill'); }
    else { if (G.depth >= 2 && sayKey('boss_deep', { f: G.depth }, 'worry')) return; brainSay('bossspawn'); }
  });
  FateAI.on('survive', function () { brainSay('survive'); });
  FateAI.on('jackpot', function () { brainSay('jackpot'); });
  FateAI.on('triple3', function () { brainSay('triple3'); });
  FateAI.on('nohit', function () { brainSay('nohit'); });
  FateAI.on('transform', function () { lifeSay('tf', null, 'wow', 2); });   // R22
}
function brainUpdate(dt) {
  if (!BRAIN.on || G.state !== ST_RUN || !COMP.on) return;
  keeperLines(dt);                                       // R11: situational lines (replaces the fixed discovery lines)
  BRAIN.t -= dt; if (BRAIN.pinT > 0) BRAIN.pinT -= dt; if (BRAIN.discT > 0) BRAIN.discT -= dt;
  if (BRAIN.t > 0) return;
  BRAIN.t = 0.5;
  const s = FateAI.read();
  if (s.hero.hpPct <= 0.2 && s.companion.rescueReady) FateAI.act({ cmd: 'rescue' });
  if (s.companion.jointReady && (s.enemyCount >= 4 || s.boss)) FateAI.act({ cmd: 'joint', skillId: 'lantern_strike' });
  if (BRAIN.pinT <= 0) { // discovery pin: a rare+ spoil the hero has walked away from
    const o = s.objects.find(function (o) { return !o.name && o.grade >= 2 && o.dist > 45; });
    if (o && !s.pins.some(function (p) { return p.x === o.x && p.y === o.y; })) { FateAI.act({ cmd: 'pin', x: o.x, y: o.y, label: GRADES[o.grade].n + ' 전리품' }); BRAIN.pinT = 6; }
  }
}
brainInit();

/* ---------------- drawing (canvas): the keeper, its lantern bolt, discovery pins ---------------- */
function drawComp() {
  if (!COMP.on) return;
  const x = Math.round(COMP.x + camX), bob = Math.round(Math.sin(G.time * 4) * 1.5), y = Math.round(COMP.y + camY) + bob, f = COMP.face;
  spr(M.shadow_s, 0, COMP.x, COMP.y + 1, false, false, true);
  const glow = COMP.jointT > 0 || COMP.cutT > 0;
  // hooded keeper: cloak, hood, face shadow, lantern on a pole
  rectP(x - 3, y - 11, 7, 10, C.V1); rectP(x - 4, y - 3, 9, 3, C.V1); rectP(x - 3, y - 13, 7, 4, C.V2);
  rectP(x - 2, y - 10, 5, 3, C.K); rectP(x + (f > 0 ? 0 : -1), y - 9, 2, 1, C.YL);
  rectP(x - 4, y - 13, 1, 12, C.K); rectP(x + 4, y - 13, 1, 12, C.K);
  const lx = x + f * 6, ly = y - 15;
  rectP(lx, ly - 4, 1, 12, C.BR1);
  rectP(lx - 2 + f, ly - 1, 4, 5, C.BR2); rectP(lx - 1 + f, ly, 2, 3, ((G.time * 10) | 0) & 1 ? C.YL : C.OR);
  v.globalAlpha = glow ? 0.5 : 0.18 + 0.06 * Math.sin(G.time * 6); ringP(lx + f, ly + 1, glow ? 10 : 6, C.YL, 1, G.time * 40, false); v.globalAlpha = 1;
  drawEmote(x, y);   // R22
  if (COMP.beam.t > 0) lineP(lx + f, ly + 1, COMP.beam.x + camX, COMP.beam.y + camY, C.YL, false);
  if (COMP.jointT > 0.45) lineP(lx + f, ly + 1, H.x + camX, H.y - 10 + camY, ((G.time * 30) | 0) & 1 ? C.CR : C.YL, false);
  for (const p of AI.pins) { const px = Math.round(p.x + camX), py = Math.round(p.y + camY) - 2 - Math.round(Math.abs(Math.sin(G.time * 5)) * 3); rectP(px - 2, py - 8, 5, 5, C.B3); rectP(px - 1, py - 7, 3, 3, C.CR); rectP(px, py - 3, 1, 3, C.B3); ringP(p.x, p.y, 6, C.B3, 2, G.time * 40, true); }
}

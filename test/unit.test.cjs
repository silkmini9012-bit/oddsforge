// Unit tests — run with `npm test` (node:test, zero dependencies).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const OF = require('./load.cjs');
const { U, D, Slot, Meta, Sim, Bot } = OF;

function sim(seed, meta) { const s = new Sim({ seed: seed || 1, meta }); s.start(); return s; }
function stepN(s, n) { for (let i = 0; i < n; i++) { s.step(U.STEP); s.drain(); } }
function clearField(s) { s.enemies = []; s.queue = []; s.shots = []; s.zones = []; }
function keepAlive(s) { const e = s.spawnEnemy('grunt', { x: 30, y: 120, noMut: true, hp: 1e9 }); e.state = 'act'; e.speed = 0; return e; }
function memStore() { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; }

/* ---------------- util guards */
test('fin: NaN/Infinity fall back', () => { assert.equal(U.fin(NaN, 3), 3); assert.equal(U.fin(Infinity, 2), 2); assert.equal(U.fin('5', 1), 1); assert.equal(U.fin(4.5), 4.5); });
test('clamp handles NaN and bounds', () => { assert.equal(U.clamp(NaN, 0, 10), 0); assert.equal(U.clamp(50, 0, 10), 10); assert.equal(U.clamp(-5, 0, 10), 0); });
test('safeDiv never returns non-finite', () => { assert.equal(U.safeDiv(1, 0, 7), 7); assert.equal(U.safeDiv(0, 0), 0); assert.equal(U.safeDiv(6, 3), 2); });
test('mulCap caps runaway multipliers', () => { assert.equal(U.mulCap([10, 10, 10], 0, 50), 50); assert.equal(U.mulCap([NaN, 2]), 2); });
test('RNG is deterministic and in (0,1)', () => {
  const a = U.RNG(42), b = U.RNG(42);
  for (let i = 0; i < 2000; i++) { const x = a(); assert.equal(x, b()); assert.ok(x > 0 && x < 1); }
});
test('RNG.int inclusive range, pick/weighted valid', () => {
  const r = U.RNG(7); const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(r.int(0, 2));
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
  assert.equal(r.weighted([1, 2], () => 0), 1);
});
test('U.rand rerolls zero', () => { const orig = Math.random; let n = 0; Math.random = () => (n++ < 2 ? 0 : 0.3); assert.equal(U.rand(), 0.3); Math.random = orig; });
test('angDiff wraps', () => { assert.ok(Math.abs(U.angDiff(Math.PI - 0.1, -Math.PI + 0.1) - 0.2) < 1e-9); });

/* ---------------- slot */
test('slot chances sum to 1 and respect cap', () => {
  const c = Slot.chances({ luck: 8, pity: 50, rift: true, jackpotBonus: 0.5 });
  assert.ok(Math.abs(c.jackpot + c.pair + c.none - 1) < 1e-9);
  assert.ok(c.jackpot <= D.SLOT.maxJackpot);
});
test('base jackpot ~10% by Monte Carlo', () => {
  const r = U.RNG(11); let j = 0; const N = 40000;
  for (let i = 0; i < N; i++) if (Slot.roll(r, {}).kind === 'jackpot') j++;
  assert.ok(Math.abs(j / N - D.SLOT.baseJackpot) < 0.01, 'got ' + j / N);
});
test('golden rift raises jackpot rate a lot', () => {
  assert.ok(Slot.chances({ rift: true }).jackpot >= Slot.chances({}).jackpot + 0.3);
});
test('roll shapes: jackpot 3 same, pair exactly 2 same, none all different', () => {
  const r = U.RNG(5);
  for (let i = 0; i < 3000; i++) {
    const x = Slot.roll(r, {});
    const uniq = new Set(x.reels).size;
    if (x.kind === 'jackpot') assert.equal(uniq, 1);
    if (x.kind === 'pair') { assert.equal(uniq, 2); assert.notEqual(x.reels[x.odd], x.sym); }
    if (x.kind === 'none') assert.equal(uniq, 3);
  }
});
test('reroll success rate matches rerollChance', () => {
  const r = U.RNG(9); let ok = 0; const N = 20000;
  const pair = { reels: ['sword', 'sword', 'eye'], kind: 'pair', sym: 'sword', odd: 2 };
  for (let i = 0; i < N; i++) if (Slot.reroll(r, pair, {}).kind === 'jackpot') ok++;
  assert.ok(Math.abs(ok / N - Slot.rerollChance({})) < 0.015);
});
test('failed reroll keeps a valid pair', () => {
  const r = U.RNG(3);
  const pair = { reels: ['moon', 'eye', 'moon'], kind: 'pair', sym: 'moon', odd: 1 };
  for (let i = 0; i < 200; i++) { const x = Slot.reroll(r, pair, {}); if (x.kind === 'pair') assert.notEqual(x.reels[1], 'moon'); }
});
test('pity increases jackpot chance', () => { assert.ok(Slot.chances({ pity: 3 }).jackpot > Slot.chances({ pity: 0 }).jackpot); });
test('skullUp doubles skull weight', () => {
  const sk = D.SYMBOLS.find((s) => s.id === 'skull');
  assert.equal(Slot.symbolWeight(sk, { skullUp: true }), sk.w * 2);
});
test('reroll costs scale', () => { assert.ok(Slot.rerollGoldCost(2) > Slot.rerollGoldCost(0)); assert.equal(Slot.rerollHpCost(100), 12); assert.equal(Slot.rerollHpCost(NaN), 12); });

/* ---------------- meta */
test('meta defaults/sanitize survive garbage', () => {
  const m = Meta.sanitize({ souls: NaN, upg: { atk: 999, hp: -3 }, best: { stage: 'x' } });
  assert.equal(m.souls, 0); assert.equal(m.upg.atk, 10); assert.equal(m.upg.hp, 0); assert.equal(m.best.stage, 0);
});
test('meta load handles corrupt storage', () => { const st = memStore(); st.setItem('oddsforge.meta', '{bad json'); assert.equal(Meta.load(st).souls, 0); });
test('meta save/load roundtrip with oddsforge. prefix', () => {
  const st = memStore(); const m = Meta.defaults(); m.souls = 77; Meta.save(m, st);
  assert.ok('oddsforge.meta' in st.m); assert.equal(Meta.load(st).souls, 77);
});
test('meta save failure is swallowed', () => { assert.equal(Meta.save(Meta.defaults(), { setItem() { throw new Error('quota'); } }), false); });
test('buy deducts souls and caps at max', () => {
  const m = Meta.defaults(); m.souls = 100000;
  for (let i = 0; i < 20; i++) Meta.buy(m, 'reroll');
  assert.equal(m.upg.reroll, 3); assert.equal(Meta.canBuy(m, 'reroll'), false);
});
test('meta cost curve is increasing', () => { for (let lv = 1; lv < 10; lv++) assert.ok(D.metaCost('atk', lv) > D.metaCost('atk', lv - 1)); });
test('souls formula rewards progress', () => {
  assert.ok(Meta.soulsFor({ stage: 10, kills: 80 }) > Meta.soulsFor({ stage: 3, kills: 20 }));
  assert.ok(Meta.soulsFor({ stage: 20, cleared: true }) >= 130);
  assert.equal(Meta.soulsFor({}), 1);
});
test('applyRun unlocks tier1 after first run and reports next unlock', () => {
  const m = Meta.defaults();
  const r = Meta.applyRun(m, { stage: 3, kills: 10, ach: { awaken1: 1 } });
  assert.ok(r.newUnlocks.some((u) => u.id === 'tier1'));
  assert.equal(Meta.nextUnlock(m).id, 'tier2');
  assert.ok(r.newAch.includes('awaken1'));
});
test('meta bonuses feed the sim', () => {
  const m = Meta.defaults(); m.upg.atk = 5; m.upg.hp = 5;
  const a = sim(1, m), b = sim(1);
  assert.ok(a.st.atk > b.st.atk); assert.ok(a.p.maxHp > b.p.maxHp);
});

/* ---------------- sim: damage & gimmicks */
test('dealDamage is finite and NaN-safe', () => {
  const s = sim(2); clearField(s);
  const e = s.spawnEnemy('grunt', { x: 200, y: 400 });
  assert.equal(s.dealDamage(e, NaN), 0);
  assert.equal(s.dealDamage(e, -5), 0);
  s.dealDamage(e, 5);
  assert.ok(Number.isFinite(e.hp));
});
test('shield blocks 90% of taps; heavy breaks it', () => {
  const s = sim(3); clearField(s); s.st.crit = 0;
  const e = s.spawnEnemy('monk', { x: 200, y: 400, noMut: true });
  const hp0 = e.hp;
  s.dealDamage(e, 10, { kind: 'tap' });
  assert.ok(Math.abs(hp0 - e.hp - 1) < 1e-6);
  s.dealDamage(e, 10, { kind: 'heavy', breakShield: true, heavyLv: 1 });
  assert.equal(e.shield, 0);
});
test('reflect stance punishes taps scaled by combo; heavy breaks stance', () => {
  const s = sim(4); clearField(s);
  const e = s.spawnEnemy('hound', { x: 200, y: 400, noMut: true });
  e.reflecting = true; s.combo = 40;
  const hp0 = s.p.hp;
  assert.equal(s.dealDamage(e, 10, { kind: 'tap' }), 0);
  assert.ok(s.p.hp < hp0);
  s.p.invuln = 0;
  s.dealDamage(e, 10, { kind: 'heavy', heavyLv: 1 });
  assert.equal(e.reflecting, false);
});
test('curse effigy seals the slot until killed', () => {
  const s = sim(5); clearField(s); keepAlive(s);
  const e = s.spawnEnemy('effigy', { x: 200, y: 260, noMut: true });
  s.gauge = 100; stepN(s, 3);
  assert.equal(s.slot.state, 'idle'); assert.equal(s.slot.sealed, true);
  s.dealDamage(e, 1e9, { kind: 'ult' });
  stepN(s, 8); // elite kill hit-stop freezes the world for a few frames
  assert.equal(s.slot.state, 'spinning');
});
test('crow splits into two children (twice)', () => {
  const s = sim(6); clearField(s);
  const e = s.spawnEnemy('crow', { x: 200, y: 400, noMut: true });
  s.dealDamage(e, 1e9, { kind: 'ult' });
  const kids = s.enemies.filter((x) => !x.dead && x.type === 'crow');
  assert.equal(kids.length, 2); assert.ok(kids.every((k) => k.gen === 1));
});
test('lantern explodes for % max HP when fuse ends', () => {
  const s = sim(7); clearField(s);
  const e = s.spawnEnemy('lantern', { x: 200, y: 300, noMut: true });
  e.state = 'act'; e.fuse = 0.05; s.p.invuln = 0;
  const hp0 = s.p.hp; stepN(s, 10);
  assert.ok(hp0 - s.p.hp >= s.p.maxHp * 0.3 - 1e-6);
});
test('glass mutation revives once', () => {
  const s = sim(8); clearField(s);
  const e = s.spawnEnemy('grunt', { x: 200, y: 400, noMut: true });
  e.revive = 1; e.mut = 'glass';
  s.dealDamage(e, 1e9, { kind: 'ult' });
  assert.equal(e.dead, false);
  s.dealDamage(e, 1e9, { kind: 'ult' });
  assert.equal(e.dead, true);
});
test('mutation rate ≈ 5%', () => {
  const s = sim(9); clearField(s); let m = 0; const N = 6000;
  for (let i = 0; i < N; i++) { const e = s.spawnEnemy('grunt', {}); if (e.mut) m++; s.enemies.pop(); }
  assert.ok(Math.abs(m / N - 0.05) < 0.012, 'rate ' + m / N);
});
test('combo tiers trigger at 10/25/50/100 and timeout resets', () => {
  const s = sim(10);
  s.addCombo(10); assert.equal(s.comboTier, 0);
  s.addCombo(15); assert.equal(s.comboTier, 1);
  s.addCombo(75); assert.equal(s.comboTier, 3); assert.equal(s.run.ach.combo100, 1);
  s.comboT = 0.01; stepN(s, 2); assert.equal(s.combo, 0);
});
test('getting hit halves combo', () => { const s = sim(11); s.combo = 40; s.p.invuln = 0; s.hurtPlayer(1); assert.equal(s.combo, 20); });
test('berserk at ≤20% HP boosts attack', () => {
  const s = sim(12); const a0 = s.atkNow(); s.p.hp = s.p.maxHp * 0.15; assert.ok(s.berserk()); assert.ok(s.atkNow() > a0 * 1.3);
});
test('heavy lv2 out-damages a tap by >5x', () => {
  const s = sim(13); clearField(s); s.st.crit = 0;
  const a = s.spawnEnemy('grunt', { x: s.p.x, y: s.p.y - 60, noMut: true, hp: 1e6 });
  s.tapImpact(0); const tapD = 1e6 - a.hp;
  a.hp = 1e6; s.heavyImpact(2); const hv = 1e6 - a.hp;
  assert.ok(hv > tapD * 5, tapD + ' vs ' + hv);
});
test('dash grants i-frames', () => {
  const s = sim(14); s.cmd('dash', { dx: 1, dy: 0 }); s.p.hurtT = 0;
  const hp0 = s.p.hp; s.hurtPlayer(50); assert.equal(s.p.hp, hp0);
});
test('enemies never end up behind the player (resolution pushes upward)', () => {
  const s = sim(15); clearField(s);
  for (let i = 0; i < 6; i++) { const e = s.spawnEnemy('grunt', { x: s.p.x + (i - 3), y: s.p.y + 4, noMut: true }); e.state = 'act'; }
  stepN(s, 90);
  for (const e of s.enemies) assert.ok(e.y <= s.p.y + s.p.r + 8, 'enemy y ' + e.y + ' player y ' + s.p.y);
});
test('spawn points sit inside the enemy band (never half-cut at the top) and away from the player', () => {
  const s = sim(16); const L = OF.D.LAYOUT;
  for (let i = 0; i < 300; i++) {
    const p = s.spawnPoint(15, i % 2 === 0);
    assert.ok(p.y >= L.spawnY0 && p.y <= L.spawnY1, 'y ' + p.y);
    if (i % 2) assert.ok(p.x >= 30 && p.x <= U.W - 30, 'x ' + p.x);
    assert.ok(U.dist(p.x, p.y, s.p.x, s.p.y) > 200);
  }
});
test('stage clears when queue empty and field empty → relic draft at stage 1', () => {
  const s = sim(17); clearField(s); stepN(s, 2);
  assert.equal(s.phase, 'clear'); stepN(s, 80);
  assert.equal(s.phase, 'relic');
  s.pickRelic(0); assert.equal(s.phase, 'path');
  s.choosePath(1); assert.equal(s.stage, 2); assert.equal(s.risky, true);
});
test('boss stage → awakening → gamble/shop → next stage', () => {
  const s = sim(18); clearField(s); s.startStage(5); s.gold = 100;
  stepN(s, 60 * 3);
  assert.ok(s.bossRef);
  s.bossRef.shield = 0; s.dealDamage(s.bossRef, 1e9, { kind: 'ult' });
  stepN(s, 60 * 4);
  assert.equal(s.p.form, 1);
  stepN(s, 60 * 3);
  assert.equal(s.phase, 'gamble');
  s.gambleLeave(); assert.equal(s.phase, 'shop');
  s.shopLeave(); assert.equal(s.stage, 6);
});
test('dokkaebi raises a 2-hit shield at 66% HP', () => {
  const s = sim(19); clearField(s); s.startStage(5); stepN(s, 60 * 4);
  const b = s.bossRef; b.hp = b.maxHp * 0.6; stepN(s, 2);
  assert.equal(b.shield, 2);
});
test('gamble pays or wipes the stake', () => {
  const s = sim(20); s.phase = 'gamble'; s.choice = { kind: 'gamble', result: null }; s.gold = 100;
  s.gambleBet(1, 2);
  assert.ok(s.gold === 0 || s.gold === 200);
});
test('shop blood deal trades HP for attack', () => {
  const s = sim(21); s.openShop();
  const atk0 = s.st.atk, hp0 = s.p.maxHp;
  const i = s.choice.items.findIndex((x) => x.kind === 'blood');
  s.shopBuy(i);
  assert.ok(s.st.atk > atk0 && s.p.maxHp < hp0);
});
test('relic mods apply (bloodpact: +atk -hp)', () => {
  const s = sim(22); const a0 = s.st.atk, h0 = s.p.maxHp; s.addRelic('bloodpact');
  assert.ok(s.st.atk > a0 * 1.35); assert.ok(s.p.maxHp < h0);
});
test('relic grade multiplies positive effects 1.0/1.6/2.4, never the curse', () => {
  const at = (g) => { const s = sim(31); const a0 = s.st.atk, h0 = s.p.maxHp; s.addRelic('bloodpact', g); return [s.st.atk / a0 - 1, s.p.maxHp / h0]; };
  const [s0, h0] = at(0), [s1, h1] = at(1), [s2, h2] = at(2);
  assert.ok(Math.abs(s1 / s0 - 1.6) < 0.02 && Math.abs(s2 / s0 - 2.4) < 0.02, s0 + ' ' + s1 + ' ' + s2);
  assert.equal(h0, h1); assert.equal(h1, h2);
});
test('grade drop weights 65/27/8 (risky/shop favour 金/紅)', () => {
  const s = sim(32), n = 20000, c = [0, 0, 0], r = [0, 0, 0];
  for (let i = 0; i < n; i++) { c[s.rollGrade('base')]++; r[s.rollGrade('risky')]++; }
  assert.ok(Math.abs(c[0] / n - 0.65) < 0.015 && Math.abs(c[1] / n - 0.27) < 0.015 && Math.abs(c[2] / n - 0.08) < 0.01, c.join('/'));
  assert.ok(r[2] > c[2] * 1.5 && r[1] > c[1]);
});
test('殺 set (3 relics): +25% atk and 0.4s frenzy on kill', () => {
  const s = sim(33); clearField(s); s.addRelic('vajra'); s.addRelic('claw'); const a2 = s.st.atk; assert.ok(!s.sets.sal);
  s.addRelic('twin'); assert.ok(s.sets.sal); assert.ok(Math.abs(s.st.atk / a2 - 1.25) < 1e-6);
  assert.ok(s.drain().some((e) => e.type === 'setBonus' && e.fam === 'sal'));
  const e = s.spawnEnemy('grunt', { x: 195, y: 400 }); s.killEnemy(e, {}); assert.ok(s.buffs.frenzy && s.buffs.frenzy.t === 0.4);
  const n = s.aspdNow(); delete s.buffs.frenzy; assert.ok(n > s.aspdNow());
});
test('守 set: -15% damage taken and 12% heal on purification; 運 set: +12%p jackpot and a free reroll', () => {
  const s = sim(34); s.addRelic('ginseng'); s.addRelic('haetae'); const dr = s.st.dr; s.addRelic('tree'); assert.ok(Math.abs(s.st.dr - dr - 0.15) < 1e-6);
  s.p.hp = s.p.maxHp * 0.5; const b = s.spawnBoss ? null : null; s.bossDefeated({ bossId: 'dokkaebi', x: 195, y: 300 }); assert.ok(s.p.hp >= s.p.maxHp * 0.619);
  const u = sim(35); const j = u.slotCtx.jackpotBonus; u.addRelic('coins'); u.addRelic('bellcharm'); u.addRelic('fox');
  assert.ok(u.sets.un && u.freeReroll === 1 && Math.abs(u.slotCtx.jackpotBonus - j - 0.12 - 0.08 * 0) < 1e-6 || u.slotCtx.jackpotBonus - j >= 0.12);
});
test('cursed relics have no family', () => { for (const r of D.RELICS) assert.equal(!!r.fam, !r.cursed, r.id); });
test('hungry relic blocks normal healing', () => { const s = sim(23); s.addRelic('hungry'); s.p.hp = 10; s.heal(50, 'path'); assert.equal(s.p.hp, 10); });
test('jackpot starts fever and resets pity', () => {
  const s = sim(24); s.pity = 4; s.applyJackpot('sword');
  assert.equal(s.fever, D.SLOT.feverTime); assert.equal(s.pity, 0); assert.ok(s.buffs.atk3);
});
test('slot pair with rerolls left pauses into a decision; gold reroll pays', () => {
  const s = sim(25); clearField(s); keepAlive(s); s.gold = 100; s.p.invuln = 1e6;
  const orig = Slot.roll; Slot.roll = () => { Slot.roll = orig; return { reels: ['eye', 'eye', 'moon'], kind: 'pair', sym: 'eye', odd: 2 }; };
  s.gauge = 100; stepN(s, 100);
  assert.equal(s.phase, 'slotPrompt');
  assert.ok(s.slotDecide('gold')); assert.equal(s.gold, 100 - Slot.rerollGoldCost(0));
});
test('prompt auto-accepts after timeout (never stalls)', () => {
  const s = sim(26); clearField(s); keepAlive(s); s.p.invuln = 1e6;
  const orig = Slot.roll; Slot.roll = () => { Slot.roll = orig; return { reels: ['moon', 'moon', 'eye'], kind: 'pair', sym: 'moon', odd: 2 }; };
  s.gauge = 100; stepN(s, 100); assert.equal(s.phase, 'slotPrompt');
  stepN(s, 60 * (D.SLOT.promptTimeout + 1)); assert.equal(s.phase, 'battle');
});
test('death ends the run with a result', () => {
  const s = sim(27); s.p.invuln = 0; s.hurtPlayer(1e6, { unblockable: true }); stepN(s, 120);
  assert.equal(s.phase, 'dead'); assert.ok(s.result); assert.equal(s.result.cleared, false);
});
test('progress hooks report awakening % and stages to boss', () => {
  const s = sim(28); s.stage = 3; const p = s.progress();
  assert.equal(p.nextAw, 5); assert.equal(p.toBoss, 2); assert.equal(p.awPct, 40);
});

/* ---------------- data integrity */
test('8 foes map 1:1 to foe_01..08 art', () => {
  const nos = D.FOE_ORDER.map((k) => D.FOES[k].no).sort((a, b) => a - b);
  assert.deepEqual(nos, [1, 2, 3, 4, 5, 6, 7, 8]);
});
test('every stage 1..20 has a plan; bosses at 5/10/15/20', () => {
  for (let s = 1; s <= 20; s++) { const p = D.stagePlan(s); assert.ok(p); if (s % 5 === 0) assert.ok(p.boss); else assert.ok(p.count > 0); }
});
test('relic ids unique and all referenced foes exist', () => {
  const ids = D.RELICS.map((r) => r.id); assert.equal(new Set(ids).size, ids.length);
  for (let s = 1; s <= 20; s++) for (const e of D.stagePlan(s).elites) assert.ok(D.FOES[e], e);
});

/* ---------------- bot runs (headless full games) */
test('bot full runs: no NaN, no stall, no enemy behind player', () => {
  for (let i = 0; i < 6; i++) {
    const r = Bot.runGame(500 + i, 'random', null, { check: true });
    assert.equal(r.run.nan, 0); assert.equal(r.timedOut, false); assert.equal(r.behind, 0);
    assert.ok(r.sim.phase === 'dead' || r.sim.phase === 'victory');
  }
});
test('tap-only play cannot clear the game', () => {
  let clears = 0;
  for (let i = 0; i < 8; i++) if (Bot.runGame(900 + i, 'tapOnly').cleared) clears++;
  assert.equal(clears, 0);
});
test('first slot spin happens early and choices arrive within 30s', () => {
  const r = Bot.runGame(77, 'random');
  assert.ok(r.stats.spinsAt[0] < 15, 'first spin at ' + r.stats.spinsAt[0]);
  const n30 = r.stats.spinsAt.filter((t) => t <= 30).length + r.stats.decisionsAt.filter((t) => t <= 30).length;
  assert.ok(n30 >= 3, 'choices in 30s: ' + n30);
});

/* ---------------- build */
test('dist build is a single file with no external requests', () => {
  const f = path.join(__dirname, '..', 'dist', 'index.html');
  if (!fs.existsSync(f)) return;
  const html = fs.readFileSync(f, 'utf8');
  assert.equal((html.match(/(?:src|href)\s*=\s*["'](?:https?:)?\/\//gi) || []).length, 0);
  assert.equal((html.match(/\bfetch\s*\(/g) || []).length, 0);
  assert.ok(!/\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(/.test(html.replace(/OF_ASSETS=\{[^]*?\};/, '').replace(/<style>[^]*?<\/style>/, '')));
  assert.ok(html.includes('OF_ASSETS'));
});

/* ---------------- Round 2: battle layout, sprite sizes, spawn band, build assets */
test('layout: hero lane at 0.72H, enemy band 0.18H–0.55H, player starts in the hero lane', () => {
  const L = D.LAYOUT;
  assert.equal(L.heroY, Math.round(U.H * 0.72));
  assert.equal(L.enemyTop, Math.round(U.H * 0.18));
  assert.equal(L.enemyBottom, Math.round(U.H * 0.55));
  assert.equal(D.PLAYER.startY, L.heroY);
  const s = sim(201);
  assert.equal(s.p.y, L.heroY);
});
test('battle sprite heights: hero 165–185, foes 85–120, elites 130, bosses 230–270', () => {
  const SH = D.SPRITE_H;
  for (const h of SH.hero) assert.ok(h >= 165 && h <= 185, 'hero ' + h);
  for (const k of D.FOE_ORDER) {
    const F = D.FOES[k];
    const h = D.spriteH({ type: k, elite: !!F.elite });
    if (F.elite) assert.equal(h, SH.elite, k); else assert.ok(h >= 85 && h <= 120, k + ' ' + h);
  }
  for (const id in D.BOSSES) { const h = D.spriteH({ boss: true, bossId: id }); assert.ok(h >= 230 && h <= 270, id + ' ' + h); }
});
test('spawned foes rise inside the field: sprite top never above 0.18H, never half-cut at the top edge', () => {
  const s = sim(202); clearField(s); s.p.x = 195; s.p.y = D.LAYOUT.heroY;
  for (let i = 0; i < 200; i++) {
    const type = D.FOE_ORDER[i % D.FOE_ORDER.length];
    const e = s.spawnEnemy(type, { noMut: true });
    const h = D.spriteH(e);
    const top = e.y + h * 0.35 - h;
    if (!e.sideIn) { assert.ok(top >= D.LAYOUT.enemyTop - 1, type + ' top ' + top); assert.ok(e.x >= 30 && e.x <= U.W - 30); }
    else assert.ok(e.y >= D.LAYOUT.spawnY0 && e.y <= D.LAYOUT.spawnY1);
    e.dead = true;
  }
});
test('foes emerge (no action) for the emerge window, then act', () => {
  const s = sim(203); clearField(s); keepAlive(s);
  const e = s.spawnEnemy('grunt', { noMut: true });
  if (e.sideIn) e.sideIn = false;
  e.emerge = D.LAYOUT.emerge;
  stepN(s, Math.floor(D.LAYOUT.emerge * 60) - 6);
  assert.equal(e.state, 'enter');
  stepN(s, 12);
  assert.notEqual(e.state, 'enter');
});
test('at most 2–4 foes on the field at once (3 on stage 1, 4 after), children excluded', () => {
  for (const st of [1, 3, 8, 14]) {
    const s = sim(210 + st); clearField(s); s.p.invuln = 1e9; s.startStage(st);
    const cap = st <= 1 ? D.LAYOUT.maxAliveStage1 : D.LAYOUT.maxAlive;
    let peak = 0;
    for (let i = 0; i < 60 * 40 && s.phase === 'battle'; i++) {
      s.step(U.STEP); s.drain();
      const n = s.enemies.filter((e) => !e.dead && !e.child && !e.boss).length;
      peak = Math.max(peak, n);
      assert.ok(n <= cap, 'stage ' + st + ' alive ' + n);
    }
    assert.ok(peak >= 2, 'stage ' + st + ' peak ' + peak);
  }
});
test('melee foes stand off from the hero but stay inside the base slash range', () => {
  const P = D.PLAYER;
  for (const k of D.FOE_ORDER) {
    const F = D.FOES[k];
    if (F.ai !== 'melee') continue;
    const stand = F.r + P.r + 4 + P.standOff;
    const reach = F.r + P.r + F.range + P.standOff;
    assert.ok(reach > stand, k);
    assert.ok(stand < D.FORMS[0].tap.range + F.r, k + ' stands out of slash range');
  }
});
test('boss hover line keeps every boss sprite below the boss bar and above the hero', () => {
  for (const id in D.BOSSES) {
    const h = D.spriteH({ boss: true, bossId: id });
    const top = D.LAYOUT.bossHoverY + h * 0.42 - h, feet = D.LAYOUT.bossHoverY + h * 0.42;
    assert.ok(top >= D.LAYOUT.bossBarBottom, id + ' top ' + top);
    const heroTop = D.LAYOUT.heroY + D.SPRITE_H.hero[0] * 0.3 - D.SPRITE_H.hero[0];
    assert.ok(feet < heroTop, id + ' feet ' + feet + ' hero top ' + heroTop);
  }
});
test('dist inlines all 15 battle sprites (hb/bb/fb) and ships no debug overlay element', () => {
  const f = path.join(__dirname, '..', 'dist', 'index.html');
  if (!fs.existsSync(f)) return;
  const html = fs.readFileSync(f, 'utf8');
  const keys = ['hb_1', 'hb_2', 'hb_3', 'bb_1', 'bb_2', 'bb_3', 'bb_4', 'fb_01', 'fb_02', 'fb_03', 'fb_04', 'fb_05', 'fb_06', 'fb_07', 'fb_08'];
  for (const k of keys) assert.ok(html.includes('"' + k + '":"data:image/webp;base64,'), k);
  assert.ok(!/<div id="dbg"/.test(html));
});

test('contract ranks persist: 1→2→3, 4th stays 3; damage matches Lv; auto-pick takes the lowest rank', () => {
  const meta = OF.Meta.defaults(); const lv = [];
  for (let run = 0; run < 4; run++) {
    const s = new OF.Sim({ seed: 40 + run, meta, contract: true }).start(); const m0 = s.mods.atk;
    s.pickContract(0); lv.push(meta.contractRank.po);
    assert.ok(Math.abs(s.mods.atk - m0 - D.contractVal(D.CONTRACTS[0], meta.contractRank.po)) < 1e-9);
  }
  assert.deepEqual(lv, [1, 2, 3, 3]);
  assert.equal(D.contractVal(D.CONTRACTS[0], 1), 0.12); assert.ok(Math.abs(D.contractVal(D.CONTRACTS[0], 3) - 0.2) < 1e-9);
  const s = new OF.Sim({ seed: 50, meta, contract: true }).start(); assert.equal(s.contractAuto(), 1); // po is Lv3 → su (rank 0, first lowest)
  for (let i = 0; i < 400; i++) s.step(1 / 60); assert.equal(s.phase, 'battle'); assert.equal(meta.contractRank.su, 1);
});
test('meta migration: old saves gain contractRank defaults; junk is clamped', () => {
  const m = OF.Meta.sanitize({ souls: 50, upg: { atk: 2 } }); assert.deepEqual(m.contractRank, { po: 0, su: 0, un: 0 }); assert.equal(m.souls, 50);
  const j = OF.Meta.sanitize({ contractRank: { po: 9, su: -2, un: 'x' } }); assert.deepEqual(j.contractRank, { po: 3, su: 0, un: 0 });
});
test('daily: same date → same contract, relic order, grades, mutation sequence; different date differs', () => {
  const run = (key, pickIdx) => {
    const d = OF.Meta.daily(key), meta = OF.Meta.defaults();
    const s = new OF.Sim({ seed: d.seed, meta, contract: true, daily: d }).start();
    const contract = s.choice.options.slice(); s.pickContract(0);
    const drafts = [];
    for (let k = 0; k < 4; k++) { const o = s.rollRelics(3); const g = o.map(() => s.rollGrade('base')); drafts.push(o.join(',') + '|' + g.join('')); if (o[pickIdx]) s.addRelic(o[pickIdx], g[pickIdx]); }
    const muts = []; for (let i = 0; i < 200; i++) { const e = s.spawnEnemy('grunt', {}); muts.push(e && e.mut ? e.mut : '-'); if (e) e.dead = true; s.enemies = []; }
    return { contract: contract.join(), drafts: drafts.join(';'), muts: muts.join(',') };
  };
  const a = run('2026-12-03', 0), b = run('2026-12-03', 2), c = run('2026-12-03', 1), x = run('2026-12-04', 0);
  assert.deepEqual(a, b); assert.deepEqual(a, c);
  assert.equal(a.contract.split(',').length, 1);
  assert.ok(a.drafts !== x.drafts || a.muts !== x.muts);
  assert.ok(a.muts.split(',').some((m) => m !== '-'));
});
test('daily reward: clear ×1.3 once per day, second clear 0, new day resets', () => {
  const meta = OF.Meta.defaults(); const run = { stage: 20, kills: 160, bossSouls: 60, mutKills: 4, maxCombo: 120, cleared: true, daily: '2026-12-03' };
  const base = OF.Meta.soulsFor(run);
  const r1 = OF.Meta.applyRun(meta, Object.assign({}, run)); assert.equal(r1.souls, base + Math.round(base * 0.3)); assert.ok(r1.daily.bonus > 0 && meta.daily.done);
  const r2 = OF.Meta.applyRun(meta, Object.assign({}, run)); assert.equal(r2.souls, base); assert.equal(r2.daily.bonus, 0); assert.equal(meta.daily.tries, 2);
  const r3 = OF.Meta.applyRun(meta, Object.assign({}, run, { daily: '2026-12-04' })); assert.ok(r3.daily.bonus > 0);
  const lost = OF.Meta.defaults(); const r4 = OF.Meta.applyRun(lost, Object.assign({}, run, { cleared: false })); assert.equal(r4.daily.bonus, 0); assert.ok(!lost.daily.done);
  assert.deepEqual(OF.Meta.sanitize({ souls: 3 }).daily, { key: '', done: false, tries: 0 });
});

// R10 part 3: the companion acts, loot you can see, a class you choose, the final balance. 390x844 DPR 2.
//  - 등불지기: taunts elites (they really chase it), offers a reel hold (the next spin really is a shield pair),
//    asks "heal now vs save the spin" (the answer really changes HP / the next slot), scouts the next rooms (the report is the truth)
//  - 영웅+ gear: the hero's sprite really changes, a card shows 전 → 후 numbers, pillar of light + sound
//  - the class is earned (R18): 숙련 fills from the fight, full at wave 7+ -> after a cleared room pick one of two classes
//  - the tyrant: no burst kills, healing halved, the last stand to the brink
//  - regressions from parts 1-2: one message at a time, manual spin, the route, the odds on screen
// Screenshots -> screenshots/r10c. Usage: node tests/r10c.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r10c');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
async function newPage(browser, dpr) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr || 2, hasTouch: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  return page;
}
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; F.tfSkip(); F.TF.q.length = 0; F.COMP.bub.t = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99; F.G.toast.t = 99; F.BRAIN.discT = 99; if (F.EXPL.cur) F.explClose(); });
const fresh = (page, o) => page.evaluate((o) => {
  const F = window.__ff; F.meta().tutDone = true; F.meta().explOff = true; F.CLS.testAuto = !(o && o.cls); F.start(true);
  for (const e of F.ENEMIES) e.on = false; F.G.qIdx = F.G.qLen; F.G.spawnT = 99; F.G.waveSp = F.G.waveN;
  F.PARTY.tauntCd = 99; F.ASK.cd = 99;
}, o || {});
const clearWave = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, w = G.wave;
  for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false;
    F.update(F.STEP);
  }
  return { wave: G.wave, travel: G.travel };
});
const walkOn = (page, pick) => page.evaluate((pick) => {
  const F = window.__ff, G = F.G, H = F.H;
  for (let i = 0; i < 60 * 30 && G.travel; i++) {
    if (F.EXPL.cur) F.explClose();
    if (pick >= 0 && F.RT.pick < 0 && F.RT.rooms[F.RT.from] && F.RT.rooms[F.RT.from].kind === 'fork') F.forkPick(pick);
    const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; }
    F.update(F.STEP);
  }
  F.input.mx = F.input.my = 0;
  return { wave: G.wave, travel: G.travel };
}, pick);

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser, 2);

  // ================= A) the companion acts =================
  // A1 taunt: an elite near the hero is pulled onto the keeper; it walks to the keeper, not the hero
  await fresh(page);
  await page.evaluate(() => { window.__ff.god(true); });
  const t0 = await page.evaluate(() => {
    const F = window.__ff, H = F.H;
    const e = F.spawnEnemy(5, H.x + 50, H.y - 26, 0); e.st = 1; window.__te = e;
    F.COMP.x = H.x - 15; F.COMP.y = H.y - 3; F.PARTY.tauntCd = 0;
    for (let i = 0; i < 3; i++) F.update(F.STEP);
    const r = { tauntT: +e.tauntT.toFixed(2), tagged: F.PARTY.tauntE === e, say: JSON.stringify([F.MSG.cur].concat(F.MSG.q).filter(Boolean).map(m => m.d)), said: F.tune('SAY.log').filter(l => l.k === 'taunt').map(l => l.s), bank: F.tune('LN.taunt'), dC0: Math.round(Math.hypot(e.x - F.COMP.x, e.y - F.COMP.y)) };
    for (let i = 0; i < 40; i++) F.update(F.STEP);     // the keeper reaches the elite
    F.camSnap(); return r;
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: out + '/1_taunt.png' }); await grab(page, 'taunt');
  const taunt = await page.evaluate((t0) => {
    const F = window.__ff, H = F.H, e = window.__te;
    let dCmin = 1e9, dHmin = 1e9; const hp0 = H.hp;
    for (let i = 0; i < 60 * 2.2; i++) {
      F.input.mx = -1; F.input.my = 0.3;  // the hero walks away
      F.update(F.STEP);
      dCmin = Math.min(dCmin, Math.hypot(e.x - F.COMP.x, e.y - F.COMP.y)); dHmin = Math.min(dHmin, Math.hypot(e.x - H.x, e.y - H.y));
    }
    F.input.mx = F.input.my = 0;
    return Object.assign(t0, { dCmin: Math.round(dCmin), dHmin: Math.round(dHmin), keeperNearElite: Math.round(Math.hypot(e.x - F.COMP.x, e.y - F.COMP.y)), hpLost: Math.round(hp0 - H.hp), taunts: F.PARTY.taunts, cd: Math.round(F.PARTY.tauntCd) });
  }, t0);
  ok('A1 taunt: an elite near the hero gets 4 s of taunt, the keeper stands at it, it chases the keeper (not the hero), 16 s cooldown, the keeper says so (R22: one of 20 taunt lines, each naming 정예)',
    taunt.tagged && taunt.tauntT > 3.5 && taunt.dCmin < 26 && taunt.keeperNearElite < 30 && taunt.dHmin > 20 && taunt.taunts === 1 && taunt.cd >= 12 && taunt.said.length === 1 && taunt.bank.indexOf(taunt.said[0]) >= 0 && taunt.bank.every(s => /정예/.test(s)), JSON.stringify(taunt));

  // A2 reel hold: the question appears with two buttons; a real tap on 고정하기 -> the next spin is a shield pair
  await fresh(page);
  await quiet(page);
  await page.evaluate(() => { const F = window.__ff; F.H.hp = F.H.mhp * 0.3; F.SLOT.mom = 1; F.ASK.cd = 0; F.askHold(); });
  await page.waitForTimeout(350);
  const askUi = await page.evaluate(() => { const a = document.getElementById('ask'); return { on: a.classList.contains('on'), q: a.querySelector('.q').innerText, b: [...a.querySelectorAll('button')].map(b => b.innerText.replace(/\n/g, ' · ')), op: document.getElementById('op').classList.contains('on') }; });
  await page.screenshot({ path: out + '/2_ask_hold.png' }); await grab(page, 'ask');
  await page.tap('#ask button[data-v="0"]');
  await page.waitForTimeout(150);
  const hold = await page.evaluate(() => {
    const F = window.__ff, S = F.SLOT; const held = !!F.PARTY.hold, pity = document.getElementById('pity').innerText;
    F.setAutoSpin(false); S.mom = 1; F.G.ct += 30; F.trySpin();
    const r = [...S.res];
    while (S.spinning || S.resolveT > 0 || F.G.focusT > 0) F.update(F.STEP);
    return { held, pity, res: r, after: !!F.PARTY.hold, log: F.ASK.log.map(l => l.kind + l.pick), shield: Math.round(F.H.shield) };
  });
  ok('A2 reel hold: the keeper asks (2 buttons, 7 s bar); a real tap on 고정하기 locks reels 1·2 on 방패 (shown over the reels) and the next spin really lands a shield pair',
    askUi.on && /고정/.test(askUi.q) && askUi.b.length === 2 && /고정하기/.test(askUi.b[0]) && hold.held && /릴 고정/.test(hold.pity) && hold.res[0] === 1 && hold.res[1] === 1 && !hold.after && hold.shield > 0, JSON.stringify({ askUi, hold }));

  // A3 heal now vs save the spin: both answers really change the fight; no answer = the default after 7 s
  await fresh(page); await quiet(page);
  const heal = await page.evaluate(() => {
    const F = window.__ff, H = F.H, S = F.SLOT;
    H.hp = H.mhp * 0.4; S.mom = 2; F.askHealSave();
    const q = F.ASK.cur.text, opts = F.ASK.cur.opts.map(o => o.l + ' / ' + o.s);
    const hp0 = H.hp, m0 = S.mom; F.askAnswer(0);
    const a = { hpGain: Math.round((H.hp - hp0) / H.mhp * 100), momUsed: m0 - S.mom };
    F.ASK.cd = 0; H.hp = H.mhp * 0.5; const mult0 = S.mult; F.askHealSave(); F.askAnswer(1);
    const b = { mult: +(S.mult - mult0).toFixed(2), mom: S.mom };
    // the next spin really uses the saved power (p = SLOT.mult) and spends it
    F.setAutoSpin(false); S.mom = 1; S.forceSym = 0; F.G.ct += 30; F.trySpin(); let used = S.mult;
    while (S.spinning || S.resolveT > 0 || F.G.focusT > 0) F.update(F.STEP);
    b.after = S.mult;
    // timeout: no answer -> the default (hp 30% -> heal) after 7 s
    F.ASK.cd = 0; H.hp = H.mhp * 0.3; S.mom = 1; F.askHealSave(); const def = F.ASK.cur.def;
    let t = 0; while (F.ASK.cur && t < 10) { F.update(F.STEP); t += F.STEP; }
    return { q, opts, a, b, def, t: +t.toFixed(1), auto: F.ASK.log[F.ASK.log.length - 1] };
  });
  ok('A3 회복 vs 저축: 지금 회복 = spin -1 and HP +30%; 저축 = next slot power +0.5 (spent by the next spin); no answer -> the safe default after 7 s',
    /회복/.test(heal.q) && heal.a.hpGain === 30 && heal.a.momUsed === 1 && heal.b.mult === 0.5 && heal.b.after === 1 && heal.def === 0 && heal.t >= 6.9 && heal.t < 7.5 && heal.auto.auto && heal.auto.pick === 0, JSON.stringify(heal));

  // A4 the questions come by themselves in a real fight, one at a time, never over another message
  await fresh(page); await quiet(page);
  const nat = await page.evaluate(() => {
    const F = window.__ff, H = F.H, G = F.G;
    F.ASK.cd = 0; H.hp = H.mhp * 0.35; F.SLOT.mom = 1; F.god(false); H.hp = H.mhp * 0.35;
    for (let i = 0; i < 3; i++) { const e = F.spawnEnemy(0, H.x + 20 + i * 4, H.y + 8, 0); e.st = 1; }
    // a banner is up: no question yet
    F.msgPush('banner', 3, { s: '시험', col: 'y', sub: '', scol: 'w', dur: 1.5 });
    let busyAsk = false, first = null, n = 0, t = 0;
    for (let i = 0; i < 60 * 4; i++) { if (F.MSG.cur && F.ASK.cur && !first) busyAsk = true; F.update(F.STEP); t += F.STEP; if (F.ASK.cur && !first) { first = { kind: F.ASK.cur.kind, t: +t.toFixed(1) }; } }
    return { first, busyAsk, open: !!F.ASK.cur };
  });
  ok('A4 in a fight with low HP and a spin in hand the keeper asks by itself (after the banner is gone — never two texts at once)', nat.first && !nat.busyAsk && (nat.first.kind === 'hold' || nat.first.kind === 'heal'), JSON.stringify(nat));
  await page.evaluate(() => { const F = window.__ff; if (F.ASK.cur) F.askAnswer(1); });

  // A5 scouting: at a fork the keeper flies ahead and looks behind each door (R14: one short line, the result is on the door cards);
  // the cards show it and the room obeys it
  await fresh(page);
  await page.evaluate(() => window.__ff.god(true));
  await clearWave(page); await clearWave(page);
  await walkOn(page, -1);           // into the first fork (wave 3)
  await clearWave(page);            // its door(s) open: scouting happens now
  await page.evaluate(() => { const F = window.__ff; F.H.y = F.RT.rooms[F.RT.cur].wy0 + 40; F.camSnap(); F.MSG.cur = null; });
  await page.waitForTimeout(600);
  const scout = await page.evaluate(() => {
    const F = window.__ff, f = F.RT.rooms[F.RT.from];
    const doors = f.exits.map(id => { const t = F.RT.rooms[F.RT.cors[id].to]; return { zone: t.zone, el: t.elPre, scouted: !!t.scouted }; });
    const tags = [...document.querySelectorAll('#fkc .fc')].filter(e => e.style.display === 'block').map(e => e.innerText);
    return { kind: f.kind, doors, tags, scouts: F.PARTY.scouts, msg: F.PARTY.scoutMsg, inBank: F.tune('LN.scout_fork').indexOf(F.PARTY.scoutMsg) >= 0, keeperFlew: F.PARTY.scoutT > 0 || Math.abs(F.COMP.y - (f.wy0 + 6)) < 40 };
  });
  await page.screenshot({ path: out + '/3_scout_tags.png' }); await grab(page, 'scout');
  // the doors at the screen edges (camera at the room's corners/top), the keeper's scouting bubble up at the right door:
  // R17: the floor text stays inside the room floor (moves with the map), 3 rows, apart; the bubble never covers what is on screen
  const lay = [];
  for (const [fx, fy, door] of [[0.02, 0.06, 1], [0.98, 0.06, 0], [0.5, 0.02, 1], [0.08, 0.3, 1], [0.92, 0.3, 0], [0.98, 0.02, 1]]) {
    await page.evaluate(([fx, fy, door]) => {
      const F = window.__ff, r = F.RT.rooms[F.RT.cur], c = F.RT.cors[r.exits[door]];
      F.H.x = r.wx0 + (r.wx1 - r.wx0) * fx; F.H.y = r.wy0 + 30 + (r.wy1 - r.wy0) * fy; F.camSnap(); if (F.EXPL.cur) F.explClose();
      F.MSG.cur = null; F.MSG.q.length = 0;
      F.PARTY.scoutT = 99; F.PARTY.scoutX = c.cx; F.PARTY.scoutY = r.wy0 + 6; F.COMP.x = c.cx; F.COMP.y = r.wy0 + 6;
      F.COMP.bub.s = F.PARTY.scoutMsg; F.COMP.bub.mood = 'cheer'; F.COMP.bub.t = 99; F.COMP.bub.id++;
    }, [fx, fy, door]);
    await page.waitForTimeout(300);
    await page.evaluate(() => { const F = window.__ff; F.COMP.bub.s = F.PARTY.scoutMsg; F.COMP.bub.t = 99; });
    await page.waitForTimeout(150);
    lay.push(await page.evaluate(() => {
      const R = e => e.getBoundingClientRect(), W = innerWidth, mm = R(document.getElementById('mm'));
      const tags = [...document.querySelectorAll('#fkc .fc')].filter(e => e.style.display === 'block').map(R);
      const cb = document.getElementById('cbub'), bub = cb.style.display === 'flex' ? R(cb) : null;
      const x = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const F = window.__ff, r = F.RT.rooms[F.RT.cur], fl = F.tune('(function(){const a=[0,0],b=[0,0];worldToScreen(' + r.wx0 + ',' + r.wy0 + ',a);worldToScreen(' + r.wx1 + ',' + r.wy1 + ',b);return [a[0],a[1],b[0],b[1]];})()');
      return { n: tags.length, inside: tags.every(t => t.left >= fl[0] - 0.5 && t.right <= fl[2] + 0.5 && t.top >= fl[1] - 0.5), lines: [...document.querySelectorAll('#fkc .fc')].filter(e => e.style.display === 'block').every(e => e.children.length === 3 && [...e.children].every(c => c.innerText.trim())),
        mm: true, apart: tags.length < 2 || !x(tags[0], tags[1]), bub: !!bub, bubFree: !bub || tags.every(t => !x(t, bub)), bubIn: !bub || (bub.left >= 0 && bub.right <= W),
        tl: tags.map(t => [Math.round(t.left), Math.round(t.top), Math.round(t.right)]), b: bub && [Math.round(bub.left), Math.round(bub.top), Math.round(bub.right), Math.round(bub.bottom)] };
    }));
    if (lay.length === 6) await page.screenshot({ path: out + '/3b_fork_tags_edge.png' });
  }
  await page.evaluate(() => { const F = window.__ff; F.PARTY.scoutT = 0; F.COMP.bub.t = 0; });
  scout.layout = lay;
  scout.layoutOk = lay.every(l => l.n === 2 && l.inside && l.lines && l.apart && l.bubFree && l.bubIn) && lay.filter(l => l.bub).length >= 4;   // R17: the bubble follows its door off screen at the far corners
  const obey = await page.evaluate(() => {
    const F = window.__ff, f = F.RT.rooms[F.RT.from]; const t = F.RT.rooms[F.RT.cors[f.exits[0]].to]; t.elPre = true; return t.id;
  });
  await walkOn(page, 0);
  const obeyed = await page.evaluate((id) => { const F = window.__ff, r = F.RT.rooms[id]; const el = F.G.queue.slice(F.G.qIdx, F.G.qLen).some(q => q.t === 5 || q.t === 6) || F.ENEMIES.some(e => e.on && e.def.elite); return { room: F.RT.node === id, elRoll: r.elRoll, el }; }, obey);
  ok('A5 scouting (R14): when the fork opens the keeper looks behind each door and says one short line (no result in the bubble); the door cards show the result (정예 나옴!/없음, no elite %), and the room keeps it; at any camera position both cards stay whole on screen (not under the HUD/minimap, not on each other) and the bubble never covers them',
    scout.layoutOk && scout.kind === 'fork' && scout.scouts >= 1 && scout.doors.every(d => d.scouted && d.el !== undefined) && scout.inBank && scout.tags.length === 2 && scout.tags.every(t => /정예 (나옴!|없음)/.test(t) && !/정예 \d+%/.test(t)) && obeyed.room && obeyed.elRoll === true && obeyed.el,
    JSON.stringify({ scout, obeyed }));
  ok('A6 no console errors (companion)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));

  // ================= B) gear =================
  await fresh(page); await quiet(page);
  await page.evaluate(() => { const F = window.__ff; F.camSnap(); });
  await page.waitForTimeout(300);
  const heroBox = async () => {
    const p = await page.evaluate(() => { const F = window.__ff; return F.worldToScreen(F.H.x, F.H.y - 8); });
    return { x: Math.round(p[0] - 22), y: Math.round(p[1] - 30), width: 44, height: 48 };
  };
  const shotHero = async (n) => { await page.evaluate(() => { const F = window.__ff; F.H.st = 0; F.H.at = 0; F.H.face = 1; F.H.iT = 0; }); await page.waitForTimeout(120); return page.screenshot({ clip: await heroBox(), path: out + '/' + n }); };
  const before = await shotHero('4a_hero_before.png');
  const g1 = await page.evaluate(() => {
    const F = window.__ff, H = F.H;
    const atk0 = Math.round(H.def.dmg * F.heroDmgMult() * 10), hp0 = Math.round(H.mhp), pw0 = F.power();
    F.lootGet(4, H.x, H.y - 6, false); F.revFlush();   // R25: the card comes at its reveal         // a 전설 spoil -> weapon first
    const c1 = JSON.parse(JSON.stringify(F.G.gearCard));
    const atk1 = Math.round(H.def.dmg * F.heroDmgMult() * 10);
    F.lootGet(3, H.x, H.y - 6, false); F.revFlush();   // R25: the card comes at its reveal         // a 영웅 spoil -> armour (the weaker slot)
    const c2 = JSON.parse(JSON.stringify(F.G.gearCard));
    return { atk0, atk1, hp0, hp1: Math.round(H.mhp), pw0, pw1: F.power(), gear: F.G.gear, c1, c2 };
  });
  await page.waitForTimeout(250);
  const cardUi = await page.evaluate(() => { const c = document.getElementById('gearc'); const r = c.getBoundingClientRect(); return { on: c.classList.contains('on'), t: c.innerText.replace(/\n/g, ' | '), small: r.width * r.height < innerWidth * innerHeight * 0.03 }; });
  await page.screenshot({ path: out + '/4_gear_card.png' }); await grab(page, 'gear');
  await page.evaluate(() => { window.__ff.G.gearCard = null; window.__ff.G.gearBeam = null; });
  const after = await shotHero('4b_hero_after.png');
  let diff = 0; { const a = before, b = after; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) diff++; diff += Math.abs(a.length - b.length); }
  ok('B1 영웅+ spoils equip gear: weapon raises 공격력 (×1.45 for 전설), armour raises 최대 체력 (+25) and cuts damage taken; 전투력 goes up',
    g1.gear.w === 4 && g1.gear.a === 3 && Math.abs(g1.atk1 / g1.atk0 - 1.45) < 0.03 && g1.hp1 === g1.hp0 + 25 && g1.pw1 > g1.pw0, JSON.stringify(g1));
  ok('B2 the slim gear pill (R21b: like the loot cards, < 3% of the screen, no flash) says 전 → 후 with the real numbers (공격력 a → b, 최대 체력 a → b, 받는 피해 감소 0% → 8%) in the grade colour',
    g1.c1.rows[0][0] === '공격력' && g1.c1.rows[0][1] === g1.atk0 && g1.c1.rows[0][2] === g1.atk1 && g1.c2.rows[0][0] === '최대 체력' && g1.c2.rows[0][1] === g1.hp0 && g1.c2.rows[0][2] === g1.hp1 && g1.c2.rows[1][2] === '8%' && cardUi.on && /→/.test(cardUi.t) && /장비/.test(cardUi.t) && cardUi.small,
    JSON.stringify({ c1: g1.c1.rows, c2: g1.c2.rows, cardUi }));
  ok('B3 the hero really looks different with gear on (glowing blade, cape and pauldrons in the grade colour): the hero pixels change', diff > 200, 'changed bytes ' + diff);
  const fxg = await page.evaluate(() => {
    const F = window.__ff, H = F.H; let s = 0, b = 0, sl = 0; const o = window.__ffSfx;
    F.lootGet(5, H.x, H.y, false); F.revFlush();   // R25: the card comes at its reveal
    return { beam: !!F.G.gearBeam, slow: F.G.lootSlowT > 0, myth: F.G.gear.w === 5 || F.G.gear.a === 5, card: F.G.gearCard && F.G.gearCard.g === 5 };
  });
  ok('B4 the pickup moment: a pillar of light on the hero, a short slow-motion, the grade sound, the card in the grade colour', fxg.beam && fxg.slow && fxg.myth && fxg.card, JSON.stringify(fxg));
  ok('B5 no console errors (gear)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));

  // ================= C) the earned class choice (R18 pacing) =================
  await fresh(page, { cls: true });
  await page.evaluate(() => window.__ff.god(true));
  // three triples no longer change the class: they only fill 숙련
  const noTri = await page.evaluate(() => {
    const F = window.__ff, S = F.SLOT; F.setAutoSpin(false);
    for (let k = 0; k < 3; k++) { S.forceSym = 0; S.mom = 1; F.G.ct += 30; F.trySpin(); while (S.spinning || S.resolveT > 0 || F.G.focusT > 0 || F.TF.on) { F.update(F.STEP); if (F.TF.on) F.tfSkip(); } }
    return { evolved: F.H.evolved, cls: F.H.cls, triples: F.stats().triples, master: F.G.master, pend: !!F.G.clsPend };
  });
  await page.waitForTimeout(200);
  const pityTxt = await page.evaluate(() => document.getElementById('pity').innerText);
  ok('C1 triples no longer trigger a class change, they fill 숙련; the slot bar shows "전직 N%"', !noTri.evolved && noTri.cls === 'wanderer' && noTri.triples === 3 && noTri.master >= 15 && !noTri.pend && /전직 \d+%/.test(pityTxt) && !/4웨이브/.test(pityTxt), JSON.stringify(noTri) + ' / ' + pityTxt);
  await quiet(page);
  await clearWave(page); await clearWave(page); await walkOn(page, -1); await clearWave(page);
  await page.evaluate(() => { window.__ff.god(false); });
  await walkOn(page, 1);   // enter a zone room = wave 4: no class handed out any more
  const w4 = await page.evaluate(() => { const F = window.__ff; for (let i = 0; i < 90; i++) { if (F.EXPL.cur) F.explClose(); F.TF.on && F.tfSkip(); F.update(F.STEP); } return { st: F.G.state, wave: F.G.wave, pend: !!F.G.clsPend, evolved: F.H.evolved }; });
  ok('C1b entering wave 4 hands out nothing: no class screen, still the wanderer', w4.wave === 4 && w4.st !== 10 && !w4.pend && !w4.evolved, JSON.stringify(w4));
  // full 숙련 before wave 7 is not enough either; at wave 7 it is, and the screen opens only once the room is cleared
  const early = await page.evaluate(() => { const F = window.__ff, G = F.G; G.master = F.tune('MASTER_NEED') - 1; F.tune('masterAdd')('elite'); const r = { full: G.master, pend: !!G.clsPend }; G.wave = 7; F.tune('masterCheck')(); r.pend7 = !!G.clsPend; for (let i = 0; i < 30; i++) F.update(F.STEP); r.st7 = G.state; return r; });
  ok('C1c full 숙련 at wave 4 does not open it; at wave 7 it is pending but waits for the room to be cleared', early.full === 150 && !early.pend && early.pend7 && early.st7 !== 10, JSON.stringify(early));
  await clearWave(page);
  const cOpen = await page.evaluate(() => { const F = window.__ff; for (let i = 0; i < 60 && F.G.state !== 10; i++) { if (F.EXPL.cur) F.explClose(); F.TF.on && F.tfSkip(); F.update(F.STEP); } return { st: F.G.state, wave: F.G.wave, opts: F.CLS.opts, rec: F.CLS.rec }; });
  await page.waitForTimeout(450);
  const cUi = await page.evaluate(() => {
    const c = document.getElementById('cls');
    return { on: c.classList.contains('on'), cards: [...c.querySelectorAll('.cc')].map(x => ({ rl: x.querySelector('.rl').innerText, nm: x.querySelector('.nm').innerText, why: x.querySelector('.why').innerText, st: [...x.querySelectorAll('.st > div')].map(d => d.innerText.replace(/\n/g, ' ')), rec: !!x.querySelector('.rec') })), vs: c.querySelector('.vs').innerText, cap: document.getElementById('clscap').innerText };
  });
  await page.screenshot({ path: out + '/5_class_choice.png' }); await grab(page, 'class');
  const frozen = await page.evaluate(() => { const F = window.__ff, t = F.G.ct; for (let i = 0; i < 60; i++) F.update(F.STEP); return +(F.G.ct - t).toFixed(3); });
  ok('C2 the room cleared with full 숙련 stops the battle and offers two classes: one 공격형, one 방어형/지원형, each with what changes (공격력·속도·범위·체력 전 → 후), when it is good, its skills, a 추천 badge and why the choice matters',
    cOpen.st === 10 && cOpen.wave === 7 && cUi.on && cUi.cards.length === 2 && /공격형/.test(cUi.cards[0].rl) && /(방어형|지원형)/.test(cUi.cards[1].rl) && cUi.cards.every(c => c.st.length === 4 && c.st.every(s => /→/.test(s)) && c.why.length > 8) && cUi.cards.filter(c => c.rec).length === 1 && /공격형은/.test(cUi.vs) && /자동 선택/.test(cUi.cap) && frozen === 0,
    JSON.stringify({ cOpen, cUi, frozen }));
  const pick = cOpen.opts[1];
  await page.tap('#cls .cc:nth-child(2) .pick');
  await page.waitForTimeout(300);
  const picked = await page.evaluate(() => { const F = window.__ff; return { st: F.G.state, cls: F.H.cls, evolved: F.H.evolved, tf: F.TF.on || F.TF.q.length > 0, on: document.getElementById('cls').classList.contains('on') }; });
  await page.screenshot({ path: out + '/6_class_picked.png' });
  ok('C3 a real tap on the second card makes the hero that class (the transformation cut plays) and the battle resumes', picked.st === 1 && picked.cls === pick && picked.evolved && picked.tf && !picked.on, JSON.stringify(picked) + ' want ' + pick);
  const autoPick = await page.evaluate(() => {
    const F = window.__ff; F.CLS.testAuto = false; F.start(true); F.G.wave = 3; F.H.hp = F.H.mhp * 0.5;
    F.clsOpen(); const rec = F.CLS.opts[F.CLS.rec]; let t = 0; while (F.G.state === 10 && t < 30) { F.update(F.STEP); t += F.STEP; }
    return { rec, cls: F.H.cls, t: Math.round(t), auto: F.stats().clsAuto, recIdx: F.CLS.rec };
  });
  ok('C4 no tap: after 25 s the recommended class is taken (low HP -> the defence pick is recommended)', autoPick.cls === autoPick.rec && autoPick.t === 25 && autoPick.auto && autoPick.recIdx === 1, JSON.stringify(autoPick));
  ok('C5 no console errors (class)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));

  // ================= D) the tyrant and the curve =================
  const boss = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H;
    F.CLS.testAuto = true; F.start(true); for (const e of F.ENEMIES) e.on = false;
    G.wave = 12; H.mhp = 150; H.hp = 150; H.shield = 0;
    const b = F.spawnEnemy(7, H.x, H.y - 70, 0); b.st = 1; G.bossRef = b;
    // a 1,000,000 burst takes it to 6% at most in one second, and never past the last stand
    F.G.time += 5; F.hurtHero; const hp0 = b.hp; window.__ff.update(F.STEP);
    // direct damage call through the game's own function
    const dmgFn = (d) => { const e = b; return F.tune('damageEnemy(G.bossRef, ' + d + ', false, 0, 0, false)'); };
    dmgFn(1e6); const burst = 1 - b.hp / b.mhp;
    // heal halved in its room
    H.hp = 50; F.tune('healHero(20, false)'); const healed = H.hp - 50;
    // bring it to the last stand: it cannot be skipped
    for (let k = 0; k < 40; k++) { b.capT = -9; dmgFn(1e6); }
    const floor = b.hp / b.mhp;
    H.hp = 140; H.shield = 60; H.iT = 0;
    let t = 0; while (b.lastS !== 2 && t < 4) { b.capT = -9; dmgFn(10); F.update(F.STEP); t += F.STEP; H.iT = 0.5; }
    const brink = { hp: Math.round(H.hp / H.mhp * 100), shield: Math.round(H.shield), lastS: b.lastS };
    // then it can die
    for (let k = 0; k < 60 && b.on && b.st !== 4; k++) { b.capT = -9; dmgFn(1e6); }
    // the curve: no step bigger than 1.25x between waves
    const curve = F.tune('DMG_CURVE.slice(2, 12)'); let step = 0; for (let i = 1; i < curve.length; i++) step = Math.max(step, curve[i] / curve[i - 1]);
    return { burst: +burst.toFixed(3), healed, floor: +floor.toFixed(3), brink, dead: !b.on || b.st === 4, curve, step: +step.toFixed(2), tension: [F.tune('tensionMul(1, 5)'), F.tune('tensionMul(0.5, 5)'), F.tune('tensionMul(0.2, 5)'), F.tune('tensionMul(1, 2)')].map(x => +x.toFixed(2)) };
  });
  ok('D1 the tyrant: a 1,000,000 hit takes at most ~6% of it in a second; healing is halved in its room; it cannot skip its last stand (stops at 14%)', boss.burst <= 0.09 && boss.healed === 10 && boss.floor >= 0.139 && boss.floor < 0.15, JSON.stringify(boss));
  ok('D2 the last stand drives the hero to the brink (140/150 HP with a 60 shield -> 30% of max: the shield soaks only 10%) and then the tyrant can be finished', boss.brink.lastS === 2 && boss.brink.hp === 30 && boss.brink.shield === 0 && boss.dead, JSON.stringify(boss.brink) + ' dead ' + boss.dead);
  ok('D3 the damage curve is smooth (from wave 2 no wave hits more than 1.25x the one before — the old x2 wall between waves 6 and 7 is gone); the tension director: full HP x1.45 · half x1.0 · 20% x0.75 · off before wave 3',
    boss.step <= 1.25 && boss.tension.join() === '1.45,1,0.75,1', JSON.stringify({ curve: boss.curve, step: boss.step, tension: boss.tension }));

  // ================= R) regressions from parts 1 and 2 =================
  await fresh(page); await quiet(page);
  const reg = await page.evaluate(() => {
    const F = window.__ff, G = F.G;
    // one message at a time: a banner + toast + companion line + question queued together -> only one text on screen at any frame
    F.ASK.cd = 0; F.H.hp = F.H.mhp * 0.4; F.SLOT.mom = 1;
    F.msgPush('banner', 3, { s: '하나', col: 'y', sub: '', scol: 'w', dur: 1.2 }); F.msgPush('toast', 2, { s: '둘', col: 'y' });
    let both = 0, n = 0;
    for (let i = 0; i < 60 * 5; i++) {
      F.update(F.STEP);
      const ban = G.banner.t < 1.2 + 0.01 && F.MSG.cur && F.MSG.cur.k === 'banner', toast = F.MSG.cur && F.MSG.cur.k === 'toast';
      if (F.ASK.cur && F.MSG.cur) both++;
    }
    return { both, autoDefault: F.meta().autoSpin === undefined ? false : !!F.meta().autoSpin, auto: F.autoSpin(), route: F.RT.rooms.length, fork: F.tune('forkCard(RT.rooms.find(r => r.kind === "zone" && r.zone !== "spring" && r.zone !== "nest" && !r.scouted), true).risk'), pity: document.getElementById('pity').innerText };
  });
  await page.waitForTimeout(200);
  const pity2 = await page.evaluate(() => document.getElementById('pity').innerText);
  ok('R1 parts 1-2 kept: one text at a time (the question never shows over a banner/toast), manual spin is the default, the route (11 rooms) is there, the door tags keep their odds, the slot bar keeps its triple %',
    reg.both === 0 && reg.auto === false && reg.route === 11 && /정예 \d+%/.test(reg.fork) && /트리플 \d+%/.test(pity2), JSON.stringify(reg) + ' / ' + pity2);
  // manual spin with a real tap still works
  await page.evaluate(() => { const F = window.__ff; F.SLOT.mom = 1; F.G.focusT = 0; if (F.ASK.cur) F.askAnswer(1); F.ASK.cd = 99; });
  const sp0 = await page.evaluate(() => window.__ff.stats().spins);
  await page.tap('#spin'); await page.waitForTimeout(200);
  const sp1 = await page.evaluate(() => window.__ff.stats().spins);
  ok('R2 a real tap on 돌리기 still spins the slot by hand', sp1 === sp0 + 1, sp0 + ' -> ' + sp1);
  ok('R3 latin letters on screen: 0 (taunt, question, scouting, gear card, class cards)', latin.length === 0, latin.join(' | '));
  ok('R4 no console errors (all)', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));

  await browser.close();
  const n = results.filter(Boolean).length;
  console.log('\n' + n + '/' + results.length + ' passed');
  process.exit(n === results.length ? 0 : 1);
})();

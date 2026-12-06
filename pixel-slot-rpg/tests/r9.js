// R9-1 + R8b: transformation cut, window.FateAI read/act/on (logged from the page console), lantern keeper reactions,
// swipe dash in the middle of a drag + stick ring fx. 390x844 DPR 2, real mouse input where input matters.
// Screenshots -> screenshots/r9. Usage: node tests/r9.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = process.argv[2] || path.resolve(__dirname, '..', 'screenshots', 'r9');
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [], plog = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (/FateAI/.test(m.text())) plog.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  const latin = [];
  const grab = async (n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
  const shot = (n) => page.screenshot({ path: out + '/' + n + '.png' });
  await page.evaluate(() => { const F = window.__ff; F.meta().stats.runs = 3; F.start(); F.god(true); });
  await page.waitForTimeout(800);

  // ---- B) FateAI: real read()/act() calls from the page console ----
  const ai = await page.evaluate(() => {
    const A = window.FateAI, L = (s) => console.log('[FateAI] ' + s);
    A.setDebug(true);
    const s = A.read();
    L('read() keys: ' + Object.keys(s).join(','));
    L('read().hero ' + JSON.stringify(s.hero));
    L('read().build ' + JSON.stringify(s.build));
    L('read().companion ' + JSON.stringify(s.companion));
    const calls = [
      { cmd: 'say', text: '좋아, 가자!', mood: 'cheer' },
      { cmd: 'hint', text: '왼쪽에 상자가 있어요' },
      { cmd: 'pin', x: s.hero.x + 30, y: s.hero.y - 30, label: '수상한 곳' },
      { cmd: 'buff', kind: 'atk', dur: 5 },
      { cmd: 'buff', kind: 'shield', dur: 3 },
      { cmd: 'reward', grade: 2 },
      { cmd: 'spawn', kind: 'swarm', n: 4 },
      { cmd: 'joint', skillId: 'lantern_strike' },          // not ready yet -> rejected
      { cmd: 'rescue' },                                       // hp not low -> rejected
      { cmd: 'teleport', x: 1 },                               // unknown -> ignored + logged
      { cmd: 'buff', kind: 'atk', dur: 99 },                   // bad duration
      { cmd: 'say', text: 'hello' },                           // Latin only -> empty -> rejected
      null,
    ];
    const res = calls.map(c => { const r = A.act(c); L('act(' + JSON.stringify(c) + ') -> ' + JSON.stringify(r)); return r.ok; });
    let got = 0; const off = A.on('triple3', () => got++);
    const bad = A.on('nope', () => 0);
    return { keys: Object.keys(s), res, log: A.log.length, s: JSON.stringify(s).length, pins: A.read().pins.length, buf: window.__ff.AI.buf.atk > 0, shield: window.__ff.H.shield > 0, offFn: typeof off, badFn: typeof bad };
  });
  const want = ['v', 't', 'state', 'paused', 'hero', 'wave', 'waves', 'depth', 'camera', 'build', 'enemies', 'enemyCount', 'boss', 'objects', 'pins', 'events', 'companion'];
  ok('B1 FateAI.read() returns the full JSON snapshot', want.every(k => ai.keys.includes(k)), ai.keys.join(','));
  ok('B2 act(): 7 valid commands run, 6 invalid ones are ignored and logged (no throw)', JSON.stringify(ai.res) === JSON.stringify([true, true, true, true, true, true, true, false, false, false, false, false, false]) && ai.log >= 13 && ai.pins >= 1 && ai.buf && ai.shield, JSON.stringify(ai));
  await page.waitForTimeout(400);
  await grab('ai');

  // ---- A) transformation cut: class change, 3 moments ----
  await page.evaluate(() => { const F = window.__ff; F.spawnMany(8); F.H.evolved = false; F.G.slowT = 0; F.startEvolve([0, 0, 0]); window.__ct0 = F.G.ct; window.__rt0 = performance.now(); });
  await page.waitForFunction(() => window.__ff.TF.t >= 0.42, null, { polling: 16 });
  await shot('1_tf_circle_lightning');
  await page.waitForFunction(() => window.__ff.TF.t >= 0.8, null, { polling: 16 });
  await shot('2_tf_shatter');
  const slow = await page.evaluate(() => ({ ct: window.__ff.G.ct - window.__ct0, rt: (performance.now() - window.__rt0) / 1000 }));
  await page.waitForFunction(() => window.__ff.TF.t >= 1.5, null, { polling: 16 });
  await shot('3_tf_pillar_compare'); await grab('tf');
  const card = await page.evaluate(() => ({ title: document.querySelector('#tfl .tt').innerText, card: document.querySelector('#tfl .tc').innerText, on: document.querySelector('#tfl .tc').classList.contains('on'), cls: window.__ff.H.cls }));
  await page.waitForFunction(() => !window.__ff.TF.on, null, { timeout: 3000 });
  await page.waitForTimeout(120);
  const badge = await page.evaluate(() => ({ on: document.getElementById('tfb').classList.contains('on'), txt: document.getElementById('tfb').innerText }));
  ok('A1 class change plays the 1.8 s cut: 이전 → 이후 card with 검기 / 대상 수 / new effect', card.on && /전직/.test(card.title) && /이전/.test(card.card) && /이후/.test(card.card) && /검기 길이/.test(card.card) && /대상 수/.test(card.card) && /새 효과/.test(card.card) && card.cls === 'blademaster', JSON.stringify(card));
  ok('A2 game runs at ~0.3x during the cut', slow.ct < slow.rt * 0.45 && slow.ct > slow.rt * 0.15, JSON.stringify(slow));
  ok('A3 HUD badge for 3 s after the cut', badge.on && /검기|참격/.test(badge.txt), JSON.stringify(badge));
  // tap to skip (a mythic fusion cut)
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__ff.fuse(0));
  await page.waitForTimeout(250);
  await page.mouse.click(195, 300);
  await page.waitForTimeout(80);
  const sk = await page.evaluate(() => ({ on: window.__ff.TF.on, log: window.__ff.TF.log.slice(), badge: window.__ff.TF.badge }));
  ok('A4 a tap skips the cut (mythic fusion), the badge still shows', !sk.on && sk.log.includes('mythic') && /여명/.test(sk.badge), JSON.stringify(sk));
  // blade tier bought in the forge -> plays right after the next sortie starts
  const bl = await page.evaluate(async () => {
    const F = window.__ff, m = F.meta(); m.blade = 3; m.tfSeen = { blade: 1, wake: 0 }; F.start(); F.god(true);
    await new Promise(r => setTimeout(r, 1100));
    return { on: F.TF.on, kind: F.TF.on ? F.TF.log[F.TF.log.length - 1] : '', title: document.querySelector('#tfl .tt').innerText, seen: m.tfSeen.blade };
  });
  ok('A5 운명검 1→3 단계 cut plays at the next sortie start', bl.on && bl.kind === 'blade' && /운명검 3단계/.test(bl.title) && bl.seen === 3, JSON.stringify(bl));
  await page.evaluate(() => window.__ff.tfSkip());
  await page.waitForTimeout(300);

  // ---- C) lantern keeper: rescue (cut-in), legendary reaction bubble, joint strike ----
  const resc = await page.evaluate(async () => {
    const F = window.__ff, H = F.H; F.tfSkip(); H.evolved = true; H.mhp = 200; H.hp = 41; H.iT = 0; H.shield = 0; H.guardT = 0; F.spawnMany(14);
    const t0 = performance.now();
    while (!F.COMP.rescued && performance.now() - t0 < 8000) { F.tfSkip(); for (const e of F.ENEMIES) if (e.on && e.st !== 4) { e.x += (H.x - e.x) * 0.3; e.y += (H.y - e.y) * 0.3; } H.iT = Math.min(H.iT, 0); H.shield = 0; H.guardT = 0; await new Promise(r => setTimeout(r, 30)); }
    return { rescued: F.COMP.rescued, hp: H.hp, iT: +H.iT.toFixed(2), cut: F.COMP.cutT > 0 };
  });
  await page.waitForTimeout(250);
  await shot('4_companion_rescue');
  const cutTxt = await page.evaluate(() => ({ cut: document.getElementById('cutin').classList.contains('on'), txt: document.getElementById('cutin').innerText, bub: document.getElementById('cbub').innerText }));
  await grab('rescue');
  ok('C1 HP <= 20% -> one rescue: 3 s invulnerable, 0.8 s cut-in, bubble', resc.rescued && resc.hp > 0 && resc.iT > 2 && cutTxt.cut && /등불지기/.test(cutTxt.txt) && cutTxt.bub.length > 0, JSON.stringify([resc, cutTxt]));
  await page.evaluate(() => { const F = window.__ff; F.god(true); });
  await page.waitForFunction(() => window.__ff.AI.evq.some(e => e.type === 'survive'), null, { timeout: 6000 }).catch(() => { });
  const surv = await page.evaluate(() => window.__ff.AI.evq.map(e => e.type));
  ok('C2 surviving the rescue raises the survive event', surv.includes('lowhp') && surv.includes('survive'), surv.join(','));
  // legendary pickup -> reaction bubble
  await page.waitForTimeout(2600);
  await page.evaluate(() => { const F = window.__ff; F.COMP.said = {}; F.dropLoot(F.H.x + 1, F.H.y - 2, 4, 'loot'); });
  // R10-3: a 영웅+ spoil now shows its gear card first (2.6 s); the keeper's line waits its turn in the one message channel
  await page.waitForFunction(() => /전설/.test(document.getElementById('cbub').innerText) && document.getElementById('cbub').style.display === 'flex', null, { timeout: 8000 }).catch(() => { });
  await page.waitForTimeout(150);
  await shot('5_companion_legend_bubble'); await grab('bubble');
  const bub = await page.evaluate(() => ({ txt: document.getElementById('cbub').innerText, ev: window.__ff.AI.evq.map(e => e.type).join(','), bank: window.__ff.tune('LN.ev_legendary') }));
  ok('C3 R22 legendary loot -> a 3~4 word bubble (one of 20 legendary lines) with a mood icon', bub.bank.indexOf(bub.txt.trim()) >= 0 && bub.bank.every(s => s.split(' ').length <= 4) && /legendary/.test(bub.ev) && bub.txt.split(' ').length <= 4, JSON.stringify(bub));
  // 3 triples banked -> the brain fires the joint strike
  const jt = await page.evaluate(async () => {
    const F = window.__ff; F.spawnMany(10); F.COMP.tri = 3; const k0 = F.G.kills;
    await new Promise(r => setTimeout(r, 1800));
    return { tri: F.COMP.tri, kills: F.G.kills - k0, log: window.FateAI.log.filter(l => l.cmd === 'joint' && l.ok).length };
  });
  ok('C4 3 banked triples -> joint strike through act(joint)', jt.tri < 3 && jt.log >= 1 && jt.kills > 0, JSON.stringify(jt));

  // ---- R8c) swipe dash, stick-circle rule (real mouse input) ----
  const R = await page.evaluate(() => 16 * window.__ff.gfx.viewport.s);
  const reset = () => page.evaluate(() => { const F = window.__ff; F.H.evolved = true; F.TF.q.length = 0; F.tfSkip(); F.G.slowT = 0; F.H.dashCd = 0; F.H.dashT = 0; F.G.swipeDash = 0; });
  const st = () => page.evaluate(() => ({ sw: window.__ff.G.swipeDash, dashT: +window.__ff.H.dashT.toFixed(3), iT: +window.__ff.H.iT.toFixed(3), stick: window.__ff.input.stickId, ring: document.querySelectorAll('#jfx .jring').length, edge: document.querySelectorAll('#jfx .jedge').length, arrows: document.querySelectorAll('#jfx .jring .ar i, #jfx .jring .ar b').length }));
  const cx = 195, cy = 430, r = Math.floor(R * 0.75);
  // (a) inside the circle: 5 violent direction changes (each ~2r px in one event = far above 450 px/s), never leaving it
  await reset();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(120);
  const turns = [[r, 0], [-r, 0], [0, -r], [0, r], [r * 0.7, -r * 0.7], [-r * 0.7, r * 0.7], [r, 0], [-r, 0], [0, r], [0, -r]];
  for (const [tx, ty] of turns) { await page.mouse.move(cx + tx, cy + ty); await page.waitForTimeout(12); }
  const a = await st();
  await page.mouse.up(); await page.waitForTimeout(200);
  ok('R1 (a) 5+ sharp turns inside the circle (r ' + r + ' < R ' + R.toFixed(0) + ' css px) -> 0 dashes, pure movement', a.sw === 0 && a.dashT === 0 && a.stick >= 0, JSON.stringify(a));
  // (b) a fast flick from inside out across the rim
  await reset();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(150);
  await page.mouse.move(cx + 6, cy); await page.waitForTimeout(16);
  await page.mouse.move(cx + R * 0.8, cy - 4); await page.mouse.move(cx + R + 40, cy - 10);
  const held = await st();
  await page.mouse.up();                       // R12: the flick fires on the lift (푸니콘 rule)
  const b = await st();
  await page.waitForTimeout(40);
  await page.screenshot({ path: out + '/6_swipe_ring_fx.png' });
  await page.waitForTimeout(450);
  const gone = await page.evaluate(() => document.querySelectorAll('#jfx > *').length);
  ok('R2 (b) inside -> outside fast flick: nothing while held, one dash on the lift (invulnerable)', held.sw === 0 && b.sw === 1 && b.dashT > 0 && b.iT > 0, JSON.stringify([held.sw, b]));
  ok('R3 (d) fx nodes at the touch point: shock ring + 4 arrow sparks, and NO streak at the screen edge (R20: it read as something spawning there), removed after 0.35 s', b.ring === 1 && b.edge === 0 && b.arrows >= 4 && gone === 0, JSON.stringify({ ring: b.ring, edge: b.edge, arrows: b.arrows, gone }));
  // (c) R12: moving outside the circle never dashes, slow or fast; a short flick there + lift dashes once
  await reset();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(100);
  let x = cx; for (let i = 0; i < 26; i++) { x -= 3; await page.mouse.move(x, cy); await page.waitForTimeout(16); }   // ~190 px/s, ends ~78 px out
  const c0 = await st();
  await page.mouse.move(x, cy - 20); await page.waitForTimeout(8); await page.mouse.move(x, cy - 60); await page.mouse.move(x, cy - 95);   // a fast burst, finger still down
  const c1 = await st();
  for (let i = 0; i < 90; i++) { await page.mouse.move(x + (i % 20), cy - 200 + (i % 7)); await page.waitForTimeout(16); }
  await page.waitForTimeout(150);
  await page.mouse.move(x + 30, cy - 200); await page.waitForTimeout(8); await page.mouse.move(x + 80, cy - 200); await page.mouse.move(x + 115, cy - 200);
  await page.mouse.up();
  const c3 = await st();
  await page.waitForTimeout(450);
  ok('R4 (c) moving outside (slow or a fast burst while held) = no dash; a short flick + lift there = exactly 1', c0.sw === 0 && c1.sw === 0 && c3.sw === 1 && c3.dashT > 0, JSON.stringify([c0.sw, c1.sw, c3]));

  // ---- fps / console / latin ----
  await page.evaluate(() => { const F = window.__ff; F.god(true); F.spawnMany(30); });
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(() => window.__ff.fps());
  ok('Z1 60 fps (companion + 30 enemies)', fps >= 55, 'fps ' + fps.toFixed(1));
  await grab('end');
  ok('Z2 no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  ok('Z3 no Latin letters on screen', latin.length === 0, latin.join(' '));
  fs.writeFileSync(out + '/fateai_console_log.txt', plog.join('\n') + '\n');
  console.log('\n--- FateAI page console (' + plog.length + ' lines, saved to fateai_console_log.txt) ---\n' + plog.slice(0, 22).join('\n'));
  console.log('\n' + results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
})();

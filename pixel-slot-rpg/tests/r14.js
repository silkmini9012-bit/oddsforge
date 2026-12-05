// R14: the fork screen, one place only. Two door cards over the doors are the whole choice UI (3 lines + "이 문으로"):
// no #op fork prompt, no "갈림길" edge marker, no scouting report in the bubble, no long odds strings.
// 390x844 DPR 2 (+ 360 / 320), real touch taps. Screenshots -> screenshots/r14. Usage: node tests/r14.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const out = path.resolve(__dirname, '..', 'screenshots', 'r14');
fs.mkdirSync(out, { recursive: true });
const results = [], report = {};
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };
const latin = [];
const grab = async (page, n) => { const t = await page.evaluate(() => document.body.innerText); const m = t.match(/[A-Za-z]+/g); if (m) latin.push(n + ':' + m.slice(0, 4).join('/')); };
async function newPage(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w || 390, height: h || 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('console', m => { if (m.type() === 'error') page._errs.push(m.text()); });
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.waitForTimeout(400);
  page._cdp = await ctx.newCDPSession(page);
  return page;
}
const quiet = (page) => page.evaluate(() => { const F = window.__ff; F.HINT.cur = null; F.HINT.q.length = 0; F.tfSkip(); F.TF.q.length = 0; F.MSG.q.length = 0; F.MSG.cur = null; F.G.banner.t = 99; F.G.toast.t = 99; F.BRAIN.discT = 99; if (F.EXPL.cur) F.explClose(); });
// a new run, walked to the first fork (wave 3) and cleared: both doors open, the keeper has scouted
const toFork = (page) => page.evaluate(() => {
  const F = window.__ff, G = F.G, H = F.H;
  F.meta().tutDone = true; F.meta().explOff = true; F.CLS.testAuto = true; F.start(true); F.god(true);
  G.spinAt = 1e9; F.FT.cleanCd = 99; F.FT.zoneCd = 1e9; F.FT.zone = null; F.PARTY.tauntCd = 99; F.ASK.cd = 99;
  const clear = () => { const w = G.wave; for (let i = 0; i < 60 * 8 && G.wave === w && !G.travel; i++) { if (F.EXPL.cur) F.explClose(); G.waveSp = G.waveN; G.qIdx = G.qLen; for (const e of F.ENEMIES) if (e.on && !e.def.boss) e.on = false; F.update(F.STEP); } };
  const walk = () => { for (let i = 0; i < 60 * 30 && G.travel; i++) { if (F.EXPL.cur) F.explClose(); const g = F.routeGoal(); if (g) { const dx = g.x - H.x, dy = g.y - H.y, d = Math.hypot(dx, dy) || 1; F.input.mx = dx / d; F.input.my = dy / d; } F.update(F.STEP); } F.input.mx = F.input.my = 0; };
  clear(); clear(); walk(); clear();
  const f = F.RT.rooms[F.RT.from];
  H.x = f.cx; H.y = f.cy + 10; F.camSnap();
  for (let i = 0; i < 20; i++) F.update(F.STEP);
  return { kind: f.kind, pick: F.RT.pick, scouts: F.PARTY.scouts, msg: F.PARTY.scoutMsg };
});
// everything the fork screen shows about the choice
const forkText = (page) => page.evaluate(() => {
  const F = window.__ff, vis = (e) => e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null;
  const cards = [...document.querySelectorAll('#fkc .fc')].filter(vis).map(e => ({ lines: [...e.children].map(c => c.innerText.trim()), text: e.innerText, i: +e.dataset.i }));
  const op = document.getElementById('op'), opOn = op.classList.contains('on');
  const arw = [...document.querySelectorAll('#arw .aw')].filter(vis).map(e => e.innerText.trim());
  const cb = document.getElementById('cbub'), bub = vis(cb) ? cb.innerText.trim() : '';
  const rl = [...document.querySelectorAll('#rlbl div')].filter(vis).map(e => e.innerText.trim());
  const f = F.RT.rooms[F.RT.from], ex = f.exits.slice(0, 2), lx = F.RT.cors[ex[0]].cx <= F.RT.cors[ex[1]].cx ? [0, 1] : [1, 0];
  const rooms = lx.map(k => { const t = F.RT.rooms[F.RT.cors[ex[k]].to]; return { exit: k, zone: t.zone, el: F.ZONES[t.zone].el, scouted: !!t.scouted, elPre: t.elPre }; });
  return { cards, opOn, opText: opOn ? op.innerText : '', opFk: op.querySelectorAll('button.fk').length, arw, bub, rl, body: document.body.innerText, rooms };
});
const BAN = ['비석', '봉인 상자', '영웅 등급 이상', '확률', '포탈', '매복', '저주'];
const REW = { ruin: '보너스방', vault: '상자 2개', shrine: '슬롯 피해 2배', spring: '버프 샘 2개', nest: '상자 확정' };
const RISK = { ruin: '횃불 퍼즐', vault: '수호자 3기', shrine: '체력 소모', spring: '', nest: '' };
const NAME = { ruin: '폐허', vault: '보물고', shrine: '제단실', spring: '샘터', nest: '둥지' };
// one card against the spec: 4 rows (title / 보상 / 위험 / 이 문으로), the reward and risk words, elite = scouted truth or the zone %
function cardSpec(c, rm, left) {
  const [title, rw, rk, btn] = c.lines, e = [];
  const elTxt = rm.scouted && rm.elPre !== undefined ? (rm.elPre ? '정예 나옴!' : '정예 없음') : rm.el >= 1 ? '정예 나옴!' : rm.el <= 0 ? '정예 없음' : '정예 ' + Math.round(rm.el * 100) + '%';
  if (c.lines.length !== 4) e.push('rows ' + c.lines.length);
  if (title !== (left ? '◀ ' + NAME[rm.zone] : NAME[rm.zone] + ' ▶')) e.push('title ' + title);
  if (rw !== '보상' + REW[rm.zone] && rw !== '보상 ' + REW[rm.zone]) e.push('rew ' + rw);
  const risk = rk.replace(/^위험\s*/, '');
  if (risk !== elTxt + (RISK[rm.zone] ? ' · ' + RISK[rm.zone] : '')) e.push('risk ' + risk + ' / want ' + elTxt);
  if (!/^이 문으로/.test(btn || '') && btn !== '닫힘') e.push('btn ' + btn);
  return e;
}

(async () => {
  const browser = await chromium.launch();
  const page = await newPage(browser);

  // ---- T1 / T2 / T3: the fork screen ----
  const fk0 = await toFork(page); await quiet(page);
  await page.waitForTimeout(500);
  const ft = await forkText(page);
  report.fork = fk0; report.cards = ft.cards.map(c => c.lines); report.rooms = ft.rooms;
  await page.screenshot({ path: out + '/1_fork_cards_390.png' }); await grab(page, 'fork390');
  const forkArw = ft.arw.filter(s => /갈림길/.test(s)).length;
  const groups = ft.cards.length + (ft.opOn ? 1 : 0) + (ft.bub ? 1 : 0) + forkArw + ft.rl.length;
  const toastHit = await page.evaluate(() => { const F = window.__ff; F.G.toast.s = '3번 릴에 검 조각'; F.G.toast.t = 0; F.G.toast.id++; return 0; }).then(() => page.waitForTimeout(150)).then(() => page.evaluate(() => { const x = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, t = document.getElementById('toast').getBoundingClientRect(); return [...document.querySelectorAll('#fkc .fc')].filter(e => e.offsetParent).filter(e => x(e.getBoundingClientRect(), t)).length; }));
  await page.evaluate(() => { window.__ff.G.toast.t = 99; });
  report.T1 = { cards: ft.cards.length, opOn: ft.opOn, opFk: ft.opFk, arwFork: forkArw, ruleText: (ft.body.match(/문 하나를 지나면/g) || []).length, groups, bubble: ft.bub, toastOverCards: toastHit };
  ok('T1 entering the fork: exactly 2 door cards; #op fork banner/buttons 0; #arw "갈림길" 0; "문 하나를 지나면" on screen 0; fork text groups ≤ 3',
    fk0.kind === 'fork' && ft.cards.length === 2 && ft.opFk === 0 && !/갈림길|문 하나를/.test(ft.opText) && forkArw === 0 && report.T1.ruleText === 0 && groups <= 3 && toastHit === 0, JSON.stringify(report.T1));
  const spec = ft.cards.map((c, k) => cardSpec(c, ft.rooms[k], k === 0));
  const contra = ft.cards.filter((c, k) => ft.rooms[k].scouted && /정예 \d+%/.test(c.text)).length;
  // not scouted (the keeper did not look): the zone's elite chance, once
  await page.evaluate(() => { const F = window.__ff, f = F.RT.rooms[F.RT.from]; for (const id of f.exits) { const t = F.RT.rooms[F.RT.cors[id].to]; t._sc = t.scouted; t.scouted = false; } });
  await page.waitForTimeout(150);
  const ft2 = await forkText(page);
  const spec2 = ft2.cards.map((c, k) => cardSpec(c, ft2.rooms[k], k === 0));
  const pctOnce = ft2.cards.every((c, k) => { const m = c.text.match(/\d+%/g) || [], el = ft2.rooms[k].el; return el > 0 && el < 1 ? m.length === 1 && /정예 \d+%/.test(c.text) : m.length === 0; });
  await page.evaluate(() => { const F = window.__ff, f = F.RT.rooms[F.RT.from]; for (const id of f.exits) { const t = F.RT.rooms[F.RT.cors[id].to]; t.scouted = t._sc; } });
  report.T2 = { scouted: ft.cards.map(c => c.lines.slice(1, 3)), unscouted: ft2.cards.map(c => c.lines.slice(1, 3)), contradictions: contra, specErr: spec.concat(spec2).flat() };
  ok('T2 each card: 보상 + 위험 rows; scouted card = "정예 나옴!" / "정예 없음" only, 0 elite % on it (0 contradictions); unscouted = one "정예 N%"',
    ft.rooms.every(r => r.scouted) && spec.every(e => !e.length) && spec2.every(e => !e.length) && contra === 0 && pctOnce, JSON.stringify(report.T2));
  // T3: banned words, 3+ middle dots, phrases over 12 characters (each "·"-separated phrase without its row label)
  const forkTexts = ft.cards.map(c => c.text).concat(ft2.cards.map(c => c.text), [ft.bub, ft.opText], ft.arw);
  const banned = BAN.filter(w => forkTexts.some(t => t.includes(w)));
  const dots = ft.cards.concat(ft2.cards).filter(c => c.lines.some(l => (l.match(/·/g) || []).length >= 3)).length;
  const phrases = ft.cards.concat(ft2.cards).flatMap(c => c.lines.slice(1, 3).map(l => l.replace(/^(보상|위험)\s*/, '')).flatMap(l => l.split(' · ')));
  const long = phrases.filter(p => p.length > 12);
  const pct = ft.cards.concat(ft2.cards).flatMap(c => (c.text.match(/[^\n]*\d+%/g) || [])).filter(s => !/정예 \d+%$/.test(s.trim()));
  report.T3 = { banned, dots3: dots, over12: long, otherPct: pct, phrases: [...new Set(phrases)] };
  ok('T3 fork screen: banned words 0, lines with 3+ "·" 0, phrases over 12 chars 0, any % other than the unscouted elite 0',
    banned.length === 0 && dots === 0 && long.length === 0 && pct.length === 0, JSON.stringify(report.T3));

  // ---- T4: a real tap on a card picks that door (both sides, new runs); no joystick / dash from the tap ----
  const T4 = [];
  for (const side of [0, 1]) {
    await toFork(page); await quiet(page); await page.waitForTimeout(300);
    const before = await page.evaluate(() => ({ n: window.__ff.tune('SW.n'), dash: window.__ff.H.dashT }));
    const box = await page.locator('#fkc .fc >> nth=' + side).boundingBox();
    // tap near the card's edge too (anywhere on the card works)
    await page.touchscreen.tap(box.x + box.width * (side ? 0.85 : 0.15), box.y + box.height * 0.3);
    await page.waitForTimeout(120);
    const r = await page.evaluate((side) => {
      const F = window.__ff, f = F.RT.rooms[F.RT.from], ex = f.exits, lx = F.RT.cors[ex[0]].cx <= F.RT.cors[ex[1]].cx ? [0, 1] : [1, 0], want = lx[side];
      const cards = [...document.querySelectorAll('#fkc .fc')].map(e => ({ cls: e.className, btn: e.children[3].innerText }));
      return { pick: F.RT.pick, want, shut: ex.map(id => F.RT.cors[id].shut), stick: F.input.stickId, dashN: F.tune('SW.n'), ban: document.getElementById('ban').innerText.replace(/\n/g, ' / '), cards };
    }, side);
    r.dashFromTap = r.dashN - before.n;
    if (side === 1) { await page.screenshot({ path: out + '/3_fork_picked.png' }); await grab(page, 'picked'); }
    await page.waitForTimeout(1400);
    r.cardsAfter = await page.evaluate(() => [...document.querySelectorAll('#fkc .fc')].filter(e => getComputedStyle(e).display !== 'none').length);
    T4.push(r);
  }
  report.T4 = T4;
  ok('T4 tap a card (real touch, both sides, new runs): RT.pick = that door, the other door shut; the tap starts no joystick and no dash; picked card lit, other "닫힘", then the cards go and a 1-line banner says where',
    T4.every(r => r.pick === r.want && r.shut[r.want] === false && r.shut[1 - r.want] === true && r.stick === -1 && r.dashFromTap === 0 && r.cardsAfter === 0 && /로 갑니다/.test(r.ban) && r.cards.some(c => /pk/.test(c.cls)) && r.cards.some(c => /sh/.test(c.cls) && c.btn === '닫힘')),
    JSON.stringify(T4.map(r => ({ pick: r.pick, want: r.want, shut: r.shut, stick: r.stick, dash: r.dashFromTap, after: r.cardsAfter, ban: r.ban, cards: r.cards }))));

  // ---- T5: walking into a door still picks it ----
  await toFork(page); await quiet(page);
  const T5 = await page.evaluate(() => {
    const F = window.__ff, G = F.G, H = F.H, f = F.RT.rooms[F.RT.from], ex = f.exits, k = F.RT.cors[ex[0]].cx <= F.RT.cors[ex[1]].cx ? 1 : 0, c = F.RT.cors[ex[k]];
    for (let i = 0; i < 60 * 10 && F.RT.pick < 0; i++) { const tx = c.cx, ty = Math.abs(H.x - c.cx) > 3 ? H.y : (c.y0 + c.y1) / 2, dx = tx - H.x, dy = ty - H.y, d = Math.hypot(dx, dy) || 1; /* line up with the door, then walk in */ F.input.mx = dx / d; F.input.my = dy / d; F.update(F.STEP); }
    F.input.mx = F.input.my = 0;
    return { pick: F.RT.pick, want: k, shut: ex.map(id => F.RT.cors[id].shut), hero: [Math.round(H.x), Math.round(H.y)], door: [c.cx, c.y0, c.y1] };
  });
  report.T5 = T5;
  ok('T5 walking into a door picks it (the other shuts)', T5.pick === T5.want && T5.shut[T5.want] === false && T5.shut[1 - T5.want] === true, JSON.stringify(T5));

  // ---- T6: layout at 390 / 360 / 320, camera anywhere in the room, with and without a finger on the joystick ----
  const T6 = {};
  for (const [w, h] of [[390, 844], [360, 780], [320, 693]]) {
    const p = w === 390 ? page : await newPage(browser, w, h);
    await toFork(p); await quiet(p);
    const rows = [];
    for (const [fx, fy, finger] of [[0.5, 0.5, 0], [0.02, 0.1, 0], [0.98, 0.1, 0], [0.5, 0.02, 0], [0.1, 0.9, 0], [0.9, 0.9, 0], [0.5, 0.5, 1], [0.05, 0.3, 1]]) {
      await p.evaluate(([fx, fy]) => { const F = window.__ff, r = F.RT.rooms[F.RT.cur]; F.H.x = r.wx0 + (r.wx1 - r.wx0) * fx; F.H.y = r.wy0 + 30 + (r.wy1 - r.wy0 - 40) * fy; F.camSnap(); F.MSG.cur = null; F.G.banner.t = 99; }, [fx, fy]);
      let ringT = null;
      if (finger) {   // a thumb on the joystick right above the slot bar (its usual place)
        const sp = await p.evaluate(() => document.getElementById('slotp').getBoundingClientRect().top);
        await p._cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w / 2, y: sp - 70, id: 3 }] });
        ringT = sp - 70 - await p.evaluate(() => window.__ff.tune('stickR()') * window.__ff.tune('VIEWP.s'));
      }
      await p.waitForTimeout(160);
      rows.push(await p.evaluate(([finger, ringT]) => {
        const R = (e) => e.getBoundingClientRect(), W = innerWidth, x = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const cards = [...document.querySelectorAll('#fkc .fc')].filter(e => getComputedStyle(e).display !== 'none').map(R);
        const sp = R(document.getElementById('slotp')), mm = R(document.getElementById('mm')), hp = R(document.querySelector('#hud .hp')), chips = [...document.querySelectorAll('#bfc .bc.on')].map(R);
        const F = window.__ff, st = F.input.stickId >= 0;
        return { n: cards.length, inside: cards.every(c => c.left >= 0 && c.right <= W && c.top >= 0), apart: cards.length === 2 && !x(cards[0], cards[1]), mm: cards.every(c => !x(c, mm)), hud: cards.every(c => !x(c, hp) && chips.every(k => !x(c, k))),
          slot: cards.every(c => c.bottom <= sp.top - 8), thumb: cards.every(c => c.bottom <= sp.top - 150 - 8 + 0.5), ring: !finger || !st || cards.every(c => c.bottom <= ringT - 8 + 0.5),
          w49: cards.every(c => c.width <= W * 0.49 + 0.5), h110: cards.every(c => c.height <= 110), touch: cards.every(c => c.height >= 44 && c.width >= 44), whole: [...document.querySelectorAll('#fkc .fc p, #fkc .fc b')].filter(e => e.offsetParent).every(e => e.scrollWidth <= e.clientWidth + 1),
          rects: cards.map(c => [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)]), finger: st };
      }, [finger, ringT]));
      if (finger) await p._cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (w === 390 && fx === 0.98 && !finger) { await p.screenshot({ path: out + '/4_fork_camera_moved.png' }); await grab(p, 'cam'); }
    }
    if (w === 320) { await p.evaluate(() => { const F = window.__ff, r = F.RT.rooms[F.RT.cur]; F.H.x = r.cx; F.H.y = r.cy + 10; F.camSnap(); }); await p.waitForTimeout(200); await p.screenshot({ path: out + '/2_fork_cards_320.png' }); await grab(p, 'fork320'); }
    // the longest card texts at this width: every zone, elite shown, scouted and not
    rows.push(await p.evaluate(async () => {
      const F = window.__ff, f = F.RT.rooms[F.RT.from], ts = f.exits.map(id => F.RT.rooms[F.RT.cors[id].to]), keep = ts.map(t => [t.zone, t.scouted, t.elPre]);
      const cut = [];
      for (const [za, zb] of [['vault', 'shrine'], ['ruin', 'nest'], ['spring', 'vault'], ['shrine', 'ruin']]) for (const sc of [true, false]) {
        ts[0].zone = za; ts[1].zone = zb; for (const t of ts) { t.scouted = sc; t.elPre = true; }
        F.update(F.STEP); await new Promise(r => requestAnimationFrame(r));
        for (const e of document.querySelectorAll('#fkc .fc p, #fkc .fc b')) if (e.offsetParent && e.scrollWidth > e.clientWidth + 1) cut.push(e.innerText);
      }
      ts.forEach((t, i) => { [t.zone, t.scouted, t.elPre] = keep[i]; });
      F.update(F.STEP);
      return { n: 2, inside: true, apart: true, mm: true, hud: true, slot: true, thumb: true, ring: true, w49: true, h110: true, touch: true, whole: cut.length === 0, cut };
    }));
    T6[w] = rows;
    if (p !== page) { page._errs.push(...p._errs); await p.context().close(); }
  }
  report.T6 = T6;
  const lay = Object.values(T6).flat();
  const flags = ['inside', 'apart', 'mm', 'hud', 'slot', 'thumb', 'ring', 'w49', 'h110', 'touch', 'whole'];
  const bad = {}; for (const f of flags) bad[f] = lay.filter(r => !r[f]).length;
  ok('T6 390 / 360 / 320, 8 camera / finger positions each: 2 cards, on screen, apart, clear of minimap / HUD / chips, 8 px above the slot bar, the thumb zone and a live joystick ring; ≤ 49% wide, ≤ 110 px tall, ≥ 44 px, no row cut off',
    lay.every(r => r.n === 2) && flags.every(f => bad[f] === 0), JSON.stringify({ bad, sample: { 390: T6[390][0].rects, 320: T6[320][0].rects } }));

  // ---- T10 (R14b): after a tap, while the cards stay up, they never overlap the banner or a path / edge marker ----
  const T10 = [];
  for (const side of [1, 0]) {
    await toFork(page); await quiet(page); await page.waitForTimeout(300);
    const box = await page.locator('#fkc .fc >> nth=' + side).boundingBox();
    const t0 = Date.now();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    for (const at of [150, 500, 1000, 1500]) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
      const r = await page.evaluate(() => {
        const vis = e => e.offsetParent !== null && getComputedStyle(e).display !== 'none', R = e => e.getBoundingClientRect(), x = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const cards = [...document.querySelectorAll('#fkc .fc')].filter(vis).map(R);
        const ban = document.getElementById('ban'), banR = vis(ban) ? [...ban.children].filter(c => c.innerText.trim()).map(R) : [];
        const arw = [...document.querySelectorAll('#arw .aw')].filter(vis).map(R);
        let hit = 0; for (const c of cards) for (const o of banR.concat(arw)) if (x(c, o)) hit++;
        return { cards: cards.length, ban: banR.length, arw: arw.length, hit, pick: window.__ff.RT.pick, rc: cards.map(c => [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)]), rb: banR.map(c => [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)]) };
      });
      r.at = at; r.side = side; T10.push(r);
    }
  }
  report.T10 = T10;
  ok('T10 after a card tap (both sides): at 0.15 / 0.5 / 1.0 / 1.5 s the cards overlap the banner and the #arw markers 0 times; 0 cards at 1.5 s',
    T10.every(r => r.hit === 0 && r.pick >= 0) && T10.filter(r => r.at === 1500).every(r => r.cards === 0) && T10.some(r => r.at === 150 && r.cards === 2 && r.ban > 0),
    JSON.stringify(T10.map(r => ({ s: r.side, at: r.at, cards: r.cards, ban: r.ban, arw: r.arw, hit: r.hit, rc: r.rc, rb: r.rb }))));

  ok('T7 latin letters on screen 0', latin.length === 0, latin.slice(0, 4).join(' | '));
  ok('T7 console errors 0', page._errs.length === 0, page._errs.slice(0, 3).join(' | '));
  ok('T9 screenshots: 390 cards, 320, picked, camera moved', ['1_fork_cards_390', '2_fork_cards_320', '3_fork_picked', '4_fork_camera_moved'].every(f => fs.existsSync(out + '/' + f + '.png')), '');
  console.log('REPORT ' + JSON.stringify(report));
  console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();

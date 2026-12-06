/* ================================================================
   R12: ONE effect table. Every buff / debuff the player can have lives in BUFF_DEFS, and only this table is read
   by the chip row (HUD), the pickup fly-in, the body expressions, the damage-number tint, the pause list and the
   tests (window.__ff.BUFFS). A def only READS the game's existing state (AI.buf.atk, G.altarT, G.curseW ...):
   nothing here changes a number of the balance.
   fields:
     id, ico (sprite), n (short name, chip), txt (value sentence: popup, pause list, "끝"), kind 'b' buff / 'd' debuff /
     'p' run-permanent (pause list only), col (css), ci (palette, canvas), unit 's' seconds / 'w' waves / '' none,
     on() effect is live, left() remaining (unit), total() full amount, body (hero expression id or ''),
     src (damage sources whose numbers it really raises: 0 sword, 1 slot, 2 auras/mythic), num (font colour),
     fly (a pickup: popup + fly-in + 1.0 s banner), avail() (optional: shown idle when the effect is near but off)
   ================================================================ */
const BUFF_DEFS = [
  { id: 'atk', ico: 'icon_atk', n: '공격', txt: '공격 +25%', kind: 'b', col: '#ff9a3c', ci: C.OR, unit: 's', body: 'atk', src: [0, 1, 2], num: 'o', fly: true,
    on: function () { return AI.buf.atk > 0; }, left: function () { return AI.buf.atk; }, total: function () { return 8; } },
  { id: 'altar', ico: 'icon_heart', n: '슬롯×2', txt: '슬롯 피해 2배', kind: 'b', col: '#ff5f6d', ci: C.R3, unit: 'w', body: 'slot2', src: [1], num: 'r', fly: true,
    on: function () { return G.altarT > 0; }, left: function () { return Math.max(1, Math.ceil(G.altarT / WAVE_T - 1e-6)); }, total: function () { return 3; } },
  { id: 'fever', ico: 'icon_star', n: '피버', txt: '피버 · 자동 스핀', kind: 'b', col: '#ffd166', ci: C.YL, unit: 's', body: '', src: [], fly: true,
    on: function () { return G.feverT > 0; }, left: function () { return G.feverT; }, total: function () { return 8 + (G.mythic >= 0 && MYTHICS[G.mythic].id === 'starfall' ? 2 : 0); } },
  { id: 'guard', ico: 'icon_shield', n: '철벽', txt: '철벽 · 무적', kind: 'b', col: '#e9f4ff', ci: C.CR, unit: 's', body: 'inv', src: [], fly: true,
    on: function () { return H.guardT > 0; }, left: function () { return H.guardT; }, total: function () { return 3; } },
  { id: 'bonus', ico: 'icon_gold', n: '보너스', txt: '무적 · 전리품을 모으세요', kind: 'b', col: '#8ee6ff', ci: C.B3, unit: 's', body: 'inv', src: [], fly: true,
    on: function () { return G.bonusT > 0; }, left: function () { return G.bonusT; }, total: function () { return 30; } },
  { id: 'heal', ico: 'icon_heart', n: '회복', txt: '처치하면 체력 회복', kind: 'b', col: '#6ff2b0', ci: C.G3, unit: 's', body: 'heal', src: [], fly: true,
    on: function () { return G.healKillT > 0; }, left: function () { return G.healKillT; }, total: function () { return 8; } },
  { id: 'regen', ico: 'icon_heart', n: '재생', txt: '초당 체력 3% 회복', kind: 'b', col: '#6ff2b0', ci: C.G3, unit: 's', body: 'heal', src: [], fly: true,
    on: function () { return AI.buf.regen > 0; }, left: function () { return AI.buf.regen; }, total: function () { return 8; } },
  { id: 'spd', ico: 'icon_mom', n: '이속', txt: '이동 속도 +30%', kind: 'b', col: '#8ee6ff', ci: C.B3, unit: 's', body: '', src: [], fly: true,
    on: function () { return AI.buf.speed > 0; }, left: function () { return AI.buf.speed; }, total: function () { return 8; } },
  { id: 'light', ico: 'icon_star', n: '빛', txt: '공격 속도 ×1.5 · 치명 +15%', kind: 'b', col: '#ffe680', ci: C.YL, unit: 's', body: 'as', src: [0], num: 'y', fly: false,
    on: function () { return inLight(); }, avail: function () { return !!(FT.zone && COMP.on); },
    left: function () { return FT.zone ? FT.zone.t : 0; }, total: function () { return KEEP_LIGHT.life; } },
  { id: 'clean', ico: 'icon_gem', n: '정화', txt: '저주를 걷어 냄', kind: 'b', col: '#f2e8d5', ci: C.CR, unit: 's', body: 'clean', src: [], fly: false,
    on: function () { return FT.cleanT > 0 && COMP.on && !!G.curseW && G.wave <= G.curseW; }, left: function () { return FT.cleanT; }, total: function () { return 6; } },
  { id: 'storm', ico: 'icon_atk', n: '폭풍', txt: '칼날 폭풍', kind: 'b', col: '#ffd166', ci: C.YL, unit: 's', body: '', src: [], fly: false,
    on: function () { return G.stormT > 0; }, left: function () { return G.stormT; }, total: function () { return 2.4; } },
  { id: 'chain', ico: 'icon_kills', n: '번개', txt: '처치하면 연쇄 번개', kind: 'b', col: '#6ff2b0', ci: C.G3, unit: 's', body: '', src: [], fly: false,
    on: function () { return G.chainT > 0; }, left: function () { return G.chainT; }, total: function () { return 3; } },
  { id: 'magnet', ico: 'icon_gold', n: '자석', txt: '구슬을 끌어당김', kind: 'b', col: '#ffd166', ci: C.YL, unit: 's', body: '', src: [], fly: false,
    on: function () { return H.magnetT > 0; }, left: function () { return H.magnetT; }, total: function () { return 4; } },
  { id: 'fun', ico: 'icon_star', get n() { return FUN_DEFS[FUN.k] ? FUN_DEFS[FUN.k].s : '사건'; }, get txt() { return FUN_DEFS[FUN.k] ? FUN_DEFS[FUN.k].n + ' · ' + FUN_DEFS[FUN.k].d : '방 사건'; }, kind: 'b', col: '#ffd166', ci: C.YL, unit: 's', body: '', src: [], fly: false,
    on: function () { return FUN.on; }, left: function () { return Math.max(0, FUN.dur - FUN.t); }, total: function () { return FUN.dur || 1; } },   // R23
  // ---- debuffs ----
  { id: 'curse', ico: 'icon_mom', n: '저주', txt: '받는 피해 +25%', kind: 'd', col: '#c77dff', ci: C.V2, unit: 'w', body: 'curse', src: [], fly: true,
    on: function () { return cursed(); }, left: function () { return Math.max(0, G.curseW - G.wave + 1); }, total: function () { return 3; } },
  { id: 'risk', ico: 'icon_kills', n: '위험', txt: '적 체력 +30%', kind: 'd', col: '#ff6b6b', ci: C.R3, unit: 'w', body: 'risk', src: [], fly: true,
    on: function () { return G.riskT > 0; }, left: function () { return G.riskT; }, total: function () { return 3; } },
  { id: 'dim', ico: 'icon_gem_off', n: '등불', txt: '동료 약화 · 슬롯을 돌리면 회복', kind: 'd', col: '#a89bb5', ci: C.L2, unit: '', body: '', src: [], fly: false,
    on: function () { return COMP.on && G.state === ST_RUN && !G.travel && !keeperLit(); }, left: function () { return 0; }, total: function () { return 0; } },
  // ---- run-permanent: the pause list only (rows() -> [[name, value]]) ----
  { id: 'cores', kind: 'p', cap: '코어', rows: function () { const r = []; for (let i = 0; i < CORES.length; i++) if (H.cores[i] > 0) r.push([CORES[i].name + ' ×' + H.cores[i], CORES[i].l.join(' ')]); return r; } },
  { id: 'relics', kind: 'p', cap: '이번 판 유물', rows: function () { return RRELICS.filter(function (x) { return G.rr && G.rr[x.id]; }).map(function (x) { return [x.n, x.d]; }); } },
  { id: 'gear', kind: 'p', cap: '장비', rows: function () {
    const r = [], g = G.gear; if (!g) return r;
    if (g.w >= 3) r.push([GEAR_WN[g.w], '공격 ×' + GEAR_W[g.w]]);
    if (g.a >= 3) r.push([GEAR_AN[g.a], '최대 체력 +' + GEAR_A[g.a] + ' · 받는 피해 -' + Math.round((1 - GEAR_T[g.a]) * 100) + '%']);
    return r; } },
  { id: 'class', kind: 'p', cap: '전직', rows: function () {
    if (H.cls === 'wanderer' || !CLASS_LINES[H.cls]) return [];
    const r = [[H.def.title, CLASS_LINES[H.cls].join(' · ')]];
    const sy = CLASS_SYM[H.cls]; if (sy !== undefined) r.push([SYM_NAME_KO[sy] + ' 심볼', '슬롯 효과 ×1.3']);
    return r; } },
  { id: 'mythic', kind: 'p', cap: '신화 융합', rows: function () { return G.mythic >= 0 ? [[MYTHICS[G.mythic].n, MYTHICS[G.mythic].d]] : []; } },
  { id: 'auras', kind: 'p', cap: '오라', rows: function () { return H.auras.map(function (k) { return [AB[k].name + (H.auraLv[k] > 1 ? ' ' + H.auraLv[k] + '단계' : ''), AB_DESC[k].join(' ')]; }); } },
  { id: 'meta', kind: 'p', cap: '영구 강화', rows: function () {
    const r = [], b = MS.relics || {};
    if ((b.breath | 0) > 0) r.push(['마지막 숨결', '체력 25% 아래 공격 +' + Math.round((BREATH_DMG[b.breath] - 1) * 100) + '%' + (lastStand() ? ' · 지금 발동 중' : '')]);
    if ((b.fate | 0) > 0) r.push(['운명의 손', RELICS[0].d[b.fate - 1] + (G.fateUsed ? ' · 이번 판 사용함' : '')]);
    if ((MS.ward | 0) > 0) r.push(['수호 각인 ' + MS.ward + '단계', '받는 피해 -' + Math.round((1 - wardMul()) * 100) + '%']);
    if (wakeLv() > 0) r.push(['각성 ' + wakeLv() + '단계', '슬롯 피해 +' + Math.round((wakeMul() - 1) * 100) + '%']);
    r.push(['운명검 ' + bladeT() + '단계', '슬롯 피해 ×' + SLOT_BLADE[bladeT()]]);
    return r; } },
];
const SYM_NAME_KO = ['검', '방패', '해골', '별', '금화'];
const BUFF_BY = {}; for (const d of BUFF_DEFS) BUFF_BY[d.id] = d;
const BODY_PRI = ['curse', 'inv', 'atk', 'as', 'heal', 'clean'];   // the hero shows at most 2, in this order
const BUFF_FLY_RISE = 0.25, BUFF_FLY_GO = 0.35, BUFF_POP = 0.8, BUFF_FADE = 0.2, BUFF_END = 0.6;
const BF = { st: {}, from: null, fly: [], pops: [], ends: [], dom: null, chips: [], body: [], seq: 0, log: [] };
function buffReset() {
  BF.st = {}; BF.from = null; BF.log.length = 0; BF.body.length = 0; BF.lastFly = null;
  for (const f of BF.fly) f.el.remove(); BF.fly.length = 0;
  for (const p of BF.pops) p.el.remove(); BF.pops.length = 0;
  for (const e of BF.ends) e.el.remove(); BF.ends.length = 0;
}
function buffSec(d, left) { return d.unit === 'w' ? left * WAVE_T : d.unit === 's' ? left : 1e9; }
// where the next pickup comes from: a world point (fountain, altar), or the slot panel ('slot')
function buffFrom(x, y) { BF.from = { x: x, y: y, slot: x === 'slot', t: G.time }; }
// a popup with no chip (the fountain's heal)
function buffPopup(x, y, s, col) { buffPopEl(x, y, s, col); }
function buffScreen(f, out) {
  if (f && f.slot) { const r = $('reels').getBoundingClientRect(); out[0] = r.left + r.width / 2; out[1] = r.top + 6; return out; }
  if (f) return worldToScreen(f.x, f.y - 14, out);
  return worldToScreen(H.x, H.y - 22, out);
}
const _bw = [0, 0];
function buffPopEl(x, y, s, col) {
  const lay = $('bff'); if (!lay) return;
  buffScreen(x === 'slot' ? { slot: true } : { x: x, y: y }, _bw);
  const el = document.createElement('div'); el.className = 'bpop'; el.textContent = s; el.style.color = col;
  lay.appendChild(el);
  BF.pops.push({ el: el, x: _bw[0], y: _bw[1], t: 0, s: s });
}
/* ---------- per frame: onsets / ends, chips, fly-ins (real time, so slow motion does not stretch the HUD) ---------- */
function buffUpdate(rdt) {
  const run = G.state === ST_RUN || G.state === ST_EVENT || G.state === ST_EVOLVE;
  for (let i = 0; i < BUFF_DEFS.length; i++) {
    const d = BUFF_DEFS[i]; if (d.kind === 'p') continue;
    let s = BF.st[d.id]; if (!s) s = BF.st[d.id] = { on: false, show: false, idle: false, total: 0, born: 0, fade: 0, wait: 0, pop: 0, seq: 0 };
    const on = run && d.on(), show = on || (run && !!(d.avail && d.avail()));
    if (show && !s.show) {                                   // a new chip
      s.born = G.time; s.fade = 0; s.pop = 0.3; s.seq = ++BF.seq; s.total = Math.max(d.total(), on ? d.left() : 0);
      const f = BF.from && G.time - BF.from.t < 0.25 ? BF.from : null;
      if (d.fly && on) { s.wait = BUFF_FLY_RISE + BUFF_FLY_GO; buffFly(d, f); BF.log.push({ id: d.id, t: G.time, txt: d.txt }); if (BF.log.length > 40) BF.log.shift(); }
      else s.wait = 0;
      if (f) BF.from = null;
    }
    if (on && !s.on && s.show) s.total = Math.max(s.total, d.left());
    if (!show && s.show) {                                   // it ended: fade the chip, say "끝"
      s.fade = BUFF_FADE;
      if (s.on && d.fly) buffEnd(d);
    }
    s.on = on; s.show = show; s.idle = show && !on;
    if (s.pop > 0) s.pop -= rdt;
    if (s.fade > 0) s.fade -= rdt;
    if (s.wait > 0) { s.wait -= rdt; if (s.wait <= 0) s.pop = 0.3; }
  }
  buffBodyPick();
  buffDom(rdt);
}
function buffList() {
  const out = [];
  for (const d of BUFF_DEFS) {
    if (d.kind === 'p') { out.push({ id: d.id, kind: 'p', label: d.cap, rows: d.rows() }); continue; }
    const s = BF.st[d.id] || {}, on = !!d.on();
    out.push({ id: d.id, label: d.n, txt: d.txt, kind: d.kind, on: on, shown: !!s.show, left: on ? +(+d.left()).toFixed(2) : 0, total: s.total || d.total(), unit: d.unit, body: d.body, col: d.col, src: d.src.slice() });
  }
  return out;
}
// the chips to draw, in order: debuffs first, then the least time left; idle (near but off) last
function buffChips() {
  const a = [];
  for (const d of BUFF_DEFS) {
    if (d.kind === 'p') continue;
    const s = BF.st[d.id]; if (!s || (!s.show && !(s.fade > 0))) continue;
    a.push({ d: d, s: s, sec: s.show ? (s.idle ? 1e8 : buffSec(d, d.left())) : -1 });
  }
  a.sort(function (x, y) { return (x.d.kind === 'd' ? 0 : 1) - (y.d.kind === 'd' ? 0 : 1) || x.sec - y.sec || x.s.seq - y.s.seq; });
  return a;
}
// the bottom of the chip row in css px (pins keep below it, like they keep below the rest of the HUD)
function buffRowBottom() { const b = BF.dom; if (!b || !b.querySelector('.bc.on')) return 0; return b.getBoundingClientRect().bottom; }
function buffMax() { return window.innerWidth <= 359 ? 3 : 4; }
/* ---------- DOM: the chip row (#bfc, under the HP bar and the wave line), popups and fly-ins (#bff) ---------- */
function buffDomInit() {
  const box = $('bfc'); if (!box || BF.dom) return;
  let h = '';
  for (let i = 0; i < 5; i++) h += '<div class="bc"><i class="bi"></i><b></b><em class="num"></em><s><u></u></s></div>';
  box.innerHTML = h; BF.dom = box; BF.chips = [];
  for (let i = 0; i < 5; i++) { const el = box.children[i]; BF.chips.push({ el: el, ic: el.children[0], b: el.children[1], em: el.children[2], u: el.children[3].children[0], k: '', cls: '', w: '', em_s: '' }); }
}
function buffDom(rdt) {
  buffDomInit(); if (!BF.dom) return;
  const run = G.state === ST_RUN || G.state === ST_EVENT || G.state === ST_EVOLVE;
  const list = run ? buffChips() : [], mx = buffMax();
  const hide = !!(TUT.on && G.state === ST_RUN);            // the tutorial box owns the top of the screen
  if (BF.hide !== hide) { BF.hide = hide; BF.dom.style.visibility = hide ? 'hidden' : ''; }
  // the tyrant's bar sits where the chips live: the chips step down under it while it is up (nothing else moves)
  const bo = $('boss'), bon = !!(bo && bo.classList.contains('on'));
  if (BF.bon !== bon) {   // R28.1: the whole lower stack (curse line, chips, 심연의 눈) steps down under the bar
    BF.bon = bon; const hx = $('hpx');
    if (hx) { hx.style.marginTop = ''; if (bon) { const need = Math.round(bo.getBoundingClientRect().bottom + 4 - hx.getBoundingClientRect().top); if (need > 3) hx.style.marginTop = need + 'px'; } }
  }
  // never under the minimap: if the row would reach it, fold one more chip into "+N" (checked when the set changes)
  let key = mx + '|' + window.innerWidth; for (const it of list) key += ',' + it.d.id;
  if (BF.fitKey !== key) { BF.fitKey = key; BF.fitN = 9; BF.fitChk = true; }
  const cap = Math.min(mx, BF.fitN);
  const n = list.length > cap ? cap - 1 : list.length;
  for (let i = 0; i < 5; i++) {
    const c = BF.chips[i];
    if (i < n) {
      const it = list[i], d = it.d, s = it.s, on = s.show && !s.idle;
      const left = on ? d.left() : 0;
      if (c.k !== d.id) {
        c.k = d.id; c.ic.outerHTML = sp(d.ico, 1.5); c.ic = c.el.children[0]; c.ic.classList.add('bi');
        c.b.textContent = d.n; c.el.style.setProperty('--bc', d.col);
      }
      const blink = on && d.unit === 's' && left <= 2 && left > 0, wave = d.unit === 'w';
      const cls = 'bc on' + (d.kind === 'd' ? ' de' : '') + (s.fade > 0 && !s.show ? ' out' : '') + (blink ? ' bl' : '') + (s.idle ? ' idle' : '') + (s.wait > 0 ? ' wait' : '') + (s.pop > 0 && s.wait <= 0 ? ' pop' : '') + (wave ? ' wv' : '') + (d.unit === '' ? ' nt' : '');
      if (c.cls !== cls) { c.cls = cls; c.el.className = cls; }
      const es = wave ? (on ? left + '웨' : '') : '';
      if (c.em_s !== es) { c.em_s = es; c.em.textContent = es; }
      const w = d.unit === 's' && on ? (clamp(left / (s.total || 1), 0, 1) * 100).toFixed(1) + '%' : '0%';
      if (c.w !== w) { c.w = w; c.u.style.width = w; }
    } else if (i === n && list.length > n) {
      const k = '+' + (list.length - n);
      if (c.k !== k) { c.k = k; c.ic.outerHTML = '<i class="bi" style="display:none"></i>'; c.ic = c.el.children[0]; c.b.textContent = k; c.em.textContent = ''; c.em_s = ''; c.el.style.removeProperty('--bc'); }
      if (c.cls !== 'bc on more') { c.cls = 'bc on more'; c.el.className = 'bc on more'; }
    } else { if (c.cls !== 'bc') { c.cls = 'bc'; c.el.className = 'bc'; } c.k = ''; }
  }
  if (BF.fitChk && list.length) {
    // R28.1: the chips wrap, two rows at most; a third row folds one more chip into "+N"
    const last = BF.chips[Math.min(4, list.length > cap ? cap - 1 : list.length - 1)].el, first = BF.chips[0].el, mm = $('mm');
    const lim = mm ? mm.getBoundingClientRect().left - 4 : window.innerWidth - 4, rr = last.getBoundingClientRect();
    const row3 = last.offsetTop > first.offsetTop + 2 * (first.offsetHeight + 4) - 2;
    if (rr.width > 0) { if ((rr.right > lim || row3) && cap > 2) BF.fitN = cap - 1; else BF.fitChk = false; }
  }
  // fly-ins: rise 0.25 s at the pickup, then 0.35 s to the chip
  for (let i = BF.fly.length - 1; i >= 0; i--) {
    const f = BF.fly[i]; f.t += rdt;
    let x = f.x, y = f.y - 18 * Math.min(1, f.t / BUFF_FLY_RISE);
    if (f.t > BUFF_FLY_RISE) {
      const ch = BF.chips.find(function (c) { return c.k === f.id && c.cls.indexOf('bc on') === 0; });
      if (ch) { const r = BF.dom.getBoundingClientRect(); const ox = ch.el.offsetParent === BF.dom ? 0 : BF.dom.offsetLeft, oy = ch.el.offsetParent === BF.dom ? 0 : BF.dom.offsetTop; f.tx = r.left + ch.el.offsetLeft - ox + ch.ic.offsetLeft + ch.ic.offsetWidth / 2; f.ty = r.top + ch.el.offsetTop - oy + ch.ic.offsetTop + ch.ic.offsetHeight / 2; }   // R28.1: #bfc is static now (the chips' offsetParent is .hp)   // layout box: the chip's pop scale does not move the target
      const u = Math.min(1, (f.t - BUFF_FLY_RISE) / BUFF_FLY_GO), e = u * u * (3 - 2 * u);
      x = f.x + (f.tx - f.x) * e; y = (f.y - 18) + (f.ty - (f.y - 18)) * e;
    }
    f.el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
    f.cx = x; f.cy = y;
    if (f.t >= BUFF_FLY_RISE + BUFF_FLY_GO) { f.el.remove(); BF.fly.splice(i, 1); f.done = G.time; BF.lastFly = { id: f.id, x: Math.round(x), y: Math.round(y), tx: Math.round(f.tx), ty: Math.round(f.ty), t: +f.t.toFixed(3) }; }
  }
  for (let i = BF.pops.length - 1; i >= 0; i--) {
    const p = BF.pops[i]; p.t += rdt;
    const u = p.t / BUFF_POP;
    p.el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y - 26 - 22 * u) + 'px) translate(-50%,-50%) scale(' + (u < 0.15 ? 0.6 + u / 0.15 * 0.5 : 1.1 - Math.min(0.1, (u - 0.15))) + ')';
    p.el.style.opacity = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3);
    if (p.t >= BUFF_POP) { p.el.remove(); BF.pops.splice(i, 1); }
  }
  for (let i = BF.ends.length - 1; i >= 0; i--) {
    const e = BF.ends[i]; e.t += rdt;
    e.el.style.opacity = e.t < BUFF_END - 0.2 ? 1 : Math.max(0, (BUFF_END - e.t) / 0.2);
    if (e.t >= BUFF_END) { e.el.remove(); BF.ends.splice(i, 1); }
  }
  // slot ×2: the slot panel pulses red with a "×2" badge over the reels
  const s2 = run && BUFF_BY.altar.on();
  if (BF.s2 !== s2) { BF.s2 = s2; const sp2 = $('slotp'); if (sp2) sp2.classList.toggle('x2', s2); }
}
function buffFly(d, f) {
  const lay = $('bff'); if (!lay) return;
  buffScreen(f, _bw);
  const el = document.createElement('div'); el.className = 'bfly'; el.innerHTML = sp(d.ico, 2);
  lay.appendChild(el);
  BF.fly.push({ el: el, id: d.id, x: _bw[0], y: _bw[1], tx: 30, ty: 60, t: 0 });
  // the value popup at the same spot
  const p = document.createElement('div'); p.className = 'bpop'; p.textContent = d.txt; p.style.color = d.col;
  lay.appendChild(p); BF.pops.push({ el: p, x: _bw[0], y: _bw[1], t: 0, s: d.txt });
}
function buffEnd(d) {
  const lay = $('bff'), ch = BF.chips.find(function (c) { return c.k === d.id && c.cls.indexOf('bc on') === 0; }); if (!lay) return;
  let x = 60, y = 80;
  if (ch) { const r = ch.el.getBoundingClientRect(); x = r.left; y = r.bottom + 2; }
  const el = document.createElement('div'); el.className = 'bend'; el.textContent = d.txt + ' 끝'; el.style.color = d.col;
  el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  lay.appendChild(el); BF.ends.push({ el: el, t: 0, s: d.txt + ' 끝' });
}
/* ---------- body expressions: at most 2 on the hero, by BODY_PRI ---------- */
function buffBodyPick() {
  const b = BF.body; b.length = 0;
  if (!(G.state === ST_RUN || G.state === ST_EVENT || G.state === ST_EVOLVE) || H.st === H_DEAD) return;
  for (const k of BODY_PRI) {
    if (b.length >= 2) break;
    for (const d of BUFF_DEFS) if (d.body === k && d.kind !== 'p' && d.on()) { b.push(k); break; }
  }
}
function bodyOn(k) { return BF.body.indexOf(k) >= 0; }
function buffTick(dt) {            // world-time particles for the hero expressions (called from the game update)
  if (!BF.body.length || H.st === H_DEAD) return;
  BF.pt = (BF.pt || 0) - dt;
  if (BF.pt > 0) return;
  BF.pt = 0.09;
  if (bodyOn('heal')) particle(H.x + rnd(-6, 6), H.y - rnd(0, 6), rnd(-4, 4), -rnd(18, 30), -10, 0.6, Math.random() < 0.6 ? C.G3 : C.G2, 1);
  if (bodyOn('clean')) particle(H.x + rnd(-7, 7), H.y - rnd(2, 16), 0, -14, 0, 0.5, C.CR, 1);
  if (bodyOn('curse')) particle(H.x + rnd(-5, 5), H.y - rnd(6, 12), rnd(-3, 3), 6, 60, 0.45, Math.random() < 0.5 ? C.V2 : C.P2, Math.random() < 0.3 ? 2 : 1);
  if (bodyOn('as') && H.st !== H_IDLE) { const g = grab(GHOSTS); if (g) { const m = heroMeta(); g.x = H.x - H.dx * 3; g.y = H.y - H.dy * 2; g.m = m; g.fi = animFrame(m, H.at); g.flip = H.face < 0; g.t = 0; g.a = 0.45; } }
}
// a sword swing while the attack buff is on: a bigger orange smear + 2-3 embers (heroStrike)
function buffSwing(fxName, cx, cy, ang, sc) {
  if (!bodyOn('atk')) return;
  fx('fx_smear_y', cx, cy, ang, sc * 1.15, false, true);
  fx('fx_smear_r', cx, cy, ang, sc * 1.15, true, true);
  const n = 2 + (Math.random() < 0.5 ? 1 : 0);
  for (let k = 0; k < n; k++) particle(cx + Math.cos(ang) * 12 + rnd(-4, 4), cy + Math.sin(ang) * 10 + rnd(-4, 4), rnd(-20, 20), -rnd(20, 40), 40, 0.4, k & 1 ? C.OR : C.YL, 1);
}
// the damage number of a hit: the active buff that really raised it (by damage source) tints and grows it
function buffNumTint(src) {
  for (const k of BODY_PRI.concat(['slot2'])) {
    for (const d of BUFF_DEFS) if (d.kind === 'b' && d.body === k && d.src.indexOf(src) >= 0 && d.on()) return d;
  }
  return null;
}
// the hero's canvas-side expressions (drawn in drawHero)
function buffDrawHero(m, flip, bobX) {
  if (!BF.body.length) return;
  if (bodyOn('inv') && (((G.time * 8) | 0) & 1)) {   // white outline blink
    v.globalAlpha = 0.8;
    for (let k = 0; k < 4; k++) sprA(m, H.at, H.x + bobX + (k === 0 ? 1 : k === 1 ? -1 : 0), H.y + (k === 2 ? 1 : k === 3 ? -1 : 0), flip, true, true);
    v.globalAlpha = 1;
  }
}
function buffDrawScreen() {
  // a faint violet vignette while cursed (off during fever: the rainbow edge owns the frame then)
  if (bodyOn('curse') && !(G.feverT > 0)) {
    v.globalAlpha = 0.07 + 0.02 * Math.sin(G.time * 3);
    v.fillStyle = PAL[C.V1];
    const t = ARENA_TOP, b = ARENA_BOT, w = 10;
    v.fillRect(0, t, VW, w); v.fillRect(0, b - w, VW, w); v.fillRect(0, t + w, w, b - t - 2 * w); v.fillRect(VW - w, t + w, w, b - t - 2 * w);
    v.globalAlpha = 1;
  }
}
// a small red up-triangle over an enemy's HP bar while the risky path is on
function buffEnemyMark(x, y) {
  if (!(G.riskT > 0)) return;
  rectP(x, y, 1, 1, C.R3); rectP(x - 1, y + 1, 3, 1, C.R3); rectP(x - 2, y + 2, 5, 1, C.R3);
}
// a small up-triangle after a buffed damage number
function numTri(x, y, ci) { rectP(x, y, 1, 1, ci); rectP(x - 1, y + 1, 3, 1, ci); rectP(x - 2, y + 2, 5, 1, ci); }
/* ---------- the pause list "내 효과" ---------- */
function buffPauseHtml() {
  const tb = [], td = [];
  for (const d of BUFF_DEFS) {
    if (d.kind === 'p' || !d.on()) continue;
    const l = d.left(), lt = d.unit === 's' ? Math.ceil(l) + '초 남음' : d.unit === 'w' ? l + '웨이브 남음' : '';
    const row = '<div class="br' + (d.kind === 'd' ? ' de' : '') + '">' + sp(d.ico, 1) + '<b style="color:' + d.col + '">' + escH(d.n) + '</b><span>' + escH(d.txt) + '</span><em class="num">' + lt + '</em></div>';
    (d.kind === 'd' ? td : tb).push(row);
  }
  let h = '<div class="bfl"><div class="cap">내 효과</div>';
  if (td.length) h += '<div class="sub de">불리한 효과</div>' + td.join('');
  h += '<div class="sub">지금 받는 효과</div>' + (tb.length ? tb.join('') : '<div class="none">지금 붙어 있는 시간제 효과가 없습니다</div>');
  for (const d of BUFF_DEFS) {
    if (d.kind !== 'p') continue;
    const r = d.rows(); if (!r.length) continue;
    h += '<div class="sub">' + d.cap + '</div>';
    for (const x of r) h += '<div class="br p"><b>' + escH(x[0]) + '</b><span>' + escH(x[1]) + '</span></div>';
  }
  return h + '</div>';
}

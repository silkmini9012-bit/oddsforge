/* ================================================================
   R6 DOM UI: title, forge hub (4 tabs: 출정 / 강화 / 운명의 릴 / 도감), battle HUD,
   card pick, extract/descend, result. Every visible word is Korean and lives here.
   One screen, one purpose; the canvas only draws the battle art.
   ================================================================ */
const UI = { tab: 0, dirty: true, sheet: -1, cx: -1, flashId: '', flashT: 0, last: -1, cardKey: '', hud: {}, banT: -1, toastT: -1, stageT: 0 };
const $ = function (id) { return document.getElementById(id); };
const SHW = 512, SHH = 1032;
(function () { const st = document.createElement('style'); st.textContent = '.spr{background-image:url("' + SHEET_SRC + '")}'; document.head.appendChild(st); })();
function uiDirty() { UI.dirty = true; }
function uiFlash(id) { UI.flashId = id; UI.flashT = 0.45; }
function fmt(n) { n = Math.max(0, Math.round(n || 0)); return n >= 100000 ? (Math.floor(n / 1000) / 10) + '만' : n.toLocaleString('ko-KR'); }
// sprite frame as an inline element at an integer scale (pixel art stays crisp)
function sp(name, sc, fi, cls) {
  const m = META[name]; if (!m) return '';
  const f = m.frames[fi | 0] || m.frames[0];
  return '<i class="spr ' + (cls || '') + '" style="width:' + f[2] * sc + 'px;height:' + f[3] * sc + 'px;background-position:' + (-f[0] * sc) + 'px ' + (-f[1] * sc) + 'px;background-size:' + SHW * sc + 'px ' + SHH * sc + 'px"></i>';
}
function sprPos(name, sc, fi) { const f = META[name].frames[fi | 0] || META[name].frames[0]; return (-f[0] * sc) + 'px ' + (-f[1] * sc) + 'px'; }
const SYM_ICO = ['icon_atk', 'icon_shield', 'icon_kills', 'icon_star', 'icon_gold', 'icon_gem_off'];
function symIco(s) { return SYM_ICO[s > 5 ? 5 : s]; }
const ICO = {
  soul: function (sc) { return sp('icon_gem', sc || 2); },
  ore: function (sc) { return sp('icon_gold', sc || 2); },
};
const SVG = {
  go: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6M16 16l4 4M19 21l2-2"/><path d="M9.5 6.5 14 2h3v3l-4.5 4.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21h16"/><path d="M6 17h12l-1.5-5h-9z"/><path d="M12 3v6M9 6l3-3 3 3"/></svg>',
  reel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/><circle cx="6" cy="12" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/><circle cx="18" cy="12" r=".8" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2.5z"/><path d="M8 7h8M8 11h6"/></svg>',
};
const TABS = [['go', '출정'], ['up', '강화'], ['reel', '운명의 릴'], ['book', '도감'], ['dare', '임무']];
SVG.dare = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 10h16"/><path d="m9.5 15 2 2 3.5-4"/></svg>';
SVG.nem = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c-4 0-7 3-7 7 0 2.5 1.2 4.3 3 5.5V19h8v-3.5c1.8-1.2 3-3 3-5.5 0-4-3-7-7-7z"/><circle cx="9.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.2" fill="currentColor"/><path d="M10 19v2M14 19v2"/></svg>';
// R18: the tab list (숙적 is always last; 도전 joins once unlocked)
function tabKeys() { return [0, 1, 2, 3, 4, 6, 5]; }   // R27: 영웅 (6) before 숙적   // R23: 임무 is always there (the daily challenge lives inside it)
TABS.push(['nem', '숙적']);
function tabCount() { return tabKeys().length; }

/* ---------------- hub ---------------- */
function renderHub() {
  UI.dirty = false;
  $('cur').innerHTML = '<span class="s num">' + ICO.soul() + fmt(MS.souls) + '</span><span class="o num">' + ICO.ore() + fmt(MS.ore) + '</span>';
  let tb = '';
  const n = tabCount(); if (UI.tab >= n) UI.tab = 0;
  const keys = tabKeys();
  for (let i = 0; i < n; i++) { const T = TABS[keys[i]], dot = (UI.newTab === i || (keys[i] === 5 && NM().pend.length) || (keys[i] === 4 && questClaimable()) || (keys[i] === 6 && heroDotAny())) && UI.tab !== i; tb += '<button data-a="tab" data-v="' + i + '" class="' + (UI.tab === i ? 'on' : '') + '">' + tabIco(T[0]) + '<span>' + T[1] + '</span>' + (dot ? '<i class="nw"></i>' : '') + '</button>'; }
  const tbe = $('tb'); tbe.innerHTML = tb; tbe.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
  // R29: the page keeps its scroll across re-renders of the same (sub-)tab; the 영웅 tab's sheet sits outside the scroller
  const old = $('pg').firstChild, sk = UI.tab + '|' + (keys[UI.tab] === 6 ? HUI.tab : 0), st0 = old && UI.scrK === sk ? old.scrollTop : 0;
  const body = [tabGo, tabUp, tabReel, tabCodex, tabQuest, tabNem, tabHero][keys[UI.tab]]();
  const hero = keys[UI.tab] === 6, osh = document.getElementById('hsheet'), shK = HUI.sheet + '|' + (HUI.sheet === 'sk' ? HUI.skv : HUI.sel), sst = osh && UI.shK === shK ? osh.scrollTop : 0;
  let sh = hero ? heroSheet() : '';
  if (sh && osh) sh = sh.replace('class="hsheet"', 'class="hsheet still"');   // already up: no slide-in again on a re-render
  $('pg').innerHTML = '<div class="tp' + (UI.tab === 1 || UI.tab === 0 || keys[UI.tab] >= 4 ? ' scr' : '') + (sh ? ' hsp' : '') + '">' + body + '</div>' + sh;
  UI.shK = shK; if (sst) { const ns = document.getElementById('hsheet'); if (ns) ns.scrollTop = sst; }
  UI.scrK = sk; if (st0) $('pg').firstChild.scrollTop = st0;
  if (hero && HUI.swap) { const tp = $('pg').firstChild, q = tp.querySelector('.skq'); if (q) { const d = q.getBoundingClientRect().top - tp.getBoundingClientRect().top; if (d < 0 || d > tp.clientHeight - q.offsetHeight) tp.scrollTop += d - 60; } }   // R29: the slots to pick from are in view
  UI.stageEl = UI.tab === 0 ? document.querySelector('.stage .hero i') : null;
}
function stageScale() { return window.innerHeight >= 700 ? 6 : 4; }
function tabGo() {
  const t = bladeT(), best = MS.stats.bestWave | 0;
  let h = '<div class="stage"><div class="hero">' + sp('hero_wanderer_idle', stageScale()) + '</div><div class="floor"></div>' +
    (MS.title ? '<div class="ttl">«' + MS.title + '»</div>' : '') + '<div class="cls">떠돌이</div><div class="badge">운명검 ' + t + '단계 <span class="pw">· 전투력 ' + fmt(metaPower()) + '</span></div></div>';
  if (!KB.goDone) campEnter();   // R28: the keeper's line for this visit (once per entry)
  h += kbubHtml('go');
  h += '<div class="recs"><div class="rec panel"><div class="cap">최고 깊이</div><b class="num">' + MS.stats.deepest + '층</b></div>' +
    '<div class="rec panel"><div class="cap">최고 기록</div><b class="num">' + (best ? best + '웨이브' : '없음') + '</b></div>' +
    '<div class="rec panel"><div class="cap">출정</div><b class="num">' + MS.stats.runs + '회</b></div></div>';
  if (G.offline) {
    const o = G.offline, hr = Math.floor(o.mins / 60), mn = o.mins % 60;
    h += '<div class="claim panel"><div class="ic">' + ICO.ore(4) + '</div><div class="t"><b>광석 ' + o.ore + ' 제련 완료</b>' + (hr ? hr + '시간' + (mn ? ' ' + mn + '분' : '') : mn + '분') + ' 동안 화로가 일했습니다</div><button class="btn gold" data-a="claim">받기</button></div>';
  }
  h += recCard();   // R28: per class (view only)
  h += questCard();   // R23
  h += nextCard();
  h += '<div class="goWrap"><button class="btn gold go" data-a="go">출정하기</button><div class="cap">끝없는 심연 · 12웨이브마다 폭군 · 매번 다른 길</div></div>';
  return h;
}
// R28: the class record board (view only): best wave · floor · kills for each first class played
function recCard() {
  const R = MS.recs || {}, ks = Object.keys(CLASSES).filter(function (k) { return R[k] && (R[k].wave | 0) > 0; });
  if (!ks.length) return '';
  let h = '<div class="rcard panel"><div class="cap">직업별 기록</div>';
  for (const k of ks) h += '<div class="rrow"><b>' + CLASSES[k].title + '</b><span class="num">' + R[k].wave + '웨이브 · ' + R[k].floor + '층 · 처치 ' + fmt(R[k].kills) + '</span></div>';
  return h + '</div>';
}
// R7: the next thing to unlock, always visible on the sortie tab
function nextCard() {
  const nu = nextUnlock(); if (!nu) return '';
  const c = Math.min(nu.cur(), nu.need), pct = Math.round(c / nu.need * 100);
  return '<div class="nxt panel"><div class="ic">' + sp(nu.ico, 4) + '</div><div class="tx"><div class="cap">다음 해금 · <b>' + nu.n + '</b></div><div class="ef">' + nu.c + ' <b class="num">' + c + '/' + nu.need + '</b></div><div class="bar"><i style="width:' + pct + '%"></i></div></div></div>';
}
function tabDaily() {
  const r = dailyRule(), done = MS.dailyDone === todayKey();
  return '<div class="h1">일일 도전</div>' +
    '<div class="panel dly"><div class="cap">오늘의 규칙</div><div class="nm" style="font-size:24px;margin-top:4px">' + r.n + '</div><div class="ef" style="margin-top:6px">' + r.d + '</div></div>' +
    '<div class="panel dly"><div class="ef">' + (done ? '오늘의 영혼 2배 보상을 이미 받았습니다. 연습 삼아 다시 도전할 수 있습니다.' : '오늘 처음 마치는 도전은 남긴 영혼이 2배가 됩니다.') + '</div><div class="cap" style="margin-top:6px">모두 같은 운명으로 시작합니다 · 날마다 규칙이 바뀝니다</div></div>' +
    '<div class="goWrap"><button class="btn gold go" data-a="daily">도전 시작</button></div>';
}
function costBtn(op) {
  if (op.lv >= op.max) return '<span class="cost max">최고</span>';
  return '<span class="cost num ' + (canPay(op) ? '' : 'no') + '">' + (op.cur === 'S' ? ICO.soul() : ICO.ore()) + fmt(op.cost) + '</span>';
}
function tabUp() {
  const ops = upOptions(), by = {}; for (const o of ops) by[o.id] = o;
  const t = bladeT(), fl = function (id) { return UI.flashT > 0 && (UI.flashId === id || UI.flashId === 'all') ? ' flash' : ''; };
  // R29: each card reads next effect -> cost -> what is short, in that order
  const card = function (id, ico, name, eff) {
    return '<button class="uc panel' + fl(id) + (canPay(by[id]) ? ' can' : '') + '" data-a="up" data-v="' + id + '"><div class="ic">' + ico + '</div><div class="tx"><div class="nm">' + name + '</div><div class="ef">' + eff + '</div>' + upCostLine(by[id]) + '</div></button>';
  };
  let h = '';
  h += card('blade', sp('icon_atk', 5), '운명검 ' + t + '단계', t < 5 ? '다음 단계: ' + BLADE[t + 1].d : '최고 단계 · ' + BLADE[5].d);
  { const sc = MS.symc | 0, cap = SYM_CAP0 + sc; h += card('sym', sp('icon_star', 5), '문양 연마 ' + sc + '단계', sc < SYM_CAP_MAX - SYM_CAP0 ? '다음 단계: 슬롯 문양 최고 단계 ' + cap + ' → ' + (cap + 1) : '최고 단계 · 슬롯 문양 최고 단계 ' + cap); }
  h += card('life', sp('icon_heart', 5), '생명 단련 ' + MS.life + '단계', (MS.life < LIFE_MAX ? '다음 단계: 최대 체력 +' + bal().life + ' · ' : '최고 단계 · ') + '지금 +' + MS.life * bal().life);
  h += card('ward', sp('icon_shield', 5), '수호 각인 ' + MS.ward + '단계', (MS.ward < WARD_MAX ? '다음 단계: 받는 피해 -' + Math.round((1 - bal().ward) * 100) + '% 더 · ' : '최고 단계 · ') + '지금 -' + Math.round((1 - wardMul()) * 100) + '%');
  h += '<div class="rel panel' + fl('fate') + fl('breath') + fl('furnace') + '"><div class="row"><div class="nm">각인 유물</div><div class="cap">광석으로 강화 · 누르면 바로 강화</div></div><div class="slots">';
  for (const R of RELICS) {
    const op = by[R.id], lv = op.lv;
    let pips = ''; for (let i = 0; i < R.max; i++) pips += '<i class="' + (i < lv ? 'f' : '') + '"></i>';
    h += '<button class="slot ' + (canPay(op) ? 'can' : '') + '" data-a="up" data-v="' + R.id + '"><div class="bx">' + sp(R.icon, 4) + '<div class="pips">' + pips + '</div></div><div class="n">' + R.name + '</div><div class="c num">' + (lv >= R.max ? '최고' : '광석 ' + op.cost) + '</div></button>';
  }
  h += '</div><div class="rln">';
  for (const R of RELICS) { const op = by[R.id], lv = op.lv; h += '<div class="rlc"><b>' + R.name + ' ' + lv + '/' + R.max + '</b><span>' + (lv < R.max ? '다음 단계: ' + R.d[lv] : '최고 단계 · ' + R.d[R.max - 1]) + '</span>' + upCostLine(op) + '</div>'; }
  h += '</div></div>';
  if (unlocked('chest')) {
    const cr = UI.chestRes;
    h += '<div class="chest panel' + fl('chest') + '"><div class="ic">' + sp('icon_gem', 4) + '</div><div class="tx"><div class="nm">유물 상자</div><div class="ef">' +
      (cr ? (cr.wait ? '<span>상자를 여는 중…</span>' : '<span style="color:' + GRADES[cr.g].css + '">' + cr.s + '</span>') : '영혼과 각인 유물 강화 · 전설 확정까지 ' + (50 - (MS.chestPity | 0)) + '회') + '</div></div>' +
      '<span class="cost num ' + (MS.ore >= CHEST_COST ? '' : 'no') + '" data-a="chest">' + ICO.ore() + CHEST_COST + '</span></div>';
  }
  h += '<div class="two"><button class="btn gold" data-a="best">한 번에 강화</button><button class="btn line" data-a="all">전부 강화</button></div>';
  return h;
}
// R18: 숙적 — the board of nemeses, trophies to claim, the trophy collection and its slots
function tabNem() {
  const N = NM(), S = nemSlots(), nx = nemSlotNext();
  let h = '<div class="h1">숙적</div><div class="cap" style="margin-top:-6px">너를 쓰러뜨린 적은 네 싸움법을 배워 돌아온다 · 쓰러뜨리면 각인</div>';
  for (let pi = 0; pi < N.pend.length; pi++) {
    const p = N.pend[pi];
    h += '<div class="panel nmc pend"><div class="cap">복수의 전리품 · ' + p.nm + ' · ' + p.g + '등급</div><div class="ef">각인 하나를 고르세요</div><div class="tch">';
    for (const t of p.tr) { const cur = N.tro[t] | 0, g = Math.min(5, p.g > cur ? p.g : cur + 1); h += '<button class="btn line" data-a="tclaim" data-v="' + pi + ':' + t + '"><b>' + TROPHY[t].n + '</b><small>' + TROPHY[t].d(g) + (cur ? ' · 지금 ' + cur + '등급' : '') + '</small></button>'; }
    h += '</div></div>';
  }
  const own = TRO_KEYS.filter(function (k) { return N.tro[k] > 0; });
  h += '<div class="panel nmc"><div class="row" style="display:flex;justify-content:space-between;align-items:baseline"><div class="nm">각인 ' + N.eq.length + '/' + S + '칸</div><div class="cap">' + (nx ? '숙적 ' + nx + '명 처치 때 칸 +1 · 지금 ' + N.slay + '명' : '모든 칸 열림') + '</div></div>';
  if (!own.length) h += '<div class="ef" style="margin-top:6px">아직 각인이 없습니다. 숙적을 쓰러뜨리면 얻습니다.</div>';
  else { h += '<div class="tgrid">'; for (const k of own) { const on = N.eq.indexOf(k) >= 0; h += '<button class="tro' + (on ? ' on' : '') + '" data-a="tequip" data-v="' + k + '"><b>' + TROPHY[k].n + ' <em>' + N.tro[k] + '등급</em></b><small>' + TROPHY[k].d(N.tro[k]) + '</small><i>' + (on ? '장착 중' : '누르면 장착') + '</i></button>'; } h += '</div>'; }
  h += '<div class="cap" style="margin-top:6px">모은 각인 ' + own.length + '/' + TRO_KEYS.length + '</div></div>';
  if (!N.list.length) h += '<div class="panel nmc"><div class="ef">아직 숙적이 없습니다. 쓰러지면 너를 쓰러뜨린 적이 이름을 얻고 심연에서 기다립니다.</div></div>';
  const L = N.list.slice().sort(function (a, b) { return b.lv - a.lv; });
  for (const r of L) {
    const grow = NEM_GROW_RUNS - (r.runs % NEM_GROW_RUNS);
    h += '<div class="panel nmc"><div class="row" style="display:flex;justify-content:space-between;align-items:baseline"><div class="nm c-r">' + r.nm + '</div><b class="num">' + r.lv + '단계</b></div>' +
      '<div class="cap">' + NEM_ORG[r.org] + ' 출신 · 심연 ' + r.fl + '층에서 기다림 · 너를 ' + r.kills + '번 쓰러뜨림' + (r.esc ? ' · ' + r.esc + '번 달아남' : '') + '</div>' +
      '<div class="ef">' + nemTraitsTxt(r) + '</div><div class="cap">“' + NEM_TR[r.tr[0]].taunt + '” · ' + grow + '번 더 출정하면 강해진다</div></div>';
  }
  return h;
}
// R29: '비용 X · Y 부족' (or 최고 단계) under each 강화 card
function upCostLine(op) {
  if (!op) return '';
  if (op.lv >= op.max) return '<div class="ucl">최고 단계</div>';
  const have = op.cur === 'S' ? MS.souls : MS.ore, nm = op.cur === 'S' ? '영혼' : '광석', short = Math.max(0, op.cost - have);
  return '<div class="ucl"><span class="num">비용 ' + (op.cur === 'S' ? ICO.soul() : ICO.ore()) + fmt(op.cost) + '</span>' + (short ? '<span class="dn num" data-short="' + short + '">' + nm + ' ' + fmt(short) + ' 부족</span>' : '<span class="up">바로 강화 가능</span>') + '</div>';
}
function relicLine() { // what the cheapest affordable (or first) relic does next
  for (const R of RELICS) { const lv = MS.relics[R.id]; if (lv < R.max) return R.name + ': ' + R.d[lv]; }
  return '모든 각인 유물이 최고 단계입니다';
}
function tabReel() {
  let h = '<div class="tri"><div class="nm">트리플 확률</div><b class="num">' + Math.round(tripleChance() * 100) + '%</b></div>';
  h += '<div class="cap" style="margin-top:-6px">같은 심볼을 여러 릴에 각인하면 트리플이 쉬워집니다</div>';
  for (let k = 0; k < 3; k++) {
    const R = MS.reels[k];
    h += '<button class="rc panel" data-a="reel" data-v="' + k + '"><div class="lt"><div class="cap">' + (k + 1) + '번 릴</div><div class="ic">' + sp(symIco(R.s), 5) + '</div></div>' +
      '<div class="tx" style="flex:1;min-width:0"><div class="nm">' + SYM_NAMES[R.s] + '</div><div class="ef">' + SYM_EFFECT[R.s] + '</div><div class="pr num">확률 ' + Math.round(reelP(k, R.s) * 100) + '% · 강화 ' + R.l + '/' + REEL_MAX + '</div></div><span class="sw">교체</span></button>';
  }
  if (UI.sheet >= 0) {
    const k = UI.sheet, R = MS.reels[k];
    h += '<div class="dim" data-a="close"></div><div class="sheet"><div class="grab"></div><div class="row" style="display:flex;justify-content:space-between;align-items:baseline"><div class="nm">' + (k + 1) + '번 릴 각인</div><div class="cap">교체 영혼 ' + REEL_SWAP + '</div></div><div class="syms">';
    for (let s = 0; s < 6; s++) h += '<button class="sym ' + (R.s === s ? 'cur' : '') + '" data-a="sym" data-v="' + s + '">' + sp(symIco(s), 5) + '<span>' + SYM_NAMES[s] + (R.s === s ? ' · 지금' : '') + '</span></button>';
    h += '</div>' + (R.l >= REEL_MAX ? '<button class="btn line off">이 릴은 최고 단계</button>' :
      '<button class="btn gold ' + (MS.souls >= REEL_UP ? '' : 'off') + '" data-a="reelup">이 릴 강화 · ' + ICO.soul() + REEL_UP + ' · 확률 +6%</button>') + '</div>';
  }
  return h;
}
function codexTile(i) { // i < CODEX.length: codex entries, then hidden
  const sc = function (m, s) { return sp(m, s, 0); };
  if (i < CODEX.length) {
    const c = CODEX[i], got = codexHas(c.k);
    let ico;
    if (c.g === 0) ico = c.t === T_BOSS ? sc('boss_idle', 1) : c.t >= 5 ? sc(c.t === T_ELITE_A ? 'elite_a_idle' : 'elite_b_idle', 2) : sc(ET[c.t].id + ['', '_gold', '_void'][c.v] + '_run', 3);
    else if (c.g === 1) ico = sc('aura_' + AB[c.i].id, 5);
    else if (c.g === 2) ico = sc('icon_' + CORES[c.i].id, 5);
    else if (c.g === 4) ico = sc(SYM_SPR[COMBOS[c.i].s[0]], 5);   // R20: a combo shows its first symbol (the hint)
    else ico = sc('hero_' + c.c + '_idle', 2);
    if (!got) ico = ico.replace('class="spr ', 'class="spr sil ');
    return '<button class="cell ' + (got ? '' : 'no ') + (UI.cx === i ? 'sel' : '') + '" data-a="cx" data-v="' + i + '">' + ico + '<span class="n">' + (got ? c.n : '?') + '</span></button>';
  }
  const hd = HIDDEN[i - CODEX.length], got = MS.hidden[hd.id];
  let ico = sp('hero_' + hd.base + '_idle', 2);
  if (!got) ico = ico.replace('class="spr ', 'class="spr sil ');
  return '<button class="cell hid ' + (got ? '' : 'no ') + (UI.cx === i ? 'sel' : '') + '" data-a="cx" data-v="' + i + '">' + ico + '<span class="n">' + (got ? hd.n : '?') + '</span></button>';
}
function codexInfo() {
  const i = UI.cx;
  if (i < 0) return '<div class="nm">칸을 누르면 설명이 나옵니다</div><div class="ef">적을 쓰러뜨리고 오라·코어·전직을 얻으면 채워집니다</div>';
  if (i < CODEX.length) {
    const c = CODEX[i];
    if (!codexHas(c.k)) return c.g === 4 ? '<div class="nm">? 문양 조합</div><div class="ef">힌트: ' + COMBO_SYM[COMBOS[c.i].s[0]] + ' · ? · ? 가 한 번에 나오면</div>' : '<div class="nm">?</div><div class="ef">아직 만나지 못했습니다</div>';
    return '<div class="nm">' + c.n + '</div><div class="ef">' + c.d[0] + '<br>' + (c.d[1] || '') + '</div>';
  }
  const hd = HIDDEN[i - CODEX.length];
  if (!MS.hidden[hd.id]) return '<div class="nm">???</div><div class="ef">힌트: ' + hd.hint + '</div>';
  return '<div class="nm">' + hd.n + '</div><div class="ef">' + hd.d[0] + '<br>' + hd.d[1] + '</div>';
}
// R24 동료 어록: the lines the keeper (and the foes) really said, kept for good. Heard lines read as text, the rest as ??? (view only)
function loreRow() {
  const n = MS.heardN | 0, N = loreTotal();
  return '<div class="lorow panel" data-a="lore"><div class="row"><div class="nm">동료 어록</div><div class="nm num">' + fmt(n) + ' / ' + fmt(N) + ' (' + lorePct() + '%)</div></div><div class="bar"><i style="width:' + (N ? n / N * 100 : 0).toFixed(1) + '%"></i></div></div>';
}
function tabLore() {
  const n = MS.heardN | 0, N = loreTotal();
  let h = '<div class="cxTop"><div class="row"><div class="nm">동료 어록</div><div class="nm num">' + fmt(n) + ' / ' + fmt(N) + ' (' + lorePct() + '%)</div></div><div class="bar"><i style="width:' + (N ? n / N * 100 : 0).toFixed(1) + '%"></i></div></div><div class="loList" id="lolist">';
  const next = LORE_MILE.find(function (M) { return !MS.lore[M.p]; });
  h += '<div class="cap lomile">' + (next ? '다음 이정표 ' + next.p + '% · 영혼 ' + fmt(next.s) + ' · 칭호 «' + next.t + '»' : '이정표를 모두 채웠습니다') + '</div>';
  for (const G_ of LORE_GROUPS) {
    const g = loreGroup(G_[0]); if (!g.N) continue;
    const open = UI.loreG === G_[0];
    h += '<div class="logrp' + (open ? ' on' : '') + '" data-a="loreg" data-v="' + G_[0] + '"><div class="row"><span>' + G_[1] + '</span><span class="num">' + fmt(g.n) + ' / ' + fmt(g.N) + '</span></div><div class="bar"><i style="width:' + (g.n / g.N * 100).toFixed(1) + '%"></i></div></div>';
    if (!open) continue;
    h += '<div class="lolines">';
    for (const k in LN) {
      if (LORE_OFF[k] || (SIT[k] ? SIT[k].c : lnGroup(k)) !== G_[0]) continue;
      const A = LN[k]; let miss = 0;
      for (let i = 0; i < A.length && i < 31; i++) { if (loreHas(k, i)) h += '<div>' + A[i].replace(/\{[a-z]\}/g, '○') + '</div>'; else miss++; }
      if (miss) h += '<div class="lomiss">' + '???' + (miss > 1 ? ' ×' + miss : '') + '</div>';
    }
    h += '</div>';
  }
  h += '</div><button class="btn line" data-a="lore">도감으로</button>';
  return h;
}
function tabCodex() {
  if (UI.lore) return tabLore();
  const n = codexCount();
  let h = '<div class="cxTop"><div class="row"><div class="nm">도감</div><div class="nm num">' + n + '/' + CODEX_TOTAL + ' (' + codexPct() + '%)</div></div><div class="bar"><i style="width:' + (n / CODEX_TOTAL * 100) + '%"></i></div></div>' + loreRow() + '<div class="cxGrid">';
  for (let i = 0; i < CODEX_TOTAL; i++) h += codexTile(i);
  h += '</div><div class="cxInfo panel" id="cxi">' + codexInfo() + '</div>';
  return h;
}

/* ---------------- overlays ---------------- */
/* ---- R7 stop events (5 s auto) ---- */
function evKey() { const E = G.ev; return E ? E.id + (E.done ? 1 : 0) + '|' + (E.res || '') + '|' + E.spins + (E.rt > 0 ? 'r' : '') : ''; }
function renderEvent() {
  const E = G.ev; if (!E) return;
  const D = EVENTS.find(function (x) { return x.id === E.id; });
  let h = '<div class="evb panel"><div class="h1">' + D.n + '</div><div class="cap" style="color:var(--tx);margin-top:-6px">' + D.d + '</div>';
  if (E.id === 'roul') {
    h += '<div class="wheel" id="wheel">';
    for (let i = 0; i < 8; i++) h += '<span style="color:' + GRADES[ROUL[i]].css + '">' + GRADES[ROUL[i]].n + '</span>';
    h += '</div>';
  }
  if (E.res) h += '<div class="res">' + E.res + '</div>';
  if (!E.done) {
    if (E.id === 'fork') h += '<button class="btn line" data-a="ev" data-v="0">위험한 길<small>상자 · 전리품 등급 +1<br>대신 3웨이브 동안 적 체력 +30%</small></button><button class="btn gold" data-a="ev" data-v="1">안전한 길<small>체력 30% 회복</small></button>';
    else if (E.id === 'altar') h += '<button class="btn line" data-a="ev" data-v="0">피를 바친다<small>체력 -30% · 3웨이브 동안 슬롯 피해 2배</small></button><button class="btn line" data-a="ev" data-v="1">금화 도박<small>금화 ' + fmt(G.gold) + ' → 2배 또는 0 (반반)</small></button><button class="btn gold" data-a="ev" data-v="2">지나친다<small>아무 일도 없다</small></button>';
    else if (E.rt <= 0) h += '<div class="two"><button class="btn gold" data-a="ev" data-v="0">' + (E.spins ? '한 번 더 · 금화 30' : '무료로 돌리기') + '</button><button class="btn line" data-a="ev" data-v="9">그만</button></div>';
  }
  h += '<div class="auto"><i id="evbar"></i></div><div class="cap" id="evcap"></div></div>';
  $('evt').innerHTML = h;
  UI.hud.evbar = null; UI.hud.evcap = null; UI.hud.wh = null;
}
function syncEvent() {
  const E = G.ev; if (!E) return;
  const k = evKey(); if (UI.evKey !== k) { UI.evKey = k; renderEvent(); }
  let fr, cap;
  if (E.done || E.rt > 0) { fr = 0; cap = ''; }
  else if (!E.touched) { fr = clamp(1 - E.idle / 5, 0, 1); cap = Math.ceil(5 - E.idle) + '초 뒤 자동으로 진행'; }
  else { const left = Math.min(10 - E.idle, 15 - E.t); fr = clamp(left / 10, 0, 1); cap = Math.max(1, Math.ceil(left)) + '초 뒤 자동으로 진행'; }
  const bar = $('evbar'); if (bar) setSty(bar, 'evbar', 'width', (fr * 100).toFixed(1) + '%');
  const ce = $('evcap'); if (ce) setTxt(ce, 'evcap', cap);
  if (E.id === 'roul') {
    let idx = -1;
    if (E.rt > 0) { const p = Math.min(0.999, (performance.now() - (E.rt0 || 0)) / 1000 / (E.rtd || 1.2)), q = 1 - (1 - p) * (1 - p) * (1 - p); idx = Math.floor(q * (24 + E.roul)) % 8; }
    else if (E.roul >= 0) idx = E.roul;
    if (UI.hud.wh !== idx) { UI.hud.wh = idx; const w = $('wheel'); if (w) for (let i = 0; i < 8; i++) w.children[i].classList.toggle('on', i === idx); if (idx >= 0 && E.rt > 0) sfx('tick'); }
  }
}
/* ---- unlock cut-in (first time a node opens, shown in the forge) ---- */
function seenUnlocks() { let n = 0; for (const u of UNLOCKS) if (MS.unl[u.id] === 1) { MS.unl[u.id] = 2; n++; } if (n) saveMeta(); UI.unlId = ''; }
function pendingUnlock() { for (const u of UNLOCKS) if (MS.unl[u.id] === 1) return u; return null; }
function renderUnlock(u) {
  $('unl').innerHTML = '<div class="ucut panel"><div class="k">새 기능 해금</div>' + sp(u.ico, 6) + '<div class="h1 c-y">' + u.n + '</div><div class="ef" style="text-align:center">' + (u.d || '') + '</div><button class="btn gold" data-a="unlok">보러 가기</button></div>';
}
function renderDecide() {
  const D = G.dec || { bank: 0, keep: 0 };
  $('decide').innerHTML = '<div class="dbox"><div class="h1 c-y" style="font-size:24px">폭군 격파!</div><div class="cap" style="color:var(--tx)">지금 가진 영혼 ' + fmt(G.souls) + ' · 남은 체력 ' + Math.ceil(H.hp) + '/' + H.mhp + '</div>' + kbubHtml('dec') +
    '<button class="btn gold big" data-a="extract">귀환하기<small>영혼 ' + fmt(D.bank) + ' 확보하고 주조장으로</small></button>' +
    '<button class="btn line big" data-a="descend">심연 ' + (G.depth + 1) + '층으로 돌파<small>영혼 2배 · 쓰러지면 ' + fmt(D.keep) + '만 남음</small></button></div>';
}
// R8 pause menu + the guide (3 tutorial steps and the 4 situational hints)
// R29: what this run has picked up so far (it goes into the bag at the run's end)
function runLootHtml() {
  if (!gearOn() || G.daily) return '';
  const L = G.loot27 || [];
  let h = '<div class="rlt"><div class="cap">이번 판 획득 · 판 끝에 가방으로</div>';
  if (!L.length) h += '<div class="rlti">아직 없습니다</div>';
  for (const x of L) h += x.t === 'gear' ? '<div class="rlti" style="color:' + GRADES[x.it.g].css + '">' + GRADES[x.it.g].n + ' · ' + gearBase(x.it).n + '</div>' : '<div class="rlti c-c">스킬서 · ' + SKILLS[x.id].n + '</div>';
  return h + '</div>';
}
function renderPause() {
  let h;
  if (UI.pauseView === 1) {
    // R10: guide = controls + glossary of everything the player has met so far (unseen entries stay hidden)
    h = '<div class="pmenu panel"><div class="h1">가이드 · 용어집</div><div class="guide"><div class="cap">게임 목표</div><div>끝없이 몰려오는 적을 쓰러뜨리며 얼마나 깊이 내려가는지 겨룹니다. 12웨이브마다 폭군이 나오고, 잡으면 다음 층으로 내려갑니다. 영웅은 가까운 적을 저절로 약하게 공격하고, 진짜 힘은 아래 슬롯에서 나옵니다.</div><div class="cap">조작</div>';
    for (let i = 0; i < TUT_STEPS.length; i++) h += '<div><b>' + (i + 1) + '</b>' + TUT_STEPS[i].replace(/<[^>]+>/g, '') + '</div>';
    h += '<div class="cap">용어집</div>';
    let hid = 0;
    for (const k of EXPL_ORDER) { const E = EXPLS[k]; if (!explSeen(k)) { hid++; continue; } h += '<div><b>' + E.t + '</b>' + E.a + ' ' + E.b + '</div>'; }
    if (hid) h += '<div style="color:#9a93a8">아직 만나지 않은 것 ' + hid + '개 · 처음 만나면 여기에 추가됩니다</div>';
    h += '</div><button class="btn gold" data-a="pback">닫기</button></div>';
  } else {
    h = '<div class="pmenu panel"><div class="h1">일시정지</div>' + buffPauseHtml() + runLootHtml() + '<button class="btn gold" data-a="pcont">계속</button><button class="btn line" data-a="pguide">가이드 · 용어집</button><div class="zrow"><span>화면 크기</span>' + ZOOM_N.map(function (n, i) { return '<button class="btn line' + ((MS.zoom | 0) === i ? ' on' : '') + '" data-a="zoom" data-v="' + i + '">' + n + '</button>'; }).join('') + '</div><button class="btn line" data-a="pforge">주조장으로</button><div class="cap">주조장으로 가면 이번 출정은 쓰러진 것으로 정산됩니다</div></div>';
  }
  $('pause').innerHTML = h;
}
// R18: what the abyss remembered from this run
// R20: 실력 기록 — what the player did well this run, against their best
function skillBlock() {
  const R = G.skill; if (!R || !R.length) return '';
  let h = '<div class="miss skr"><div class="cap">실력 기록</div>';
  for (const r of R) h += '<div class="ln"><span>' + r.k + '</span><b class="num ' + (r.nb ? 'c-g' : '') + '">' + (r.total ? r.v + '/' + r.best + (r.nb ? ' · 새 발견!' : '') : r.v + (r.nb ? ' · 최고 갱신!' : ' · 최고 ' + r.best)) + '</b></div>';
  return h + '</div>';
}
function nemBlock() {
  let h = '';
  for (const nm of (G.nemSlain || [])) h += '<div class="miss" style="background:rgba(255,209,102,.08);border-color:rgba(255,209,102,.45)"><div class="cap" style="color:var(--yl,#ffd166)">복수 성공</div>숙적 ' + nm + ' 처치 · 주조장 숙적 탭에서 각인 선택</div>';
  const E = G.nemEvt; if (!E) return h;
  const cap = E.kind === 'new' ? '숙적 탄생' : E.kind === 'up' ? '숙적이 더 강해졌다' : '숙적이 공을 가로챘다';
  h += '<div class="miss nemr"><div class="cap">' + cap + '</div><b class="c-r">' + E.nm + '</b> · ' + NEM_ORG[E.org] + ' 출신 · ' + E.lv + '단계<br>' + E.tr.map(function (t) { return NEM_TR[t].n; }).join(' · ') + '<br>“' + E.taunt + '” · 심연 ' + E.fl + '층에서 기다린다</div>';
  return h;
}
function renderResult() {
  const S = G.summary || { kept: 0, newRec: false, adv: null };
  const win = G.victory;
  let h = '<div class="res panel"><div class="tt ' + (win ? 'c-y' : 'c-r') + '">' + (win ? '귀환' : '쓰러졌다') + '</div>';
  h += kbubHtml('res');   // R28: one line under the title
  h += exitBlock();   // R25: the exit (today's count, the run's title, a calm line, two equal buttons) comes first
  h += '<div class="ln"><span>도달</span><b class="num">' + waveNo() + ' 웨이브 · 심연 ' + (G.depth || 1) + '층</b></div>';
  h += '<div class="ln"><span>남긴 영혼</span><b class="num c-p">+' + fmt(S.kept) + (S.ore ? ' · 광석 +' + S.ore : '') + '</b></div>';
  h += '<div class="ln"><span>기록</span><b class="num ' + (S.newRec ? 'c-g' : '') + '">' + (S.newRec ? '최고 기록 갱신!' : '최고 ' + (MS.stats.bestWave | 0) + '웨이브') + '</b></div>';
  if (S.daily) h += '<div class="ln"><span>일일 도전 보상</span><b class="num c-y">영혼 +' + fmt(S.daily) + '</b></div>';
  h += skillBlock();
  h += nemBlock();
  h += progBlock();
  if (S.adv) h += '<div class="miss"><div class="cap">부족했던 것</div>' + S.adv.text.replace(' — ', ' — <br>') + '</div>';
  else h += '<div class="miss" style="background:rgba(111,242,176,.08);border-color:rgba(111,242,176,.4)"><div class="cap" style="color:var(--mi)">다음 목표</div>강화 탭에서 운명검을 올리고 더 깊이 내려가 보세요.</div>';
  h += '</div>';
  $('result').innerHTML = h;
  // progress bars grow from the old value to the new one
  setTimeout(function () { const bs = document.querySelectorAll('#result .prg .bar i'); for (const b of bs) b.style.width = b.dataset.a + '%'; }, 60);
}
function progBlock() {
  const L = G.progLines; if (!L || !L.length) return '';
  let h = '<div class="prg"><div class="cap" style="color:#c9b8ff">해금 진척</div>';
  for (const l of L) {
    const u = UNLOCKS[l.i], ok = l.a >= u.need;
    h += '<div><div class="row"><span>' + u.n + '</span><span class="num ' + (ok ? 'ok' : '') + '">' + (ok ? (u.ready ? '해금!' : '조건 달성') : l.a + '/' + u.need) + '</span></div>' +
      '<div class="bar"><i data-a="' + Math.round(l.a / u.need * 100) + '" style="width:' + Math.round(l.b / u.need * 100) + '%"></i></div><div class="cap" style="margin-top:3px">' + u.c + (l.a > l.b ? ' · 이번 출정 +' + (l.a - l.b) : '') + '</div></div>';
  }
  return h + '</div>';
}

/* ---------------- per-frame sync ---------------- */
function show(id, on) { const el = $(id); if (el._on !== on) { el._on = on; el.classList.toggle('on', on); } }
function escH(t) { return String(t).replace(/[&<>]/g, function (c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'; }); }
function setTxt(el, k, v) { if (UI.hud[k] !== v) { UI.hud[k] = v; el.textContent = v; } }
function setSty(el, k, prop, v) { if (UI.hud[k] !== v) { UI.hud[k] = v; el.style[prop] = v; } }
function uiSync() {
  const st = G.state;
  if (st !== UI.last) {
    UI.last = st;
    if (st === ST_FORGE) UI.dirty = true;
    if (st === ST_DECIDE) renderDecide();
    if (st === ST_GAMEOVER) renderResult();
    if (st === ST_EVENT) UI.evKey = '';
    if (st !== ST_GAMEOVER) seenUnlocks();
  }
  show('title', st === ST_TITLE);
  if (st === ST_TITLE) setTxt($('snd'), 'snd', Snd.muted ? '소리 꺼짐' : '소리 켜짐');
  show('hub', st === ST_FORGE);
  const battle = st === ST_RUN || st === ST_EVOLVE || st === ST_EVENT || st === ST_CLASS;
  show('hud', battle);
  show('evt', st === ST_EVENT);
  if (st === ST_EVENT) syncEvent();
  syncParty(st);
  show('decide', st === ST_DECIDE);
  const pz = !!G.paused && (st === ST_RUN || st === ST_EVENT);
  if (pz && UI.pzKey !== UI.pauseView) { UI.pzKey = UI.pauseView; renderPause(); }
  if (!pz) UI.pzKey = -1;
  show('pause', pz);
  // R10 first-time explanation card (the battle is stopped while it is up)
  const ex = EXPL.cur;
  if (UI.exK !== ex) {
    UI.exK = ex;
    if (ex) { const E = EXPLS[ex]; $('expl').innerHTML = '<div class="exc panel"><div class="k">' + (E.btn ? '안내' : '처음 보는 것') + '</div><div class="ei">' + sp(E.ico, 3) + '</div><div class="h1 c-y">' + E.t + '</div><div class="ea">' + E.a + '</div><div class="eb">' + E.b + '</div><button class="btn gold" data-a="explok">' + (E.btn || '알겠어요') + '</button><i class="et"></i></div>'; }
  }
  show('expl', !!ex);
  if (ex) setSty($('expl').querySelector('.et'), 'ext', 'width', Math.round(100 - EXPL.t / explLimit() * 100) + '%');
  show('result', st === ST_GAMEOVER);
  const pu = st === ST_GAMEOVER && G.goT > 2.5 ? pendingUnlock() : null;
  if (pu && UI.unlId !== pu.id) { UI.unlId = pu.id; renderUnlock(pu); }
  show('unl', !!pu);
  if (st === ST_FORGE) {
    if (UI.flashT > 0) { UI.flashT -= lastFrameMs / 1000; if (UI.flashT <= 0) UI.flashId = ''; }
    if (UI.dirty) renderHub();
    if (UI.stageEl) { // hero idle loop on the stage
      const m = META.hero_wanderer_idle, fi = animFrame(m, G.time);
      if (UI.stageFi !== fi) { UI.stageFi = fi; UI.stageEl.style.backgroundPosition = sprPos('hero_wanderer_idle', stageScale(), fi); }
    }
  }
  if (battle) syncHud();
  syncFx();
  syncR9();
  syncWorld();
}
function syncHud() {
  const h = UI.hud;
  const hp = Math.max(0, Math.ceil(H.hp));
  setSty($('hpf'), 'hpw', 'width', (clamp(H.hp / H.mhp, 0, 1) * 100).toFixed(1) + '%');
  setSty($('hps'), 'shw', 'width', (clamp(H.shield / H.mhp, 0, 1) * 100).toFixed(1) + '%');
  setTxt($('hpt'), 'hpt', hp + '/' + H.mhp);
  const low = H.hp < H.mhp * 0.25;
  if (h.low !== low) { h.low = low; $('hpb').classList.toggle('low', low); }
  const ep = newRules() ? edgePips() : -1;   // R29.5: the blade charge pips (hidden on the old rules)
  if (h.edg !== ep) { h.edg = ep; const el = $('edg'); el.dataset.n = Math.max(0, ep); el.style.display = ep < 0 ? 'none' : ''; }
  setTxt($('wv'), 'wv', waveNo() + ' 웨이브' + (G.depth > 1 ? ' · 심연 ' + G.depth + '층' : '') + (G.travel ? ' · 다음 방으로' : G.breakT > 0 ? ' · 숨 고르기' : TUT.on ? '' : ' · 남은 적 ' + (G.waveLeft | 0)));
  setTxt($('crs'), 'crs', curseLine());   // R26: the run's curse, one quiet line under the wave
  if (h.souls !== (G.souls | 0)) { h.souls = G.souls | 0; $('hsl').innerHTML = ICO.soul() + fmt(h.souls); }
  // R11: the ore you can spend right now (bank + this run), always on the battle HUD; pops when it changes
  const ore = oreHave();
  if (h.ore !== ore) { const ch = h.ore !== undefined; h.ore = ore; const el = $('hor'); el.innerHTML = ICO.ore() + '<span class="w">광석 </span>' + fmt(ore); if (ch) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  const p = powerValue();
  if (h.pw !== p) { const up = h.pw !== undefined && p > h.pw; h.pw = p; const el = $('hpw'); el.textContent = '전투력 ' + fmt(p); if (up) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  // boss
  const bb = G.bossRef && G.bossRef.on && G.bossRef.st !== E_DIE ? G.bossRef : G.nemRef && G.nemRef.on && G.nemRef.st !== E_DIE ? G.nemRef : null;   // R18: a nemesis gets the big bar too
  const b = bb, bon = !!bb;
  if (h.bon !== bon) { h.bon = bon; $('boss').classList.toggle('on', bon); }
  if (bon) {
    const bt = b.nem ? '숙적 ' + b.nem.nm + ' · ' + b.nem.lv + '단계' : '심연의 폭군';
    if (h.bt !== bt) { h.bt = bt; $('boss').querySelector('.t span').textContent = bt; }
    setSty($('bossf'), 'bf', 'width', (clamp(b.hp / b.mhp, 0, 1) * 100).toFixed(1) + '%');
    const en = b.nem ? nemTraitsTxt(b.nem) : b.enr > 0 ? '격노 ×' + b.enr : '';
    if (h.enr !== en) { h.enr = en; const e = $('enr'); e.textContent = en; e.classList.toggle('on', !!en); }
  }
  syncPanel();
  // tutorial line (the dash cooldown is drawn under the hero's feet now)
  const tu = TUT.on && G.state === ST_RUN;
  const tsp = tu && TUT.step >= 2 && TUT.ok <= 0;
  if (h.tsp !== tsp) { h.tsp = tsp; $('spin').classList.toggle('tut', tsp); }
  show('dim', tu);
  show('tut', tu);
  if (tu) {
    const ok = TUT.ok > 0, k = TUT.step + (ok ? 'k' : '');
    if (h.tutk !== k) { h.tutk = k; $('tutn').textContent = (TUT.step + 1) + ' / ' + TUT_STEPS.length; $('tutq').textContent = ok ? '좋아요!' : TUT_STEPS[TUT.step]; $('tut').classList.toggle('ok', ok); }
  }
}
function syncFx() {
  const b = G.banner, bon = b.t < b.dur && !!b.s && G.state !== ST_FORGE && G.state !== ST_TITLE && G.state !== ST_CLASS;   // R27-5: never over the class cards
  const ban = $('ban');
  if (bon) {
    const key = b.s + '|' + b.sub + '|' + b.id;
    if (UI.banKey !== key) { UI.banKey = key; ban.children[0].textContent = b.s; ban.children[0].className = 'b1 c-' + (b.col || 'y'); ban.children[1].textContent = b.sub || ''; ban.classList.remove('on'); void ban.offsetWidth; ban._on = false; }   // R23: re-show at once (a banner replacing another with no frame between stayed hidden)
  }
  if (ban._on !== bon) { ban._on = bon; ban.classList.toggle('on', bon); }
  // R14b: while the fork door cards are up (incl. the 1.2 s after a pick) the banner sits right under them, never on them
  let fkB = 0; for (const r of FKU.rects) fkB = Math.max(fkB, r.b);
  if (bon && fkB > 0 && ban.offsetParent) { const top = Math.round(fkB - ban.offsetParent.getBoundingClientRect().top + 6) + 'px'; if (ban.style.top !== top) ban.style.top = top; }
  else if (ban.style.top) ban.style.top = '';
  const t = G.toast, ton = t.t < (t.dur || MSG_TOAST) && !!t.s && G.state !== ST_CLASS, te = $('toast');
  if (ton) { const key = t.s + '|' + t.id; if (UI.toastKey !== key) { UI.toastKey = key; te.textContent = t.s; te.className = 'c-' + (t.col || 'w') + (t.s.indexOf('\n') >= 0 ? ' tw' : ''); te._on = false; void te.offsetWidth; } }
  if (te._on !== ton) { te._on = ton; te.classList.toggle('on', ton); }
  // one-line hint (3 s), above everything but never during the tutorial
  const hon = !!HINT.cur && G.state !== ST_FORGE && G.state !== ST_TITLE && G.state !== ST_CLASS && !G.paused;   // R27-5: not over the class cards
  if (hon && UI.hintId !== HINT.id) { UI.hintId = HINT.id; $('hint').children[0].innerHTML = '<b>안내</b>' + HINT.cur; }
  show('hint', hon);
  // hint + toast together: push the toast 56px below the hint's top (and always clear of its bottom edge)
  const both = hon && ton, he = $('hint');
  if (both) {
    const hr = he.children[0].getBoundingClientRect(), fr = $('fx').getBoundingClientRect();
    const top = Math.round(Math.max(hr.top - fr.top + 56, hr.bottom - fr.top + 6)) + 'px';
    if (te.style.top !== top) te.style.top = top;
  } else if (ton && FKU.rects.length) {   // R14: a toast never covers the fork door cards (it sits under them)
    const fr = $('fx').getBoundingClientRect(); let b = 0; for (const r of FKU.rects) b = Math.max(b, r.b);
    const top = Math.round(b - fr.top + 6) + 'px';
    if (te.style.top !== top) te.style.top = top;
  } else if (te.style.top) te.style.top = '';
}

/* ---------------- R7 slot panel ---------------- */
const PNL = { rn: [], rt: [], hs: [-1, -1, -1], ok: false, rh: 0, rw: 0, sc: 2, reels: [], strips: [], cells: [], lbls: [], cs: [[-1, -1, -1], [-1, -1, -1], [-1, -1, -1]], ty: [null, null, null], fly: [], flyI: 0, key: '', cls: ['', '', ''], w: 0, h: 0 };
function panelInit() {
  const rs = $('reels').querySelectorAll('.reel');
  for (let k = 0; k < 3; k++) { PNL.reels[k] = rs[k]; PNL.strips[k] = rs[k].querySelector('.strip'); PNL.cells[k] = rs[k].querySelectorAll('.sc'); PNL.lbls[k] = rs[k].querySelector('.lbl'); PNL.rn[k] = rs[k].querySelector('.rh b'); PNL.rt[k] = rs[k].querySelector('.rh span'); }
  PNL.fly = document.querySelectorAll('.fly');
  let gl = ''; for (let i = 0; i < GL_N; i++) gl += '<div></div>';
  $('gl').innerHTML = gl; PNL.gl = $('gl').children; PNL.glk = []; PNL.glx = [];
  PNL.ok = true;
}
function panelMeasure() {
  PNL.w = window.innerWidth; PNL.h = window.innerHeight;
  const r = PNL.reels[0]; PNL.rh = r.clientHeight; PNL.rw = r.clientWidth;
  PNL.sc = PNL.rh >= 132 && PNL.rw >= 100 ? 3 : PNL.rh >= 100 ? 2 : 1;
  for (let k = 0; k < 3; k++) { for (let i = 0; i < 3; i++) { PNL.cells[k][i].style.height = PNL.rh + 'px'; PNL.cs[k][i] = -1; } PNL.ty[k] = null; }
}
function cellSym(k, i, s) { if (PNL.cs[k][i] !== s) { PNL.cs[k][i] = s; PNL.cells[k][i].innerHTML = sp(SYM_SPR[s] || SYM_SPR[5], PNL.sc); } }
function reelClass(k, c) { if (PNL.cls[k] !== c) { PNL.cls[k] = c; PNL.reels[k].className = 'reel' + (c ? ' ' + c : ''); } }
function syncPanel() {
  if (!PNL.ok) panelInit();
  if (PNL.w !== window.innerWidth || PNL.h !== window.innerHeight || !PNL.rh) panelMeasure();
  const h = UI.hud;
  // reels: a 3-cell window scrolled by the fractional position
  for (let k = 0; k < 3; k++) {
    const p = SLOT.pos[k], c = Math.floor(p), fr = p - c, st = SLOT.strips[k];
    cellSym(k, 0, st[(((c + 1) % 16) + 16) % 16]); cellSym(k, 1, st[((c % 16) + 16) % 16]); cellSym(k, 2, st[(((c - 1) % 16) + 16) % 16]);
    const ty = Math.round((fr - 1) * PNL.rh);
    if (PNL.ty[k] !== ty) { PNL.ty[k] = ty; PNL.strips[k].style.transform = 'translateY(' + ty + 'px)'; }
    // header: the symbol in the window + what three of it do (always shown, for new players)
    const hs = Math.min(5, PNL.cs[k][fr > 0.5 ? 0 : 1]);
    const hl = hs >= 0 && hs <= 4 ? symLv(hs) : 0, hk = hs * 10 + hl;   // R19: the symbol's level on the reel header
    if (PNL.hs[k] !== hk && hs >= 0) { PNL.hs[k] = hk; PNL.rn[k].textContent = hl ? SYM_LBL[hs] + ' ' + hl + '단계' : SYM_LBL[hs]; PNL.rt[k].textContent = TRIPLE_NAME[hs]; }
  }
  // labels and reel states
  const r = SLOT.res, done = !SLOT.spinning && SLOT.resolveT <= 0 && G.stats.spins > 0;
  const tri = done && r[0] === r[1] && r[1] === r[2];
  const key = (SLOT.spinning ? 's' : done ? 'd' : 'i') + G.stats.spins;
  if (PNL.key !== key) {
    PNL.key = key;
    for (let k = 0; k < 3; k++) {
      let t = '';
      if (done && !tri) {
        const pair = r[0] === r[1] || r[0] === r[2] || r[1] === r[2] ? (r[0] === r[1] || r[0] === r[2] ? r[0] : r[1]) : -1;
        t = r[k] === pair ? PAIR_NAME[pair] : SINGLE_NAME[r[k]];
      }
      PNL.lbls[k].textContent = t;
    }
  }
  const pairS = done && !tri ? (r[0] === r[1] || r[0] === r[2] ? r[0] : r[1] === r[2] ? r[1] : -1) : -1;
  const hiK = G.reelHi && G.reelHi.t > 0 ? G.reelHi.k : -1;
  for (let k = 0; k < 3; k++) {
    let c = '';
    if (k === hiK) c = 'hi';
    else if (tri) c = 'tri';
    else if (pairS >= 0 && r[k] === pairS) c = 'hit';
    else if (k === 2 && SLOT.spinning && SLOT.grade >= 2 && SLOT.stopped[1] && !SLOT.stopped[2] && G.feverT <= 0) c = 'near';   // R25: the glow only for a real triple
    reelClass(k, c);
  }
  // triple / jackpot: the bar grows for 1.4 s with the name above the reels, then returns
  const tb = G.triBig, tid = tb ? tb.id : 0;
  if (h.tid !== tid) {
    h.tid = tid; const el = $('trib'), hud = $('hud');
    if (tb) { el.children[0].textContent = TRIPLE_NAME[tb.sym]; el.children[1].textContent = (SLOT.forced === 2 ? '운명 확정 트리플' : SLOT.forced ? '확정 트리플' : '트리플!') + ' · ' + SYM_LBL[tb.sym] + ' 3개'; hud.classList.remove('big'); void el.offsetWidth; hud.classList.add('big'); }
    else hud.classList.remove('big');
  }
  // gauge, stored spins, fate bank, multiplier
  setSty($('gzf'), 'gz', 'width', Math.round(SLOT.mom >= maxMom() ? 100 : SLOT.gauge) + '%');
  const mm = maxMom(), mk = SLOT.mom + '/' + mm;
  if (h.moms !== mk) { h.moms = mk; let s = ''; for (let i = 0; i < mm; i++) s += '<i class="' + (i < SLOT.mom ? 'f' : '') + '"></i>'; $('moms').innerHTML = s; }
  if (h.bank !== SLOT.bank) { h.bank = SLOT.bank; const bs = $('bank').children; for (let i = 0; i < 5; i++) bs[i].classList.toggle('f', i < SLOT.bank); }
  const mt = SLOT.mult > 1 ? '다음 슬롯 위력 ×' + SLOT.mult.toFixed(1) : '';
  if (h.mult !== mt) { h.mult = mt; const el = $('mult'); el.textContent = mt; el.classList.toggle('on', !!mt); if (mt) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  const left = Math.max(1, PITY_N - SLOT.pity);
  setTxt($('pity'), 'pity', PARTY.hold ? '릴 고정 · 다음 스핀 방패 짝 확정' : SLOT.forceSym >= 0 || G.fateAlign > 0 ? '다음 슬롯 트리플 확정!' : '트리플 ' + Math.round(runTripleChance() * 100) + '%' + (left <= 2 ? ' · ' + left + '번 뒤 보장' : !H.evolved && !G.daily ? ' · 전직 ' + masterPct() + '%' : ''));
  // R10 focus + the one-line read-out of the last spin
  const fo = G.focusT > 0;
  if (h.fo !== fo) { h.fo = fo; $('hud').classList.toggle('focus', fo); document.body.classList.toggle('focus', fo); }
  const sr = G.sres && G.sres.t < 3.2 ? G.sres : null, srk = sr ? sr.id : 0;
  if (h.srk !== srk) { h.srk = srk; $('hud').classList.toggle('sr', !!sr); const el = $('sres'); if (sr) { el.textContent = sr.s; el.className = 'k' + sr.k; void el.offsetWidth; el.classList.add('on'); } else el.className = ''; }
  // auto / manual: in auto the gauge spins by itself and the button only shows the stored spins
  const au = autoSpinOn();
  if (h.au !== au) { h.au = au; const a = $('auto'); a.classList.toggle('on', au); a.children[1].textContent = au ? '자동' : '수동'; }
  const fev = G.feverT > 0;
  const canSpin = !au && SLOT.mom > 0 && !SLOT.spinning && SLOT.resolveT <= 0 && G.state === ST_RUN;
  const sk = fev ? 2 : au ? 3 : canSpin ? 1 : 0;
  if (h.sk !== sk) { h.sk = sk; const el = $('spin'); el.classList.toggle('off', sk === 0); el.classList.toggle('auto', sk === 3); el.classList.toggle('ready', sk === 1); el.children[0].textContent = fev ? '피버!' : au ? '자동' : '돌리기'; $('slotp').classList.toggle('fev', fev); }
  setTxt($('sct'), 'sct', '' + SLOT.mom);
  if (G.spinPop > 0 && !h.popping) { h.popping = true; const el = $('spin'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } else if (!(G.spinPop > 0)) h.popping = false;
  syncLoot();
}
// R8 loot: name labels over graded spoils on the floor, pickup cards above the bar
const GL_N = 8;
function lootLabel(o) {
  const g = o.val | 0, G6 = GRADES[g];
  return o.k === 7 ? sp('icon_gold', 2) + '<span><b style="color:' + G6.css + '">' + G6.n + '</b> 상자</span>' : sp(g >= 3 ? 'gem_gamble' : 'gem_core', 2) + '<span><b style="color:' + G6.css + '">' + G6.n + '</b> ' + LOOT_N[g] + '</span>';
}
function syncLoot() {
  let n = 0;
  const lw = window.innerWidth;
  for (let i = 0; i < ORBS.length && n < GL_N && G.state === ST_RUN; i++) {
    const o = ORBS[i]; if (!o.on || (o.k !== 6 && o.k !== 7)) continue;
    const el = PNL.gl[n], key = o.k + '|' + o.val;
    if (PNL.glk[n] !== key) { PNL.glk[n] = key; el.innerHTML = lootLabel(o); el.style.borderColor = GRADES[o.val | 0].css; }
    worldToScreen(o.x, o.y - o.z - 10, _ws);
    const tr = 'translate(' + Math.round(clamp(_ws[0], 64, lw - 64)) + 'px,' + Math.round(_ws[1]) + 'px) translate(-50%,-100%)';
    if (PNL.glx[n] !== tr) { PNL.glx[n] = tr; el.style.transform = tr; }
    if (!el._on) { el._on = true; el.style.display = 'flex'; }
    n++;
  }
  for (let i = n; i < GL_N; i++) { const el = PNL.gl[i]; if (el._on) { el._on = false; el.style.display = 'none'; } }
  const cardsOn = G.state === ST_RUN;
  let ck = ''; if (cardsOn) for (const c of G.cards) ck += c.id + ',';
  if (UI.hud.ck !== ck) {
    UI.hud.ck = ck; let hs = '';
    if (cardsOn) for (const c of G.cards) { const G6 = GRADES[c.g]; hs += '<div class="lcd" style="border-color:' + G6.css + '"><div class="ic">' + sp(c.ico, META[c.ico] && META[c.ico].frames[0][2] > 16 ? 1 : 3, 0, META[c.ico] && META[c.ico].frames[0][2] > 16 ? 'sm' : '') + '</div><div class="tx"><div class="nm"><b style="color:' + G6.css + '">' + G6.n + (c.chest ? ' 상자' : '') + '</b>' + c.n + '</div><div class="ef">' + c.e + '</div></div></div>'; }
    $('lcards').innerHTML = hs;
  }
}
// a symbol flies from its reel to where the effect lands (0.22 s), so every reel visibly does something
const _ws = [0, 0];
function uiFly(sym, reel, tx, ty, pair) {
  if (!PNL.ok || !PNL.fly.length || !$('hud')._on) return;
  const el = PNL.fly[PNL.flyI++ % PNL.fly.length];
  if (!el.animate) return;
  const rr = PNL.reels[reel].getBoundingClientRect();
  const half = 16 * 2;
  const sx = rr.left + rr.width / 2 - half, sy = rr.top + rr.height / 2 - half + 8;
  worldToScreen(tx, ty, _ws);
  el.innerHTML = sp(SYM_SPR[sym] || SYM_SPR[5], 2);
  el.style.display = 'block';
  const a = el.animate([{ transform: 'translate(' + sx + 'px,' + sy + 'px) scale(' + (pair ? 1.3 : 1) + ')', opacity: 1 }, { transform: 'translate(' + (_ws[0] - half) + 'px,' + (_ws[1] - half) + 'px) scale(' + (pair ? 1 : 0.6) + ')', opacity: 0.85 }], { duration: 220, easing: 'cubic-bezier(.5,0,.9,.5)' });
  a.onfinish = function () { el.style.display = 'none'; };
}

/* ---------------- actions ---------------- */
function titleTap() { if (MS.stats.runs > 0 || G.offline) enterForge(); else resetRun(); }
function uiAction(a, v, el) {
  if (a === 'snd') { setMute(!Snd.muted); UI.hud.snd = null; return; }
  if (heroAction(a, v)) return;   // R27: the 영웅 tab
  if (a === 'title') { if (G.state === ST_TITLE) titleTap(); return; }
  if (a === 'unlclose') { seenUnlocks(); return; }
  if (a === 'tab') { if (+v === 0 && UI.tab !== 0) KB.goDone = false; seenUnlocks(); UI.lore = false; UI.tab = +v; if (UI.newTab === +v) UI.newTab = -1; UI.sheet = -1; HUI.sheet = ''; HUI.swap = ''; UI.cx = -1; sfx('tick'); uiDirty(); return; }
  if (a === 'go') { if (G.state === ST_FORGE) startRunFromForge(); return; }
  if (a === 'claim') { claimOffline(); return; }
  if (a === 'qclaim') { questClaim(+v); return; }                       // R23 임무
  if (a === 'qbonus') { questBonus(); return; }
  if (a === 'aclaim') { achClaim(v); return; }
  if (a === 'ttlset') { titleSet(v || ''); return; }
  if (a === 'lore') { UI.lore = !UI.lore; UI.loreG = ''; sfx('tick'); uiDirty(); return; }   // R24 동료 어록
  if (a === 'loreg') { UI.loreG = UI.loreG === v ? '' : v; sfx('tick'); uiDirty(); return; }
  if (a === 'qtab') { UI.tab = 4; UI.sheet = -1; UI.cx = -1; sfx('tick'); uiDirty(); return; }
  if (a === 'tclaim') { const q = ('' + v).split(':'); if (trophyClaim(+q[0], q[1])) uiDirty(); return; }
  if (a === 'tequip') { if (trophyToggle(v)) uiDirty(); return; }
  if (a === 'up') { buyUpgrade(v); return; }
  if (a === 'best') { buyBest(); return; }
  if (a === 'all') { buyAll(); return; }
  if (a === 'reel') { UI.sheet = +v; sfx('tick'); uiDirty(); return; }
  if (a === 'close') { UI.sheet = -1; uiDirty(); return; }
  if (a === 'sym') { if (UI.sheet >= 0 && reelSwap(UI.sheet, +v)) { UI.sheet = -1; uiDirty(); } return; }
  if (a === 'reelup') { if (UI.sheet >= 0) reelUp(UI.sheet); return; }
  if (a === 'cx') {
    UI.cx = +v;
    const g = document.querySelector('.cxGrid');
    if (g) { for (const c of g.children) c.classList.toggle('sel', c === el); $('cxi').innerHTML = codexInfo(); }
    return;
  }
  if (a === 'pause') { pauseOpen(); return; }
  if (a === 'pcont') { pauseClose(); return; }
  if (a === 'pguide') { UI.pauseView = 1; sfx('tick'); return; }
  if (a === 'zoom') { MS.zoom = setZoom(+v); saveMeta(); UI.pzKey = -1; sfx('tick'); return; }
  if (a === 'explok') { explClose(); sfx('tick'); return; }
  if (a === 'pback') { UI.pauseView = 0; sfx('tick'); return; }
  if (a === 'pforge') { pauseToForge(); return; }
  if (a === 'tutskip') { tutEnd(true); return; }
  if (a === 'tfskip') { tfSkip(); return; }
  if (a === 'objact') { objAct(+v); return; }
  if (a === 'altar') { objAct(Math.floor(+v / 10), +v % 10); return; }
  if (a === 'fork') { forkPick(+v); return; }
  if (a === 'ask') { askAnswer(+v, false); sfx('tick'); return; }
  if (a === 'clspick') { clsPick(+v, false); return; }
  if (a === 'smith') { const o = OBJ.find(function (x) { return x.k === 'smith' && !x.used; }); if (o) smithBuy(o, +v); return; }
  if (a === 'ev') { eventChoose(+v, false); return; }
  if (a === 'fate') { fatePick(+v, false); return; }
  if (a === 'chest') { chestPull(); return; }
  if (a === 'daily') { if (G.state === ST_FORGE) startDaily(); return; }
  if (a === 'unlok') { const u = pendingUnlock(); seenUnlocks(); if (u) { if (G.state === ST_GAMEOVER) enterForge(); if (u.go !== undefined) { UI.tab = u.go; UI.newTab = -1; } uiDirty(); sfx('buy'); } return; }
  if (a === 'extract') { doExtract(); return; }
  if (a === 'descend') { doDescend(); return; }
  if (a === 'toforge') { if (G.state === ST_GAMEOVER && G.goT >= 0.25) enterForge(); return; }   // R25: input from 0.25 s (0.45 s after the fall), no confirm
  if (a === 'again') { if (G.state === ST_GAMEOVER && G.goT >= 0.25) resetRun(); return; }
}
$('app').addEventListener('click', function (e) {
  if (heroOutsideTap(e)) return;   // R29: the 영웅 tab's sheet
  if (HUI.swap && !e.target.closest('[data-a]')) { HUI.swap = ''; uiDirty(); }
  const el = e.target.closest('[data-a]');
  if (!el || !spritesReady) return;
  sndInit();
  uiAction(el.dataset.a, el.dataset.v, el);
});
// battle buttons react on press (no click delay), and never start the stick
$('spin').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); sndInit(); if (autoSpinOn()) { toast('자동 회전 중 · 왼쪽 스위치로 수동 전환', 'd', undefined, 4); return; } input.spinPressed = 0.12; trySpin(); });
$('reels').addEventListener('pointerdown', function (e) {
  e.preventDefault(); e.stopPropagation(); sndInit();
  if (!autoSpinOn()) trySpin();     // manual mode: tapping the reels also spins
});
$('auto').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); sndInit(); setAutoSpin(!autoSpinOn()); sfx('tick'); toast(autoSpinOn() ? '자동 회전 · 게이지가 차면 저절로 돌아갑니다' : '수동 회전 · 돌리기 버튼으로 직접 돌립니다', 'c', undefined, 4); });
$('slotp').addEventListener('pointerdown', function (e) { e.stopPropagation(); });


/* ---------------- R9: transformation card, badge, companion bubble / cut-in, discovery pin labels ---------------- */
const R9U = { tfId: -1, tt: false, tc: false, bid: -1, bub: -1, cut: false, pk: ['', '', ''], px: ['', '', ''] };
function tfCardHtml(d) {
  let h = '<div class="hd2"><span>이전</span><span></span><span>이후</span></div>';
  for (const r of d.rows) h += '<div class="rw"><em>' + r[0] + '</em><span class="a">' + r[1] + '</span><i>→</i><span class="b">' + r[2] + '</span></div>';
  return h + '<div class="ln">' + d.line + '</div>';
}
function syncR9() {
  const run = G.state === ST_RUN;
  // transformation overlay (tap = skip)
  show('tfl', TF.on);
  if (R9U.app !== TF.on) { R9U.app = TF.on; $('app').classList.toggle('tfon', TF.on); }
  if (TF.on) {
    const el = $('tfl');
    if (R9U.tfId !== TF.id) { R9U.tfId = TF.id; el.children[0].textContent = TF.d.title; el.children[1].innerHTML = tfCardHtml(TF.d); R9U.tt = R9U.tc = null; }
    const tt = TF.t >= 0.25, tc = TF.t >= 1.3;
    if (R9U.tt !== tt) { R9U.tt = tt; el.children[0].classList.toggle('on', tt); }
    if (R9U.tc !== tc) { R9U.tc = tc; el.children[1].classList.toggle('on', tc); }
  }
  const bon = run && !TF.on && TF.badgeT > 0 && !!TF.badge, b = $('tfb');
  if (bon && R9U.bid !== TF.bid) { R9U.bid = TF.bid; b.textContent = TF.badge; b.classList.remove('on'); void b.offsetWidth; }
  if (b._on !== bon) { b._on = bon; b.classList.toggle('on', bon); }
  // companion bubble, tracked over the keeper's head
  const cb = $('cbub'), con = run && COMP.on && COMP.bub.t > 0 && !TF.on;
  if (con) {
    if (R9U.bub !== COMP.bub.id) { R9U.bub = COMP.bub.id; cb.children[0].innerHTML = sp(AI_MOODS[COMP.bub.mood] || 'icon_gem', 1, 0, 'sm'); cb.children[1].textContent = COMP.bub.s; }
    worldToScreen(COMP.x, COMP.y - 26, _ws);
    const lw = window.innerWidth;
    const hw = Math.min(lw / 2 - 4, (cb.offsetWidth || 140) / 2 + 6);
    R9U.cbx = Math.round(clamp(_ws[0], hw, lw - hw)); R9U.cby = Math.round(_ws[1]);
    cb.style.transform = 'translate(' + R9U.cbx + 'px,' + R9U.cby + 'px) translate(-50%,-100%)';
    const fr = LORE.newT > 0; if (cb._fr !== fr) { cb._fr = fr; cb.classList.toggle('fresh', fr); }   // R24: a line heard for the first time
  }
  if (cb._on !== con) { cb._on = con; cb.style.display = con ? 'flex' : 'none'; }
  // R21: 심연의 눈 (the director's plan) and the keeper's intent tag over its head (hidden while its bubble talks)
  const mi = $('mind'), mon = run && !!MIND.plan && !TF.on;
  if (mon && R9U.mplan !== MIND.plan.id) { R9U.mplan = MIND.plan.id; mi.children[1].textContent = planText(); mi.classList.remove('on'); void mi.offsetWidth; }
  if (mi._on !== mon) { mi._on = mon; mi.classList.toggle('on', mon); if (!mon) R9U.mplan = -1; }
  const ci = $('cint'), ion = run && COMP.on && !!MIND.intent.s && !con && !TF.on;
  if (ion) {
    if (R9U.cint !== MIND.intent.id) { R9U.cint = MIND.intent.id; ci.textContent = MIND.intent.s; }
    worldToScreen(COMP.x, COMP.y - 20, _ws);
    ci.style.transform = 'translate(' + Math.round(_ws[0]) + 'px,' + Math.round(_ws[1]) + 'px) translate(-50%,-100%)';
  }
  if (ci._on !== ion) { ci._on = ion; ci.style.display = ion ? 'block' : 'none'; }
  // rescue cut-in (0.8 s)
  const cut = COMP.cutT > 0 && run, ce = $('cutin');
  if (cut && !R9U.cut) ce.children[1].children[1].textContent = COMP.bub.s || '내가 지켜 줄게!';
  if (R9U.cut !== cut) { R9U.cut = cut; ce.classList.toggle('on', cut); }
  // discovery pin labels
  const pl = $('pinl').children;
  for (let i = 0; i < 3; i++) {
    const p = run ? AI.pins[i] : null, el = pl[i];
    if (!p) { if (el._on) { el._on = false; el.style.display = 'none'; } continue; }
    if (R9U.pk[i] !== p.label) { R9U.pk[i] = p.label; el.textContent = p.label; }
    worldToScreen(p.x, p.y - 14, _ws);
    const py = Math.max(96, buffRowBottom() + 24, _ws[1]), mmB = $('mm').getBoundingClientRect(), phw = (el.offsetWidth || 80) / 2 + 4;
    const px = clamp(_ws[0], phw, window.innerWidth - phw - (py - 4 < mmB.bottom ? window.innerWidth - mmB.left + 4 : 0));   // R10-3: never over the minimap either
    const tr = 'translate(' + Math.round(px) + 'px,' + Math.round(py) + 'px) translate(-50%,-100%)';   // R10-2: never over the HUD
    if (R9U.px[i] !== tr) { R9U.px[i] = tr; el.style.transform = tr; }
    if (!el._on) { el._on = true; el.style.display = 'block'; }
  }
  syncDoorTags(run);
  syncArrows(run);
}
// R10-2: name tags over the doors of the room the hero stands in: fork doors say what is behind them (+ elite %)
// R10-3 fix: laid out with their measured size — always fully inside the screen (6 px margin), below the HUD, never
// under the minimap (a tag that would be slides below it), never on top of each other.
const DTU = { k: ['', ''], tr: ['', ''], rects: [] };
const TAG_TOP = 104, TAG_M = 6;
function syncDoorTags(run) {
  const els = $('rlbl').children, r = run && !TF.on && G.bonusT <= 0 && RT.cur >= 0 ? RT.rooms[RT.cur] : null;
  const W = window.innerWidth, items = [];
  DTU.rects.length = 0;
  if (r && r.tier === 6 && r.kind !== 'fork') for (const id of r.exits) {   // R14: fork doors use the door cards (syncForkCards)
    const c = RT.cors[id], t = RT.rooms[c.to]; if (c.shut || items.length > 1) continue;
    const i = items.length, el = els[i], txt = '폭군의 문', css = '#ff6b6b';
    if (DTU.k[i] !== txt) { DTU.k[i] = txt; el.textContent = txt; el.style.color = css; el.style.borderColor = css; }
    if (!el._on) { el._on = true; el.style.display = 'block'; }
    worldToScreen(c.cx, r.y0 - 22, _ws);
    items.push({ el: el, i: i, x: _ws[0], b: _ws[1], w: el.offsetWidth || 120, h: el.offsetHeight || 34 });
  }
  if (items.length) {
    const mm = $('mm').getBoundingClientRect();
    const place = function (o) {
      o.b = Math.max(o.b, TAG_TOP + o.h);                                   // below the HUD
      o.x = clamp(o.x, TAG_M + o.w / 2, W - TAG_M - o.w / 2);               // inside the screen
      if (o.b - o.h < mm.bottom + 4 && o.x + o.w / 2 > mm.left - 4) o.b = mm.bottom + 4 + o.h;   // never under the minimap
    };
    items.forEach(place);
    if (items.length === 2) {                                               // never on top of each other
      const L = items[0].x <= items[1].x ? items[0] : items[1], R = L === items[0] ? items[1] : items[0];
      const vo = L.b - L.h < R.b && R.b - R.h < L.b, need = (L.w + R.w) / 2 + 6 - (R.x - L.x);
      if (vo && need > 0) {
        L.x -= need / 2; R.x += need / 2;
        if (L.x - L.w / 2 < TAG_M) { R.x += TAG_M - (L.x - L.w / 2); L.x = TAG_M + L.w / 2; }
        if (R.x + R.w / 2 > W - TAG_M) { L.x -= R.x + R.w / 2 - (W - TAG_M); R.x = W - TAG_M - R.w / 2; }
        place(L); place(R);
        if (L.x + L.w / 2 + 6 > R.x - R.w / 2 && L.b - L.h < R.b && R.b - R.h < L.b) R.b = Math.max(R.b, L.b + 4 + R.h);   // too narrow: stack
      }
    }
    for (const o of items) {
      const tr = 'translate(' + Math.round(o.x) + 'px,' + Math.round(o.b) + 'px) translate(-50%,-100%)';
      if (DTU.tr[o.i] !== tr) { DTU.tr[o.i] = tr; o.el.style.transform = tr; }
      DTU.rects.push({ l: o.x - o.w / 2, r: o.x + o.w / 2, t: o.b - o.h, b: o.b });
    }
  }
  for (let i = items.length; i < 2; i++) { const el = els[i]; if (el._on) { el._on = false; el.style.display = 'none'; DTU.k[i] = ''; DTU.tr[i] = ''; } }
  syncForkCards(run);
  bubAvoid();
}
/* R17-UI (user request): the fork choice is written on the map itself — a small plaque for each
   door — painted on the floor just inside the room under that door (zone name / 보상 / 위험). It is part of the world: it scrolls with the camera, has no button and takes no
   touch (pointer-events none); you choose by walking through a door. After the pick the plaque over the chosen door
   stays lit and the other reads "닫힘" (dimmed) until the hero leaves the fork room.
   Two plaques never overlap (pushed apart sideways around their doors). */
const FKU = { k: ['', ''], tr: ['', ''], pickT: -9, rects: [], idx: [-1, -1] };
function syncForkCards(run) {
  const els = $('fkc').children, W = window.innerWidth, H_ = window.innerHeight;
  const r = run && !TF.on && G.bonusT <= 0 && RT.cur >= 0 ? RT.rooms[RT.cur] : null;
  const show = r && r.kind === 'fork' && G.travel && RT.from === r.id;
  FKU.rects.length = 0;
  if (!show) { for (let i = 0; i < 2; i++) { const el = els[i]; if (el._on) { el._on = false; el.style.display = 'none'; FKU.k[i] = ''; FKU.tr[i] = ''; } FKU.idx[i] = -1; } return; }
  const ex = r.exits.slice(0, 2), cx0 = RT.cors[ex[0]].cx, cx1 = RT.cors[ex[1]].cx, order = cx0 <= cx1 ? [0, 1] : [1, 0];
  const it = [];
  for (let k = 0; k < 2; k++) {
    const ei = order[k], c = RT.cors[ex[ei]], t = RT.rooms[c.to], el = els[k];
    FKU.idx[k] = ei;
    const cd = forkCard(t, k === 0), st = RT.pick < 0 ? '' : RT.pick === ei ? 'pk' : 'sh';
    const key = cd.name + '|' + cd.rew + '|' + cd.risk + '|' + st;
    if (FKU.k[k] !== key) {
      FKU.k[k] = key;
      el.children[0].textContent = st === 'sh' ? cd.name + ' · 닫힘' : cd.name; el.children[0].style.color = cd.css;
      el.children[1].className = 'rw'; el.children[1].innerHTML = '<em>보상</em> ' + cd.rew;
      el.children[2].className = 'rk'; el.children[2].innerHTML = '<em>위험</em> ' + cd.risk.split(' · ').join('<br>');   // one item per line: a narrow plaque stays centred under its door
      el.style.borderColor = cd.css; el.style.color = cd.css;
      el.classList.toggle('pk', st === 'pk'); el.classList.toggle('sh', st === 'sh');
    }
    if (!el._on) { el._on = true; el.style.display = 'block'; }
    // written on the floor just inside the room, centred under its door: world-anchored (moves with the map); it may overhang the side wall, it never leaves the door's centre
    worldToScreen(r.wx0, r.wy0 + 14, _ws); const fx0 = _ws[0], fy = _ws[1];
    worldToScreen(r.wx1, r.wy0 + 14, _ws); const fx1 = _ws[0];
    worldToScreen(c.cx, r.wy0 + 14, _ws);
    const w = el.offsetWidth || 120, h = el.offsetHeight || 52;
    const x0 = _ws[0] >= 0 && _ws[0] <= W ? clamp(_ws[0], TAG_M + w / 2, W - TAG_M - w / 2) : _ws[0];   // centred right under its door (only nudged to stay readable at the screen edge)
    it.push({ el: el, k: k, x: x0, t: fy, w: w, h: h, fx0: fx0, fx1: fx1 });
  }
  const L = it[0], R = it[1], need = (L.w + R.w) / 2 + 8 - (R.x - L.x);
  if (need > 0) {                                   // never on top of each other: spread inside the floor, else stack
    L.x -= need / 2; R.x += need / 2;
    if (L.x - L.w / 2 < L.fx0 + 2) { R.x += L.fx0 + 2 - (L.x - L.w / 2); L.x = L.fx0 + 2 + L.w / 2; }
    if (R.x + R.w / 2 > R.fx1 - 2) { L.x -= R.x + R.w / 2 - (R.fx1 - 2); R.x = R.fx1 - 2 - R.w / 2; }
    if (L.x + L.w / 2 + 8 > R.x - R.w / 2) R.t = L.t + L.h + 6;
  }
  for (const o of it) {
    o.b = o.t + o.h;
    const tr = 'translate(' + Math.round(o.x - o.w / 2) + 'px,' + Math.round(o.t) + 'px)';
    if (FKU.tr[o.k] !== tr) { FKU.tr[o.k] = tr; o.el.style.transform = tr; }
    const rc = { l: o.x - o.w / 2, r: o.x + o.w / 2, t: o.b - o.h, b: o.b };
    if (rc.r > 0 && rc.l < W && rc.b > 0 && rc.t < H_) { FKU.rects.push(rc); DTU.rects.push(rc); }
  }
}
// R10-3 fix: the keeper's bubble steps up (or, with no room above, down) off the door tags instead of covering them
function bubAvoid() {
  const cb = $('cbub'); if (!cb._on || R9U.cbx === undefined || !DTU.rects.length) return;
  const bw = cb.offsetWidth, bh = cb.offsetHeight, x0 = R9U.cbx - bw / 2 - 4, x1 = R9U.cbx + bw / 2 + 4;
  const free = function (b) { if (b - bh < TAG_TOP) return false; for (const t of DTU.rects) if (x0 < t.r && x1 > t.l && b - bh < t.b + 4 && b > t.t - 4) return false; return true; };
  let b = R9U.cby;
  if (!free(b)) {   // the nearest free spot just above or just below one of the tags
    let best = null;
    for (const t of DTU.rects) for (const c of [t.t - 4, t.b + 4 + bh]) if (free(c) && (best === null || Math.abs(c - R9U.cby) < Math.abs(best - R9U.cby))) best = c;
    if (best !== null) b = best;
  }
  if (b !== R9U.cby) cb.style.transform = 'translate(' + Math.round(R9U.cbx) + 'px,' + Math.round(b) + 'px) translate(-50%,-100%)';
}
// R10: where is it? goblin / elites / boss get an arrow on the screen edge when off-screen; the goblin also gets a
// countdown over its head when visible. Up to 4 markers.
const ARW = { k: ['', '', '', ''], tr: ['', '', '', ''] };
function syncArrows(run) {
  const box = $('arw'), els = box.children, sp = $('slotp').getBoundingClientRect();
  const x0 = 26, x1 = window.innerWidth - 26, y0 = Math.max(70, buffRowBottom() + 24), y1 = sp.top - 22, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let n = 0;
  for (let i = 0; i < ENEMIES.length && n < 4 && run && !TF.on; i++) {
    const e = ENEMIES[i];
    if (!e.on || e.st === E_DIE || !(e.gob || e.def.elite || e.def.boss)) continue;
    worldToScreen(e.x, e.y - e.def.h * 0.6, _ws);
    const inside = _ws[0] > x0 && _ws[0] < x1 && _ws[1] > y0 && _ws[1] < y1;
    if (inside && !e.gob) continue;                          // visible elites / boss need no marker
    const el = els[n++];
    const txt = e.gob ? '고블린 ' + Math.max(0, Math.ceil(e.gobT)) + '초' : e.def.boss ? '폭군' : '정예';
    const cls = e.gob ? 'aw g' : 'aw r';
    let tx = _ws[0], ty = _ws[1] - 16, rot = 'none';
    if (!inside) {
      const dx = _ws[0] - cx, dy = _ws[1] - cy;
      const s = Math.min(Math.abs((dx > 0 ? x1 - cx : x0 - cx) / (dx || 1e-6)), Math.abs((dy > 0 ? y1 - cy : y0 - cy) / (dy || 1e-6)));
      tx = cx + dx * s; ty = cy + dy * s;
      rot = 'rotate(' + Math.round(Math.atan2(dy, dx) * 57.3) + 'deg)';
    }
    const k = cls + '|' + txt + '|' + (inside ? 1 : 0);
    if (ARW.k[n - 1] !== k) { ARW.k[n - 1] = k; el.className = cls + (inside ? ' in' : ''); el.children[1].textContent = txt; }
    if (inside) ty = Math.max(ty, y0);                      // R12: never over the effect chips
    const tr = 'translate(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px) translate(-50%,-50%)';
    if (ARW.tr[n - 1] !== tr + rot) { ARW.tr[n - 1] = tr + rot; el.style.transform = tr; el.children[0].style.transform = rot; }
    if (!el._on) { el._on = true; el.style.display = 'flex'; }
  }
  // R10-2: the open path: one arrow toward the next room (none at a fork while both doors are on screen)
  const g = run && !TF.on && n < 4 && !FKU.rects.length ? routeGoal() : null;   // R14b: no path marker while the fork cards are up
  if (g) {
    worldToScreen(g.x, g.y, _ws);
    const inside = _ws[0] > x0 && _ws[0] < x1 && _ws[1] > y0 && _ws[1] < y1;
    if (g.n <= 1) {   // R14: never a marker at a fork (the door cards are the choice)
      const el = els[n++], txt = '다음 방', cls = 'aw w';
      let tx = _ws[0], ty = _ws[1] - 10, rot = 'none';
      if (!inside) {
        const dx = _ws[0] - cx, dy = _ws[1] - cy;
        const s = Math.min(Math.abs((dx > 0 ? x1 - cx : x0 - cx) / (dx || 1e-6)), Math.abs((dy > 0 ? y1 - cy : y0 - cy) / (dy || 1e-6)));
        tx = cx + dx * s; ty = cy + dy * s; rot = 'rotate(' + Math.round(Math.atan2(dy, dx) * 57.3) + 'deg)';
      }
      const k = cls + '|' + txt + '|' + (inside ? 1 : 0);
      if (ARW.k[n - 1] !== k) { ARW.k[n - 1] = k; el.className = cls + (inside ? ' in' : ''); el.children[1].textContent = inside ? txt + ' ▲' : txt; }
      if (inside) ty = Math.max(ty, y0);
      const tr = 'translate(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px) translate(-50%,-50%)';
      if (ARW.tr[n - 1] !== tr + rot) { ARW.tr[n - 1] = tr + rot; el.style.transform = tr; el.children[0].style.transform = rot; }
      if (!el._on) { el._on = true; el.style.display = 'flex'; }
    }
  }
  for (let i = n; i < 4; i++) { const el = els[i]; if (el._on) { el._on = false; el.style.display = 'none'; ARW.k[i] = ''; } }
}

/* ---------------- R9-2: minimap + one-line object prompt ---------------- */
const MMU = { n: 0, ctx: null, big: 0, opKey: '' };
function syncWorld() {
  const run = G.state === ST_RUN;
  const hud = $('hud'); if (!hud._wide) { hud._wide = true; hud.classList.add('wide'); }
  // prompt
  const n = run && !TF.on && !ASK.cur ? WD.near : null, op = $('op');
  const k = n ? n.key : '';
  if (MMU.opKey !== k) {
    MMU.opKey = k;
    if (n) {
      if (n.short) op.children[0].innerHTML = escH(n.s) + '<b class="short">' + escH(n.short) + '</b>'; else op.children[0].textContent = n.s;
      let h = ''; if (n.b) for (const b of n.b) h += '<button data-a="' + b[0] + '" data-v="' + b[1] + '"' + (b[0] === 'objact' || b[0] === 'altar' ? ' class="red"' : b[0] === 'fork' ? ' class="fk"' : '') + '><b>' + b[2] + '</b>' + (b[3] ? '<small>' + b[3] + '</small>' : '') + '</button>';   // R20: name + one small detail line
      op.children[1].innerHTML = h;
    }
    op.classList.toggle('on', !!n);
  }
  { const lc = G.cards.length > 0 && run; if (op._lc !== lc) { op._lc = lc; op.classList.toggle('lc', lc); } }   // R20: loot cards up -> the prompt moves above them
  // minimap, redrawn every 3rd frame
  if (MMU.big > 0) { MMU.big -= lastFrameMs / 1000; if (MMU.big <= 0) $('mm').classList.remove('big'); }
  if (!run || (MMU.n++ % 3)) return;
  const c = MMU.ctx || (MMU.ctx = $('mm').children[0].getContext('2d'));
  // R10-2: the route map. A 600-wide window of the route around the hero; rooms appear once seen (fog elsewhere).
  const S = 152, sc = S / WORLD.w, oy = clamp(H.y - WORLD.w * 0.55, 0, Math.max(0, WORLD.h - WORLD.w));
  const X = function (x) { return x * sc; }, Y = function (y) { return (y - oy) * sc; };
  c.clearRect(0, 0, S, S);
  for (const k of RT.cors) {
    const a = RT.rooms[k.from], b = RT.rooms[k.to]; if (!a.seen || !b.seen) continue;
    c.fillStyle = k.shut ? 'rgba(255,80,80,.35)' : k.open ? (G.travel && k.from === RT.from ? '#ffe14d' : 'rgba(242,232,213,.75)') : 'rgba(242,232,213,.25)';
    c.fillRect(X(k.x0 + 8), Y(k.y0), Math.max(3, (k.x1 - k.x0 - 16) * sc), (k.y1 - k.y0) * sc);
  }
  for (const r of RT.rooms) {
    if (!r.seen) continue;
    const zc = r.kind === 'zone' ? ZONES[r.zone].css : r.kind === 'boss' ? '#ff5050' : r.kind === 'camp' ? '#ffd166' : '#d8cfe0';
    const shut = r.ins.length && r.ins.every(function (id) { return RT.cors[id].shut; });
    c.globalAlpha = shut ? 0.25 : r.visited ? 0.55 : 0.3; c.fillStyle = '#2f2940'; c.fillRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc);
    c.globalAlpha = shut ? 0.35 : 1; c.strokeStyle = zc; c.lineWidth = RT.cur === r.id ? 3 : 1.5; c.strokeRect(X(r.x0) + 1, Y(r.y0) + 1, (r.x1 - r.x0) * sc - 2, (r.y1 - r.y0) * sc - 2);
  }
  c.globalAlpha = 1;
  if (G.bonusT > 0) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(X(BRW.x0), Y(BRW.y0), (BRW.x1 - BRW.x0) * sc, (BRW.y1 - BRW.y0) * sc); }
  c.strokeStyle = 'rgba(242,232,213,.45)'; c.lineWidth = 2; c.strokeRect(X(CAM.x), Y(CAM.y), BVIEW.bw * sc, BVIEW.bh * sc);
  for (const o of OBJ) { if (o.k === 'portal' && o.used) continue; if (o.room >= 0 && !RT.rooms[o.room].seen) continue; c.globalAlpha = o.used ? 0.35 : 1; c.fillStyle = OBJ_CSS[o.k]; c.fillRect(X(o.x) - 4, Y(o.y) - 4, 8, 8); }
  c.globalAlpha = 1;
  c.fillStyle = '#ff5050';
  for (const e of ENEMIES) { if (!e.on || e.st === E_DIE) continue; if (e.def.boss) { c.fillRect(X(e.x) - 6, Y(e.y) - 6, 12, 12); continue; } c.fillRect(X(e.x) - 2, Y(e.y) - 2, 4, 4); }
  if (KEEP.cage && !KEEP.cage.used && RT.rooms[KEEP.cage.room] && RT.rooms[KEEP.cage.room].seen) { const o = KEEP.cage; c.strokeStyle = (MMU.n >> 3) & 1 ? '#8ee6ff' : '#ffffff'; c.lineWidth = 2.5; c.beginPath(); c.arc(X(o.x), Y(o.y), 9, 0, 6.283); c.stroke(); }
  if (COMP.on) { c.fillStyle = '#8ee6ff'; c.fillRect(X(COMP.x) - 3, Y(COMP.y) - 3, 6, 6); }
  c.fillStyle = '#ffe14d'; for (const p of AI.pins) { c.beginPath(); c.moveTo(X(p.x), Y(p.y) + 2); c.lineTo(X(p.x) - 6, Y(p.y) - 10); c.lineTo(X(p.x) + 6, Y(p.y) - 10); c.fill(); }
  c.fillStyle = '#ffd166'; c.fillRect(X(H.x) - 5, Y(H.y) - 5, 10, 10); c.strokeStyle = '#000'; c.lineWidth = 2; c.strokeRect(X(H.x) - 5, Y(H.y) - 5, 10, 10);
}
$('mm').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); MMU.big = 2.5; $('mm').classList.add('big'); sfx('tick'); });

/* ---------------- R10-3: the keeper's question, the gear card, the class choice ---------------- */
const PU = { ask: -1, gear: -1, cls: '', tm: '' };
const CLS_CSS = { blademaster: '#ff6b6b', warden: '#4aa8ff', reaper: '#6ff2b0', starseer: '#c49bff' };
function syncParty(st) {
  // question
  const A = st === ST_RUN && !G.paused ? ASK.cur : null, ak = $('ask');
  const id = A ? ASK.id : -1;
  if (PU.ask !== id) {
    PU.ask = id;
    if (A) {
      ak.children[1].textContent = A.text;
      const bs = ak.children[2].children;
      for (let i = 0; i < 2; i++) { bs[i].children[0].textContent = A.opts[i].l; bs[i].children[1].textContent = A.opts[i].s; bs[i].classList.toggle('df', i === A.def); }
      ak.children[0].children[0].textContent = A.kind === 'hold' ? '긴급' : '질문';
    }
    ak.classList.toggle('on', !!A);
  }
  if (A) { const w = (clamp(1 - ASK.t / ASK_TIME, 0, 1) * 100).toFixed(0) + '%'; if (PU.tm !== w) { PU.tm = w; ak.children[3].children[0].style.width = w; } }
  // gear card
  const gc = st === ST_RUN ? G.gearCard : null, ge = $('gearc');
  const gid = gc ? gc.id : -1;
  if (PU.gear !== gid) {
    PU.gear = gid;
    if (gc) {
      const css = GRADES[gc.g].css;
      ge.style.borderColor = css; ge.style.setProperty('--gc', css);
      ge.children[0].textContent = GRADES[gc.g].n + ' 장비';   // R21b: a slim pill like every loot card ge.children[0].style.color = css;
      ge.children[1].textContent = gc.name; ge.children[1].style.color = css;
      let h = '';
      { const r = gc.rows[0]; h = '<div class="r"><span>' + r[0] + '</span><span class="a">' + r[1] + '</span>→<span class="up">' + r[2] + '</span></div>'; }
      ge.children[2].innerHTML = h;
    }
    ge.classList.toggle('on', !!gc);
  }
  // class choice
  const ce = $('cls');
  const ck = st === ST_CLASS && CLS.on ? (CLS.tier | 0) + CLS.opts.join('|') + CLS.rec : '';
  if (PU.cls !== ck) { PU.cls = ck; if (ck) renderClass(); ce.classList.toggle('on', !!ck); }
  if (ck) { const b = $('clstm'); if (b) b.style.width = (clamp(1 - CLS.t / 25, 0, 1) * 100).toFixed(0) + '%'; const c = $('clscap'); if (c) setTxt(c, 'clscap', Math.max(1, Math.ceil(25 - CLS.t)) + '초 뒤 추천 직업으로 자동 선택'); }
}
function renderClass() {
  if (CLS.tier === 2) { renderClass2(); return; }   // R27
  const hp = Math.round(H.hp / H.mhp * 100);
  let h = '<div class="h1">전직 · 하나를 고르세요</div><div class="sub">지금 ' + CLASSES[H.cls].title + ' · 체력 ' + hp + '% · 폭군까지 ' + (WAVE_COUNT - G.wave) + '웨이브</div><div class="cards">';
  CLS.opts.forEach(function (cls, i) {
    const I = CLS_INFO[cls], css = CLS_CSS[cls];
    h += '<div class="cc" style="--cc:' + css + '">' + (i === CLS.rec ? '<span class="rec">추천</span>' : '') +
      '<div class="rl">' + I.role + ' · ' + I.tag + '</div><div class="nm">' + CLASSES[cls].title + '</div><div class="why">' + I.why + '</div><div class="st">';
    for (const r of clsRows(cls)) {
      const a = parseFloat(r[1]), b = parseFloat(r[2]), c = b > a ? 'up' : b < a ? 'dn' : '';
      h += '<div><span>' + r[0] + '</span><span>' + r[1] + ' → <span class="' + c + '">' + r[2] + '</span></span></div>';
    }
    h += '</div><div class="sk">' + CLASS_LINES[cls].join(' · ') + '</div><button class="pick" data-a="clspick" data-v="' + i + '">' + CLASSES[cls].title + '(으)로 전직</button></div>';
  });
  const why = CLS.rec === 1 ? '체력이 ' + hp + '%로 낮습니다. 남은 길이 길어서 버티는 직업이 안전합니다.' : '체력이 넉넉합니다. 공격형으로 빨리 끝내면 덜 맞습니다.';
  h += '</div><div class="vs">공격형은 적을 빨리 줄여 맞을 일을 없애고, ' + CLS_INFO[CLS.opts[1]].role + '은 맞아도 버팁니다. ' + why + '</div><div class="tm"><i id="clstm"></i></div><div class="sub" id="clscap"></div>';
  $('cls').innerHTML = h;
  UI.hud.clscap = null;
}
// R27: the second change — the first class's three branches
function renderClass2() {
  const hp = Math.round(H.hp / H.mhp * 100);
  let h = '<div class="h1">2차 전직 · 하나를 고르세요</div><div class="sub">지금 ' + CLASSES[H.cls].title + ' · 체력 ' + hp + '% · 고른 길은 이번 판 끝까지 갑니다</div><div class="cards c3">';
  CLS.opts.forEach(function (id, i) {
    const D = CLS2_BY[id];
    h += '<div class="cc" style="--cc:' + D.css + '">' + (i === CLS.rec ? '<span class="rec">추천</span>' : '') +
      '<div class="rl">' + D.tag + '</div><div class="nm">' + D.n + '</div><div class="why">' + D.why + '</div><div class="st">';
    for (const r of cls2Rows(id)) h += '<div><span>' + r[0] + '</span><span class="up">' + r[1] + '</span></div>';
    h += '</div><div class="sk">' + SKILLS[D.sk].n + ' 4단계 · ' + SKILLS[D.sk].d(4) + '</div><button class="pick" data-a="clspick" data-v="' + i + '">' + D.n + '</button></div>';
  });
  h += '</div><div class="vs">' + CLASSES[H.cls].title + '의 힘은 그대로 남고, 고른 길의 능력이 더해집니다.</div><div class="tm"><i id="clstm"></i></div><div class="sub" id="clscap"></div>';
  $('cls').innerHTML = h;
  UI.hud.clscap = null;
}

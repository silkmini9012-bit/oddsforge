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
const TABS = [['go', '출정'], ['up', '강화'], ['reel', '운명의 릴'], ['book', '도감']];

/* ---------------- hub ---------------- */
function renderHub() {
  UI.dirty = false;
  $('cur').innerHTML = '<span class="s num">' + ICO.soul() + fmt(MS.souls) + '</span><span class="o num">' + ICO.ore() + fmt(MS.ore) + '</span>';
  let tb = '';
  for (let i = 0; i < 4; i++) tb += '<button data-a="tab" data-v="' + i + '" class="' + (UI.tab === i ? 'on' : '') + '">' + SVG[TABS[i][0]] + '<span>' + TABS[i][1] + '</span></button>';
  $('tb').innerHTML = tb;
  $('pg').innerHTML = '<div class="tp">' + [tabGo, tabUp, tabReel, tabCodex][UI.tab]() + '</div>';
  UI.stageEl = UI.tab === 0 ? document.querySelector('.stage .hero i') : null;
}
function stageScale() { return window.innerHeight >= 700 ? 6 : 4; }
function tabGo() {
  const t = bladeT(), best = MS.stats.bestWave | 0;
  let h = '<div class="stage"><div class="hero">' + sp('hero_wanderer_idle', stageScale()) + '</div><div class="floor"></div>' +
    '<div class="cls">떠돌이</div><div class="badge">운명검 ' + t + '단계 <span class="pw">· 전투력 ' + fmt(metaPower()) + '</span></div></div>';
  h += '<div class="recs"><div class="rec panel"><div class="cap">최고 깊이</div><b class="num">' + MS.stats.deepest + '층</b></div>' +
    '<div class="rec panel"><div class="cap">최고 기록</div><b class="num">' + (best ? best + '웨이브' : '없음') + '</b></div>' +
    '<div class="rec panel"><div class="cap">도전</div><b class="num">' + MS.stats.runs + '회</b></div></div>';
  if (G.offline) {
    const o = G.offline, hr = Math.floor(o.mins / 60), mn = o.mins % 60;
    h += '<div class="claim panel"><div class="ic">' + ICO.ore(4) + '</div><div class="t"><b>광석 ' + o.ore + ' 제련 완료</b>' + (hr ? hr + '시간' + (mn ? ' ' + mn + '분' : '') : mn + '분') + ' 동안 화로가 일했습니다</div><button class="btn gold" data-a="claim">받기</button></div>';
  }
  h += '<div class="goWrap"><button class="btn gold go" data-a="go">출정하기</button><div class="cap">심연 1층 · 12웨이브</div></div>';
  return h;
}
function costBtn(op) {
  if (op.lv >= op.max) return '<span class="cost max">최고</span>';
  return '<span class="cost num ' + (canPay(op) ? '' : 'no') + '">' + (op.cur === 'S' ? ICO.soul() : ICO.ore()) + fmt(op.cost) + '</span>';
}
function tabUp() {
  const ops = upOptions(), by = {}; for (const o of ops) by[o.id] = o;
  const t = bladeT(), fl = function (id) { return UI.flashT > 0 && (UI.flashId === id || UI.flashId === 'all') ? ' flash' : ''; };
  const card = function (id, ico, name, eff) {
    return '<button class="uc panel' + fl(id) + '" data-a="up" data-v="' + id + '"><div class="ic">' + ico + '</div><div class="tx"><div class="nm">' + name + '</div><div class="ef">' + eff + '</div></div>' + costBtn(by[id]) + '</button>';
  };
  let h = '';
  h += card('blade', sp('icon_atk', 5), '운명검 ' + t + '단계', t < 5 ? '다음: ' + BLADE[t + 1].d : BLADE[5].d);
  h += card('life', sp('icon_heart', 5), '생명 단련 ' + MS.life + '단계', '최대 체력 +20 · 지금 +' + MS.life * 20);
  h += card('ward', sp('icon_shield', 5), '수호 각인 ' + MS.ward + '단계', '받는 피해 -8% · 지금 -' + Math.round((1 - wardMul()) * 100) + '%');
  h += '<div class="rel panel' + fl('fate') + fl('breath') + fl('furnace') + '"><div class="row"><div class="nm">유물</div><div class="cap">광석으로 강화 · 누르면 바로 강화</div></div><div class="slots">';
  for (const R of RELICS) {
    const op = by[R.id], lv = op.lv;
    let pips = ''; for (let i = 0; i < R.max; i++) pips += '<i class="' + (i < lv ? 'f' : '') + '"></i>';
    h += '<button class="slot ' + (canPay(op) ? 'can' : '') + '" data-a="up" data-v="' + R.id + '"><div class="bx">' + sp(R.icon, 4) + '<div class="pips">' + pips + '</div></div><div class="n">' + R.name + '</div><div class="c num">' + (lv >= R.max ? '최고' : '광석 ' + op.cost) + '</div></button>';
  }
  h += '</div><div class="ef" style="margin-top:8px">' + relicLine() + '</div></div>';
  h += '<div class="two"><button class="btn gold" data-a="best">한 번에 강화</button><button class="btn line" data-a="all">전부 강화</button></div>';
  return h;
}
function relicLine() { // what the cheapest affordable (or first) relic does next
  for (const R of RELICS) { const lv = MS.relics[R.id]; if (lv < R.max) return R.name + ': ' + R.d[lv]; }
  return '모든 유물이 최고 단계입니다';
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
    if (!codexHas(c.k)) return '<div class="nm">?</div><div class="ef">아직 만나지 못했습니다</div>';
    return '<div class="nm">' + c.n + '</div><div class="ef">' + c.d[0] + '<br>' + (c.d[1] || '') + '</div>';
  }
  const hd = HIDDEN[i - CODEX.length];
  if (!MS.hidden[hd.id]) return '<div class="nm">???</div><div class="ef">힌트: ' + hd.hint + '</div>';
  return '<div class="nm">' + hd.n + '</div><div class="ef">' + hd.d[0] + '<br>' + hd.d[1] + '</div>';
}
function tabCodex() {
  const n = codexCount();
  let h = '<div class="cxTop"><div class="row"><div class="nm">도감</div><div class="nm num">' + n + '/' + CODEX_TOTAL + ' (' + codexPct() + '%)</div></div><div class="bar"><i style="width:' + (n / CODEX_TOTAL * 100) + '%"></i></div></div><div class="cxGrid">';
  for (let i = 0; i < CODEX_TOTAL; i++) h += codexTile(i);
  h += '</div><div class="cxInfo panel" id="cxi">' + codexInfo() + '</div>';
  return h;
}

/* ---------------- overlays ---------------- */
const CARD_KIND = [['코어', '#6ff2b0'], ['오라', '#7a5cff'], ['회복', '#e0424a']];
function renderCards() {
  let h = '<div class="h1 c-y">운명을 고르세요</div><div class="cap" style="color:var(--tx);margin-top:-8px">' + G.wave + ' 웨이브 완료</div><div class="cards">';
  for (let i = 0; i < 3; i++) {
    const c = G.cards[i];
    let t, d, ico, st = '', sc = 'c-d';
    if (c.kind === 0) { t = CORES[c.id].name; d = CORES[c.id].l; ico = sp('icon_' + CORES[c.id].id, 5); if (H.cores[c.id]) st = H.cores[c.id] + '→' + (H.cores[c.id] + 1) + ' 중첩'; }
    else if (c.kind === 1) { t = AB[c.id].name; d = AB_DESC[c.id]; ico = sp('aura_' + AB[c.id].id, 5); if (H.auraLv[c.id]) { st = '오라 강화'; sc = 'c-g'; } else if (H.auras.length >= 3) { st = '가장 오래된 오라 교체'; sc = 'c-r'; } }
    else if (c.id === 1) { t = '보물'; d = ['영혼 +' + 15 * soulMul(), '바로 획득']; ico = sp('icon_gem', 5); }
    else { t = '회복'; d = ['체력 35% 회복', '지금 ' + Math.ceil(H.hp) + '/' + H.mhp]; ico = sp('icon_heart', 5); }
    const k = c.kind === 2 && c.id === 1 ? ['보물', '#ffd166'] : CARD_KIND[c.kind];
    h += '<button class="card" data-a="card" data-v="' + i + '" style="border-color:' + k[1] + '55"><div class="band" style="background:' + k[1] + '"></div><div class="k" style="color:' + k[1] + '">' + k[0] + '</div><div class="i">' + ico + '</div><div class="t">' + t + '</div><div class="d">' + d.join('<br>') + '</div><div class="s ' + sc + '">' + st + '</div></button>';
  }
  $('cards').innerHTML = h + '</div>';
}
function renderDecide() {
  const D = G.dec || { bank: 0, keep: 0 };
  $('decide').innerHTML = '<div class="dbox"><div class="h1 c-y" style="font-size:28px">폭군 격파!</div><div class="cap" style="color:var(--tx)">지금 가진 영혼 ' + fmt(G.souls) + ' · 남은 체력 ' + Math.ceil(H.hp) + '/' + H.mhp + '</div>' +
    '<button class="btn gold big" data-a="extract">귀환하기<small>영혼 ' + fmt(D.bank) + ' 확보하고 주조장으로</small></button>' +
    '<button class="btn line big" data-a="descend">심연 ' + (G.depth + 1) + '층으로 돌파<small>영혼 2배 · 쓰러지면 ' + fmt(D.keep) + '만 남음</small></button></div>';
}
function renderResult() {
  const S = G.summary || { kept: 0, newRec: false, adv: null };
  const win = G.victory;
  let h = '<div class="res panel"><div class="tt ' + (win ? 'c-y' : 'c-r') + '">' + (win ? '돌파 성공' : '쓰러졌다') + '</div>';
  h += '<div class="ln"><span>도달</span><b class="num">' + G.wave + ' 웨이브 · 심연 ' + (G.depth || 1) + '층</b></div>';
  h += '<div class="ln"><span>남긴 영혼</span><b class="num c-p">+' + fmt(S.kept) + (S.ore ? ' · 광석 +' + S.ore : '') + '</b></div>';
  h += '<div class="ln"><span>기록</span><b class="num ' + (S.newRec ? 'c-g' : '') + '">' + (S.newRec ? '최고 기록 갱신!' : '최고 ' + (MS.stats.bestWave | 0) + '웨이브') + '</b></div>';
  if (S.adv) h += '<div class="miss"><div class="cap">부족했던 것</div>' + S.adv.text.replace(' — ', ' — <br>') + '</div>';
  else h += '<div class="miss" style="background:rgba(111,242,176,.08);border-color:rgba(111,242,176,.4)"><div class="cap" style="color:var(--mi)">다음 목표</div>강화 탭에서 운명검을 올리고 심연 2층에 도전하세요.</div>';
  h += '<div class="btns"><button class="btn gold" data-a="toforge">주조장으로</button><button class="btn line" data-a="again">다시 출정</button></div></div>';
  $('result').innerHTML = h;
}

/* ---------------- per-frame sync ---------------- */
function show(id, on) { const el = $(id); if (el._on !== on) { el._on = on; el.classList.toggle('on', on); } }
function setTxt(el, k, v) { if (UI.hud[k] !== v) { UI.hud[k] = v; el.textContent = v; } }
function setSty(el, k, prop, v) { if (UI.hud[k] !== v) { UI.hud[k] = v; el.style[prop] = v; } }
function uiSync() {
  const st = G.state;
  if (st !== UI.last) {
    UI.last = st;
    if (st === ST_FORGE) UI.dirty = true;
    if (st === ST_DECIDE) renderDecide();
    if (st === ST_GAMEOVER) renderResult();
    if (st !== ST_WAVE_CLEAR) UI.cardKey = '';
  }
  show('title', st === ST_TITLE);
  if (st === ST_TITLE) setTxt($('snd'), 'snd', Snd.muted ? '소리 꺼짐' : '소리 켜짐');
  show('hub', st === ST_FORGE);
  const battle = st === ST_RUN || st === ST_WAVE_CLEAR || st === ST_EVOLVE;
  show('hud', battle);
  const cardsOn = st === ST_WAVE_CLEAR && G.wc === 1;
  show('cards', cardsOn);
  show('decide', st === ST_DECIDE);
  show('result', st === ST_GAMEOVER);
  if (cardsOn) { const key = G.wave + ':' + G.cards[0].kind + G.cards[0].id + G.cards[1].id + G.cards[2].id; if (key !== UI.cardKey) { UI.cardKey = key; renderCards(); } }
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
}
function syncHud() {
  const h = UI.hud;
  const hp = Math.max(0, Math.ceil(H.hp));
  setSty($('hpf'), 'hpw', 'width', (clamp(H.hp / H.mhp, 0, 1) * 100).toFixed(1) + '%');
  setSty($('hps'), 'shw', 'width', (clamp(H.shield / H.mhp, 0, 1) * 100).toFixed(1) + '%');
  setTxt($('hpt'), 'hpt', hp + '/' + H.mhp);
  const low = H.hp < H.mhp * 0.25;
  if (h.low !== low) { h.low = low; $('hpb').classList.toggle('low', low); }
  setTxt($('wv'), 'wv', (G.depth > 1 ? '심연 ' + G.depth + '층 · ' : '') + G.wave + ' / ' + WAVE_COUNT + ' 웨이브');
  if (h.souls !== (G.souls | 0)) { h.souls = G.souls | 0; $('hsl').innerHTML = ICO.soul() + fmt(h.souls); }
  const p = powerValue();
  if (h.pw !== p) { const up = h.pw !== undefined && p > h.pw; h.pw = p; const el = $('hpw'); el.textContent = '전투력 ' + fmt(p); if (up) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  // boss
  const b = G.bossRef, bon = !!(b && b.on && b.st !== E_DIE);
  if (h.bon !== bon) { h.bon = bon; $('boss').classList.toggle('on', bon); }
  if (bon) {
    setSty($('bossf'), 'bf', 'width', (clamp(b.hp / b.mhp, 0, 1) * 100).toFixed(1) + '%');
    const en = b.enr > 0 ? '격노 ×' + b.enr : '';
    if (h.enr !== en) { h.enr = en; const e = $('enr'); e.textContent = en; e.classList.toggle('on', !!en); }
  }
  // spin: next result preview / spinning reels
  const canSpin = SLOT.mom > 0 && !SLOT.spinning && SLOT.resolveT <= 0 && G.state === ST_RUN;
  const sk = canSpin ? 1 : 0;
  if (h.sk !== sk) { h.sk = sk; const el = $('spin'); el.classList.toggle('off', !canSpin && !SLOT.spinning); el.classList.toggle('ready', canSpin); }
  setTxt($('sct'), 'sct', '' + SLOT.mom);
  if (G.spinPop > 0 && !h.popping) { h.popping = true; const el = $('spin'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } else if (!(G.spinPop > 0)) h.popping = false;
  const rl = $('srl').children;
  for (let k = 0; k < 3; k++) {
    let s;
    if (SLOT.spinning && !SLOT.stopped[k]) s = SLOT.strips[k][((Math.floor(SLOT.pos[k]) % 16) + 16) % 16];
    else if (SLOT.spinning || SLOT.resolveT > 0 || SLOT.glow > 0.2) s = SLOT.res[k];
    else s = SLOT.next[k];
    if (h['r' + k] !== s) { h['r' + k] = s; rl[k].innerHTML = sp(symIco(s), 2); }
  }
  const hit = !SLOT.spinning && SLOT.glow > 0.2 && (SLOT.res[0] === SLOT.res[1] || SLOT.res[1] === SLOT.res[2] || SLOT.res[0] === SLOT.res[2]);
  if (h.hit !== hit) { h.hit = hit; $('srl').classList.toggle('hit', hit); }
  // dash cooldown sweep
  const cd = H.dashCd > 0 ? Math.round(clamp(H.dashCd / 1.4, 0, 1) * 100) : 0;
  if (h.cd !== cd) { h.cd = cd; $('dcd').style.background = cd ? 'conic-gradient(rgba(0,0,0,.65) ' + cd + '%, transparent 0)' : 'none'; $('dash').classList.toggle('off', cd > 0); }
}
function syncFx() {
  const b = G.banner, bon = b.t < b.dur && !!b.s && G.state !== ST_FORGE && G.state !== ST_TITLE;
  const ban = $('ban');
  if (bon) {
    const key = b.s + '|' + b.sub + '|' + b.id;
    if (UI.banKey !== key) { UI.banKey = key; ban.children[0].textContent = b.s; ban.children[0].className = 'b1 c-' + (b.col || 'y'); ban.children[1].textContent = b.sub || ''; ban.classList.remove('on'); void ban.offsetWidth; }
  }
  if (ban._on !== bon) { ban._on = bon; ban.classList.toggle('on', bon); }
  const t = G.toast, ton = t.t < 1.6 && !!t.s, te = $('toast');
  if (ton) { const key = t.s + '|' + t.id; if (UI.toastKey !== key) { UI.toastKey = key; te.textContent = t.s; te.className = 'c-' + (t.col || 'w'); te._on = false; void te.offsetWidth; } }
  if (te._on !== ton) { te._on = ton; te.classList.toggle('on', ton); }
}

/* ---------------- actions ---------------- */
function titleTap() { if (MS.stats.runs > 0 || G.offline) enterForge(); else resetRun(); }
function uiAction(a, v, el) {
  if (a === 'snd') { setMute(!Snd.muted); UI.hud.snd = null; return; }
  if (a === 'title') { if (G.state === ST_TITLE) titleTap(); return; }
  if (a === 'tab') { UI.tab = +v; UI.sheet = -1; UI.cx = -1; sfx('tick'); uiDirty(); return; }
  if (a === 'go') { if (G.state === ST_FORGE) startRunFromForge(); return; }
  if (a === 'claim') { claimOffline(); return; }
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
  if (a === 'card') { pickCard(+v); return; }
  if (a === 'extract') { doExtract(); return; }
  if (a === 'descend') { doDescend(); return; }
  if (a === 'toforge') { if (G.state === ST_GAMEOVER && G.goT > 0.5) enterForge(); return; }
  if (a === 'again') { if (G.state === ST_GAMEOVER && G.goT > 0.5) resetRun(); return; }
}
$('app').addEventListener('click', function (e) {
  const el = e.target.closest('[data-a]');
  if (!el || !spritesReady) return;
  sndInit();
  uiAction(el.dataset.a, el.dataset.v, el);
});
// battle buttons react on press (no click delay), and never start the stick
$('spin').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); sndInit(); input.spinPressed = 0.12; trySpin(); });
$('dash').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); sndInit(); input.dashPressed = 0.12; tryDash(); });

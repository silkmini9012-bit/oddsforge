/* ================================================================
   R27: the 영웅 tab — 장비 (7 slots, sets, stats, the gear codex), 가방 (the bag: filter, enhance, lock, dismantle),
   스킬 (4 skill slots, learned skills, what gear / sets / class grant), 전직 (the class tree: 1 → 4 → 12).
   R29: less time spent handling gear — taps only (no long press, no drag):
     a bottom sheet (fixed, 45% of the screen) for an item / the 일괄 분해 preview / a skill's page; the grid keeps
     its scroll; another cell swaps the sheet; a tap outside closes it.
     compare = the exact gearCalc difference (stats, set counts, skill levels); ▲ (better than worn) and 새 (last run);
     추천 장착; 일괄 분해 with a preview; 강화 preview (cost / shortfall on the button, chance, a → b, the +10 warning);
     a full skill row swaps in 2 taps; sort (MS.hui); red dots on the sub-tabs; the class tree dims what is not open.
   ================================================================ */
SVG.hero = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>';
TABS.push(['hero', '영웅']);   // index 6; shown before 숙적 (tabKeys)
const HUI = { tab: 0, sel: 0, filt: -1, enhRes: '', sheet: '', skv: '', swap: '', disG: 1, fx: null, pop: null, dlt: null, info: '' };
const HTABS = ['장비', '가방', '스킬', '전직'];
const HSORT = [['grade', '등급'], ['score', '점수'], ['new', '새것'], ['slot', '칸']];
const ENH_FX_MS = 600;
function hui() { if (!MS.hui || typeof MS.hui !== 'object') MS.hui = { sort: 'grade', exclUp: true }; return MS.hui; }
function gStatLine(k, v) { const S = GSTAT[k]; return S.n + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + S.u; }
function gItemCell(it, act, nw) {
  const B = gearBase(it), worn = gearWorn(it.u), up = gearIsUp(it);
  return '<button class="gcell' + (HUI.sel === it.u && HUI.sheet === 'item' ? ' sel' : '') + '" style="--gc:' + GRADES[it.g].css + '" data-a="' + (act || 'gsel') + '" data-v="' + it.u + '">' + gearIco(B.sl, it.g, 2) +
    ((it.e | 0) ? '<b class="ge num">+' + it.e + '</b>' : '') + (worn ? '<i class="gw">착용</i>' : nw ? '<i class="gn">새</i>' : '') + (it.lk ? '<i class="gl">잠금</i>' : '') + (up ? '<i class="gu">▲</i>' : '') + '</button>';
}
// what wearing it changes, line by line (green / red); the numbers are gearCalc's own difference
function gCompareHtml(it) {
  if (gearWorn(it.u)) return '<div class="gcmp"><div class="cap">착용 중인 장비입니다</div></div>';
  const cur = MS.eq[it.sl] ? invGet(MS.eq[it.sl]) : null, r = gearCompare(it);
  let h = '<div class="gcmp"><div class="cap">착용 장비와 비교 · ' + (cur ? gearName(cur) : '빈 칸') + '</div><div class="gcr">';
  const order = GSUB_KEYS;
  r.stats.sort(function (a, b) { return order.indexOf(a[0]) - order.indexOf(b[0]); });
  for (const s of r.stats) h += '<span class="' + (s[1] > 0 ? 'up' : 'dn') + '" data-k="' + s[0] + '" data-d="' + s[1] + '">' + gStatLine(s[0], s[1]) + '</span>';
  for (const s of r.sets) h += '<span class="' + (s[2] > s[1] ? 'up' : 'dn') + '" data-set="' + s[0] + '" data-d="' + s[1] + '→' + s[2] + '">' + GSETS[s[0]].n + ' ' + s[1] + '→' + s[2] + '</span>';
  for (const s of r.sk) h += '<span class="' + (s[2] > s[1] ? 'up' : 'dn') + '" data-sk="' + s[0] + '" data-d="' + s[1] + '→' + s[2] + '">' + SKILLS[s[0]].n + ' ' + (s[1] ? s[1] : '없음') + '→' + (s[2] ? s[2] : '없음') + '</span>';
  if (!r.stats.length && !r.sets.length && !r.sk.length) h += '<span class="cap">변화 없음</span>';
  return h + '</div></div>';
}
function gDetail(it) {
  const B = gearBase(it), S = GSLOTS[B.s], worn = gearWorn(it.u), nw = gearIsNew(it), up = gearIsUp(it);
  let h = '<div class="gdet" style="--gc:' + GRADES[it.g].css + '"><div class="gdh">' + gearIco(B.sl, it.g, 3) + '<div><div class="gdn" style="color:' + GRADES[it.g].css + '">' + gearName(it) + (up ? ' <i class="gtag u">▲</i>' : '') + (nw ? ' <i class="gtag n">새</i>' : '') + '</div><div class="cap">' + GRADES[it.g].n + ' ' + S.n + (B.set >= 0 ? ' · ' + GSETS[B.set].n + ' 세트' : '') + ' · 점수 ' + gearScore(it) + '</div></div></div>';
  h += '<div class="gst"><div class="mn">' + gStatLine(S.main, gearMain(it)) + '</div>';
  for (const sv of it.s) h += '<div>' + gStatLine(sv[0], sv[1]) + '</div>';
  if (it.k) h += '<div class="gsk">' + SKILLS[it.k].n + ' ' + gearSkLv(it) + '단계 · ' + SKILLS[it.k].d(gearSkLv(it)) + '</div>';
  if (B.set >= 0) { const SS = GSETS[B.set]; h += '<div class="cap">세트 2개: ' + SS.d2 + ' · 4개: ' + SS.d4 + '</div>'; }
  h += '</div>';
  h += gCompareHtml(it);
  if (HUI.fx && HUI.fx.u === it.u && performance.now() - HUI.fx.t < ENH_FX_MS) h += '<div class="genfx ' + HUI.fx.k + '">' + HUI.fx.s + '</div>';
  h += '<div class="gbt">' + (worn ? '<button class="btn line" data-a="goff" data-v="' + it.sl + '">해제</button>' : '<button class="btn gold" data-a="gwear" data-v="' + it.u + '">착용</button>') +
    '<button class="btn line" data-a="glock" data-v="' + it.u + '">' + (it.lk ? '잠금 해제' : '잠금') + '</button>' +
    '<button class="btn line" data-a="gdis" data-v="' + it.u + '"' + (worn || it.lk ? ' disabled' : '') + '>분해</button></div>';
  const E = enhInfo(it);
  h += '<div class="anvil"><div class="ah">' + pix('t_up', 2) + '<div class="pg"><i style="width:' + (E.max ? 100 : E.p) + '%"></i></div><b class="num">' + (E.max ? '최고' : E.p + '%') + '</b></div>';
  if (E.max) h += '<div class="genl cap">최고 강화 단계입니다</div><button class="btn line genb" disabled>강화 · 최고 단계</button>';
  else {
    h += '<div class="genl">성공 ' + E.p + '% · ' + GSTAT[E.k].n + ' ' + E.a + '→' + E.b + GSTAT[E.k].u + (E.warn ? ' · <span class="dn">실패하면 1단계 하락</span>' : '') + '</div>';
    const short = E.poor ? (E.ns > 0 ? '강화석 ' + E.ns + ' 부족' : '') + (E.ns > 0 && E.nl > 0 ? ' · ' : '') + (E.nl > 0 ? '영혼 ' + fmt(E.nl) + ' 부족' : '') : '';
    h += '<button class="btn ' + (E.poor ? 'line poor' : 'gold') + ' genb" data-a="genh" data-v="' + it.u + '"' + (E.poor ? ' disabled' : '') + '>' +
      (E.poor ? '강화 +' + (it.e | 0) + '→+' + ((it.e | 0) + 1) + ' · ' + short : '강화 +' + (it.e | 0) + '→+' + ((it.e | 0) + 1) + ' · 강화석 ' + E.cost.stone + ' · 영혼 ' + fmt(E.cost.soul)) + '</button>';
  }
  h += '<div class="fl"></div></div>';
  h += '<div class="cap gshint">시트 바깥을 누르면 닫힙니다</div></div>';
  return h;
}
// 일괄 분해 preview: what goes, what it gives, what is kept out
function disSheet() {
  const U = hui(), p = gearDisPlan(HUI.disG, !!U.exclUp);
  let h = '<div class="gdis"><div class="gdn">일괄 분해</div><div class="gdg">';
  [[1, '고급 이하'], [2, '희귀 이하'], [3, '영웅 이하']].forEach(function (b) { h += '<button class="' + (HUI.disG === b[0] ? 'on' : '') + '" data-a="gdisg" data-v="' + b[0] + '">' + b[1] + '</button>'; });
  h += '</div><button class="gtgl' + (U.exclUp ? ' on' : '') + '" data-a="gdisup"><i></i>▲ 표시 장비 제외</button>';
  h += '<div class="gdp"><div><span>분해할 장비</span><b class="num" data-n="' + p.list.length + '">' + p.list.length + '개</b></div><div><span>얻는 강화석</span><b class="num" data-st="' + p.st + '">+' + p.st + '</b></div>' +
    '<div class="cap">제외 · 잠금 ' + p.lk + '개 · 착용 ' + p.worn + '개' + (U.exclUp ? ' · ▲ ' + p.up + '개' : '') + '</div></div>';
  h += '<button class="btn gold" data-a="gdisgo"' + (p.list.length ? '' : ' disabled') + '>' + (p.list.length ? p.list.length + '개 분해' : '분해할 장비가 없습니다') + '</button>';
  return h + '<div class="cap gshint">시트 바깥을 누르면 닫힙니다</div></div>';
}
// a skill's page (the codex): learned or not
function skWhere(id) {
  const w = [], D = SKILLS[id];
  w.push(D.slots.split(' ').map(function (sl) { return GSLOTS[GSLOT_IDX[sl]].n; }).join('·') + ' 장비 (희귀 이상)');
  GSETS.forEach(function (S) { if (S.b4sk[0] === id) w.push(S.n + ' 세트 4개 (' + S.b4sk[1] + '단계)'); });
  for (const base in CLS2) for (const B of CLS2[base]) if (B.sk === id) w.push('2차 전직 ' + B.n + ' (4단계)');
  w.push('스킬서 · 정예, 폭군, 황금 고블린, 상자, 6웨이브 이후 판 끝');
  return w;
}
function skSheet(id) {
  const D = SKILLS[id]; if (!D) return '';
  const S = MS.skills[id], lv = S ? S.lv : 1, real = GSK[id] | 0;
  let h = '<div class="gsks"><div class="gdn">' + D.n + '</div><div class="cap">' + (S ? '배운 단계 ' + S.lv + ' · 실전 ' + real + '단계' : '아직 배우지 않았습니다' + (real ? ' · 지금 장비로 실전 ' + real + '단계' : '')) + '</div>';
  h += '<div class="ef">' + D.d(Math.max(1, real || lv)) + '</div><div class="cap">나오는 곳</div>';
  for (const w of skWhere(id)) h += '<div class="skw">' + w + '</div>';
  return h + '<div class="cap gshint">시트 바깥을 누르면 닫힙니다</div></div>';
}
function heroSheet() {
  if (!HUI.sheet) return '';
  let c = '';
  if (HUI.sheet === 'item') { const it = invGet(HUI.sel); if (!it) { HUI.sheet = ''; HUI.sel = 0; return ''; } c = gDetail(it); }
  else if (HUI.sheet === 'dis') c = disSheet();
  else if (HUI.sheet === 'sk') c = skSheet(HUI.skv);
  if (!c) { HUI.sheet = ''; return ''; }
  return '<div id="hsheet" class="hsheet" data-sheet="' + HUI.sheet + '"><div class="grab"></div>' + kbubHtml('hero') + c + '</div>';
}
function hSheetClose() { if (!HUI.sheet) return false; HUI.sheet = ''; HUI.sel = 0; HUI.fx = null; uiDirty(); return true; }
// red dots: 가방 = new gear not looked at yet, 스킬 = a skill that can go up / an empty open slot with a skill to put in
function heroDots() {
  gearMeta();
  const d = [false, false, false, false];
  d[1] = !G.newSeen && Object.keys(gearNewSet()).some(function (u) { return !!invGet(+u); });
  const learned = SK_IDS.filter(function (id) { return MS.skills[id]; });
  const canUp = learned.some(function (id) { const S = MS.skills[id], c = skUpCost(S.lv); return S.lv < SK_MAX && (S.xp | 0) >= c.xp && MS.souls >= c.soul; });
  const empty = MS.skEq.some(function (x, i) { return !x && skSlotOpen(i); }) && learned.some(function (id) { return MS.skEq.indexOf(id) < 0; });
  d[2] = canUp || empty;
  return d;
}
function heroDotAny() { if (R27.legacy) return false; const d = heroDots(); return d[1] || d[2]; }
function tabHero() {
  gearCalc();
  if (HUI.tab === 1 && Object.keys(gearNewSet()).length) G.newSeen = true;
  const dots = heroDots();
  let h = '<div class="htb">';
  HTABS.forEach(function (n, i) { h += '<button class="' + (HUI.tab === i ? 'on' : '') + '" data-a="htab" data-v="' + i + '">' + n + (dots[i] && HUI.tab !== i ? '<i class="hdot"></i>' : '') + '</button>'; });
  h += '</div>';
  if (!HUI.sheet) h += kbubHtml('hero');   // R28 (inside the sheet while one is up)
  if (R27.legacy) h += '<div class="panel hpn ef">이 판은 이전 규칙으로 진행 중입니다</div>';
  h += [heroEquip, heroBag, heroSkills, heroClass][HUI.tab]();
  return h;
}
function heroEquip() {   // R30: paperdoll + 12 slots, the stat plate, set emblems, the codex grid
  return heroDoll() + '<button class="btn gold grec" data-a="grec">추천 장착</button>' + heroStats() + heroSets() + heroCodex();
}
function heroBagList() {
  const U = hui(), nw = gearNewSet();
  const inv = (MS.inv || []).slice().filter(function (it) { return HUI.filt < 0 || GSLOT_IDX[it.sl] === HUI.filt; });
  const byGS = function (a, b) { return b.g - a.g || gearScore(b) - gearScore(a); };
  if (U.sort === 'score') inv.sort(function (a, b) { return gearScore(b) - gearScore(a) || b.g - a.g; });
  else if (U.sort === 'new') inv.sort(function (a, b) { return (nw[b.u] ? 1 : 0) - (nw[a.u] ? 1 : 0) || b.u - a.u; });
  else if (U.sort === 'slot') inv.sort(function (a, b) { return GSLOT_IDX[a.sl] - GSLOT_IDX[b.sl] || byGS(a, b); });
  else inv.sort(byGS);
  return inv;
}
function heroBag() {
  const U = hui(), nw = gearNewSet(), inv = heroBagList(), all = MS.inv || [];
  let h = '<div class="panel hpn"><div class="row"><div class="nm">가방 <span class="num">' + all.length + ' / ' + INV_MAX + '</span></div><div class="cap">강화석 <b class="num">' + fmt(MS.stone) + '</b></div></div><div class="cap">가득 차면 가장 약한 장비가 녹습니다</div>';
  h += '<div class="gsrt"><span class="cap">정렬</span>' + HSORT.map(function (s) { return '<button class="' + (U.sort === s[0] ? 'on' : '') + '" data-a="gsort" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div><div class="gflt">';
  h += '<button class="' + (HUI.filt < 0 ? 'on' : '') + '" data-a="gfilt" data-v="-1">전체 <b class="num">' + all.length + '</b></button>';
  GSLOTS.forEach(function (S, i) { const n = all.filter(function (it) { return it.sl === S.id; }).length; h += '<button class="' + (HUI.filt === i ? 'on' : '') + '" data-a="gfilt" data-v="' + i + '">' + S.n + ' <b class="num">' + n + '</b></button>'; });
  h += '</div><div class="cap gleg">▲ 착용 중인 것보다 좋음 · 새 지난 판에 얻음</div></div>';
  h += '<div class="ggrid">' + (inv.length ? inv.map(function (it) { return gItemCell(it, 'gsel', !!nw[it.u]); }).join('') : '<div class="cap">비어 있습니다</div>') + '</div>';
  h += '<button class="btn line" data-a="gdisopen">일괄 분해 · 미리 보고 고르기</button>';
  return h;
}
function heroSkills() {
  skMeta(); gearCalc();
  const swap = HUI.swap && MS.skills[HUI.swap] ? HUI.swap : '';
  let h = '<div class="panel hpn"><div class="row"><div class="nm">스킬 칸</div><div class="cap">' + (swap ? '<span class="c-y">' + SKILLS[swap].n + ' · 바꿀 칸을 누르세요</span>' : '칸 숫자는 실전 단계 (배운 단계 + 장비 + 세트 + 전직, 최대 ' + SK_TOP + ')') + '</div></div><div class="skq' + (swap ? ' pick' : '') + '">';
  for (let i = 0; i < SK_SLOT_N; i++) {
    const id = MS.skEq[i], open = skSlotOpen(i);
    if (!open) h += '<div class="sks lock"><b>잠김</b><small>' + SK_UNLOCK[i].d + '</small></div>';
    else if (swap) h += '<button class="sks on glow" data-a="skswap" data-v="' + i + '"><b>' + (id ? SKILLS[id].n : '빈 칸') + '</b><small>' + (id ? '실전 ' + (GSK[id] | 0) + '단계 · 교체' : '여기에 넣기') + '</small></button>';
    else if (id) h += '<button class="sks on" data-a="skun" data-v="' + i + '"><b>' + SKILLS[id].n + '</b><em class="num" data-real="' + (GSK[id] | 0) + '">실전 ' + (GSK[id] | 0) + '단계</em><small>누르면 빼기</small></button>';
    else h += '<div class="sks"><b>빈 칸</b><small>아래에서 넣기</small></div>';
  }
  h += '</div></div>';
  const act = skSources(), ids = Object.keys(act);
  h += '<div class="panel hpn"><div class="nm">이번 판에 발동하는 스킬 <span class="num">' + ids.length + '</span></div>';
  if (!ids.length) h += '<div class="cap">아직 없습니다. 희귀 이상 장비, 4개 세트, 2차 전직, 스킬서가 스킬을 줍니다.</div>';
  for (const id of ids) { const lv = GSK[id] | 0; h += '<div class="skl"><b>' + SKILLS[id].n + ' ' + lv + '단계</b><span>' + SKILLS[id].d(lv) + '</span><em>' + act[id].join(' · ') + '</em></div>'; }
  h += '</div>';
  // learned: what is in a slot first (slot order), then by level
  const learned = SK_IDS.filter(function (id) { return MS.skills[id]; }).sort(function (a, b) {
    const ia = MS.skEq.indexOf(a), ib = MS.skEq.indexOf(b);
    return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib) || MS.skills[b].lv - MS.skills[a].lv;
  });
  h += '<div class="panel hpn"><div class="row"><div class="nm">배운 스킬</div><div class="cap num">' + learned.length + ' / ' + SK_IDS.length + '</div></div>';
  if (!learned.length) h += '<div class="cap">스킬서는 정예 6% · 폭군 50% · 황금 고블린 · 상자 · 6웨이브 이후 판 끝에서 나옵니다.</div>';
  for (const id of learned) {
    const S = MS.skills[id], c = skUpCost(S.lv), eq = MS.skEq.indexOf(id) >= 0;
    const okUp = S.lv < SK_MAX && (S.xp | 0) >= c.xp && MS.souls >= c.soul;
    h += '<div class="skl' + (swap === id ? ' sel' : '') + '"><b>' + SKILLS[id].n + ' ' + S.lv + '단계</b><span>' + SKILLS[id].d(S.lv) + '</span><div class="skb">' +
      (eq ? '<span class="cap">장착 중 · ' + (MS.skEq.indexOf(id) + 1) + '번 칸</span>' : '<button class="btn line" data-a="skeq" data-v="' + id + '">넣기</button>') +
      (S.lv < SK_MAX ? '<button class="btn line' + (okUp ? ' can' : '') + '" data-a="skup" data-v="' + id + '">올리기 · 스킬서 ' + (S.xp | 0) + '/' + c.xp + ' · 영혼 ' + fmt(c.soul) + '</button>' : '<span class="cap">최고 단계</span>') + '</div></div>';
  }
  h += '</div>';
  h += '<div class="panel hpn"><div class="row"><div class="nm">스킬 도감</div><div class="cap">누르면 설명과 나오는 곳</div></div><div class="skall">' + SK_IDS.map(function (id) { return '<button class="' + (MS.skills[id] ? 'on' : '') + (HUI.sheet === 'sk' && HUI.skv === id ? ' sel' : '') + '" data-a="skinfo" data-v="' + id + '">' + SKILLS[id].n + '</button>'; }).join('') + '</div></div>';
  return h;
}
function heroClass() {
  cls2Meta();
  let h = '<div class="panel hpn"><div class="nm">전직의 길 · 1 → 4 → 12</div><div class="cap">1차: 숙련 ' + MASTER_NEED + ' · ' + MASTER_MINW + '웨이브부터 · 2차: 1차 뒤 숙련 ' + MASTER2_NEED + ' · ' + MASTER2_MINW + '웨이브부터 (심연 2층부터는 언제든) · 첫 도달마다 강화석 +20</div></div>';
  h += '<div class="ctree"><div class="cnode root"><b>떠돌이</b><small>모든 여정의 시작</small></div>';
  for (const base of ['blademaster', 'warden', 'reaper', 'starseer']) {
    const met = codexHas('cls_' + base);
    h += '<div class="cbr panel hpn" style="--cc:' + CLS_CSS[base] + '"><div class="cnode t1' + (met ? ' met' : '') + '"><b>' + CLASSES[base].title + '</b><small>' + CLS_INFO[base].role + ' · ' + CLASS_LINES[base].join(' · ') + '</small></div>';
    if (!met) h += '<div class="cneed">' + CLASSES[base].title + '(으)로 1차 전직한 뒤 열림 · 숙련 ' + MASTER2_NEED + ' · ' + MASTER2_MINW + '웨이브부터</div>';
    h += '<div class="c3">';
    for (const D of CLS2[base]) {
      const n = MS.cls2[D.id] | 0;
      h += '<div class="cnode t2' + (n ? ' met' : '') + (met ? '' : ' lk2') + '" style="--cc:' + D.css + '"><b>' + D.n + '</b><small>' + D.tag + '</small><small>' + cls2Rows(D.id).map(function (r) { return r[0] + ' ' + r[1]; }).join(' · ') + '</small><small class="sk">' + SKILLS[D.sk].n + ' 4단계</small><em>' + (n ? n + '번 도달' : '미도달') + '</em></div>';
    }
    h += '</div></div>';
  }
  h += '</div>';
  return h;
}
// actions of the tab (called first by uiAction)
// R30: wearing: the doll redraws, the stat rows show ▲ / ▼ for 1.2 s, a grade-coloured pillar rises on the slot + the grade's sound
function heroWear(u) {
  const it = invGet(u); if (!it) return false;
  gearCalc(); const a = Object.assign({}, GS);
  if (!gearWear(u)) return false;
  const d = {}; for (const k in GS) { const x = Math.round((GS[k] - a[k]) * 10) / 10; if (x) d[k] = x; }
  HUI.dlt = { t: performance.now(), d: d }; HUI.pop = { sl: it.sl, g: it.g, t: performance.now() };
  sfx(['land', 'land', 'rare', 'hero', 'legend', 'myth'][it.g]);
  setTimeout(function () { if (G.state === ST_FORGE && tabKeys()[UI.tab] === 6) uiDirty(); }, 1250);   // only while the 영웅 tab is up (a re-render mid-swipe elsewhere would cut the scroll)
  return true;
}
function heroAction(a, v) {
  // a pending skill swap ends with any other tap
  if (HUI.swap && a !== 'skswap') { HUI.swap = ''; uiDirty(); }
  if (a === 'htab') { HUI.tab = clamp(+v, 0, 3); HUI.sel = 0; HUI.sheet = ''; HUI.enhRes = ''; HUI.fx = null; sfx('tick'); uiDirty(); return true; }
  if (a === 'gsel') { const u = +v || 0; if (!u) return hSheetClose() || true; HUI.sel = u; HUI.sheet = 'item'; HUI.enhRes = ''; HUI.fx = null; sfx('tick'); uiDirty(); return true; }
  if (a === 'gfilt') { HUI.filt = +v; if (HUI.tab === 0) HUI.tab = 1; HUI.sel = 0; HUI.sheet = ''; sfx('tick'); uiDirty(); return true; }
  if (a === 'gsort') { if (HSORT.some(function (s) { return s[0] === v; })) { hui().sort = v; saveMeta(); } sfx('tick'); uiDirty(); return true; }
  if (a === 'gwear') { heroWear(+v); return true; }
  if (a === 'hcg') { HUI.cg = clamp(+v, -1, 5); sfx('tick'); uiDirty(); return true; }
  if (a === 'hinfo') { HUI.info = HUI.info === v ? '' : v; sfx('tick'); uiDirty(); return true; }
  if (a === 'goff') { gearTakeOff(v); return true; }
  if (a === 'genh') {
    const it0 = invGet(+v), e0 = it0 ? it0.e | 0 : 0, r = gearEnhance(+v), it = invGet(+v);
    HUI.enhRes = r === 'ok' ? '<span class="up">성공</span>' : r === 'fail' ? '<span class="dn">실패 · 단계 유지</span>' : r === 'down' ? '<span class="dn">실패 · 1단계 하락</span>' : '';
    if (it && (r === 'ok' || r === 'fail' || r === 'down')) HUI.fx = { u: it.u, k: r, t: performance.now(), s: r === 'ok' ? '성공 +' + it.e : r === 'down' ? '하락 +' + e0 + '→+' + it.e : '실패 · +' + it.e + ' 유지' };
    uiDirty(); return true;
  }
  if (a === 'glock') { gearLock(+v); return true; }
  if (a === 'gdis') { if (gearDismantle(+v)) { HUI.sel = 0; HUI.sheet = ''; } return true; }
  if (a === 'gdislow') { gearDismantleLow(+v); HUI.sel = 0; HUI.sheet = ''; return true; }
  if (a === 'grec') { gearRecommend(); return true; }
  if (a === 'gdisopen') { HUI.sheet = 'dis'; HUI.sel = 0; sfx('tick'); uiDirty(); return true; }
  if (a === 'gdisg') { HUI.disG = clamp(+v, 1, 3); sfx('tick'); uiDirty(); return true; }
  if (a === 'gdisup') { const U = hui(); U.exclUp = !U.exclUp; saveMeta(); sfx('tick'); uiDirty(); return true; }
  if (a === 'gdisgo') { gearDisRun(HUI.disG, !!hui().exclUp); uiDirty(); return true; }
  if (a === 'skinfo') { HUI.sheet = 'sk'; HUI.skv = v; HUI.sel = 0; sfx('tick'); uiDirty(); return true; }
  if (a === 'skeq') {
    skMeta();
    const free = MS.skEq.findIndex(function (x, i) { return !x && skSlotOpen(i); });
    if (free < 0 && MS.skills[v] && MS.skEq.indexOf(v) < 0) { HUI.swap = v; sfx('tick'); uiDirty(); return true; }   // full: the slots light up, the next tap picks one
    skEquip(v); return true;
  }
  if (a === 'skswap') { const id = HUI.swap; HUI.swap = ''; if (id) skEquip(id, +v); uiDirty(); return true; }
  if (a === 'skun') { skUnequip(+v); return true; }
  if (a === 'skup') { skLevelUp(v); return true; }
  return false;
}
// R29: a tap outside the sheet closes it (a gear cell swaps it instead); called by the app's click handler first
function heroOutsideTap(e) {
  if (!HUI.sheet || G.state !== ST_FORGE) return false;
  const t = e.target;
  if (t.closest && (t.closest('#hsheet') || t.closest('[data-a=gsel]') || t.closest('[data-a=skinfo]') || t.closest('[data-a=gdisopen]'))) return false;
  hSheetClose(); sfx('tick');
  return !(t.closest && t.closest('[data-a]'));   // a plain tap only closes; a button tap closes and does its job
}
/* ================================================================
   R30: the paperdoll — the same hero sprite as the village and the battle, with what is worn drawn on the body
   (helm on the head, weapon in the hand, armour on the torso, cape behind, boots, gloves, belt, offhand shield,
   pendant, earring, ring glints). Composited once per worn set on a 32×30 canvas, shown at 5× (pixelated).
   ================================================================ */
const DOLL = { key: '', url: '', base: null };
const DOLL_W = 32, DOLL_H = 30, DOLL_OX = 4, DOLL_OY = 4;
function dollBase() {
  if (DOLL.base) return DOLL.base;
  if (!sheet || !sheet.complete || !sheet.width) return null;
  const f = META.hero_wanderer_idle.frames[0], cv = document.createElement('canvas'); cv.width = f[2]; cv.height = f[3];
  const cx = cv.getContext('2d'); cx.drawImage(sheet, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  DOLL.base = cx.getImageData(0, 0, f[2], f[3]);
  return DOLL.base;
}
function dollWorn() { const o = {}; for (const S of GSLOTS) { const it = invGet(MS.eq && MS.eq[S.id]); if (it) o[S.id] = it.g; } return o; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function dollURL() {
  const W = dollWorn(), key = JSON.stringify(W);
  if (DOLL.key === key && DOLL.url) return DOLL.url;
  const base = dollBase(); if (!base) { setTimeout(uiDirty, 120); return ''; }
  const cv = document.createElement('canvas'); cv.width = DOLL_W; cv.height = DOLL_H; const cx = cv.getContext('2d');
  const col = function (sl) { return GRADES[W[sl]].css; }, sh = function (sl) { return pixShade(col(sl), 0.55); };
  const px = function (x, y, c) { cx.fillStyle = c; cx.fillRect(DOLL_OX + x, DOLL_OY + y, 1, 1); };
  const rect = function (x, y, w, h, c) { cx.fillStyle = c; cx.fillRect(DOLL_OX + x, DOLL_OY + y, w, h); };
  const K = '#120c18', GO = '#ffd166', GD = '#b07a20', HI = '#fff8e0';
  // 1) the cape, behind
  if ('cape' in W) for (let r = 0; r < 16; r++) { const x0 = 7 - Math.floor(r / 3), y = 6 + r; rect(x0 - 1, y, 1, 1, K); rect(x0, y, 9 - x0 + 1, 1, r > 11 ? sh('cape') : col('cape')); if (r === 15) rect(x0, y + 1, 10 - x0, 1, K); }
  // 2) the body (the sprite), recoloured where armour / boots / gloves sit
  const id = cx.createImageData(base.width, base.height), d = id.data, b = base.data, bw = base.width;
  const tint = function (i, rgb, k) { d[i] = Math.round(d[i] * (1 - k) + rgb[0] * k); d[i + 1] = Math.round(d[i + 1] * (1 - k) + rgb[1] * k); d[i + 2] = Math.round(d[i + 2] * (1 - k) + rgb[2] * k); };
  const op = function (x, y) { return x >= 0 && y >= 0 && x < bw && y < base.height && b[(y * bw + x) * 4 + 3] > 128; };
  const edge = function (x, y) { return !op(x - 1, y) || !op(x + 1, y) || !op(x, y - 1) || !op(x, y + 1); };
  for (let i = 0; i < d.length; i++) d[i] = b[i];
  for (let y = 0; y < base.height; y++) for (let x = 0; x < bw; x++) {
    const i = (y * bw + x) * 4; if (d[i + 3] < 128) continue;
    const lum = d[i] + d[i + 1] + d[i + 2], dark = lum < 150;
    if ('armor' in W && y >= 9 && y <= 17 && x >= 8 && x <= 15 && !dark) tint(i, hexRgb(col('armor')), 0.62);
    if ('boots' in W && y >= 19 && !edge(x, y)) tint(i, hexRgb(col('boots')), 0.85);
    if ('boots' in W && y >= 19 && edge(x, y) && y < 23) tint(i, hexRgb(sh('boots')), 0.5);
    if ('glove' in W && x >= 14 && x <= 17 && y >= 11 && y <= 14 && !edge(x, y)) tint(i, hexRgb(col('glove')), 0.8);
    if ('wpn' in W && x >= 16 && y >= 3 && y <= 15 && !dark) tint(i, hexRgb(col('wpn')), 0.7);
  }
  const tmp = document.createElement('canvas'); tmp.width = bw; tmp.height = base.height; tmp.getContext('2d').putImageData(id, 0, 0);
  cx.drawImage(tmp, DOLL_OX, DOLL_OY);
  // 3) on top: weapon tip (longer blade), helm, belt, offhand, pendant, earring, rings
  if ('wpn' in W) { for (let k = 0; k < 4; k++) { px(19 + (k >> 1), 2 - k, K); px(18 + (k >> 1), 2 - k, col('wpn')); } px(18, 1, HI); rect(15, 12, 4, 1, GO); }
  if ('helm' in W) {
    rect(9, 0, 6, 1, K); px(8, 1, K); rect(9, 1, 6, 1, col('helm')); px(15, 1, K);
    px(7, 2, K); rect(8, 2, 8, 1, col('helm')); px(9, 2, HI); px(16, 2, K);
    px(7, 3, K); rect(8, 3, 8, 1, '#b8b0c8'); px(16, 3, K); rect(8, 4, 2, 1, sh('helm')); px(7, 4, K);
    if (W.helm >= 4) { px(11, -1, GO); px(13, -1, GO); px(12, -2, GO); }
  }
  if ('belt' in W) { rect(8, 15, 8, 1, col('belt')); rect(11, 15, 2, 1, GO); rect(8, 16, 8, 1, sh('belt')); }
  if ('off' in W) { rect(4, 10, 6, 1, K); for (let r = 1; r < 6; r++) { const w = r < 4 ? 6 : 6 - (r - 3) * 2, x0 = 4 + (6 - w) / 2; px(x0 - 1, 10 + r, K); rect(x0, 10 + r, w, 1, r === 1 ? '#b8b0c8' : col('off')); px(x0 + w, 10 + r, K); } px(6, 12, GO); px(7, 12, GO); rect(5, 16, 4, 1, K); }
  if ('neck' in W) { px(11, 8, GO); px(13, 8, GO); px(12, 9, col('neck')); px(12, 10, sh('neck')); }
  if ('ear' in W) { px(9, 5, GO); px(9, 6, col('ear')); }
  if ('ring' in W) { px(17, 13, GO); px(18, 12, HI); }
  if ('ring2' in W) { px(16, 14, '#b8b0c8'); px(15, 15, col('ring2')); }
  DOLL.key = key; DOLL.url = cv.toDataURL();
  return DOLL.url;
}
// the 12 slots around the body: [slot, left (px from the centre, or 'L' / 'R' columns), top]
const DOLL_LAY = [
  ['helm', 'C', 2], ['ear', 'L2', 8], ['neck', 'R2', 8],
  ['wpn', 'L', 8], ['glove', 'L', 64], ['ring', 'L', 120], ['belt', 'L', 176],
  ['off', 'R', 8], ['armor', 'R', 64], ['ring2', 'R', 120], ['cape', 'R', 176],
  ['boots', 'C', 186],
];
const DOLL_X = { L: 'left:10px', R: 'right:10px', L2: 'left:66px', R2: 'right:66px', C: 'left:calc(50% - 24px)' };
// where an empty slot is filled from (the watermark)
function slotSrc(sl) { return GSLOTS[GSLOT_IDX[sl]].nw ? 'elite' : 'chest'; }
function heroDoll() {
  gearMeta();
  const url = dollURL(), W = dollWorn(), pop = HUI.pop && performance.now() - HUI.pop.t < 1200 ? HUI.pop : null;
  let h = '<div class="doll panel" data-worn="' + Object.keys(W).join(' ') + '"><div class="dfl"></div>' + (url ? '<img class="dimg" alt="" src="' + url + '">' : '');
  for (const L of DOLL_LAY) {
    const sl = L[0], S = GSLOTS[GSLOT_IDX[sl]], it = invGet(MS.eq[sl]), pos = DOLL_X[L[1]] + ';top:' + L[2] + 'px';
    if (it) h += '<button class="eqs g' + it.g + (HUI.sel === it.u && HUI.sheet === 'item' ? ' sel' : '') + (pop && pop.sl === sl ? ' pop' : '') + '" aria-label="' + S.n + '" data-sl="' + sl + '" data-a="gsel" data-v="' + it.u + '"' + ((it.e | 0) ? ' data-e="+' + it.e + '"' : '') +
      ' style="' + pos + ';--gc:' + GRADES[it.g].css + ';--gg:' + it.g + ';' + pixBg(sl, GRADES[it.g].css) + '"></button>';
    else h += '<button class="eqs emp" aria-label="' + S.n + ' 비어 있음" data-sl="' + sl + '" data-src="' + slotSrc(sl) + '" data-a="gfilt" data-v="' + GSLOT_IDX[sl] + '" style="' + pos + ';--wm:url(' + pixURL(slotSrc(sl) === 'elite' ? 'w_elite' : 'w_chest') + ')"><i class="esil" style="' + pixBg(sl, '#ffffff') + '"></i></button>';
  }
  h += '</div>';
  return h;
}
// the 7 stat rows: icon · name · value · ▲ delta for 1.2 s after a change
const STAT7 = [['atk', '공격'], ['hp', '체력'], ['dr', '방어'], ['aspd', '공속'], ['spd', '이동'], ['crit', '치명'], ['slot', '슬롯']];
function statVal(k) {
  if (k === 'hp') return '+' + Math.round(GS.hp) + (GS.hpP ? ' +' + (Math.round(GS.hpP * 10) / 10) + '%' : '');
  const v = Math.round(GS[k] * 10) / 10; return (k === 'dr' ? '-' : '+') + v + '%';
}
function heroStats() {
  const dl = HUI.dlt && performance.now() - HUI.dlt.t < 1200 ? HUI.dlt.d : null;
  let h = '<div class="splate panel"><div class="shd sr2"><div class="nm">능력치</div><b class="dpw num">장비 전투력 +' + gearPower() + '%</b></div>';
  for (const S of STAT7) {
    const k = S[0], z = k === 'hp' ? !(GS.hp || GS.hpP) : !GS[k], d = dl ? (k === 'hp' ? (dl.hp || 0) + (dl.hpP || 0) : dl[k] || 0) : 0;
    h += '<div class="sr" data-k="' + k + '">' + statPix(k, 1) + '<span>' + S[1] + '</span><b class="num' + (z ? ' z' : '') + '">' + statVal(k) + '</b>' + (d ? '<em class="' + (d > 0 ? 'up' : 'dn') + '" data-d="' + d + '">' + (d > 0 ? '▲' : '▼') + (Math.round(Math.abs(d) * 10) / 10) + '</em>' : '') + '</div>';
  }
  const ex = [['critD', '치피'], ['eva', '회피']].filter(function (x) { return GS[x[0]]; });
  for (const x of ex) { const d = dl ? dl[x[0]] || 0 : 0; h += '<div class="sr" data-k="' + x[0] + '">' + statPix(x[0], 1) + '<span>' + x[1] + '</span><b class="num">+' + (Math.round(GS[x[0]] * 10) / 10) + '%</b>' + (d ? '<em class="' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '▲' : '▼') + (Math.round(Math.abs(d) * 10) / 10) + '</em>' : '') + '</div>'; }
  return h + '</div>';
}
// the 4 sets as emblems: lit (gold) at 2+, grey engraving below; 2 / 4 bonuses as pips + an icon
function heroSets() {
  const sets = gearSets();
  let h = '<div class="panel hpn"><div class="shd"><div class="nm">세트 문장</div><button class="ib' + (HUI.info === 'set' ? ' on' : '') + '" data-a="hinfo" data-v="set" aria-label="세트 설명">?</button></div>';
  if (HUI.info === 'set') h += '<div class="info">' + GSETS.map(function (S) { return S.n + ' · 2개 ' + S.d2 + ' · 4개 ' + S.d4; }).join('<br>') + '<br>영웅 이상 장비만 세트에 듭니다</div>';
  h += '<div class="sets4">';
  GSETS.forEach(function (S, i) {
    const n = Math.min(4, sets[i]), k2 = Object.keys(S.b2)[0];
    h += '<div class="setc' + (n >= 2 ? ' on' : '') + '" data-set="' + i + '" data-n="' + n + '">' + pix(SET_PIX[i][0], 2, SET_PIX[i][1]) + '<b>' + S.n + '</b><div class="pp" style="--c:' + n + '"></div>' +
      '<small class="' + (n >= 2 ? 'lit' : '') + '">2 ' + statPix(k2, 1) + '+' + S.b2[k2] + '</small><small class="' + (n >= 4 ? 'lit' : '') + '">4 ' + SKILLS[S.b4sk[0]].n.split(' ').pop() + '</small></div>';
  });
  return h + '</div></div>';
}
// the codex: 12 slots × 6 grades in one image (seen = coloured, not yet = a black silhouette) + a metal gauge
const CDX = { key: '', url: '' };
function pixDraw(cx, name, tint, x0, y0, sil) {
  const art = PIX_ART[name], w = Math.max.apply(null, art.map(function (r) { return r.length; })), ox = (16 - w) >> 1, oy = (16 - art.length) >> 1, sh = pixShade(tint, 0.55);
  for (let y = 0; y < art.length; y++) for (let x = 0; x < art[y].length; x++) {
    const ch = art[y][x]; if (ch === '.') continue;
    cx.fillStyle = sil ? (ch === 'o' ? '#000' : '#1c1722') : ch === 'w' ? tint : ch === 's' ? sh : (PIX_PAL[ch] || tint);
    cx.fillRect(x0 + ox + x, y0 + oy + y, 1, 1);
  }
}
const CDX_ORDER = ['wpn', 'off', 'helm', 'armor', 'glove', 'boots', 'ring', 'ring2', 'neck', 'ear', 'cape', 'belt'];
function codexGrid(cg) {
  const seen = MS.gearSeen || {}, cell = [];
  for (let g = 0; g < 6; g++) for (const sl of CDX_ORDER) { let n = 0; const s = GSLOT_IDX[sl]; for (let i = 0; i < 8; i++) if (seen[s * 48 + g * 8 + i]) n++; cell.push(n); }
  const key = cg + '|' + cell.join(','); if (CDX.key === key) return CDX;
  const cw = 26, ch = 22, one = cg >= 0, cols = one ? 6 : 12, rows = one ? 2 : 6, cv = document.createElement('canvas');
  cv.width = cw * cols + (one ? 0 : 6); cv.height = ch * rows; const cx = cv.getContext('2d');
  for (let g = 0; g < 6; g++) {
    if (one && g !== cg) continue;
    if (!one) { cx.fillStyle = GRADES[g].css; cx.fillRect(0, g * ch + 3, 3, ch - 6); }
    CDX_ORDER.forEach(function (sl, j) {
      const n = cell[g * 12 + j], x = one ? (j % 6) * cw : 6 + j * cw, y = one ? Math.floor(j / 6) * ch : g * ch;
      cx.fillStyle = n ? '#1a1520' : '#0c0a10'; cx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      if (n) { cx.fillStyle = GRADES[g].css; cx.globalAlpha = 0.5; cx.fillRect(x + 1, y + ch - 2, Math.round((cw - 2) * n / 8), 1); cx.globalAlpha = 1; }
      pixDraw(cx, sl, GRADES[g].css, x + 5, y + 2, !n);
    });
  }
  CDX.key = key; CDX.url = cv.toDataURL(); CDX.w = cv.width * (one ? 2 : 1); CDX.h = cv.height * (one ? 2 : 1);
  return CDX;
}
function heroCodex() {
  const seen = Object.keys(MS.gearSeen || {}).length;
  let h = '<div class="panel hpn"><div class="shd"><div class="nm">장비 도감</div><button class="ib' + (HUI.info === 'cdx' ? ' on' : '') + '" data-a="hinfo" data-v="cdx" aria-label="도감 설명">?</button></div>';
  if (HUI.info === 'cdx') h += '<div class="info">칸마다 8종 · 등장 확률 일반 55% · 고급 28% · 희귀 12% · 영웅 4% · 전설 0.9% · 신화 0.1%<br>정예·폭군·깊은 층일수록 위 등급 · 보조무기·귀걸이·망토·벨트·반지 둘째는 정예·폭군·상자에서만</div>';
  const cg = HUI.cg === undefined ? -1 : HUI.cg, C = codexGrid(cg);
  h += '<div class="gstp">' + [-1, 0, 1, 2, 3, 4, 5].map(function (g) { return '<button class="' + (cg === g ? 'on' : '') + '" data-a="hcg" data-v="' + g + '" style="--gc:' + (g < 0 ? 'var(--fr-gold)' : GRADES[g].css) + '">' + (g < 0 ? '전체' : GRADES[g].n) + '</button>'; }).join('') + '</div>';
  h += '<div class="cdx" data-cg="' + cg + '"><img alt="" src="' + C.url + '" style="width:' + C.w + 'px;height:' + C.h + 'px"></div>';
  h += '<div class="cdg"><div class="bar"><i style="width:' + (seen / GEAR_N * 100).toFixed(1) + '%"></i></div><b class="num">' + seen + ' / ' + GEAR_N + '</b></div></div>';
  return h;
}

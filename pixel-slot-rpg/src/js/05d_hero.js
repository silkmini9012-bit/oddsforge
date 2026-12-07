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
const HUI = { tab: 0, sel: 0, filt: -1, enhRes: '', sheet: '', skv: '', swap: '', disG: 1, fx: null };
const HTABS = ['장비', '가방', '스킬', '전직'];
const HSORT = [['grade', '등급'], ['score', '점수'], ['new', '새것'], ['slot', '칸']];
const ENH_FX_MS = 600;
function hui() { if (!MS.hui || typeof MS.hui !== 'object') MS.hui = { sort: 'grade', exclUp: true }; return MS.hui; }
function gStatLine(k, v) { const S = GSTAT[k]; return S.n + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + S.u; }
function gItemCell(it, act, nw) {
  const B = gearBase(it), worn = gearWorn(it.u), up = gearIsUp(it);
  return '<button class="gcell' + (HUI.sel === it.u && HUI.sheet === 'item' ? ' sel' : '') + '" style="--gc:' + GRADES[it.g].css + '" data-a="' + (act || 'gsel') + '" data-v="' + it.u + '">' + gearIco(B.sl, it.g, 3) +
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
  let h = '<div class="gdet" style="--gc:' + GRADES[it.g].css + '"><div class="gdh">' + gearIco(B.sl, it.g, 4) + '<div><div class="gdn" style="color:' + GRADES[it.g].css + '">' + gearName(it) + (up ? ' <i class="gtag u">▲</i>' : '') + (nw ? ' <i class="gtag n">새</i>' : '') + '</div><div class="cap">' + GRADES[it.g].n + ' ' + S.n + (B.set >= 0 ? ' · ' + GSETS[B.set].n + ' 세트' : '') + ' · 점수 ' + gearScore(it) + '</div></div></div>';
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
  if (E.max) h += '<div class="genl cap">최고 강화 단계입니다</div><button class="btn line genb" disabled>강화 · 최고 단계</button>';
  else {
    h += '<div class="genl">성공 ' + E.p + '% · ' + GSTAT[E.k].n + ' ' + E.a + '→' + E.b + GSTAT[E.k].u + (E.warn ? ' · <span class="dn">실패하면 1단계 하락</span>' : '') + '</div>';
    const short = E.poor ? (E.ns > 0 ? '강화석 ' + E.ns + ' 부족' : '') + (E.ns > 0 && E.nl > 0 ? ' · ' : '') + (E.nl > 0 ? '영혼 ' + fmt(E.nl) + ' 부족' : '') : '';
    h += '<button class="btn ' + (E.poor ? 'line poor' : 'gold') + ' genb" data-a="genh" data-v="' + it.u + '"' + (E.poor ? ' disabled' : '') + '>' +
      (E.poor ? '강화 +' + (it.e | 0) + '→+' + ((it.e | 0) + 1) + ' · ' + short : '강화 +' + (it.e | 0) + '→+' + ((it.e | 0) + 1) + ' · 강화석 ' + E.cost.stone + ' · 영혼 ' + fmt(E.cost.soul)) + '</button>';
  }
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
  if (R27.legacy) h += '<div class="panel ef">이 판은 이전 규칙으로 진행 중입니다</div>';
  h += [heroEquip, heroBag, heroSkills, heroClass][HUI.tab]();
  return h;
}
function heroEquip() {
  let h = '<button class="btn gold grec" data-a="grec">추천 장착 · 칸마다 점수 최고</button>';
  h += '<div class="panel hsum"><div class="row"><div class="nm">장착 장비</div><div class="cap">장비 전투력 +' + gearPower() + '% · 강화석 <b class="num">' + fmt(MS.stone) + '</b></div></div><div class="eqg">';
  for (const S of GSLOTS) {
    const it = invGet(MS.eq[S.id]);
    h += '<button class="eqs' + (it && HUI.sel === it.u && HUI.sheet === 'item' ? ' sel' : '') + '" style="--gc:' + (it ? GRADES[it.g].css : '#3a3346') + '" data-a="' + (it ? 'gsel' : 'gfilt') + '" data-v="' + (it ? it.u : GSLOT_IDX[S.id]) + '">' +
      (it ? gearIco(S.id, it.g, 3) : '<span class="emp">' + gearIco(S.id, 0, 3) + '</span>') + '<span class="sn">' + S.n + '</span><span class="si">' + (it ? gearBase(it).n.split(' ').pop() + ((it.e | 0) ? ' +' + it.e : '') : '비어 있음') + '</span></button>';
  }
  h += '</div></div>';
  const keys = Object.keys(GS).filter(function (k) { return GS[k]; });
  h += '<div class="panel"><div class="nm">능력치 합계</div><div class="gsum">' + (keys.length ? keys.map(function (k) { return '<div>' + gStatLine(k, GS[k]) + '</div>'; }).join('') : '<div class="cap">장비가 없습니다. 정예·폭군·상자와 판 끝에서 얻습니다.</div>') + '</div></div>';
  const sets = gearSets();
  h += '<div class="panel"><div class="nm">세트 (영웅 이상)</div>';
  GSETS.forEach(function (S, i) { h += '<div class="setl' + (sets[i] >= 2 ? ' on' : '') + '"><b>' + S.n + ' ' + sets[i] + '/4</b><span>2개 ' + S.d2 + ' · 4개 ' + S.d4 + '</span></div>'; });
  h += '</div>';
  const seen = Object.keys(MS.gearSeen || {}).length;
  h += '<div class="panel"><div class="row"><div class="nm">장비 도감</div><div class="cap num">' + seen + ' / ' + GEAR_N + '</div></div><div class="bar"><i style="width:' + (seen / GEAR_N * 100).toFixed(1) + '%"></i></div>';
  h += '<div class="cap" style="margin-top:6px">등급별 등장 확률 · 일반 55% · 고급 28% · 희귀 12% · 영웅 4% · 전설 0.9% · 신화 0.1% (정예·폭군·깊은 층일수록 위로)</div></div>';
  return h;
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
  let h = '<div class="panel"><div class="row"><div class="nm">가방 <span class="num">' + all.length + ' / ' + INV_MAX + '</span></div><div class="cap">강화석 <b class="num">' + fmt(MS.stone) + '</b></div></div><div class="cap">가득 차면 가장 약한 장비가 녹습니다</div>';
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
  let h = '<div class="panel"><div class="row"><div class="nm">스킬 칸</div><div class="cap">' + (swap ? '<span class="c-y">' + SKILLS[swap].n + ' · 바꿀 칸을 누르세요</span>' : '칸 숫자는 실전 단계 (배운 단계 + 장비 + 세트 + 전직, 최대 ' + SK_TOP + ')') + '</div></div><div class="skq' + (swap ? ' pick' : '') + '">';
  for (let i = 0; i < SK_SLOT_N; i++) {
    const id = MS.skEq[i], open = skSlotOpen(i);
    if (!open) h += '<div class="sks lock"><b>잠김</b><small>' + SK_UNLOCK[i].d + '</small></div>';
    else if (swap) h += '<button class="sks on glow" data-a="skswap" data-v="' + i + '"><b>' + (id ? SKILLS[id].n : '빈 칸') + '</b><small>' + (id ? '실전 ' + (GSK[id] | 0) + '단계 · 교체' : '여기에 넣기') + '</small></button>';
    else if (id) h += '<button class="sks on" data-a="skun" data-v="' + i + '"><b>' + SKILLS[id].n + '</b><em class="num" data-real="' + (GSK[id] | 0) + '">실전 ' + (GSK[id] | 0) + '단계</em><small>누르면 빼기</small></button>';
    else h += '<div class="sks"><b>빈 칸</b><small>아래에서 넣기</small></div>';
  }
  h += '</div></div>';
  const act = skSources(), ids = Object.keys(act);
  h += '<div class="panel"><div class="nm">이번 판에 발동하는 스킬 <span class="num">' + ids.length + '</span></div>';
  if (!ids.length) h += '<div class="cap">아직 없습니다. 희귀 이상 장비, 4개 세트, 2차 전직, 스킬서가 스킬을 줍니다.</div>';
  for (const id of ids) { const lv = GSK[id] | 0; h += '<div class="skl"><b>' + SKILLS[id].n + ' ' + lv + '단계</b><span>' + SKILLS[id].d(lv) + '</span><em>' + act[id].join(' · ') + '</em></div>'; }
  h += '</div>';
  // learned: what is in a slot first (slot order), then by level
  const learned = SK_IDS.filter(function (id) { return MS.skills[id]; }).sort(function (a, b) {
    const ia = MS.skEq.indexOf(a), ib = MS.skEq.indexOf(b);
    return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib) || MS.skills[b].lv - MS.skills[a].lv;
  });
  h += '<div class="panel"><div class="row"><div class="nm">배운 스킬</div><div class="cap num">' + learned.length + ' / ' + SK_IDS.length + '</div></div>';
  if (!learned.length) h += '<div class="cap">스킬서는 정예 6% · 폭군 50% · 황금 고블린 · 상자 · 6웨이브 이후 판 끝에서 나옵니다.</div>';
  for (const id of learned) {
    const S = MS.skills[id], c = skUpCost(S.lv), eq = MS.skEq.indexOf(id) >= 0;
    const okUp = S.lv < SK_MAX && (S.xp | 0) >= c.xp && MS.souls >= c.soul;
    h += '<div class="skl' + (swap === id ? ' sel' : '') + '"><b>' + SKILLS[id].n + ' ' + S.lv + '단계</b><span>' + SKILLS[id].d(S.lv) + '</span><div class="skb">' +
      (eq ? '<span class="cap">장착 중 · ' + (MS.skEq.indexOf(id) + 1) + '번 칸</span>' : '<button class="btn line" data-a="skeq" data-v="' + id + '">넣기</button>') +
      (S.lv < SK_MAX ? '<button class="btn line' + (okUp ? ' can' : '') + '" data-a="skup" data-v="' + id + '">올리기 · 스킬서 ' + (S.xp | 0) + '/' + c.xp + ' · 영혼 ' + fmt(c.soul) + '</button>' : '<span class="cap">최고 단계</span>') + '</div></div>';
  }
  h += '</div>';
  h += '<div class="panel"><div class="row"><div class="nm">스킬 도감</div><div class="cap">누르면 설명과 나오는 곳</div></div><div class="skall">' + SK_IDS.map(function (id) { return '<button class="' + (MS.skills[id] ? 'on' : '') + (HUI.sheet === 'sk' && HUI.skv === id ? ' sel' : '') + '" data-a="skinfo" data-v="' + id + '">' + SKILLS[id].n + '</button>'; }).join('') + '</div></div>';
  return h;
}
function heroClass() {
  cls2Meta();
  let h = '<div class="panel"><div class="nm">전직의 길 · 1 → 4 → 12</div><div class="cap">1차: 숙련 ' + MASTER_NEED + ' · ' + MASTER_MINW + '웨이브부터 · 2차: 1차 뒤 숙련 ' + MASTER2_NEED + ' · ' + MASTER2_MINW + '웨이브부터 (심연 2층부터는 언제든) · 첫 도달마다 강화석 +20</div></div>';
  h += '<div class="ctree"><div class="cnode root"><b>떠돌이</b><small>모든 여정의 시작</small></div>';
  for (const base of ['blademaster', 'warden', 'reaper', 'starseer']) {
    const met = codexHas('cls_' + base);
    h += '<div class="cbr panel" style="--cc:' + CLS_CSS[base] + '"><div class="cnode t1' + (met ? ' met' : '') + '"><b>' + CLASSES[base].title + '</b><small>' + CLS_INFO[base].role + ' · ' + CLASS_LINES[base].join(' · ') + '</small></div>';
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
function heroAction(a, v) {
  // a pending skill swap ends with any other tap
  if (HUI.swap && a !== 'skswap') { HUI.swap = ''; uiDirty(); }
  if (a === 'htab') { HUI.tab = clamp(+v, 0, 3); HUI.sel = 0; HUI.sheet = ''; HUI.enhRes = ''; HUI.fx = null; sfx('tick'); uiDirty(); return true; }
  if (a === 'gsel') { const u = +v || 0; if (!u) return hSheetClose() || true; HUI.sel = u; HUI.sheet = 'item'; HUI.enhRes = ''; HUI.fx = null; sfx('tick'); uiDirty(); return true; }
  if (a === 'gfilt') { HUI.filt = +v; if (HUI.tab === 0) HUI.tab = 1; HUI.sel = 0; HUI.sheet = ''; sfx('tick'); uiDirty(); return true; }
  if (a === 'gsort') { if (HSORT.some(function (s) { return s[0] === v; })) { hui().sort = v; saveMeta(); } sfx('tick'); uiDirty(); return true; }
  if (a === 'gwear') { gearWear(+v); return true; }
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

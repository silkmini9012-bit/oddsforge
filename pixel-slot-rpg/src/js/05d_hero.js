/* ================================================================
   R27: the 영웅 tab — 장비 (7 slots, sets, stats, the gear codex), 가방 (the bag: filter, enhance, lock, dismantle),
   스킬 (4 skill slots, learned skills, what gear / sets / class grant), 전직 (the class tree: 1 → 4 → 12).
   ================================================================ */
SVG.hero = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>';
TABS.push(['hero', '영웅']);   // index 6; shown before 숙적 (tabKeys)
const HUI = { tab: 0, sel: 0, filt: -1, enhRes: '' };
const HTABS = ['장비', '가방', '스킬', '전직'];
function gStatLine(k, v) { const S = GSTAT[k]; return S.n + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + S.u; }
function gItemCell(it, act) {
  const B = gearBase(it), worn = gearWorn(it.u);
  return '<button class="gcell' + (HUI.sel === it.u ? ' sel' : '') + '" style="--gc:' + GRADES[it.g].css + '" data-a="' + (act || 'gsel') + '" data-v="' + it.u + '">' + gearIco(B.sl, it.g, 3) +
    ((it.e | 0) ? '<b class="ge num">+' + it.e + '</b>' : '') + (worn ? '<i class="gw">착용</i>' : '') + (it.lk ? '<i class="gl">잠금</i>' : '') + '</button>';
}
function gDetail(it) {
  const B = gearBase(it), S = GSLOTS[B.s], worn = gearWorn(it.u), n = it.e | 0;
  let h = '<div class="gdet panel" style="--gc:' + GRADES[it.g].css + '"><div class="gdh">' + gearIco(B.sl, it.g, 4) + '<div><div class="gdn" style="color:' + GRADES[it.g].css + '">' + gearName(it) + '</div><div class="cap">' + GRADES[it.g].n + ' ' + S.n + (B.set >= 0 ? ' · ' + GSETS[B.set].n + ' 세트' : '') + ' · 점수 ' + gearScore(it) + '</div></div><button class="gx" data-a="gsel" data-v="0">닫기</button></div>';
  h += '<div class="gst"><div class="mn">' + gStatLine(S.main, gearMain(it)) + '</div>';
  for (const sv of it.s) h += '<div>' + gStatLine(sv[0], sv[1]) + '</div>';
  if (it.k) h += '<div class="gsk">' + SKILLS[it.k].n + ' ' + gearSkLv(it) + '단계 · ' + SKILLS[it.k].d(gearSkLv(it)) + '</div>';
  if (B.set >= 0) { const SS = GSETS[B.set]; h += '<div class="cap">세트 2개: ' + SS.d2 + ' · 4개: ' + SS.d4 + '</div>'; }
  h += '</div>';
  const cur = !worn && MS.eq[it.sl] ? invGet(MS.eq[it.sl]) : null;
  if (cur) h += '<div class="cap">지금 착용: ' + gearName(cur) + ' (점수 ' + gearScore(cur) + ') → ' + (gearScore(it) >= gearScore(cur) ? '<span class="up">더 좋음</span>' : '<span class="dn">더 약함</span>') + '</div>';
  if (n < ENH_MAX) { const c = enhCost(it); h += '<div class="cap">강화 +' + n + ' → +' + (n + 1) + ' · 성공 ' + Math.round(ENH_P[n] * 100) + '%' + (n >= 10 ? ' · 실패하면 1단계 하락' : '') + ' · 강화석 ' + c.stone + ' · 영혼 ' + fmt(c.soul) + '</div>'; }
  if (HUI.enhRes) h += '<div class="gres">' + HUI.enhRes + '</div>';
  h += '<div class="gbt">' + (worn ? '<button class="btn line" data-a="goff" data-v="' + it.sl + '">해제</button>' : '<button class="btn gold" data-a="gwear" data-v="' + it.u + '">착용</button>') +
    '<button class="btn line" data-a="genh" data-v="' + it.u + '"' + (n >= ENH_MAX ? ' disabled' : '') + '>강화</button>' +
    '<button class="btn line" data-a="glock" data-v="' + it.u + '">' + (it.lk ? '잠금 해제' : '잠금') + '</button>' +
    '<button class="btn line" data-a="gdis" data-v="' + it.u + '"' + (worn || it.lk ? ' disabled' : '') + '>분해</button></div></div>';
  return h;
}
function tabHero() {
  gearCalc();
  let h = '<div class="htb">';
  HTABS.forEach(function (n, i) { h += '<button class="' + (HUI.tab === i ? 'on' : '') + '" data-a="htab" data-v="' + i + '">' + n + '</button>'; });
  h += '</div>';
  h += kbubHtml('hero');   // R28
  if (R27.legacy) h += '<div class="panel ef">이 판은 이전 규칙으로 진행 중입니다</div>';
  h += [heroEquip, heroBag, heroSkills, heroClass][HUI.tab]();
  return h;
}
function heroEquip() {
  let h = '<div class="panel hsum"><div class="row"><div class="nm">장착 장비</div><div class="cap">장비 전투력 +' + gearPower() + '% · 강화석 <b class="num">' + fmt(MS.stone) + '</b></div></div><div class="eqg">';
  for (const S of GSLOTS) {
    const it = invGet(MS.eq[S.id]);
    h += '<button class="eqs' + (it && HUI.sel === it.u ? ' sel' : '') + '" style="--gc:' + (it ? GRADES[it.g].css : '#3a3346') + '" data-a="' + (it ? 'gsel' : 'gfilt') + '" data-v="' + (it ? it.u : GSLOT_IDX[S.id]) + '">' +
      (it ? gearIco(S.id, it.g, 3) : '<span class="emp">' + gearIco(S.id, 0, 3) + '</span>') + '<span class="sn">' + S.n + '</span><span class="si">' + (it ? gearBase(it).n.split(' ').pop() + ((it.e | 0) ? ' +' + it.e : '') : '비어 있음') + '</span></button>';
  }
  h += '</div></div>';
  const sel = HUI.sel && invGet(HUI.sel);
  if (sel) h += gDetail(sel);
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
function heroBag() {
  const inv = (MS.inv || []).slice().filter(function (it) { return HUI.filt < 0 || GSLOT_IDX[it.sl] === HUI.filt; });
  inv.sort(function (a, b) { return b.g - a.g || gearScore(b) - gearScore(a); });
  let h = '<div class="panel"><div class="row"><div class="nm">가방 <span class="num">' + (MS.inv || []).length + ' / ' + INV_MAX + '</span></div><div class="cap">강화석 <b class="num">' + fmt(MS.stone) + '</b> · 가득 차면 가장 약한 장비가 녹습니다</div></div><div class="gflt">';
  h += '<button class="' + (HUI.filt < 0 ? 'on' : '') + '" data-a="gfilt" data-v="-1">전체</button>';
  GSLOTS.forEach(function (S, i) { h += '<button class="' + (HUI.filt === i ? 'on' : '') + '" data-a="gfilt" data-v="' + i + '">' + S.n + '</button>'; });
  h += '</div></div>';
  const sel = HUI.sel && invGet(HUI.sel);
  if (sel) h += gDetail(sel);
  h += '<div class="ggrid">' + (inv.length ? inv.map(function (it) { return gItemCell(it); }).join('') : '<div class="cap">비어 있습니다</div>') + '</div>';
  h += '<div class="two"><button class="btn line" data-a="gdislow" data-v="1">일반·고급 모두 분해</button><button class="btn line" data-a="gdislow" data-v="2">희귀까지 분해</button></div>';
  return h;
}
function heroSkills() {
  skMeta(); gearCalc();
  let h = '<div class="panel"><div class="row"><div class="nm">스킬 칸</div><div class="cap">스킬서로 배우고 칸에 넣으면 판마다 저절로 발동</div></div><div class="skq">';
  for (let i = 0; i < SK_SLOT_N; i++) {
    const id = MS.skEq[i], open = skSlotOpen(i);
    if (!open) h += '<div class="sks lock"><b>잠김</b><small>' + SK_UNLOCK[i].d + '</small></div>';
    else if (id) h += '<button class="sks on" data-a="skun" data-v="' + i + '"><b>' + SKILLS[id].n + ' ' + MS.skills[id].lv + '</b><small>누르면 빼기</small></button>';
    else h += '<div class="sks"><b>빈 칸</b><small>아래에서 넣기</small></div>';
  }
  h += '</div></div>';
  const act = skSources(), ids = Object.keys(act);
  h += '<div class="panel"><div class="nm">이번 판에 발동하는 스킬 <span class="num">' + ids.length + '</span></div>';
  if (!ids.length) h += '<div class="cap">아직 없습니다. 희귀 이상 장비, 4개 세트, 2차 전직, 스킬서가 스킬을 줍니다.</div>';
  for (const id of ids) { const lv = Math.min(SK_TOP, act[id].reduce(function (s, x) { return s + (+x.split(' ').pop()); }, 0)); h += '<div class="skl"><b>' + SKILLS[id].n + ' ' + lv + '단계</b><span>' + SKILLS[id].d(lv) + '</span><em>' + act[id].join(' · ') + '</em></div>'; }
  h += '</div>';
  const learned = SK_IDS.filter(function (id) { return MS.skills[id]; });
  h += '<div class="panel"><div class="row"><div class="nm">배운 스킬</div><div class="cap num">' + learned.length + ' / ' + SK_IDS.length + '</div></div>';
  if (!learned.length) h += '<div class="cap">스킬서는 정예 6% · 폭군 50% · 황금 고블린 · 상자 · 6웨이브 이후 판 끝에서 나옵니다.</div>';
  for (const id of learned) {
    const S = MS.skills[id], c = skUpCost(S.lv), eq = MS.skEq.indexOf(id) >= 0;
    h += '<div class="skl"><b>' + SKILLS[id].n + ' ' + S.lv + '단계</b><span>' + SKILLS[id].d(S.lv) + '</span><div class="skb">' +
      (eq ? '<span class="cap">장착 중</span>' : '<button class="btn line" data-a="skeq" data-v="' + id + '">넣기</button>') +
      (S.lv < SK_MAX ? '<button class="btn line" data-a="skup" data-v="' + id + '">올리기 · 스킬서 ' + (S.xp | 0) + '/' + c.xp + ' · 영혼 ' + fmt(c.soul) + '</button>' : '<span class="cap">최고 단계</span>') + '</div></div>';
  }
  h += '</div>';
  h += '<div class="panel"><div class="nm">스킬 도감</div><div class="skall">' + SK_IDS.map(function (id) { return '<span class="' + (MS.skills[id] ? 'on' : '') + '">' + SKILLS[id].n + '</span>'; }).join('') + '</div></div>';
  return h;
}
function heroClass() {
  cls2Meta();
  let h = '<div class="panel"><div class="nm">전직의 길 · 1 → 4 → 12</div><div class="cap">1차: 숙련 ' + MASTER_NEED + ' · ' + MASTER_MINW + '웨이브부터 · 2차: 1차 뒤 숙련 ' + MASTER2_NEED + ' · ' + MASTER2_MINW + '웨이브부터 (심연 2층부터는 언제든) · 첫 도달마다 강화석 +20</div></div>';
  h += '<div class="ctree"><div class="cnode root"><b>떠돌이</b><small>모든 여정의 시작</small></div>';
  for (const base of ['blademaster', 'warden', 'reaper', 'starseer']) {
    const met = codexHas('cls_' + base);
    h += '<div class="cbr panel" style="--cc:' + CLS_CSS[base] + '"><div class="cnode t1' + (met ? ' met' : '') + '"><b>' + CLASSES[base].title + '</b><small>' + CLS_INFO[base].role + ' · ' + CLASS_LINES[base].join(' · ') + '</small></div><div class="c3">';
    for (const D of CLS2[base]) {
      const n = MS.cls2[D.id] | 0;
      h += '<div class="cnode t2' + (n ? ' met' : '') + '" style="--cc:' + D.css + '"><b>' + D.n + '</b><small>' + D.tag + '</small><small>' + cls2Rows(D.id).map(function (r) { return r[0] + ' ' + r[1]; }).join(' · ') + '</small><small class="sk">' + SKILLS[D.sk].n + ' 4단계</small><em>' + (n ? n + '번 도달' : '미도달') + '</em></div>';
    }
    h += '</div></div>';
  }
  h += '</div>';
  return h;
}
// actions of the tab (called first by uiAction)
function heroAction(a, v) {
  if (a === 'htab') { HUI.tab = clamp(+v, 0, 3); HUI.sel = 0; HUI.enhRes = ''; sfx('tick'); uiDirty(); return true; }
  if (a === 'gsel') { HUI.sel = +v || 0; HUI.enhRes = ''; sfx('tick'); uiDirty(); return true; }
  if (a === 'gfilt') { HUI.filt = +v; if (HUI.tab === 0) HUI.tab = 1; HUI.sel = 0; sfx('tick'); uiDirty(); return true; }
  if (a === 'gwear') { gearWear(+v); return true; }
  if (a === 'goff') { gearTakeOff(v); return true; }
  if (a === 'genh') { const r = gearEnhance(+v); HUI.enhRes = r === 'ok' ? '<span class="up">성공</span>' : r === 'fail' ? '<span class="dn">실패 · 단계 유지</span>' : r === 'down' ? '<span class="dn">실패 · 1단계 하락</span>' : ''; uiDirty(); return true; }
  if (a === 'glock') { gearLock(+v); return true; }
  if (a === 'gdis') { if (gearDismantle(+v)) HUI.sel = 0; return true; }
  if (a === 'gdislow') { gearDismantleLow(+v); HUI.sel = 0; return true; }
  if (a === 'skeq') { skEquip(v); return true; }
  if (a === 'skun') { skUnequip(+v); return true; }
  if (a === 'skup') { skLevelUp(v); return true; }
  return false;
}

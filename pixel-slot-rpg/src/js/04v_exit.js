/* ================================================================
   R25: the exit screen — the same for a fall and a return.
   오늘 n번째 판 · a one-line title made only of this run's facts · 심연 n층 · m웨이브 ·
   one calm line · two equal buttons [다음 판] [여기까지] (same size, same style; only the words differ).
   Today = dayIndex() (the daily reset the game already uses). Saved: MS.today = { d, n, lose } (new, additive).
   ================================================================ */
const KN_CARD = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const KN_CNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const KN_ORD = ['', '첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const EXIT_CALM = '여기서 멈춰도 좋은 지점입니다 · 기록은 그대로 남습니다';
function todayRec() {
  const d = dayIndex();
  if (!MS.today || MS.today.d !== d) MS.today = { d: d, n: 0, lose: 0 };
  return MS.today;
}
// the title: the first template whose fact is true (every template is a plain fact of this run)
function curseOf(n) { return /저주$/.test(n) ? n : n + '의 저주'; }   // R26: '겁 없는 발' -> '겁 없는 발의 저주', '탐욕의 저주' stays
function exitTitle(f) {
  if (f.curse && f.curse.flipped) return curseOf(f.curse.n) + '를 뒤집은 판';   // R26 (a)
  if (f.win && f.lose >= 1) return f.lose <= 9 ? KN_CNT[f.lose] + ' 번 쓰러지고 ' + KN_ORD[f.lose + 1] + ' 번째에 귀환한 판' : f.lose + '번 쓰러지고 ' + (f.lose + 1) + '번째에 귀환한 판';
  if (f.newRec) return '최고 기록을 세운 판';
  if (f.boss >= 1) return f.boss <= 10 ? '폭군 ' + KN_CARD[f.boss] + josaObj(KN_CARD[f.boss]) + ' 넘긴 판' : '폭군 ' + f.boss + '기를 넘긴 판';
  if (f.mythic) return '신화 융합을 이룬 판';
  if (f.triples >= 3) return '트리플을 ' + f.triples + '번 터뜨린 판';
  if (f.curse) return curseOf(f.curse.n) + '를 안고 ' + (f.win ? '귀환한 판' : '멈춘 판');   // R26 (g)
  return '심연 ' + f.depth + '층에서 ' + (f.win ? '귀환한 판' : '멈춘 판');
}
function josaObj(w) { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 ? '을' : '를'; }
// called once per finished run (bankRun): counts today's run and writes the facts down
function exitNote(extracted, newRec) {
  const T = todayRec();
  T.n++;
  const f = {
    win: !!extracted, newRec: !!newRec, lose: extracted ? T.lose : 0,
    boss: Math.max(0, (G.depth || 1) - 1) + (extracted ? 1 : 0),
    mythic: G.mythic >= 0, triples: G.stats.triples | 0, depth: G.depth || 1, wave: waveNo(),
    curse: G.curse ? { id: G.curse.id, n: G.curse.n, flipped: !!G.curse.flipped } : null,   // R26
  };
  if (extracted) T.lose = 0; else T.lose++;
  G.exitI = { n: T.n, title: exitTitle(f), depth: f.depth, wave: f.wave, f: f };
  return G.exitI;
}
function exitBlock() {
  const X = G.exitI;
  let h = '<div class="exit">';
  if (X) {
    h += '<div class="ln"><span>오늘</span><b class="num">' + X.n + '번째 판</b></div>';
    h += '<div class="exl"><div class="cap">마지막 판</div><div class="ext">' + X.title + '</div><div class="exs num">심연 ' + X.depth + '층 · ' + X.wave + '웨이브</div>' + (X.f.curse ? '<div class="exs exk">이번 판의 저주 · ' + X.f.curse.n + '</div>' : '') + (gearRunLine() ? '<div class="exs exk">' + gearRunLine() + '</div>' : '') + '</div>';   // R27: what the run left in the bag
  }
  h += '<div class="exc2">' + EXIT_CALM + '</div>';
  h += '<div class="btns exb2"><button class="btn exb" data-a="again">다음 판</button><button class="btn exb" data-a="toforge">여기까지</button></div></div>';
  return h;
}

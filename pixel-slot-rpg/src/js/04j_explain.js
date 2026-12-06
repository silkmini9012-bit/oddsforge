/* ================================================================
   R10-1: first-time explanation cards + glossary.
   The first time anything new shows up (a term, an enemy kind, an object, a slot result), the battle stops and one
   card says what it is and what to do: title + 2 short lines + [알겠어요]. Each card once per save (MS.expl).
   Cards wait while the tutorial runs or another card is open. Everything is in the pause menu glossary.
   ================================================================ */
const EXPLS = {
  intro:   { ico: 'icon_star',  t: '운명의 주조장', a: '끝없이 몰려오는 적을 쓰러뜨리며 얼마나 깊이 내려가는지 겨룹니다. 12웨이브마다 폭군이 나오고, 잡으면 다음 층입니다.', b: '영웅은 가까운 적을 저절로 공격하지만 약합니다. 진짜 힘은 화면 아래 슬롯입니다.', btn: '시작하기' },
  reels:   { ico: 'icon_star',  t: '슬롯 읽는 법', a: '그림 하나 = 기술 하나. 같은 그림 2개면 짝(더 강한 기술), 3개면 트리플(필살기)!', b: '방금 무엇이 나갔는지는 슬롯 바로 위에 한 줄로 적힙니다.', btn: '해 볼게요' },
  spin:    { ico: 'icon_star',  t: '슬롯 = 나의 필살기', a: '게이지가 차면 아래 [돌리기]가 빛납니다. 누르세요.', b: '나온 그림 하나하나가 전장에서 기술로 터집니다.' },
  pair:    { ico: 'icon_star',  t: '짝 · 같은 그림 2개', a: '두 칸이 합쳐져 더 강한 기술 하나가 됩니다.', b: '나머지 한 칸은 따로 자기 기술을 씁니다.' },
  triple:  { ico: 'icon_star',  t: '트리플 · 같은 그림 3개', a: '화면 전체 필살기입니다. 확률은 슬롯 위 막대에 보입니다.', b: '트리플마다 숙련이 크게 차고, 가득 차면 전직합니다.' },
  sword:   { ico: 'icon_atk',   t: '검', a: '가까운 적에게 칼날이 떨어집니다.', b: '단계가 오를수록 칼날이 늘어납니다(1단계 1개 → 5단계 5개). 트리플: 칼날 폭풍' },
  shield:  { ico: 'icon_shield',   t: '방패', a: '보호막(파란 체력)을 얻고 주변을 밀쳐 냅니다.', b: '트리플: 3초 무적 + 모든 적 기절' },
  skull:   { ico: 'icon_kills', t: '해골', a: '해골 병사가 나와 대신 싸웁니다.', b: '트리플: 해골 군단 + 체력 회복' },
  star:    { ico: 'icon_star',  t: '별 = 다음 한 방 강화', a: '별이 나오면 다음 슬롯 한 번의 위력이 오릅니다.', b: '슬롯 위에 "다음 슬롯 위력 ×1.5"처럼 표시됩니다.' },
  coin:    { ico: 'icon_gold',  t: '금화', a: '금화를 얻고 주변 전리품을 끌어당깁니다.', b: '트리플: 잭팟(금화 비 + 상자)' },
  blank:   { ico: 'icon_fate',   t: '공백 = 운명 적립', a: '꽝 대신 슬롯 위 운명 칸(▮)이 하나 찹니다.', b: '5칸이 차면 다음 슬롯이 트리플로 확정됩니다.' },
  fever:   { ico: 'icon_star',  t: '피버', a: '몇 초 동안 슬롯이 공짜로, 빠르게 계속 돌아갑니다. 별 문양 단계가 높을수록 깁니다.', b: '별 트리플로 시작됩니다.' },
  goldv:   { ico: 'icon_gold',  t: '황금 변종', a: '금빛으로 반짝이는 적. 체력이 3배입니다.', b: '쓰러뜨리면 코어(이번 판 강화 부품)를 떨어뜨립니다.' },
  voidv:   { ico: 'icon_kills', t: '공허 변종', a: '보랏빛 적. 가까이 있으면 2초마다 파동으로 때립니다.', b: '쓰러뜨리면 도박석을 떨어뜨립니다.' },
  goblin:  { ico: 'icon_gold',  t: '황금 고블린', a: '보물을 든 고블린이 도망 다닙니다. 화면 끝 노란 화살표를 따라가세요.', b: '10초 안에 잡으면 상자와 금화. 놓치면 사라집니다.' },
  elite:   { ico: 'icon_kills', t: '정예', a: '크고 강한 적입니다. 슬롯 짝이나 트리플로 노리세요.', b: '쓰러뜨리면 오라(이번 판 동안 계속 도는 공격)를 줍니다.' },
  nemesis: { ico: 'icon_kills', t: '숙적', a: '너를 쓰러뜨린 적이 이름을 얻고 돌아왔습니다. 네가 즐겨 쓰던 공격에 내성이 있습니다.', b: '다른 방식으로 싸워 쓰러뜨리면 주조장에서 각인을 하나 고릅니다.' },
  joint:   { ico: 'icon_star',  t: '합동 신호', a: '등불지기가 적 무리에 노란 고리를 치고 "지금!"을 외치면, 고리 안으로 대쉬하세요.', b: '합동 일격이 터지고 유대가 쌓입니다. 유대가 깊을수록 신호가 길고 셉니다.' },
  perfect: { ico: 'icon_atk',   t: '간발 회피', a: '적의 공격이 닿기 직전에 대쉬하면 "간발!" 시간이 느려지고 다음 휘두르기가 강타가 됩니다.', b: '연속 대쉬로는 안 됩니다. 빨갛게 기를 모으는 적을 노려 보세요.' },
  combo:   { ico: 'icon_star',  t: '문양 조합', a: '세 그림이 모두 다르면 이름 붙은 조합이 덤으로 터집니다. 모두 10가지.', b: '조합의 세기는 세 문양 중 가장 낮은 단계를 따릅니다. 도감에서 모은 조합을 볼 수 있습니다.' },
  symlv:   { ico: 'icon_star',  t: '문양 단계', a: '릴 조각을 주우면 그 그림의 문양이 한 단계 오릅니다. 1단계는 약하지만 5단계면 화면을 쓸어 버립니다.', b: '릴 위에 단계가 보입니다. 주조장 [문양 연마]로 최고 단계를 올립니다.' },
  boss:    { ico: 'icon_kills', t: '폭군', a: '층마다 마지막 방의 보스. 화면 위에 체력 막대가 생깁니다.', b: '오래 끌면 격노해서 강해집니다. 트리플을 아껴 두세요.' },
  loot:    { ico: 'icon_gem',   t: '전리품 등급', a: '일반 < 고급 < 희귀 < 영웅 < 전설 < 신화', b: '빛기둥이 높을수록 좋은 것. 걸어가면 주워집니다.' },
  gamble:  { ico: 'icon_gem',   t: '도박석', a: '줍는 순간 운을 시험합니다.', b: '당첨: 코어 또는 슬롯 2번 · 꽝: 체력 -15' },
  core:    { ico: 'icon_gem',   t: '코어', a: '이번 판 동안 영웅을 강화하는 부품입니다.', b: '공격·치명타·속도 등. 판이 끝나면 사라집니다.' },
  wave:    { ico: 'icon_kills', t: '웨이브', a: '화면 위 "남은 적"을 모두 쓰러뜨리면 웨이브 클리어.', b: '12웨이브마다 폭군이 나오고, 잡으면 다음 층으로 내려갑니다.' },
  altar:   { ico: 'icon_heart', t: '피의 제단', a: '체력 25%를 바치면 70% 확률로 3웨이브 동안 슬롯 피해 2배(30%는 체력만 잃음).', b: '금화를 걸 수도 있습니다: 50% 두 배 · 50% 모두 잃음. 버튼을 눌러야만 바칩니다.' },
  stele:   { ico: 'icon_gem',   t: '고대 비석', a: '옆에 2초 서 있으면 해독됩니다.', b: '영혼과 도감 조각을 줍니다.' },
  chest:   { ico: 'icon_gold',  t: '봉인된 보물상자', a: '건드리면 수호자 3마리가 깨어납니다.', b: '모두 쓰러뜨리면 상자가 열립니다. 영웅 등급 이상이 나올 확률 30%.' },
  smith:   { ico: 'icon_mom',   t: '떠돌이 대장장이', a: '광석 50으로 이번 판 유물 1개를 삽니다(3개 중 선택).', b: '유물은 이번 판이 끝나면 사라집니다.' },
  torch:   { ico: 'icon_star',  t: '횃불 퍼즐', a: '횃불 3개를 20초 안에 모두 밝히면 운명이 갈립니다.', b: '비밀 포탈 50% · 매복(이기면 상자) 30% · 저주+유물 20%' },
  fountain:{ ico: 'icon_heart', t: '버프 샘', a: '밟으면 한 번만 효과가 납니다.', b: '체력이 70% 미만이면 30% 회복, 아니면 8초 공격 +25%.' },
  path:    { ico: 'icon_star',  t: '길이 열렸다', a: '방의 적을 모두 쓰러뜨리면 문이 열립니다. 서두를 필요는 없습니다.', b: '초록 화살표를 따라 다음 방에 들어가면 다음 웨이브가 시작됩니다.' },
  fork:    { ico: 'icon_star',  t: '갈림길', a: '문 위 벽에 그 방의 보상과 위험이 적혀 있습니다. 가고 싶은 문으로 걸어 들어가면 됩니다.', b: '한쪽 문을 지나면 다른 쪽은 닫힙니다.' },
  strike:  { ico: 'icon_atk',   t: '대쉬 강타', a: '대쉬 자체가 강타입니다. 지나가는 적을 베고, 끝에서 앞을 한 번 더 벱니다.', b: '적을 향해 대쉬하세요. 연달아 대쉬하면 강타가 없습니다.' },
  curse_fearless: { ico: 'icon_mom', t: '저주 · 겁 없는 발', a: '이번 판 동안 대시에 무적 시간이 없습니다. 대시는 그대로 적을 베지만, 대시 중에 맞으면 그대로 맞습니다.', b: '판마다 저주가 하나 붙습니다. 판이 끝나면 사라집니다.' },   // R26: the rule only
  curse_greed:    { ico: 'icon_mom', t: '저주 · 탐욕의 저주', a: '금화를 얻을 때마다 최대 체력의 0.4%를 잃습니다. 체력 30% 아래로는 떨어지지 않습니다. 금화는 50% 더 얻습니다.', b: '판마다 저주가 하나 붙습니다. 판이 끝나면 사라집니다.' },
  curse_overhand: { ico: 'icon_mom', t: '저주 · 과한 손', a: '이번 판에는 스핀을 1개까지만 모을 수 있습니다. 게이지는 60% 빨리 찹니다.', b: '판마다 저주가 하나 붙습니다. 판이 끝나면 사라집니다.' },
  comp:    { ico: 'icon_star',  t: '등불지기 (동료)', a: '함께 싸우는 동료입니다. 정예를 도발해 끌고 가고, 다음 방을 미리 정찰합니다.', b: '위험할 때는 질문을 던집니다. 버튼으로 답하면 그대로 전투에 반영됩니다.' },
};
const EXPL_ORDER = ['wave', 'path', 'fork', 'spin', 'reels', 'pair', 'triple', 'sword', 'shield', 'skull', 'star', 'coin', 'blank', 'symlv', 'combo', 'perfect', 'joint', 'fever', 'loot', 'core', 'gamble', 'goldv', 'voidv', 'goblin', 'elite', 'nemesis', 'boss', 'strike', 'comp', 'altar', 'stele', 'chest', 'smith', 'torch', 'fountain', 'curse_fearless', 'curse_greed', 'curse_overhand'];
const EXPL = { cur: null, q: [], t: 0, n: 0 };
const EXPL_AUTO = 9;          // a card closes by itself after 9 s (real time)
function explSeen(id) { return !!(MS.expl && MS.expl[id]); }
// returns true when the card is new (shown now or queued), false when it was already seen
function explain(id) {
  if (!EXPLS[id] || explSeen(id)) return false;
  if (!MS.expl) MS.expl = {};
  MS.expl[id] = 1; saveMeta();
  if (G.daily || MS.explOff) return false;
  if (EXPL.cur === id || EXPL.q.indexOf(id) >= 0) return true;
  EXPL.q.push(id);
  explPump();
  return true;
}
function explMark(id) { if (!EXPLS[id] || explSeen(id)) return; if (!MS.expl) MS.expl = {}; MS.expl[id] = 1; saveMeta(); }
function explCanShow() { return G.state === ST_RUN && !TUT.on && !G.paused && !TF.on && H.st !== H_DEAD; }
function explPump() {
  if (EXPL.cur || !EXPL.q.length || !explCanShow()) return;
  EXPL.cur = EXPL.q.shift(); EXPL.t = 0; EXPL.n++;
  input.stickId = -1; input.kx = input.ky = 0;   // the finger that was steering lets go
  sfx('card');
}
function explForce(id) { explMark(id); if (EXPL.cur) EXPL.q.unshift(id); else { EXPL.cur = id; EXPL.t = 0; EXPL.n++; input.stickId = -1; input.kx = input.ky = 0; } }
function explClose() { if (!EXPL.cur) return; EXPL.cur = null; EXPL.t = 0; explPump(); }
function explLimit() { return EXPL.cur && EXPLS[EXPL.cur].btn ? 30 : EXPL_AUTO; }
function explFrame(dms) { if (EXPL.cur) { EXPL.t += dms / 1000; if (EXPL.t >= explLimit()) explClose(); } else explPump(); }
function explReset() { EXPL.cur = null; EXPL.q.length = 0; }

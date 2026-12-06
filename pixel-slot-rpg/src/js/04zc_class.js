/* ================================================================
   R27: the second class change — 4 first classes × 3 branches = 12 final classes.
   After the first change (검성 / 수호자 / 사신 / 성수) 숙련 fills again (MASTER2_NEED) and, from wave 10 (or any wave
   below floor 1), the room's end offers that class's three branches. H.cls stays the first class (its powers stay);
   H.sub is the branch: its own stats and its own skill (level 4) on top.
   MS.cls2 records which branches you have reached (the 전직 tab shows the whole tree).
   ================================================================ */
const CLS2 = {
  blademaster: [
    { id: 'swordfiend', n: '검귀', tag: '치명 일격', why: '치명타가 터질 때마다 적이 사라진다', st: { crit: 8, critD: 35 }, sk: 'critdmg', css: '#ff4d6d' },
    { id: 'swordking', n: '검황', tag: '무거운 참격', why: '느리지만 한 번에 크게 · 주변을 밀어낸다', st: { atk: 14, aspd: -6 }, sk: 'shockwave', css: '#ff9f43' },
    { id: 'galeblade', n: '질풍검사', tag: '대시가 곧 공격', why: '쉬지 않고 달리며 벤다', st: { dash: 45, spd: 10 }, sk: 'dashblade', css: '#ffd166' },
  ],
  warden: [
    { id: 'paladin', n: '성기사', tag: '치유의 방패', why: '버티는 동안 체력이 저절로 찬다', st: { hpP: 12 }, sk: 'regen', css: '#ffe8a3' },
    { id: 'bulwark', n: '철벽', tag: '움직이는 성채', why: '맞을수록 적이 다친다', st: { dr: 10 }, sk: 'thorns', css: '#4aa8ff' },
    { id: 'judge', n: '심판자', tag: '반격의 기절', why: '맞는 순간 주변의 시간이 멈춘다', st: { atk: 8, boss: 12 }, sk: 'timewarp', css: '#9fd3ff' },
  ],
  reaper: [
    { id: 'vampire', n: '흡혈귀', tag: '피의 갈증', why: '처치마다 크게 회복한다', st: { vamp: 2 }, sk: 'vampire', css: '#e0475b' },
    { id: 'plague', n: '역병술사', tag: '독 장막', why: '곁에 오는 적은 녹아내린다', st: { hpP: 6 }, sk: 'poisonaura', css: '#6ff2b0' },
    { id: 'lich', n: '망령군주', tag: '해골 군단', why: '웨이브마다 해골 병사를 부른다', st: { slot: 10 }, sk: 'minion', css: '#b8f5c9' },
  ],
  starseer: [
    { id: 'archmage', n: '대마법사', tag: '별똥별', why: '멀리 있는 적에게 별이 떨어진다', st: { atk: 6 }, sk: 'starfall', css: '#c49bff' },
    { id: 'chrono', n: '시간술사', tag: '서리와 정지', why: '적을 느리게 하고 멈춰 세운다', st: { spd: 8 }, sk: 'frost', css: '#8ee6ff' },
    { id: 'astro', n: '점성술사', tag: '운명의 별자리', why: '슬롯이 더 자주 · 더 세게 돈다', st: { gauge: 15, slot: 10 }, sk: 'spinpow', css: '#ffb3f0' },
  ],
};
const CLS2_BY = {};
for (const k in CLS2) CLS2[k].forEach(function (c) { c.base = k; CLS2_BY[c.id] = c; });
const CLS2_IDS = Object.keys(CLS2_BY);   // 12
let MASTER2_NEED = 220, MASTER2_MINW = 10;
const CLS2_FIRST_STONE = 20;   // stones for reaching a branch the first time
function cls2Meta() { if (!MS.cls2 || typeof MS.cls2 !== 'object') MS.cls2 = {}; }
function cls2Reset() { H.sub = ''; G.master2 = 0; G.cls2Pend = false; G.master2Full = false; }
function cls2Def() { return H.sub ? CLS2_BY[H.sub] : null; }
function cls2Calc() {
  const D = typeof H !== 'undefined' && H.sub ? CLS2_BY[H.sub] : null; if (!D) return;
  for (const k in D.st) GS[k] += D.st[k];
  skGrant(D.sk, 4);
}
function master2Add(k) {
  if (!gearOn() || !H.evolved || H.sub || G.daily || !CLS2[H.cls]) return;
  G.master2 = Math.min(MASTER2_NEED, (G.master2 || 0) + MASTER_PTS[k]);
  if (!G.cls2Pend && !G.master2Full && G.master2 >= MASTER2_NEED && (waveNo() >= MASTER2_MINW || (G.depth || 1) >= 2)) {
    G.cls2Pend = true; G.master2Full = true; toast('숙련 가득 · 방을 비우면 2차 전직', 'y', 'icon_star', 2, 2.4);
    sayKey('cls2_ready', null, 'cheer');   // R28
  }
}
function master2Pct() { return Math.floor((G.master2 || 0) / MASTER2_NEED * 100); }
// opens the choice (the same screen as the first change, three cards)
function cls2Open() {
  if (!H.evolved || H.sub || CLS.on || !CLS2[H.cls]) return false;
  CLS.tier = 2; CLS.opts = CLS2[H.cls].map(function (c) { return c.id; });
  CLS.rec = H.hp / H.mhp < 0.5 ? (H.cls === 'warden' ? 1 : H.cls === 'reaper' ? 0 : 0) : 0;
  msgHoldForCards();   // R27-5: the wave clear waits behind the cards
  CLS.on = true; CLS.t = 0; G.state = ST_CLASS;
  input.stickId = -1; input.kx = input.ky = 0;
  sfx('card');
  return true;
}
function cls2Pick(id, auto) {
  const D = CLS2_BY[id]; if (!D) return false;
  CLS.on = false; CLS.tier = 1; CLS.picked = id; G.state = ST_RUN;
  H.sub = id; G.stats.cls2Pick = id; G.stats.cls2Auto = !!auto;
  cls2Meta(); const first = !MS.cls2[id]; MS.cls2[id] = (MS.cls2[id] | 0) + 1;
  if (first) MS.stone = (MS.stone | 0) + CLS2_FIRST_STONE;
  codexAdd('cls2_' + id, D.n);
  const ratio = H.hp / H.mhp; gearCalc(); H.mhp = heroMaxHpBase(H.cls); H.hp = Math.max(1, Math.round(H.mhp * Math.max(ratio, 0.6)));
  banner('2차 전직 · ' + D.n, 'y', D.tag + ' · ' + SKILLS[D.sk].n + ' 4단계' + (first ? ' · 첫 도달 강화석 +' + CLS2_FIRST_STONE : ''), 'w', 1.8, 'icon_star', 3);
  sfx('evolve'); flash(C.YL, 0.2);
  ring(H.x, H.y - 7, 4, 60, 0.5, C.YL, 0);
  H.iT = Math.max(H.iT, 1);
  sayKey('cls2_' + id, { m: D.n }, 'wow');   // R28: the branch, then (first time) the stones a moment later
  if (first) voxLater('cls2_first', { n: CLS2_FIRST_STONE }, 'joy', 8, 3);
  saveMeta();
  return true;
}
function cls2Title() { const D = cls2Def(); return D ? D.n : CLASSES[H.cls].title; }
function cls2Rows(id) {
  const D = CLS2_BY[id], o = [];
  for (const k in D.st) o.push([GSTAT[k].n, (D.st[k] > 0 ? '+' : '') + D.st[k] + GSTAT[k].u]);
  return o;
}

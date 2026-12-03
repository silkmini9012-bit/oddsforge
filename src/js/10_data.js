/* ODDSFORGE — data & balance tables. Every number here is mirrored in DESIGN.md. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const D = (OF.D = {});

  D.PALETTE = {
    ink: '#0B0A0F', gold: '#C9A227', ember: '#FF6B2C', jade: '#35E0A1', violet: '#7A5CFF', paper: '#F2E8D5',
    blood: '#C2263B', deep: '#15121C',
  };

  D.FINAL_STAGE = 20;
  D.BOSS_STAGES = { 5: 'dokkaebi', 10: 'gumiho', 15: 'bride', 20: 'imugi' };
  D.AWAKEN_STAGES = [5, 10, 15];
  D.RELIC_DRAFT_STAGES = [1, 3, 7, 12, 17];

  /* ---------------- Player ---------------- */
  D.PLAYER = {
    hp: 100, atk: 10, r: 15, atkInterval: 0.24, crit: 0.08, critMult: 1.8,
    moveSpeed: 900, dashDist: 150, dashTime: 0.14, dashCd: 0.85, dashIframe: 0.32, hurtIframe: 0.55,
    minY: 420, maxY: 680, minX: 26, maxX: 364, startY: 608, standOff: 22,
    chargeLv1: 0.32, chargeLv2: 0.85, ultMax: 100,
    gaugeMax: 100, gaugeHit: 2.4, gaugeKill: 7, gaugeHurt: 10, gaugeHeavy: 6,
    berserkAt: 0.2, berserkMul: 1.4,
  };

  /* Battle-field layout (logical px, H=844). Enemies live in 0.18H–0.55H, hero at 0.72H. */
  D.LAYOUT = {
    enemyTop: Math.round(844 * 0.18), enemyBottom: Math.round(844 * 0.55), heroY: Math.round(844 * 0.72),
    spawnY0: 244, spawnY1: 292, hoverY0: 250, hoverY1: 336, enemyMinY: 238, bossHoverY: 352, bossBarBottom: 194,
    maxAlive: 4, maxAliveStage1: 3, emerge: 0.45,
  };
  /* Battle sprite heights (CSS px). Hero 165–185, foes 85–120 (elite 130), bosses 230–270. */
  D.SPRITE_H = {
    hero: [165, 172, 178, 185],
    foe: { grunt: 92, paper: 96, lantern: 112, monk: 116, crow: 104, archer: 108, hound: 88, effigy: 106, illusion: 118, ledger: 86 },
    elite: 130, eliteMax: 150,
    boss: { dokkaebi: 246, gumiho: 258, bride: 250, imugi: 268 },
  };
  /** Width/height of each hero form's battle sprite, idle or attack pose (form 0 wears the 1st-awakening body). */
  D.HERO_ASPECT = [445 / 520, 445 / 520, 335 / 520, 371 / 520]; // the wider of idle / attack pose (hb_N, hb_N_atk)
  /**
   * Movement box for the hero so the WHOLE sprite stays on the 390×844 screen:
   * x ∈ [halfW+8, W−halfW−8]; head below the HUD (y 124), feet above the bottom controls (y 724).
   */
  D.heroBounds = function (form) {
    const f = Math.max(0, Math.min(3, form | 0));
    const h = D.SPRITE_H.hero[f] || 172, half = (h * D.HERO_ASPECT[f]) / 2;
    return { minX: Math.ceil(half + 8), maxX: Math.floor(390 - half - 8), minY: Math.max(D.PLAYER.minY, Math.ceil(124 + h * 0.7)), maxY: Math.min(D.PLAYER.maxY, Math.floor(724 - h * 0.3)), half };
  };
  /** Width/height of the foe cut-outs (fb_01..08, by foe `no`); bosses/illusion use ~0.7. */
  /** 운명의 계약 — offered right after setting out (each run); picking the same card again stacks. icon = reused relic seal. */
  D.CONTRACTS = [
    { id: 'po', mark: '破', name: '파쇄의 계약', icon: 'vajra', key: 'atk', base: 0.12, per: 0.04, fmt: (v) => '피해 +' + Math.round(v * 100) + '%' },
    { id: 'su', mark: '守', name: '수호의 계약', icon: 'ginseng', key: 'hp', base: 0.15, per: 0.05, fmt: (v) => '최대 체력 +' + Math.round(v * 100) + '%' },
    { id: 'un', mark: '運', name: '행운의 계약', icon: 'chilseong', key: 'gauge', base: 35, per: 12, fmt: (v) => '시작 운기 +' + Math.round(v) + '%' },
  ];
  /** Persistent contract rank (meta.contractRank): each pick +1, max 3. Lv1 = base, each further level +per. */
  D.CONTRACT_MAX = 3;
  D.contractVal = function (C, lv) { return C.base + C.per * (Math.max(1, Math.min(D.CONTRACT_MAX, lv | 0)) - 1); };
  D.contractDesc = function (C, lv) { return C.fmt(D.contractVal(C, lv)); };
  D.CONTRACT_TIME = 6;
  /** Extra melee reach for the hero (and tap arc) matching the sprite body guard spacing. */
  D.GUARD_REACH = 36;
  D.FOE_ASPECT = [0.6, 0.603, 0.773, 0.44, 0.643, 0.853, 0.517, 1.34, 0.45];
  D.HERO_IDLE_ASPECT = [347 / 520, 347 / 520, 335 / 520, 351 / 520];
  /** Displayed sprite width (CSS px) of an enemy. */
  D.spriteW = function (e) {
    const F = e && D.FOES[e.type];
    const asp = e && e.boss ? 0.7 : F && F.no ? (D.FOE_ASPECT[F.no] || 0.6) : 0.7;
    return D.spriteH(e) * asp;
  };
  D.spriteH = function (e) {
    const SH = D.SPRITE_H;
    if (!e) return 100;
    if (e.boss) return SH.boss[e.bossId] || 250;
    const base = SH.foe[e.type] || 100;
    const M = e.mut ? D.MUTATIONS[e.mut] : null;
    let h = e.elite && D.FOES[e.type] && D.FOES[e.type].elite ? SH.elite : base;
    if (M) h *= M.size;
    return Math.min(SH.eliteMax, h);
  };

  /* Forms: 0 base, 1/2/3 awakenings. mult is cumulative attack multiplier. */
  D.FORMS = [
    { id: 0, name: '떠돌이 검객', title: '단월', role: '근접 연격', atkMul: 1.0, hpAdd: 0,
      color: '#F2E8D5', glow: '#C9A227', accent: '#FF6B2C',
      tap: { kind: 'arc', range: 98, half: 1.25, mults: [1, 1, 1.5] },
      heavy: { lv1: 3.4, lv2: 7.5, crack: 4.0, crackW: 70, wave: 3.2, waveR: 220 },
      ult: { name: '일섬(一閃)', mult: 14 },
      skills: ['연격', '강타', '일섬'] },
    { id: 1, name: '귀검사', title: '도깨비검 단월', role: '근접 광역', atkMul: 1.55, hpAdd: 30,
      color: '#BFFFE6', glow: '#35E0A1', accent: '#FF6B2C',
      tap: { kind: 'arc', range: 128, half: 1.45, mults: [1.1, 1.1, 1.7], wave: 0.65, waveRange: 290 },
      heavy: { lv1: 4.0, lv2: 8.5, crack: 5.0, crackW: 112, wave: 3.8, waveR: 260 },
      ult: { name: '만귀참(萬鬼斬)', mult: 2.6, hits: 10 },
      skills: ['귀검파', '지맥 균열', '만귀참'] },
    { id: 2, name: '염화 신장', title: '불의 장수 단월', role: '원거리 폭딜', atkMul: 1.55 * 1.42, hpAdd: 50,
      color: '#FFD9B8', glow: '#FF6B2C', accent: '#7A5CFF',
      tap: { kind: 'bolt', count: 3, spread: 0.16, speed: 980, mult: 0.62, mults: [1, 1, 1.35] },
      heavy: { lv1: 1.1, lv1Count: 7, lv2: 11, beamW: 64, wave: 2.8, waveR: 200 },
      ult: { name: '천화우(天火雨)', mult: 2.2, hits: 42 },
      skills: ['화염 삼연참', '염주 화주', '천화우'] },
    { id: 3, name: '만신', title: '신령의 만신 단월', role: '소환·지속딜', atkMul: 1.55 * 1.42 * 1.32, hpAdd: 80,
      color: '#FFE7B0', glow: '#C9A227', accent: '#7A5CFF',
      tap: { kind: 'bell', radius: 132, mult: 0.85, spirit: 1.0, mults: [1, 1, 1.4] },
      spirits: { count: 3, interval: 0.55, mult: 0.38 },
      heavy: { lv1: 3.6, lv2: 2.1, zoneR: 165, zoneT: 3.0, zoneTick: 0.25, wave: 3.0, waveR: 230 },
      ult: { name: '신장강림(神將降臨)', mult: 3.2, hits: 6 },
      skills: ['방울 진동', '굿판 결계', '신장강림'] },
  ];

  /* ---------------- Slot ---------------- */
  D.SYMBOLS = [
    { id: 'sword', name: '검', glyph: '劍', color: '#E8C25A', w: 1.0,
      three: '공격력 +40% (20초) · 영구 공격 +3%', two: '공격력 +15% (12초)' },
    { id: 'eye', name: '눈', glyph: '眼', color: '#35E0A1', w: 1.0,
      three: '치명타 +50% · 치명타 폭발 (14초)', two: '치명타 +20% (10초)' },
    { id: 'moon', name: '달', glyph: '月', color: '#F2E8D5', w: 1.0,
      three: '체력 40% 회복 + 재생', two: '체력 15% 회복' },
    { id: 'charm', name: '부적', glyph: '符', color: '#FF6B2C', w: 1.0,
      three: '필살 게이지 가득 + 운기 50%', two: '필살 게이지 +40%' },
    { id: 'skull', name: '해골', glyph: '骨', color: '#B9B2C9', w: 0.8,
      three: '저승 거래: 체력 25% 지불, 화면의 적 전멸급 피해', two: '저주: 적 가속, 골드 +60% (8초)' },
    { id: 'bell', name: '종', glyph: '鐘', color: '#C9A227', w: 1.0,
      three: '정화의 종: 전원 기절 3초 · 방패/저주 해제', two: '적 기절 1초' },
    { id: 'fire', name: '불', glyph: '火', color: '#FF6B2C', w: 1.0,
      three: '화염 폭풍: 전체 화상 폭발', two: '공격에 화상 부여 (10초)' },
    { id: 'water', name: '물', glyph: '水', color: '#5BB8FF', w: 1.0,
      three: '해일: 적 밀어내기 · 둔화 · 피해', two: '적 둔화 25% (6초)' },
  ];
  D.SLOT = {
    baseJackpot: 0.10, basePair: 0.44, pityStep: 0.035, riftJackpot: 0.32, riftPair: 0.08,
    luckStep: 0.015, maxJackpot: 0.72,
    rerollBase: 0.26, rerollBell: 0.12, rerollRift: 0.25, rerollMax: 0.9,
    rerollHpCost: 0.12, rerollGoldBase: 18, rerollGoldStep: 12,
    reelStops: [0.55, 0.85, 1.15], rerollSpin: 0.6, promptTimeout: 6,
    feverTime: 10, feverAtkSpd: 1.6, feverDmg: 1.8, noneRefill: 30, noneGold: 4,
  };

  /* ---------------- Enemies ---------------- */
  // hp/dmg are stage-1 values; scaled by D.scale(s).
  D.FOES = {
    grunt: { no: 1, name: '꼬마 도깨비', hp: 24, dmg: 8, speed: 58, r: 17, gold: 2, ai: 'melee', range: 22, windup: 0.55,
      desc: '녹슨 칼을 든 꼬마 도깨비. 무리를 지어 몰려온다.', color: '#C9A227' },
    paper: { no: 2, name: '지귀(紙鬼)', hp: 12, dmg: 11, speed: 120, r: 14, gold: 2, ai: 'kamikaze',
      desc: '부적 종이에 깃든 원혼. 지그재그로 날아와 닿으면 터진다.', color: '#F2E8D5' },
    lantern: { no: 3, name: '등롱귀', hp: 85, dmg: 0, speed: 26, r: 21, gold: 8, ai: 'lantern', fuse: 8.5, blast: 0.32,
      elite: true, desc: '심지가 다 타면 대폭발. 시한 안에 화력으로 끊어라.', color: '#FF6B2C' },
    monk: { no: 4, name: '파계승', hp: 70, dmg: 13, speed: 34, r: 21, gold: 6, ai: 'melee', range: 26, windup: 0.8,
      shield: 1, elite: true, desc: '염주 결계: 평타 피해 90% 감소. 강타로 결계를 부숴라.', color: '#C9A227' },
    crow: { no: 5, name: '까마귀 떼', hp: 46, dmg: 9, speed: 48, r: 19, gold: 3, ai: 'melee', range: 24, windup: 0.6,
      split: 2, desc: '베면 흩어져 둘로 갈라진다. 광역으로 쓸어라.', color: '#7A5CFF' },
    archer: { no: 6, name: '도깨비 궁수', hp: 22, dmg: 9, speed: 50, r: 17, gold: 3, ai: 'ranged', fire: 2.4, shot: 235,
      desc: '뒤에서 화살을 쏜다. 다가가서 베거나 강타의 균열로 닿아라.', color: '#FF6B2C' },
    hound: { no: 7, name: '혈견', hp: 54, dmg: 10, speed: 52, r: 18, gold: 7, ai: 'melee', range: 24, windup: 0.6,
      reflect: true, elite: true, desc: '가시털이 붉게 빛날 때 때리면 콤보만큼 반사된다. 강타로 꺾어라.', color: '#C2263B' },
    effigy: { no: 8, name: '저주 짚인형', hp: 58, dmg: 9, speed: 40, r: 18, gold: 7, ai: 'caster', fire: 3.0, shot: 170,
      curse: true, elite: true, desc: '살아있는 동안 슬롯을 봉인한다. 가장 먼저 태워라.', color: '#35E0A1' },
  };
  D.FOE_ORDER = ['grunt', 'paper', 'lantern', 'monk', 'crow', 'archer', 'hound', 'effigy'];

  D.BOSSES = {
    dokkaebi: { no: 1, name: '도깨비 대왕', title: '금강방망이의 주인', hp: 1950, dmg: 15, r: 46, gold: 80, soul: 15,
      desc: '내려찍기와 금강 방패. 방패는 강타 2회로만 깨진다.', color: '#FF6B2C' },
    gumiho: { no: 2, name: '구미호', title: '천년 여우', hp: 4700, dmg: 20, r: 40, gold: 120, soul: 25,
      desc: '여우불 탄막과 분신. 분신은 광역으로 걷어내라.', color: '#F2E8D5' },
    bride: { no: 3, name: '원귀 신부', title: '혼례를 못 치른 한', hp: 11000, dmg: 32, r: 42, gold: 170, soul: 35,
      desc: '슬롯을 봉인하는 혼서(婚書). 혼서 두 장을 찢으면 봉인이 풀린다.', color: '#C2263B' },
    imugi: { no: 4, name: '먹 이무기', title: '승천을 꿈꾸는 먹룡', hp: 21000, dmg: 38, r: 52, gold: 260, soul: 60,
      desc: '역린 방패와 승천 시한. 시한 안에 쓰러뜨려라.', color: '#35E0A1' },
  };

  D.MUTATIONS = {
    gold: { name: '황금 변이', color: '#FFD45A', hp: 1.4, dmg: 1.0, speed: 1.0, gold: 3, soul: 3, size: 1.1,
      desc: '보상 3배' },
    rage: { name: '광폭 변이', color: '#FF3B2C', hp: 1.2, dmg: 2.0, speed: 1.45, gold: 2, soul: 2, size: 1.05,
      desc: '공격 2배 · 빠름' },
    glass: { name: '유리 변이', color: '#B8F4FF', hp: 0.8, dmg: 1.0, speed: 1.0, gold: 2, soul: 2, size: 1.0, revive: 1,
      desc: '1회 부활' },
    giant: { name: '거대 변이', color: '#9B7BFF', hp: 2.6, dmg: 1.5, speed: 0.75, gold: 2.5, soul: 3, size: 1.55,
      desc: '거대 · 강인함' },
  };
  D.MUT_CHANCE = 0.05;
  D.RIFT_CHANCE = 0.03;

  /** Stage scaling (hp, dmg, count). s>=1 */
  D.scale = function (s) {
    s = Math.max(1, OF.U.fin(s, 1));
    const k = s - 1;
    return {
      hp: 1 + 0.25 * k + 0.03 * k * k,
      dmg: 1 + 0.09 * k,
      count: Math.round(6 + k * 0.42),
    };
  };
  D.bossScale = function (s) {
    return 1 + 0.0 * s; // boss hp listed per boss already includes stage
  };

  /** Stage composition. Returns {boss, pool:[[type,weight]], count, elites, theme} */
  D.stagePlan = function (s) {
    const boss = D.BOSS_STAGES[s] || null;
    const theme = D.themeOf(s);
    if (boss) return { boss, pool: [], count: 0, elites: [], theme };
    const pool = [['grunt', 5], ['paper', 2.5]];
    if (s >= 2) pool.push(['archer', 2.2]);
    if (s >= 3) pool.push(['crow', 2]);
    const elites = [];
    if (s === 2) elites.push('monk');
    else if (s === 3) elites.push('monk');
    else if (s === 4) elites.push('effigy');
    else if (s === 6) elites.push('hound');
    else if (s === 7) elites.push('lantern');
    else if (s >= 8) {
      const ep = ['monk', 'effigy', 'hound', 'lantern'];
      const n = s >= 16 ? 3 : s >= 11 ? 2 : 2;
      for (let i = 0; i < n; i++) elites.push(ep[(s * 3 + i * 5) % ep.length]);
    }
    return { boss: null, pool, count: D.scale(s).count, elites, theme };
  };

  /* ---------------- Relics ---------------- */
  // stat keys: atk, hp, crit, critDmg, aspd, heavy, gold, dr, move, dashCd, jackpot, reroll, gauge, burnOnHit
  // base (銀) values; 金 ×1.6, 紅 ×2.4 on every positive number
  D.RELICS = [
    { id: 'vajra', fam: 'sal', name: '금강저', desc: '강타 피해 +28%', mod: { heavy: 0.28 }, tier: 0 },
    { id: 'claw', fam: 'sal', name: '범의 발톱', desc: '평타 피해 +13%', mod: { tapDmg: 0.13 }, tier: 0 },
    { id: 'ginseng', fam: 'su', name: '백년 산삼', desc: '최대 체력 +16%', mod: { hp: 0.16 }, tier: 0 },
    { id: 'haetae', fam: 'su', name: '해태 비늘', desc: '받는 피해 -9%', mod: { dr: 0.09 }, tier: 0 },
    { id: 'coins', fam: 'un', name: '엽전 꾸러미', desc: '골드 획득 +30%', mod: { gold: 0.3 }, tier: 0 },
    { id: 'bellcharm', fam: 'un', name: '무당 방울', desc: '재도전 성공률 +7%p', mod: { reroll: 0.07 }, tier: 0 },
    { id: 'twin', fam: 'sal', name: '쌍룡 팔찌', desc: '공격 속도 +12%', mod: { aspd: 0.12 }, tier: 0 },
    { id: 'stone', fam: 'sal', name: '서낭 돌', desc: '치명타 확률 +7%p', mod: { crit: 0.07 }, tier: 0 },
    { id: 'hairpin', fam: 'sal', name: '흑요 비녀', desc: '치명타 피해 +36%', mod: { critDmg: 0.36 }, tier: 0 },
    { id: 'fan', fam: 'su', name: '바람 부채', desc: '대시 재사용 -25%, 대시 경로 피해', mod: { dashCd: 0.25 }, flag: 'dashHit', tier: 0 },
    { id: 'fox', fam: 'un', name: '여우 구슬', desc: '처치 시 6% 확률 운기 +15', flag: 'foxBead', tier: 0 },
    { id: 'tree', fam: 'su', name: '신목 가지', desc: '스테이지 클리어마다 체력 6% 회복', flag: 'treeHeal', tier: 0 },
    { id: 'chilseong', fam: 'sal', name: '칠성검', desc: '콤보 10마다 벼락 낙뢰 (공격력 370%)', flag: 'thunder', tier: 1 },
    { id: 'brazier', fam: 'sal', name: '화로', desc: '평타에 화상 부여 (3초간 공격력 50%)', flag: 'burnOnHit', tier: 1 },
    { id: 'drum', fam: 'su', name: '용고(龍鼓)', desc: '강타 충격파 범위 +30%', mod: { heavyR: 0.3 }, tier: 1 },
    { id: 'thread', fam: 'un', name: '오방색 실', desc: '잭팟 확률 +3%p', mod: { jackpot: 0.03 }, tier: 1 },
    { id: 'club', fam: 'un', name: '도깨비 방망이', desc: '처치 시 3.7% 확률 금화 폭발 (+20골드)', flag: 'goldBurst', tier: 2 },
    { id: 'moonjar', fam: 'su', name: '달항아리', desc: '달 심볼 효과 2배 · 회복 시 운기 +10', flag: 'moonJar', tier: 2 },
    { id: 'samjok', fam: 'un', name: '삼족오 깃털', desc: '필살 게이지 획득 +25%', mod: { ult: 0.25 }, tier: 2 },
    // cursed
    { id: 'bloodpact', name: '피의 계약', desc: '공격력 +42% · 최대 체력 -30%', mod: { atk: 0.42, hp: -0.3 }, cursed: true, tier: 1 },
    { id: 'brokencharm', name: '깨진 부적', desc: '잭팟 +10.5%p · 해골 심볼 2배 출현', mod: { jackpot: 0.105 }, flag: 'skullUp', cursed: true, tier: 2 },
    { id: 'yeokrin', name: '역린', desc: '버서커 임계 40% · 버서커 피해 2배 · 받는 피해 +25%', flag: 'yeokrin', mod: { dr: -0.25 }, cursed: true, tier: 2 },
    { id: 'hungry', name: '아귀의 입', desc: '공격력 +21% · 회복 불가 · 처치마다 체력 1.5% 흡수', mod: { atk: 0.21 }, flag: 'hungry', cursed: true, tier: 3 },
    { id: 'hellcoin', name: '저승 동전', desc: '골드 +70% · 받는 피해 +20%', mod: { gold: 0.7, dr: -0.2 }, cursed: true, tier: 3 },
  ];
  /** Grade is rolled per drop; numeric effects scale by mult (curse downsides never scale). */
  D.GRADES = [
    { id: 'silver', name: '은', han: '銀', mult: 1.0, color: '#C9D1DA' },
    { id: 'gold', name: '금', han: '金', mult: 1.6, color: '#FFD45A' },
    { id: 'hong', name: '홍', han: '紅', mult: 2.4, color: '#FF3B4A' },
  ];
  D.GRADE_W = { base: [65, 27, 8], risky: [50, 35, 15], shop: [48, 36, 16] };
  /** Families: 3 relics of one family complete its set (cursed relics belong to none). */
  D.FAMILIES = [
    { id: 'sal', mark: '殺', name: '살(殺)', color: '#FF6B4C', desc: '공격력 +25% · 처치 시 0.4초 광폭' },
    { id: 'su', mark: '守', name: '수(守)', color: '#35E0A1', desc: '받는 피해 -15% · 정화마다 최대 체력 12% 회복' },
    { id: 'un', mark: '運', name: '운(運)', color: '#FFD45A', desc: '잭팟 +12%p · 관문마다 무료 재굴림 1회' },
  ];
  D.SET_N = 3;
  D.RELIC_BY_ID = {};
  D.RELICS.forEach((r) => (D.RELIC_BY_ID[r.id] = r));

  /* ---------------- Meta ---------------- */
  D.META_UPG = [
    { id: 'atk', name: '공격력', unit: '+6%', per: 0.06, max: 10, base: 12, growth: 1.38 },
    { id: 'hp', name: '체력', unit: '+8%', per: 0.08, max: 10, base: 10, growth: 1.38 },
    { id: 'luck', name: '슬롯 확률', unit: '잭팟 +1.5%p', per: 1, max: 8, base: 18, growth: 1.45 },
    { id: 'reroll', name: '재도전 횟수', unit: '+1회', per: 1, max: 3, base: 35, growth: 2.0 },
    { id: 'gauge', name: '운기 획득', unit: '+8%', per: 0.08, max: 8, base: 14, growth: 1.42 },
  ];
  D.metaCost = function (id, lv) {
    const u = D.META_UPG.find((x) => x.id === id);
    if (!u || lv >= u.max) return Infinity;
    return Math.round(u.base * Math.pow(u.growth, lv));
  };

  // Unlocks: relic tiers / features opened by progress. Shown as "다음 판 해금".
  D.UNLOCKS = [
    { id: 'tier1', need: { runs: 1 }, text: '유물 4종 해금 (칠성검·화로·용고·오방색 실 / 저주: 피의 계약)', tier: 1 },
    { id: 'tier2', need: { stage: 6 }, text: '유물 5종 해금 (도깨비 방망이·달항아리·삼족오 깃털 / 저주: 깨진 부적·역린)', tier: 2 },
    { id: 'tier3', need: { stage: 11 }, text: '저주 유물 2종 해금 (아귀의 입·저승 동전)', tier: 3 },
    { id: 'mutx', need: { stage: 16 }, text: '변이 확률 5% → 7% (보상 증가)', mut: 0.07 },
  ];
  D.unlockNeedText = function (u) {
    if (u.need.runs) return '첫 판을 마치면';
    if (u.need.stage) return '스테이지 ' + u.need.stage + ' 도달 시';
    return '';
  };

  D.ACHIEVEMENTS = [
    { id: 'awaken1', name: '첫 각성', desc: '1차 각성에 도달' },
    { id: 'combo100', name: '백련참', desc: '한 판에 100 콤보' },
    { id: 'clutch', name: '벼랑 끝 잭팟', desc: '체력 20% 이하에서 잭팟' },
    { id: 'rift', name: '황금 균열', desc: '황금 균열 스테이지 발견' },
    { id: 'clear', name: '이무기 퇴치', desc: '20스테이지 이무기 처치' },
  ];

  D.COMBO_TIERS = [
    { at: 10, name: '연(連)', dmg: 0.1, aspd: 0, color: '#35E0A1' },
    { at: 25, name: '난(亂)', dmg: 0.2, aspd: 0.1, color: '#7A5CFF' },
    { at: 50, name: '폭(暴)', dmg: 0.35, aspd: 0.15, color: '#FF6B2C' },
    { at: 100, name: '천(天)', dmg: 0.5, aspd: 0.2, color: '#FFD45A' },
  ];
  D.comboTier = function (c) {
    let t = -1;
    for (let i = 0; i < D.COMBO_TIERS.length; i++) if (c >= D.COMBO_TIERS[i].at) t = i;
    return t;
  };
  D.COMBO_TIMEOUT = 2.6;

  /** Five journey themes, 4 stages each (1–4, 5–8, 9–12, 13–16, 17–20). Drawn procedurally in Art.theme. */
  D.THEMES = [
    { id: 'ink', name: '먹빛 산', sky: ['#1a1418', '#3a2c2a', '#7a5a40'], accent: '#FF6B2C', fog: '#cdb9a8', part: 'ash', sil: 'ridge', paint: 'bg_1' },
    { id: 'temple', name: '폐사찰', sky: ['#0a140a', '#1a3a1c', '#3a6a28'], accent: '#E8A040', fog: '#d8c49a', part: 'smoke', sil: 'temple', paint: 'bg_2' },
    { id: 'snow', name: '눈 고갯길', sky: ['#1a2436', '#3e5478', '#94acd2'], accent: '#BFE6FF', fog: '#e8f2ff', part: 'snow', sil: 'pine', paint: 'bg_1' },
    { id: 'ferry', name: '나루', sky: ['#08201a', '#16543e', '#3a9a72'], accent: '#5FE0C8', fog: '#bfe8e0', part: 'mist', sil: 'ferry', paint: 'bg_1' },
    { id: 'imugi', name: '이무기 못', sky: ['#0b0814', '#291945', '#4d286a'], accent: '#8974e7', fog: '#c0b2f1', part: 'mist', sil: 'bones', paint: 'bg_3' },
  ];
  D.themeOf = function (s) { return Math.max(0, Math.min(D.THEMES.length - 1, Math.floor((s - 1) / 4))); };
})(typeof globalThis !== 'undefined' ? globalThis : window);

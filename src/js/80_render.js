/* ODDSFORGE — renderer: world, FX, HUD, slot reels, cut-ins. Logical space 390x844. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D, A = OF.Art;
  const PAL = D.PALETTE;
  const W = U.W, H = U.H;
  const FONT = '"Black Han Sans","Do Hyeon","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  const FONT_B = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif';
  const hexA = A.hexA;

  const R = (OF.Render = {
    cv: null, g: null, scale: 1, dpr: 1,
    parts: [], texts: [], rings: [], lines: [], banners: [], cut: null, flash: null,
    shakeM: 0, shakeX: 0, shakeY: 0, trail: [], decal: null, decalG: null, decalFade: 0,
    comboPop: 0, comboShown: 0, time: 0, heroCv: null, hintT: 0, hints: true, bgTheme: 0, bgFrom: null, bgFade: 0,
    slotAnim: { reelPos: [0, 0, 0], stopped: [true, true, true], shown: [null, null, null], bounce: [0, 0, 0] },
    titleMode: false, bossIntro: null, reduced: false, maxParts: 520,
  });

  R.init = function (cv) {
    R.cv = cv;
    R.g = cv.getContext('2d', { alpha: false });
    R.decal = A.canvas(W, H);
    R.decalG = R.decal.getContext('2d');
  };

  R.resize = function (cssW, cssH) {
    R.dpr = Math.min(2.5, G.devicePixelRatio || 1);
    R.scale = cssW / W;
    R.cv.width = Math.round(cssW * R.dpr);
    R.cv.height = Math.round(cssH * R.dpr);
    const hs = 220 * R.scale * R.dpr;
    R.heroCv = A.canvas(hs, hs);
  };

  /* ------------------------------------------------------------ FX spawning */
  function part(o) {
    if (R.parts.length >= R.maxParts) R.parts.shift();
    o.t = 0;
    o.max = o.max || 0.6;
    R.parts.push(o);
  }
  function burst(x, y, n, col, sp, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = U.rand() * Math.PI * 2, s = (0.3 + U.rand() * 0.7) * sp;
      part({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), size: (o.size || 3) * (0.5 + U.rand()), color: col,
        max: (o.life || 0.5) * (0.6 + U.rand() * 0.6), drag: o.drag || 3, gy: o.gy || 0, kind: o.kind || 'spark', add: o.add !== false, rot: U.rand() * 6 });
    }
  }
  function ink(x, y, r) {
    const g = R.decalG;
    g.save();
    g.fillStyle = 'rgba(8,6,12,0.55)';
    for (let i = 0; i < 7; i++) {
      const a = U.rand() * 6.28, d = U.rand() * r;
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, r * (0.15 + U.rand() * 0.35), 0, 7); g.fill();
    }
    g.restore();
  }
  function text(x, y, s, col, size, o) {
    if (R.texts.length > 60) R.texts.shift();
    R.texts.push(Object.assign({ x: x + (U.rand() - 0.5) * 14, y, s, col, size, t: 0, max: 0.8, vy: -60 }, o || {}));
  }
  function ring(x, y, r0, r1, col, dur, w) { R.rings.push({ x, y, r0, r1, col, t: 0, dur, w: w || 4 }); }
  function banner(txt, sub, col, dur, o) { R.banners.push(Object.assign({ txt, sub, col: col || PAL.gold, t: 0, dur: dur || 1.4 }, o || {})); }
  R.banner = banner;
  function flash(col, a) { R.flash = { col, a: Math.max(R.flash ? R.flash.a : 0, a) }; }
  function shake(m) { R.shakeM = Math.min(26, Math.max(R.shakeM, m)); }

  const SYM_NAME = {};
  D.SYMBOLS.forEach((s) => (SYM_NAME[s.id] = s));

  /** Consume one sim event for visuals. */
  R.onEvent = function (e, sim) {
    const p = sim.p;
    switch (e.type) {
      case 'hit': {
        const big = e.kind === 'heavy' || e.kind === 'ult';
        const col = e.crit ? '#FFD45A' : big ? '#FF8A4C' : '#F2E8D5';
        text(e.x, e.y - 6, U.fmt(e.dmg), col, e.crit ? 24 : big ? 22 : 15, { crit: e.crit, big });
        burst(e.x, e.y, e.crit ? 10 : big ? 12 : 5, e.crit ? '#FFD45A' : D.FORMS[p.form].glow, e.crit ? 260 : 180, { life: 0.35, size: 2.5 });
        if (e.crit) { burst(e.x, e.y, 6, '#ffffff', 340, { life: 0.25, size: 2 }); ring(e.x, e.y, 6, 40, '#FFD45A', 0.25, 3); }
        if (big) ring(e.x, e.y, 10, 54, '#FF8A4C', 0.3, 4);
        break;
      }
      case 'swing': break;
      case 'kill':
        ink(e.x, e.y + 10, (e.r || 16) * 1.6);
        burst(e.x, e.y, e.boss ? 60 : e.elite ? 26 : 14, e.mut ? D.MUTATIONS[e.mut].color : '#2a1f3a', e.boss ? 360 : 200, { life: 0.8, size: 4, kind: 'ink', add: false, drag: 2.5 });
        burst(e.x, e.y, e.elite ? 16 : 7, PAL.gold, 220, { life: 0.7, size: 2.2, kind: 'leaf', gy: 120, drag: 2 });
        if (e.gold && !e.silent) text(e.x + 10, e.y + 6, '+' + e.gold, '#E8C25A', 12, { vy: -40, max: 0.7, coin: true });
        if (e.mut === 'gold') { burst(e.x, e.y, 30, '#FFD45A', 300, { life: 1.0, size: 3, kind: 'leaf', gy: 160 }); text(e.x, e.y - 30, '황금 변이 ×3', '#FFD45A', 16, { max: 1.2 }); }
        break;
      case 'split': burst(e.x, e.y, 12, PAL.violet, 200, { life: 0.5 }); break;
      case 'heavy': {
        const col = D.FORMS[p.form].glow;
        shake(e.lv === 2 ? 14 : 7);
        ring(e.x, e.y, 20, e.lv === 2 ? e.r : 150, col, e.lv === 2 ? 0.45 : 0.3, e.lv === 2 ? 10 : 6);
        if (e.lv === 2) {
          ring(e.x, e.y, 10, e.r * 0.7, '#ffffff', 0.3, 4);
          flash(col, 0.35);
          if (e.crackW) R.lines.push({ kind: 'crack', x: e.x, y: e.y, w: e.crackW, t: 0, dur: 0.7, col, seed: U.rand() * 1000 });
          if (e.beamW) R.lines.push({ kind: 'beam', x: e.x, y: e.y, w: e.beamW, t: 0, dur: 0.5, col });
          burst(e.x, e.y, 40, col, 420, { life: 0.6, size: 3.5 });
          burst(e.x, e.y + 10, 24, '#3a2a20', 260, { life: 0.7, size: 4, kind: 'ink', add: false, up: 80, gy: 300 });
          text(e.x, e.y - 60, e.form === 3 ? '굿판 결계!' : e.form === 2 ? '염주 화주!' : '강타!', '#FFFFFF', 22, { max: 0.7, vy: -30, big: true });
        } else burst(e.x, e.y - 20, 18, col, 260, { life: 0.4 });
        OF.Audio.play(e.lv === 2 ? 'heavy' : 'heavy1');
        break;
      }
      case 'chargeLv': ring(e.x, e.y, 40, 14, e.lv === 2 ? '#FFD45A' : D.FORMS[p.form].glow, 0.25, 3); OF.Audio.play('charge', { lv: e.lv }); break;
      case 'dash': for (let i = 0; i < 8; i++) part({ x: e.x, y: e.y + 10, vx: -e.dx * 120 + (U.rand() - 0.5) * 60, vy: -e.dy * 120 + (U.rand() - 0.5) * 60, size: 5, color: 'rgba(242,232,213,0.5)', max: 0.35, drag: 4, kind: 'puff', add: false }); OF.Audio.play('dash'); break;
      case 'playerHit':
        shake(e.dmg > 20 ? 14 : 7); flash('#C2263B', 0.32);
        text(e.x, e.y - 30, '-' + U.fmt(e.dmg), '#FF4A5A', 18, { vy: -50 });
        burst(e.x, e.y, 12, '#C2263B', 220, { life: 0.4, add: false });
        OF.Audio.play('hurt');
        break;
      case 'reflect': text(e.x, e.y - 24, '반사!', '#FF4A5A', 14, { max: 0.6 }); ring(e.x, e.y, 10, 36, '#FF3B2C', 0.2, 3); break;
      case 'mirrorBreak': burst(e.x, e.y, 22, '#FFB0B0', 300, { life: 0.6, kind: 'shard' }); text(e.x, e.y - 34, '가시털 꺾임!', '#FFD45A', 16, { max: 0.9 }); shake(6); OF.Audio.play('shield'); break;
      case 'blocked': text(e.x, e.y - 30, '막힘 — 강타!', '#C9A227', 13, { max: 0.6, vy: -30 }); ring(e.x, e.y, e.boss ? 60 : 26, e.boss ? 66 : 32, '#C9A227', 0.2, 3); OF.Audio.play('block'); break;
      case 'immune': text(e.x, e.y - 30, '분신을 먼저!', '#F2E8D5', 13, { max: 0.6 }); break;
      case 'shieldCrack': ring(e.x, e.y, 20, 80, PAL.gold, 0.3, 5); burst(e.x, e.y, 18, PAL.gold, 300, { kind: 'shard', life: 0.6 }); OF.Audio.play('shield'); text(e.x, e.y - 50, '결계 균열!', '#FFD45A', 16, { max: 0.8 }); break;
      case 'shieldBreak': ring(e.x, e.y, 20, 110, '#FFD45A', 0.4, 6); burst(e.x, e.y, 34, '#FFD45A', 380, { kind: 'shard', life: 0.8 }); flash('#FFD45A', 0.25); shake(10); OF.Audio.play('shield'); text(e.x, e.y - 50, '결계 파쇄!', '#FFFFFF', 20, { max: 1.0, big: true }); break;
      case 'explode': burst(e.x, e.y, 22, '#F2E8D5', 260, { life: 0.5 }); ring(e.x, e.y, 10, 50, '#FF6B2C', 0.3, 5); OF.Audio.play('explode'); break;
      case 'bombBlast': burst(e.x, e.y, 60, '#FF6B2C', 500, { life: 0.9, size: 5 }); ring(e.x, e.y, 20, 420, '#FF6B2C', 0.6, 14); flash('#FF6B2C', 0.6); OF.Audio.play('explode'); banner('등롱 대폭발', '시한 안에 끊어라', '#FF6B2C', 1.2, { small: true }); break;
      case 'zoneBlast':
        if (e.kind === 'circle') { ring(e.x, e.y, 10, e.r * 1.2, '#FF6B2C', 0.35, 8); burst(e.x, e.y, 26, '#5a3a20', 300, { kind: 'ink', add: false, life: 0.6, size: 5, gy: 200, up: 60 }); }
        else R.lines.push({ kind: e.kind === 'hline' ? 'slashH' : 'slashV', x: e.x, y: e.y, w: e.w, h: e.h, t: 0, dur: 0.35, col: '#FF6B2C' });
        OF.Audio.play('heavy1');
        break;
      case 'mutant': text(e.x, Math.max(e.y, 140), D.MUTATIONS[e.mut].name + '!', D.MUTATIONS[e.mut].color, 15, { max: 1.4, vy: -20 }); break;
      case 'elite': banner(D.FOES[e.foe].name + ' 출현', D.FOES[e.foe].desc, D.FOES[e.foe].color, 2.0, { small: true, foe: e.foe }); break;
      case 'revive': burst(e.x, e.y, 20, '#B8F4FF', 260, { kind: 'shard', life: 0.6 }); text(e.x, e.y - 30, '유리 변이 부활', '#B8F4FF', 14); break;
      case 'comboTier': {
        const T = D.COMBO_TIERS[e.tier];
        banner(T.at + ' 연격 · ' + T.name, '피해 +' + Math.round(T.dmg * 100) + '%' + (T.aspd ? ' · 공속 +' + Math.round(T.aspd * 100) + '%' : ''), T.color, 1.1, { small: true, tier: true });
        flash(T.color, 0.18); OF.Audio.play('tier', { tier: e.tier });
        break;
      }
      case 'thunder': R.lines.push({ kind: 'bolt', x: e.x, y: e.y, t: 0, dur: 0.3, col: '#BFE8FF', seed: U.rand() * 99 }); flash('#BFE8FF', 0.2); burst(e.x, e.y, 16, '#BFE8FF', 300); break;
      case 'critBurst': ring(e.x, e.y, 8, 62, PAL.jade, 0.25, 4); break;
      case 'critKill': text(e.x, e.y - 40, '치명!', '#FFD45A', 20, { max: 0.6 }); break;
      case 'heal': text(e.x, e.y - 40, '+' + U.fmt(e.amount), PAL.jade, 15); burst(e.x, e.y, 10, PAL.jade, 120, { up: 60, life: 0.7 }); break;
      case 'payHp': text(e.x, e.y - 40, '피 -' + U.fmt(e.amount), '#FF4A5A', 15); break;
      case 'stageStart': {
        const th = D.THEMES[e.theme];
        if (R.bgTheme !== e.theme) { R.bgFrom = R.bgTheme; R.bgFade = 1; R.bgTheme = e.theme; }
        if (e.boss) break;
        banner('제 ' + e.stage + ' 관문', th.name + (e.risky ? ' · 위험한 길' : ''), e.risky ? '#FF3B2C' : PAL.gold, 1.3);
        if (e.rift) { banner('황금 균열!', '잭팟 확률 급상승 · 모든 심볼이 금빛', '#FFD45A', 2.2); flash('#FFD45A', 0.4); }
        OF.Audio.play('gong');
        break;
      }
      case 'stageClear': banner(e.boss ? '토벌 완료' : '정화 완료', null, PAL.jade, 1.0); burst(W / 2, 400, 30, PAL.gold, 260, { kind: 'leaf', gy: 100, life: 1.2 }); break;
      case 'bossIntro': R.cut = { kind: 'boss', id: e.id, name: e.name, title: e.title, t: 0, dur: 2.2 }; OF.Audio.play('boss'); shake(10); break;
      case 'bossShield': banner('금강 결계', '강타 ' + e.n + '회로 부숴라! (결계 중 회복)', PAL.gold, 1.8, { small: true }); break;
      case 'bossAct': if (e.act === 'illusion') banner('여우 분신', '분신을 모두 베어야 본체에 피해', '#F2E8D5', 1.8, { small: true }); break;
      case 'channel': banner('매혹의 춤', '5초 안에 큰 피해로 끊어라!', '#FF6B2C', 1.6, { small: true }); break;
      case 'channelBroken': banner('매혹 차단!', null, PAL.jade, 1.0, { small: true }); break;
      case 'charm': flash('#FF6B9C', 0.5); break;
      case 'ledger': banner('혼서(婚書) 두 장', '찢으면 슬롯 봉인 해제', '#C2263B', 1.8, { small: true }); break;
      case 'sealBroken': banner('봉인 해제', '9초간 슬롯이 돈다', PAL.jade, 1.4, { small: true }); break;
      case 'ascendStart': banner('승천 시한', e.t + '초 안에 쓰러뜨려라!', PAL.jade, 2.0); flash(PAL.jade, 0.3); break;
      case 'mirrorOn': if (e.boss) banner('반사의 춤', '강타로만 깨진다', '#FF3B2C', 1.2, { small: true }); break;
      case 'bossDown': R.cut = null; flash('#FFFFFF', 0.9); shake(24); for (let i = 0; i < 5; i++) ring(e.x, e.y, 10 + i * 10, 300 + i * 60, i % 2 ? PAL.gold : '#ffffff', 0.6 + i * 0.15, 8); burst(e.x, e.y, 90, PAL.gold, 520, { kind: 'leaf', life: 1.6, gy: 80 }); OF.Audio.play('explode'); OF.Audio.play('win'); break;
      case 'slotSpin': {
        const sa = R.slotAnim;
        sa.stopped = [false, false, false]; sa.shown = [null, null, null]; sa.reelPos = [U.rand() * 8, U.rand() * 8, U.rand() * 8];
        sa.jack = 0; sa.rift = e.rift;
        OF.Audio.play('reel');
        break;
      }
      case 'reelStop': {
        const sa = R.slotAnim;
        sa.stopped[e.i] = true; sa.shown[e.i] = e.sym; sa.bounce[e.i] = 1;
        OF.Audio.play('reelStop', { i: e.i });
        if (e.near) OF.Audio.play('near');
        break;
      }
      case 'reroll': { const sa = R.slotAnim; sa.stopped[e.odd] = false; sa.shown[e.odd] = null; break; }
      case 'jackpot': {
        R.slotAnim.jack = 1.6;
        const S = SYM_NAME[e.sym];
        R.cut = { kind: 'jackpot', sym: e.sym, t: 0, dur: 1.5, clutch: e.clutch };
        banner(e.clutch ? '벼랑 끝 잭팟!' : '大吉 · 잭팟!', S.name + '×3 — ' + S.three + ' · 피버 10초', '#FFD45A', 2.4);
        flash('#FFD45A', 0.7); shake(12);
        burst(W / 2, 160, 70, '#FFD45A', 520, { kind: 'leaf', life: 1.6, gy: 220, size: 3.5 });
        OF.Audio.play('jackpot');
        break;
      }
      case 'pair': { const S = SYM_NAME[e.sym]; banner(S.name + '×2', S.two, S.color, 1.4, { small: true }); OF.Audio.play('pair'); break; }
      case 'slotNone': text(W / 2, 210, '꽝 — 운기 30% 환급 · 다음 잭팟 확률↑', '#B9B2C9', 13, { max: 1.3, vy: -10 }); OF.Audio.play('none'); break;
      case 'sealed': banner('슬롯 봉인', '저주를 거는 적을 처치하라', '#7A5CFF', 1.6, { small: true }); break;
      case 'feverEnd': break;
      case 'ult': {
        const f = D.FORMS[e.form];
        R.cut = { kind: 'ult', name: e.name, form: e.form, t: 0, dur: 1.0 };
        flash(f.glow, 0.5); OF.Audio.play('ult');
        break;
      }
      case 'ultSlash': R.lines.push({ kind: 'ultSlash', t: 0, dur: 0.6, col: '#FFFFFF' }); flash('#FFFFFF', 0.6); shake(18); break;
      case 'ultTick':
        if (e.form === 1) ring(e.x, e.y, 30, 300, PAL.jade, 0.25, 5);
        else if (e.form === 2) { R.lines.push({ kind: 'firefall', x: e.x, y: e.y, t: 0, dur: 0.4, col: PAL.ember }); burst(e.x, e.y, 8, PAL.ember, 200, { life: 0.4 }); }
        else { ring(U.W / 2, 420, 40, 380, PAL.gold, 0.5, 10); shake(10); burst(U.W / 2, 400, 30, PAL.gold, 400, { life: 0.6 }); }
        OF.Audio.play('hit');
        break;
      case 'bell': ring(e.x, e.y, 20, e.r, PAL.gold, 0.25, 3); break;
      case 'spiritHit': burst(e.x, e.y, 6, '#FFD45A', 160, { life: 0.3 }); break;
      case 'awaken': R.cut = { kind: 'awaken', form: e.form, t: 0, dur: 2.3 }; R.trail = []; OF.Audio.play('awaken'); break;
      case 'death': flash('#000000', 0.5); burst(e.x, e.y, 40, '#1a1020', 240, { kind: 'ink', add: false, life: 1.2, size: 5 }); OF.Audio.play('death'); break;
      case 'gamble': OF.Audio.play(e.win ? 'win' : 'lose'); break;
      case 'relic': case 'shopBuy': OF.Audio.play('coin'); break;
      case 'shake': shake(e.m); break;
      case 'foxBead': text(e.x, e.y - 20, '운기 +15', PAL.gold, 13); break;
      case 'goldBurst': burst(e.x, e.y, 20, '#FFD45A', 260, { kind: 'leaf', gy: 200, life: 1 }); text(e.x, e.y - 20, '+20', '#FFD45A', 14); break;
      case 'resealed': banner('재봉인', '혼서가 다시 나타난다', '#7A5CFF', 1.2, { small: true }); break;
      case 'windup': break;
    }
  };

  /* ------------------------------------------------------------ frame */
  R.update = function (dt, sim) {
    R.time += dt;
    for (const p of R.parts) {
      p.t += dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k + (p.gy || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += dt * 6;
    }
    R.parts = R.parts.filter((p) => p.t < p.max);
    for (const t of R.texts) { t.t += dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 3); }
    R.texts = R.texts.filter((t) => t.t < t.max);
    for (const r of R.rings) r.t += dt;
    R.rings = R.rings.filter((r) => r.t < r.dur);
    for (const l of R.lines) l.t += dt;
    R.lines = R.lines.filter((l) => l.t < l.dur);
    for (const b of R.banners) b.t += dt;
    R.banners = R.banners.filter((b) => b.t < b.dur);
    if (R.banners.length > 4) R.banners.splice(0, R.banners.length - 4);
    if (R.cut) { R.cut.t += dt; if (R.cut.t >= R.cut.dur) R.cut = null; }
    if (R.flash) { R.flash.a -= dt * 2.2; if (R.flash.a <= 0) R.flash = null; }
    R.shakeM *= Math.exp(-dt * 9);
    if (R.shakeM < 0.3) R.shakeM = 0;
    const m = R.reduced ? R.shakeM * 0.3 : R.shakeM;
    R.shakeX = (U.rand() - 0.5) * 2 * m; R.shakeY = (U.rand() - 0.5) * 2 * m;
    if (R.bgFade > 0) R.bgFade = Math.max(0, R.bgFade - dt * 0.8);
    R.decalFade += dt;
    if (R.decalFade > 0.25) {
      R.decalFade = 0;
      const g = R.decalG;
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
    if (sim) {
      const p = sim.p;
      // afterimage trail
      const want = p.dashT > 0 || sim.fever > 0 || sim.comboTier >= 1 || p.ultT > 0;
      if (want) { R.trail.unshift({ x: p.x, y: p.y, a: 1 }); if (R.trail.length > 7) R.trail.length = 7; }
      else if (R.trail.length) R.trail.pop();
      if (sim.combo !== R.comboShown) { if (sim.combo > R.comboShown) R.comboPop = 1; R.comboShown = sim.combo; }
      R.comboPop = Math.max(0, R.comboPop - dt * 5);
      const sa = R.slotAnim;
      for (let i = 0; i < 3; i++) { if (!sa.stopped[i]) sa.reelPos[i] += dt * 22; sa.bounce[i] = Math.max(0, sa.bounce[i] - dt * 4); }
      if (sa.jack > 0) sa.jack -= dt;
      // ambient particles
      if (U.rand() < dt * 10) part({ x: U.rand() * W, y: H + 5, vx: (U.rand() - 0.5) * 10, vy: -20 - U.rand() * 40, size: 1.5 + U.rand() * 1.5,
        color: sim.plan && sim.plan.theme === 2 ? PAL.violet : PAL.ember, max: 6, drag: 0, kind: 'ember', add: true });
      if (sim.fever > 0 && U.rand() < dt * 30) part({ x: U.rand() * W, y: -5, vx: 0, vy: 420 + U.rand() * 300, size: 1, color: 'rgba(255,212,90,0.6)', max: 1.4, drag: 0, kind: 'streak', add: true });
      for (const e of sim.enemies) if (e.burnT > 0 && U.rand() < dt * 14) part({ x: e.x + (U.rand() - 0.5) * e.r, y: e.y, vx: 0, vy: -50, size: 2.5, color: PAL.ember, max: 0.5, drag: 1, kind: 'spark', add: true });
    }
  };

  R.draw = function (sim, alpha, mode) {
    const g = R.g;
    const k = R.scale * R.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAL.ink; g.fillRect(0, 0, R.cv.width, R.cv.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    if (mode === 'title' || !sim) { drawTitle(g); return; }
    g.save();
    g.translate(R.shakeX, R.shakeY);
    drawBg(g, sim);
    g.drawImage(R.decal, 0, 0, W, H);
    drawZones(g, sim);
    drawPZones(g, sim);
    drawEnemies(g, sim, alpha);
    drawPlayer(g, sim, alpha);
    drawSpirits(g, sim);
    drawBolts(g, sim, alpha);
    drawShots(g, sim, alpha);
    drawLines(g, sim);
    drawParts(g);
    drawRings(g);
    drawTexts(g);
    g.restore();
    drawScreenFx(g, sim);
    drawHUD(g, sim);
    drawSlot(g, sim);
    drawBanners(g);
    drawCut(g, sim);
    if (R.flash) { g.globalAlpha = U.clamp01(R.flash.a); g.fillStyle = R.flash.col; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  };

  /* ------------------------------------------------------------ title */
  function drawTitle(g) {
    const t = R.time;
    const bg = A.title(780, 1688);
    g.drawImage(bg, 0, 0, W, H);
    // drifting embers & gold leaf
    for (const p of R.parts) drawPart(g, p);
    if (U.rand() < 0.4) part({ x: U.rand() * W, y: H + 4, vx: (U.rand() - 0.5) * 20, vy: -30 - U.rand() * 50, size: 1.5 + U.rand() * 2, color: U.rand() < 0.5 ? PAL.ember : PAL.gold, max: 7, drag: 0, kind: 'ember', add: true });
    // logo (drawn in code)
    const y = 168 + Math.sin(t * 1.2) * 3;
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 + Math.sin(t * 2) * 0.1;
    g.drawImage(A.glow('#FF6B2C', 300), W / 2 - 150, y - 150, 300, 300);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.font = '64px ' + FONT;
    g.lineWidth = 10; g.strokeStyle = '#0B0A0F'; g.strokeText('오즈포지', W / 2, y);
    const gr = g.createLinearGradient(0, y - 34, 0, y + 30);
    gr.addColorStop(0, '#FFF1C2'); gr.addColorStop(0.45, '#E8C25A'); gr.addColorStop(0.55, '#C9A227'); gr.addColorStop(1, '#7a5a12');
    g.fillStyle = gr; g.fillText('오즈포지', W / 2, y);
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,240,200,0.7)'; g.strokeText('오즈포지', W / 2, y);
    // brush strokes
    g.strokeStyle = PAL.ember; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(W / 2 - 120, y + 42); g.quadraticCurveTo(W / 2, y + 36, W / 2 + 120, y + 44); g.stroke();
    g.font = '15px ' + FONT_B; g.fillStyle = '#F2E8D5';
    g.fillText('ODDSFORGE · 運命을 벼리는 자', W / 2, y + 64);
    g.restore();
  }

  /* ------------------------------------------------------------ world layers */
  function drawBg(g, sim) {
    const t = R.time;
    const bg = A.bg(R.bgTheme, 780, 1688);
    const py = Math.sin(t * 0.15) * 6;
    g.drawImage(bg, -10, -14 + py, W + 20, H + 28);
    if (R.bgFade > 0 && R.bgFrom !== null) { g.globalAlpha = R.bgFade; g.drawImage(A.bg(R.bgFrom, 780, 1688), -10, -14 + py, W + 20, H + 28); g.globalAlpha = 1; }
    // mist bands
    g.save(); g.globalAlpha = 0.08;
    for (let i = 0; i < 3; i++) {
      const y = 260 + i * 170 + Math.sin(t * 0.3 + i) * 20;
      const gr = g.createLinearGradient(0, y - 40, 0, y + 40);
      gr.addColorStop(0, 'rgba(242,232,213,0)'); gr.addColorStop(0.5, '#F2E8D5'); gr.addColorStop(1, 'rgba(242,232,213,0)');
      g.fillStyle = gr; g.fillRect(0, y - 40, W, 80);
    }
    g.restore();
    if (sim.rift) { g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = 'rgba(255,200,60,0.25)'; g.fillRect(0, 0, W, H); g.restore(); }
    if (sim.comboTier >= 2) {
      const T = D.COMBO_TIERS[sim.comboTier];
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.06 + 0.04 * Math.sin(t * 10);
      g.fillStyle = T.color; g.fillRect(0, 0, W, H); g.restore();
    }
    // ground line glow (player lane)
    const gl = g.createLinearGradient(0, 600, 0, H);
    gl.addColorStop(0, 'rgba(11,10,15,0)'); gl.addColorStop(1, 'rgba(11,10,15,0.55)');
    g.fillStyle = gl; g.fillRect(0, 600, W, H - 600);
  }

  function drawZones(g, sim) {
    const t = R.time;
    for (const z of sim.zones) {
      const k = U.clamp01(z.t / z.delay);
      const pulse = 0.5 + 0.5 * Math.sin(t * 30);
      g.save();
      if (z.kind === 'circle') {
        g.fillStyle = 'rgba(255,107,44,' + (0.12 + 0.1 * k) + ')';
        g.beginPath(); g.arc(z.x, z.y, z.r, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,60,30,' + (0.25 + 0.2 * pulse * k) + ')';
        g.beginPath(); g.arc(z.x, z.y, z.r * k, 0, 7); g.fill();
        g.strokeStyle = '#FF6B2C'; g.lineWidth = 2.5; g.setLineDash([8, 6]); g.lineDashOffset = -t * 40;
        g.beginPath(); g.arc(z.x, z.y, z.r, 0, 7); g.stroke();
        warnMark(g, z.x, z.y, k);
      } else if (z.kind === 'hline') {
        g.fillStyle = 'rgba(255,107,44,' + (0.12 + 0.12 * k) + ')'; g.fillRect(0, z.y - z.h / 2, W, z.h);
        g.fillStyle = 'rgba(255,60,30,' + (0.3 * pulse * k) + ')'; g.fillRect(0, z.y - (z.h / 2) * k, W, z.h * k);
        g.strokeStyle = '#FF6B2C'; g.lineWidth = 2; g.setLineDash([10, 6]); g.lineDashOffset = -t * 60;
        g.strokeRect(-2, z.y - z.h / 2, W + 4, z.h);
        for (let x = 30; x < W; x += 110) warnMark(g, x, z.y, k);
      } else {
        g.fillStyle = 'rgba(53,224,161,' + (0.1 + 0.12 * k) + ')'; g.fillRect(z.x - z.w / 2, 0, z.w, H);
        g.fillStyle = 'rgba(53,224,161,' + (0.3 * pulse * k) + ')'; g.fillRect(z.x - (z.w / 2) * k, 0, z.w * k, H);
        g.strokeStyle = PAL.jade; g.lineWidth = 2; g.setLineDash([10, 6]); g.lineDashOffset = t * 60;
        g.strokeRect(z.x - z.w / 2, -2, z.w, H + 4);
        warnMark(g, z.x, 560, k);
      }
      g.restore();
    }
  }
  function warnMark(g, x, y, k) {
    g.save(); g.translate(x, y); g.scale(0.8 + k * 0.4, 0.8 + k * 0.4);
    g.fillStyle = '#0B0A0F'; g.strokeStyle = '#FF6B2C'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(12, 9); g.lineTo(-12, 9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#FF6B2C'; g.fillRect(-1.5, -6, 3, 8); g.fillRect(-1.5, 4, 3, 3);
    g.restore();
  }

  function drawPZones(g, sim) {
    for (const z of sim.pzones) {
      g.save(); g.translate(z.x, z.y);
      const a = U.clamp01(z.t);
      g.globalAlpha = a;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(A.glow(PAL.gold, 256), -z.r, -z.r, z.r * 2, z.r * 2);
      g.rotate(R.time * 0.8);
      g.strokeStyle = PAL.gold; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, z.r, 0, 7); g.stroke();
      g.beginPath(); g.arc(0, 0, z.r * 0.72, 0, 7); g.stroke();
      g.font = '18px serif'; g.fillStyle = '#FFD45A'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const glyphs = '天地神明符鬼火水';
      for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * 6.283); g.fillText(glyphs[i], 0, -z.r * 0.86); g.restore(); }
      g.restore();
    }
  }

  function lerpPos(o, alpha) {
    return { x: U.lerp(U.fin(o.px, o.x), o.x, alpha), y: U.lerp(U.fin(o.py, o.y), o.y, alpha) };
  }

  function drawEnemies(g, sim, alpha) {
    const t = R.time;
    const list = sim.enemies.slice().sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (e.dead) continue;
      const pos = lerpPos(e, alpha);
      if (e.boss) { drawBoss(g, sim, e, pos); continue; }
      const spr = A.foe(e.type, e.mut);
      const size = e.r * 4.1;
      let sx = 1 + Math.sin(e.animT * 3.2) * 0.025, sy = 1 - Math.sin(e.animT * 3.2) * 0.025;
      let ox = 0;
      const bob = Math.sin(e.animT * 4 + e.id) * 2;
      if (e.state === 'windup') { const k = 1 - U.clamp01(e.windT / 0.6); sx *= 1 + 0.12 * k; sy *= 1 + 0.12 * k; ox = Math.sin(t * 60) * 2 * k; }
      if (e.hitT > 0) { const k = e.hitT / 0.12; sx *= 1 + 0.16 * k; sy *= 1 - 0.12 * k; }
      if (e.ai === 'kamikaze') { sx *= 1 + Math.sin(e.t * 12) * 0.08; }
      const entA = e.state === 'enter' ? U.clamp01((e.y + e.r) / 60) : 1;
      // shadow
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(pos.x, pos.y + e.r * 0.9, e.r * 0.9, e.r * 0.3, 0, 0, 7); g.fill();
      // auras
      g.save(); g.globalCompositeOperation = 'lighter';
      const auraCol = e.mut ? D.MUTATIONS[e.mut].color : e.reflecting ? '#FF3B2C' : e.curse ? PAL.violet : D.FOES[e.type] ? D.FOES[e.type].color : PAL.gold;
      g.globalAlpha = (e.elite || e.mut ? 0.6 : 0.38) + 0.12 * Math.sin(t * 6 + e.id);
      g.drawImage(A.glow(auraCol, 128), pos.x - e.r * 2.4, pos.y - e.r * 2.4, e.r * 4.8, e.r * 4.8);
      if (e.state === 'windup') { g.globalAlpha = 0.6; g.drawImage(A.glow('#FF3B2C', 128), pos.x - e.r * 2, pos.y - e.r * 2, e.r * 4, e.r * 4); }
      g.restore();
      // sprite
      g.save();
      g.globalAlpha = entA;
      g.translate(pos.x + ox, pos.y + bob);
      if (e.ai === 'illusion') g.globalAlpha *= 0.75 + 0.2 * Math.sin(t * 8 + e.id);
      g.scale(sx, sy);
      g.drawImage(spr.img, -size / 2, -size / 2, size, size);
      if (e.hitT > 0) { g.globalAlpha = entA * U.clamp01(e.hitT / 0.12) * 0.85; g.drawImage(spr.white, -size / 2, -size / 2, size, size); }
      g.restore();
      // overlays
      if (e.shield > 0) drawBeadShield(g, pos.x, pos.y, e.r * 1.35, t);
      if (e.reflecting) drawSpikes(g, pos.x, pos.y, e.r * 1.3, t);
      if (e.curse) drawCurse(g, pos.x, pos.y, e.r, t);
      if (e.type === 'lantern') drawFuse(g, pos.x, pos.y, e.r, e.fuse, D.FOES.lantern.fuse);
      if (e.stun > 0) drawStun(g, pos.x, pos.y - e.r - 8, t);
      if (e.state === 'windup') { warnMark(g, pos.x, pos.y - e.r - 14, 1 - U.clamp01(e.windT / 0.6)); }
      // hp bar
      if (e.hp < e.maxHp || e.elite) {
        const w = Math.max(26, e.r * 2), x = pos.x - w / 2, y = pos.y - e.r - 6;
        g.fillStyle = 'rgba(11,10,15,0.85)'; g.fillRect(x - 1, y - 1, w + 2, 5);
        g.fillStyle = e.elite ? '#E8C25A' : '#C2263B'; g.fillRect(x, y, w * U.clamp01(e.hp / e.maxHp), 3);
      }
      if (e.mut) { g.font = 'bold 12px ' + FONT_B; g.textAlign = 'center'; g.fillStyle = D.MUTATIONS[e.mut].color; g.fillText(D.MUTATIONS[e.mut].name.slice(0, 2), pos.x, pos.y + e.r + 16); }
    }
  }

  function drawBeadShield(g, x, y, r, t) {
    g.save(); g.translate(x, y);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(201,162,39,0.55)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.fillStyle = '#E8C25A';
    for (let i = 0; i < 14; i++) { const a = t * 0.8 + (i / 14) * 6.283; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, 7); g.fill(); }
    g.font = 'bold 12px serif'; g.textAlign = 'center'; g.fillText('卍', 0, -r - 4);
    g.restore();
  }
  function drawSpikes(g, x, y, r, t) {
    g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,59,44,0.7)';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + t * 0.5, l = r + 6 + Math.sin(t * 20 + i) * 3;
      g.beginPath(); g.moveTo(Math.cos(a - 0.08) * r, Math.sin(a - 0.08) * r); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + 0.08) * r, Math.sin(a + 0.08) * r); g.fill();
    }
    g.font = 'bold 12px ' + FONT_B; g.textAlign = 'center'; g.fillStyle = '#FF8080'; g.fillText('반사', 0, -r - 10);
    g.restore();
  }
  function drawCurse(g, x, y, r, t) {
    g.save(); g.translate(x, y);
    g.strokeStyle = 'rgba(122,92,255,0.7)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.lineDashOffset = t * 20;
    g.beginPath(); g.arc(0, 0, r * 1.6 + Math.sin(t * 3) * 3, 0, 7); g.stroke();
    g.setLineDash([]);
    drawChainIcon(g, 0, -r - 14, 0.8);
    g.restore();
  }
  function drawChainIcon(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = '#B9A8FF'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(-5, 0, 6, 3.5, 0, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(5, 0, 6, 3.5, 0, 0, 7); g.stroke();
    g.restore();
  }
  function drawFuse(g, x, y, r, fuse, max) {
    const k = U.clamp01(fuse / max);
    g.save(); g.translate(x, y);
    g.strokeStyle = 'rgba(11,10,15,0.8)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, r * 1.5, 0, 7); g.stroke();
    g.strokeStyle = k < 0.3 ? '#FF3B2C' : '#FF6B2C'; g.lineWidth = 3.5;
    g.beginPath(); g.arc(0, 0, r * 1.5, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.stroke();
    g.font = '18px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = '#0B0A0F'; g.strokeText(Math.ceil(fuse), 0, -r - 16);
    g.fillStyle = k < 0.3 ? '#FF3B2C' : '#FFD45A'; g.fillText(Math.ceil(fuse), 0, -r - 16);
    g.restore();
  }
  function drawStun(g, x, y, t) {
    g.save(); g.translate(x, y);
    g.fillStyle = '#FFD45A';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i / 3) * 6.283;
      star(g, Math.cos(a) * 10, Math.sin(a) * 3, 3.2);
    }
    g.restore();
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  function drawBoss(g, sim, e, pos) {
    const t = R.time;
    const spr = A.boss(e.bossId);
    const size = e.r * 4.0;
    // imugi ink body
    if (e.bossId === 'imugi' && e.trail && e.trail.length > 4) {
      for (let i = e.trail.length - 1; i >= 4; i -= 3) {
        const p = e.trail[i];
        const k = 1 - i / e.trail.length;
        const wob = Math.sin(t * 3 + i * 0.4) * 30 * (1 - k);
        g.fillStyle = 'rgba(16,14,22,' + (0.85 * k + 0.15) + ')';
        g.beginPath(); g.arc(p.x + wob, p.y - i * 1.2, e.r * (0.35 + 0.5 * k), 0, 7); g.fill();
        g.strokeStyle = hexA(PAL.jade, 0.25 * k); g.lineWidth = 2; g.stroke();
      }
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 + 0.15 * Math.sin(t * 3);
    const col = e.reflecting ? '#FF3B2C' : D.BOSSES[e.bossId].color;
    g.drawImage(A.glow(col, 256), pos.x - size * 0.8, pos.y - size * 0.8, size * 1.6, size * 1.6);
    g.restore();
    let sx = 1 + Math.sin(e.animT * 2) * 0.02, sy = 1 - Math.sin(e.animT * 2) * 0.02;
    if (e.hitT > 0) { sx *= 1.04; sy *= 0.97; }
    g.save();
    g.translate(pos.x, pos.y + Math.sin(e.animT * 1.6) * 4);
    g.scale(sx, sy);
    if (e.dmgTakenMul === 0) g.globalAlpha = 0.55;
    g.drawImage(spr.img, -size / 2, -size / 2, size, size);
    if (e.hitT > 0) { g.globalAlpha = U.clamp01(e.hitT / 0.12) * 0.5; g.drawImage(spr.white, -size / 2, -size / 2, size, size); }
    g.restore();
    if (e.shield > 0) {
      drawBeadShield(g, pos.x, pos.y, e.r * 1.25, t);
      g.font = '14px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#FFD45A';
      g.fillText('결계 ' + e.shield, pos.x, pos.y + e.r + 22);
    }
    if (e.reflecting) drawSpikes(g, pos.x, pos.y, e.r * 1.1, t);
    if (e.stun > 0) drawStun(g, pos.x, pos.y - e.r - 6, t);
    if (e.curse && !(e.sealOff > 0)) drawCurse(g, pos.x, pos.y, e.r * 0.9, t);
  }

  function heroState(sim) {
    const p = sim.p;
    return { form: p.form, t: p.animT, lean: p.lean, swing: p.swing, charge: p.charging ? p.charge : 0, chargeLv: p.chargeLv,
      hurt: p.hurtT > 0 ? p.hurtT / 0.28 : 0, dead: p.dead, deadT: p.deadT, fever: sim.fever > 0, dash: p.dashT > 0 };
  }

  function drawPlayer(g, sim, alpha) {
    const p = sim.p;
    const pos = lerpPos(p, alpha);
    // render hero once into offscreen, then stamp (main + afterimages)
    const hc = R.heroCv, hg = hc.getContext('2d');
    const s = hc.width / 220;
    hg.setTransform(1, 0, 0, 1, 0, 0);
    hg.clearRect(0, 0, hc.width, hc.height);
    hg.setTransform(s * 1.28, 0, 0, s * 1.28, 110 * s, 128 * s);
    A.drawHero(hg, heroState(sim));
    // shadow
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath(); g.ellipse(pos.x, pos.y + 22, 22, 7, 0, 0, 7); g.fill();
    // charge ring
    if (p.charging) {
      const k1 = U.clamp01(p.charge / D.PLAYER.chargeLv2);
      g.save();
      g.strokeStyle = 'rgba(11,10,15,0.7)'; g.lineWidth = 6; g.beginPath(); g.arc(pos.x, pos.y - 4, 34, 0, 7); g.stroke();
      g.strokeStyle = p.chargeLv >= 2 ? '#FFD45A' : p.chargeLv >= 1 ? D.FORMS[p.form].glow : '#F2E8D5';
      g.lineWidth = 4; g.beginPath(); g.arc(pos.x, pos.y - 4, 34, -Math.PI / 2, -Math.PI / 2 + k1 * 6.283); g.stroke();
      const m = (D.PLAYER.chargeLv1 / D.PLAYER.chargeLv2) * 6.283 - Math.PI / 2;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(pos.x + Math.cos(m) * 34, pos.y - 4 + Math.sin(m) * 34, 3, 0, 7); g.fill();
      if (p.chargeLv >= 2) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.3 * Math.sin(R.time * 30); g.drawImage(A.glow('#FFD45A', 128), pos.x - 60, pos.y - 64, 120, 120); }
      g.restore();
      if (U.rand() < 0.5) part({ x: pos.x + (U.rand() - 0.5) * 70, y: pos.y + 20, vx: 0, vy: -120, size: 2, color: D.FORMS[p.form].glow, max: 0.4, drag: 0, kind: 'streak', add: true });
    }
    const dw = 220, dh = 220;
    // afterimages
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 1; i < R.trail.length; i++) {
      const tp = R.trail[i];
      g.globalAlpha = 0.22 * (1 - i / R.trail.length);
      g.drawImage(hc, tp.x - 110, tp.y - 128, dw, dh);
    }
    g.restore();
    let a = 1;
    if (p.invuln > 0 && p.hurtT <= 0 && p.dashT <= 0 && !p.dead) a = 0.55 + 0.45 * Math.sin(R.time * 40);
    if (p.hurtT > 0) a = 1;
    g.globalAlpha = a;
    g.drawImage(hc, pos.x - 110, pos.y - 128, dw, dh);
    if (p.hurtT > 0) {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = (p.hurtT / 0.28) * 0.6;
      g.drawImage(hc, pos.x - 110, pos.y - 128, dw, dh);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
  }

  function drawSpirits(g, sim) {
    if (sim.p.form !== 3) return;
    for (const s of sim.spirits) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.drawImage(A.glow('#FFD45A', 64), s.x - 18, s.y - 18, 36, 36);
      g.fillStyle = '#FFF1C2';
      g.beginPath(); g.moveTo(s.x, s.y - 9); g.quadraticCurveTo(s.x + 6, s.y, s.x, s.y + 6); g.quadraticCurveTo(s.x - 6, s.y, s.x, s.y - 9); g.fill();
      g.restore();
    }
  }

  function drawBolts(g, sim, alpha) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const b of sim.bolts) {
      const p = lerpPos(b, alpha);
      if (b.kind === 'wave') {
        const gr = g.createRadialGradient(p.x, p.y + 30, 10, p.x, p.y + 30, 50);
        gr.addColorStop(0, 'rgba(53,224,161,0)'); gr.addColorStop(0.75, 'rgba(53,224,161,0.7)'); gr.addColorStop(0.9, 'rgba(232,255,245,0.95)'); gr.addColorStop(1, 'rgba(53,224,161,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y + 30, 50, -Math.PI + 0.5, -0.5); g.arc(p.x, p.y + 38, 34, -0.5, -Math.PI + 0.5, true); g.fill();
      } else if (b.kind === 'bolt') {
        const ang = Math.atan2(b.vy, b.vx);
        g.save(); g.translate(p.x, p.y); g.rotate(ang + Math.PI / 2);
        g.drawImage(A.glow(PAL.ember, 64), -16, -16, 32, 32);
        g.fillStyle = b.heavy ? '#FFF1C2' : '#FFC27A';
        g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(8, 2, 0, 14); g.quadraticCurveTo(3, 2, 0, -12); g.fill();
        g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(-8, 2, 0, 14); g.quadraticCurveTo(-3, 2, 0, -12); g.fill();
        g.fillStyle = 'rgba(255,107,44,0.5)'; g.fillRect(-2, 8, 4, 22);
        g.restore();
      } else {
        g.drawImage(A.glow('#FFD45A', 48), p.x - 12, p.y - 12, 24, 24);
      }
    }
    g.restore();
  }

  function drawShots(g, sim, alpha) {
    for (const s of sim.shots) {
      const p = lerpPos(s, alpha);
      const ang = Math.atan2(s.vy, s.vx);
      if (s.kind === 'spear') {
        g.save(); g.translate(p.x, p.y); g.rotate(ang);
        g.globalCompositeOperation = 'lighter'; g.drawImage(A.glow('#FF6B2C', 48), -24, -12, 36, 24); g.globalCompositeOperation = 'source-over';
        g.strokeStyle = '#d8c8a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, 0); g.lineTo(8, 0); g.stroke();
        g.fillStyle = '#FFD45A'; g.beginPath(); g.moveTo(14, 0); g.lineTo(6, -4); g.lineTo(6, 4); g.fill();
        g.fillStyle = '#C2263B'; g.fillRect(-20, -3, 4, 6);
        g.restore();
      } else {
        const col = s.kind === 'curse' ? PAL.violet : s.kind === 'fox' ? PAL.ember : s.kind === 'soul' ? '#C2263B' : '#5BB8FF';
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(A.glow(col, 64), p.x - s.r * 2.4, p.y - s.r * 2.4, s.r * 4.8, s.r * 4.8);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p.x, p.y, s.r * 0.45, 0, 7); g.fill();
        g.restore();
        g.strokeStyle = 'rgba(11,10,15,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, s.r * 0.9, 0, 7); g.stroke();
      }
    }
  }

  function drawLines(g, sim) {
    for (const l of R.lines) {
      const k = U.clamp01(l.t / l.dur), a = 1 - k;
      g.save();
      if (l.kind === 'crack') {
        const r = U.RNG(l.seed | 0);
        g.strokeStyle = hexA(l.col, a); g.lineWidth = 3 + 4 * a; g.lineCap = 'round';
        g.globalCompositeOperation = 'lighter';
        let x = l.x, y = l.y;
        g.beginPath(); g.moveTo(x, y);
        const len = Math.min(1, k * 4) * (l.y - 60);
        while (l.y - y < len) { x += (r() - 0.5) * l.w * 0.6; x = U.clamp(x, l.x - l.w, l.x + l.w); y -= 18 + r() * 14; g.lineTo(x, y); }
        g.stroke();
        g.fillStyle = hexA(l.col, a * 0.25); g.fillRect(l.x - l.w / 2, 0, l.w, l.y);
      } else if (l.kind === 'beam') {
        g.globalCompositeOperation = 'lighter';
        const gr = g.createLinearGradient(l.x - l.w / 2, 0, l.x + l.w / 2, 0);
        gr.addColorStop(0, hexA(l.col, 0)); gr.addColorStop(0.5, hexA('#FFF1C2', a)); gr.addColorStop(1, hexA(l.col, 0));
        g.fillStyle = gr; g.fillRect(l.x - l.w, 0, l.w * 2, l.y);
      } else if (l.kind === 'slashH' || l.kind === 'slashV') {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = hexA('#FFB070', a);
        if (l.kind === 'slashH') g.fillRect(0, l.y - (l.h / 2) * a, W, l.h * a);
        else g.fillRect(l.x - (l.w / 2) * a, 0, l.w * a, H);
      } else if (l.kind === 'bolt') {
        const r = U.RNG(l.seed | 0);
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(l.col, a); g.lineWidth = 4 * a + 1;
        g.beginPath(); let x = l.x + (r() - 0.5) * 30, y = 0; g.moveTo(x, y);
        while (y < l.y) { x += (r() - 0.5) * 30; y += 30; g.lineTo(x, Math.min(y, l.y)); }
        g.stroke();
      } else if (l.kind === 'ultSlash') {
        g.globalCompositeOperation = 'lighter';
        g.translate(W / 2, 400); g.rotate(-0.5);
        const gr = g.createLinearGradient(0, -30, 0, 30);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, hexA('#FFFFFF', a)); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(-500 + 1000 * Math.min(1, k * 3) - 500, -30 * a, 1000, 60 * a);
      } else if (l.kind === 'firefall') {
        g.globalCompositeOperation = 'lighter';
        const yy = U.lerp(l.y - 200, l.y, Math.min(1, k * 3));
        g.drawImage(A.glow(PAL.ember, 64), l.x - 20, yy - 20, 40, 40);
        g.strokeStyle = hexA('#FFC27A', a); g.lineWidth = 3; g.beginPath(); g.moveTo(l.x, yy - 50); g.lineTo(l.x, yy); g.stroke();
      }
      g.restore();
    }
  }

  function drawPart(g, p) {
    const a = 1 - p.t / p.max;
    if (a <= 0) return;
    if (p.add) g.globalCompositeOperation = 'lighter';
    g.globalAlpha = U.clamp01(a * (p.kind === 'ember' ? 0.8 : 1));
    g.fillStyle = p.color;
    if (p.kind === 'leaf' || p.kind === 'shard') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
      g.restore();
    } else if (p.kind === 'streak') {
      g.fillRect(p.x - 0.75, p.y - 10, 1.5, 20);
    } else if (p.kind === 'ink' || p.kind === 'puff') {
      g.beginPath(); g.arc(p.x, p.y, p.size * (p.kind === 'puff' ? 1 + p.t * 3 : 1), 0, 7); g.fill();
    } else {
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  function drawParts(g) { for (const p of R.parts) drawPart(g, p); }

  function drawRings(g) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const r of R.rings) {
      const k = U.ease.outCubic(r.t / r.dur);
      g.strokeStyle = hexA(r.col, 1 - k); g.lineWidth = r.w * (1 - k) + 0.5;
      g.beginPath(); g.arc(r.x, r.y, Math.max(0.1, U.lerp(r.r0, r.r1, k)), 0, 7); g.stroke();
    }
    g.restore();
  }

  function drawTexts(g) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const t of R.texts) {
      const k = t.t / t.max;
      const pop = t.t < 0.08 ? 0.6 + (t.t / 0.08) * 0.7 : t.t < 0.16 ? 1.3 - ((t.t - 0.08) / 0.08) * 0.3 : 1;
      const size = Math.max(12, t.size * pop);
      g.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      g.font = (t.crit || t.big ? size + 'px ' + FONT : 'bold ' + size + 'px ' + FONT_B);
      g.lineWidth = t.crit ? 5 : 3.5; g.strokeStyle = '#0B0A0F';
      g.strokeText(t.s, t.x, t.y);
      g.fillStyle = t.col; g.fillText(t.s, t.x, t.y);
      if (t.crit) { g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#FFF1C2'; g.strokeText('치명', t.x, t.y - size * 0.75); g.fillText('치명', t.x, t.y - size * 0.75); }
    }
    g.globalAlpha = 1;
  }

  function drawScreenFx(g, sim) {
    const t = R.time;
    if (sim.berserk()) {
      const k = 0.55 + 0.25 * Math.sin(t * 8.4);
      const vg = g.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.68);
      vg.addColorStop(0, 'rgba(194,38,59,0)'); vg.addColorStop(1, 'rgba(194,38,59,' + k + ')');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }
    if (sim.fever > 0) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const a = 0.35 + 0.2 * Math.sin(t * 12);
      g.strokeStyle = 'rgba(255,212,90,' + a + ')'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
      g.restore();
    }
  }

  /* ------------------------------------------------------------ HUD */
  function frameBox(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function filigree(g, x, y, s, flip) {
    g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
    g.strokeStyle = PAL.gold; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(8, -6, 18, -2, 20, 6); g.bezierCurveTo(21, 12, 14, 14, 12, 9); g.bezierCurveTo(10, 5, 15, 3, 16, 7); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(6, 4, 8, 12, 4, 16); g.stroke();
    g.fillStyle = PAL.gold; g.beginPath(); g.arc(0, 0, 1.8, 0, 7); g.fill();
    g.restore();
  }
  function fitText(g, s, maxW, size, font) {
    let sz = size;
    g.font = font.replace('#', sz);
    while (g.measureText(s).width > maxW && sz > 12) { sz--; g.font = font.replace('#', sz); }
    if (g.measureText(s).width > maxW) {
      while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
      s += '…';
    }
    return s;
  }
  R.fitText = fitText;

  function bar(g, x, y, w, h, k, c0, c1, back) {
    g.fillStyle = back || 'rgba(11,10,15,0.9)'; frameBox(g, x, y, w, h, h / 2); g.fill();
    if (k > 0) {
      const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
      g.fillStyle = gr; frameBox(g, x, y, Math.max(h, w * U.clamp01(k)), h, h / 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + h / 2, y + 1, Math.max(0, w * U.clamp01(k) - h), h * 0.3);
    }
    g.strokeStyle = 'rgba(201,162,39,0.85)'; g.lineWidth = 1; frameBox(g, x, y, w, h, h / 2); g.stroke();
  }

  function drawHUD(g, sim) {
    const p = sim.p, f = D.FORMS[p.form], t = R.time;
    // top panel
    const gr = g.createLinearGradient(0, 0, 0, 112);
    gr.addColorStop(0, 'rgba(11,10,15,0.96)'); gr.addColorStop(0.8, 'rgba(18,14,24,0.88)'); gr.addColorStop(1, 'rgba(11,10,15,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 116);
    g.strokeStyle = 'rgba(201,162,39,0.6)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(14, 104); g.lineTo(W - 14, 104); g.stroke();
    filigree(g, 14, 104, 0.9, false); filigree(g, W - 14, 104, 0.9, true);
    // portrait with awakening ring
    const prog = sim.progress();
    const cx = 44, cy = 48, r = 33;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.drawImage(A.glow(f.glow, 128), cx - 54, cy - 54, 108, 108); g.restore();
    g.drawImage(A.portrait(p.form, 132), cx - r + 3, cy - r + 3, (r - 3) * 2, (r - 3) * 2);
    g.strokeStyle = 'rgba(11,10,15,0.9)'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = PAL.gold; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r + 2.5, 0, 7); g.stroke();
    if (prog.nextAw) {
      g.strokeStyle = f.glow; g.lineWidth = 3.5;
      g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (prog.awPct / 100) * 6.283); g.stroke();
    }
    for (let i = 0; i < 3; i++) { // awakening pips
      const a = Math.PI * 0.62 + i * 0.32;
      g.fillStyle = i < p.form ? f.glow : 'rgba(11,10,15,0.9)'; g.strokeStyle = PAL.gold; g.lineWidth = 1;
      g.beginPath(); g.arc(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4), 4, 0, 7); g.fill(); g.stroke();
    }
    // name
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const nm = fitText(g, f.name + ' · ' + f.title, 170, 15, '#px ' + FONT);
    g.fillStyle = '#F2E8D5'; g.fillText(nm, 86, 24);
    // HP
    const hk = p.hp / p.maxHp;
    bar(g, 86, 31, 182, 14, hk, hk < 0.2 ? '#FF4A5A' : '#E04050', '#7a1424');
    g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#fff'; g.textAlign = 'center';
    g.fillText(Math.ceil(p.hp) + ' / ' + p.maxHp, 86 + 91, 42.5);
    // luck gauge
    const gk = sim.gauge / D.PLAYER.gaugeMax;
    const sealed = sim.slot.sealed && gk >= 1;
    bar(g, 86, 51, 182, 10, gk, sealed ? '#7A5CFF' : '#FFE08A', sealed ? '#3a2a8a' : '#a07a10');
    g.textAlign = 'left'; g.font = 'bold 12px ' + FONT_B; g.fillStyle = sealed ? '#B9A8FF' : '#E8C25A';
    g.fillText(sealed ? '운기 봉인 — 저주 근원을 베라' : '운기 ' + Math.floor(gk * 100) + '%', 88, 76);
    if (sealed) for (let i = 0; i < 5; i++) drawChainIcon(g, 100 + i * 36, 56, 0.9);
    // right column: stage + gold
    g.textAlign = 'right';
    g.font = '18px ' + FONT; g.fillStyle = sim.risky ? '#FF6B5A' : '#F2E8D5';
    g.fillText('제 ' + sim.stage + ' 관', W - 52, 25);
    g.font = 'bold 13px ' + FONT_B; g.fillStyle = '#E8C25A';
    g.fillText(U.fmt(sim.gold), W - 52, 45);
    coin(g, W - 52 - g.measureText(U.fmt(sim.gold)).width - 9, 41, 5.5);
    g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#B9B2C9';
    g.fillText(sim.relics.length ? '유물 ' + sim.relics.length : '', W - 52, 62);
    // progress hooks row
    g.textAlign = 'left'; g.font = 'bold 12px ' + FONT_B;
    g.fillStyle = f.glow;
    g.fillText(prog.nextAw ? '다음 각성까지 ' + prog.awPct + '%' : '최종 각성 완료', 14, 96);
    g.textAlign = 'right'; g.fillStyle = prog.toBoss === 0 ? '#FF6B5A' : '#F2E8D5';
    g.fillText(prog.nextBoss ? (prog.toBoss === 0 ? '보스 관문!' : '다음 보스까지 ' + prog.toBoss + '관문') : '', W - 14, 96);
    // stage track
    const tx0 = 132, tx1 = W - 132;
    g.strokeStyle = 'rgba(242,232,213,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(tx0, 92); g.lineTo(tx1, 92); g.stroke();
    const kx = (s) => tx0 + ((s - 1) / (D.FINAL_STAGE - 1)) * (tx1 - tx0);
    g.strokeStyle = f.glow; g.beginPath(); g.moveTo(tx0, 92); g.lineTo(kx(sim.stage), 92); g.stroke();
    for (const k in D.BOSS_STAGES) {
      const x = kx(+k);
      g.fillStyle = +k <= sim.stage - (sim.plan && sim.plan.boss ? 0 : 1) && sim.run.bossKills >= D.AWAKEN_STAGES.indexOf(+k) + 1 ? PAL.gold : '#0B0A0F';
      g.strokeStyle = '#FF6B5A'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, 86); g.lineTo(x + 5, 92); g.lineTo(x, 98); g.lineTo(x - 5, 92); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(kx(sim.stage), 92, 3, 0, 7); g.fill();

    // buffs row
    let bx = 12;
    const buffs = [];
    if (sim.fever > 0) buffs.push(['피버', '#FFD45A', sim.fever / 10, 'fever']);
    if (sim.buffs.atk3) buffs.push(['검', '#E8C25A', sim.buffs.atk3.t / 20, 'sword']);
    if (sim.buffs.atk2) buffs.push(['검', '#E8C25A', sim.buffs.atk2.t / 12, 'sword']);
    if (sim.buffs.eye3 || sim.buffs.eye2) buffs.push(['눈', PAL.jade, (sim.buffs.eye3 || sim.buffs.eye2).t / 14, 'eye']);
    if (sim.buffs.fire2) buffs.push(['불', PAL.ember, sim.buffs.fire2.t / 10, 'fire']);
    if (sim.buffs.skullGold || sim.buffs.skull2) buffs.push(['골', '#B9B2C9', (sim.buffs.skullGold || sim.buffs.skull2).t / 15, 'skull']);
    if (sim.buffs.regen) buffs.push(['달', '#F2E8D5', sim.buffs.regen.t / 6, 'moon']);
    if (sim.berserk()) buffs.push(['광', '#FF4A5A', 1, null]);
    for (const b of buffs) {
      g.fillStyle = 'rgba(11,10,15,0.85)'; g.beginPath(); g.arc(bx + 13, 128, 13, 0, 7); g.fill();
      if (b[3] && b[3] !== 'fever') g.drawImage(A.sym(b[3], 52), bx, 115, 26, 26);
      else { g.font = '13px ' + FONT; g.textAlign = 'center'; g.fillStyle = b[1]; g.fillText(b[0], bx + 13, 133); }
      g.strokeStyle = b[1]; g.lineWidth = 2.5; g.beginPath(); g.arc(bx + 13, 128, 13, -Math.PI / 2, -Math.PI / 2 + U.clamp01(b[2]) * 6.283); g.stroke();
      bx += 31;
    }

    // boss bar
    const boss = sim.bossRef;
    if (boss && !boss.dead && boss.state !== 'enter') {
      const B = D.BOSSES[boss.bossId];
      const y = 148;
      g.fillStyle = 'rgba(11,10,15,0.8)'; frameBox(g, 20, y - 4, W - 40, 30, 6); g.fill();
      g.textAlign = 'center'; g.font = '14px ' + FONT; g.fillStyle = '#F2E8D5';
      g.fillText(B.name + ' — ' + B.title, W / 2, y + 9);
      bar(g, 28, y + 14, W - 56, 8, boss.hp / boss.maxHp, '#FF6B5A', '#7a1424');
      let info = '';
      if (boss.ascend > 0) info = '승천까지 ' + Math.ceil(boss.ascend) + '초';
      else if (boss.channel > 0) info = '매혹 차단 ' + Math.floor(U.clamp01(boss.channelDmg / (boss.maxHp * 0.07)) * 100) + '% · ' + boss.channel.toFixed(1) + '초';
      else if (boss.bossId === 'bride') info = boss.sealOff > 0 ? '봉인 해제 ' + Math.ceil(boss.sealOff) + '초' : '혼서를 찢어 봉인 해제';
      if (info) { g.font = 'bold 13px ' + FONT_B; g.fillStyle = boss.ascend > 0 && boss.ascend < 10 ? '#FF4A5A' : '#FFD45A'; g.fillText(info, W / 2, y + 42); }
    }

    // combo counter
    if (sim.combo >= 2) {
      const ct = D.comboTier(sim.combo);
      const col = ct >= 0 ? D.COMBO_TIERS[ct].color : '#F2E8D5';
      const s = 1 + R.comboPop * 0.35;
      g.save(); g.translate(W - 50, 300); g.scale(s, s);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (ct >= 1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(A.glow(col, 128), -55, -55, 110, 110); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.font = '42px ' + FONT; g.lineWidth = 6; g.strokeStyle = '#0B0A0F'; g.strokeText(sim.combo, 0, 0);
      g.fillStyle = col; g.fillText(sim.combo, 0, 0);
      g.font = '14px ' + FONT; g.fillStyle = '#F2E8D5'; g.strokeText('連擊', 0, 28); g.fillText('連擊', 0, 28);
      g.restore();
      const k = U.clamp01(sim.comboT / D.COMBO_TIMEOUT);
      g.fillStyle = 'rgba(11,10,15,0.8)'; g.fillRect(W - 80, 336, 60, 4);
      g.fillStyle = col; g.fillRect(W - 80, 336, 60 * k, 4);
    }

    // bottom: ult button + dash pip + hint
    const ux = W - 54, uy = 772, ur = 32;
    const uk = sim.ult / D.PLAYER.ultMax;
    const ready = uk >= 1;
    g.save();
    if (ready) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 6); g.drawImage(A.glow(f.glow, 128), ux - 64, uy - 64, 128, 128); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    const ug = g.createRadialGradient(ux, uy - 8, 4, ux, uy, ur);
    ug.addColorStop(0, ready ? '#3a2a14' : '#221c28'); ug.addColorStop(1, '#0B0A0F');
    g.fillStyle = ug; g.beginPath(); g.arc(ux, uy, ur, 0, 7); g.fill();
    g.strokeStyle = 'rgba(11,10,15,1)'; g.lineWidth = 7; g.beginPath(); g.arc(ux, uy, ur, 0, 7); g.stroke();
    g.strokeStyle = ready ? '#FFD45A' : f.glow; g.lineWidth = 4.5; g.beginPath(); g.arc(ux, uy, ur, -Math.PI / 2, -Math.PI / 2 + uk * 6.283); g.stroke();
    g.strokeStyle = PAL.gold; g.lineWidth = 1.2; g.beginPath(); g.arc(ux, uy, ur + 4.5, 0, 7); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '19px ' + FONT; g.fillStyle = ready ? '#FFD45A' : '#B9B2C9'; g.fillText('必殺', ux, uy - 4);
    g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#F2E8D5'; g.fillText(ready ? '두 손가락!' : Math.floor(uk * 100) + '%', ux, uy + 15);
    g.restore();
    // dash pip
    const dk = 1 - U.clamp01(p.dashCd / sim.st.dashCd);
    g.textAlign = 'left'; g.font = 'bold 12px ' + FONT_B; g.fillStyle = dk >= 1 ? PAL.jade : '#7a7088';
    g.fillText('회피', 16, 790);
    bar(g, 46, 782, 60, 8, dk, PAL.jade, '#0e5a40');
    if (sim.stage === 1 && R.hints) {
      const a = U.clamp01(1 - (sim.run.hits - 8) / 10);
      if (a > 0) {
        g.globalAlpha = a;
        g.textAlign = 'center'; g.font = 'bold 13px ' + FONT_B;
        const lines = ['탭: 베기 (연타 = 콤보)', '길게 눌렀다 떼기: 강타 · 결계 파쇄', '드래그: 이동 · 빠르게 쓸기: 회피(무적)'];
        lines.forEach((s, i) => {
          g.fillStyle = 'rgba(11,10,15,0.7)'; frameBox(g, W / 2 - 128, 600 + i * 24 - 10, 256, 20, 8); g.fill();
          g.fillStyle = i === 0 ? '#FFD45A' : '#F2E8D5'; g.fillText(s, W / 2 - 16, 600 + i * 24);
        });
        g.globalAlpha = 1;
      }
    }
  }
  function coin(g, x, y, r) {
    g.fillStyle = '#C9A227'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = '#7a5a12'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#0B0A0F'; g.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
  }

  /* ------------------------------------------------------------ slot panel */
  function drawSlot(g, sim) {
    const s = sim.slot;
    if (s.state === 'idle') return;
    const sa = R.slotAnim;
    const x = W / 2 - 150, y = 176, w = 300, h = 112;
    const appear = s.state === 'spinning' ? U.ease.outBack(Math.min(1, s.t / 0.2)) : 1;
    const fade = s.state === 'show' ? U.clamp01(s.showT / 0.4) : 1;
    g.save();
    g.globalAlpha = fade;
    g.translate(W / 2, y + h / 2); g.scale(appear, appear); g.translate(-W / 2, -(y + h / 2));
    if (sa.jack > 0) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = U.clamp01(sa.jack) * fade;
      g.translate(W / 2, y + h / 2); g.rotate(R.time * 0.6);
      const hs = 420; g.drawImage(A.halo(512), -hs / 2, -hs / 2, hs, hs);
      g.restore();
    }
    // lacquer box
    const bg = g.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, '#2a1a12'); bg.addColorStop(0.5, '#120c10'); bg.addColorStop(1, '#2a1a12');
    g.fillStyle = bg; frameBox(g, x, y, w, h, 10); g.fill();
    g.strokeStyle = PAL.gold; g.lineWidth = 2.5; frameBox(g, x, y, w, h, 10); g.stroke();
    g.strokeStyle = 'rgba(201,162,39,0.5)'; g.lineWidth = 1; frameBox(g, x + 5, y + 5, w - 10, h - 10, 7); g.stroke();
    filigree(g, x + 8, y + 8, 0.7, false); filigree(g, x + w - 8, y + 8, 0.7, true);
    g.textAlign = 'center'; g.font = '13px ' + FONT; g.fillStyle = sa.rift ? '#FFD45A' : '#E8C25A';
    g.fillText(sa.rift ? '황금 균열의 릴' : '운명의 릴', W / 2, y + 16);
    const rs = 78, gap = 10, rx0 = W / 2 - rs * 1.5 - gap;
    for (let i = 0; i < 3; i++) {
      const rx = rx0 + i * (rs + gap), ry = y + 24;
      g.fillStyle = '#07060a'; frameBox(g, rx, ry, rs, rs, 8); g.fill();
      g.save(); frameBox(g, rx, ry, rs, rs, 8); g.clip();
      if (!sa.stopped[i]) {
        const pos = sa.reelPos[i];
        for (let j = -1; j <= 1; j++) {
          const idx = ((Math.floor(pos) + j) % 8 + 8) % 8;
          const sym = D.SYMBOLS[idx].id;
          const oy = (pos % 1) * rs;
          g.globalAlpha = 0.55 * fade;
          g.drawImage(sa.rift ? A.symGold(sym, 128) : A.sym(sym, 128), rx + 4, ry + 4 + oy - j * rs, rs - 8, rs - 8);
        }
        g.globalAlpha = fade;
        g.fillStyle = 'rgba(11,10,15,0.35)'; g.fillRect(rx, ry, rs, rs);
      } else if (sa.shown[i]) {
        const b = sa.bounce[i];
        const off = -Math.sin(b * Math.PI) * 8 * b;
        const sym = sa.shown[i];
        const res = s.res;
        const matched = res && (res.kind === 'jackpot' || (res.kind === 'pair' && i !== res.odd));
        if (matched) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * fade; g.drawImage(A.glow(OF.Slot.symbol(sym).color, 128), rx - 10, ry - 10, rs + 20, rs + 20); g.restore(); }
        g.drawImage(sa.rift ? A.symGold(sym, 128) : A.sym(sym, 128), rx + 3, ry + 3 + off, rs - 6, rs - 6);
        if (res && res.kind === 'pair' && i === res.odd && s.state === 'prompt') { g.fillStyle = 'rgba(11,10,15,0.55)'; g.fillRect(rx, ry, rs, rs); }
      }
      g.restore();
      g.strokeStyle = PAL.gold; g.lineWidth = 1.5; frameBox(g, rx, ry, rs, rs, 8); g.stroke();
      // glyph label for accessibility (shape + text)
      if (sa.stopped[i] && sa.shown[i]) {
        const S = OF.Slot.symbol(sa.shown[i]);
        g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#F2E8D5'; g.textAlign = 'center';
        g.fillText(S.name, rx + rs / 2, ry + rs + 10);
      }
    }
    g.restore();
  }

  /* ------------------------------------------------------------ banners & cut-ins */
  function drawBanners(g) {
    let y = 370;
    for (const b of R.banners) {
      const k = b.t / b.dur;
      const ain = U.clamp01(b.t / 0.15), aout = U.clamp01((1 - k) / 0.2);
      const a = Math.min(ain, aout);
      const s = 0.8 + 0.2 * U.ease.outBack(ain);
      g.save(); g.globalAlpha = a;
      g.translate(W / 2, y); g.scale(s, s);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const big = !b.small;
      const hh = big ? (b.sub ? 74 : 52) : (b.sub ? 50 : 32);
      const gr = g.createLinearGradient(-W / 2, 0, W / 2, 0);
      gr.addColorStop(0, 'rgba(11,10,15,0)'); gr.addColorStop(0.2, 'rgba(11,10,15,0.85)'); gr.addColorStop(0.8, 'rgba(11,10,15,0.85)'); gr.addColorStop(1, 'rgba(11,10,15,0)');
      g.fillStyle = gr; g.fillRect(-W / 2, -hh / 2, W, hh);
      g.strokeStyle = hexA(b.col, 0.8); g.lineWidth = 1;
      g.beginPath(); g.moveTo(-150, -hh / 2); g.lineTo(150, -hh / 2); g.moveTo(-150, hh / 2); g.lineTo(150, hh / 2); g.stroke();
      if (b.foe) { const spr = A.foe(b.foe, null); g.drawImage(spr.img, -W / 2 + 22, -hh / 2 - 6, hh + 12, hh + 12); }
      const ty = b.sub ? -hh / 2 + (big ? 26 : 17) : 0;
      g.font = (big ? 30 : 18) + 'px ' + FONT;
      const txt = fitText(g, b.txt, b.foe ? 250 : 330, big ? 30 : 18, '#px ' + FONT);
      g.lineWidth = 5; g.strokeStyle = '#0B0A0F'; g.strokeText(txt, b.foe ? 20 : 0, ty);
      g.fillStyle = b.col; g.fillText(txt, b.foe ? 20 : 0, ty);
      if (b.sub) {
        const st = fitText(g, b.sub, b.foe ? 250 : 340, big ? 14 : 12, 'bold #px ' + FONT_B);
        g.fillStyle = '#F2E8D5'; g.fillText(st, b.foe ? 20 : 0, ty + (big ? 28 : 20));
      }
      g.restore();
      y += hh + 8;
    }
  }

  function drawCut(g, sim) {
    const c = R.cut;
    if (!c) return;
    const k = c.t / c.dur;
    g.save();
    if (c.kind === 'boss') {
      const ain = U.clamp01(c.t / 0.25), aout = U.clamp01((c.dur - c.t) / 0.35);
      const a = Math.min(ain, aout);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(11,10,15,0.75)'; g.fillRect(0, 0, W, H);
      const bh = 90 * a; g.fillStyle = '#000'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
      const img = A.img[A.BOSS_FILE[c.id]];
      const sz = 420 + 40 * k;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.7;
      g.drawImage(A.glow(D.BOSSES[c.id].color, 256), W / 2 - 260, 420 - 260 - 60, 520, 520); g.restore();
      if (img) g.drawImage(img, W / 2 - sz / 2, 360 - sz / 2 - (1 - ain) * 60, sz, sz);
      else g.drawImage(A.boss(c.id).img, W / 2 - sz / 2, 360 - sz / 2, sz, sz);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const nx = W / 2 + (1 - U.ease.outCubic(ain)) * 200;
      g.font = '15px ' + FONT_B; g.fillStyle = '#E8C25A'; g.fillText(c.title, nx, 590);
      g.font = '46px ' + FONT; g.lineWidth = 8; g.strokeStyle = '#0B0A0F'; g.strokeText(c.name, nx, 630);
      const tg = g.createLinearGradient(0, 606, 0, 654); tg.addColorStop(0, '#FFF1C2'); tg.addColorStop(1, '#C9A227');
      g.fillStyle = tg; g.fillText(c.name, nx, 630);
      g.font = 'bold 13px ' + FONT_B; g.fillStyle = '#F2E8D5';
      g.fillText(fitText(g, D.BOSSES[c.id].desc, 340, 13, 'bold #px ' + FONT_B), W / 2, 668);
    } else if (c.kind === 'awaken') {
      const f = D.FORMS[c.form];
      const img = A.img['hero_' + c.form];
      const a = Math.min(U.clamp01(c.t / 0.2), U.clamp01((c.dur - c.t) / 0.3));
      g.globalAlpha = a;
      g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(W / 2, 360); g.rotate(R.time * 0.5);
      g.globalAlpha = a * 0.9; const hs = 640 + 80 * k; g.drawImage(A.halo(512), -hs / 2, -hs / 2, hs, hs); g.restore();
      // ink burst wipe
      g.fillStyle = 'rgba(11,10,15,' + (0.8 * (1 - U.clamp01(c.t / 0.5))) + ')';
      g.fillRect(0, 0, W, H);
      const ik = U.ease.outCubic(U.clamp01((c.t - 0.1) / 0.6));
      const ih = 600 * (0.92 + 0.08 * ik), iw = ih * (640 / 960);
      g.globalAlpha = a * ik;
      if (img) g.drawImage(img, W / 2 - iw / 2, 360 - ih / 2 + (1 - ik) * 40, iw, ih);
      else { g.drawImage(A.portrait(c.form, 300), W / 2 - 150, 210, 300, 300); }
      g.globalAlpha = a;
      // white flash at transform moment
      if (c.t > 0.85 && c.t < 1.2) { g.fillStyle = 'rgba(255,255,255,' + (1 - (c.t - 0.85) / 0.35) * 0.8 + ')'; g.fillRect(0, 0, W, H); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '16px ' + FONT; g.fillStyle = f.glow; g.fillText(c.form + '차 각성', W / 2, 676);
      g.font = '44px ' + FONT; g.lineWidth = 8; g.strokeStyle = '#0B0A0F'; g.strokeText(f.name, W / 2, 714);
      const tg = g.createLinearGradient(0, 690, 0, 738); tg.addColorStop(0, '#FFF1C2'); tg.addColorStop(1, f.glow);
      g.fillStyle = tg; g.fillText(f.name, W / 2, 714);
      g.font = 'bold 13px ' + FONT_B; g.fillStyle = '#F2E8D5';
      g.fillText(f.role + ' · ' + f.skills.join(' / '), W / 2, 750);
      g.fillStyle = '#E8C25A'; g.fillText('공격력 대폭 상승 · 체력 50% 회복 · 스킬 교체', W / 2, 772);
    } else if (c.kind === 'jackpot') {
      const a = U.clamp01((c.dur - c.t) / 0.5);
      g.globalAlpha = a * 0.9;
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(W / 2, 232); g.rotate(-R.time);
      const hs = 300 + 500 * U.ease.outCubic(k); g.drawImage(A.halo(512), -hs / 2, -hs / 2, hs, hs); g.restore();
      const sz = 120 * U.ease.outBack(U.clamp01(c.t / 0.3));
      g.drawImage(A.sym(c.sym, 256), W / 2 - sz / 2, 470 - sz / 2, sz, sz);
    } else if (c.kind === 'ult') {
      const f = D.FORMS[c.form];
      const a = Math.min(U.clamp01(c.t / 0.1), U.clamp01((c.dur - c.t) / 0.3));
      g.globalAlpha = a;
      g.fillStyle = 'rgba(5,4,10,0.45)'; g.fillRect(0, 0, W, H);
      const gr = g.createLinearGradient(0, 330, 0, 410);
      gr.addColorStop(0, 'rgba(11,10,15,0)'); gr.addColorStop(0.5, hexA(f.glow, 0.5)); gr.addColorStop(1, 'rgba(11,10,15,0)');
      g.fillStyle = gr; g.fillRect(0, 330, W, 80);
      if (c.form > 0 && A.img['hero_' + c.form]) {
        const im = A.img['hero_' + c.form];
        g.save(); g.globalAlpha = a * 0.85;
        g.beginPath(); g.rect(0, 250, W, 240); g.clip();
        g.drawImage(im, W - 240 + (1 - U.clamp01(c.t / 0.2)) * 80, 220, 220, 330);
        g.restore();
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '36px ' + FONT; g.lineWidth = 7; g.strokeStyle = '#0B0A0F';
      const x = W / 2 - 40 + (1 - U.ease.outCubic(U.clamp01(c.t / 0.2))) * -120;
      g.strokeText(c.name, x, 372); g.fillStyle = '#FFF1C2'; g.fillText(c.name, x, 372);
    }
    g.restore();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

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
    shakeM: 0, shakeX: 0, shakeY: 0, trail: [], stains: [], decalG: null,
    comboPop: 0, comboShown: 0, time: 0, heroCv: null, hintT: 0, hintA: 0, hints: true, vibe: true, eliteSeen: {}, eliteBan: null, bgTheme: 0, bgVar: 0, bgFrom: null, bgFromVar: 0, bgFade: 0, themeBan: null,
    slotAnim: { reelPos: [0, 0, 0], stopped: [true, true, true], shown: [null, null, null], bounce: [0, 0, 0] },
    titleMode: false, bossIntro: null, reduced: false, maxParts: 300,
    act: new Map(), skip: {}, frameTxt: 0, laneFlip: false, corpses: [], slashes: [], hurtDir: 1, bgCache: {}, hudCache: null, safeB: 0, textMinY: 160,
  });

  R.init = function (cv) {
    R.cv = cv;
    R.g = cv.getContext('2d', { alpha: false });
    R.stains = [];
    R.decalG = { clearRect: () => { R.stains = []; } }; // kept for callers that reset the field
  };

  R.resize = function (cssW, cssH) {
    R.dpr = Math.min(2.5, G.devicePixelRatio || 1);
    R.scale = cssW / W;
    R.cv.width = Math.round(cssW * R.dpr);
    R.cv.height = Math.round(cssH * R.dpr);
    A.dpr = R.scale * R.dpr;
    R.bgCache = {}; R.hudCache = null;
    for (const k in A.cache) if (k.startsWith('bt:')) delete A.cache[k]; // re-bake battle sprites at the new scale
  };

  /* ------------------------------------------------------------ FX spawning */
  function part(o) {
    if (R.parts.length >= R.maxParts) R.parts.shift();
    o.t = 0;
    o.max = o.max || 0.6;
    if (o.rot === undefined) o.rot = 0;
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
  /** Ink stain on the ground: a pre-baked blot sprite that fades out (no full-screen decal layer to blit). */
  function ink(x, y, r) {
    if (R.stains.length >= 24) R.stains.shift();
    R.stains.push({ x, y, r, t: 0, max: 7, v: (U.rand() * 4) | 0, rot: U.rand() * 6.28 });
  }
  function stainSprite(v) {
    const key = 'stain' + v;
    if (A.cache[key]) return A.cache[key];
    const S = 96, c = A.canvas(S, S), g = c.getContext('2d');
    const r = U.RNG(17 + v * 31);
    g.fillStyle = 'rgba(8,6,12,0.55)';
    for (let i = 0; i < 7; i++) {
      const a = r() * 6.28, d = r() * S * 0.3;
      g.beginPath(); g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.5, S * (0.07 + r() * 0.16), 0, 7); g.fill();
    }
    return (A.cache[key] = c);
  }
  function drawStains(g) {
    for (const st of R.stains) {
      const a = st.t < st.max - 2 ? 1 : (st.max - st.t) / 2;
      g.globalAlpha = U.clamp01(a);
      const d = st.r * 2.4;
      g.drawImage(stainSprite(st.v), st.x - d / 2, st.y - d / 4, d, d / 2);
    }
    g.globalAlpha = 1;
  }
  /**
   * Floating text. Numbers ride lanes (target x ± 40px: left/right alternate), rise for 0.45s then fade;
   * every further text spawned in the same frame is pushed up 18px so "21", "-14", "막힘!" never pile up.
   */
  function text(x, y, s, col, size, o) {
    o = o || {};
    if (R.texts.length > 60) R.texts.shift();
    let lx = x;
    if (o.lane === 'auto') { R.laneFlip = !R.laneFlip; lx = x + (R.laneFlip ? 40 : -40); }
    else if (typeof o.lane === 'number') lx = x + o.lane;
    const idx = R.frameTxt++;
    if (idx >= 2) { // 3+ in one frame: smaller font and a tighter lane so they never overlap
      size = Math.round(size * 0.78);
      for (let i = R.texts.length - 1, n = 0; i >= 0 && n < 2; i--, n++) if (R.texts[i].frame === R.frameNo) { R.texts[i].size = Math.round(R.texts[i].size * 0.85); R.texts[i].small = true; }
      if (o.lane === 'auto') lx = x + (lx - x) * 0.7;
    }
    const yy = y + 18 * Math.min(6, idx); // stack downward, away from the name tag above the head
    R.texts.push(Object.assign({ x: lx, y: yy, s, col, size, t: 0, rise: 0.45, max: 0.7, vy: -70, frame: R.frameNo }, o, { lane: undefined }));
  }
  function ring(x, y, r0, r1, col, dur, w) { R.rings.push({ x, y, r0, r1, col, t: 0, dur, w: w || 4 }); }
  function banner(txt, sub, col, dur, o) { R.banners.push(Object.assign({ txt, sub, col: col || PAL.gold, t: 0, dur: dur || 1.4 }, o || {})); }
  R.banner = banner;
  function flash(col, a) { R.flash = { col, a: Math.max(R.flash ? R.flash.a : 0, a) }; }
  /** Short haptic pulse on supporting devices (setting toggle; ignored where unsupported or before a user gesture). */
  function vibe(pat) {
    if (!R.vibe || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(pat); } catch (e) { /* unsupported */ }
  }
  R.vibeFn = vibe;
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
        text(e.x, e.y - 30, U.fmt(e.dmg), col, e.crit ? 24 : big ? 22 : 15, { crit: e.crit, big, lane: 'auto', owner: e.id });
        burst(e.x, e.y, e.crit ? 10 : big ? 12 : 5, e.crit ? '#FFD45A' : D.FORMS[p.form].glow, e.crit ? 260 : 180, { life: 0.35, size: 2.5 });
        if (e.crit) { burst(e.x, e.y, 6, '#ffffff', 340, { life: 0.25, size: 2 }); ring(e.x, e.y, 6, 40, '#FFD45A', 0.25, 3); }
        if (big) ring(e.x, e.y, 10, 54, '#FF8A4C', 0.3, 4);
        break;
      }
      case 'swing': if (R.used) R.used.tap = 1; if (R.slashes.length < 6) R.slashes.push({ step: e.step, form: e.form, t: 0, dur: 0.2 }); break;
      case 'enemyStrike': actor(e.id).lunge = 0.22; break;
      case 'enemyShoot': {
        let best = null, bd = 30;
        for (const o of sim.enemies) { if (o.dead) continue; const d = U.dist(o.x, o.y, e.x, e.y); if (d < bd) { bd = d; best = o; } }
        if (best) actor(best.id).lunge = 0.22;
        break;
      }
      case 'telegraph': if (sim.bossRef && !sim.bossRef.dead) actor(sim.bossRef.id).lunge = 0.22; break;
      case 'kill': {
        if (e.elite && !e.boss) vibe(35);
        const o = sim.enemies.find((q) => q.x === e.x && q.y === e.y && q.dead);
        if (!e.boss && e.foe !== 'ledger' && R.corpses.length < 12) {
          const h = o ? D.spriteH(o) : (D.SPRITE_H.foe[e.foe] || 100);
          R.corpses.push({ kind: 'foe', id: e.foe, mut: e.mut || null, h, x: e.x, fy: e.y + h * 0.35, t: 0, dur: 0.5, dir: e.x < p.x ? -1 : 1 });
        }
        if (o) R.act.delete(o.id);
        ink(e.x, e.y + 26, (e.r || 16) * 1.8);
        burst(e.x, e.y, e.boss ? 60 : e.elite ? 26 : 14, e.mut ? D.MUTATIONS[e.mut].color : '#2a1f3a', e.boss ? 360 : 200, { life: 0.8, size: 4, kind: 'ink', add: false, drag: 2.5 });
        burst(e.x, e.y, e.elite ? 16 : 7, PAL.gold, 220, { life: 0.7, size: 2.2, kind: 'leaf', gy: 120, drag: 2 });
        if (e.gold && !e.silent) text(e.x + 10, e.y + 6, '+' + e.gold, '#E8C25A', 12, { vy: -40, max: 0.7, coin: true });
        if (e.mut === 'gold') { burst(e.x, e.y, 30, '#FFD45A', 300, { life: 1.0, size: 3, kind: 'leaf', gy: 160 }); text(e.x, e.y - 30, '황금 변이 ×3', '#FFD45A', 16, { max: 1.2 }); }
        break;
      }
      case 'split': burst(e.x, e.y, 12, PAL.violet, 200, { life: 0.5 }); break;
      case 'heavy': { if (R.used) R.used.heavy = 1; R.lastHeavy = R.time;
        const col = D.FORMS[p.form].glow;
        shake(e.lv === 2 ? 14 : 7);
        ring(e.x, e.y, 20, e.lv === 2 ? e.r : 150, col, e.lv === 2 ? 0.45 : 0.3, e.lv === 2 ? 10 : 6);
        if (e.lv === 2) {
          ring(e.x, e.y, 10, e.r * 0.7, '#ffffff', 0.3, 4);
          flash(col, 0.3); vibe(25); // flash tier: heavy2 0.3 < ult 0.5 < jackpot 0.6 (+ slow-mo lens)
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
        if (!R.reduced) shake(e.dmg > 20 ? 8 : 5); // short camera shake (off with the motion setting)
        flash('#C2263B', 0.08); R.hurtVig = 1; // one-frame red edge vignette
        R.hurtDir = U.rand() < 0.5 ? -1 : 1;
        text(e.x, e.y - 90, '-' + U.fmt(e.dmg), '#FF4A5A', 18, { lane: -44 });
        burst(e.x, e.y, 12, '#C2263B', 220, { life: 0.4, add: false });
        OF.Audio.play('hurt');
        break;
      case 'reflect': text(e.x, e.y - 24, '반사!', '#FF4A5A', 14, { max: 0.6 }); ring(e.x, e.y, 10, 36, '#FF3B2C', 0.2, 3); break;
      case 'mirrorBreak': burst(e.x, e.y, 22, '#FFB0B0', 300, { life: 0.6, kind: 'shard' }); text(e.x, e.y - 34, '가시털 꺾임!', '#FFD45A', 16, { max: 0.9 }); shake(6); OF.Audio.play('shield'); break;
      case 'blocked': if (e.boss) text(e.x, e.y - 64, '막힘 — 강타!', '#C9A227', 13, { max: 0.7, vy: -40 }); ring(e.x, e.y, e.boss ? 60 : 26, e.boss ? 66 : 32, '#C9A227', 0.2, 3); OF.Audio.play('block'); break;
      case 'immune': text(e.x, e.y - 30, '분신을 먼저!', '#F2E8D5', 13, { max: 0.6 }); break;
      case 'shieldCrack': ring(e.x, e.y, 20, 80, PAL.gold, 0.3, 5); burst(e.x, e.y, 18, PAL.gold, 300, { kind: 'shard', life: 0.6 }); OF.Audio.play('shield'); text(e.x, e.y - 50, '결계 균열!', '#FFD45A', 16, { max: 0.8 }); break;
      case 'heavyFreeze': flash('#FFFFFF', 0.22); shake(14); ring(e.x, e.y, 16, 160, '#FFF1C2', 0.35, 7); text(e.x, e.y - 84, '관통 파쇄!', '#FFF1C2', 22, { big: true, max: 0.9, lane: 0 }); break;
      case 'shieldBreak': ring(e.x, e.y, 20, 110, '#FFD45A', 0.4, 6); burst(e.x, e.y, 34, '#FFD45A', 380, { kind: 'shard', life: 0.8 }); flash('#FFD45A', 0.25); shake(10); OF.Audio.play('shield'); text(e.x, e.y - 50, '결계 파쇄!', '#FFFFFF', 20, { max: 1.0, big: true }); break;
      case 'explode': burst(e.x, e.y, 22, '#F2E8D5', 260, { life: 0.5 }); ring(e.x, e.y, 10, 50, '#FF6B2C', 0.3, 5); OF.Audio.play('explode'); break;
      case 'bombBlast': burst(e.x, e.y, 60, '#FF6B2C', 500, { life: 0.9, size: 5 }); ring(e.x, e.y, 20, 420, '#FF6B2C', 0.6, 14); flash('#FF6B2C', 0.6); OF.Audio.play('explode'); banner('등롱 대폭발', '시한 안에 끊어라', '#FF6B2C', 1.2, { small: true }); break;
      case 'zoneBlast':
        if (e.kind === 'circle') { ring(e.x, e.y, 10, e.r * 1.2, '#FF6B2C', 0.35, 8); burst(e.x, e.y, 26, '#5a3a20', 300, { kind: 'ink', add: false, life: 0.6, size: 5, gy: 200, up: 60 }); }
        else R.lines.push({ kind: e.kind === 'hline' ? 'slashH' : 'slashV', x: e.x, y: e.y, w: e.w, h: e.h, t: 0, dur: 0.35, col: '#FF6B2C' });
        OF.Audio.play('heavy1');
        break;
      case 'mutant': text(e.x, Math.max(e.y, 140), D.MUTATIONS[e.mut].name + '!', D.MUTATIONS[e.mut].color, 15, { max: 1.4, vy: -20 }); break;
      case 'elite': if (!R.eliteSeen[e.foe]) { R.eliteSeen[e.foe] = 1; R.eliteBan = { foe: e.foe, t: 0, dur: 2.0 }; } break; // top plate, once per run per foe
      case 'revive': burst(e.x, e.y, 20, '#B8F4FF', 260, { kind: 'shard', life: 0.6 }); text(e.x, e.y - 30, '유리 변이 부활', '#B8F4FF', 14); break;
      case 'comboTier': {
        const T = D.COMBO_TIERS[e.tier];
        banner(T.at + ' 연격 · ' + T.name, '피해 +' + Math.round(T.dmg * 100) + '%' + (T.aspd ? ' · 공속 +' + Math.round(T.aspd * 100) + '%' : ''), T.color, 1.1, { small: true, tier: true });
        flash(T.color, [0.12, 0.18, 0.26, 0.3][e.tier] || 0.18); OF.Audio.play('tier', { tier: e.tier });
        // tiered feel: 10 → jade ring, 25 → violet double ring + shake, 50+ → ember triple ring, heavy shake, background tremor while held
        { const pp = sim.p, n = Math.min(3, e.tier + 1);
          for (let i = 0; i < n; i++) ring(pp.x, pp.y - 40, 18 + i * 14, 150 + i * 70, T.color, 0.45 + i * 0.1, 5 - i);
          burst(pp.x, pp.y - 40, 14 + e.tier * 14, T.color, 260 + e.tier * 90, { kind: 'spark', life: 0.5 });
          shake([2, 6, 12, 16][e.tier] || 6); }
        break;
      }
      case 'thunder': R.lines.push({ kind: 'bolt', x: e.x, y: e.y, t: 0, dur: 0.3, col: '#BFE8FF', seed: U.rand() * 99 }); flash('#BFE8FF', 0.2); burst(e.x, e.y, 16, '#BFE8FF', 300); break;
      case 'critBurst': ring(e.x, e.y, 8, 62, PAL.jade, 0.25, 4); break;
      case 'critKill': text(e.x, e.y - 40, '치명!', '#FFD45A', 20, { max: 0.6 }); break;
      case 'heal': text(e.x, e.y - 40, '+' + U.fmt(e.amount), PAL.jade, 15); burst(e.x, e.y, 10, PAL.jade, 120, { up: 60, life: 0.7 }); break;
      case 'payHp': text(e.x, e.y - 40, '피 -' + U.fmt(e.amount), '#FF4A5A', 15); break;
      case 'contract': { const C = D.CONTRACTS.find((q) => q.id === e.id); const col = e.id === 'po' ? '#FF8A4C' : e.id === 'su' ? '#35E0A1' : '#FFD45A';
        flash(col, 0.3); ring(p.x, p.y - 60, 20, 220, col, 0.5, 6); burst(p.x, p.y - 60, 30, col, 300, { life: 0.6 });
        const lv = e.lv || 1, up = lv > (e.from | 0) && (e.from | 0) > 0;
        if (up) { ring(p.x, p.y - 60, 30, 280, '#F2E8D5', 0.6, 3); burst(p.x, p.y - 60, 24, '#F2E8D5', 260, { life: 0.7 }); flash(col, 0.4); OF.Audio.play('goldGrade'); }
        banner(C.mark + ' Lv' + lv + (up ? ' 승급!' : lv >= D.CONTRACT_MAX && e.from >= D.CONTRACT_MAX ? ' (최대)' : '') + ' · ' + C.name, D.contractDesc(C, lv) + (e.n > 1 ? ' (누적 ×' + e.n + ')' : ''), col, up ? 1.6 : 1.3, { small: true });
        OF.Audio.play('tier', { tier: up ? 1 : 0 }); break; }
      case 'stageStart': {
        const th = D.THEMES[e.theme];
        const v = (e.stage - 1) % 4, newTheme = R.bgTheme !== e.theme;
        if (newTheme || R.bgVar !== v) { R.bgFrom = R.bgTheme; R.bgFromVar = R.bgVar; R.bgFade = 1; R.bgTheme = e.theme; R.bgVar = v; } // 0.8s crossfade
        if (newTheme || e.stage === 1) R.themeBan = { name: th.name, col: th.accent, idx: e.theme, t: 0, dur: 1.2 };
        if (e.boss) break;
        banner('제 ' + e.stage + ' 관문', th.name + (e.risky ? ' · 위험한 길' : ''), e.risky ? '#FF3B2C' : PAL.gold, 1.3);
        if (e.rift) { banner('황금 균열!', '잭팟 확률 급상승 · 모든 심볼이 금빛', '#FFD45A', 2.2); flash('#FFD45A', 0.4); }
        OF.Audio.play('gong');
        break;
      }
      case 'stageClear': if (!e.boss) banner('관문 돌파', null, PAL.jade, 1.0); // boss stages show the purification banner instead
        burst(W / 2, 400, 30, PAL.gold, 260, { kind: 'leaf', gy: 100, life: 1.2 }); break;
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
      case 'bossDown': R.cut = null; R.purify = { t: 0, stage: e.stage, souls: e.souls || 0 }; R.texts = []; // the banner owns the centre
        for (let i = 0; i < 3; i++) burst(e.x, e.y - 40 + i * 20, 46, i === 1 ? '#1a1422' : '#0B0A0F', 300 + i * 120, { kind: 'ink', add: false, life: 1.6, size: 6 + i, drag: 1.6, gy: 60 }); // ink burst
 if (D.BOSSES[e.id]) { const bh = D.SPRITE_H.boss[e.id] || 250; R.corpses.push({ kind: 'boss', id: e.id, mut: null, h: bh, x: e.x, fy: e.y + bh * 0.42, t: 0, dur: 1.1, dir: 1 }); } flash('#FFFFFF', 0.9); shake(24); for (let i = 0; i < 5; i++) ring(e.x, e.y, 10 + i * 10, 300 + i * 60, i % 2 ? PAL.gold : '#ffffff', 0.6 + i * 0.15, 8); burst(e.x, e.y, 90, PAL.gold, 520, { kind: 'leaf', life: 1.6, gy: 80 }); OF.Audio.play('explode'); OF.Audio.play('win'); break;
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
        flash('#FFD45A', 0.6); shake(12); vibe([40, 30, 60]);
        R.slowFx = 1; // 0.2s slow-motion: effects run at the sim's slowed clock + a contracting gold lens
        { const L = R.slotSheet(false); burst(L.cx, L.cy, 70, '#FFD45A', 520, { kind: 'leaf', life: 1.6, gy: 220, size: 3.5, up: 300 }); }
        OF.Audio.play('jackpot');
        break;
      }
      case 'pair': { const S = SYM_NAME[e.sym]; banner(S.name + '×2', S.two, S.color, 1.4, { small: true }); OF.Audio.play('pair'); break; }
      case 'slotNone': text(W / 2, R.slotSheet(false).y - 18, '꽝 — 운기 30% 환급 · 다음 잭팟 확률↑', '#B9B2C9', 13, { max: 1.3, vy: -10 }); OF.Audio.play('none'); break;
      case 'sealed': banner('슬롯 봉인', '저주를 거는 적을 처치하라', '#7A5CFF', 1.6, { small: true }); break;
      case 'feverEnd': break;
      case 'ult': {
        const f = D.FORMS[e.form];
        R.cut = { kind: 'ult', name: e.name, form: e.form, t: 0, dur: 1.0 };
        flash(f.glow, 0.5); OF.Audio.play('ult');
        break;
      }
      case 'ultSlash': R.lines.push({ kind: 'ultSlash', t: 0, dur: 0.6, col: '#FFFFFF' }); flash('#FFFFFF', 0.5); shake(18); break;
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
      case 'relic': { // acquisition: card flip 0.25s → grade halo; 紅 adds flash + slow-mo (sim) + ink stamp + its own sound
        const G = D.GRADES[e.grade | 0];
        R.relicGet = { id: e.id, grade: e.grade | 0, t: 0, dur: e.grade === 2 ? 1.6 : e.grade === 1 ? 1.2 : 0.9 };
        if (e.grade === 2) { flash(G.color, 0.35); OF.Audio.play('hong'); vibe([30, 40, 60]); }
        else if (e.grade === 1) OF.Audio.play('goldGrade');
        else OF.Audio.play('coin');
        break;
      }
      case 'shopBuy': if (e.kind !== 'relic') OF.Audio.play('coin'); break;
      case 'setBonus': { const F = D.FAMILIES.find((q) => q.id === e.fam);
        R.setFx = { fam: e.fam, t: 0, dur: 1.4 }; R.relicGet = null; flash(F.color, 0.45); shake(14); // the set burst takes over from the card
        ring(W / 2, 270, 20, 300, F.color, 0.6, 8); ring(W / 2, 270, 10, 200, '#F2E8D5', 0.45, 3); burst(W / 2, 270, 46, F.color, 420, { life: 0.9 });
        banner(F.mark + ' 세트 완성', F.desc, F.color, 1.8, { small: true }); OF.Audio.play('setBonus'); vibe([40, 30, 80]); break; }
      case 'setProc': if (e.fam === 'su') text(p.x, p.y - 70, '守 +12%', PAL.jade, 15); else text(p.x, p.y - 70, '運 무료 재굴림', '#FFD45A', 14); break;
      case 'shake': shake(e.m); break;
      case 'foxBead': text(e.x, e.y - 20, '운기 +15', PAL.gold, 13); break;
      case 'goldBurst': burst(e.x, e.y, 20, '#FFD45A', 260, { kind: 'leaf', gy: 200, life: 1 }); text(e.x, e.y - 20, '+20', '#FFD45A', 14); break;
      case 'resealed': banner('재봉인', '혼서가 다시 나타난다', '#7A5CFF', 1.2, { small: true }); break;
      case 'windup': break;
    }
  };

  /* ------------------------------------------------------------ frame */
  R.update = function (dt0, sim) {
    R.time += dt0;
    if (R.slowFx > 0) R.slowFx = Math.max(0, R.slowFx - dt0 / 0.45);
    if (R.purify) { R.purify.t += dt0; if (!sim || (!sim.purify && R.purify.t > 0.3)) R.purify = null; }
    // during the sim's slow-motion the effects run on the slowed clock too, so the 0.2s jackpot slow-mo reads on screen
    const dt = sim && sim.slowT > 0 ? dt0 * sim.slowScale : dt0;
    for (const p of R.parts) {
      p.t += dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k + (p.gy || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += dt * 6;
    }
    R.parts = R.parts.filter((p) => p.t < p.max);
    R.frameTxt = 0; R.frameNo = (R.frameNo || 0) + 1;
    for (const t of R.texts) { t.t += dt; if (t.t < (t.rise || 0.45)) t.y += t.vy * dt; }
    R.texts = R.texts.filter((t) => t.t < t.max);
    for (const r of R.rings) r.t += dt;
    R.rings = R.rings.filter((r) => r.t < r.dur);
    for (const l of R.lines) l.t += dt;
    R.lines = R.lines.filter((l) => l.t < l.dur);
    for (const c of R.corpses) c.t += dt;
    R.corpses = R.corpses.filter((c) => c.t < c.dur);
    for (const c of R.slashes) c.t += dt;
    R.slashes = R.slashes.filter((c) => c.t < c.dur);
    for (const a of R.act.values()) if (a.lunge > 0) a.lunge = Math.max(0, a.lunge - dt);
    if (R.act.size > 64) R.act.clear();
    for (const b of R.banners) b.t += dt;
    R.banners = R.banners.filter((b) => b.t < b.dur);
    if (R.banners.length > 4) R.banners.splice(0, R.banners.length - 4);
    if (R.cut) { R.cut.t += dt; if (R.cut.t >= R.cut.dur) R.cut = null; }
    if (R.hurtEdge > 0) R.hurtEdge = Math.max(0, R.hurtEdge - dt * 1.2);
    if (R.flash) { R.flash.a -= dt * 2.2; if (R.flash.a <= 0) R.flash = null; }
    R.shakeM *= Math.exp(-dt * 9);
    if (R.shakeM < 0.3) R.shakeM = 0;
    const m = R.reduced ? 0 : R.shakeM; // motion setting: camera shake off
    R.shakeX = (U.rand() - 0.5) * 2 * m; R.shakeY = (U.rand() - 0.5) * 2 * m;
    if (R.bgFade > 0) R.bgFade = Math.max(0, R.bgFade - dt / 0.8);
    if (R.themeBan) { R.themeBan.t += dt; if (R.themeBan.t >= R.themeBan.dur) R.themeBan = null; }
    if (R.eliteBan) { R.eliteBan.t += dt; if (R.eliteBan.t >= R.eliteBan.dur) R.eliteBan = null; }
    if (R.relicGet) { R.relicGet.t += (sim && sim.slowT > 0 ? dt * sim.slowScale : dt); if (R.relicGet.t >= R.relicGet.dur) R.relicGet = null; }
    if (R.setFx) { R.setFx.t += dt; if (R.setFx.t >= R.setFx.dur) R.setFx = null; }
    for (const st of R.stains) st.t += dt;
    if (R.stains.length && R.stains[0].t >= R.stains[0].max) R.stains = R.stains.filter((st) => st.t < st.max);
    if (sim) {
      const p = sim.p;
      if (R.hints && R.hintA > 0) {
        if (sim.phase === 'battle') R.hintT = (R.hintT || 0) + dt;
        const u = R.used || (R.used = {});
        if (Math.abs(p.vx) > 60 || p.dashT > 0) u.move = 1;
        const done = R.hintT > 8 || (u.tap && u.heavy && u.move);
        if (done) R.hintA = Math.max(0, R.hintA - dt / 0.6);
      }
      if (R.warmForm !== p.form) { // bake idle + attack pose up front so the first strike never hitches
        R.warmForm = p.form;
        const fg = p.form > 0 ? D.FORMS[p.form].glow : null;
        A.battle('hero', p.form, null, heroH(p.form), fg); A.battle('hero', p.form, 'atk', heroH(p.form), fg);
      }
      // afterimage trail
      const want = p.dashT > 0 || sim.fever > 0 || sim.comboTier >= 1 || p.ultT > 0;
      const tl = sim.comboTier >= 2 || p.dashT > 0 || sim.fever > 0 || p.ultT > 0 ? 5 : sim.comboTier === 1 ? 4 : 3; // afterimage count by tier
      if (want) { R.trail.unshift({ x: p.x, y: p.y, a: 1 }); if (R.trail.length > tl) R.trail.length = tl; } // current + up to 4 afterimages
      if (sim.comboTier >= 2 && sim.phase === 'battle') R.shakeM = Math.max(R.shakeM, sim.comboTier >= 3 ? 2.2 : 1.2); // background tremor
      else if (R.trail.length) R.trail.pop();
      if (sim.combo !== R.comboShown) { if (sim.combo > R.comboShown) R.comboPop = 1; R.comboShown = sim.combo; }
      R.comboPop = Math.max(0, R.comboPop - dt * 5);
      const sa = R.slotAnim;
      for (let i = 0; i < 3; i++) { if (!sa.stopped[i]) sa.reelPos[i] += dt * 22; sa.bounce[i] = Math.max(0, sa.bounce[i] - dt * 4); }
      if (sa.jack > 0) sa.jack -= dt;
      // ambient particles
      ambient(dt, sim.plan ? sim.plan.theme : 0);
      if (sim.fever > 0 && U.rand() < dt * 30) part({ x: U.rand() * W, y: -5, vx: 0, vy: 420 + U.rand() * 300, size: 1, color: 'rgba(255,212,90,0.6)', max: 1.4, drag: 0, kind: 'streak', add: true });
      for (const e of sim.enemies) if (e.burnT > 0 && U.rand() < dt * 14) part({ x: e.x + (U.rand() - 0.5) * e.r, y: e.y, vx: 0, vy: -50, size: 2.5, color: PAL.ember, max: 0.5, drag: 1, kind: 'spark', add: true });
    }
  };

  R.draw = function (sim, alpha, mode) {
    const g = R.g;
    const k = R.scale * R.dpr;
    // no per-frame clear in battle: the opaque background copy overwrites every pixel
    if (mode === 'title' || !sim || R.skip.bg) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PAL.ink; g.fillRect(0, 0, R.cv.width, R.cv.height); }
    g.setTransform(k, 0, 0, k, 0, 0);
    if (mode === 'title' || !sim) { setFlash(null); drawTitle(g); return; }
    // full-screen awakening cut-in: the world is hidden, so it is not rendered at all (frozen)
    const c = R.cut;
    if (c && c.kind === 'awaken' && c.t > 0.2 && c.t < c.dur - 0.3) { setFlash(null); drawCut(g, sim); return; }
    const boss = sim.bossRef;
    R.textMinY = boss && !boss.dead && boss.state !== 'enter' ? 214 : 162;
    const X = R.skip;
    if (!X.bg) drawBg(g, sim);
    g.save();
    g.translate(R.shakeX, R.shakeY);
    if (!X.decal) drawStains(g);
    if (!X.zones) { drawZones(g, sim); drawPZones(g, sim); }
    if (!X.actors) { drawCorpses(g); drawEnemies(g, sim, alpha); drawPlayer(g, sim, alpha); }
    if (!X.fx) { drawSlashes(g, sim); drawSpirits(g, sim); drawBolts(g, sim, alpha); drawShots(g, sim, alpha); drawLines(g, sim); }
    if (!X.parts) { drawParts(g); drawRings(g); }
    if (!X.texts) drawTexts(g);
    g.restore();
    if (!X.screen) drawScreenFx(g, sim);
    if (!X.hud) drawHUD(g, sim);
    if (!X.slot) drawSlot(g, sim);
    if (!X.banners) { drawPurify(g, sim); drawBanners(g); drawThemeBan(g); drawEliteBan(g); drawRelicGet(g); drawSetFx(g); }
    if (!X.cut) drawCut(g, sim);
    setFlash(R.flash && !X.flash ? R.flash : null);
  };

  /** Screen flash lives on a DOM layer (compositor opacity) instead of a full-screen canvas fill. */
  let flashCol = '', flashA = -1;
  function setFlash(f) {
    const el = R.flashEl;
    const a = f ? Math.round(U.clamp01(f.a) * 100) / 100 : 0;
    if (!el) { if (f) { const g = R.g; g.globalAlpha = a; g.fillStyle = f.col; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } return; }
    if (f && f.col !== flashCol) { flashCol = f.col; el.style.background = f.col; }
    if (a !== flashA) { flashA = a; el.style.opacity = a; el.style.visibility = a > 0 ? 'visible' : 'hidden'; }
  }
  R.setFlash = setFlash;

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
  /** Static battlefield (art + mist + top vignette + ground shade) baked once per theme/scale, then blitted. */
  function bgLayer(theme, v) {
    const k = R.scale * R.dpr;
    const key = theme + ':' + (v | 0) + ':' + k.toFixed(3);
    if (R.bgCache[key]) return R.bgCache[key];
    // keep only the canvases still on screen (current + crossfade source)
    const live = [R.bgTheme + ':' + R.bgVar, R.bgFrom + ':' + R.bgFromVar];
    for (const kk of Object.keys(R.bgCache)) if (live.indexOf(kk.split(':').slice(0, 2).join(':')) < 0) delete R.bgCache[kk];
    A.dropBg(live);
    // exactly the main canvas size, opaque: the per-frame blit is a 1:1 copy (no filtering, no blending)
    const c = A.canvas(R.cv.width, R.cv.height), g = c.getContext('2d', { alpha: false });
    g.fillStyle = PAL.ink; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    g.drawImage(A.bg(theme, 780, 1688, v), -6, -8, W + 12, H + 16);
    g.globalAlpha = 0.07;
    for (let i = 0; i < 3; i++) {
      const y = 260 + i * 170;
      const gr = g.createLinearGradient(0, y - 40, 0, y + 40);
      gr.addColorStop(0, 'rgba(242,232,213,0)'); gr.addColorStop(0.5, '#F2E8D5'); gr.addColorStop(1, 'rgba(242,232,213,0)');
      g.fillStyle = gr; g.fillRect(0, y - 40, W, 80);
    }
    g.globalAlpha = 1;
    // top 15% vignette so the HUD and the enemy line separate from the painting
    const tv = g.createLinearGradient(0, 0, 0, H * 0.15 + 40);
    tv.addColorStop(0, 'rgba(11,10,15,0.92)'); tv.addColorStop(0.7, 'rgba(11,10,15,0.55)'); tv.addColorStop(1, 'rgba(11,10,15,0)');
    g.fillStyle = tv; g.fillRect(0, 0, W, H * 0.15 + 40);
    // side vignette
    const sv = g.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.48, H * 0.72);
    sv.addColorStop(0, 'rgba(11,10,15,0)'); sv.addColorStop(1, 'rgba(11,10,15,0.55)');
    g.fillStyle = sv; g.fillRect(0, 0, W, H);
    // ground shade (hero lane)
    const gl = g.createLinearGradient(0, 600, 0, H);
    gl.addColorStop(0, 'rgba(11,10,15,0)'); gl.addColorStop(1, 'rgba(11,10,15,0.6)');
    g.fillStyle = gl; g.fillRect(0, 600, W, H - 600);
    return (R.bgCache[key] = c);
  }

  function drawBg(g, sim) {
    const t = R.time;
    const k = R.scale * R.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); // static layer: device-pixel copy, unaffected by screen shake
    g.drawImage(bgLayer(R.bgTheme, R.bgVar), 0, 0);
    if (R.bgFade > 0 && R.bgFrom !== null) { g.globalAlpha = R.bgFade; g.drawImage(bgLayer(R.bgFrom, R.bgFromVar), 0, 0); g.globalAlpha = 1; }
    g.setTransform(k, 0, 0, k, R.shakeX * k, R.shakeY * k);
    if (R.bgTheme === 4 || (R.bgFrom === 4 && R.bgFade > 0)) { // the imugi's body passes slowly under the pond (45s per crossing)
      const a = R.bgTheme === 4 ? 1 - R.bgFade : R.bgFade, ph = (R.time / 45) % 1;
      g.globalAlpha = 0.55 * a; g.drawImage(A.serpentShadow(), -380 + ph * (W + 400), 690 + Math.sin(R.time * 0.3) * 10, 360, 90); g.globalAlpha = 1;
    }
    drawFog(g, R.bgTheme, R.bgFade > 0 ? 1 - R.bgFade : 1);
    if (R.bgFade > 0 && R.bgFrom !== null && R.bgFrom !== R.bgTheme) drawFog(g, R.bgFrom, R.bgFade);
    if (sim.rift) { g.globalCompositeOperation = 'overlay'; g.fillStyle = 'rgba(255,200,60,0.25)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    if (sim.comboTier >= 2) { // edge glow instead of a full-screen additive fill (cheap to raster)
      const T = D.COMBO_TIERS[sim.comboTier];
      g.globalAlpha = 0.35 + 0.2 * Math.sin(t * 10);
      g.strokeStyle = T.color; g.lineWidth = 4; g.strokeRect(2, 120, W - 4, H - 124);
      g.globalAlpha = 1;
    }
  }

  // three parallax fog strips per theme: far = slow + faint, near = faster + denser
  const FOG = [[300, 70, 5, 0.16], [470, 96, 11, 0.13], [640, 120, 19, 0.11]];
  function drawFog(g, theme, a) {
    if (a <= 0.01) return;
    const n = theme === 2 ? 2 : 3; // the snow pass already carries snowfall: two strips
    for (let i = 0; i < n; i++) {
      const L = FOG[i], img = A.fogStrip(theme, i), tw = 520;
      const x = -((R.time * L[2] + i * 140) % tw);
      g.globalAlpha = L[3] * a;
      g.drawImage(img, x, L[0] - L[1] / 2, tw, L[1]);
      g.drawImage(img, x + tw, L[0] - L[1] / 2, tw, L[1]);
    }
    g.globalAlpha = 1;
  }
  /** Relic acquisition: the card flips in (0.25s), then a grade-coloured halo; 紅 gets particles + an ink stamp. */
  function drawRelicGet(g) {
    const q = R.relicGet; if (!q) return;
    const G = D.GRADES[q.grade], r = D.RELIC_BY_ID[q.id]; if (!r) return;
    const cx = W / 2, cy = 300, flip = Math.min(1, q.t / 0.25), out = U.clamp01((q.dur - q.t) / 0.25);
    g.save(); g.globalAlpha = out;
    if (flip >= 1 && q.grade > 0) { // halo
      const k = Math.min(1, (q.t - 0.25) / 0.3), rr = 70 + k * 30;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = out * (q.grade === 2 ? 0.85 : 0.6);
      g.drawImage(A.glow(G.color, 128), cx - rr * 1.3, cy - rr * 1.3, rr * 2.6, rr * 2.6);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = out;
      if (q.t - 0.25 < dt0Safe() * 1.5 && !q.burst) { q.burst = 1; burst(cx, cy, q.grade === 2 ? 40 : 18, G.color, q.grade === 2 ? 320 : 200, { life: 0.8 }); ring(cx, cy, 30, q.grade === 2 ? 180 : 120, G.color, 0.45, 4); }
    }
    // card (flip = horizontal scale through 0)
    g.translate(cx, cy); g.scale(Math.max(0.04, flip < 0.5 ? 1 - flip * 2 : (flip - 0.5) * 2), 1);
    const back = flip < 0.5;
    g.fillStyle = back ? '#1a1410' : '#16121c'; g.strokeStyle = back ? '#8a6a18' : G.color; g.lineWidth = 3;
    frameBox(g, -62, -80, 124, 160, 10); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (back) { g.font = '40px ' + FONT; g.fillStyle = '#8a6a18'; g.fillText('?', 0, 0); }
    else {
      g.font = '46px ' + FONT; g.fillStyle = r.cursed ? '#FF9A8A' : '#F2E8D5'; g.fillText((OF.UI && OF.UI.RELIC_GLYPH[q.id]) || '寶', 0, -18);
      g.font = '15px ' + FONT; g.fillStyle = G.color; g.fillText(fitText(g, r.name, 112, 15, '#px ' + FONT), 0, 36);
      g.font = 'bold 12px ' + FONT_B; g.fillText(G.name + '(' + G.han + ') 등급' + (r.fam ? ' · ' + D.FAMILIES.find((F) => F.id === r.fam).mark : ''), 0, 58);
    }
    g.restore();
    if (q.grade === 2 && q.t > 0.25) { // 紅 stamp slams onto the card's corner
      const k = U.clamp01((q.t - 0.25) / 0.18), sc = 2.2 - 1.2 * k;
      g.save(); g.globalAlpha = out * Math.min(1, k * 2); g.translate(cx + 50, cy - 64); g.rotate(-0.2); g.scale(sc, sc);
      g.fillStyle = 'rgba(194,20,40,0.92)'; frameBox(g, -20, -20, 40, 40, 4); g.fill();
      g.strokeStyle = '#F2E8D5'; g.lineWidth = 1.5; frameBox(g, -16, -16, 32, 32, 3); g.stroke();
      g.font = '26px ' + FONT; g.fillStyle = '#F2E8D5'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('紅', 0, 1);
      g.restore();
    }
  }
  function drawSetFx(g) {
    if (!R.setFx) return; // set completion: the family mark swells out of the burst, above the banner
    const F = D.FAMILIES.find((q2) => q2.id === R.setFx.fam), k = R.setFx.t / R.setFx.dur;
    g.save(); g.globalAlpha = U.clamp01(1 - k) * 0.9; g.font = (60 + k * 60) + 'px ' + FONT; g.fillStyle = F.color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalCompositeOperation = 'lighter'; g.fillText(F.mark, W / 2, 270); g.restore();
  }
  function dt0Safe() { return 1 / 60; }
  /** HUD: 3 pips per family (殺/守/運) in the gold block, x 278–336, above the 運気 row; a finished set glows. */
  function drawFamPips(g, sim) {
    const n = sim.famN || {}, sets = sim.sets || {};
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    D.FAMILIES.forEach((F, i) => {
      const x0 = 280 + i * 20, c = Math.min(D.SET_N, n[F.id] || 0), done = !!sets[F.id];
      for (let k = 0; k < D.SET_N; k++) {
        g.beginPath(); g.arc(x0 + k * 5.5, 57, 2.1, 0, 7);
        if (k < c) { g.fillStyle = F.color; g.fill(); } else { g.strokeStyle = 'rgba(242,232,213,0.35)'; g.lineWidth = 1; g.stroke(); }
      }
      if (done) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.3 * Math.sin(R.time * 5); g.drawImage(A.glow(F.color, 32), x0 - 6, 47, 23, 20); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.font = (done ? 'bold ' : '') + '10px ' + FONT; g.fillStyle = done ? F.color : c ? 'rgba(242,232,213,0.75)' : 'rgba(242,232,213,0.3)';
      g.fillText(F.mark, x0 + 5.5, 72);
    });
    g.restore();
    R.pipRect = { x0: 277, x1: 339, y0: 54, y1: 73 };
  }

  /** Elite intro: compact plate under the track (below the theme plate), not over the middle of the field. */
  function drawEliteBan(g) {
    const b = R.eliteBan; if (!b) return;
    const F = D.FOES[b.foe], a = Math.min(1, b.t / 0.15, (b.dur - b.t) / 0.3);
    const y0 = R.ELITE_BAN_Y, hh = 40;
    g.save(); g.globalAlpha = U.clamp01(a);
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(11,10,15,0)'); gr.addColorStop(0.12, 'rgba(11,10,15,0.85)'); gr.addColorStop(0.88, 'rgba(11,10,15,0.85)'); gr.addColorStop(1, 'rgba(11,10,15,0)');
    g.fillStyle = gr; g.fillRect(0, y0, W, hh);
    g.fillStyle = hexA(F.color, 0.8); g.fillRect(40, y0, W - 80, 1); g.fillRect(40, y0 + hh - 1, W - 80, 1);
    const spr = A.battle('foe', b.foe, null, 46), ph = 44, pw = ph * (spr.cw / spr.ch);
    g.drawImage(spr.img, 52 - pw / 2, y0 + hh - ph + 2, pw, ph);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '15px ' + FONT; g.lineWidth = 4; g.strokeStyle = '#0B0A0F'; const t1 = F.name + ' 출현';
    g.strokeText(t1, 82, y0 + 12); g.fillStyle = F.color; g.fillText(t1, 82, y0 + 12);
    g.fillStyle = '#F2E8D5'; g.fillText(fitText(g, F.desc, W - 82 - 36, 12, 'bold #px ' + FONT_B), 82, y0 + 29);
    g.restore();
    R.eliteBanRect = { x0: 0, x1: W, y0, y1: y0 + hh };
  }
  R.THEME_BAN_Y = 140; R.ELITE_BAN_Y = 158;

  /** Small theme-name plate under the HUD (1.2s) when a new theme begins. */
  function drawThemeBan(g) {
    const b = R.themeBan; if (!b) return;
    const k = b.t / b.dur, a = Math.min(1, b.t / 0.15, (b.dur - b.t) / 0.3);
    g.save(); g.globalAlpha = U.clamp01(a);
    g.font = '600 13px ' + FONT_B; g.textAlign = 'center'; g.textBaseline = 'middle';
    const label = '― ' + b.name + ' ―', tw = g.measureText(label).width + 28, y = R.THEME_BAN_Y + (1 - Math.min(1, k * 5)) * 6; // slides up into place, never above the track
    g.fillStyle = 'rgba(11,10,15,0.72)'; g.fillRect(W / 2 - tw / 2, y - 11, tw, 22);
    g.fillStyle = b.col; g.fillRect(W / 2 - tw / 2, y + 10, tw, 1.5);
    g.fillStyle = '#F2E8D5'; g.fillText(label, W / 2, y + 1);
    g.restore();
    R.themeBanRect = { x0: W / 2 - tw / 2, x1: W / 2 + tw / 2, y0: y - 11, y1: y + 12 };
  }

  /** One ambient particle type per theme: ash / incense smoke / snow / water mist. */
  function ambient(dt, theme) {
    const kind = (D.THEMES[theme] || D.THEMES[0]).part, r = U.rand;
    if (kind === 'ash') { if (r() < dt * 9) part({ x: r() * W, y: 110, vx: 8 + r() * 10, vy: 22 + r() * 22, size: 1.4 + r() * 1.6, color: 'rgba(196,184,172,0.55)', max: 9, drag: 0, kind: 'ash' }); }
    else if (kind === 'smoke') { if (r() < dt * 6) { const sx = r() < 0.5 ? 30 + r() * 30 : 330 + r() * 30; part({ x: sx, y: 720 + r() * 40, vx: (r() - 0.5) * 8, vy: -18 - r() * 14, size: 3 + r() * 2, color: 'rgba(216,196,154,0.13)', max: 4.5, drag: 0, kind: 'puff' }); } }
    else if (kind === 'snow') { if (r() < dt * 8) part({ x: r() * (W + 60) - 30, y: 108 + r() * 600, vx: (-12 + r() * 10) * 0.4, vy: (34 + r() * 34) * 0.4, size: 1 + r() * 1.7, color: 'rgba(240,248,255,0.8)', max: 12, drag: 0, kind: 'snow' }); } // half the flakes at 40% speed
    else if (r() < dt * 2.5) part({ x: -30, y: 300 + r() * 420, vx: 16 + r() * 12, vy: (r() - 0.5) * 4, size: 22 + r() * 14, color: theme === 4 ? 'rgba(184,164,255,0.05)' : 'rgba(191,232,224,0.06)', max: 6, drag: 0, kind: 'ink' });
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

  /* ---- actor animation state (render-only, keyed by sim id) */
  function actor(id) {
    let a = R.act.get(id);
    if (!a) { a = { tilt: 0, lunge: 0 }; R.act.set(id, a); }
    return a;
  }
  /**
   * Draw a battle sprite with its feet at (x, fy): dark radial patch, contact shadow,
   * 2px gold rim light (plus a fainter second pass), the sprite, optional white hit flash.
   */
  function drawActor(g, spr, x, fy, o) {
    const a = o.alpha === undefined ? 1 : U.clamp01(o.alpha);
    if (a <= 0.01) return;
    if (o.patch !== 0) { g.globalAlpha = a; g.drawImage(spr.under, x - spr.uw / 2, fy - spr.h, spr.uw, spr.uh); }
    const x0 = -spr.cw / 2, y0 = -spr.h - spr.pad;
    g.save();
    g.translate(x, fy);
    if (o.rot) g.rotate(o.rot);
    if (o.sx !== 1 || o.sy !== 1) g.scale(o.sx || 1, o.sy || 1);
    g.globalAlpha = a;
    if (spr.edge && o.edge !== false) { g.globalAlpha = a * 0.85; g.drawImage(spr.edge, x0, y0, spr.cw, spr.ch); g.globalAlpha = a; } // hero outline
    // rim is pre-composited into spr.img; a fading body uses the rim-less copy so the rim never bleeds through
    g.drawImage(o.rim === false || a < 0.98 ? spr.plain : spr.img, x0, y0, spr.cw, spr.ch);
    if (o.flash > 0) { g.globalAlpha = a * U.clamp01(o.flash); g.drawImage(spr.white, x0, y0, spr.cw, spr.ch); }
    g.restore();
    g.globalAlpha = 1;
  }
  R.drawActor = drawActor;

  /*
   * Enemy labels — at most 2 per enemy, priority ⚠ warning (3) > name+badge (2) > hint '막힘—강타!' (1).
   * The hint REPLACES the name tag while a barrier is up and no heavy was used for 2.5s. Requests are placed after all
   * enemies are drawn: highest priority first, ⚠ pinned 6px above the HP bar, the rest stacked upward in 14px steps
   * until they clear every placed label by ≥2px; a label that still collides is hidden (lowest priority loses).
   */
  R.labelReq = []; R.labelsFrame = [];
  function queueLabels(e, F, x, barY, ac) {
    const req = R.labelReq;
    let n = 0;
    if (e.state === 'windup') {
      const wk = 1 - U.clamp01(e.windT / 0.6), sc = 0.8 + wk * 0.4, hw = 12 * sc;
      req.push({ id: e.id, pri: 3, kind: 'warn', fixed: true, w: hw * 2, h: 22 * sc, x, bot: barY - 6, draw: (gx, gb) => warnMark(R.g2, gx, gb - 9 * sc, wk) });
      n++;
    }
    const hint = e.shield > 0 && R.time - (R.lastHeavy === undefined ? -1e9 : R.lastHeavy) >= 2.5;
    if (n < 2 && hint) req.push({ id: e.id, pri: 1, kind: 'hint', w: 0, h: 15, x, bot: barY - 6, e, ac, draw: null });
    else if (n < 2 && (e.mut || e.elite)) req.push({ id: e.id, pri: 2, kind: 'name', w: 0, h: 14, x, bot: barY - 6, e, F, ac, draw: null });
  }
  function placeLabels(g) {
    const req = R.labelReq, placed = [];
    R.g2 = g;
    req.sort((a, b) => b.pri - a.pri);
    const hits = (r) => placed.some((q) => r.x0 < q.x1 + 2 && r.x1 > q.x0 - 2 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
    for (const q of req) {
      if (q.kind === 'name') q.w = nameTagW(g, q.e, q.F);
      else if (q.kind === 'hint') { g.font = 'bold 11px ' + FONT_B; q.w = g.measureText('막힘 — 강타!').width + 12; }
      // above the ⚠ of the same enemy when it is showing
      const own = placed.find((r) => r.id === q.id && r.kind === 'warn');
      let bot = own ? own.y0 - 3 : q.bot;
      let rect = null;
      for (let step = 0; step < (q.fixed ? 1 : 4); step++) {
        const x0 = U.clamp(q.x - q.w / 2, 4, W - 4 - q.w);
        const r = { id: q.id, kind: q.kind, pri: q.pri, x0, x1: x0 + q.w, y0: bot - q.h, y1: bot };
        if (!hits(r)) { rect = r; break; }
        bot -= 14;
      }
      if (!rect) continue; // still colliding → hidden
      placed.push(rect);
      if (q.kind === 'warn') q.draw(q.x, rect.y1);
      else if (q.kind === 'name') { q.ac.lab = rect; drawNameTagAt(g, q.e, q.F, rect.x0, rect.y1); }
      else { q.ac.lab = rect; drawHint(g, rect); }
    }
    R.labelsFrame = placed;
    R.labelReq = [];
  }
  function drawHint(g, r) {
    g.fillStyle = 'rgba(11,10,15,0.85)'; frameBox(g, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, 4); g.fill();
    g.strokeStyle = '#C9A227'; g.lineWidth = 1; frameBox(g, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, 4); g.stroke();
    g.font = 'bold 11px ' + FONT_B; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFD45A';
    g.fillText('막힘 — 강타!', (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 + 0.5); g.textBaseline = 'alphabetic';
  }
  function nameTagW(g, e, F) {
    g.font = 'bold 11px ' + FONT_B;
    const name = e.elite && F ? F.name : '', M = e.mut ? D.MUTATIONS[e.mut] : null;
    const nw = name ? g.measureText(name).width : 0, bw = M ? g.measureText(M.name.slice(0, 2)).width + 8 : 0;
    return nw + (name && M ? 4 : 0) + bw;
  }
  function drawNameTagAt(g, e, F, x0, bot) { drawNameTag(g, e, F, x0 + nameTagW(g, e, F) / 2, bot, true); }
  /** Elite / mutant name tag: name + inline mutation badge, bottom edge at `bot`. Returns its rect (for text avoidance). */
  function drawNameTag(g, e, F, x, bot) {
    const name = e.elite && F ? F.name : '';
    const M = e.mut ? D.MUTATIONS[e.mut] : null;
    g.font = 'bold 11px ' + FONT_B; g.textBaseline = 'middle';
    const nw = name ? g.measureText(name).width : 0;
    const bt = M ? M.name.slice(0, 2) : '', bw = M ? g.measureText(bt).width + 8 : 0;
    const gap = name && M ? 4 : 0, tw = nw + gap + bw, h = 14, y = bot - h / 2;
    let x0 = U.clamp(x - tw / 2, 4, W - 4 - tw);
    if (name) {
      g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = '#0B0A0F'; g.strokeText(name, x0, y + 0.5);
      g.fillStyle = '#F2E8D5'; g.fillText(name, x0, y + 0.5);
    }
    if (M) {
      const bx = x0 + nw + gap;
      g.fillStyle = 'rgba(11,10,15,0.85)'; frameBox(g, bx, bot - h, bw, h, 4); g.fill();
      g.strokeStyle = M.color; g.lineWidth = 1; frameBox(g, bx, bot - h, bw, h, 4); g.stroke();
      g.textAlign = 'center'; g.fillStyle = M.color; g.fillText(bt, bx + bw / 2, y + 0.5);
    }
    g.textBaseline = 'alphabetic';
    return { x0, x1: x0 + tw, y0: bot - h, y1: bot };
  }

  function drawEnemies(g, sim, alpha) {
    const t = R.time, p = sim.p;
    R.labelReq = [];
    const list = sim.enemies.filter((e) => !e.dead).sort((a, b) => a.y - b.y);
    for (const e of list) {
      const pos = lerpPos(e, alpha);
      if (e.boss) { drawBoss(g, sim, e, pos); continue; }
      const hpx = D.spriteH(e);
      const F = D.FOES[e.type];
      const staticAura = e.mut ? D.MUTATIONS[e.mut].color : e.curse ? PAL.violet : e.elite ? (F ? F.color : PAL.gold) : null;
      const spr = A.battle('foe', e.type, e.mut, hpx, staticAura);
      const ac = actor(e.id);
      const vx = (e.x - U.fin(e.px, e.x)) / U.STEP;
      ac.tilt = U.lerp(ac.tilt, U.clamp(vx / 140, -1, 1) * 0.07, 0.2); // move lean ±4°
      let sy = 1.01 + 0.01 * Math.sin(e.animT * 2.6 + e.id), sx = 1 - (sy - 1) * 0.5; // idle breath 1.00↔1.02
      let ox = 0, oy = 0;
      const dx = p.x - pos.x, dy = p.y - pos.y, dl = Math.hypot(dx, dy) || 1;
      if (ac.lunge > 0) { // attack: 12px lunge toward the hero + squash
        const k = Math.sin(Math.PI * (1 - ac.lunge / 0.22));
        ox += (dx / dl) * 12 * k; oy += (dy / dl) * 12 * k; sx *= 1 + 0.08 * k; sy *= 1 - 0.06 * k;
      }
      if (e.state === 'windup') { const k = 1 - U.clamp01(e.windT / 0.6); sx *= 1 - 0.03 * k; sy *= 1 + 0.05 * k; ox += Math.sin(t * 60) * 1.5 * k; }
      if (e.ai === 'kamikaze') sx *= 1 + Math.sin(e.t * 12) * 0.05;
      if (e.hitT > 0) { const k = U.clamp01(e.hitT / 0.12); ox -= (dx / dl) * 6 * k; oy -= (dy / dl) * 6 * k; } // 6px knockback
      // white flash: 60ms once per hit, re-armed at most every 180ms (constant hits never paint the foe white)
      if (e.hitT > (ac.lastHitT || 0) + 0.001 && R.time - (ac.flashAt || -1) > 0.18) ac.flashAt = R.time;
      ac.lastHitT = e.hitT;
      const flash = R.time - (ac.flashAt || -1) < 0.06 ? 0.7 : 0;
      const fy = pos.y + hpx * 0.35;
      const cy = fy - hpx * 0.5;
      let a = 1, rise = 1;
      if (e.state === 'enter' && !e.sideIn) {
        const k = 1 - U.clamp01(e.emerge / D.LAYOUT.emerge);
        a = U.clamp01(k * 1.4); rise = 0.3 + 0.7 * U.ease.outCubic(k);
        g.globalAlpha = 0.85 * (1 - k * 0.6);
        g.fillStyle = '#05040a'; g.beginPath(); g.ellipse(pos.x, fy, spr.w * (0.55 + 0.3 * (1 - k)), 12, 0, 0, 7); g.fill();
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * (1 - k);
        g.drawImage(A.glow(PAL.violet, 64), pos.x - spr.w * 0.6, fy - 18, spr.w * 1.2, 36);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
      if (e.ai === 'illusion') a *= 0.72 + 0.2 * Math.sin(t * 8 + e.id);
      // transient danger aura (reflect stance / attack wind-up); static auras are baked into the under-layer
      if (e.reflecting || e.state === 'windup') {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = a * (0.5 + 0.12 * Math.sin(t * 12 + e.id));
        const as = hpx * 0.95;
        g.drawImage(A.glow('#FF3B2C', 128), pos.x - as / 2, cy - as / 2, as, as);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
      drawActor(g, spr, pos.x + ox, fy + oy, { sx, sy: sy * rise, rot: ac.tilt, alpha: a, flash, patch: 0.5 });
      // overlays (sized to the sprite, centred on the body)
      const rr = Math.max(e.r * 1.35, spr.w * 0.42, hpx * 0.32);
      if (e.shield > 0) { if (!e.shieldMax0 || e.shield > e.shieldMax0) e.shieldMax0 = e.shield; drawBeadShield(g, pos.x, cy, rr, t, e, false, true); }
      if (e.reflecting) drawSpikes(g, pos.x, cy, rr * 0.95, t);
      if (e.curse) drawCurse(g, pos.x, cy, rr * 0.7, t);
      if (e.type === 'lantern') drawFuse(g, pos.x, cy, rr * 0.75, e.fuse, D.FOES.lantern.fuse);
      const top = fy - hpx;
      if (e.stun > 0) drawStun(g, pos.x, top + 2, t);
      const barY = top - 4;
      const bw = Math.max(34, spr.w * 0.6);
      if (a >= 0.99 && (e.hp < e.maxHp || e.elite || e.shield > 0)) {
        const x = pos.x - bw / 2, y = barY;
        g.fillStyle = 'rgba(11,10,15,0.85)'; g.fillRect(x - 1, y - 1, bw + 2, 5);
        g.fillStyle = e.elite ? '#E8C25A' : '#C2263B'; g.fillRect(x, y, bw * U.clamp01(e.hp / e.maxHp), 3);
      }
      if (e.shield > 0) { // barrier strength: a thin arc just above the HP bar (never a number)
        const mx = Math.max(1, e.shieldMax0 || e.shieldMax || e.shield), k = U.clamp01(e.shield / mx), x0 = pos.x - bw / 2;
        g.lineWidth = 2; g.strokeStyle = 'rgba(11,10,15,0.75)'; g.beginPath(); g.moveTo(x0, barY - 1); g.quadraticCurveTo(pos.x, barY - 7, x0 + bw, barY - 1); g.stroke();
        g.lineWidth = 1.5; g.strokeStyle = '#FFD45A'; g.beginPath();
        for (let i = 0; i <= 12; i++) { const u = (i / 12) * k; const px = x0 + bw * u, py = barY - 1 - 12 * u * (1 - u); if (i) g.lineTo(px, py); else g.moveTo(px, py); } // same curve as the track
        g.stroke();
      }
      ac.lab = null;
      if (a >= 0.6) queueLabels(e, F, pos.x, barY, ac);
    }
    placeLabels(g);
  }

  /** Death: spin + fade + sink; an ink stain stays on the ground for a few seconds. */
  function drawCorpses(g) {
    for (const c of R.corpses) {
      const k = U.clamp01(c.t / c.dur);
      const spr = A.battle(c.kind, c.id, c.mut, c.h);
      const e = U.ease.outCubic(k);
      drawActor(g, spr, c.x, c.fy + 10 * e, { rot: c.dir * 1.15 * e, sx: 1 - 0.15 * e, sy: 1 - 0.25 * e, alpha: 1 - k, flash: c.t < 0.06 ? 0.6 : 0, patch: 0.3 * (1 - k), rim: false, shadowK: 1 - e * 0.5 });
    }
  }

  /**
   * Bead barrier: a faint dome (half the old alpha, no additive glow so it never reads as a body), prayer beads
   * running along the barrier rim, the barrier's remaining strength as a thin arc and a small '결계' tag on top.
   */
  function drawBeadShield(g, x, y, r, t, e, label, noArc) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(232,194,90,0.06)'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(201,162,39,0.28)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    // beads orbit ON the rim
    g.fillStyle = '#E8C25A'; g.strokeStyle = '#3a2a08'; g.lineWidth = 1;
    for (let i = 0; i < 16; i++) { const a = t * 0.9 + (i / 16) * 6.283; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2.4, 0, 7); g.fill(); g.stroke(); }
    // strength: thin arc just outside the rim (shield / shieldMax)
    const mx = Math.max(1, (e && (e.shieldMax || e.shieldMax0)) || (e ? e.shield : 1)), k = e ? U.clamp01(e.shield / mx) : 1;
    if (!noArc) {
      g.strokeStyle = 'rgba(11,10,15,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r + 5, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke();
      g.strokeStyle = '#FFD45A'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r + 5, -Math.PI * 0.8, -Math.PI * 0.8 + Math.PI * 0.6 * k); g.stroke();
    }
    if (label !== false) {
      g.font = 'bold 10px ' + FONT_B; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.lineWidth = 3; g.strokeStyle = '#0B0A0F'; g.strokeText('결계', 0, -r - 10); g.fillStyle = '#FFE7A0'; g.fillText('결계', 0, -r - 10);
    }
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
    const t = R.time, p = sim.p;
    const hpx = D.spriteH(e);
    const spr = A.battle('boss', e.bossId, null, hpx);
    // imugi ink body trailing behind the head
    if (e.bossId === 'imugi' && e.trail && e.trail.length > 4) {
      for (let i = e.trail.length - 1; i >= 4; i -= 3) {
        const q = e.trail[i];
        const k = 1 - i / e.trail.length;
        const wob = Math.sin(t * 3 + i * 0.4) * 30 * (1 - k);
        g.fillStyle = 'rgba(16,14,22,' + (0.85 * k + 0.15) + ')';
        g.beginPath(); g.arc(q.x + wob, q.y - i * 1.2, e.r * (0.35 + 0.5 * k), 0, 7); g.fill();
        g.strokeStyle = hexA(PAL.jade, 0.25 * k); g.lineWidth = 2; g.stroke();
      }
    }
    const ac = actor(e.id);
    const vx = (e.x - U.fin(e.px, e.x)) / U.STEP;
    ac.tilt = U.lerp(ac.tilt, U.clamp(vx / 160, -1, 1) * 0.06, 0.15);
    let sy = 1.01 + 0.01 * Math.sin(e.animT * 2), sx = 1 - (sy - 1) * 0.5;
    let ox = 0, oy = Math.sin(e.animT * 1.6) * 4;
    const dx = p.x - pos.x, dy = p.y - pos.y, dl = Math.hypot(dx, dy) || 1;
    if (ac.lunge > 0) { const k = Math.sin(Math.PI * (1 - ac.lunge / 0.22)); ox += (dx / dl) * 12 * k; oy += (dy / dl) * 12 * k; sx *= 1 + 0.06 * k; sy *= 1 - 0.05 * k; }
    if (e.hitT > 0) { const k = U.clamp01(e.hitT / 0.12); ox -= (dx / dl) * 4 * k; oy -= (dy / dl) * 4 * k; }
    const fy = pos.y + hpx * 0.42;
    const cy = fy - hpx * 0.5;
    if (e.reflecting) { // stance glow (the normal back-glow is baked into the under-layer)
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45;
      const gs = hpx * 1.1;
      g.drawImage(A.glow('#FF3B2C', 128), pos.x - gs / 2, cy - gs / 2, gs, gs);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    if (e.hitT > (ac.lastHitT || 0) + 0.001 && R.time - (ac.flashAt || -1) > 0.18) ac.flashAt = R.time;
    ac.lastHitT = e.hitT;
    drawActor(g, spr, pos.x + ox, fy + oy, { sx, sy, rot: ac.tilt, alpha: e.dmgTakenMul === 0 ? 0.55 : 1, flash: R.time - (ac.flashAt || -1) < 0.06 ? 0.45 : 0, patch: 0.55, shadowK: 1.1 });
    const rr = Math.max(e.r * 1.25, spr.w * 0.5);
    if (e.shield > 0) {
      drawBeadShield(g, pos.x, cy, rr, t, e, false); // strength = arc on the dome (no number text)
    }
    if (e.reflecting) drawSpikes(g, pos.x, cy, rr * 0.9, t);
    if (e.stun > 0) drawStun(g, pos.x, fy - hpx + 6, t);
    if (e.curse && !(e.sealOff > 0)) drawCurse(g, pos.x, cy, rr * 0.7, t);
  }

  function heroH(form) { return D.SPRITE_H.hero[form] || 172; }

  function drawPlayer(g, sim, alpha) {
    const p = sim.p, f = D.FORMS[p.form];
    const pos = lerpPos(p, alpha);
    const hpx = heroH(p.form);
    const sw0 = p.swing;
    const atkPose = !!(sw0 && sw0.t < 0.12 && !p.dead); // swap to the attack pose for 0.12s, then back to idle
    const spr = A.battle('hero', p.form, atkPose ? 'atk' : null, hpx, p.form > 0 ? f.glow : null);
    R.heroPose = atkPose ? 'atk' : 'idle';
    let sy = 1.01 + 0.01 * Math.sin(p.animT * 2.6), sx = 1 - (sy - 1) * 0.5; // idle breath
    let rot = U.clamp(U.fin(p.lean, 0), -1, 1) * 0.07; // move lean ±4°
    let ox = 0, oy = 0;
    const sw = p.swing;
    if (sw) { // attack: lunge toward the targets (always up-field) + squash
      const k = U.clamp01(sw.t / sw.dur);
      const pk = Math.sin(Math.PI * Math.min(1, k * 1.5));
      const L = sw.kind === 'heavy' ? 16 : 12;
      oy -= L * pk; sx *= 1 + 0.08 * pk; sy *= 1 - 0.06 * pk;
      if (sw.kind === 'tap' && sw.step !== 2) rot += (sw.step === 0 ? -1 : 1) * 0.05 * pk;
    } else if (p.charging) {
      const lv = p.chargeLv || 0;
      sy *= 0.95 - lv * 0.012; sx *= 1.04; ox += Math.sin(R.time * 50) * 0.6 * (lv + 1);
    }
    if (p.wallT > 0) { const k = U.clamp01(p.wallT / 0.16); ox += p.wallDir * 1.5 * k; sx *= 1 - 0.035 * k; rot -= p.wallDir * 0.035 * k; } // wall bump: 1–2px press + lean away
    if (p.dashT > 0) { const l = Math.hypot(p.dvx || 0, p.dvy || 0) || 1; sx *= 0.92; sy *= 1.08; rot += U.clamp((p.dvx || 0) / l, -1, 1) * 0.12; }
    let flash = 0;
    // one 60ms white flash per hit, never a persistent overlay; the painted art is always visible
    if (p.hurtT > 0) { const k = U.clamp01(p.hurtT / 0.28); oy += 6 * k; ox += R.hurtDir * 2 * k; flash = p.hurtT > 0.22 ? 0.75 : 0; }
    let a = 1;
    if (p.dead) {
      const k = U.clamp01(p.deadT / 0.9);
      rot += 1.25 * U.ease.outCubic(k) * R.hurtDir; a = 1 - U.clamp01((p.deadT - 0.3) / 0.9); oy += 10 * k; flash = 0;
    } else if (p.invuln > 0 && p.invuln < 30 && flash === 0) a = Math.floor(R.time / 0.06) % 2 ? 0.5 : 1; // i-frames: alpha 1.0↔0.5, 120ms cycle
    const fy = pos.y + hpx * 0.3;
    const cy = fy - hpx * 0.5;
    // fever / ult aura (the awakened-form glow is baked into the under-layer)
    if (sim.fever > 0 || p.ultT > 0) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.34 + 0.08 * Math.sin(R.time * 4);
      const gs = hpx * 1.0;
      g.drawImage(A.glow(sim.fever > 0 ? '#FFD45A' : f.glow, 128), pos.x - gs / 2, cy - gs / 2, gs, gs);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    // charge ring around the body
    if (p.charging) {
      const k1 = U.clamp01(p.charge / D.PLAYER.chargeLv2), rr = 52;
      g.strokeStyle = 'rgba(11,10,15,0.7)'; g.lineWidth = 6; g.beginPath(); g.arc(pos.x, cy, rr, 0, 7); g.stroke();
      g.strokeStyle = p.chargeLv >= 2 ? '#FFD45A' : p.chargeLv >= 1 ? f.glow : '#F2E8D5';
      g.lineWidth = 4; g.beginPath(); g.arc(pos.x, cy, rr, -Math.PI / 2, -Math.PI / 2 + k1 * 6.283); g.stroke();
      const m = (D.PLAYER.chargeLv1 / D.PLAYER.chargeLv2) * 6.283 - Math.PI / 2;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(pos.x + Math.cos(m) * rr, cy + Math.sin(m) * rr, 3, 0, 7); g.fill();
      if (p.chargeLv >= 2) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.3 * Math.sin(R.time * 30); g.drawImage(A.glow('#FFD45A', 128), pos.x - 80, cy - 80, 160, 160); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      if (U.rand() < 0.5) part({ x: pos.x + (U.rand() - 0.5) * 80, y: fy, vx: 0, vy: -140, size: 2, color: f.glow, max: 0.4, drag: 0, kind: 'streak', add: true });
    }
    // afterimages (last 4 frames), tinted with the form colour
    if (R.trail.length > 1) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 1; i < R.trail.length; i++) {
        const tp = R.trail[i];
        g.globalAlpha = 0.34 * (1 - i / R.trail.length);
        g.drawImage(spr.tint, tp.x - spr.cw / 2, tp.y + hpx * 0.3 - spr.h - spr.pad, spr.cw, spr.ch);
        if (sim.comboTier >= 1) { g.globalAlpha *= 0.8; g.drawImage(A.glow(D.COMBO_TIERS[sim.comboTier].color, 128), tp.x - 60, tp.y - 70, 120, 120); } // tier-coloured echo
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    drawActor(g, spr, pos.x + ox, fy + oy, { sx, sy, rot, alpha: a, flash, patch: 0.55, shadowK: 1 });
  }

  /** Weapon arcs: the battle sprite is a still painting, so slashes are drawn as FX. */
  function drawSlashes(g, sim) {
    const p = sim.p;
    g.globalCompositeOperation = 'lighter';
    for (const s of R.slashes) {
      const k = U.clamp01(s.t / s.dur);
      const f = D.FORMS[s.form];
      const T = f.tap;
      const cx = p.x, cy = p.y - 6;
      g.lineCap = 'round';
      if (T.kind === 'arc') {
        const rad = T.range * 0.82, half = T.half * 0.9;
        if (s.step === 2) { // thrust
          const len = rad * (0.4 + 0.75 * U.ease.outCubic(k));
          g.strokeStyle = hexA(f.glow, 0.85 * (1 - k)); g.lineWidth = 16 * (1 - k) + 2;
          g.beginPath(); g.moveTo(cx, cy - 20); g.lineTo(cx, cy - len); g.stroke();
          g.strokeStyle = hexA('#FFFFFF', 0.9 * (1 - k)); g.lineWidth = 3;
          g.beginPath(); g.moveTo(cx, cy - 24); g.lineTo(cx, cy - len); g.stroke();
        } else {
          const dir = s.step === 0 ? 1 : -1;
          const a0 = -Math.PI / 2 - dir * half, sweep = 2 * half * Math.min(1, k * 2.2);
          const a1 = a0 + dir * sweep;
          const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
          g.strokeStyle = hexA(f.glow, 0.55 * (1 - k)); g.lineWidth = 18 * (1 - k) + 2;
          g.beginPath(); g.arc(cx, cy, rad, lo, hi); g.stroke();
          g.strokeStyle = hexA('#FFF1C2', 0.95 * (1 - k)); g.lineWidth = 3.5;
          g.beginPath(); g.arc(cx, cy, rad + 4, lo, hi); g.stroke();
        }
      } else if (T.kind === 'bolt') {
        g.globalAlpha = 1 - k;
        g.drawImage(A.glow(PAL.ember, 128), cx - 34, cy - 70, 68, 68);
        g.globalAlpha = 1;
      } else {
        g.strokeStyle = hexA(PAL.gold, 0.7 * (1 - k)); g.lineWidth = 6 * (1 - k) + 1;
        g.beginPath(); g.arc(cx, cy - 40, 30 + 40 * k, 0, 7); g.stroke();
      }
    }
    g.globalCompositeOperation = 'source-over';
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
    g.globalAlpha = U.clamp01(a * (p.kind === 'ember' ? 0.8 : p.kind === 'snow' ? Math.min(1, p.t / 0.8) : 1));
    g.fillStyle = p.color;
    if (p.kind === 'leaf' || p.kind === 'shard') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
      g.restore();
    } else if (p.kind === 'streak') {
      g.fillRect(p.x - 0.75, p.y - 10, 1.5, 20);
    } else if (p.kind === 'ink' || p.kind === 'puff' || p.kind === 'snow') {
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
    if (R.purify) { R.texts.length = 0; return; } // no floating numbers over the purification banner
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const minY = R.textMinY, maxY = H - 150 - R.safeB;
    for (const t of R.texts) {
      const k = t.t / t.max;
      // keep floating numbers inside the battlefield (never over the HUD bars)
      t.x = U.clamp(t.x, 34, W - 34);
      if (t.y < minY + t.size * 0.6) { t.y = minY + t.size * 0.6; t.vy = Math.max(0, t.vy); }
      if (t.y > maxY) t.y = maxY;
      if (t.owner !== undefined) { // ≥ 8px clear of the owner's name tag / badge
        const oa = R.act.get(t.owner), lab = oa && oa.lab;
        if (lab) { g.font = 'bold ' + t.size + 'px ' + FONT_B; const hw = g.measureText(t.s).width / 2 + 2;
          if (t.x + hw > lab.x0 && t.x - hw < lab.x1 && t.y - t.size * 0.6 < lab.y1 + 8) { t.y = lab.y1 + 8 + t.size * 0.6; t.vy = Math.max(0, t.vy); } }
      }
      const pop = t.t < 0.08 ? 0.6 + (t.t / 0.08) * 0.7 : t.t < 0.16 ? 1.3 - ((t.t - 0.08) / 0.08) * 0.3 : 1;
      const size = Math.max(12, t.size * pop);
      const rise = t.rise || 0.45;
      g.globalAlpha = t.t <= rise ? 1 : U.clamp01(1 - (t.t - rise) / Math.max(0.05, t.max - rise)); // rise, then fade
      g.font = (t.crit || t.big ? size + 'px ' + FONT : 'bold ' + size + 'px ' + FONT_B);
      g.lineWidth = t.crit ? 5 : 3.5; g.strokeStyle = '#0B0A0F';
      g.strokeText(t.s, t.x, t.y);
      g.fillStyle = t.col; g.fillText(t.s, t.x, t.y);
      if (t.crit) { g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#FFF1C2'; g.strokeText('치명', t.x, t.y - size * 0.75); g.fillText('치명', t.x, t.y - size * 0.75); }
    }
    g.globalAlpha = 1;
  }

  function berserkVignette() {
    if (A.cache.berserkVg) return A.cache.berserkVg;
    const side = A.canvas(28, 2), gs = side.getContext('2d');
    let gr = gs.createLinearGradient(0, 0, 28, 0);
    gr.addColorStop(0, 'rgba(194,38,59,0.95)'); gr.addColorStop(1, 'rgba(194,38,59,0)');
    gs.fillStyle = gr; gs.fillRect(0, 0, 28, 2);
    const top = A.canvas(2, 35), gt = top.getContext('2d');
    gr = gt.createLinearGradient(0, 35, 0, 0);
    gr.addColorStop(0, 'rgba(194,38,59,0.9)'); gr.addColorStop(1, 'rgba(194,38,59,0)');
    gt.fillStyle = gr; gt.fillRect(0, 0, 2, 35);
    return (A.cache.berserkVg = { side, top });
  }
  function drawScreenFx(g, sim) {
    const t = R.time;
    if (R.slowFx > 0 && !R.reduced) { // jackpot slow-mo: a gold lens contracting onto the hero
      const k = R.slowFx, pp = sim.p;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * k;
      g.strokeStyle = '#FFD45A'; g.lineWidth = 3 + 6 * k;
      g.beginPath(); g.arc(pp.x, pp.y - 60, 60 + 360 * k, 0, 7); g.stroke();
      g.globalAlpha = 0.25 * k; g.lineWidth = 2; g.beginPath(); g.arc(pp.x, pp.y - 60, 40 + 240 * k, 0, 7); g.stroke();
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    const zb = sim.berserk();
    const hv1 = R.hurtVig > 0; if (hv1) R.hurtVig = 0; // consumed after exactly one frame
    if (zb || hv1) { // red pulse on the screen edges only (cached strips, not a full-screen layer)
      const v = berserkVignette();
      g.globalAlpha = Math.min(0.3, Math.max(zb ? 0.24 + 0.06 * Math.sin(t * 8.4) : 0, hv1 ? 0.3 : 0)); // ≤0.3; centre 55% keeps original colour
      g.drawImage(v.side, 0, 0, 64, H);
      g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(v.side, 0, 0, 64, H); g.restore();
      g.drawImage(v.top, 0, H - 80, W, 80);
      g.globalAlpha = 1;
    }
    if (sim.fever > 0) { // fever frame: field only, so it never runs through the HUD / portrait talisman
      g.save(); g.globalCompositeOperation = 'lighter';
      const a = 0.35 + 0.2 * Math.sin(t * 12);
      g.strokeStyle = 'rgba(255,212,90,' + a + ')'; g.lineWidth = 8; g.strokeRect(5, 160, W - 10, H - 166 - R.safeB);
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
    // top panel (static: baked once per scale, copied 1:1 in device pixels)
    { const hp = hudPanel(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hp, 0, 0); g.restore(); }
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
    drawFamPips(g, sim);
    // progress hooks: text row (y 90) and the stage track on its own row (y 102) — never overlapping
    g.textAlign = 'left'; g.font = 'bold 12px ' + FONT_B; g.textBaseline = 'alphabetic';
    // one line: awakening and boss share stages 5/10/15, so they are a single hook (no duplicate right-hand text)
    let pl;
    if (prog.nextAw) pl = prog.toBoss === 0 ? '각성 관문 · ' + prog.nextAw + '관 보스 등장!' : '다음 각성 · ' + prog.nextAw + '관 보스까지 ' + (prog.nextAw - sim.stage) + '관';
    else if (prog.nextBoss) pl = prog.toBoss === 0 ? '최종 각성 완료 · ' + prog.nextBoss + '관 보스 등장!' : '최종 각성 완료 · ' + prog.nextBoss + '관 보스까지 ' + prog.toBoss + '관';
    else pl = '최종 각성 완료';
    g.fillStyle = prog.toBoss === 0 && prog.nextBoss ? '#FF6B5A' : f.glow;
    g.fillText(fitText(g, pl, 270, 12, 'bold #px ' + FONT_B), 88, 92);
    const tx0 = 22, tx1 = W - 22, ty = 104;
    g.strokeStyle = 'rgba(242,232,213,0.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(tx0, ty); g.lineTo(tx1, ty); g.stroke();
    const kx = (s) => tx0 + ((s - 1) / (D.FINAL_STAGE - 1)) * (tx1 - tx0);
    g.strokeStyle = f.glow; g.lineWidth = 2.5; g.beginPath(); g.moveTo(tx0, ty); g.lineTo(kx(sim.stage), ty); g.stroke();
    for (let st = 1; st <= D.FINAL_STAGE; st++) {
      if (D.BOSS_STAGES[st]) continue;
      g.fillStyle = st <= sim.stage ? f.glow : 'rgba(242,232,213,0.3)';
      g.fillRect(kx(st) - 1, ty - 2, 2, 4);
    }
    for (const k in D.BOSS_STAGES) {
      const x = kx(+k);
      g.fillStyle = +k <= sim.stage - (sim.plan && sim.plan.boss ? 0 : 1) && sim.run.bossKills >= D.AWAKEN_STAGES.indexOf(+k) + 1 ? PAL.gold : '#0B0A0F';
      g.strokeStyle = '#FF6B5A'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, ty - 6); g.lineTo(x + 5, ty); g.lineTo(x, ty + 6); g.lineTo(x - 5, ty); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(kx(sim.stage), ty, 3.5, 0, 7); g.fill();

    // buffs row (below the panel filigree); fever is its own pill on the right
    let bx = 16;
    const by = 140;
    const buffs = [];
    if (sim.fever > 0) {
      const fx = W - 16 - 96;
      g.fillStyle = 'rgba(11,10,15,0.85)'; frameBox(g, fx, by - 12, 96, 24, 12); g.fill();
      g.strokeStyle = '#FFD45A'; g.lineWidth = 1.5; frameBox(g, fx, by - 12, 96, 24, 12); g.stroke();
      g.fillStyle = 'rgba(255,212,90,0.35)'; frameBox(g, fx + 2, by - 10, 92 * U.clamp01(sim.fever / 10), 20, 10); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '14px ' + FONT; g.fillStyle = '#FFE9A8';
      g.fillText('피버 ' + sim.fever.toFixed(1) + '초', fx + 48, by + 1);
      g.textBaseline = 'alphabetic';
    }
    if (sim.buffs.atk3) buffs.push(['검', '#E8C25A', sim.buffs.atk3.t / 20, 'sword']);
    if (sim.buffs.atk2) buffs.push(['검', '#E8C25A', sim.buffs.atk2.t / 12, 'sword']);
    if (sim.buffs.eye3 || sim.buffs.eye2) buffs.push(['눈', PAL.jade, (sim.buffs.eye3 || sim.buffs.eye2).t / 14, 'eye']);
    if (sim.buffs.fire2) buffs.push(['불', PAL.ember, sim.buffs.fire2.t / 10, 'fire']);
    if (sim.buffs.skullGold || sim.buffs.skull2) buffs.push(['골', '#B9B2C9', (sim.buffs.skullGold || sim.buffs.skull2).t / 15, 'skull']);
    if (sim.buffs.regen) buffs.push(['달', '#F2E8D5', sim.buffs.regen.t / 6, 'moon']);
    if (sim.berserk()) buffs.push(['광', '#FF4A5A', 1, null]);
    for (const b of buffs) {
      g.fillStyle = 'rgba(11,10,15,0.85)'; g.beginPath(); g.arc(bx + 13, by, 13, 0, 7); g.fill();
      if (b[3]) g.drawImage(A.sym(b[3], 52), bx, by - 13, 26, 26);
      else { g.font = '13px ' + FONT; g.textAlign = 'center'; g.fillStyle = b[1]; g.fillText(b[0], bx + 13, by + 5); }
      g.strokeStyle = b[1]; g.lineWidth = 2.5; g.beginPath(); g.arc(bx + 13, by, 13, -Math.PI / 2, -Math.PI / 2 + U.clamp01(b[2]) * 6.283); g.stroke();
      bx += 31;
    }

    // boss bar
    const boss = sim.bossRef;
    if (boss && !boss.dead && boss.state !== 'enter') {
      const B = D.BOSSES[boss.bossId];
      const y = 160;
      g.fillStyle = 'rgba(11,10,15,0.82)'; frameBox(g, 16, y, W - 32, 34, 6); g.fill();
      g.strokeStyle = 'rgba(201,162,39,0.5)'; g.lineWidth = 1; frameBox(g, 16, y, W - 32, 34, 6); g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = '#F2E8D5';
      g.fillText(fitText(g, B.name, 150, 14, '#px ' + FONT), 26, y + 15);
      bar(g, 24, y + 21, W - 48, 8, boss.hp / boss.maxHp, '#FF6B5A', '#7a1424');
      let info = '';
      if (boss.ascend > 0) info = '승천까지 ' + Math.ceil(boss.ascend) + '초';
      else if (boss.channel > 0) info = '매혹 차단 ' + Math.floor(U.clamp01(boss.channelDmg / (boss.maxHp * 0.07)) * 100) + '% · ' + boss.channel.toFixed(1) + '초';
      else if (boss.bossId === 'bride') info = boss.sealOff > 0 ? '봉인 해제 ' + Math.ceil(boss.sealOff) + '초' : '혼서를 찢어 봉인 해제';
      if (!info) info = B.title;
      g.textAlign = 'right'; g.fillStyle = boss.ascend > 0 && boss.ascend < 10 ? '#FF4A5A' : '#FFD45A';
      g.fillText(fitText(g, info, 190, 12, 'bold #px ' + FONT_B), W - 26, y + 15);
    }

    // combo counter
    if (sim.combo >= 2) {
      const ct = D.comboTier(sim.combo);
      const col = ct >= 0 ? D.COMBO_TIERS[ct].color : '#F2E8D5';
      // inside the HUD's gold/relic block, under the pause button (x ≥ 340, y 50–88), ≥ 6px above the stage track (top ≈ 97)
      const s = 1 + R.comboPop * 0.18;
      g.save(); g.translate(W - 12, 68); g.scale(s, s);
      g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      if (ct >= 1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.drawImage(A.glow(col, 64), -46, -26, 48, 40); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.font = (sim.combo >= 100 ? 19 : 22) + 'px ' + FONT; g.lineWidth = 4; g.strokeStyle = '#0B0A0F';
      g.strokeText(sim.combo, 0, 0); g.fillStyle = col; g.fillText(sim.combo, 0, 0);
      g.font = '11px ' + FONT; g.lineWidth = 3; g.fillStyle = '#F2E8D5'; g.strokeText('連擊', 0, 13); g.fillText('連擊', 0, 13);
      g.restore();
      const k = U.clamp01(sim.comboT / D.COMBO_TIMEOUT);
      g.fillStyle = 'rgba(11,10,15,0.8)'; g.fillRect(W - 50, 86, 38, 3);
      g.fillStyle = col; g.fillRect(W - 50, 86, 38 * k, 3);
    }

    // bottom: ult button + dash pip + hint (lifted by the safe-area inset); the reel sheet covers them while open
    if (sim.slot.state !== 'idle') return;
    const ux = W - 54, uy = R.ultY(), ur = 32;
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
    const dy0 = uy + 4;
    g.fillText('회피', 16, dy0 + 4);
    bar(g, 46, dy0 - 4, 64, 8, dk, PAL.jade, '#0e5a40');
    if (R.hintA > 0.01) { // control hint: first 8s, or until tap / heavy / move have each been used once — then fades out
      const a = R.hintA;
      {
        g.globalAlpha = a;
        g.textAlign = 'center'; g.font = 'bold 13px ' + FONT_B;
        const lines = ['탭: 베기 (연타 = 콤보)', '길게 눌렀다 떼기: 강타 · 결계 파쇄', '드래그: 이동 · 빠르게 쓸기: 회피(무적)'];
        const hy = uy - 92;
        g.textBaseline = 'middle';
        lines.forEach((s, i) => {
          g.fillStyle = 'rgba(11,10,15,0.72)'; frameBox(g, 40, hy + i * 23 - 10, 250, 20, 8); g.fill();
          g.fillStyle = i === 0 ? '#FFD45A' : '#F2E8D5'; g.fillText(fitText(g, s, 240, 13, 'bold #px ' + FONT_B), 165, hy + i * 23);
        });
        g.textBaseline = 'alphabetic';
        g.globalAlpha = 1;
      }
    }
  }
  /** Ult button centre (logical y), shared with input hit-testing. */
  R.ultY = function () { return 768 - R.safeB; };
  function hudPanel() {
    if (R.hudCache) return R.hudCache;
    const k = R.scale * R.dpr;
    const c = A.canvas(R.cv.width, Math.ceil(132 * k)), g = c.getContext('2d');
    g.setTransform(R.cv.width / W, 0, 0, k, 0, 0);
    const gr = g.createLinearGradient(0, 0, 0, 126);
    gr.addColorStop(0, 'rgba(11,10,15,0.96)'); gr.addColorStop(0.82, 'rgba(18,14,24,0.88)'); gr.addColorStop(1, 'rgba(11,10,15,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 126);
    g.strokeStyle = 'rgba(201,162,39,0.6)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(14, 114); g.lineTo(W - 14, 114); g.stroke();
    filigree(g, 14, 114, 0.7, false); filigree(g, W - 14, 114, 0.7, true);
    return (R.hudCache = c);
  }
  function coin(g, x, y, r) {
    g.fillStyle = '#C9A227'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = '#7a5a12'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#0B0A0F'; g.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
  }

  /* ------------------------------------------------------------ slot panel */
  /** Bottom-sheet geometry for the reels (≤ 186px tall, above the screen bottom / safe area). */
  R.slotSheet = function (prompt) {
    const h = 186, top = H - R.safeB - 8 - h;
    const rs = prompt ? 48 : 64, gap = 14;
    return { x: 10, y: top, w: W - 20, h, rs, gap, ry: top + (prompt ? 24 : 30), cx: W / 2, cy: top + (prompt ? 48 : 62) };
  };

  /* ------------------------------------------------------------ slot bottom sheet */
  function drawSlot(g, sim) {
    const s = sim.slot;
    if (s.state === 'idle') return;
    const sa = R.slotAnim;
    const L = R.slotSheet(sim.phase === 'slotPrompt');
    const { x, y, w, h, rs, gap } = L;
    const appear = s.state === 'spinning' ? U.ease.outCubic(Math.min(1, s.t / 0.2)) : 1;
    const fade = s.state === 'show' ? U.clamp01(s.showT / 0.4) : 1;
    g.save();
    g.globalAlpha = fade;
    g.translate(0, (1 - appear) * (h + 20)); // slides up from the bottom
    if (sa.jack > 0 && !(R.cut && R.cut.kind === 'jackpot')) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = U.clamp01(sa.jack) * fade * 0.8;
      g.translate(L.cx, L.cy); g.rotate(R.time * 0.6);
      const hs = 300; g.drawImage(A.halo(512), -hs / 2, -hs / 2, hs, hs);
      g.restore();
    }
    // lacquer sheet
    const bg = g.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, 'rgba(42,26,18,0.97)'); bg.addColorStop(0.5, 'rgba(18,12,16,0.97)'); bg.addColorStop(1, 'rgba(26,18,24,0.97)');
    g.fillStyle = bg; frameBox(g, x, y, w, h, 14); g.fill();
    g.strokeStyle = PAL.gold; g.lineWidth = 2; frameBox(g, x, y, w, h, 14); g.stroke();
    g.strokeStyle = 'rgba(201,162,39,0.45)'; g.lineWidth = 1; frameBox(g, x + 5, y + 5, w - 10, h - 10, 10); g.stroke();
    filigree(g, x + 9, y + 9, 0.6, false); filigree(g, x + w - 9, y + 9, 0.6, true);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '13px ' + FONT; g.fillStyle = sa.rift ? '#FFD45A' : '#E8C25A';
    g.fillText(sa.rift ? '황금 균열의 릴' : '운명의 릴', W / 2, y + 19);
    const rx0 = W / 2 - rs * 1.5 - gap;
    for (let i = 0; i < 3; i++) {
      const rx = rx0 + i * (rs + gap), ry = L.ry;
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
        const off = -Math.sin(b * Math.PI) * 6 * b;
        const sym = sa.shown[i];
        const res = s.res;
        const matched = res && (res.kind === 'jackpot' || (res.kind === 'pair' && i !== res.odd));
        if (matched) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * fade; g.drawImage(A.glow(OF.Slot.symbol(sym).color, 128), rx - 8, ry - 8, rs + 16, rs + 16); g.restore(); }
        g.drawImage(sa.rift ? A.symGold(sym, 128) : A.sym(sym, 128), rx + 3, ry + 3 + off, rs - 6, rs - 6);
        if (res && res.kind === 'pair' && i === res.odd && s.state === 'prompt') { g.fillStyle = 'rgba(11,10,15,0.55)'; g.fillRect(rx, ry, rs, rs); }
      }
      g.restore();
      g.strokeStyle = PAL.gold; g.lineWidth = 1.5; frameBox(g, rx, ry, rs, rs, 8); g.stroke();
      // symbol name under the reel — inside the sheet with ≥16px inner margin, never clipped
      if (sa.stopped[i] && sa.shown[i]) {
        const S = OF.Slot.symbol(sa.shown[i]);
        g.font = 'bold 12px ' + FONT_B; g.fillStyle = '#F2E8D5'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(S.name, rx + rs / 2, ry + rs + 11);
        g.textBaseline = 'alphabetic';
      }
    }
    g.restore();
  }

  /* ------------------------------------------------------------ banners & cut-ins */
  /** Wrap into ≤ maxLines lines, shrinking the font first; ellipsis only as a last resort. */
  function wrapText(g, str, maxW, size, minSize, font, maxLines) {
    const words = String(str).split(' ');
    for (let sz = size; sz >= minSize; sz--) {
      g.font = font.replace('#', sz);
      const lines = [];
      let cur = '';
      for (const w of words) {
        const t = cur ? cur + ' ' + w : w;
        if (g.measureText(t).width <= maxW || !cur) cur = t;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW)) return { lines, size: sz };
    }
    g.font = font.replace('#', minSize);
    const lines = [];
    let rest = String(str);
    for (let i = 0; i < maxLines && rest; i++) {
      let n = rest.length;
      while (n > 1 && g.measureText(rest.slice(0, n)).width > maxW) n--;
      let line = rest.slice(0, n);
      rest = rest.slice(n).trim();
      if (i === maxLines - 1 && rest) { while (line.length > 1 && g.measureText(line + '…').width > maxW) line = line.slice(0, -1); line += '…'; }
      lines.push(line);
    }
    return { lines, size: minSize };
  }
  R.wrapText = wrapText;

  /** Boss purification: '정화 · N관' centre banner + soul count-up (drawn over the field, under the HUD). */
  function drawPurify(g, sim) {
    const P = R.purify;
    if (!P) return;
    const t = P.t, a = U.clamp01(t / 0.25);
    g.save();
    g.globalAlpha = 0.55 * a; g.fillStyle = '#0B0A0F'; g.fillRect(0, H / 2 - 92, W, 168);
    g.globalAlpha = a;
    const s = 1 + 0.25 * (1 - U.ease.outCubic(U.clamp01(t / 0.4)));
    g.translate(W / 2, H / 2 - 22); g.scale(s, s);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = PAL.gold; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-150, -46); g.lineTo(150, -46); g.moveTo(-150, 70); g.lineTo(150, 70); g.stroke();
    g.font = '46px ' + FONT; g.lineWidth = 7; g.strokeStyle = '#0B0A0F';
    const title = '정화 · ' + P.stage + '관';
    g.strokeText(title, 0, 0); g.fillStyle = '#FFE7A0'; g.fillText(title, 0, 0);
    const k = U.ease.outCubic(U.clamp01((t - 0.4) / 0.9));
    const n = Math.round(P.souls * k);
    g.font = 'bold 20px ' + FONT_B; g.lineWidth = 4;
    g.strokeText('영혼 +' + n, 0, 44); g.fillStyle = '#B9A8FF'; g.fillText('영혼 +' + n, 0, 44);
    if (sim && sim.purify && sim.purifyT >= 2 && sim.phase === 'clear') { g.font = '12px ' + FONT_B; g.fillStyle = 'rgba(242,232,213,' + (0.5 + 0.3 * Math.sin(R.time * 5)) + ')'; g.fillText('탭하여 계속', 0, 84); }
    g.restore();
  }

  function drawBanners(g) {
    let y = 372;
    for (const b of R.banners) {
      const k = b.t / b.dur;
      const ain = U.clamp01(b.t / 0.15), aout = U.clamp01((1 - k) / 0.2);
      const a = Math.min(ain, aout);
      const sc = 0.8 + 0.2 * U.ease.outBack(ain);
      const big = !b.small;
      const pic = b.foe ? 64 : 0;
      const tw = (b.foe ? 262 : 340);
      const tsz = big ? 30 : 18;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const title = wrapText(g, b.txt, tw, tsz, big ? 20 : 14, '#px ' + FONT, 1);
      const sub = b.sub ? wrapText(g, b.sub, tw, big ? 14 : 13, 11, 'bold #px ' + FONT_B, 2) : null;
      const lh = sub ? sub.size + 4 : 0;
      const hh = Math.max(pic ? 60 : 0, 14 + title.size + (sub ? 6 + lh * sub.lines.length : 0));
      g.save(); g.globalAlpha = a;
      g.translate(W / 2, y + hh / 2); g.scale(sc, sc);
      const gr = g.createLinearGradient(-W / 2, 0, W / 2, 0);
      gr.addColorStop(0, 'rgba(11,10,15,0)'); gr.addColorStop(0.18, 'rgba(11,10,15,0.88)'); gr.addColorStop(0.82, 'rgba(11,10,15,0.88)'); gr.addColorStop(1, 'rgba(11,10,15,0)');
      g.fillStyle = gr; g.fillRect(-W / 2, -hh / 2, W, hh);
      g.strokeStyle = hexA(b.col, 0.8); g.lineWidth = 1;
      g.beginPath(); g.moveTo(-160, -hh / 2); g.lineTo(160, -hh / 2); g.moveTo(-160, hh / 2); g.lineTo(160, hh / 2); g.stroke();
      const cx = b.foe ? 34 : 0;
      if (b.foe) {
        const spr = A.battle('foe', b.foe, null, 70);
        const ph = Math.min(70, hh + 8), pw = ph * (spr.cw / spr.ch);
        g.drawImage(spr.img, -W / 2 + 52 - pw / 2, hh / 2 - ph + 2, pw, ph);
      }
      let ty = -hh / 2 + 7 + title.size / 2;
      g.font = title.size + 'px ' + FONT;
      g.lineWidth = 5; g.strokeStyle = '#0B0A0F'; g.strokeText(title.lines[0], cx, ty);
      g.fillStyle = b.col; g.fillText(title.lines[0], cx, ty);
      if (sub) {
        g.font = 'bold ' + sub.size + 'px ' + FONT_B; g.fillStyle = '#F2E8D5';
        ty += title.size / 2 + 6 + lh / 2;
        for (const l of sub.lines) { g.fillText(l, cx, ty); ty += lh; }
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
      const L = R.slotSheet(false);
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(L.cx, L.cy); g.rotate(-R.time);
      const hs = 240 + 140 * U.ease.outCubic(k); g.drawImage(A.halo(512), -hs / 2, -hs / 2, hs, hs); g.restore();
      const sz = 92 * U.ease.outBack(U.clamp01(c.t / 0.3));
      g.drawImage(A.sym(c.sym, 256), W / 2 - sz / 2, L.y - 58 - sz / 2, sz, sz);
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

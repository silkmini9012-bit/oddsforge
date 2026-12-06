/* ================================================================
   신화 융합 (blade T3+ + matching aura + matching triple -> transcendent weapon, run only)
   + 전투력 readout. (R6: the sigil rack / soul shop were removed: growth lives in the forge tabs)
   ================================================================ */
function rackMult() { return 1; }
// in-run combat power: forge power x run build (class, cores, auras, mythic, current max HP)
function powerValue() {
  const auraF = 1 + 0.25 * H.auras.length + (G.mythic >= 0 ? 0.8 : 0);
  const hpF = H.mhp / Math.max(1, heroMaxHpBase(H.cls));
  return Math.round(metaPower() * (H.def.dmg / 10) * (1 + 0.08 * H.cores[CO_ATK]) * auraF * hpF * gearDmg());
}
function powerBump() { const p = powerValue(); if (G.powerShown && p > G.powerShown) { G.powerUpT = 1.5; G.powerFrom = G.powerShown; } G.powerShown = p; }

/* ---------------- mythic fusion ---------------- */
const MYTHICS = [
  { id: 'dawn', n: '여명 파쇄자', sym: S_SWORD, aura: 0, col: C.OR, d: '360° 화염 파동' },
  { id: 'aegis', n: '수호의 바퀴', sym: S_SHIELD, aura: 1, col: C.B3, d: '방패 3개 · 받는 피해 -30%' },
  { id: 'harvest', n: '영혼 수확', sym: S_SKULL, aura: 3, col: C.G3, d: '처치하면 영혼탄 발사' },
  { id: 'starfall', n: '별똥별', sym: S_STAR, aura: 2, col: C.YL, d: '별 6개가 떨어진다' },
  { id: 'midas', n: '미다스의 칼날', sym: S_COIN, aura: 4, col: C.BR3, d: '금화탄 · 금화 2배' },
  { id: 'maw', n: '공허의 아귀', sym: -1, aura: 5, col: C.V2, d: '끌어당겨 분쇄' },
];
function tryFusion(sym) {
  if (G.mythic >= 0 || bladeT() < 3) return false;
  for (let i = 0; i < MYTHICS.length; i++) {
    const m = MYTHICS[i];
    if ((m.sym === sym || m.sym === -1) && H.auraLv[m.aura] > 0) { fuse(i); return true; }
  }
  return false;
}
function fuse(i) {
  const m = MYTHICS[i];
  G.mythic = i; G.mythT = 0; G.fuseT = 1.6;
  tfStart(tfMythic(m));   // R9 transformation cut (its badge names the fusion)
  G.flashFull = true; flash(C.CR, 0.5); shake(0.7);   // R25: the sound belongs to the cut's reveal (revealFx 'tf_mythic')
  ring(H.x, H.y - 6, 4, 90, 0.6, m.col, 0); ring(H.x, H.y - 6, 4, 60, 0.45, C.CR, 0);
  for (let k = 0; k < 36; k++) { const a = k / 36 * 6.283; particle(H.x, H.y - 8, Math.cos(a) * 110, Math.sin(a) * 110, 0, 0.7, k & 1 ? m.col : C.CR, 2); }
  if (!MS.mythic) MS.mythic = {};
  if (!MS.mythic[m.id]) { MS.mythic[m.id] = 1; saveMeta(); }
  powerBump();
}
function mythicDmg(k) { return H.def.dmg * heroDmgMult() * k; }
function updateMythic(dt) {
  if (G.mythic < 0 || H.st === H_DEAD) return;
  const m = MYTHICS[G.mythic];
  G.mythT += dt;
  if (G.fuseT > 0) G.fuseT -= dt;
  const id = m.id;
  if (id === 'dawn') {
    G.mA = (G.mA || 0) - dt;
    if (G.mA <= 0) { G.mA = 0.9; ring(H.x, H.y - 4, 6, 52, 0.35, C.OR, 0); ring(H.x, H.y - 4, 4, 46, 0.3, C.YL, 2); areaDamage(H.x, H.y - 4, 52, mythicDmg(3), 60, false); sfx('nova'); }
  } else if (id === 'aegis') {
    G.mA = (G.mA || 0) - dt;
    if (G.mA <= 0) {
      G.mA = 0.4;
      for (let k = 0; k < 3; k++) { const a = G.time * 3 + k * 2.094, sx = H.x + Math.cos(a) * 20, sy = H.y - 6 + Math.sin(a) * 16; areaDamage(sx, sy, 9, mythicDmg(1.5), 80, false); }
    }
  } else if (id === 'starfall') {
    G.mA = (G.mA || 0) - dt;
    if (G.mA <= 0) {
      G.mA = 1.2;
      let n = 0;
      for (let i = 0; i < ENEMIES.length && n < 6; i++) { const e = ENEMIES[i]; if (!e.on || e.st === E_DIE || e.st === E_SPAWN) continue; if (Math.random() < 0.6) { n++; ring(e.x, e.y - 4, 2, 14, 0.25, C.YL, 0); for (let k = 0; k < 5; k++) particle(e.x + rnd(-3, 3), e.y - 30 - k * 4, 0, 160, 0, 0.18, C.YL, 2); areaDamage(e.x, e.y - 4, 12, mythicDmg(2), 30, false); } }
      if (n) sfx('crit');
    }
  } else if (id === 'midas') {
    G.mA = (G.mA || 0) - dt;
    if (G.mA <= 0) {
      const t = nearestEnemy(H.x, H.y - 7, 120, null);
      G.mA = t ? 0.8 : 0.2;
      if (t) { const pr = grabP(); if (pr) { const a = Math.atan2(t.y - t.def.h * 0.4 - (H.y - 8), t.x - H.x); pr.k = 1; pr.x = H.x; pr.y = H.y - 8; pr.vx = Math.cos(a) * 170; pr.vy = Math.sin(a) * 170; pr.t = 0; pr.life = 0.8; pr.dmg = mythicDmg(1.8); pr.m = M.fx_coin; pr.hn = 0; pr.tgt = null; sfx('coin'); } }
    }
  } else if (id === 'maw') {
    G.mA = (G.mA || 0) - dt;
    if (G.mA <= 0) {
      G.mA = 3;
      for (let i = 0; i < ENEMIES.length; i++) { const e = ENEMIES[i]; if (!e.on || e.st === E_DIE) continue; const dx = H.x - e.x, dy = H.y - e.y, l = Math.sqrt(dx * dx + dy * dy) || 1; if (l < 70 && !e.def.boss) { e.kx += dx / l * 140; e.ky += dy / l * 140; } }
      G.mawT = 0.35;
      ring(H.x, H.y - 4, 70, 6, 0.35, C.V2, 2);
    }
    if (G.mawT > 0) { G.mawT -= dt; if (G.mawT <= 0) { ring(H.x, H.y - 4, 4, 60, 0.3, C.V1, 0); areaDamage(H.x, H.y - 4, 60, mythicDmg(4), 40, false); shake(0.4); sfx('nova'); } }
  }
}
function mythicOnKill(e) {
  if (G.mythic < 0) return;
  const id = MYTHICS[G.mythic].id;
  if (id === 'harvest') {
    const t = nearestEnemy(e.x, e.y - 6, 90, e);
    if (t) { const p = grabP(); if (p) { p.k = 0; p.x = e.x; p.y = e.y - 8; p.vx = rnd(-30, 30); p.vy = -50; p.t = 0; p.life = 1.6; p.dmg = mythicDmg(2); p.m = M.fx_skull; p.hn = 0; p.tgt = t; } }
    if (Math.random() < 0.3) healHero(1, false);
  }
}
function mythicGoldMul() { return G.mythic >= 0 && MYTHICS[G.mythic].id === 'midas' ? 2 : 1; }
function mythicDmgTaken() { return G.mythic >= 0 && MYTHICS[G.mythic].id === 'aegis' ? 0.7 : 1; }
function sigilResetRun() {
  G.triT = 0; G.mythic = -1; G.mythT = 0; G.fuseT = 0; G.mA = 0; G.mawT = 0;
  G.powerShown = 0; G.powerUpT = 0; G.powerFrom = 0;
}

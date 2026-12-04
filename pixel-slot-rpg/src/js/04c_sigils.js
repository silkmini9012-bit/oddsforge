/* ================================================================
   R5: SIGIL RACK (Balatro-style ordered multipliers) + soul shop,
   MYTHIC FUSION (blade T3+ + matching triple + aura -> transcendent weapon)
   ================================================================ */
// k: 'a' adds to the running value, 'm' multiplies it. Evaluated left -> right from 1.0.
const SIGILS = [
  { id: 'ember', n: 'EMBER', k: 'a', cost: 20, d: '+0.3', icon: 'icon_ember', v: function () { return 0.3; } },
  { id: 'whet', n: 'WHETSTONE', k: 'a', cost: 35, d: '+0.5', icon: 'icon_atk', v: function () { return 0.5; } },
  { id: 'twin', n: 'TWIN EDGE', k: 'm', cost: 45, d: 'X1.5', icon: 'icon_crit', v: function () { return 1.5; } },
  { id: 'fury', n: 'FURY', k: 'm', cost: 35, d: 'X2 IF HP<50%', icon: 'icon_heart', v: function () { return H.hp < H.mhp * 0.5 ? 2 : 1; } },
  { id: 'starlit', n: 'STARLIT', k: 'm', cost: 40, d: 'X1.8 8S AFTER X3', icon: 'icon_star', v: function () { return G.triT > 0 ? 1.8 : 1; } },
  { id: 'hoard', n: 'HOARD', k: 'a', cost: 25, d: '+0.1 PER 50G', icon: 'icon_gold', v: function () { return 0.1 * Math.floor(G.gold / 50); } },
  { id: 'choir', n: 'CHOIR', k: 'a', cost: 30, d: '+0.4 PER AURA', icon: 'icon_echo', v: function () { return 0.4 * H.auras.length; } },
  { id: 'glass', n: 'GLASS', k: 'm', cost: 50, d: 'X2.5 -30% MAXHP', icon: 'icon_gem', v: function () { return 2.5; } },
  { id: 'mirror', n: 'MIRROR', k: 'c', cost: 55, d: 'COPIES LEFT', icon: 'icon_mom', v: function () { return 0; } },
  { id: 'patience', n: 'PATIENCE', k: 'a', cost: 30, d: '+1 IF UNHIT 10S', icon: 'icon_swift', v: function () { return G.noHitT >= 10 ? 1 : 0; } },
];
const RACK_N = 5;
function rackValue(rack, upto) {
  let v = 1;
  const n = upto === undefined ? rack.length : upto;
  for (let i = 0; i < n; i++) {
    let s = SIGILS[rack[i]];
    if (s.k === 'c') { if (i === 0) continue; s = SIGILS[rack[i - 1]]; if (s.k === 'c') continue; }
    if (s.k === 'a') v += s.v(); else v *= s.v();
  }
  return v;
}
function rackMult() { return G.rack ? rackValue(G.rack) : 1; }
function rackHas(id) { if (!G.rack) return false; for (const i of G.rack) if (SIGILS[i].id === id) return true; return false; }
function glassApply() { // GLASS lowers max HP while it sits in the rack
  const want = rackHas('glass') ? 0.7 : 1;
  if (G.glassM !== want) { const base = H.mhp / (G.glassM || 1); G.glassM = want; H.mhp = Math.round(base * want); H.hp = Math.min(H.hp, H.mhp); }
}

/* ---------------- shop (between waves, on the card screen) ---------------- */
const SHOP = { offers: [-1, -1, -1], sel: -1, rsel: -1, rerolls: 0, msg: '', msgT: 0 };
function shopRoll() {
  const used = {};
  for (let i = 0; i < 3; i++) {
    let s; let n = 0;
    do { s = (Math.random() * SIGILS.length) | 0; n++; } while ((used[s] || rackHasIdx(s)) && n < 30);
    used[s] = 1; SHOP.offers[i] = s;
  }
  SHOP.sel = -1;
}
function rackHasIdx(s) { return G.rack && G.rack.indexOf(s) >= 0; }
function shopOpen() { SHOP.rerolls = 0; SHOP.rsel = -1; shopRoll(); }
function rerollCost() { return 5 + 2 * SHOP.rerolls; }
function shopMsg(s) { SHOP.msg = s; SHOP.msgT = 1.6; }
function shopBuy(i) {
  const s = SHOP.offers[i]; if (s < 0) return false;
  const c = SIGILS[s].cost;
  if (G.rack.length >= RACK_N) { shopMsg('RACK FULL: SELL ONE'); sfx('miss'); return false; }
  if (G.gold < c) { shopMsg('NEED ' + c + ' GOLD'); sfx('miss'); return false; }
  G.gold -= c; G.rack.push(s); SHOP.offers[i] = -1; SHOP.sel = -1; SHOP.rsel = G.rack.length - 1;
  glassApply(); sfx('buy'); shopMsg(SIGILS[s].n + ' -> RACK'); powerBump();
  return true;
}
function shopReroll() {
  const c = rerollCost();
  if (G.gold < c) { shopMsg('NEED ' + c + ' GOLD'); sfx('miss'); return false; }
  G.gold -= c; SHOP.rerolls++; shopRoll(); sfx('spin'); return true;
}
function rackMove(d) {
  const i = SHOP.rsel, j = i + d;
  if (i < 0 || j < 0 || j >= G.rack.length) return false;
  const t = G.rack[i]; G.rack[i] = G.rack[j]; G.rack[j] = t; SHOP.rsel = j; sfx('tick'); powerBump(); return true;
}
function rackSell() {
  const i = SHOP.rsel; if (i < 0 || i >= G.rack.length) return false;
  const s = G.rack.splice(i, 1)[0]; G.gold += Math.floor(SIGILS[s].cost / 2); SHOP.rsel = -1;
  glassApply(); sfx('coin'); shopMsg('SOLD +' + Math.floor(SIGILS[s].cost / 2) + 'G'); powerBump(); return true;
}
function rackBreak() { // destroy for a one-off heal (Balatro "destroy" with a payoff)
  const i = SHOP.rsel; if (i < 0 || i >= G.rack.length) return false;
  G.rack.splice(i, 1); SHOP.rsel = -1; glassApply();
  healHero(H.mhp * 0.2, true); sfx('nova'); shopMsg('BROKEN: +20% HP'); powerBump(); return true;
}

/* ---------------- POWER readout ---------------- */
function powerValue() {
  const B = BLADE[bladeT()];
  const auraF = 1 + 0.25 * H.auras.length + (G.mythic >= 0 ? 0.8 : 0);
  return Math.round(H.def.dmg * B.hits * (1 + 0.05 * MS.relics.whet) * (1 + 0.25 * (rackValueStatic() - 1)) * (1 + 0.08 * H.cores[CO_ATK]) * auraF * (H.mhp / 100) * 10);
}
function rackValueStatic() { // conditions assumed met (best case) so POWER is stable
  if (!G.rack) return 1;
  let v = 1;
  for (let i = 0; i < G.rack.length; i++) {
    let s = SIGILS[G.rack[i]];
    if (s.k === 'c') { if (i === 0) continue; s = SIGILS[G.rack[i - 1]]; if (s.k === 'c') continue; }
    const val = s.id === 'fury' ? 2 : s.id === 'starlit' ? 1.8 : s.id === 'patience' ? 1 : s.v();
    if (s.k === 'a') v += val; else v *= val;
  }
  return v;
}
function powerBump() { const p = powerValue(); if (G.powerShown && p > G.powerShown) { G.powerUpT = 1.5; G.powerFrom = G.powerShown; } G.powerShown = p; }

/* ---------------- mythic fusion ---------------- */
const MYTHICS = [
  { id: 'dawn', n: 'DAWNBREAKER', sym: S_SWORD, aura: 0, col: C.OR, d: '360 FLAME WAVE' },
  { id: 'aegis', n: 'AEGIS WHEEL', sym: S_SHIELD, aura: 1, col: C.B3, d: '3 SHIELDS, -30% DMG' },
  { id: 'harvest', n: 'SOUL HARVEST', sym: S_SKULL, aura: 3, col: C.G3, d: 'KILLS LAUNCH SOULS' },
  { id: 'starfall', n: 'STARFALL', sym: S_STAR, aura: 2, col: C.YL, d: '6 FALLING STARS' },
  { id: 'midas', n: 'MIDAS EDGE', sym: S_COIN, aura: 4, col: C.BR3, d: 'GOLD SHOTS, 2X GOLD' },
  { id: 'maw', n: 'VOID MAW', sym: -1, aura: 5, col: C.V2, d: 'PULL + CRUSH' },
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
  banner('MYTHIC FUSION', 'p', m.n, 'y', 2.2, 'icon_star');
  G.flashFull = true; flash(C.CR, 0.5); shake(0.7); sfx('evolve');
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
      if (t) { const pr = grab(PROJ); if (pr) { const a = Math.atan2(t.y - t.def.h * 0.4 - (H.y - 8), t.x - H.x); pr.k = 1; pr.x = H.x; pr.y = H.y - 8; pr.vx = Math.cos(a) * 170; pr.vy = Math.sin(a) * 170; pr.t = 0; pr.life = 0.8; pr.dmg = mythicDmg(1.8); pr.m = M.fx_coin; pr.hn = 0; pr.tgt = null; sfx('coin'); } }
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
    if (t) { const p = grab(PROJ); if (p) { p.k = 0; p.x = e.x; p.y = e.y - 8; p.vx = rnd(-30, 30); p.vy = -50; p.t = 0; p.life = 1.6; p.dmg = mythicDmg(2); p.m = M.fx_skull; p.hn = 0; p.tgt = t; } }
    if (Math.random() < 0.3) healHero(1, false);
  }
}
function mythicGoldMul() { return G.mythic >= 0 && MYTHICS[G.mythic].id === 'midas' ? 2 : 1; }
function mythicDmgTaken() { return G.mythic >= 0 && MYTHICS[G.mythic].id === 'aegis' ? 0.7 : 1; }
function sigilResetRun() {
  G.rack = []; G.glassM = 1; G.triT = 0; G.mythic = -1; G.mythT = 0; G.fuseT = 0; G.mA = 0; G.mawT = 0;
  G.powerShown = 0; G.powerUpT = 0; G.powerFrom = 0;
  SHOP.offers = [-1, -1, -1]; SHOP.sel = -1; SHOP.rsel = -1;
}

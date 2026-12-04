/* ================================================================
   R4 meta screens: forge, codex, extract/descend, dummy room,
   offline claim, run summary. All text on integer coords, drawn
   after resetV() so it stays crisp (R3).
   ================================================================ */
const SYM_CELL_ICON = ['icon_atk', 'icon_shield', 'icon_kills', 'icon_star', 'icon_gold', 'icon_heart', 'icon_heart', 'icon_heart'];
function fmtN(n) { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(1) + 'K' : '' + n; }
function box(x, y, w, h, fill, edge) { rectP(x, y, w, h, edge); rectP(x + 1, y + 1, w - 2, h - 2, fill); }
function btn(x, y, w, h, label, col, on) {
  box(x, y, w, h, on ? C.D3 : C.D2, on ? C.YL : C.P1);
  text(label, x + (w >> 1), y + ((h - 7) >> 1), col || 'w', 1);
}
function inR(x, y, rx, ry, rw, rh) { return x >= rx && x < rx + rw && y >= ry && y < ry + rh; }
function silhouette(m, fi, x, y, flip) {
  const f = m.frames[fi] || m.frames[0];
  x = Math.round(x - m.anchor[0]); y = Math.round(y - m.anchor[1]);
  if (!flip) v.drawImage(shadeSheet, f[0], f[1], f[2], f[3], x, y, f[2], f[3]);
  else { v.setTransform(-1, 0, 0, 1, x + f[2], 0); v.drawImage(shadeSheet, f[0], f[1], f[2], f[3], 0, y, f[2], f[3]); v.setTransform(1, 0, 0, 1, 0, 0); }
}
function drawBossHead(cx, cy, shade) { // 22x22 crop of the boss idle frame (head + horns)
  const m = EM[T_BOSS][0].idle, f = m.frames[0];
  v.drawImage(shade ? shadeSheet : sheet, f[0] + 13, f[1] + 2, 22, 22, cx - 11, cy - 11, 22, 22);
}

/* ---------------- FORGE ---------------- */
const FL = { reelX: 3, reelW: 44, cellY: 37, cellH: 18, bladeX: 141, bladeW: 51 };
function drawForge() {
  rectP(0, 0, VW, VH, C.K);
  // header
  rectP(0, 0, VW, 24, C.D1); rectP(0, 23, VW, 1, C.D3);
  text('THE FORGE', 4, 3, 'o', 0);
  spr(M.icon_gem, 0, 104, 7); text(fmtN(MS.souls), 110, 3, 'p', 0);
  spr(M.icon_gold, 0, 152, 7); text(fmtN(MS.ore), 158, 3, 'y', 0);
  text('RUNS ' + MS.stats.runs + '  CLEARS ' + MS.stats.clears + '  DEEP ' + MS.stats.deepest, 4, 14, 'd', 0);
  // reels
  for (let k = 0; k < 3; k++) {
    const x0 = FL.reelX + k * 46, r = MS.reels[k], tot = reelTot(k);
    text('REEL' + (k + 1), x0 + 22, 28, 'd', 1);
    for (let i = 0; i < MAX_CELLS; i++) {
      const y = FL.cellY + i * FL.cellH;
      if (i < r.length) {
        const c = r[i], sel = FG.sel[0] === k && FG.sel[1] === i;
        box(x0, y, FL.reelW, FL.cellH - 1, c.l >= 5 ? C.D3 : C.D1, sel ? C.YL : c.l >= 3 ? C.BR2 : C.D3);
        sprScaled(M[SYM_CELL_ICON[c.s]], 0, x0 + 10, y + 9, 2);
        text('L' + c.l, x0 + 21, y + 1, c.l >= 5 ? 'y' : c.l >= 3 ? 'o' : 'w', 0);
        text(Math.round(cellW(c) / tot * 100) + '%', x0 + 21, y + 9, 'd', 0);
      } else if (i === r.length) {
        box(x0, y, FL.reelW, FL.cellH - 1, C.K, C.P1);
        text('+' + ADD_CELL[r.length - 6], x0 + 22, y + 5, 'd', 1);
        break;
      }
    }
  }
  // blade rack
  const T = bladeT(), B = BLADE[T], bx = FL.bladeX, bc = bx + 25;
  box(bx, 28, FL.bladeW, 154, C.D1, T >= 3 ? C.BR2 : C.D3);
  text('BLADE', bc, 31, 'd', 1);
  if (B.ring) ringP(bc, 58, 14 + ((G.time * 4) | 0) % 2, B.ring, 2, G.time * 30, false);
  sprScaled(M.icon_atk, 0, bc, 58, 3);
  text('T' + T, bc, 76, BLADE_TCOL[T], 1, 2);
  text(B.arc + 'DEG', bc, 95, 'w', 1);
  text(B.range + 'PX', bc, 104, 'w', 1);
  text(B.hits + ' HIT' + (B.hits > 1 ? 'S' : ''), bc, 113, 'w', 1);
  text(B.proj + ' WAVE', bc, 122, B.proj ? 'y' : 'd', 1);
  if (T < 5) {
    text('NEXT T' + (T + 1), bc, 138, BLADE_TCOL[T + 1], 1);
    spr(M.icon_gem, 0, bx + 9, 151); text(fmtN(BLADE_COST[T + 1]), bx + 15, 147, MS.souls >= BLADE_COST[T + 1] ? 'p' : 'd', 0);
    text('TAP=UP', bc, 164, MS.souls >= BLADE_COST[T + 1] && (((G.time * 3) | 0) & 1) ? 'y' : 'd', 1);
  } else text('MAX', bc, 147, 'p', 1);
  // odds
  const od = oddsTable();
  let bs = 0; for (let s = 1; s < 5; s++) if (od.tri[s] > od.tri[bs]) bs = s;
  text('TRIPLE/SPIN ' + (od.any * 100).toFixed(1) + '%', 4, 186, 'w', 0);
  spr(M[SYM_CELL_ICON[bs]], 0, 132, 190); text((od.tri[bs] * 100).toFixed(1) + '%', 138, 186, 'y', 0);
  // selected cell panel
  const sc = MS.reels[FG.sel[0]][FG.sel[1]] || MS.reels[0][0];
  box(0, 196, VW, 57, C.D1, C.D3);
  text('R' + (FG.sel[0] + 1) + ' C' + (FG.sel[1] + 1) + ' ' + SYM_NAMES[sc.s] + ' L' + sc.l, 4, 199, 'y', 0);
  btn(3, 208, 78, 15, sc.l < 5 ? 'UP ' + CELL_UP[sc.l] : 'MAX', sc.l < 5 && MS.souls >= CELL_UP[sc.l] ? 'p' : 'd', false);
  text(sc.l < 5 ? 'WT ' + cellW(sc).toFixed(2) + '>' + cellW({ l: sc.l + 1 }).toFixed(2) : 'WT 2.40', 86, 212, 'd', 0);
  text('ENGRAVE', 4, 230, 'w', 0); text(ENGRAVE_COST + '', 4, 239, MS.souls >= ENGRAVE_COST ? 'p' : 'd', 0);
  for (let s = 0; s < 6; s++) {
    const x = 50 + s * 23;
    box(x, 227, 20, 20, sc.s === s ? C.D3 : C.K, sc.s === s ? C.YL : C.P1);
    sprScaled(M[SYM_CELL_ICON[s]], 0, x + 10, 237, 2);
  }
  // relics
  text('RELICS', 4, 256, 'o', 0); spr(M.icon_gold, 0, 46, 260); text('ORE', 52, 256, 'y', 0);
  for (let i = 0; i < RELICS.length; i++) {
    const R = RELICS[i], lv = MS.relics[R.id], x = 3 + i * 27;
    box(x, 265, 25, 24, lv ? C.D2 : C.K, FG.relic === i ? C.YL : lv >= R.max ? C.BR2 : C.P1);
    spr(M[R.icon], 0, x + 12, 273);
    for (let k = 0; k < R.max; k++) rectP(x + 3 + k * 4, 283, 3, 2, k < lv ? C.YL : C.D3);
  }
  if (FG.relic >= 0) {
    const R = RELICS[FG.relic], lv = MS.relics[R.id];
    text(R.name + ' ' + lv + '/' + R.max, 4, 293, 'w', 0);
    if (lv < R.max) { spr(M.icon_gold, 0, 150, 297); text('' + R.cost[lv], 156, 293, MS.ore >= R.cost[lv] ? 'y' : 'd', 0); }
    text(R.d + (lv < R.max ? '  TAP AGAIN' : ''), 4, 302, 'd', 0);
  } else text('TAP A RELIC TO SEE IT', 4, 293, 'd', 0);
  // socket / next goal / codex
  if (MS.relics.socket) text('SOCKET ' + (MS.equip >= 0 ? AB[MS.equip].name : 'EMPTY') + ' >', 4, 313, 'c', 0);
  else { const g = nextGoal(); text(g ? 'NEXT: ' + g.hint[0] : 'ALL HIDDEN FOUND', 4, 313, 'p', 0); }
  text('CODEX ' + codexPct() + '%', 4, 323, 'c', 0);
  text('SOUL JAR', 112, 323, 'd', 0);
  const jar = clamp(MS.souls / Math.max(1, T < 5 ? BLADE_COST[T + 1] : 3000), 0, 1);
  rectP(162, 324, 29, 5, C.D3); rectP(163, 325, Math.round(27 * jar), 3, C.V2);
  // message
  if (FG.msgT > 0) text(FG.msg, 97, 333, FG.msgCol, 1);
  btn(3, 344, 92, 18, 'TRAINING', FG.tryHint && (((G.time * 3) | 0) & 1) ? 'y' : 'w', FG.tryHint);
  btn(100, 344, 92, 18, 'CODEX', 'c', false);
  text(FG.tryHint ? 'TEST YOUR NEW BLADE' : 'DEPTH 1  12 WAVES  TYRANT', 97, 372, FG.tryHint ? 'y' : 'd', 1);
  btn(8, 388, 179, 28, '', 'w', true);
  text('START RUN', 97, 395, 'y', 1, 2);
  spr(M[Snd.muted ? 'icon_sound_off' : 'icon_sound_on'], 0, 187, 7);
  if (G.claimT > 0) drawClaim();
}
function forgeTap(x, y) {
  for (let k = 0; k < 3; k++) {
    const x0 = FL.reelX + k * 46, n = MS.reels[k].length;
    if (x >= x0 && x < x0 + FL.reelW && y >= FL.cellY) {
      const i = ((y - FL.cellY) / FL.cellH) | 0;
      if (i < n) { FG.sel = [k, i]; sfx('tick'); return; }
      if (i === n && n < MAX_CELLS) { forgeAddCell(k); return; }
    }
  }
  if (inR(x, y, FL.bladeX, 28, FL.bladeW, 154)) { forgeBlade(); return; }
  if (inR(x, y, 3, 208, 78, 15)) { forgeUpgradeCell(); return; }
  for (let s = 0; s < 6; s++) if (inR(x, y, 50 + s * 23, 227, 20, 20)) { forgeEngrave(s); return; }
  for (let i = 0; i < RELICS.length; i++) if (inR(x, y, 3 + i * 27, 265, 25, 24)) { if (FG.relic === i) forgeRelic(i); else { FG.relic = i; sfx('tick'); } return; }
  if (MS.relics.socket && inR(x, y, 0, 310, VW, 11)) { cycleEquip(); return; }
  if (inR(x, y, 3, 344, 92, 18)) { enterDummy(); return; }
  if (inR(x, y, 100, 344, 92, 18)) { G.state = ST_CODEX; CG.sel = -1; return; }
  if (inR(x, y, 8, 388, 179, 28)) { startRunFromForge(); return; }
}

/* ---------------- CODEX ---------------- */
const CG = { sel: -1 };
function codexCell(i) { // grid position of CODEX[i] (foes/elites/bosses grid, then souls, cores, classes)
  const c = CODEX[i];
  if (c.g === 0) { const j = i; return [4 + (j % 8) * 23, 36 + ((j / 8) | 0) * 23, 22]; }
  if (c.g === 1) return [4 + c.i * 23, 122, 22];
  if (c.g === 2) return [4 + c.i * 23, 162, 22];
  return [4 + CLASS_IDS.indexOf(c.c) * 37, 202, 34];
}
function drawCodex() {
  rectP(0, 0, VW, VH, C.K);
  rectP(0, 0, VW, 24, C.D1); rectP(0, 23, VW, 1, C.D3);
  text('CODEX', 4, 3, 'c', 0);
  text(codexCount() + '/' + CODEX_TOTAL + '  ' + codexPct() + '%', 190, 3, 'y', 2);
  rectP(4, 15, 187, 4, C.D3); rectP(5, 16, Math.round(185 * codexCount() / CODEX_TOTAL), 2, C.B3);
  text('FOES', 4, 27, 'o', 0); text('SOULS', 4, 113, 'o', 0); text('CORES', 4, 153, 'o', 0); text('CLASSES', 4, 193, 'o', 0);
  for (let i = 0; i < CODEX.length; i++) {
    const c = CODEX[i], p = codexCell(i), got = codexHas(c.k), cx = p[0] + (p[2] >> 1), cy = p[1] + (p[2] >> 1);
    box(p[0], p[1], p[2], p[2], got ? C.D2 : C.D1, CG.sel === i ? C.YL : got ? C.P1 : C.D3);
    if (c.g === 0) {
      if (c.t === T_BOSS) drawBossHead(cx, cy, !got);
      else { const m = EM[c.t][c.v].run, fi = ((G.time * 4) | 0) % m.frames.length; if (got) spr(m, fi, cx, cy + 9, false); else silhouette(m, 0, cx, cy + 9, false); }
      if (c.deep && got) text('D', p[0] + 2, p[1] + 1, 'r', 0);
    } else if (c.g === 1) { const m = M['aura_' + AB[c.i].id]; if (got) sprScaled(m, 0, cx, cy, 2); else { v.globalAlpha = 0.25; sprScaled(m, 0, cx, cy, 2); v.globalAlpha = 1; } }
    else if (c.g === 2) { const m = M['icon_' + CORES[c.i].id]; if (got) sprScaled(m, 0, cx, cy, 2); else { v.globalAlpha = 0.25; sprScaled(m, 0, cx, cy, 2); v.globalAlpha = 1; } }
    else { const m = HM[c.c].idle; if (got) sprA(m, G.time, cx, cy + 12, false, false, false); else silhouette(m, 0, cx, cy + 12, false); }
  }
  // hidden classes
  text('HIDDEN', 4, 241, 'p', 0);
  for (let i = 0; i < HIDDEN.length; i++) {
    const h = HIDDEN[i], y = 250 + i * 38, got = MS.hidden[h.id];
    box(4, y, 187, 35, got ? C.D2 : C.D1, got ? C.V2 : C.D3);
    const m = HM[h.base].idle;
    if (got) sprA(m, G.time, 20, y + 30, false, false, false); else silhouette(m, 0, 20, y + 30, false);
    if (!got) text('?', 19, y + 10, 'p', 1);
    text(got ? h.n : '???', 36, y + 3, got ? 'y' : 'd', 0);
    text(got ? h.how : h.hint[0], 36, y + 13, got ? 'd' : 'p', 0);
    if (!got) text(h.hint[1], 36, y + 22, 'p', 0);
  }
  if (CG.sel >= 0) { const c = CODEX[CG.sel]; text(codexHas(c.k) ? c.n : '??? (NOT YET MET)', 97, 367, codexHas(c.k) ? 'w' : 'd', 1); }
  else text('TAP AN ENTRY', 97, 367, 'd', 1);
  btn(8, 388, 179, 26, 'BACK TO FORGE', 'w', false);
}
function codexTap(x, y) {
  if (inR(x, y, 8, 388, 179, 26)) { G.state = ST_FORGE; return; }
  for (let i = 0; i < CODEX.length; i++) { const p = codexCell(i); if (inR(x, y, p[0], p[1], p[2], p[2])) { CG.sel = i; sfx('tick'); return; } }
}

/* ---------------- EXTRACT / DESCEND ---------------- */
function drawDecide() {
  dimArena(0.5);
  const D = G.dec, nd = G.depth + 1;
  text('TYRANT FALLS', 97, 60, 'y', 1, 2);
  text('DEPTH ' + G.depth + ' CLEARED', 97, 80, 'w', 1);
  text('UNBANKED SOULS ' + fmtN(G.souls), 97, 92, 'p', 1);
  const pulse = ((G.decT * 3) | 0) & 1;
  box(14, 106, 167, 70, C.D1, pulse ? C.G3 : C.G2);
  text('EXTRACT', 97, 111, 'g', 1, 2);
  text('BANK ' + fmtN(D.bank) + ' SOULS', 97, 131, 'p', 1);
  text('+' + (10 * G.depth) + '% BONUS  +' + G.oreRun + ' ORE', 97, 142, 'y', 1);
  text('SAFE. BACK TO THE FORGE', 97, 156, 'd', 1);
  box(14, 186, 167, 80, C.D1, pulse ? C.R3 : C.R2);
  text('DESCEND', 97, 191, 'r', 1, 2);
  text('TO DEPTH ' + nd + ': ' + DEPTH_MOD[depthIdx(nd)], 97, 210, 'o', 1);
  text('REWARDS X2', 97, 221, 'y', 1);
  text('CLEAR: ' + fmtN(G.souls) + ' > ~' + fmtN(D.est), 97, 233, 'g', 1);
  text('DEATH: ' + fmtN(G.souls) + ' > ' + fmtN(D.keep), 97, 244, 'r', 1);
  text('(' + Math.round(Math.min(0.55, 0.25 + 0.1 * MS.relics.sieve) * 100) + '% KEPT)', 97, 254, 'd', 1);
  text('CHOOSE', 97, 280, ((G.decT * 2) | 0) & 1 ? 'w' : 'd', 1);
}
function decideTap(x, y) {
  if (G.decT < 0.6) return;
  if (inR(x, y, 14, 106, 167, 70)) doExtract();
  else if (inR(x, y, 14, 186, 167, 80)) doDescend();
}

/* ---------------- DUMMY ROOM ---------------- */
function drawDummyUI() {
  const D = G.dum, T = bladeT();
  rectP(0, 0, VW, ARENA_TOP, C.D1); rectP(0, ARENA_TOP - 1, VW, 1, C.D3);
  text('TRAINING', 4, 3, 'o', 0);
  text(Math.max(0, 5 - D.t).toFixed(1) + 'S', 97, 3, D.done ? 'd' : 'w', 1);
  text('BLADE T' + T, 190, 3, BLADE_TCOL[T], 2);
  text(heroArc() + 'DEG ' + heroRange() + 'PX ' + BLADE[T].hits + ' HITS', 4, 14, 'd', 0);
  const y0 = ARENA_BOT;
  rectP(0, y0, VW, VH - y0, C.D1); rectP(0, y0, VW, 1, C.P1);
  const dps = D.done ? Math.round(D.dmg / 5) : Math.round(D.dmg / Math.max(0.5, D.t));
  const b = D.before;
  text('DPS', 6, y0 + 8, 'w', 0);
  text(b.tier ? b.dps + ' > ' + dps : '' + dps, 189, y0 + 8, dps > b.dps && b.tier ? 'g' : 'y', 2);
  text('1-SWING KILLS', 6, y0 + 20, 'w', 0);
  text(b.tier ? b.kills + ' > ' + D.best : '' + D.best, 189, y0 + 20, D.best > b.kills && b.tier ? 'g' : 'y', 2);
  text(b.tier ? 'BEFORE: BLADE T' + b.tier + '   NOW: T' + T : 'FIRST MEASUREMENT', 97, y0 + 34, 'd', 1);
  text('DUMMY HP ' + Math.round(ET[0].hp * waveHpM(3)) + ' = WAVE 3 GOBLIN', 97, y0 + 45, 'd', 1);
  if (D.done) {
    btn(3, 388, 92, 26, 'AGAIN', 'w', false);
    btn(100, 388, 92, 26, 'FORGE', 'y', true);
  } else text('MEASURING...', 97, 398, ((G.time * 3) | 0) & 1 ? 'w' : 'd', 1);
}
function dummyTap(x, y) {
  if (!G.dum.done) return;
  if (inR(x, y, 3, 388, 92, 26)) enterDummy();
  else if (inR(x, y, 100, 388, 92, 26)) enterForge();
}

/* ---------------- offline claim / title meta ---------------- */
function drawOfflineModal() {
  const o = G.offline;
  dimArena(0.6);
  box(14, 120, 167, 120, C.D1, C.YL);
  text('WHILE YOU WERE AWAY', 97, 128, 'y', 1);
  const h = (o.mins / 60) | 0, mm = o.mins % 60;
  text(h + 'H ' + mm + 'M' + (o.capped ? ' (CAP ' + refineCapH() + 'H)' : ''), 97, 142, 'w', 1);
  text('THE REFINERY WORKED', 97, 156, 'd', 1);
  spr(M.icon_gold, 0, 70, 182); text('+' + o.ore + ' ORE', 78, 175, 'y', 1, 2);
  text(refineRate() + ' ORE/H', 97, 200, 'd', 1);
  text('TAP TO CLAIM', 97, 220, ((G.time * 2) | 0) & 1 ? 'w' : 'd', 1);
}
function drawClaim() {
  const u = 1 - G.claimT / 1.2;
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + u * 4; spr(M.fx_coin, 0, 158 + Math.cos(a) * (40 * (1 - u)), 7 + Math.sin(a) * (40 * (1 - u)), false, false, false); }
  text('+' + G.claimN + ' ORE', 97, 40 - Math.round(u * 10), 'y', 1, 2);
}
function drawTitleMeta() {
  // replaces the how-to rows once the player has a save
  text('YOUR FORGE', 97, 305, 'o', 1);
  spr(M.icon_gem, 0, 30, 322); text('SOULS ' + fmtN(MS.souls), 36, 318, 'p', 0);
  spr(M.icon_gold, 0, 30, 334); text('ORE ' + fmtN(MS.ore), 36, 330, 'y', 0);
  spr(M.icon_atk, 0, 30, 346); text('BLADE T' + bladeT(), 36, 342, BLADE_TCOL[bladeT()], 0);
  spr(M.icon_kills, 0, 30, 358); text('CODEX ' + codexPct() + '%  DEEP ' + MS.stats.deepest, 36, 354, 'c', 0);
  const g = nextGoal();
  if (g) { text('NEXT GOAL', 97, 370, 'p', 1); text(g.hint[0] + ' ' + g.hint[1], 97, 380, 'd', 1); }
  text('REFINERY ' + refineRate() + ' ORE/H', 97, 396, 'd', 1);
}

/* ---------------- run summary (game over / extracted) ---------------- */
function drawRunSummary() {
  dimArena(0.35);
  const t = G.goT, S = G.summary;
  text(G.extracted ? 'EXTRACTED' : G.victory ? 'VICTORY' : 'FALLEN', 97, 70, G.victory ? 'y' : 'r', 1, 3);
  const rows = [['WAVE', G.wave + '/' + WAVE_COUNT + (G.depth > 1 ? '  D' + G.depth : '')], ['KILLS', '' + G.kills], ['CLASS', CLASSES[H.cls].title], ['JACKPOTS', '' + G.stats.triples]];
  if (S) { rows.push(['SOULS', fmtN(S.kept) + (S.lost > 0 ? '  -' + fmtN(S.lost) : '')]); rows.push(['ORE', '+' + S.ore]); }
  for (let i = 0; i < rows.length; i++) {
    if (t < 0.2 + i * 0.08) break;
    text(rows[i][0], 24, 104 + i * 11, 'd', 0);
    text(rows[i][1], 171, 104 + i * 11, i === 4 ? 'p' : 'w', 2);
  }
  if (S && S.adv && t > 0.8) {
    box(10, 176, 175, 46, C.D1, C.R2);
    text('WHAT WAS MISSING', 97, 180, 'r', 1);
    text(S.adv.l1, 97, 191, 'w', 1);
    text(S.adv.l2, 97, 201, 'y', 1);
    const have = S.adv.cur === 'S' ? MS.souls : MS.ore;
    text(fmtN(have) + ' / ' + fmtN(S.adv.cost) + (S.adv.cur === 'S' ? ' SOULS' : ' ORE') + (have >= S.adv.cost ? '  READY' : ''), 97, 211, have >= S.adv.cost ? 'g' : 'd', 1);
  } else if (S && t > 0.8) {
    text('BANKED ' + fmtN(S.kept) + ' SOULS', 97, 190, 'p', 1);
    text('TOTAL ' + fmtN(MS.souls), 97, 202, 'd', 1);
  }
  const hm = HM[H.cls];
  sprA(G.victory ? hm.idle : hm.death, G.victory ? G.time : 9, 97, 262, false, false, false);
  if (t > 1 && (((G.time * 2) | 0) & 1)) text('TAP: TO THE FORGE', 97, 284, 'w', 1);
}

/* ---------------- HUD extras (run) ---------------- */
function drawHudMeta() {
  // pressure meter (arena top-right) and depth tag
  const pr = pressure01();
  spr(M.icon_kills, 0, 150, 31);
  rectP(156, 29, 32, 4, C.K); rectP(157, 30, Math.round(30 * pr), 2, G.ease ? C.B3 : pr > 0.8 ? C.R3 : C.OR);
  if (G.depth > 1) text('D' + G.depth + ' ' + DEPTH_MOD[depthIdx(G.depth)], 190, 36, 'r', 2);
  if (lastStand() && (((G.time * 2.5) | 0) & 1)) text('LAST STAND +20%', 97, 312, 'r', 1);
  if (G.fateAlign > 0 && (((G.time * 4) | 0) & 1)) text('FATE ALIGNS: SPIN!', 97, 302, 'y', 1);
}
function drawTierAura() {
  const T = bladeT(), B = BLADE[T];
  if (T < 2 || H.st === H_DEAD) return;
  ringP(H.x, H.y, 7 + T * 2, B.ring, T >= 4 ? 1 : 2, G.time * (10 + T * 6), true);
  if (T >= 5 && (((G.time * 4) | 0) & 1)) ringP(H.x, H.y, 7 + T * 2 + 3, C.PK, 3, -G.time * 20, true);
}

/* ---------------- R5: sigil rack + soul shop (card screen) ---------------- */
function sigilOp(s, live) {
  const S = SIGILS[s];
  if (S.k === 'c') return 'COPY';
  const v = live ? S.v() : (S.id === 'fury' ? 2 : S.id === 'starlit' ? 1.8 : S.id === 'patience' ? 1 : S.v());
  return S.k === 'a' ? '+' + (Math.round(v * 10) / 10) : 'X' + (Math.round(v * 10) / 10);
}
function drawShop() {
  const rv = rackValue(G.rack);
  text('SIGIL RACK', 4, 216, 'o', 0);
  text('X' + rv.toFixed(2), 70, 216, rv > 1 ? 'y' : 'd', 0);
  spr(M.icon_gold, 0, 150, 220); text('' + G.gold, 156, 216, 'y', 0);
  for (let i = 0; i < RACK_N; i++) {
    const x = 4 + i * 28, y = 226, s = G.rack[i];
    box(x, y, 26, 22, s !== undefined ? C.D2 : C.K, SHOP.rsel === i ? C.YL : C.P1);
    if (s !== undefined) { spr(M[SIGILS[s].icon], 0, x + 13, y + 7); text(sigilOp(s, true), x + 13, y + 13, SIGILS[s].k === 'm' ? 'r' : SIGILS[s].k === 'c' ? 'c' : 'g', 1); }
    else text('' + (i + 1), x + 13, y + 8, 'd', 1);
    if (i < RACK_N - 1) text('>', x + 26, y + 8, 'd', 0);
  }
  const on = SHOP.rsel >= 0;
  btn(146, 226, 21, 11, '<', on ? 'w' : 'd', false); btn(170, 226, 21, 11, '>', on ? 'w' : 'd', false);
  btn(146, 238, 21, 11, 'SEL', on ? 'y' : 'd', false); btn(170, 238, 21, 11, 'BRK', on ? 'r' : 'd', false);
  text('SOUL SHOP', 4, 254, 'p', 0);
  btn(118, 252, 73, 12, 'REROLL ' + rerollCost() + 'G', G.gold >= rerollCost() ? 'y' : 'd', false);
  for (let i = 0; i < 3; i++) {
    const x = 4 + i * 63, y = 267, s = SHOP.offers[i];
    box(x, y, 59, 33, s >= 0 ? C.D1 : C.K, SHOP.sel === i ? C.YL : C.P1);
    if (s < 0) { text('SOLD', x + 29, y + 13, 'd', 1); continue; }
    const S = SIGILS[s];
    text(S.n, x + 29, y + 2, 'w', 1);
    spr(M[S.icon], 0, x + 9, y + 16);
    text(sigilOp(s, false), x + 17, y + 12, S.k === 'm' ? 'r' : S.k === 'c' ? 'c' : 'g', 0);
    text(S.cost + 'G', x + 56, y + 23, G.gold >= S.cost ? 'y' : 'd', 2);
  }
  let info = '';
  if (SHOP.sel >= 0 && SHOP.offers[SHOP.sel] >= 0) info = SIGILS[SHOP.offers[SHOP.sel]].d + '  TAP AGAIN: BUY';
  else if (SHOP.rsel >= 0 && G.rack[SHOP.rsel] !== undefined) info = SIGILS[G.rack[SHOP.rsel]].d + '  ORDER MATTERS';
  else info = 'MULTIPLIES SLOT POWER. + THEN X';
  text(info, 97, 304, 'd', 1);
  if (SHOP.msgT > 0) text(SHOP.msg, 97, 314, 'y', 1);
  else text('TAP A CARD TO CONTINUE', 97, 314, ((G.time * 2) | 0) & 1 ? 'w' : 'd', 1);
}
function shopTap(x, y) {
  for (let i = 0; i < RACK_N; i++) if (inR(x, y, 4 + i * 28, 226, 26, 22)) { SHOP.rsel = (SHOP.rsel === i || G.rack[i] === undefined) ? -1 : i; SHOP.sel = -1; sfx('tick'); return true; }
  if (inR(x, y, 146, 226, 21, 11)) { rackMove(-1); return true; }
  if (inR(x, y, 170, 226, 21, 11)) { rackMove(1); return true; }
  if (inR(x, y, 146, 238, 21, 11)) { rackSell(); return true; }
  if (inR(x, y, 170, 238, 21, 11)) { rackBreak(); return true; }
  if (inR(x, y, 118, 252, 73, 12)) { shopReroll(); return true; }
  for (let i = 0; i < 3; i++) if (inR(x, y, 4 + i * 63, 267, 59, 33)) { if (SHOP.sel === i) shopBuy(i); else { SHOP.sel = i; SHOP.rsel = -1; sfx('tick'); } return true; }
  return false;
}
function drawMythicFx() {
  if (G.mythic < 0 || H.st === H_DEAD) return;
  const m = MYTHICS[G.mythic];
  ringP(H.x, H.y, 22, m.col, 3, G.time * 40, true);
  if (m.id === 'aegis') for (let k = 0; k < 3; k++) { const a = G.time * 3 + k * 2.094; spr(M.icon_shield, 0, H.x + Math.cos(a) * 20, H.y - 6 + Math.sin(a) * 16, false, false, true); }
}
function drawPowerHud() {
  const p = powerValue();
  if (!G.powerShown) G.powerShown = p;
  if (p !== G.powerShown) powerBump();
  const up = G.powerUpT > 0;
  text('PWR ' + (up ? Math.round(G.powerFrom + (p - G.powerFrom) * Math.min(1, (1.5 - G.powerUpT) * 2)) : p), 4, 37, up ? 'g' : 'w', 0);
  if (up && (((G.time * 6) | 0) & 1)) text('^', 4 + textW('PWR ' + p) + 3, 37, 'g', 0);
  if (G.mythic >= 0) text(MYTHICS[G.mythic].n, 4, 46, 'p', 0);
  if (G.rack && G.rack.length) text('SLOT X' + rackMult().toFixed(1), 190, 46, 'y', 2);
}

/* ODDSFORGE — slot logic (pure, testable). Outcome-first: decide jackpot/pair/none, then build reels. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D;
  const S = (OF.Slot = {});

  /** ctx: {luck(meta lv), pity, rift, jackpotBonus, rerollBonus, skullUp} */
  S.chances = function (ctx) {
    ctx = ctx || {};
    const C = D.SLOT;
    let j = C.baseJackpot + U.fin(ctx.luck, 0) * C.luckStep + U.fin(ctx.pity, 0) * C.pityStep + U.fin(ctx.jackpotBonus, 0);
    if (ctx.rift) j += C.riftJackpot;
    j = U.clamp(j, 0, C.maxJackpot);
    let p = C.basePair + (ctx.rift ? C.riftPair : 0);
    p = U.clamp(p, 0, 1 - j);
    return { jackpot: j, pair: p, none: U.clamp(1 - j - p, 0, 1) };
  };

  S.rerollChance = function (ctx) {
    ctx = ctx || {};
    const C = D.SLOT;
    let r = C.rerollBase + U.fin(ctx.rerollBonus, 0) + (ctx.rift ? C.rerollRift : 0) + U.fin(ctx.luck, 0) * 0.01;
    return U.clamp(r, 0, C.rerollMax);
  };

  S.symbolWeight = function (sym, ctx) {
    let w = sym.w;
    if (sym.id === 'skull' && ctx && ctx.skullUp) w *= 2;
    return w;
  };

  S.pickSymbol = function (rng, ctx, exclude) {
    const list = D.SYMBOLS.filter((s) => !exclude || exclude.indexOf(s.id) < 0);
    return rng.weighted(list, (s) => S.symbolWeight(s, ctx)).id;
  };

  /** Returns {reels:[id,id,id], kind, sym, odd} */
  S.roll = function (rng, ctx) {
    const ch = S.chances(ctx);
    const r = rng();
    if (r < ch.jackpot) {
      const s = S.pickSymbol(rng, ctx);
      return { reels: [s, s, s], kind: 'jackpot', sym: s, odd: -1 };
    }
    if (r < ch.jackpot + ch.pair) {
      const s = S.pickSymbol(rng, ctx);
      const t = S.pickSymbol(rng, ctx, [s]);
      const odd = rng.int(0, 2);
      const reels = [s, s, s];
      reels[odd] = t;
      return { reels, kind: 'pair', sym: s, odd };
    }
    const a = S.pickSymbol(rng, ctx);
    const b = S.pickSymbol(rng, ctx, [a]);
    const c = S.pickSymbol(rng, ctx, [a, b]);
    return { reels: [a, b, c], kind: 'none', sym: null, odd: -1 };
  };

  /** Re-spin the odd reel of a pair. */
  S.reroll = function (rng, res, ctx) {
    if (!res || res.kind !== 'pair') return res;
    const p = S.rerollChance(ctx);
    const reels = res.reels.slice();
    if (rng() < p) {
      reels[res.odd] = res.sym;
      return { reels, kind: 'jackpot', sym: res.sym, odd: -1 };
    }
    reels[res.odd] = S.pickSymbol(rng, ctx, [res.sym]);
    return { reels, kind: 'pair', sym: res.sym, odd: res.odd };
  };

  S.rerollGoldCost = function (n) {
    return D.SLOT.rerollGoldBase + D.SLOT.rerollGoldStep * Math.max(0, U.fin(n, 0));
  };
  S.rerollHpCost = function (maxHp) {
    return Math.max(1, Math.round(U.fin(maxHp, 100) * D.SLOT.rerollHpCost));
  };

  S.symbol = function (id) {
    return D.SYMBOLS.find((s) => s.id === id) || D.SYMBOLS[0];
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

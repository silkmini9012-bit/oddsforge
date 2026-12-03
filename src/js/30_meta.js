/* ODDSFORGE — meta progression (souls, upgrades, codex, achievements, unlocks). Storage injected. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D;
  const M = (OF.Meta = {});
  const KEY = 'oddsforge.meta';

  M.defaults = function () {
    return {
      v: 1, souls: 0, totalSouls: 0, runs: 0, clears: 0,
      upg: { atk: 0, hp: 0, luck: 0, reroll: 0, gauge: 0 },
      best: { stage: 0, combo: 0, time: 0, kills: 0, clearTime: 0 },
      seenFoes: {}, seenMuts: {}, seenRelics: {}, seenBosses: {},
      ach: {}, unlocks: {}, mute: false, vibe: true,
      contractRank: { po: 0, su: 0, un: 0 },
    };
  };

  M.sanitize = function (m) {
    const d = M.defaults();
    if (!m || typeof m !== 'object') return d;
    const out = Object.assign(d, m);
    out.souls = Math.max(0, Math.floor(U.fin(out.souls, 0)));
    out.totalSouls = Math.max(0, Math.floor(U.fin(out.totalSouls, 0)));
    out.runs = Math.max(0, Math.floor(U.fin(out.runs, 0)));
    out.clears = Math.max(0, Math.floor(U.fin(out.clears, 0)));
    out.upg = Object.assign(M.defaults().upg, m.upg || {});
    for (const u of D.META_UPG) out.upg[u.id] = U.clamp(Math.floor(U.fin(out.upg[u.id], 0)), 0, u.max);
    out.best = Object.assign(M.defaults().best, m.best || {});
    for (const k in out.best) out.best[k] = Math.max(0, U.fin(out.best[k], 0));
    for (const k of ['seenFoes', 'seenMuts', 'seenRelics', 'seenBosses', 'ach', 'unlocks'])
      if (!out[k] || typeof out[k] !== 'object') out[k] = {};
    out.mute = !!out.mute;
    out.vibe = out.vibe !== false;
    // R6 migration: contract ranks (0..3 each); missing or broken → 0
    const cr = m.contractRank && typeof m.contractRank === 'object' ? m.contractRank : {};
    out.contractRank = {};
    for (const C of D.CONTRACTS) out.contractRank[C.id] = U.clamp(Math.floor(U.fin(cr[C.id], 0)), 0, D.CONTRACT_MAX);
    return out;
  };

  M.load = function (storage) {
    try {
      const raw = storage && storage.getItem(KEY);
      return M.sanitize(raw ? JSON.parse(raw) : null);
    } catch (e) {
      return M.defaults();
    }
  };
  M.save = function (meta, storage) {
    try {
      if (storage) storage.setItem(KEY, JSON.stringify(meta));
      return true;
    } catch (e) {
      return false;
    }
  };

  M.cost = (meta, id) => D.metaCost(id, meta.upg[id] || 0);
  M.canBuy = function (meta, id) {
    const c = M.cost(meta, id);
    return Number.isFinite(c) && meta.souls >= c;
  };
  M.buy = function (meta, id) {
    if (!M.canBuy(meta, id)) return false;
    meta.souls -= M.cost(meta, id);
    meta.upg[id] = (meta.upg[id] || 0) + 1;
    return true;
  };

  /** Cheapest upgrade still buyable (any price); null when everything is maxed. */
  M.cheapest = function (meta) {
    let best = null;
    for (const u of D.META_UPG) { const c = M.cost(meta, u.id); if (Number.isFinite(c) && (!best || c < best.cost)) best = { id: u.id, name: u.name, unit: u.unit, cost: c, lv: meta.upg[u.id] || 0 }; }
    if (best) { best.affordable = meta.souls >= best.cost; best.short = Math.max(0, best.cost - meta.souls); }
    return best;
  };
  /** Run-derived bonuses used by Sim. */
  M.bonuses = function (meta) {
    const u = (meta && meta.upg) || {};
    return {
      atk: 1 + 0.06 * U.fin(u.atk, 0),
      hp: 1 + 0.08 * U.fin(u.hp, 0),
      luck: U.fin(u.luck, 0),
      rerolls: 1 + U.fin(u.reroll, 0),
      gauge: 1 + 0.08 * U.fin(u.gauge, 0),
      tier: M.relicTier(meta),
      mutChance: meta && meta.unlocks && meta.unlocks.mutx ? 0.07 : D.MUT_CHANCE,
    };
  };

  M.relicTier = function (meta) {
    let t = 0;
    for (const u of D.UNLOCKS) if (u.tier && meta && meta.unlocks && meta.unlocks[u.id]) t = Math.max(t, u.tier);
    return t;
  };

  /** Souls for a finished run. run: {stage, kills, bossKills, mutKills, cleared, maxCombo} */
  M.soulsFor = function (run) {
    run = run || {};
    const st = Math.max(0, U.fin(run.stage, 0));
    let s = st * 4 + Math.floor(U.fin(run.kills, 0) / 8) + U.fin(run.bossSouls, 0) + U.fin(run.mutKills, 0) * 2
      + Math.floor(U.fin(run.maxCombo, 0) / 25) * 2;
    if (run.cleared) s += 50;
    return Math.max(1, Math.floor(U.fin(s, 1)));
  };

  M.isMet = function (meta, u, run) {
    if (u.need.runs) return meta.runs >= u.need.runs;
    if (u.need.stage) return Math.max(meta.best.stage, U.fin(run && run.stage, 0)) >= u.need.stage;
    return false;
  };

  M.nextUnlock = function (meta) {
    for (const u of D.UNLOCKS) if (!meta.unlocks[u.id]) return u;
    return null;
  };

  /** Apply a finished run. Returns {souls, newUnlocks:[], newAch:[], records:[]} */
  M.applyRun = function (meta, run) {
    const souls = M.soulsFor(run);
    meta.souls += souls;
    meta.totalSouls += souls;
    meta.runs += 1;
    if (run.cleared) meta.clears += 1;
    const records = [];
    if (run.stage > meta.best.stage) { meta.best.stage = run.stage; records.push('최고 스테이지'); }
    if (run.maxCombo > meta.best.combo) { meta.best.combo = run.maxCombo; records.push('최고 콤보'); }
    if (run.kills > meta.best.kills) meta.best.kills = run.kills;
    if (run.cleared && (!meta.best.clearTime || run.time < meta.best.clearTime)) {
      meta.best.clearTime = run.time;
      records.push('최단 클리어');
    }
    for (const k in run.seenFoes || {}) meta.seenFoes[k] = 1;
    for (const k in run.seenMuts || {}) meta.seenMuts[k] = 1;
    for (const k in run.seenRelics || {}) meta.seenRelics[k] = 1;
    for (const k in run.seenBosses || {}) meta.seenBosses[k] = 1;
    const newAch = [];
    for (const k in run.ach || {}) if (!meta.ach[k]) { meta.ach[k] = 1; newAch.push(k); }
    const newUnlocks = [];
    for (const u of D.UNLOCKS) if (!meta.unlocks[u.id] && M.isMet(meta, u, run)) { meta.unlocks[u.id] = 1; newUnlocks.push(u); }
    return { souls, newUnlocks, newAch, records };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ODDSFORGE — input bot. Drives Sim through the same command API as touch input.
   profile 'random': random taps/holds/drags with weak heuristics (tracks enemies, dodges by chance).
   profile 'tapOnly': only taps + follows enemies; never charges, dashes, ults or rerolls (difficulty check). */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D;

  class Bot {
    constructor(sim, seed, profile) {
      this.sim = sim;
      this.rng = U.RNG(seed || 7);
      this.profile = profile || 'random';
      this.holdT = 0; this.holdDur = 0;
      this.decideT = 0;
      this.dodgeCd = 0;
      this.jx = 0; this.jy = 0; this.jT = 0;
      this.skill = this.profile === 'random' ? 0.62 : 0;
    }

    danger() {
      const s = this.sim, p = s.p;
      for (const z of s.zones) {
        const left = z.delay - z.t;
        if (left > 0.45) continue;
        if (z.kind === 'circle' && U.dist(p.x, p.y, z.x, z.y) < z.r + 20) return { x: p.x - z.x, y: p.y - z.y, zone: z };
        if (z.kind === 'hline' && Math.abs(p.y - z.y) < z.h / 2 + 18) return { x: 0, y: p.y < 560 ? 1 : -1, zone: z };
        if (z.kind === 'vline' && Math.abs(p.x - z.x) < z.w / 2 + 18) return { x: p.x < z.x ? -1 : 1, y: 0, zone: z };
      }
      for (const sh of s.shots) {
        if (U.dist(sh.x, sh.y, p.x, p.y) < 70 && sh.vy > 0) return { x: p.x - sh.x || 1, y: 0 };
      }
      for (const e of s.enemies) {
        if (e.state === 'windup' && !e.dead && U.dist(e.x, e.y, p.x, p.y) < e.r + p.r + 40) return { x: p.x - e.x || 1, y: 0.4 };
      }
      return null;
    }

    update(dt) {
      const s = this.sim;
      this.decideT -= dt;
      switch (s.phase) {
        case 'slotPrompt': return this.onPrompt();
        case 'contract': if (this.decideT <= 0) { s.pickContract(this.profile === 'tapOnly' ? 0 : this.rng.int(0, 2)); this.decideT = 0.2; } return;
        case 'path': if (this.decideT <= 0) { s.choosePath(this.rng() < 0.5 ? 0 : 1); this.decideT = 0.2; } return;
        case 'relic': if (this.decideT <= 0) { s.pickRelic(this.rng.int(0, 2)); this.decideT = 0.2; } return;
        case 'gamble':
          if (this.decideT <= 0) {
            if (!s.choice.result && this.profile === 'random' && this.rng() < 0.6) s.gambleBet(this.rng() < 0.5 ? 0.5 : 1, this.rng() < 0.6 ? 2 : 3);
            else s.gambleLeave();
            this.decideT = 0.2;
          }
          return;
        case 'shop':
          if (this.decideT <= 0) {
            if (this.profile === 'random') {
              const items = s.choice.items.map((it, i) => ({ it, i })).filter((x) => !x.it.sold && x.it.kind !== 'blood' && s.gold >= x.it.price);
              if (items.length && this.rng() < 0.75) { s.shopBuy(this.rng.pick(items).i); this.decideT = 0.1; return; }
            }
            s.shopLeave(); this.decideT = 0.2;
          }
          return;
        case 'battle': return this.battle(dt);
      }
    }

    onPrompt() {
      const s = this.sim;
      if (this.decideT > 0) return;
      this.decideT = 0.15;
      if (this.profile === 'tapOnly') return s.slotDecide('accept');
      const r = this.rng();
      if (r < 0.35) return s.slotDecide('accept');
      if (r < 0.65 && s.slotDecide('gold')) return;
      if (s.p.hp > s.p.maxHp * 0.45 && s.slotDecide('hp')) return;
      s.slotDecide('accept');
    }

    battle(dt) {
      const s = this.sim, p = s.p, rng = this.rng;
      const alive = s.enemies.filter((e) => !e.dead && e.state !== 'enter');
      // target: prioritize curse/lantern (only with skill), else nearest
      let tgt = null, bd = 1e9;
      for (const e of alive) {
        let d = U.dist(e.x, e.y, p.x, p.y);
        if (this.profile === 'random' && rng() < 0.5 && (e.curse || e.type === 'lantern' || e.type === 'ledger')) d *= 0.4;
        if (d < bd) { bd = d; tgt = e; }
      }
      // movement (relative drags with jitter)
      this.jT -= dt;
      if (this.jT <= 0) { this.jT = rng.range(0.3, 1.0); this.jx = rng.range(-60, 60); this.jy = rng.range(-40, 40); }
      let gx = W2(), gy = 650;
      if (tgt) {
        gx = tgt.x + this.jx * 0.6;
        gy = U.clamp(tgt.y + tgt.r + p.r + 50 + this.jy * 0.5, D.PLAYER.minY, D.PLAYER.maxY);
        if (tgt.reflecting && this.profile === 'random') gy += 80;
      }
      const dx = U.clamp(gx - p.tx, -9, 9), dy = U.clamp(gy - p.ty, -7, 7);
      s.cmd('move', { dx, dy });

      if (this.profile === 'tapOnly') {
        if (rng() < 0.22) s.cmd('tap');
        return;
      }
      // dodge
      this.dodgeCd -= dt;
      const dg = this.danger();
      if (dg && this.dodgeCd <= 0) {
        this.dodgeCd = 0.5;
        if (rng() < this.skill) {
          let ddx = dg.x, ddy = dg.y;
          if (dg.zone && dg.zone.kind === 'hline') { ddx = rng.range(-0.3, 0.3); ddy = dg.y; }
          s.cmd('dash', { dx: ddx || (rng() < 0.5 ? -1 : 1), dy: ddy });
        }
      }
      // charge / release
      if (p.charging) {
        this.holdT += dt;
        if (this.holdT >= this.holdDur) { s.cmd('chargeRelease'); this.holdT = 0; }
        return;
      }
      const near = tgt && bd < 230;
      const needHeavy = alive.some((e) => (e.shield > 0 || e.reflecting) && U.dist(e.x, e.y, p.x, p.y) < 260);
      if (rng() < (needHeavy ? 0.05 : 0.009)) {
        s.cmd('chargeStart');
        this.holdDur = rng.range(0.4, 1.2);
        this.holdT = 0;
        return;
      }
      if (s.ult >= 100 && rng() < 0.03) s.cmd('ult');
      if (rng() < (near ? 0.16 : 0.04)) {
        if (tgt && tgt.reflecting && rng() < 0.6) return;
        s.cmd('tap');
      }
    }
  }
  function W2() { return U.W / 2; }

  /** Run one full game headless. Returns summary. */
  Bot.runGame = function (seed, profile, meta, opts) {
    opts = opts || {};
    const sim = new OF.Sim({ seed, meta, contract: opts.contract !== false });
    const bot = new Bot(sim, seed * 7 + 3, profile);
    sim.start();
    const maxT = opts.maxT || 1500;
    let t = 0, steps = 0, behind = 0, maxEnemies = 0;
    const stats = { spinsAt: [], decisionsAt: [] };
    while (sim.phase !== 'dead' && sim.phase !== 'victory' && t < maxT) {
      bot.update(U.STEP);
      sim.step(U.STEP);
      const ev = sim.drain();
      for (const e of ev) {
        if (e.type === 'slotSpin' && stats.spinsAt.length < 5) stats.spinsAt.push(sim.run.time);
        if (e.type === 'choice' || e.type === 'slotPrompt') if (stats.decisionsAt.length < 5) stats.decisionsAt.push(sim.run.time);
      }
      if (opts.check) {
        for (const e of sim.enemies) if (!e.dead && !e.boss && e.y > sim.p.y + 60 && e.state !== 'enter') behind++;
        if (sim.enemies.length > maxEnemies) maxEnemies = sim.enemies.length;
      }
      t += U.STEP; steps++;
    }
    return { sim, run: sim.run, cleared: sim.run.cleared, stage: sim.stage, form: sim.p.form, time: sim.run.time,
      timedOut: t >= maxT, behind, maxEnemies, steps, stats, deathBy: sim.run.deathBy };
  };

  OF.Bot = Bot;
})(typeof globalThis !== 'undefined' ? globalThis : window);

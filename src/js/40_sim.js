/* ODDSFORGE — headless game simulation. No DOM. Emits events consumed by FX/audio/UI. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D, Slot = OF.Slot;
  const W = U.W, H = U.H, P = D.PLAYER;

  const ATTACK_KINDS = { tap: 1, bolt: 1, wave: 1, spirit: 1 };

  class Sim {
    constructor(o) {
      o = o || {};
      this.seed = U.fin(o.seed, Math.floor(U.rand() * 1e9));
      this.contractOn = !!o.contract; this.contracts = {}; this.contractLv = {};
      this.rng = U.RNG(this.seed);
      // 오늘의 운명: relic drafts and mutations draw from their own date-seeded streams, so they repeat for every run that day
      this.daily = o.daily || null;
      this.rngMut = this.daily ? U.RNG(this.daily.seed ^ 0xa3c59ac3) : this.rng;
      this.rngRelic = this.daily ? U.RNG(this.daily.seed ^ 0x51ed270b) : this.rng;
      this.dailyPtr = 0; this.dailyGrades = []; this.dailyDrafts = 0;
      this.meta = o.meta || OF.Meta.defaults();
      this.mb = OF.Meta.bonuses(this.meta);
      this.events = [];
      this.maxEvents = 4000;
      this.uid = 0;
      this.reset();
    }

    /* ------------------------------------------------------------ setup */
    reset() {
      const rng = this.rng;
      this.phase = 'battle';
      this.phaseT = 0;
      this.timeScale = 1;
      this.slowT = 0; this.slowScale = 1;
      this.hitstop = 0;
      this.p = {
        x: W / 2, y: P.startY, px: W / 2, py: P.startY, tx: W / 2, ty: P.startY, vx: 0, vy: 0, r: P.r,
        hp: P.hp, maxHp: P.hp, form: 0, invuln: 0, dashCd: 0, dashT: 0, dvx: 0, dvy: 0, wallT: 0, wallDir: 0,
        atkCd: 0, bufT: 0, comboStep: 0, swing: null, charging: false, charge: 0, chargeLv: 0,
        hurtT: 0, dead: false, deadT: 0, lean: 0, animT: 0, heavyT: 0, heavyLv: 0, ultT: 0, castT: 0,
      };
      this.enemies = []; this.shots = []; this.bolts = []; this.zones = []; this.pzones = [];
      this.spirits = []; this.pending = [];
      this.buffs = {};
      this.relics = []; this.relicGrade = {}; this.sets = {}; this.freeReroll = 0;
      this.mods = {}; this.flags = {};
      this.permAtk = 0; this.bonusHpMul = 0;
      this.gold = 0; this.gauge = 40; this.ult = 0; this.pity = 0;
      this.combo = 0; this.comboT = 0; this.comboTier = -1;
      this.fever = 0;
      this.slot = { state: 'idle', t: 0, res: null, rerollsLeft: 0, rerollN: 0, showT: 0, sealed: false, lastKind: null };
      this.stage = 0; this.plan = null; this.queue = []; this.stageT = 0; this.spawnT = 0;
      this.risky = false; this.riskyNext = false; this.rift = false; this.bossRef = null; this.bossPending = 0;
      this.choice = null; this.relicQueued = false;
      this.result = null;
      this.blockEvT = 0; this.slowCd = 0;
      this.run = {
        kills: 0, maxCombo: 0, jackpots: 0, spins: 0, pairs: 0, rerolls: 0, time: 0, battleTime: 0, stage: 0,
        bossKills: 0, bossSouls: 0, mutKills: 0, goldEarned: 0, decisions: 0, hits: 0, dmgTaken: 0,
        seenFoes: {}, seenMuts: {}, seenRelics: {}, seenBosses: {}, ach: {}, reentries: 0, nan: 0, daily: this.daily ? this.daily.key : null,
        heavies: 0, ults: 0, dashes: 0, awaken: 0, rifts: 0, cleared: false, deathBy: '',
        firstInputT: -1, choiceTimes: [],
      };
      this.recalc(true);
      this.p.hp = this.p.maxHp;
      void rng;
    }

    start() {
      this.startStage(1);
      if (this.contractOn) { // 운명의 계약: 3 cards before the first fight, first card auto-picked after 6s
        this.phase = 'contract'; this.phaseT = 0;
        const ids = this.daily ? [D.CONTRACTS[this.daily.contract].id] : D.CONTRACTS.map((c) => c.id);
        this.choice = { kind: 'contract', options: ids, ranks: ids.map((id) => this.contractRank(id)), auto: 0 };
        this.choice.auto = this.contractAuto();
        this.emit('choice', { kind: 'contract' });
      }
      return this;
    }
    contractRank(id) { const r = this.meta.contractRank; return U.clamp(Math.floor(U.fin(r && r[id], 0)), 0, D.CONTRACT_MAX); }
    /** Auto-pick (6s): the lowest-ranked card, first on ties. */
    contractAuto() {
      const ids = (this.choice && this.choice.kind === 'contract' && this.choice.options) || D.CONTRACTS.map((c) => c.id);
      let best = 0;
      ids.forEach((id, i) => { if (this.contractRank(id) < this.contractRank(ids[best])) best = i; });
      return best;
    }
    pickContract(i) {
      if (this.phase !== 'contract') return false;
      const ids = (this.choice && this.choice.options) || D.CONTRACTS.map((c) => c.id);
      const C = D.CONTRACTS.find((q) => q.id === ids[U.clamp(i | 0, 0, ids.length - 1)]);
      const from = this.contractRank(C.id), lv = Math.min(D.CONTRACT_MAX, from + 1);
      if (!this.meta.contractRank || typeof this.meta.contractRank !== 'object') this.meta.contractRank = {};
      this.meta.contractRank[C.id] = lv; // persists through meta (saved by the app)
      this.contractLv[C.id] = lv;
      this.contracts[C.id] = (this.contracts[C.id] || 0) + 1;
      this.run.contract = { id: C.id, mark: C.mark, from, lv, up: lv > from && from > 0 };
      this.recalc();
      if (C.key === 'hp') this.p.hp = this.p.maxHp;
      if (C.key === 'gauge') this.gauge = Math.min(P.gaugeMax - 1, this.gauge + D.contractVal(C, lv));
      this.run.decisions++;
      this.phase = 'battle'; this.choice = null; this.phaseT = 0;
      this.emit('contract', { id: C.id, n: this.contracts[C.id], lv, from });
      return true;
    }

    emit(type, data) {
      if (this.events.length < this.maxEvents) this.events.push(Object.assign({}, data || {}, { type }));
    }
    drain() {
      const e = this.events;
      this.events = [];
      return e;
    }

    /* ------------------------------------------------------------ stats */
    recalc(init) {
      const m = { atk: 0, hp: 0, crit: 0, critDmg: 0, aspd: 0, heavy: 0, tapDmg: 0, gold: 0, dr: 0, dashCd: 0,
        jackpot: 0, reroll: 0, heavyR: 0, ult: 0 };
      const flags = {};
      const famN = { sal: 0, su: 0, un: 0 };
      for (const id of this.relics) {
        const r = D.RELIC_BY_ID[id];
        if (!r) continue;
        const gm = this.gradeMult(id);
        if (r.mod) for (const k in r.mod) { const v = U.fin(r.mod[k], 0); m[k] = U.fin(m[k], 0) + (v > 0 ? v * gm : v); }
        if (r.flag) flags[r.flag] = gm; // truthy; procs scale their numbers by it
        if (r.fam) famN[r.fam]++;
      }
      const sets = {};
      for (const F of D.FAMILIES) sets[F.id] = famN[F.id] >= D.SET_N;
      if (sets.sal) m.atk += 0.25;
      if (sets.su) m.dr += 0.15;
      if (sets.un) m.jackpot += 0.12;
      this.famN = famN; this.sets = sets;
      for (const C of D.CONTRACTS) { const n = (this.contracts && this.contracts[C.id]) || 0; if (!n) continue; const v = D.contractVal(C, this.contractLv[C.id] || 1) * n; if (C.key === 'atk') m.atk += v; if (C.key === 'hp') m.hp += v; } // ranked, stacking contracts
      this.mods = m; this.flags = flags;
      const f = D.FORMS[this.p.form];
      const ratio = init ? 1 : U.clamp(U.safeDiv(this.p.hp, this.p.maxHp, 1), 0, 1);
      const hpMul = Math.max(0.3, this.mb.hp * (1 + m.hp) * (1 + this.bonusHpMul));
      this.p.maxHp = Math.max(10, Math.round((P.hp + f.hpAdd) * hpMul));
      this.p.hp = U.clamp(this.p.maxHp * ratio, 0, this.p.maxHp);
      this.st = {
        atk: P.atk * f.atkMul * this.mb.atk * (1 + m.atk) * (1 + this.permAtk),
        crit: U.clamp(P.crit + m.crit, 0, 1),
        critMult: P.critMult + m.critDmg,
        aspd: 1 + m.aspd,
        dr: U.clamp(m.dr, -1, 0.75),
        goldMul: 1 + m.gold,
        heavyMul: 1 + m.heavy,
        tapMul: 1 + m.tapDmg,
        heavyR: 1 + m.heavyR,
        dashCd: P.dashCd * (1 - U.clamp(m.dashCd, 0, 0.8)),
        ultMul: 1 + m.ult,
      };
      this.slotCtx = {
        luck: this.mb.luck, pity: this.pity, rift: this.rift, jackpotBonus: m.jackpot, rerollBonus: m.reroll,
        skullUp: !!flags.skullUp,
      };
    }

    gradeMult(id) { const G = D.GRADES[this.relicGrade[id] | 0]; return G ? G.mult : 1; }
    rollGrade(src) { return this.daily ? this.dailyGrade(src) : this.rollGradeWith(this.rng, src); }
    rollGradeWith(rng, src) {
      const w = D.GRADE_W[src] || D.GRADE_W.base;
      let x = rng() * (w[0] + w[1] + w[2]);
      for (let i = 0; i < 3; i++) { if (x < w[i]) return i; x -= w[i]; }
      return 0;
    }
    berserk() {
      const thr = this.flags.yeokrin ? 0.4 : P.berserkAt;
      return !this.p.dead && this.p.hp > 0 && this.p.hp <= this.p.maxHp * thr;
    }

    atkNow() {
      let m = this.st.atk;
      const b = this.buffs;
      if (b.atk3) m *= 1.4;
      if (b.atk2) m *= 1.15;
      if (b.frenzy) m *= 1.2;
      const ct = D.comboTier(this.combo);
      if (ct >= 0) m *= 1 + D.COMBO_TIERS[ct].dmg;
      if (this.fever > 0) m *= D.SLOT.feverDmg;
      if (this.berserk()) m *= this.flags.yeokrin ? 1.8 : P.berserkMul;
      return U.clamp(m, 0.1, 1e6);
    }
    aspdNow() {
      let a = this.st.aspd;
      const ct = D.comboTier(this.combo);
      if (ct >= 0) a *= 1 + D.COMBO_TIERS[ct].aspd;
      if (this.fever > 0) a *= D.SLOT.feverAtkSpd;
      if (this.buffs.frenzy) a *= 1.6; // 殺 set: 0.4s frenzy after a kill
      return U.clamp(a, 0.3, 4);
    }
    critNow() {
      let c = this.st.crit;
      if (this.buffs.eye3) c += 0.5;
      if (this.buffs.eye2) c += 0.2;
      return U.clamp(c, 0, 1);
    }
    goldMulNow() {
      let g = this.st.goldMul;
      if (this.risky) g *= 2;
      if (this.fever > 0) g *= 1.5;
      if (this.buffs.skullGold) g *= 2;
      if (this.buffs.skull2) g *= 1.6;
      return U.clamp(g, 0, 20);
    }

    /* ------------------------------------------------------------ input */
    cmd(type, d) {
      if (type === 'skip') { // purification banner: skippable once 2s have passed since the boss fell
        if (this.purify && this.phase === 'clear' && this.purifyT >= 2) { this.purify.skipped = true; this.afterClear(); return true; }
        return false;
      }
      if (this.run.firstInputT < 0) this.run.firstInputT = this.run.time;
      const p = this.p;
      if (this.phase !== 'battle' || p.dead) {
        if (type === 'chargeRelease' || type === 'chargeCancel') { p.charging = false; p.charge = 0; p.chargeLv = 0; }
        return false;
      }
      d = d || {};
      switch (type) {
        case 'move': {
          const dx = U.clamp(U.fin(d.dx, 0), -200, 200), dy = U.clamp(U.fin(d.dy, 0), -200, 200);
          const B = D.heroBounds(p.form);
          const wx = p.tx + dx;
          if (wx < B.minX - 2 || wx > B.maxX + 2) { p.wallT = 0.16; p.wallDir = wx < B.minX ? -1 : 1; } // pushing into the wall
          p.tx = U.clamp(wx, B.minX, B.maxX);
          p.ty = U.clamp(p.ty + dy, B.minY, B.maxY);
          return true;
        }
        case 'tap': this.doTap(); return true;
        case 'chargeStart':
          p.charging = true; p.charge = 0; p.chargeLv = 0;
          this.emit('chargeStart', { x: p.x, y: p.y });
          return true;
        case 'chargeRelease': {
          if (!p.charging) return false;
          const c = p.charge;
          p.charging = false; p.charge = 0; p.chargeLv = 0;
          if (c >= P.chargeLv2) this.doHeavy(2);
          else if (c >= P.chargeLv1) this.doHeavy(1);
          else this.doTap();
          return true;
        }
        case 'chargeCancel': p.charging = false; p.charge = 0; p.chargeLv = 0; return true;
        case 'dash': return this.doDash(U.fin(d.dx, 0), U.fin(d.dy, 0));
        case 'ult': return this.doUlt();
      }
      return false;
    }

    doDash(dx, dy) {
      const p = this.p;
      if (p.dashCd > 0) return false;
      let l = Math.hypot(dx, dy);
      if (!(l > 0.01)) { dx = p.vx >= 0 ? 1 : -1; dy = 0; l = 1; }
      dx /= l; dy /= l;
      const sp = P.dashDist / P.dashTime;
      p.dvx = dx * sp; p.dvy = dy * sp;
      p.dashT = P.dashTime;
      p.dashFrom = { x: p.x, y: p.y };
      p.invuln = Math.max(p.invuln, P.dashIframe);
      p.dashCd = this.st.dashCd;
      this.run.dashes++;
      this.emit('dash', { x: p.x, y: p.y, dx, dy });
      return true;
    }

    doTap() {
      const p = this.p;
      if (p.atkCd > 0) { p.bufT = 0.22; return; }
      const f = D.FORMS[p.form];
      const step = p.comboStep;
      p.comboStep = (step + 1) % 3;
      const interval = P.atkInterval / this.aspdNow();
      p.atkCd = interval;
      p.swing = { t: 0, dur: Math.max(0.15, Math.min(0.3, interval * 1.05)), step, kind: 'tap' };
      this.pending.push({ t: 0.045, type: 'tapImpact', step, form: f.id });
      this.emit('swing', { step, form: f.id, x: p.x, y: p.y });
    }

    doHeavy(lv) {
      const p = this.p;
      p.heavyT = 0.42; p.heavyLv = lv;
      p.swing = { t: 0, dur: 0.38, step: 3, kind: 'heavy', lv };
      p.atkCd = 0.22;
      this.run.heavies++;
      this.pending.push({ t: 0.04, type: 'heavyImpact', lv, form: p.form });
    }

    doUlt() {
      const p = this.p;
      if (this.ult < P.ultMax) return false;
      this.ult = 0;
      p.ultT = 1.2;
      p.invuln = Math.max(p.invuln, 1.2);
      this.run.ults++;
      const f = D.FORMS[p.form];
      this.emit('ult', { form: p.form, name: f.ult.name, x: p.x, y: p.y });
      this.hitstop = Math.max(this.hitstop, 5);
      const atk = this.atkNow();
      if (p.form === 0) {
        this.pending.push({ t: 0.25, type: 'ultAll', mult: f.ult.mult, atk });
      } else {
        const n = f.ult.hits;
        const span = p.form === 2 ? 2.0 : p.form === 3 ? 3.0 : 1.0;
        for (let i = 0; i < n; i++) this.pending.push({ t: 0.15 + (span * i) / n, type: 'ultHit', i, mult: f.ult.mult, atk, form: p.form });
      }
      return true;
    }

    /* ------------------------------------------------------------ decisions (UI/bot) */
    slotDecide(kind) {
      if (this.phase !== 'slotPrompt' || this.slot.state !== 'prompt') return false;
      const s = this.slot;
      if ((kind === 'hp' || kind === 'gold' || kind === 'free') && this.freeReroll > 0) {
        this.freeReroll--; this.emit('setProc', { fam: 'un' }); // 運 set: this reroll costs nothing
      } else if (kind === 'free') return false;
      else if (kind === 'hp') {
        const c = Slot.rerollHpCost(this.p.maxHp);
        if (this.p.hp <= c) return false;
        this.p.hp -= c;
        this.emit('payHp', { amount: c, x: this.p.x, y: this.p.y });
      } else if (kind === 'gold') {
        const c = Slot.rerollGoldCost(s.rerollN);
        if (this.gold < c) return false;
        this.gold -= c;
        this.emit('payGold', { amount: c });
      } else {
        this.phase = 'battle';
        this.applyPair(s.res.sym);
        s.state = 'show'; s.showT = 1.1;
        this.decided();
        return true;
      }
      s.rerollsLeft--; s.rerollN++;
      this.run.rerolls++;
      s.state = 'respin'; s.t = 0;
      this.phase = 'battle';
      this.decided();
      this.emit('reroll', { odd: s.res.odd });
      return true;
    }
    decided() {
      this.run.decisions++;
    }

    choosePath(i) {
      if (this.phase !== 'path') return false;
      const opt = this.choice.options[i];
      if (!opt) return false;
      this.decided();
      if (opt.id === 'safe') this.heal(this.p.maxHp * 0.3, 'path');
      else this.riskyNext = true;
      this.emit('pathChosen', { id: opt.id });
      this.choice = null;
      this.startStage(this.stage + 1);
      return true;
    }

    pickRelic(i) {
      if (this.phase !== 'relic') return false;
      this.decided();
      const opts = this.choice.options;
      if (i >= 0 && opts[i]) this.addRelic(opts[i], (this.choice.grades || [])[i] | 0);
      else { this.addGold(15, false); }
      this.choice = null;
      this.afterRelic();
      return true;
    }

    gambleBet(frac, mult) {
      if (this.phase !== 'gamble' || !this.choice || this.choice.result) return false;
      frac = frac >= 1 ? 1 : 0.5;
      const stake = Math.floor(this.gold * frac);
      if (stake <= 0) return false;
      const chance = mult === 3 ? 0.33 : 0.55;
      const win = this.rng() < chance;
      this.decided();
      const payout = win ? stake * mult : 0;
      this.gold = this.gold - stake + payout;
      this.choice.result = { win, stake, payout, mult, chance };
      this.emit('gamble', { win, stake, payout, mult });
      return true;
    }
    gambleLeave() {
      if (this.phase !== 'gamble') return false;
      this.decided();
      this.openShop();
      return true;
    }

    shopBuy(i) {
      if (this.phase !== 'shop' || !this.choice) return false;
      const it = this.choice.items[i];
      if (!it || it.sold) return false;
      if (it.kind === 'blood') {
        if (this.p.maxHp < 40) return false;
        this.bonusHpMul -= 0.15; this.permAtk += 0.2;
        this.recalc();
        this.p.hp = Math.min(this.p.hp, this.p.maxHp);
      } else {
        if (this.gold < it.price) return false;
        this.gold -= it.price;
        if (it.kind === 'heal') this.heal(this.p.maxHp * 0.4, 'shop');
        if (it.kind === 'relic') this.addRelic(it.id, it.grade | 0);
      }
      it.sold = true;
      this.decided();
      this.emit('shopBuy', { kind: it.kind, id: it.id });
      return true;
    }
    shopLeave() {
      if (this.phase !== 'shop') return false;
      this.decided();
      this.choice = null;
      this.startStage(this.stage + 1);
      return true;
    }

    /* ------------------------------------------------------------ relic/gold helpers */
    relicPool() {
      const tier = this.mb.tier;
      return D.RELICS.filter((r) => r.tier <= tier && this.relics.indexOf(r.id) < 0);
    }
    rollRelics(n) {
      if (this.daily) return this.dailyRelics(n);
      const pool = this.rng.shuffle(this.relicPool());
      const normal = pool.filter((r) => !r.cursed), cursed = pool.filter((r) => r.cursed);
      const out = [];
      if (cursed.length && this.rng() < 0.3) out.push(cursed[0].id);
      for (const r of normal) { if (out.length >= n) break; out.push(r.id); }
      for (const r of cursed) { if (out.length >= n) break; if (out.indexOf(r.id) < 0) out.push(r.id); }
      return this.rng.shuffle(out);
    }
    /** Daily: one fixed shuffled order of every relic; each offer takes the next ones not owned (picks never reshuffle it). */
    dailyRelics(n) {
      if (!this.dailyOrder) this.dailyOrder = this.rngRelic.shuffle(D.RELICS.map((r) => r.id));
      const out = [];
      while (out.length < n && this.dailyPtr < this.dailyOrder.length) {
        const id = this.dailyOrder[this.dailyPtr++];
        if (this.relics.indexOf(id) < 0) out.push(id);
      }
      return out;
    }
    dailyGrade(src) { // fixed grade stream: k-th relic offered today always gets the same grade
      const g = this.rollGradeWith(this.rngRelic, src);
      this.dailyGrades.push(g);
      return g;
    }
    addRelic(id, grade) {
      if (!D.RELIC_BY_ID[id] || this.relics.indexOf(id) >= 0) return;
      grade = U.clamp(grade | 0, 0, D.GRADES.length - 1);
      const before = Object.assign({}, this.sets);
      this.relics.push(id);
      this.relicGrade[id] = grade;
      this.run.seenRelics[id] = 1;
      if (grade === 2) { this.run.hong = (this.run.hong || 0) + 1; this.slowT = Math.max(this.slowT, 0.25); this.slowScale = 0.3; }
      this.recalc();
      this.emit('relic', { id, grade });
      for (const F of D.FAMILIES) if (this.sets[F.id] && !before[F.id]) {
        this.run.sets = (this.run.sets || 0) + 1;
        if (F.id === 'un') this.freeReroll = 1;
        this.emit('setBonus', { fam: F.id });
      }
    }
    addGold(n, mul) {
      const g = Math.max(0, Math.round(U.fin(n, 0) * (mul === false ? 1 : this.goldMulNow())));
      this.gold += g;
      this.run.goldEarned += g;
      return g;
    }
    heal(n, src) {
      if (this.flags.hungry && src !== 'leech') return 0;
      const p = this.p;
      const before = p.hp;
      p.hp = U.clamp(p.hp + U.fin(n, 0), 0, p.maxHp);
      const h = p.hp - before;
      if (h > 0.5) {
        this.emit('heal', { amount: h, x: p.x, y: p.y });
        if (this.flags.moonJar && src === 'moon') this.addGauge(10);
      }
      return h;
    }
    addGauge(n) {
      this.gauge = U.clamp(this.gauge + U.fin(n, 0) * this.mb.gauge, 0, P.gaugeMax);
    }
    addUlt(n) {
      this.ult = U.clamp(this.ult + U.fin(n, 0) * this.st.ultMul, 0, P.ultMax);
    }

    /* ------------------------------------------------------------ stage flow */
    startStage(s) {
      this.stage = s;
      this.run.stage = Math.max(this.run.stage, s);
      this.plan = D.stagePlan(s);
      this.stageT = 0; this.spawnT = 0.35; this.firstGroup = true;
      this.risky = this.riskyNext; this.riskyNext = false;
      this.rift = !this.plan.boss && s > 1 && this.rng() < D.RIFT_CHANCE;
      if (this.rift) { this.run.rifts++; this.run.ach.rift = 1; }
      this.queue = [];
      if (this.sets.un) this.freeReroll = 1;
      this.zones = []; this.shots = []; this.bolts = [];
      this.bossRef = null; this.bossPending = 0;
      if (this.plan.boss) {
        this.bossPending = 1.6;
        this.run.seenBosses[this.plan.boss] = 1;
      } else {
        let n = this.plan.count;
        if (this.risky) n = Math.round(n * 1.2);
        for (let i = 0; i < n; i++) this.queue.push(this.rng.weighted(this.plan.pool, (x) => x[1])[0]);
        const el = this.plan.elites;
        el.forEach((t, i) => {
          const at = Math.floor(this.queue.length * (0.3 + (0.45 * i) / Math.max(1, el.length)));
          this.queue.splice(at, 0, t);
        });
      }
      this.phase = 'battle';
      this.recalc();
      this.emit('stageStart', { stage: s, boss: this.plan.boss, rift: this.rift, risky: this.risky, theme: this.plan.theme });
    }

    stageCleared() {
      this.phase = 'clear';
      this.phaseT = 0;
      const s = this.stage;
      this.addGold(8 + s * 2);
      if (this.flags.treeHeal) this.heal(this.p.maxHp * 0.06 * this.flags.treeHeal, 'tree');
      this.relicQueued = D.RELIC_DRAFT_STAGES.indexOf(s) >= 0 || this.risky;
      this.p.charging = false; this.p.charge = 0;
      this.shots = []; this.zones = [];
      this.emit('stageClear', { stage: s, boss: !!this.plan.boss });
    }

    afterClear() {
      if (this.phase !== 'clear') return;
      this.purify = null;
      const s = this.stage;
      if (s >= D.FINAL_STAGE) return this.finish(true);
      if (this.plan.boss) {
        if (D.AWAKEN_STAGES.indexOf(s) >= 0) {
          this.phase = 'awaken'; this.phaseT = 0;
          this.p.form = Math.min(3, this.p.form + 1);
          this.run.awaken = this.p.form;
          if (this.p.form === 1) this.run.ach.awaken1 = 1;
          this.recalc();
          this.p.hp = Math.min(this.p.maxHp, this.p.hp + this.p.maxHp * 0.5);
          this.spirits = [];
          if (this.p.form === 3) for (let i = 0; i < 3; i++) this.spirits.push({ a: (i * Math.PI * 2) / 3, x: this.p.x, y: this.p.y, t: i * 0.18, dash: 0, tx: 0, ty: 0 });
          this.emit('awaken', { form: this.p.form });
          return;
        }
        return this.openGamble();
      }
      if (this.relicQueued) return this.openRelic();
      return this.openPath();
    }

    openRelic() {
      this.relicQueued = false;
      const opts = this.rollRelics(3);
      if (!opts.length) return this.afterRelic();
      this.phase = 'relic';
      const src = this.risky ? 'risky' : 'base';
      const first = this.daily && this.dailyDrafts++ === 0;
      this.choice = { kind: 'relic', options: opts, grades: opts.map(() => (first ? (this.rollGrade(src), this.daily.grade) : this.rollGrade(src))) };
      this.emit('choice', { kind: 'relic' });
    }
    afterRelic() {
      if (this.plan && this.plan.boss) return this.openGamble();
      return this.openPath();
    }
    openPath() {
      const next = this.stage + 1;
      const np = D.stagePlan(next);
      let preview = '';
      if (np.boss) preview = '보스: ' + D.BOSSES[np.boss].name;
      else if (np.elites.length) preview = '정예: ' + np.elites.map((e) => D.FOES[e].name).join(', ');
      else preview = '잡귀 무리';
      this.phase = 'path';
      this.choice = {
        kind: 'path', next, preview,
        options: [
          { id: 'safe', name: '안전한 길', desc: '체력 30% 회복' },
          { id: 'risky', name: '위험한 길', desc: '적 체력·공격 +40% · 골드 2배 · 클리어 시 유물 3택1' },
        ],
      };
      this.emit('choice', { kind: 'path' });
    }
    openGamble() {
      if (this.gold < 10) return this.openShop();
      this.phase = 'gamble';
      this.choice = { kind: 'gamble', result: null };
      this.emit('choice', { kind: 'gamble' });
    }
    openShop() {
      const items = [];
      const rel = this.rollRelics(3);
      for (const id of rel) {
        const r = D.RELIC_BY_ID[id];
        const grade = this.rollGrade('shop');
        items.push({ kind: 'relic', id, grade, price: Math.round((50 + r.tier * 18 + this.stage * 3 + (r.cursed ? -15 : 0)) * (1 + grade * 0.25)), sold: false });
      }
      items.push({ kind: 'heal', id: 'herb', price: 30, sold: false });
      items.push({ kind: 'blood', id: 'blood', price: 0, sold: false });
      this.phase = 'shop';
      this.choice = { kind: 'shop', items };
      this.emit('choice', { kind: 'shop' });
    }

    finish(cleared) {
      this.phase = cleared ? 'victory' : 'dead';
      this.run.cleared = !!cleared;
      if (cleared) this.run.ach.clear = 1;
      this.run.stage = this.stage;
      this.result = Object.assign({}, this.run, { form: this.p.form, gold: this.gold, relics: this.relics.slice() });
      this.emit('runEnd', { cleared: !!cleared });
    }

    /* ------------------------------------------------------------ spawning */
    spawnPoint(r, fromSide) {
      const p = this.p, L = D.LAYOUT;
      for (let k = 0; k < 10; k++) {
        let x, y;
        if (fromSide) { x = this.rng() < 0.5 ? -r - 8 : W + r + 8; y = this.rng.range(L.spawnY0, L.spawnY1); }
        else { x = this.rng.range(40, W - 40); y = this.rng.range(L.spawnY0, L.spawnY1); }
        // keep away from the hero and from other live enemies so sprites don't stack on arrival
        if (U.dist(x, y, p.x, p.y) < 200) continue;
        if (!fromSide && this.enemies.some((e) => !e.dead && U.dist(x, y, e.x, e.y) < 64)) continue;
        return { x, y, side: fromSide };
      }
      return { x: this.rng.range(40, W - 40), y: L.spawnY0, side: false };
    }

    spawnEnemy(type, o) {
      o = o || {};
      const F = D.FOES[type];
      if (!F) return null;
      const sc = D.scale(this.stage);
      let mut = null;
      if (!o.noMut && !o.child && this.rngMut() < this.mb.mutChance) {
        mut = this.rngMut.pick(Object.keys(D.MUTATIONS));
      }
      const M = mut ? D.MUTATIONS[mut] : null;
      const risk = this.risky ? 1.4 : 1;
      const r = (o.r || F.r) * (M ? M.size : 1);
      const pt = o.x !== undefined ? { x: U.clamp(o.x, 30, W - 30), y: Math.max(D.LAYOUT.enemyMinY, o.y), side: false } : this.spawnPoint(r, type === 'paper' && this.rng() < 0.35);
      const hp = Math.max(1, (o.hp || F.hp * sc.hp) * (M ? M.hp : 1) * risk);
      const e = {
        id: ++this.uid, type, boss: false, x: pt.x, y: pt.y, px: pt.x, py: pt.y, vx: 0, vy: 0, kbx: 0, kby: 0,
        r, hp, maxHp: hp, dmg: F.dmg * sc.dmg * (M ? M.dmg : 1) * risk, speed: F.speed * (M ? M.speed : 1),
        child: !!o.child, ai: F.ai, state: o.child ? 'act' : 'enter', emerge: pt.side ? 0 : D.LAYOUT.emerge, sideIn: !!pt.side, t: 0, atkT: this.rng.range(0.6, 1.6), windT: 0,
        shield: F.shield || 0, shieldMax: F.shield || 0, reflecting: false, stanceT: this.rng.range(1.5, 3),
        mut, gen: o.gen || 0, elite: !!F.elite, stun: 0, slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0,
        behindT: 0, offT: 0, revive: M && M.revive ? M.revive : 0, hitT: 0, fuse: F.fuse || 0,
        side: this.rng.range(-1, 1), hoverY: this.rng.range(D.LAYOUT.hoverY0, D.LAYOUT.hoverY1), dead: false, curse: !!F.curse,
        gold: F.gold * (M ? M.gold : 1), soulMul: M ? M.soul : 1, animT: this.rng() * 10, dmgTakenMul: 1,
      };
      this.enemies.push(e);
      this.run.seenFoes[type] = 1;
      if (mut) { this.run.seenMuts[mut] = 1; this.emit('mutant', { x: e.x, y: Math.max(40, e.y), mut, foe: type }); }
      if (F.elite && !o.child) this.emit('elite', { foe: type, id: e.id });
      return e;
    }

    spawnBoss(id) {
      const B = D.BOSSES[id];
      const risk = this.risky ? 1.4 : 1;
      const hp = B.hp * risk;
      const e = {
        id: ++this.uid, type: id, boss: true, bossId: id, x: W / 2, y: -60, px: W / 2, py: -60, vx: 0, vy: 0, kbx: 0, kby: 0,
        r: B.r, hp, maxHp: hp, dmg: B.dmg * risk, speed: 60, ai: 'boss', state: 'enter', t: 0, patT: 2.0, patT2: 5, patT3: 8,
        shield: 0, shieldMax: 0, reflecting: false, stanceT: 9, mut: null, gen: 0, elite: true, stun: 0, slowT: 0, slowAmt: 0,
        burnT: 0, burnDps: 0, behindT: 0, offT: 0, revive: 0, hitT: 0, dead: false, curse: id === 'bride', gold: B.gold,
        soulMul: 1, animT: 0, dmgTakenMul: 1, hpGates: [0.66, 0.33], ascend: 0, channel: 0, channelDmg: 0, sealOff: 0,
        trail: [], hoverY: D.LAYOUT.bossHoverY,
      };
      this.enemies.push(e);
      this.bossRef = e;
      this.emit('bossIntro', { id, name: B.name, title: B.title });
      return e;
    }

    /* ------------------------------------------------------------ main step */
    step(dt) {
      dt = U.clamp(U.fin(dt, U.STEP), 0, 0.1);
      const ph = this.phase;
      // real-time counters
      if (ph !== 'dead' && ph !== 'victory') this.run.time += dt;
      if (this.hv && this.hv.t > 0) this.hv.t -= dt;
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowScale = 1; }
      if (this.slowCd > 0) this.slowCd -= dt;
      if (this.purify) this.purifyT += dt;

      if (ph === 'clear') {
        this.phaseT += dt;
        this.updateFxOnly(dt);
        if (this.phaseT >= (this.purify ? 2.6 : 1.1)) this.afterClear(); // boss stages hold the purification banner
        return;
      }
      if (ph === 'awaken') {
        this.phaseT += dt;
        if (this.phaseT >= 2.3) this.openGamble();
        return;
      }
      if (ph === 'dying') {
        this.phaseT += dt;
        this.p.deadT += dt;
        if (this.phaseT >= 1.6) this.finish(false);
        return;
      }
      if (ph === 'contract') { this.phaseT += dt; if (this.phaseT >= D.CONTRACT_TIME) this.pickContract(this.contractAuto()); return; }
      if (ph === 'path' || ph === 'relic' || ph === 'gamble' || ph === 'shop' || ph === 'dead' || ph === 'victory') return;

      // battle or slotPrompt
      this.updateSlot(dt);
      if (this.phase === 'slotPrompt') {
        this.slot.t += dt;
        if (this.slot.t >= D.SLOT.promptTimeout) this.slotDecide('accept');
        this.world(dt * 0.04);
        return;
      }
      if (this.hitstop > 0) { this.hitstop--; return; }
      let ts = this.slowScale;
      if (this.slot.state === 'spinning' || this.slot.state === 'respin') ts = Math.min(ts, 0.7);
      this.timeScale = ts;
      this.run.battleTime += dt;
      this.world(dt * ts);
      this.checkNaN();
    }

    updateFxOnly(dt) {
      for (const e of this.enemies) { e.px = e.x; e.py = e.y; }
      const p = this.p;
      p.px = p.x; p.py = p.y;
      p.animT += dt;
      if (p.swing) { p.swing.t += dt; if (p.swing.t >= p.swing.dur) p.swing = null; }
    }

    world(dt) {
      if (dt <= 0) return;
      this.stageT += dt;
      this.updateTimers(dt);
      this.updatePlayer(dt);
      this.updatePending(dt);
      this.updateSpawns(dt);
      this.updateEnemies(dt);
      this.updateShots(dt);
      this.updateBolts(dt);
      this.updateZones(dt);
      this.updateSpirits(dt);
      this.resolveCollisions();
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.checkClear();
    }

    updateTimers(dt) {
      for (const k in this.buffs) {
        const b = this.buffs[k];
        b.t -= dt;
        if (k === 'regen') this.heal(this.p.maxHp * 0.02 * dt, 'moon');
        if (b.t <= 0) delete this.buffs[k];
      }
      if (this.fever > 0) { this.fever -= dt; if (this.fever <= 0) { this.fever = 0; this.emit('feverEnd', {}); } }
      if (this.comboT > 0) {
        this.comboT -= dt;
        if (this.comboT <= 0 && this.combo > 0) { this.emit('comboEnd', { combo: this.combo }); this.combo = 0; this.comboTier = -1; }
      }
      if (this.blockEvT > 0) this.blockEvT -= dt;
      if (this.bossPending > 0) {
        this.bossPending -= dt;
        if (this.bossPending <= 0) this.spawnBoss(this.plan.boss);
      }
      // gauge full -> spin
      if (this.gauge >= P.gaugeMax && this.slot.state === 'idle') {
        if (this.sealed()) {
          if (!this.slot.sealed) { this.slot.sealed = true; this.emit('sealed', {}); }
        } else {
          this.slot.sealed = false;
          this.startSpin();
        }
      }
    }

    sealed() {
      for (const e of this.enemies) if (!e.dead && e.curse && !(e.boss && e.sealOff > 0)) return true;
      return false;
    }

    /* ------------------------------------------------------------ slot */
    startSpin() {
      const s = this.slot;
      this.gauge = 0;
      this.recalc();
      s.res = Slot.roll(this.rng, this.slotCtx);
      s.state = 'spinning'; s.t = 0; s.sealed = false;
      s.rerollsLeft = this.mb.rerolls + (this.freeReroll > 0 ? 1 : 0); s.rerollN = 0;
      s.rift = this.rift;
      this.run.spins++;
      this.emit('slotSpin', { reels: s.res.reels.slice(), rift: this.rift });
    }

    updateSlot(dt) {
      const s = this.slot;
      if (s.state === 'spinning') {
        const stops = D.SLOT.reelStops;
        const prev = s.t;
        s.t += dt;
        for (let i = 0; i < 3; i++) if (prev < stops[i] && s.t >= stops[i]) this.emit('reelStop', { i, sym: s.res.reels[i], near: i === 2 && s.res.kind !== 'none' });
        if (s.t >= stops[2] + 0.18) this.resolveSpin();
      } else if (s.state === 'respin') {
        s.t += dt;
        if (s.t >= D.SLOT.rerollSpin) {
          this.recalc();
          s.res = Slot.reroll(this.rng, s.res, this.slotCtx);
          this.emit('reelStop', { i: s.res.odd >= 0 ? s.res.odd : 2, sym: s.res.reels[s.res.odd >= 0 ? s.res.odd : 2], respin: true });
          this.resolveSpin(true);
        }
      } else if (s.state === 'show') {
        s.showT -= dt;
        if (s.showT <= 0) { s.state = 'idle'; s.res = null; }
      }
    }

    resolveSpin(isRe) {
      const s = this.slot;
      const r = s.res;
      if (r.kind === 'jackpot') {
        this.applyJackpot(r.sym);
        s.state = 'show'; s.showT = 1.6;
      } else if (r.kind === 'pair') {
        if (!isRe) this.run.pairs++;
        if (s.rerollsLeft > 0 && !this.p.dead) {
          s.state = 'prompt'; s.t = 0;
          this.phase = 'slotPrompt';
          const p = this.p;
          this.p.charging = false; this.p.charge = 0;
          this.emit('slotPrompt', {
            sym: r.sym, chance: Slot.rerollChance(this.slotCtx), hpCost: Slot.rerollHpCost(p.maxHp),
            goldCost: Slot.rerollGoldCost(s.rerollN), left: s.rerollsLeft, free: this.freeReroll > 0,
          });
        } else {
          this.applyPair(r.sym);
          s.state = 'show'; s.showT = 1.1;
        }
      } else {
        this.pity++;
        this.addGold(D.SLOT.noneGold, false);
        this.gauge = D.SLOT.noneRefill;
        this.emit('slotNone', { pity: this.pity });
        s.state = 'show'; s.showT = 0.8;
      }
    }

    applyJackpot(sym) {
      const p = this.p;
      this.pity = 0;
      this.run.jackpots++;
      this.fever = D.SLOT.feverTime;
      const clutch = this.berserk();
      if (clutch) this.run.ach.clutch = 1;
      this.slowT = 0.2; this.slowScale = 0.15; // 0.2s slow-motion on jackpot (×0.15, felt)
      this.hitstop = Math.max(this.hitstop, 3);
      this.emit('jackpot', { sym, clutch, x: p.x, y: p.y });
      const atk = this.atkNow();
      const alive = this.enemies.filter((e) => !e.dead);
      switch (sym) {
        case 'sword':
          this.buffs.atk3 = { t: 20 }; this.permAtk += 0.03; this.recalc(); break;
        case 'eye': this.buffs.eye3 = { t: 14 }; break;
        case 'moon':
          this.heal(p.maxHp * (this.flags.moonJar ? 0.8 : 0.4), 'moon'); this.buffs.regen = { t: 6 }; break;
        case 'charm': this.ult = P.ultMax; this.gauge = 50; break;
        case 'skull': {
          const cost = Math.min(p.hp - 1, p.hp * 0.25);
          if (cost > 0) { p.hp -= cost; this.emit('payHp', { amount: cost, x: p.x, y: p.y }); }
          this.buffs.skullGold = { t: 15 };
          for (const e of alive) this.dealDamage(e, e.maxHp * (e.boss ? 0.1 : 0.32) + atk * 8, { kind: 'slot', breakShield: false, noCombo: true, src: 'skull' });
          break;
        }
        case 'bell':
          for (const e of alive) {
            e.stun = Math.max(e.stun, 3);
            if (e.shield > 0) { e.shield = 0; this.emit('shieldBreak', { x: e.x, y: e.y, id: e.id }); }
            e.reflecting = false;
            if (e.curse && !e.boss) this.dealDamage(e, e.maxHp * 0.5, { kind: 'slot', noCombo: true });
          }
          break;
        case 'fire':
          for (const e of alive) { this.dealDamage(e, atk * 6, { kind: 'slot', noCombo: true, src: 'fire' }); this.burn(e, atk * 3, 5); }
          break;
        case 'water':
          for (const e of alive) {
            if (!e.boss) { e.kby -= 520; e.y = Math.max(e.y - 40, 60); }
            e.slowT = 6; e.slowAmt = 0.4;
            this.dealDamage(e, atk * 4, { kind: 'slot', noCombo: true, src: 'water' });
          }
          break;
      }
    }

    applyPair(sym) {
      const p = this.p;
      this.emit('pair', { sym, x: p.x, y: p.y });
      const alive = this.enemies.filter((e) => !e.dead);
      switch (sym) {
        case 'sword': this.buffs.atk2 = { t: 12 }; break;
        case 'eye': this.buffs.eye2 = { t: 10 }; break;
        case 'moon': this.heal(p.maxHp * (this.flags.moonJar ? 0.3 : 0.15), 'moon'); break;
        case 'charm': this.addUlt(40); break;
        case 'skull': this.buffs.skull2 = { t: 8 }; break;
        case 'bell': for (const e of alive) e.stun = Math.max(e.stun, 1); break;
        case 'fire': this.buffs.fire2 = { t: 10 }; break;
        case 'water': for (const e of alive) { e.slowT = 6; e.slowAmt = Math.max(e.slowAmt, 0.25); } break;
      }
    }

    /* ------------------------------------------------------------ player */
    updatePlayer(dt) {
      const p = this.p;
      p.px = p.x; p.py = p.y;
      p.animT += dt;
      if (p.invuln > 0) p.invuln -= dt;
      if (p.dashCd > 0) p.dashCd -= dt;
      if (p.atkCd > 0) p.atkCd -= dt;
      if (p.hurtT > 0) p.hurtT -= dt;
      if (p.heavyT > 0) p.heavyT -= dt;
      if (p.ultT > 0) p.ultT -= dt;
      if (p.swing) { p.swing.t += dt; if (p.swing.t >= p.swing.dur) p.swing = null; }
      if (p.bufT > 0) { p.bufT -= dt; if (p.atkCd <= 0) { p.bufT = 0; this.doTap(); } }
      if (p.charging) {
        p.charge += dt;
        const lv = p.charge >= P.chargeLv2 ? 2 : p.charge >= P.chargeLv1 ? 1 : 0;
        if (lv > p.chargeLv) { p.chargeLv = lv; this.emit('chargeLv', { lv, x: p.x, y: p.y }); }
      }
      let nx = p.x, ny = p.y;
      const B = D.heroBounds(p.form);
      if (p.wallT > 0) p.wallT -= dt;
      if (p.dashT > 0) {
        const d = Math.min(dt, p.dashT);
        p.dashT -= dt;
        nx += p.dvx * d; ny += p.dvy * d;
        if (nx < B.minX || nx > B.maxX) { p.wallT = 0.16; p.wallDir = nx < B.minX ? -1 : 1; }
        p.tx = U.clamp(nx, B.minX, B.maxX); p.ty = U.clamp(ny, B.minY, B.maxY);
        if (p.dashT <= 0 && this.flags.dashHit && p.dashFrom) this.dashSweep(p.dashFrom.x, p.dashFrom.y, nx, ny);
      } else {
        const sp = P.moveSpeed * (p.charging ? 0.55 : 1) * dt;
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const l = Math.hypot(dx, dy);
        if (l > 0.01) {
          const k = Math.min(1, sp / l);
          nx += dx * k; ny += dy * k;
        }
      }
      p.x = U.clamp(nx, B.minX, B.maxX);
      p.y = U.clamp(ny, B.minY, B.maxY);
      p.vx = U.safeDiv(p.x - p.px, dt, 0);
      p.vy = U.safeDiv(p.y - p.py, dt, 0);
      p.lean = U.lerp(p.lean, U.clamp(p.vx / 600, -1, 1), Math.min(1, dt * 12));
    }

    dashSweep(x0, y0, x1, y1) {
      const atk = this.atkNow();
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (segDist(e.x, e.y, x0, y0, x1, y1) < e.r + 26) this.dealDamage(e, atk * 1.6, { kind: 'dash' });
      }
    }

    /* ------------------------------------------------------------ pending (impacts, ult hits) */
    updatePending(dt) {
      if (!this.pending.length) return;
      const keep = [];
      const list = this.pending;
      this.pending = [];
      for (const a of list) {
        a.t -= dt;
        if (a.t > 0) { keep.push(a); continue; }
        this.runAction(a);
      }
      this.pending = keep.concat(this.pending);
    }

    runAction(a) {
      const p = this.p;
      if (p.dead) return;
      const f = D.FORMS[p.form];
      switch (a.type) {
        case 'tapImpact': this.tapImpact(a.step); break;
        case 'heavyImpact': this.heavyImpact(a.lv); break;
        case 'ultAll': {
          const list = this.enemies.filter((e) => !e.dead);
          for (const e of list) this.dealDamage(e, a.atk * a.mult, { kind: 'ult', breakShield: true, kb: 120 });
          this.emit('ultSlash', { x: p.x, y: p.y });
          this.shake(16);
          break;
        }
        case 'ultHit': {
          const list = this.enemies.filter((e) => !e.dead);
          if (a.form === 1) {
            for (const e of list) if (U.dist(e.x, e.y, p.x, p.y) < 300 + e.r) this.dealDamage(e, a.atk * a.mult, { kind: 'ult', breakShield: a.i === 0, kb: 40 });
            this.emit('ultTick', { form: 1, i: a.i, x: p.x, y: p.y });
          } else if (a.form === 2) {
            const tgt = list.length ? this.rng.pick(list) : null;
            const x = tgt ? tgt.x + this.rng.range(-14, 14) : this.rng.range(30, W - 30);
            const y = tgt ? tgt.y : this.rng.range(150, 500);
            for (const e of list) if (U.dist(e.x, e.y, x, y) < 46 + e.r) this.dealDamage(e, a.atk * a.mult, { kind: 'ult', breakShield: a.i % 8 === 0 });
            this.emit('ultTick', { form: 2, i: a.i, x, y });
          } else if (a.form === 3) {
            for (const e of list) { this.dealDamage(e, a.atk * a.mult, { kind: 'ult', breakShield: true }); e.stun = Math.max(e.stun, 0.5); }
            this.emit('ultTick', { form: 3, i: a.i, x: p.x, y: p.y - 160 });
            this.shake(10);
          }
          break;
        }
        case 'thunder': {
          const list = this.enemies.filter((e) => !e.dead);
          if (!list.length) break;
          const t = this.rng.pick(list);
          for (const e of list) if (U.dist(e.x, e.y, t.x, t.y) < 55 + e.r) this.dealDamage(e, this.atkNow() * (e === t ? 3.7 : 1.25) * (this.flags.thunder || 1), { kind: 'thunder', noCombo: true });
          this.emit('thunder', { x: t.x, y: t.y });
          break;
        }
        case 'zoneTick': {
          const z = a.zone;
          for (const e of this.enemies) if (!e.dead && U.dist(e.x, e.y, z.x, z.y) < z.r + e.r) {
            this.dealDamage(e, z.dmg, { kind: 'dot', noCombo: false });
            e.slowT = Math.max(e.slowT, 0.4); e.slowAmt = Math.max(e.slowAmt, 0.35);
          }
          break;
        }
      }
      void f;
    }

    tapImpact(step) {
      const p = this.p;
      const f = D.FORMS[p.form];
      const T = f.tap;
      const atk = this.atkNow() * this.st.tapMul;
      const mult = (T.mults ? T.mults[step] : 1);
      let hits = 0;
      if (T.kind === 'arc') {
        const ox = p.x, oy = p.y - 8;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = U.dist(ox, oy, e.x, e.y);
          if (d > T.range + e.r + D.GUARD_REACH) continue; // + body-guard offset: foes now stand clear of the hero's sprite
          const ang = Math.atan2(e.y - oy, e.x - ox);
          const inArc = Math.abs(U.angDiff(-Math.PI / 2, ang)) <= T.half;
          if (!inArc && d > p.r + e.r + 18) continue;
          this.dealDamage(e, atk * mult, { kind: 'tap', kb: step === 2 ? 70 : 28, gaugeOk: hits < 5 });
          hits++;
        }
        if (T.wave) {
          this.bolts.push({ kind: 'wave', x: p.x, y: p.y - 30, px: p.x, py: p.y - 30, vx: 0, vy: -760, r: 34, w: 70,
            dmg: atk * T.wave * mult, life: T.waveRange / 760, hit: {}, pierce: 99, form: 1 });
        }
      } else if (T.kind === 'bolt') {
        const n = T.count + (step === 2 ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (i - (n - 1) / 2) * T.spread;
          this.bolts.push({ kind: 'bolt', x: p.x, y: p.y - 22, px: p.x, py: p.y - 22, vx: Math.cos(a) * T.speed, vy: Math.sin(a) * T.speed,
            r: 9, dmg: atk * T.mult * mult, life: 1.0, hit: {}, pierce: step === 2 ? 2 : 1, form: 2 });
        }
      } else if (T.kind === 'bell') {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (U.dist(p.x, p.y, e.x, e.y) <= T.radius + e.r) {
            this.dealDamage(e, atk * T.mult * mult, { kind: 'tap', kb: 50, gaugeOk: hits < 5 });
            hits++;
          }
        }
        // command spirits to strike
        const targets = this.enemies.filter((e) => !e.dead).sort((a, b) => U.dist2(a.x, a.y, p.x, p.y) - U.dist2(b.x, b.y, p.x, p.y));
        this.spirits.forEach((s, i) => {
          const t = targets[i % Math.max(1, targets.length)];
          if (t) { s.dash = 0.22; s.tx = t.x; s.ty = t.y; s.target = t.id; s.dmg = atk * T.spirit * mult * 0.6; }
        });
        this.emit('bell', { x: p.x, y: p.y, r: T.radius });
      }
      if (hits > 0 && step === 2) this.shake(3);
    }

    heavyImpact(lv) {
      const p = this.p;
      const f = D.FORMS[p.form];
      const Hh = f.heavy;
      const atk = this.atkNow() * this.st.heavyMul;
      const R = this.st.heavyR;
      this.emit('heavy', { lv, form: p.form, x: p.x, y: p.y, r: Hh.waveR * R, crackW: Hh.crackW || 0, beamW: Hh.beamW || 0, zoneR: Hh.zoneR || 0 });
      this.hitstop = Math.max(this.hitstop, lv === 2 ? 4 : 2);
      this.hv = { t: 0.6, ids: {}, n: 0, brk: false, done: false }; // pierce + shield-break tally → 0.08s freeze
      this.shake(lv === 2 ? 14 : 7);
      this.addGauge(P.gaugeHeavy);
      if (lv === 2) this.addUlt(8);
      if (p.form === 2) {
        if (lv === 1) {
          const n = Hh.lv1Count;
          for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.13;
            this.bolts.push({ kind: 'bolt', x: p.x, y: p.y - 22, px: p.x, py: p.y - 22, vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100,
              r: 11, dmg: atk * Hh.lv1, life: 1.0, hit: {}, pierce: 3, form: 2, heavy: true });
          }
          for (const e of this.enemies) if (!e.dead && U.dist(e.x, e.y, p.x, p.y) < 90 + e.r + D.GUARD_REACH) this.dealDamage(e, atk * 1.5, { kind: 'heavy', heavyLv: 1, breakShield: true, kb: 90 });
        } else {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.abs(e.x - p.x) < Hh.beamW / 2 + e.r && e.y < p.y + 20) this.dealDamage(e, atk * Hh.lv2, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 60 });
            else if (U.dist(e.x, e.y, p.x, p.y) < Hh.waveR * R + e.r) { this.dealDamage(e, atk * Hh.wave, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 160 }); e.stun = Math.max(e.stun, 0.8); }
          }
        }
        return;
      }
      if (p.form === 3) {
        if (lv === 1) {
          for (const e of this.enemies) if (!e.dead && U.dist(e.x, e.y, p.x, p.y) < 170 * R + e.r) { this.dealDamage(e, atk * Hh.lv1, { kind: 'heavy', heavyLv: 1, breakShield: true, kb: 120 }); e.stun = Math.max(e.stun, 0.5); }
        } else {
          const z = { x: p.x, y: p.y - 120, r: Hh.zoneR * R, dmg: atk * Hh.lv2, t: Hh.zoneT };
          this.pzones.push(z);
          const ticks = Math.round(Hh.zoneT / Hh.zoneTick);
          for (let i = 0; i < ticks; i++) this.pending.push({ t: i * Hh.zoneTick, type: 'zoneTick', zone: z });
          for (const e of this.enemies) if (!e.dead && U.dist(e.x, e.y, p.x, p.y) < Hh.waveR * R + e.r) { this.dealDamage(e, atk * Hh.wave, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 150 }); e.stun = Math.max(e.stun, 1.0); }
        }
        return;
      }
      // forms 0/1: cone + (lv2) shockwave + ground crack line
      const coneR = (lv === 2 ? 170 : 150) + (p.form === 1 ? 30 : 0);
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = U.dist(e.x, e.y, p.x, p.y);
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        const inCone = d < coneR + e.r && Math.abs(U.angDiff(-Math.PI / 2, ang)) < 1.45;
        if (lv === 1) {
          if (inCone) { this.dealDamage(e, atk * Hh.lv1, { kind: 'heavy', heavyLv: 1, breakShield: true, kb: 140 }); e.stun = Math.max(e.stun, 0.5); }
          continue;
        }
        let dealt = false;
        if (inCone) { this.dealDamage(e, atk * Hh.lv2, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 200 }); dealt = true; }
        else if (d < Hh.waveR * R + e.r) { this.dealDamage(e, atk * Hh.wave, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 180 }); dealt = true; }
        if (!dealt && Math.abs(e.x - p.x) < Hh.crackW / 2 + e.r && e.y < p.y) { this.dealDamage(e, atk * Hh.crack, { kind: 'heavy', heavyLv: 2, breakShield: true, kb: 40 }); dealt = true; }
        if (dealt) e.stun = Math.max(e.stun, 1.0);
      }
    }

    /* ------------------------------------------------------------ damage */
    dealDamage(e, amount, o) {
      o = o || {};
      if (!e || e.dead) return 0;
      let dmg = U.fin(amount, 0);
      if (!(dmg > 0)) return 0;
      const p = this.p;
      const kind = o.kind || 'tap';
      if (e.reflecting) {
        if (ATTACK_KINDS[kind]) {
          const rd = U.clamp((2 + this.combo * 0.14) * D.scale(this.stage).dmg, 1, p.maxHp * 0.14);
          if (!e.reflCd || e.reflCd <= 0) {
            this.hurtPlayer(rd, { src: 'reflect', reflect: true });
            e.reflCd = 0.12;
            this.emit('reflect', { x: e.x, y: e.y, dmg: rd });
          }
          return 0;
        }
        if ((o.heavyLv || 0) >= 1 || kind === 'ult' || kind === 'slot' || kind === 'thunder') {
          e.reflecting = false; e.stanceT = 4.0; e.stun = Math.max(e.stun, 1.2);
          dmg *= 1.5;
          this.emit('mirrorBreak', { x: e.x, y: e.y, id: e.id });
        }
      }
      const hv = this.hv;
      if (hv && hv.t > 0 && (o.heavyLv || 0) >= 1 && !hv.done) {
        if (!hv.ids[e.id]) { hv.ids[e.id] = 1; hv.n++; }
        if (e.shield === 1) hv.brk = true;
        if (hv.n >= 2 && hv.brk) { hv.done = true; this.hitstop = Math.max(this.hitstop, 5); this.emit('heavyFreeze', { x: e.x, y: e.y, n: hv.n }); } // 5 steps ≈ 0.08s
      }
      if (e.shield > 0) {
        if (o.breakShield) {
          e.shield--;
          e.stun = Math.max(e.stun, 0.6);
          this.emit(e.shield === 0 ? 'shieldBreak' : 'shieldCrack', { x: e.x, y: e.y, id: e.id, boss: e.boss });
          if (e.shield > 0) dmg *= 0.5;
        } else {
          dmg *= 0.1;
          if (this.blockEvT <= 0) { this.blockEvT = 0.5; this.emit('blocked', { x: e.x, y: e.y, boss: !!e.boss }); }
        }
      }
      dmg *= U.fin(e.dmgTakenMul, 1);
      if (dmg <= 0) {
        if (this.blockEvT <= 0) { this.blockEvT = 0.5; this.emit('immune', { x: e.x, y: e.y }); }
        return 0;
      }
      let crit = false;
      if (kind !== 'dot' && kind !== 'burn' && this.rng() < this.critNow()) { crit = true; dmg *= this.st.critMult; }
      dmg = U.clamp(dmg, 0, 1e7);
      e.hp -= dmg;
      if (!Number.isFinite(e.hp)) e.hp = 0;
      e.hitT = 0.12;
      if (e.boss && e.channel > 0) e.channelDmg += dmg;
      if (o.kb && !e.boss) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        const kb = o.kb * (e.elite ? 0.5 : 1);
        e.kbx += Math.cos(ang) * kb; e.kby += Math.sin(ang) * kb;
      }
      if (kind !== 'dot' && kind !== 'burn' && kind !== 'slot') {
        this.run.hits++;
        if (!o.noCombo) this.addCombo(1);
        if (o.gaugeOk !== false) this.addGauge(kind === 'heavy' ? 2 : P.gaugeHit);
        this.addUlt(0.75);
        if ((this.flags.burnOnHit && kind === 'tap') || this.buffs.fire2) this.burn(e, this.atkNow() * (this.flags.burnOnHit ? 0.5 * this.flags.burnOnHit : 0.8), 3);
      }
      this.emit('hit', { x: e.x, y: e.y - e.r * 0.4, dmg, crit, kind, id: e.id, boss: e.boss, heavyLv: o.heavyLv || 0 });
      if (crit) this.hitstop = Math.max(this.hitstop, 2);
      if (crit && this.buffs.eye3 && !o.noExplode) {
        for (const o2 of this.enemies) if (o2 !== e && !o2.dead && U.dist(o2.x, o2.y, e.x, e.y) < 60 + o2.r)
          this.dealDamage(o2, this.atkNow() * 0.9, { kind: 'burst', noExplode: true, noCombo: true });
        this.emit('critBurst', { x: e.x, y: e.y });
      }
      if (e.hp <= 0) {
        const killed = this.killEnemy(e, o);
        if (killed && crit && this.slowCd <= 0) { this.slowT = 0.15; this.slowScale = 0.3; this.slowCd = 1.2; this.emit('critKill', { x: e.x, y: e.y }); }
      }
      return dmg;
    }

    burn(e, dps, t) {
      if (!e || e.dead) return;
      e.burnT = Math.max(e.burnT, t);
      e.burnDps = Math.max(e.burnDps, U.fin(dps, 0));
    }

    killEnemy(e, o) {
      if (e.dead) return false;
      if (e.revive > 0) {
        e.revive--; e.hp = e.maxHp * 0.5; e.mut = null;
        this.emit('revive', { x: e.x, y: e.y, id: e.id });
        return false;
      }
      e.dead = true;
      e.hp = 0;
      const p = this.p;
      if (e.noReward) { this.emit('kill', { x: e.x, y: e.y, foe: e.type, boss: false, silent: true }); return true; }
      const g = this.addGold(e.gold);
      this.run.kills++;
      if (e.mut) this.run.mutKills++;
      this.addGauge(P.gaugeKill);
      this.addUlt(3);
      if (this.flags.foxBead && this.rng() < 0.06 * this.flags.foxBead) { this.addGauge(15); this.emit('foxBead', { x: e.x, y: e.y }); }
      if (this.flags.goldBurst && this.rng() < 0.037 * this.flags.goldBurst) { this.addGold(20, false); this.emit('goldBurst', { x: e.x, y: e.y }); }
      if (this.flags.hungry) this.heal(p.maxHp * 0.015, 'leech');
      if (this.sets.sal) { this.buffs.frenzy = { t: 0.4 }; }
      if (e.elite && !e.boss) { this.hitstop = Math.max(this.hitstop, 3); this.shake(6); }
      this.emit('kill', { x: e.x, y: e.y, foe: e.type, elite: e.elite, boss: e.boss, mut: e.mut, gold: g, r: e.r });
      const F = D.FOES[e.type];
      if (F && F.split && e.gen < F.split) {
        for (let i = 0; i < 2; i++) {
          const c = this.spawnEnemy(e.type, { x: U.clamp(e.x + (i ? 18 : -18), 20, W - 20), y: e.y - 6, child: true, gen: e.gen + 1,
            hp: e.maxHp * 0.45, r: e.r * 0.74 });
          if (c) { c.kbx = (i ? 1 : -1) * 160; c.kby = -60; c.gold = Math.max(1, e.gold * 0.4); }
        }
        this.emit('split', { x: e.x, y: e.y });
      }
      if (e.boss) this.bossDefeated(e);
      return true;
    }

    bossDefeated(e) {
      const B = D.BOSSES[e.bossId];
      this.run.bossKills++;
      this.run.bossSouls += B.soul;
      this.slowT = 1.2; this.slowScale = 0.2; // purification: 1.2s slow-mo
      this.purifyT = 0; this.purify = { stage: this.stage, souls: B.soul }; // banner + soul count-up; input ignored 2s, tap to skip after
      if (this.sets.su) { this.heal(this.p.maxHp * 0.12, 'set'); this.emit('setProc', { fam: 'su' }); }
      this.shake(22);
      this.emit('bossDown', { id: e.bossId, x: e.x, y: e.y, stage: this.stage, souls: B.soul });
      for (const o of this.enemies) if (!o.dead && o !== e) { o.noReward = true; o.dead = true; this.emit('kill', { x: o.x, y: o.y, foe: o.type, silent: true }); }
      this.shots = []; this.zones = [];
      this.bossRef = null;
    }

    addCombo(n) {
      this.combo += n;
      this.comboT = D.COMBO_TIMEOUT;
      if (this.combo > this.run.maxCombo) this.run.maxCombo = this.combo;
      if (this.combo >= 100) this.run.ach.combo100 = 1;
      const t = D.comboTier(this.combo);
      if (t > this.comboTier) {
        this.comboTier = t;
        this.emit('comboTier', { tier: t, combo: this.combo });
      }
      if (this.flags.thunder && Math.floor(this.combo / 10) > Math.floor((this.combo - n) / 10)) this.pending.push({ t: 0.05, type: 'thunder' });
    }

    hurtPlayer(dmg, o) {
      o = o || {};
      const p = this.p;
      if (p.dead || this.phase !== 'battle' && this.phase !== 'slotPrompt') return 0;
      if (p.invuln > 0 && !o.unblockable) return 0;
      let d = U.fin(dmg, 0) * (1 - this.st.dr);
      d = U.clamp(d, 0, 1e6);
      if (d <= 0) return 0;
      p.hp -= d;
      if (!Number.isFinite(p.hp)) p.hp = 0;
      p.invuln = o.reflect ? 0.18 : P.hurtIframe;
      p.hurtT = 0.28;
      this.run.dmgTaken += d;
      this.combo = Math.floor(this.combo / 2);
      if (this.combo <= 0) this.comboTier = -1; else this.comboTier = Math.min(this.comboTier, D.comboTier(this.combo));
      this.addGauge(P.gaugeHurt);
      this.shake(o.big ? 14 : 6);
      this.emit('playerHit', { dmg: d, x: p.x, y: p.y, src: o.src || '' });
      if (p.hp <= 0) {
        p.hp = 0;
        p.dead = true; p.deadT = 0; p.charging = false;
        this.run.deathBy = o.src || 'unknown';
        this.phase = 'dying'; this.phaseT = 0;
        this.slowT = 1.6; this.slowScale = 0.3;
        this.emit('death', { x: p.x, y: p.y });
      }
      return d;
    }

    shake(m) { this.emit('shake', { m }); }

    /* ------------------------------------------------------------ spawns */
    updateSpawns(dt) {
      if (this.plan.boss || !this.queue.length) return;
      this.spawnT -= dt;
      if (this.spawnT > 0) return;
      const alive = this.enemies.filter((e) => !e.dead).length;
      const cap = this.stage <= 1 ? D.LAYOUT.maxAliveStage1 : D.LAYOUT.maxAlive;
      if (alive >= cap) { this.spawnT = 0.25; return; }
      let n = Math.min(this.queue.length, cap - alive, 1 + Math.floor(this.rng() * Math.min(3, 1 + this.stage / 4)));
      if (this.firstGroup) { n = Math.min(this.queue.length, 3, cap); this.firstGroup = false; }
      for (let i = 0; i < n; i++) this.spawnEnemy(this.queue.shift());
      this.spawnT = U.clamp(1.5 - this.stage * 0.04, 0.7, 1.5) * this.rng.range(0.8, 1.2);
    }

    checkClear() {
      if (this.phase !== 'battle') return;
      if (this.plan.boss) {
        if (this.bossPending <= 0 && !this.bossRef && this.run.bossKills > 0 && !this.enemies.some((e) => !e.dead)) {
          if (this.slowT <= 0.2) this.stageCleared();
        }
        return;
      }
      if (!this.queue.length && !this.enemies.some((e) => !e.dead)) this.stageCleared();
    }

    /* ------------------------------------------------------------ enemies */
    updateEnemies(dt) {
      const p = this.p;
      const haste = this.buffs.skull2 ? 1.25 : 1;
      const enrage = !this.plan.boss && this.stageT > 75;
      for (const e of this.enemies) {
        if (e.dead) continue;
        e.px = e.x; e.py = e.y;
        e.t += dt; e.animT += dt;
        if (e.hitT > 0) e.hitT -= dt;
        if (e.reflCd > 0) e.reflCd -= dt;
        if (e.burnT > 0) {
          e.burnT -= dt;
          e.burnAcc = (e.burnAcc || 0) + e.burnDps * dt;
          if (e.burnAcc >= Math.max(1, e.maxHp * 0.02) || e.burnT <= 0) { const a = e.burnAcc; e.burnAcc = 0; this.dealDamage(e, a, { kind: 'burn', noCombo: true }); if (e.dead) continue; }
        }
        if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowAmt = 0; }
        // knockback integrate
        e.x += e.kbx * dt; e.y += e.kby * dt;
        const kd = Math.exp(-dt * 9);
        e.kbx *= kd; e.kby *= kd;
        if (e.boss && e.state === 'enter') e.stun = 0;
        if (e.stun > 0) { e.stun -= dt * (e.boss ? 2.5 : 1); e.windT = 0; if (e.state === 'windup') e.state = 'act'; continue; }
        const sp = e.speed * (1 - e.slowAmt) * haste * (enrage ? 1.8 : 1);
        if (e.boss) { this.bossAI(e, dt, sp); continue; }
        if (e.state === 'enter') {
          if (e.sideIn) { // flies in from the edge at field height
            e.x += (e.x < W / 2 ? 1 : -1) * Math.max(sp, 110) * dt;
            if (e.x > e.r + 8 && e.x < W - e.r - 8) e.state = 'act';
          } else { // rises out of an ink pool inside the field (never half-cut at the top edge)
            e.emerge -= dt;
            if (e.emerge <= 0) { e.emerge = 0; e.state = 'act'; }
          }
          continue;
        }
        switch (e.ai) {
          case 'melee': this.aiMelee(e, dt, sp); break;
          case 'kamikaze': this.aiKamikaze(e, dt, sp); break;
          case 'ranged': this.aiRanged(e, dt, sp, false); break;
          case 'caster': this.aiRanged(e, dt, sp, true); break;
          case 'lantern': this.aiBomb(e, dt, sp); break;
          case 'illusion': this.aiIllusion(e, dt, sp); break;
          case 'ledger': this.aiLedger(e, dt); break;
        }
        if (D.FOES[e.type] && D.FOES[e.type].reflect) {
          e.stanceT -= dt;
          if (e.stanceT <= 0) {
            e.reflecting = !e.reflecting;
            e.stanceT = e.reflecting ? 2.2 : 2.8;
            if (e.reflecting) this.emit('mirrorOn', { x: e.x, y: e.y, id: e.id });
          }
        }
      }
    }

    /**
     * Hero body guard (sprite-based): a non-boss enemy may stand beside the hero only with
     * |dx| ≥ heroHalfW + enemyHalfW + 12 and its feet ≥ 18px above the hero's feet, otherwise its feet must stay
     * ≥ 30px above the hero's body centre — so no enemy sprite ever covers the hero's middle.
     */
    heroGuard(e) {
      const p = this.p, f = p.form;
      const hh = D.SPRITE_H.hero[f] || 172, hHalf = (hh * D.HERO_IDLE_ASPECT[f]) / 2;
      const eh = D.spriteH(e), eHalf = D.spriteW(e) / 2;
      const hFeet = p.y + hh * 0.3, hCenter = hFeet - hh * 0.5;
      return { gx: hHalf + eHalf + 12, sideFeet: hFeet - 18, topFeet: hCenter - 30, feetOff: eh * 0.35, eHalf, hCenter, hFeet };
    }
    /** Distance from the hero's body centre to the enemy's sprite rectangle (0 = overlapping). */
    rectToHeroCore(e) {
      const G = this.heroGuard(e), ef = e.y + G.feetOff, et = ef - D.spriteH(e);
      const cx = this.p.x, cy = G.hCenter;
      const ddx = Math.max(e.x - G.eHalf - cx, 0, cx - (e.x + G.eHalf)), ddy = Math.max(et - cy, 0, cy - ef);
      return Math.hypot(ddx, ddy);
    }
    /** true when the enemy's sprite would cover the hero's body (see heroGuard). */
    coversHero(e) {
      const G = this.heroGuard(e), dx = Math.abs(e.x - this.p.x), ef = e.y + G.feetOff;
      if (this.rectToHeroCore(e) < 28) return true; // sprite reaches into the hero's core (any direction)
      if (ef > G.hFeet + 40) return false; // behind / below the hero (handled by the behind-player rule)
      if (ef <= G.topFeet) return false;
      return !(dx >= G.gx && ef <= G.sideFeet);
    }

    moveToward(e, tx, ty, sp, dt) {
      const dx = tx - e.x, dy = ty - e.y;
      const l = Math.hypot(dx, dy);
      if (l < 0.5) return l;
      const k = Math.min(1, (sp * dt) / l);
      e.x += dx * k; e.y += dy * k;
      return l;
    }

    aiMelee(e, dt, sp) {
      const p = this.p;
      const F = D.FOES[e.type];
      const G = this.heroGuard(e);
      const stopY = G.topFeet - 4 - G.feetOff; // feet 34px above the hero's body centre
      const reach = Math.max(e.r + p.r + F.range + P.standOff, Math.hypot(26, p.y - stopY) + F.range * 0.5 + 8);
      const d = U.dist(e.x, e.y, p.x, p.y);
      if (e.state === 'windup') {
        e.windT -= dt;
        if (e.windT <= 0) {
          e.state = 'recover'; e.recT = 0.35;
          e.atkT = this.rng.range(1.0, 1.6);
          this.emit('enemyStrike', { x: e.x, y: e.y, id: e.id });
          if (d < reach + 12 && e.y + G.feetOff <= G.topFeet + 14) this.hurtPlayer(e.dmg, { src: e.type });
        }
        return;
      }
      if (e.state === 'recover') { e.recT -= dt; if (e.recT <= 0) e.state = 'act'; return; }
      e.atkT -= dt;
      const tx = U.clamp(p.x + e.side * 26, e.r, W - e.r);
      const ty = Math.min(stopY, p.y - (e.r + p.r + 4 + P.standOff));
      this.moveToward(e, tx, ty, sp, dt);
      if (d < reach && e.atkT <= 0 && e.y + G.feetOff <= G.topFeet + 8) { // strikes only from its stop above the hero (inside the tap arc)
        e.state = 'windup';
        e.windT = F.windup * (e.mut === 'rage' ? 0.75 : 1);
        this.emit('windup', { x: e.x, y: e.y, id: e.id, t: e.windT });
      }
    }

    aiKamikaze(e, dt, sp) {
      const p = this.p;
      const zig = Math.sin(e.t * 6 + e.side * 3) * 90;
      const dx = p.x - e.x, dy = p.y - e.y;
      const l = Math.hypot(dx, dy) || 1;
      e.x += ((dx / l) * sp + (-dy / l) * zig * 0.5) * dt;
      e.y += ((dy / l) * sp) * dt + Math.abs(zig) * 0.05 * dt;
      if (l < e.r + p.r + 3 || this.rectToHeroCore(e) < 26) { // detonates just before its sprite reaches the hero's core
        e.dead = true;
        this.emit('explode', { x: e.x, y: e.y, r: 40 });
        this.hurtPlayer(e.dmg, { src: e.type });
      }
    }

    aiRanged(e, dt, sp, caster) {
      const p = this.p;
      const F = D.FOES[e.type];
      const tx = U.clamp(p.x + e.side * 90, 30, W - 30);
      if (e.state === 'windup') {
        e.windT -= dt;
        if (e.windT <= 0) {
          e.state = 'act';
          e.atkT = F.fire * this.rng.range(0.85, 1.15);
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          if (caster) {
            this.shots.push({ kind: 'curse', x: e.x, y: e.y + 10, px: e.x, py: e.y, vx: Math.cos(ang) * F.shot, vy: Math.sin(ang) * F.shot, r: 10, dmg: e.dmg, life: 5, home: 1.4, src: e.type });
          } else {
            this.shots.push({ kind: 'archer', x: e.x, y: e.y + 12, px: e.x, py: e.y, vx: Math.cos(ang) * F.shot, vy: Math.sin(ang) * F.shot, r: 7, dmg: e.dmg, life: 4, src: e.type });
          }
          this.emit('enemyShoot', { x: e.x, y: e.y, kind: caster ? 'curse' : 'archer' });
        }
        return;
      }
      this.moveToward(e, tx, e.hoverY + Math.sin(e.t * 1.3) * 12, sp, dt);
      e.atkT -= dt;
      if (e.atkT <= 0 && e.y > 40) {
        e.state = 'windup'; e.windT = 0.5;
        this.emit('windup', { x: e.x, y: e.y, id: e.id, t: 0.5, ranged: true });
      }
    }

    aiBomb(e, dt, sp) {
      const p = this.p;
      this.moveToward(e, U.clamp(p.x + e.side * 40, 30, W - 30), U.clamp(p.y - 220, 260, 460), sp, dt);
      e.fuse -= dt;
      if (e.fuse <= 0) {
        e.dead = true;
        this.emit('bombBlast', { x: e.x, y: e.y });
        this.shake(18);
        this.hurtPlayer(this.p.maxHp * D.FOES.lantern.blast * (e.mut === 'rage' ? 1.5 : 1), { src: 'lantern', big: true });
      }
    }

    aiIllusion(e, dt, sp) {
      const p = this.p;
      e.atkT -= dt;
      this.moveToward(e, e.homeX + Math.sin(e.t * 1.2 + e.side * 4) * 30, e.hoverY, sp, dt);
      if (e.atkT <= 0) {
        e.atkT = this.rng.range(2.6, 3.6);
        this.fan(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), 3, 0.22, 200, e.dmg * 0.7, 'fox');
      }
    }

    aiLedger(e, dt) {
      e.y += Math.sin(e.t * 2) * 10 * dt;
    }

    fan(x, y, ang, n, spread, sp, dmg, kind) {
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * spread;
        this.shots.push({ kind: kind || 'fox', x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 9, dmg, life: 5, src: kind || 'fox' });
      }
      this.emit('enemyShoot', { x, y, kind: kind || 'fox' });
    }

    zone(z) {
      z.t = 0;
      this.zones.push(z);
      this.emit('telegraph', { kind: z.kind });
    }

    /* ------------------------------------------------------------ bosses */
    bossAI(e, dt, sp) {
      const p = this.p;
      const B = D.BOSSES[e.bossId];
      if (e.state === 'enter') {
        e.y += 220 * dt;
        if (e.y >= e.hoverY) { e.state = 'act'; this.emit('bossReady', { id: e.bossId }); }
        return;
      }
      const frac = e.hp / e.maxHp;
      // hp gates (shield / illusion / etc.)
      if (e.hpGates.length && frac <= e.hpGates[0]) {
        e.hpGates.shift();
        this.bossGate(e);
      }
      // regen while shielded (dokkaebi/imugi)
      if (e.shield > 0 && (e.bossId === 'dokkaebi' || e.bossId === 'imugi')) e.hp = Math.min(e.maxHp * (frac > 0.5 ? 0.67 : 0.34), e.hp + e.maxHp * 0.012 * dt);
      // drift
      const tx = U.clamp(p.x + Math.sin(e.t * 0.6) * 60, 70, W - 70);
      this.moveToward(e, tx, e.hoverY + Math.sin(e.t * 0.9) * 14, sp * 0.8, dt);
      e.patT -= dt; e.patT2 -= dt; e.patT3 -= dt;
      const enr = frac < 0.33 ? 0.75 : 1;
      switch (e.bossId) {
        case 'dokkaebi':
          if (e.patT <= 0) {
            e.patT = 3.9 * enr;
            this.zone({ kind: 'circle', x: p.x, y: p.y, r: 66, delay: 1.15, dmg: e.dmg, src: 'slam' });
            this.emit('bossAct', { id: e.bossId, act: 'slam' });
          }
          if (e.patT2 <= 0) {
            e.patT2 = 9 * enr;
            this.zone({ kind: 'hline', y: p.y, h: 56, delay: 1.25, dmg: e.dmg * 0.75, src: 'sweep' });
            this.emit('bossAct', { id: e.bossId, act: 'sweep' });
          }
          if (e.patT3 <= 0) {
            e.patT3 = 9;
            for (let i = 0; i < 3; i++) this.spawnEnemy('grunt', { x: e.x + (i - 1) * 50, y: e.y + 30, noMut: true });
            this.emit('bossAct', { id: e.bossId, act: 'summon' });
          }
          break;
        case 'gumiho': {
          const illus = this.enemies.some((o) => !o.dead && o.ai === 'illusion');
          e.dmgTakenMul = illus ? 0 : 1;
          if (e.patT <= 0) {
            e.patT = (illus ? 3.2 : 2.3) * enr;
            this.fan(e.x, e.y + 20, Math.atan2(p.y - e.y, p.x - e.x), frac < 0.5 ? 7 : 5, 0.2, 200, e.dmg * 0.62, 'fox');
          }
          if (e.patT2 <= 0) {
            e.patT2 = 6;
            e.hoverY = this.rng.range(D.LAYOUT.bossHoverY - 4, D.LAYOUT.bossHoverY + 22);
            e.x = U.clamp(e.x + this.rng.range(-120, 120), 70, W - 70);
            this.emit('bossAct', { id: e.bossId, act: 'blink' });
          }
          if (e.channel > 0) {
            e.channel -= dt;
            if (e.channelDmg >= e.maxHp * 0.07) { e.channel = 0; e.stun = 2; this.emit('channelBroken', { id: e.bossId }); }
            else if (e.channel <= 0) {
              this.emit('charm', {});
              this.hurtPlayer(e.dmg * 1.6, { src: 'charm', unblockable: true, big: true });
              p.tx = p.x; p.ty = p.y;
              p.stunT = 1.2;
            }
          } else if (e.patT3 <= 0 && frac < 0.6) {
            e.patT3 = 14;
            e.channel = 5; e.channelDmg = 0;
            this.emit('channel', { id: e.bossId, t: 5, need: e.maxHp * 0.07 });
          }
          break;
        }
        case 'bride': {
          if (e.sealOff > 0) { e.sealOff -= dt; if (e.sealOff <= 0) this.emit('resealed', {}); }
          const ledgers = this.enemies.filter((o) => !o.dead && o.ai === 'ledger');
          if (!ledgers.length && e.sealOff <= 0 && !e.ledgerSpawned) {
            e.ledgerSpawned = true;
            e.ledgerT = 2.5;
          }
          if (e.ledgerT > 0) {
            e.ledgerT -= dt;
            if (e.ledgerT <= 0) this.spawnLedgers(e);
          }
          if (e.ledgerUp && !ledgers.length) {
            e.ledgerUp = false; e.sealOff = 9; e.ledgerSpawned = false;
            this.emit('sealBroken', {});
          }
          if (e.patT <= 0) {
            e.patT = 3.4 * enr;
            this.zone({ kind: 'hline', y: p.y + this.rng.range(-20, 20), h: 56, delay: 1.0, dmg: e.dmg, src: 'scythe' });
            this.emit('bossAct', { id: e.bossId, act: 'scythe' });
          }
          if (e.patT2 <= 0) {
            e.patT2 = 2.6;
            for (let i = 0; i < 2; i++) {
              const a = Math.atan2(p.y - e.y, p.x - e.x) + (i ? 0.5 : -0.5);
              this.shots.push({ kind: 'soul', x: e.x, y: e.y, px: e.x, py: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 11, dmg: e.dmg * 0.6, life: 6, home: 1.2, src: 'soul' });
            }
          }
          e.stanceT -= dt;
          if (e.stanceT <= 0) {
            e.reflecting = !e.reflecting;
            e.stanceT = e.reflecting ? 2.6 : 8.5;
            if (e.reflecting) this.emit('mirrorOn', { x: e.x, y: e.y, id: e.id, boss: true });
          }
          break;
        }
        case 'imugi': {
          if (frac < 0.33 && !e.ascendStarted) {
            e.ascendStarted = true; e.ascend = 38;
            this.emit('ascendStart', { t: 38 });
          }
          if (e.ascend > 0) {
            e.ascend -= dt;
            if (e.ascend <= 0) {
              this.emit('ascended', {});
              this.hurtPlayer(9999, { src: 'ascend', unblockable: true, big: true });
            }
          }
          if (e.patT <= 0) {
            e.patT = 2.6 * enr;
            const n = 10;
            const off = e.t;
            for (let i = 0; i < n; i++) {
              const a = off + (i / n) * Math.PI * 2;
              this.shots.push({ kind: 'water', x: e.x, y: e.y, px: e.x, py: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 + 40, r: 9, dmg: e.dmg * 0.6, life: 6, src: 'water' });
            }
            this.emit('enemyShoot', { x: e.x, y: e.y, kind: 'water' });
          }
          if (e.patT2 <= 0) {
            e.patT2 = 5.2 * enr;
            const x1 = p.x;
            this.zone({ kind: 'vline', x: x1, w: 70, delay: 1.05, dmg: e.dmg, src: 'tail' });
            this.zone({ kind: 'vline', x: U.clamp(x1 + (this.rng() < 0.5 ? -150 : 150), 40, W - 40), w: 70, delay: 1.35, dmg: e.dmg, src: 'tail' });
            this.emit('bossAct', { id: e.bossId, act: 'tail' });
          }
          if (e.patT3 <= 0 && frac < 0.66) {
            e.patT3 = 10;
            for (let i = 0; i < 2; i++) this.spawnEnemy('crow', { x: 60 + i * 270, y: D.LAYOUT.spawnY0, noMut: true });
          }
          e.trail.unshift({ x: e.x, y: e.y });
          if (e.trail.length > 60) e.trail.length = 60;
          break;
        }
      }
      void B;
    }

    bossGate(e) {
      if (e.bossId === 'dokkaebi') {
        e.shield = 2; e.shieldMax = 2;
        this.emit('bossShield', { id: e.bossId, n: 2 });
      } else if (e.bossId === 'gumiho') {
        const n = 4;
        for (let i = 0; i < n; i++) {
          const hx = 50 + (i * (W - 100)) / (n - 1);
          const il = this.spawnEnemy('grunt', { x: hx, y: D.LAYOUT.spawnY0 + 20, noMut: true, child: true, hp: e.maxHp * 0.045, r: 30 });
          if (il) { il.ai = 'illusion'; il.type = 'illusion'; il.homeX = hx; il.hoverY = this.rng.range(D.LAYOUT.hoverY0, D.LAYOUT.hoverY1); il.dmg = e.dmg; il.elite = true; il.gold = 4; il.atkT = this.rng.range(1, 2.5); }
        }
        this.emit('bossAct', { id: e.bossId, act: 'illusion' });
      } else if (e.bossId === 'bride') {
        e.stanceT = 0.1;
      } else if (e.bossId === 'imugi') {
        if (!e.scaled) { e.scaled = true; e.shield = 3; e.shieldMax = 3; this.emit('bossShield', { id: e.bossId, n: 3 }); }
      }
    }

    spawnLedgers(e) {
      e.ledgerUp = true;
      for (let i = 0; i < 2; i++) {
        const l = this.spawnEnemy('grunt', { x: i ? W - 52 : 52, y: 320, noMut: true, child: true, hp: e.maxHp * 0.05, r: 20 });
        if (l) { l.ai = 'ledger'; l.type = 'ledger'; l.speed = 0; l.gold = 3; l.elite = true; }
      }
      this.emit('ledger', {});
    }

    /* ------------------------------------------------------------ projectiles & zones */
    updateShots(dt) {
      const p = this.p;
      const keep = [];
      for (const s of this.shots) {
        s.px = s.x; s.py = s.y;
        if (s.home && !p.dead) {
          const a = Math.atan2(p.y - s.y, p.x - s.x);
          const sp = Math.hypot(s.vx, s.vy);
          const cur = Math.atan2(s.vy, s.vx);
          const na = cur + U.clamp(U.angDiff(cur, a), -s.home * dt, s.home * dt);
          s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
        }
        const slow = this.buffs.water2 ? 0.75 : 1;
        s.x += s.vx * dt * slow; s.y += s.vy * dt * slow;
        s.life -= dt;
        if (U.dist(s.x, s.y, p.x, p.y) < s.r + p.r - 3) {
          if (p.invuln <= 0) { this.hurtPlayer(s.dmg, { src: s.src }); this.emit('shotHit', { x: s.x, y: s.y, kind: s.kind }); continue; }
        }
        if (s.life > 0 && s.x > -40 && s.x < W + 40 && s.y > -60 && s.y < H + 40) keep.push(s);
      }
      this.shots = keep;
    }

    updateBolts(dt) {
      const keep = [];
      for (const b of this.bolts) {
        b.px = b.x; b.py = b.y;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.life -= dt;
        for (const e of this.enemies) {
          if (e.dead || b.hit[e.id] || b.pierce <= 0) continue;
          const hitR = b.kind === 'wave' ? b.w / 2 + e.r : b.r + e.r;
          const hit = b.kind === 'wave' ? Math.abs(e.x - b.x) < hitR && Math.abs(e.y - b.y) < 24 + e.r : U.dist2(b.x, b.y, e.x, e.y) < hitR * hitR;
          if (hit) {
            b.hit[e.id] = 1; b.pierce--;
            this.dealDamage(e, b.dmg, { kind: b.kind === 'wave' ? 'wave' : 'bolt', kb: 30, breakShield: !!b.heavy, heavyLv: b.heavy ? 1 : 0 });
          }
        }
        if (b.life > 0 && b.pierce > 0 && b.y > -40 && b.x > -40 && b.x < W + 40) keep.push(b);
      }
      this.bolts = keep;
    }

    updateZones(dt) {
      const p = this.p;
      const keep = [];
      for (const z of this.zones) {
        z.t += dt;
        if (z.t >= z.delay) {
          let inside = false;
          if (z.kind === 'circle') inside = U.dist(p.x, p.y, z.x, z.y) < z.r + p.r * 0.5;
          else if (z.kind === 'hline') inside = Math.abs(p.y - z.y) < z.h / 2 + p.r * 0.4;
          else if (z.kind === 'vline') inside = Math.abs(p.x - z.x) < z.w / 2 + p.r * 0.4;
          if (inside) this.hurtPlayer(z.dmg, { src: z.src, big: true });
          this.emit('zoneBlast', { kind: z.kind, x: z.x, y: z.y, r: z.r, w: z.w, h: z.h });
          this.shake(8);
          continue;
        }
        keep.push(z);
      }
      this.zones = keep;
      const pk = [];
      for (const z of this.pzones) { z.t -= dt; if (z.t > 0) pk.push(z); }
      this.pzones = pk;
      if (this.p.stunT > 0) { this.p.stunT -= dt; this.p.tx = this.p.x; this.p.ty = this.p.y; }
    }

    updateSpirits(dt) {
      if (this.p.form !== 3 || !this.spirits.length) return;
      const p = this.p;
      const F = D.FORMS[3].spirits;
      const atk = this.atkNow();
      this.spirits.forEach((s, i) => {
        s.a += dt * 2.2;
        s.t -= dt;
        if (s.dash > 0) {
          s.dash -= dt;
          const k = Math.min(1, dt * 18);
          s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
          if (s.dash <= 0) {
            const t = this.enemies.find((e) => e.id === s.target && !e.dead);
            if (t) this.dealDamage(t, s.dmg || atk * 0.6, { kind: 'spirit', kb: 20 });
            this.emit('spiritHit', { x: s.x, y: s.y });
          }
          return;
        }
        const ox = p.x + Math.cos(s.a) * 42, oy = p.y - 34 + Math.sin(s.a) * 20;
        s.x += (ox - s.x) * Math.min(1, dt * 10);
        s.y += (oy - s.y) * Math.min(1, dt * 10);
        if (s.t <= 0) {
          s.t = F.interval;
          let best = null, bd = 1e9;
          for (const e of this.enemies) {
            if (e.dead) continue;
            const d = U.dist2(e.x, e.y, p.x, p.y);
            if (d < bd && d < 380 * 380) { bd = d; best = e; }
          }
          if (best) {
            this.bolts.push({ kind: 'spiritBolt', x: s.x, y: s.y, px: s.x, py: s.y, vx: (best.x - s.x) * 3.2, vy: (best.y - s.y) * 3.2,
              r: 8, dmg: atk * F.mult, life: 0.4, hit: {}, pierce: 1, form: 3 });
          }
        }
        void i;
      });
    }

    /* ------------------------------------------------------------ collisions & invariants */
    resolveCollisions() {
      const p = this.p;
      const list = this.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.dead) continue;
        // enemy-enemy separation
        for (let j = i + 1; j < list.length; j++) {
          const o = list[j];
          if (o.dead) continue;
          const dx = o.x - e.x, dy = o.y - e.y;
          let min = Math.max((e.r + o.r) * 0.85, e.boss || o.boss ? 0 : 46);
          const d2 = dx * dx + dy * dy;
          if (!e.boss && !o.boss && Math.abs((o.y + D.spriteH(o) * 0.35) - (e.y + D.spriteH(e) * 0.35)) < 24) { // side by side: body widths + 8px apart
            const need = (D.spriteW(e) + D.spriteW(o)) / 2 + 8;
            if (Math.abs(dx) < need) {
              const sx = dx >= 0 ? 1 : -1, push = (need - Math.abs(dx)) / 2;
              const we = e.boss ? 0 : 0.5, wo = 0.5;
              e.x -= sx * push * 2 * we; o.x += sx * push * 2 * wo;
              continue;
            }
          }
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 0.01;
            const push = (min - d) / 2;
            const nx = d > 0.02 ? dx / d : this.rng() - 0.5, ny = d > 0.02 ? dy / d : this.rng() - 0.5;
            const we = e.boss ? 0 : o.boss ? 1 : 0.5;
            const wo = o.boss ? 0 : e.boss ? 1 : 0.5;
            e.x -= nx * push * 2 * we; e.y -= ny * push * 2 * we;
            o.x += nx * push * 2 * wo; o.y += ny * push * 2 * wo;
          }
        }
        // enemy-player: never overlap; always resolve to the upper side
        if (!p.dead) {
          const dx = e.x - p.x, dy = e.y - p.y;
          const min = e.r + p.r + 2 + (e.boss ? 0 : P.standOff * 0.75);
          const d = Math.hypot(dx, dy);
          if (!e.boss && e.ai !== 'kamikaze' && this.coversHero(e)) { // sprite guard: step up above the body, or out to the side
            const G = this.heroGuard(e), ef = e.y + G.feetOff;
            const upY = G.topFeet - G.feetOff;
            const sideX = p.x + (dx >= 0 ? 1 : -1) * G.gx, sideX2 = p.x - (dx >= 0 ? 1 : -1) * G.gx;
            const lo = G.eHalf * 0.6, hi = W - G.eHalf * 0.6;
            // prefer stepping UP (stays inside the hero's tap arc); go to the side only when it cannot go higher
            let best = { x: e.x, y: upY, c: upY >= D.LAYOUT.enemyMinY - 10 ? 0 : 1e9 };
            if (best.c > 0) for (const sx of [sideX, sideX2]) {
              if (sx < lo || sx > hi) continue;
              const sy = Math.min(e.y, G.sideFeet - G.feetOff);
              const c = Math.abs(sx - e.x) + Math.abs(sy - e.y);
              if (c < best.c) best = { x: sx, y: sy, c };
            }
            void ef;
            e.x = best.x; e.y = best.y;
          } else if (d < min) {
            let nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : -1;
            if (ny > -0.35) { ny = -0.75; nx = nx === 0 ? (e.side >= 0 ? 0.66 : -0.66) : Math.sign(nx) * 0.66; }
            const l = Math.hypot(nx, ny);
            nx /= l; ny /= l;
            if (e.boss) {
              const B = D.heroBounds(p.form); p.x = U.clamp(e.x - nx * min, B.minX, B.maxX); p.y = U.clamp(e.y - ny * min, B.minY, B.maxY);
              p.tx = p.x; p.ty = p.y;
            } else {
              e.x = p.x + nx * min; e.y = p.y + ny * min;
            }
          }
        }
        // bounds: horizontal clamp once inside, floor clamp
        if (e.state !== 'enter') e.x = U.clamp(e.x, e.r * 0.6, W - e.r * 0.6);
        if (e.y > H - 70) e.y = H - 70;
        if (!e.boss && e.state !== 'enter' && e.y < D.LAYOUT.enemyMinY) e.y = Math.min(D.LAYOUT.enemyMinY, e.y + 240 * U.STEP);
        // behind-player rule: an enemy below the player for >0.9s re-enters from the top
        if (!e.boss && !p.dead && e.y > p.y + p.r + 6) {
          e.behindT += U.STEP;
          e.y -= 140 * U.STEP; // steer upward
          if (e.behindT > 0.9) {
            e.behindT = 0;
            const sp = this.spawnPoint(e.r, false);
            e.x = sp.x; e.y = sp.y; e.px = e.x; e.py = e.y; e.state = 'enter'; e.emerge = D.LAYOUT.emerge; e.sideIn = false;
            this.run.reentries++;
            this.emit('reenter', { id: e.id });
          }
        } else e.behindT = 0;
        // offscreen watchdog
        if (e.x < -60 || e.x > W + 60 || e.y < -120) {
          e.offT += U.STEP;
          if (e.offT > 3) { e.offT = 0; const sp = this.spawnPoint(e.r, false); e.x = sp.x; e.y = sp.y; e.px = e.x; e.py = e.y; e.state = 'enter'; e.emerge = D.LAYOUT.emerge; e.sideIn = false; this.run.reentries++; }
        } else e.offT = 0;
      }
    }

    checkNaN() {
      const p = this.p;
      let bad = false;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.x = W / 2; p.y = P.startY; p.tx = p.x; p.ty = p.y; bad = true; }
      if (!Number.isFinite(p.hp)) { p.hp = p.maxHp; bad = true; }
      for (const e of this.enemies) {
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) { e.x = W / 2; e.y = -40; e.kbx = e.kby = 0; bad = true; }
        if (!Number.isFinite(e.hp)) { e.hp = 1; bad = true; }
      }
      if (!Number.isFinite(this.gauge)) { this.gauge = 0; bad = true; }
      if (!Number.isFinite(this.gold)) { this.gold = 0; bad = true; }
      if (bad) this.run.nan++;
    }

    /** UI helper: progress hooks for HUD. */
    progress() {
      const s = this.stage;
      let nextAw = null;
      for (const a of D.AWAKEN_STAGES) if (a >= s) { nextAw = a; break; }
      const prevAw = D.AWAKEN_STAGES.filter((a) => a < s).pop() || 0;
      let awPct = 100;
      if (nextAw) awPct = Math.round(U.clamp(U.safeDiv(s - 1 - prevAw, nextAw - prevAw, 0), 0, 1) * 100);
      let nextBoss = null;
      for (const k in D.BOSS_STAGES) if (+k >= s) { nextBoss = +k; break; }
      return { awPct, nextAw, toBoss: nextBoss ? nextBoss - s : 0, nextBoss };
    }
  }

  function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const l2 = vx * vx + vy * vy;
    let t = l2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
    t = U.clamp(t, 0, 1);
    return U.dist(px, py, ax + vx * t, ay + vy * t);
  }

  OF.Sim = Sim;
  OF.segDist = segDist;
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ODDSFORGE — DOM UI: title, meta, codex, in-run choices, slot prompt, gamble, shop, pause, results.
   No alert/confirm/prompt: every confirmation is an in-page modal. */
(function (G) {
  'use strict';
  const OF = (G.OF = G.OF || {});
  const U = OF.U, D = OF.D, A = OF.Art;
  const UI = (OF.UI = { root: null, ov: null, top: null, cur: null, handlers: {}, imgCache: {} });

  const RELIC_GLYPH = { vajra: '杵', claw: '爪', ginseng: '蔘', haetae: '鱗', coins: '錢', bellcharm: '鈴', twin: '龍', stone: '石', hairpin: '簪',
    fan: '扇', fox: '珠', tree: '木', chilseong: '星', brazier: '爐', drum: '鼓', thread: '絲', club: '棒', moonjar: '壺', samjok: '烏',
    bloodpact: '血', brokencharm: '破', yeokrin: '逆', hungry: '餓', hellcoin: '冥' };
  UI.RELIC_GLYPH = RELIC_GLYPH;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  UI.init = function (root) {
    UI.root = root;
    UI.ov = root.querySelector('#ov');
    UI.top = root.querySelector('#topbtns');
    root.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-act]');
      if (!el || el.disabled || el.classList.contains('off')) return;
      ev.stopPropagation();
      const act = el.getAttribute('data-act');
      const arg = el.getAttribute('data-arg');
      OF.Audio.play('ui');
      const h = UI.handlers[act];
      if (h) h(arg, el);
    });
    root.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.panel,.btn,[data-act]')) ev.stopPropagation(); });
  };
  UI.on = (act, fn) => (UI.handlers[act] = fn);

  /** <img> URL for an asset key or canvas (cached). */
  UI.img = function (key, canvasFn) {
    if (UI.imgCache[key]) return UI.imgCache[key];
    let url = '';
    if (G.OF_ASSETS && G.OF_ASSETS[key]) url = G.OF_ASSETS[key];
    else if (canvasFn) { try { url = canvasFn().toDataURL('image/png'); } catch (e) { url = ''; } }
    return (UI.imgCache[key] = url);
  };
  function foeImg(type) { const F = D.FOES[type]; return UI.img('foe_0' + F.no, () => A.foe(type, null).img); }
  function bossImg(id) { return UI.img(A.BOSS_FILE[id], () => A.boss(id).img); }
  function symImg(id) { return UI.img(A.SYM_FILE[id], () => A.sym(id, 128)); }

  UI.show = function (name, html) {
    UI.cur = name;
    UI.ov.className = 'ov show scr-' + name;
    UI.ov.innerHTML = html;
    fitAll(UI.ov);
  };
  UI.hide = function () {
    UI.cur = null;
    UI.ov.className = 'ov';
    UI.ov.innerHTML = '';
  };
  UI.setTop = function (visible) { UI.top.style.display = visible ? 'flex' : 'none'; };

  /** auto-shrink single-line text marked .fit */
  function fitAll(root) {
    const els = root.querySelectorAll('.fit');
    els.forEach((el) => {
      let size = parseFloat(getComputedStyle(el).fontSize) || 14;
      let n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && size > 12 && n++ < 20) { size -= 1; el.style.fontSize = size + 'px'; }
    });
  }

  // grade scales the numbers in a relic's text (curse downsides stay as written)
  function gradeDesc(r, grade) {
    const m = (D.GRADES[grade | 0] || D.GRADES[0]).mult;
    if (m === 1) return r.desc;
    if (r.cursed && !(r.mod && Object.values(r.mod).some((v) => v > 0))) return r.desc; // curse with no upside: nothing scales
    let first = true;
    return r.desc.replace(/([+]?)(\d+(?:\.\d+)?)(%p|%)/g, (all, sign, num, unit) => {
      if (r.cursed && !first) return all; first = false;
      const v = +num * m; return sign + (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + unit;
    });
  }
  UI.gradeDesc = gradeDesc;
  function relicCard(id, extra, act, arg, cls, grade, i) {
    const r = D.RELIC_BY_ID[id], gr = grade === undefined ? -1 : grade | 0, G = D.GRADES[gr];
    const F = r.fam ? D.FAMILIES.find((q) => q.id === r.fam) : null;
    return '<button class="card relic ' + (r.cursed ? 'cursed ' : '') + (G ? 'g-' + G.id + ' flip ' : '') + (cls || '') + '" data-act="' + act + '" data-arg="' + arg + '"' + (G ? ' style="animation-delay:' + ((i | 0) * 0.08) + 's"' : '') + '>' +
      '<span class="seal">' + RELIC_GLYPH[id] + '</span>' +
      '<span class="cname fit">' + esc(r.name) + (r.cursed ? ' <em>저주</em>' : '') + '</span>' +
      (G || F ? '<span class="ctags">' + (G ? '<i class="grade">' + G.name + '·' + G.han + '</i>' : '') + (F ? '<i class="fam f-' + F.id + '">' + F.mark + '</i>' : '') + '</span>' : '') +
      '<span class="cdesc">' + esc(G ? gradeDesc(r, gr) : r.desc) + '</span>' + (extra || '') + '</button>';
  }

  /* ------------------------------------------------------------ title & meta */
  UI.title = function (meta) {
    const nu = OF.Meta.nextUnlock(meta);
    const best = meta.best.stage ? '최고 ' + meta.best.stage + '관문 · 최고 콤보 ' + meta.best.combo + (meta.clears ? ' · 토벌 ' + meta.clears + '회' : '') : '첫 출정을 기다린다';
    UI.show('title', '<div class="title-bottom">' +
      '<div class="tagline fit">운기를 모아 운명의 릴을 돌려라. 잭팟이 전투를 뒤집는다.</div>' +
      dailyCard(meta) +
      '<button class="btn big gold" data-act="start">출정하기</button>' +
      '<div class="row3"><button class="btn" data-act="meta">영혼 제단<small>' + meta.souls + ' 영혼</small></button>' +
      '<button class="btn" data-act="codex">도감</button><button class="btn" data-act="ach">업적</button></div>' +
      '<div class="best fit">' + esc(best) + '</div>' +
      (nu ? '<div class="unlock fit">다음 해금 · ' + esc(D.unlockNeedText(nu)) + ': ' + esc(nu.text) + '</div>' : '<div class="unlock fit">모든 해금 완료</div>') +
      '<div class="tiny"><button class="link" data-act="mute">' + (meta.mute ? '소리 켜기' : '소리 끄기') + '</button></div>' +
      '</div>');
  };

  /** Title: today's fate (contract + first-altar grade), done state after today's bonus clear. */
  function dailyCard(meta) {
    const key = OF.Meta.dailyKey(), d = OF.Meta.daily(key), st = OF.Meta.dailyState(meta, key);
    const C = D.CONTRACTS[d.contract], G = D.GRADES[d.grade], lv = Math.min(D.CONTRACT_MAX, ((meta.contractRank || {})[C.id] | 0) + 1);
    const md = (+key.slice(5, 7)) + '월 ' + (+key.slice(8, 10)) + '일';
    return '<button class="daily ' + (st.done ? 'done' : '') + '" data-act="daily">' +
      '<span class="dh"><b>오늘의 운명</b><i>' + md + '</i></span>' +
      '<span class="dl"><span class="dc c-' + C.id + '">' + C.mark + '</span><span class="dtx">' + esc(C.name) + ' Lv' + lv + ' · ' + esc(D.contractDesc(C, lv)) + '</span></span>' +
      '<span class="dl"><span class="dg g-' + G.id + '">' + G.han + '</span><span class="dtx">오늘의 유물: 첫 제단 ' + G.name + '(' + G.han + ') 등급</span></span>' +
      '<span class="dr">' + (st.done ? '완료 ✓ · 재도전 가능 (보상 없음)' : '클리어 시 영혼 ×1.3 (하루 1회)') + '</span></button>';
  }
  UI.dailyCard = dailyCard;

  UI.meta = function (meta) {
    let rows = '';
    for (const u of D.META_UPG) {
      const lv = meta.upg[u.id] || 0;
      const cost = OF.Meta.cost(meta, u.id);
      const max = lv >= u.max;
      let pips = '';
      for (let i = 0; i < u.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      rows += '<div class="upg"><div class="ul"><b class="fit">' + esc(u.name) + '</b><span>레벨당 ' + esc(u.unit) + '</span><div class="pips">' + pips + '</div></div>' +
        '<button class="btn sm ' + (max ? 'off' : meta.souls >= cost ? 'gold' : 'off') + '" data-act="buy" data-arg="' + u.id + '">' + (max ? '최대' : cost + ' 영혼') + '</button></div>';
    }
    UI.show('meta', '<div class="panel sized"><h2>영혼 제단</h2><div class="souls">보유 영혼 <b>' + meta.souls + '</b></div>' + rows +
      '<p class="hint">영혼은 판이 끝날 때 도달 관문·처치·보스·변이 처치로 얻는다.</p>' +
      '<button class="btn" data-act="back">돌아가기</button></div>');
  };

  UI.codex = function (meta, tab) {
    tab = tab || 'foe';
    let grid = '';
    if (tab === 'foe') {
      for (const k of D.FOE_ORDER) {
        const F = D.FOES[k], seen = meta.seenFoes[k];
        grid += '<div class="cx ' + (seen ? '' : 'unseen') + '"><img alt="" src="' + foeImg(k) + '"><b class="fit">' + (seen ? esc(F.name) : '???') + '</b>' +
          (seen ? '<span>' + esc(F.desc) + '</span>' : '<span>아직 만나지 못했다</span>') + '</div>';
      }
    } else if (tab === 'boss') {
      for (const k in D.BOSSES) {
        const B = D.BOSSES[k], seen = meta.seenBosses[k];
        grid += '<div class="cx wide ' + (seen ? '' : 'unseen') + '"><img alt="" src="' + bossImg(k) + '"><b class="fit">' + (seen ? esc(B.name) : '???') + '</b><span>' + (seen ? esc(B.desc) : B.no * 5 + '관문의 주인') + '</span></div>';
      }
    } else if (tab === 'mut') {
      for (const k in D.MUTATIONS) {
        const M = D.MUTATIONS[k], seen = meta.seenMuts[k];
        grid += '<div class="cx ' + (seen ? '' : 'unseen') + '"><div class="mutdot" style="--c:' + M.color + '">變</div><b class="fit">' + (seen ? esc(M.name) : '???') + '</b><span>' + (seen ? esc(M.desc) : '5% 확률로 나타난다') + '</span></div>';
      }
    } else {
      for (const r of D.RELICS) {
        const seen = meta.seenRelics[r.id];
        grid += '<div class="cx ' + (seen ? '' : 'unseen') + (r.cursed ? ' cursed' : '') + '"><div class="seal big">' + (seen ? RELIC_GLYPH[r.id] : '?') + '</div><b class="fit">' + (seen ? esc(r.name) : '???') + '</b><span>' + (seen ? esc(r.desc) : '미발견') + '</span></div>';
      }
    }
    const tabs = [['foe', '적'], ['boss', '보스'], ['mut', '변이'], ['relic', '유물']].map((t) => '<button class="tab ' + (t[0] === tab ? 'on' : '') + '" data-act="codexTab" data-arg="' + t[0] + '">' + t[1] + '</button>').join('');
    UI.show('codex', '<div class="panel full"><h2>도감</h2><div class="tabs">' + tabs + '</div><div class="grid">' + grid + '</div><button class="btn" data-act="back">돌아가기</button></div>');
  };

  UI.ach = function (meta) {
    let rows = '';
    for (const a of D.ACHIEVEMENTS) rows += '<div class="achrow ' + (meta.ach[a.id] ? 'got' : '') + '"><span class="seal">' + (meta.ach[a.id] ? '得' : '空') + '</span><div><b>' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div></div>';
    UI.show('ach', '<div class="panel full"><h2>업적</h2>' + rows + '<button class="btn" data-act="back">돌아가기</button></div>');
  };

  /* ------------------------------------------------------------ in-run */
  UI.slotPrompt = function (sim, ev) {
    const S = OF.Slot.symbol(ev.sym);
    const hpOk = sim.p.hp > ev.hpCost;
    const goldOk = sim.gold >= ev.goldCost;
    // lives inside the bottom reel sheet (under the canvas reels), so the battlefield stays visible
    UI.show('prompt', '<div class="panel prompt">' +
      '<div class="pline fit"><b>' + esc(S.name) + '×2</b> 받기: ' + esc(S.two) + '</div>' +
      '<div class="pline odds fit">재도전 적중 <b>' + Math.round(ev.chance * 100) + '%</b> → ' + esc(S.name) + '×3 잭팟 · 남은 기회 ' + ev.left + '</div>' +
      '<div class="row3">' +
      '<button class="btn" data-act="slot" data-arg="accept">받기</button>' +
      '<button class="btn red ' + (hpOk ? '' : 'off') + '" data-act="slot" data-arg="hp">재도전<small>체력 -' + ev.hpCost + '</small></button>' +
      '<button class="btn gold ' + (goldOk ? '' : 'off') + '" data-act="slot" data-arg="gold">재도전<small>골드 -' + ev.goldCost + '</small></button>' +
      '</div><div class="timer"><i style="animation-duration:' + D.SLOT.promptTimeout + 's"></i></div></div>');
  };

  UI.path = function (sim) {
    const c = sim.choice;
    UI.show('path', '<div class="panel mid"><h2>갈림길</h2><div class="sub fit">다음: 제 ' + c.next + ' 관문 — ' + esc(c.preview) + '</div><div class="cards2">' +
      '<button class="card path safe" data-act="path" data-arg="0"><span class="seal">安</span><span class="cname">안전한 길</span><span class="cdesc">체력 30% 회복<br>(현재 ' + Math.ceil(sim.p.hp) + '/' + sim.p.maxHp + ')</span></button>' +
      '<button class="card path risky" data-act="path" data-arg="1"><span class="seal">危</span><span class="cname">위험한 길</span><span class="cdesc">적 체력·공격 +40%<br>골드 2배 · 클리어 시<br>유물 3택1 확정</span></button>' +
      '</div></div>');
  };

  UI.relic = function (sim) {
    const c = sim.choice;
    UI.show('relic', '<div class="panel mid"><h2>유물 제단</h2><div class="sub">하나를 고른다 — 이번엔 무엇이 나올까</div><div class="cards3">' +
      c.options.map((id, i) => relicCard(id, '', 'relic', i, '', (c.grades || [])[i] | 0, i)).join('') + '</div>' +
      '<button class="btn sm" data-act="relic" data-arg="-1">지나친다 (+15 골드)</button></div>');
  };

  /* ---- gamble den: the dealer dokkaebi sits behind a table with five dice; the result is pinned beside him */
  const PIPS = { 1: [[16, 16]], 2: [[9, 9], [23, 23]], 3: [[9, 9], [16, 16], [23, 23]], 4: [[9, 9], [23, 9], [9, 23], [23, 23]],
    5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]], 6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]] };
  function die(v, i, red) {
    let c = '';
    for (const [x, y] of PIPS[v]) c += '<circle cx="' + x + '" cy="' + y + '" r="3.1" fill="' + (red && v === 1 ? '#C2263B' : '#1a1206') + '"/>';
    return '<svg class="die d' + i + '" viewBox="0 0 32 32"><rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#F2E8D5" stroke="#8a6a18" stroke-width="2"/>' + c + '</svg>';
  }
  function dealerStage(sim, r) {
    const url = UI.img('npc_dealer');
    // dice faces: idle → a fixed spread; result → five of a kind on a win, a bust spread on a loss
    const faces = !r ? [3, 5, 1, 6, 2] : r.win ? (r.mult >= 3 ? [6, 6, 6, 6, 6] : [5, 5, 5, 5, 2]) : [1, 2, 1, 3, 1];
    const dice = faces.map((v, i) => die(v, i, !!r && !r.win)).join('');
    const who = url ? '<img class="dealer" src="' + url + '" alt="딜러 도깨비">' : '<div class="dealer seal">賭</div>';
    let res = '';
    if (r) {
      res = '<div class="gbubble ' + (r.win ? 'win' : 'lose') + '"><div class="coin3d ' + (r.win ? 'win' : 'lose') + '"><span>' + (r.win ? '吉' : '凶') + '</span></div>' +
        '<div class="gres ' + (r.win ? 'win' : 'lose') + '">' + (r.win ? r.mult + '배 적중!' : '전멸…') + '</div>' +
        '<div class="gamt">' + (r.win ? '+' + (r.payout - r.stake) : '-' + r.stake) + ' 골드</div>' +
        '<div class="gsay">' + (r.win ? '"흥, 운이 좋군."' : '"판돈은 내 것이다!"') + '</div></div>';
    }
    return '<div class="dstage' + (r ? ' res' : '') + (r ? ' rolled' : '') + '">' + who + '<div class="dtable">' + dice + '</div>' + res + '</div>';
  }
  /** 운명의 계약: 3 cards (reused relic seals), 6s timer → first card auto. */
  UI.contract = function (sim) {
    const ch = sim.choice || {}, auto = ch.auto | 0;
    const opts = (ch.options || D.CONTRACTS.map((q) => q.id)).map((id) => D.CONTRACTS.find((q) => q.id === id));
    const cards = opts.map((C, i) => {
      const n = (sim.contracts && sim.contracts[C.id]) || 0;
      const r = sim.contractRank(C.id), lv = Math.min(D.CONTRACT_MAX, r + 1);
      const tag = r >= D.CONTRACT_MAX ? '<i class="rk max">최대</i>' : r > 0 ? '<i class="rk up">승급 Lv' + r + '→' + lv + '</i>' : '<i class="rk new">첫 계약</i>';
      return '<button class="card relic contract c-' + C.id + '" data-act="contract" data-arg="' + i + '">' +
        '<span class="seal">' + (RELIC_GLYPH[C.icon] || C.mark) + '</span><span class="cmark">' + C.mark + ' <b class="lv">Lv' + lv + '</b></span>' +
        '<span class="cname fit">' + esc(C.name) + '</span><span class="cdesc">' + esc(D.contractDesc(C, lv)) + ' ' + tag + (n ? '<br><em>누적 ×' + (n + 1) + '</em>' : '') + '</span>' +
        '<span class="pips">' + [1, 2, 3].map((k) => '<i class="' + (k <= lv ? 'on' : '') + (k === lv && r < lv ? ' nx' : '') + '"></i>').join('') + '</span>' +
        (i === auto ? '<span class="auto">자동</span>' : '') + '</button>';
    }).join('');
    UI.show('contract', '<div class="panel mid contractp"><h2>' + (sim.daily ? '오늘의 운명' : '운명의 계약') + '</h2><div class="sub">' + (sim.daily ? '오늘의 계약은 정해져 있다 — 같은 날엔 모두 같은 운명.' : '출정 전, 한 장을 골라 운명을 벼려라.') + '</div>' +
      '<div class="cards3">' + cards + '</div><div class="timer"><i style="animation-duration:' + D.CONTRACT_TIME + 's"></i></div></div>');
  };

  UI.gamble = function (sim, stake) {
    stake = stake || 1;
    const c = sim.choice;
    const amt = Math.floor(sim.gold * stake);
    if (c.result) {
      UI.show('gamble', '<div class="panel mid gamble"><h2>도박장</h2>' + dealerStage(sim, c.result) +
        '<div class="sub">보유 골드 ' + sim.gold + '</div>' +
        '<button class="btn gold" data-act="gambleLeave">유물 상점으로</button></div>');
      return;
    }
    UI.show('gamble', '<div class="panel mid gamble"><h2>도박장</h2>' + dealerStage(sim, null) +
      '<div class="sub">보스의 전리품을 걸어라. 지면 건 골드는 사라진다.</div>' +
      '<div class="goldbig">보유 <b>' + sim.gold + '</b> 골드</div>' +
      '<div class="tabs"><button class="tab ' + (stake < 1 ? 'on' : '') + '" data-act="stake" data-arg="0.5">절반 걸기</button><button class="tab ' + (stake >= 1 ? 'on' : '') + '" data-act="stake" data-arg="1">전부 걸기</button></div>' +
      '<div class="cards2">' +
      '<button class="card bet" data-act="bet" data-arg="2"><span class="cname">2배</span><span class="cdesc">승률 55%<br>' + amt + ' → ' + amt * 2 + '</span></button>' +
      '<button class="card bet hot" data-act="bet" data-arg="3"><span class="cname">3배</span><span class="cdesc">승률 33%<br>' + amt + ' → ' + amt * 3 + '</span></button>' +
      '</div><button class="btn sm" data-act="gambleLeave">걸지 않고 떠난다</button></div>');
  };

  UI.shop = function (sim) {
    const items = sim.choice.items.map((it, i) => {
      if (it.kind === 'relic') return relicCard(it.id, '<span class="price ' + (sim.gold >= it.price ? '' : 'no') + '">' + it.price + ' 골드</span>', 'shop', i, it.sold ? 'sold' : sim.gold >= it.price ? '' : 'poor', it.grade | 0, i);
      if (it.kind === 'heal') return '<button class="card relic ' + (it.sold ? 'sold' : sim.gold >= it.price ? '' : 'poor') + '" data-act="shop" data-arg="' + i + '"><span class="seal">藥</span><span class="cname">약초 꾸러미</span><span class="cdesc">체력 40% 회복</span><span class="price">' + it.price + ' 골드</span></button>';
      return '<button class="card relic cursed ' + (it.sold ? 'sold' : '') + '" data-act="shop" data-arg="' + i + '"><span class="seal">血</span><span class="cname">피의 거래</span><span class="cdesc">최대 체력 -15% → 공격력 +20%</span><span class="price">체력으로 지불</span></button>';
    }).join('');
    UI.show('shop', '<div class="panel full"><h2>유물 상점</h2><div class="goldbig">보유 <b>' + sim.gold + '</b> 골드 · 체력 ' + Math.ceil(sim.p.hp) + '/' + sim.p.maxHp + '</div><div class="cards3 wrap">' + items + '</div>' +
      '<button class="btn gold" data-act="shopLeave">다음 관문으로</button></div>');
  };

  UI.pause = function (meta) {
    UI.show('pause', '<div class="panel mid"><h2>잠시 멈춤</h2>' +
      '<button class="btn gold" data-act="resume">계속하기</button>' +
      '<button class="btn" data-act="mute">' + (meta.mute ? '소리 켜기' : '소리 끄기') + '</button>' +
      '<button class="btn" data-act="controls">조작 안내</button>' +
      '<button class="btn" data-act="motion">' + (OF.Render.reduced ? '화면 흔들림 켜기' : '화면 흔들림 끄기') + '</button>' +
      '<button class="btn" data-act="vibe">' + (OF.Render.vibe ? '진동 끄기' : '진동 켜기') + '</button>' +
      '<button class="btn red" data-act="giveupAsk">포기하기</button></div>');
  };
  /** Pause → '조작 안내': the full control sheet (the in-field hint fades after 8s / once each input is used). */
  UI.controls = function () {
    const rows = [['탭', '베기 · 연타하면 콤보'], ['길게 눌렀다 떼기', '강타 · 결계(방패) 파쇄'], ['드래그', '이동'], ['빠르게 쓸기', '회피 (잠깐 무적)'], ['두 손가락 탭 / 必殺', '필살기 (게이지 가득)']];
    UI.show('pause', '<div class="panel mid"><h2>조작 안내</h2><div class="ctl">' +
      rows.map((r) => '<div class="crow"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>').join('') +
      '</div><button class="btn" data-act="pauseBack">돌아가기</button></div>');
  };
  UI.confirmGiveup = function () {
    UI.show('confirm', '<div class="panel mid"><h2>정말 포기할까?</h2><div class="sub">지금까지의 기록으로 영혼을 받는다.</div>' +
      '<div class="row2"><button class="btn" data-act="pauseBack">아니오</button><button class="btn red" data-act="giveup">포기</button></div></div>');
  };

  UI.results = function (sim, res, meta) {
    const r = sim.result;
    const won = r.cleared;
    const f = D.FORMS[r.form];
    const nu = OF.Meta.nextUnlock(meta);
    const unl = res.newUnlocks.map((u) => '<li class="new">해금! ' + esc(u.text) + '</li>').join('');
    const ach = res.newAch.map((id) => '<li class="new">업적: ' + esc((D.ACHIEVEMENTS.find((a) => a.id === id) || {}).name) + '</li>').join('');
    const rec = res.records.map((s) => '<li class="rec">신기록: ' + esc(s) + '</li>').join('');
    UI.show('results', '<div class="panel full results ' + (won ? 'won' : 'lost') + '">' +
      '<h2>' + (won ? '이무기 토벌!' : '쓰러졌다') + '</h2>' +
      '<div class="rhero"><img alt="" src="' + (r.form > 0 ? UI.img('hero_' + r.form, () => A.portrait(r.form, 200)) : UI.img('por0', () => A.portrait(0, 200))) + '"><div><b>' + esc(f.name) + '</b><span>' + (won ? '20관문 완주' : '제 ' + r.stage + ' 관문에서') + ' · ' + U.fmtTime(r.time) + '</span></div></div>' +
      '<div class="stats">' +
      stat('처치', r.kills) + stat('최고 콤보', r.maxCombo) + stat('잭팟', r.jackpots + '/' + r.spins) + stat('변이 처치', r.mutKills) + stat('보스', r.bossKills + '/4') + stat('유물', r.relics.length) +
      '</div>' +
      '<div class="soulgain">영혼 <b data-count="' + res.souls + '">0</b> 획득 <small>(보유 ' + meta.souls + ')</small></div>' +
      (r.contract ? '<div class="cline">이번 판 계약: <b>' + esc(r.contract.mark) + (r.contract.up ? ' → Lv' + r.contract.lv + '</b> <em>승급</em>' : ' Lv' + r.contract.lv + '</b>' + (r.contract.from >= D.CONTRACT_MAX ? ' <em>최대</em>' : '')) + '</div>' : '') +
      (res.daily ? '<div class="dline ' + (res.daily.bonus ? 'win' : '') + '">' + (res.daily.bonus ? '오늘의 운명 클리어! 영혼 ×1.3 <b>(+' + res.daily.bonus + ')</b>' : res.daily.already ? '오늘의 운명 · 이미 완료 (보상 없음)' : '오늘의 운명 · 클리어 시 영혼 ×1.3') + '</div>' : '') +
      '<ul class="news">' + rec + unl + ach + '</ul>' +
      (nu ? '<div class="unlock fit">다음 판에 해금 · ' + esc(D.unlockNeedText(nu)) + ': ' + esc(nu.text) + '</div>' : '<div class="unlock">모든 해금 완료 — 이제 최단 토벌에 도전하라</div>') +
      primaryBtn(meta) +
      '<div class="row2"><button class="btn" data-act="meta">영혼 제단</button><button class="btn" data-act="start" data-arg="again">' + (r.daily ? '운명 재도전' : '한 판 더') + '</button></div>' +
      '<button class="lnk" data-act="toTitle">타이틀로</button></div>');
    const el = UI.ov.querySelector('[data-count]');
    if (el) {
      const target = res.souls; let v = 0;
      const step = () => { v = Math.min(target, v + Math.max(1, Math.ceil(target / 30))); el.textContent = v; if (v < target && UI.cur === 'results') requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  };
  /** Results primary: buy the cheapest upgrade and go again in one tap; greyed (→ altar) when short of souls. */
  function primaryBtn(meta) {
    const c = OF.Meta.cheapest(meta);
    if (!c) return '<button class="btn big gold" data-act="start">한 판 더</button>';
    if (c.affordable) return '<button class="btn big gold up2" data-act="upgradeGo" data-arg="' + c.id + '"><span class="fit">강화하고 한 판 더 <b>(' + c.cost + '영혼)</b></span><small>' + esc(c.name) + ' Lv' + c.lv + '→' + (c.lv + 1) + ' · ' + esc(c.unit) + '</small></button>';
    return '<button class="btn big gold up2 dim" data-act="meta"><span class="fit">강화하고 한 판 더 <b>(' + c.cost + '영혼)</b></span><small>' + c.short + '영혼 더 필요 · 누르면 영혼 제단</small></button>';
  }
  UI.primaryBtn = primaryBtn;
  function stat(k, v) { return '<div class="st"><span>' + k + '</span><b>' + v + '</b></div>'; }
})(typeof globalThis !== 'undefined' ? globalThis : window);

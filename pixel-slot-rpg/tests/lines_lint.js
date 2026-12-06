// R24 line lint: every bank of the registry (SIT) against the rules, and every key the code speaks with against the banks.
//   L1 20..31 lines · L2 fits its limit filled with the longest values · L3 every line carries its declared tokens
//   L4 no duplicate in a bank · L5 no latin · L6 every key in the code (literal or a dynamic prefix expanded from the game's own
//   tables) has its bank (replaces r22 B2) · L7 particles after name / class / grade tokens · L8 since ≥ 24: digits only through tokens
// R28: campSay / voxLater are scanned too; {m} is measured with the longest of every name table it can carry (nemesis, slot,
//   set, skill, class2, unlock short name); a bank may widen a token (vx, e.g. souls printed by fmt: '999.9만')
// Usage: node tests/lines_lint.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const results = [];
const ok = (n, pass, info) => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + n + '  — ' + (info || '')); };

// ---- the code scan (static): literal keys and dynamic prefixes of every compSay / lifeSay / sayKey / lnPick call
const SRC = path.resolve(__dirname, '..', 'src', 'js');
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
const code = {}; for (const f of files) code[f] = fs.readFileSync(path.join(SRC, f), 'utf8');
function firstArg(s, i) {   // s[i] is just after '('
  let d = 0, q = '', j = i;
  for (; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === q && s[j - 1] !== '\\') q = ''; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') { if (d === 0) break; d--; }
    else if (c === ',' && d === 0) break;
  }
  return s.slice(i, j);
}
const lits = new Set(), prefixes = {}, where = {};
// a cooldown key whose text was drawn just before (lnPick literal on the line above): not a bank
const NOT_BANK = { scout: '04k_party: the text is lnPick(scout_fork | scout_boss), the key only times the line' };
for (const f of files) {
  const s = code[f];
  if (f === '04r_lines.js') continue;   // the engine's own definitions
  const re = /\b(compSay|lifeSay|sayKey|lnPick|campSay|voxLater)\(/g; let m;
  while ((m = re.exec(s))) {
    if (/function\s+$/.test(s.slice(Math.max(0, m.index - 9), m.index))) continue;
    const a0 = firstArg(s, m.index + m[0].length), a = a0.trim();
    // the second argument: { L: 'bank' } or a text drawn elsewhere -> the first is only the line's cooldown key
    const b = m[1] === 'lnPick' || m[1] === 'campSay' || m[1] === 'voxLater' ? '' : firstArg(s, m.index + m[0].length + a0.length + 1).trim();
    if (/\bL\s*:/.test(b) || /^[A-Za-z_.]+$/.test(b) && !/^(null|undefined|v|t)$/.test(b)) continue;
    // in a ternary only the results are keys (not the literal in the condition)
    const L = (a.indexOf('?') >= 0 ? a.slice(a.indexOf('?')) : a).match(/'([a-z0-9_]+)'/g) || [];
    if (/\+/.test(a)) { for (const x of L) { const p = x.slice(1, -1); prefixes[p] = (prefixes[p] || []).concat(f); } }
    else for (const x of L) { lits.add(x.slice(1, -1)); where[x.slice(1, -1)] = f; }
  }
  const reL = /\bL:\s*('([a-z0-9_]+)'(\s*\+)?)|briefK\s*=\s*[^;]*|k:\s*'(foe_)'\s*\+/g;
  while ((m = reL.exec(s))) {
    if (m[2] && !m[3]) { lits.add(m[2]); where[m[2]] = f; }
    else if (m[2]) prefixes[m[2]] = (prefixes[m[2]] || []).concat(f);
    else if (m[4]) { if (f === '04s_life.js') prefixes.foe_ = (prefixes.foe_ || []).concat(f); }
    else for (const x of (m[0].match(/'([a-z0-9_]+)'\s*\+/g) || [])) { const p = x.match(/'([a-z0-9_]+)'/)[1]; prefixes[p] = (prefixes[p] || []).concat(f); }
  }
}
const all = (re, s) => { const r = []; let m; while ((m = re.exec(s))) r.push(m[1]); return r; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.__ff && window.__ff.META);
  await page.evaluate(() => { localStorage.clear(); window.__ff.reloadMeta(); });
  const T = (c) => page.evaluate((c) => window.__ff.tune(c), c);

  // the game's own tables (and what a world really holds) for the dynamic prefixes
  const tab = await T(`(function(){
    const kinds = {}, zones = {}, props = {};
    for (let i = 0; i < 40; i++) { worldReset(); for (const r of RT.rooms) { if (r.kind === 'zone') zones[r.zone] = 1; else kinds[r.kind] = 1; } for (const p of RPROPS) props[p.k === 'skull' ? 'bones' : p.k] = 1; }
    return { ev: Object.keys(BRAIN_LINES), plan: Object.keys(PLANS), sec: SECRETS.map(s => s.id), fun: FUN_KEYS.slice(), kinds: Object.keys(kinds), zones: Object.keys(zones), props: Object.keys(props),
      foe: ETYPES_ALL(), grades: GRADES.map(g => g.n), classes: Object.keys(CLASSES).map(k => CLASSES[k].title), nemPre: NEM_PRE.slice(), nemCore: NEM_CORE.slice(), dirs: DIRW.slice(),
      cls2: CLS2_IDS.slice(), skFam: SK_FAMS.slice(), sets: GSETS.map((s, i) => i), grIdx: GRADES.map((g, i) => i).filter(i => i >= 2),
      mNames: [].concat(GSLOTS.map(s => s.n), GSETS.map(s => s.n), Object.keys(SKILLS).map(k => SKILLS[k].n), CLS2_IDS.map(k => CLS2_BY[k].n), UNLOCKS.map(unlShort)) };
    function ETYPES_ALL() { return ET.filter(d => !d.elite && !d.boss).map(d => d.id); }
  })()`);
  const EXP = {
    ev_: tab.ev,
    plan_: tab.plan,
    learn_: all(/\bsay\('(\w+)'/g, code['04o_mind.js']),
    bond: all(/\(MS\.bond \| 0\) === (\d+)/g, code['04o_mind.js']),
    sec_: tab.sec,
    fun_: tab.fun,
    torch_: all(/torchRes = '(\w+)'/g, code['04h_world.js']),
    prop_: [...new Set(tab.props.concat(all(/lifeProp\('(\w+)'\)/g, code['04q_props.js'])))].filter(k => /^(pot|crate|barrel|bones|candle|web|puddle)$/.test(k) || all(/lifeProp\('(\w+)'\)/g, code['04q_props.js']).indexOf(k) >= 0),
    brief_: tab.kinds.concat(tab.zones),
    foe_: tab.foe,
    scout: [],
    // prefixes the plan reserves for later rounds: listed so a new call site is caught the day it appears
    // R28
    gdrop_: tab.grIdx, gset2_: tab.sets, gset4_: tab.sets, skf_: tab.skFam, cls2_: tab.cls2,
    camp_: ['unlock', 'reward', 'gear', 'away', 'lose', 'win', 'quest', 'hello'], res_: ['newrec', 'nem', 'loot', 'extract', 'boss', 'elite', 'ranged', 'mob'], decide_: ['low', 'high'],
    core_: [], aura_: [], myth_: [], combo_: [], relic_: [], syn_: [], quest_: [], daily_: [], hidden_: [], nemt_: [], classup_: [], triple_: [], descend_: [], summon_: [],
  };
  const LN = await T('LN');
  const SIT = await T('SIT');
  const keys = Object.keys(SIT);

  // ---- L1 20..31 lines (and the registry holds every bank)
  const l1 = keys.filter(k => !(LN[k] && LN[k].length >= 20 && LN[k].length <= 31));
  const unreg = Object.keys(LN).filter(k => !SIT[k]);
  ok('L1 every bank (' + keys.length + ', ' + keys.reduce((a, k) => a + LN[k].length, 0) + ' lines) has 20..31 lines and is in the registry', !l1.length && !unreg.length, JSON.stringify({ l1, unreg }));

  // ---- L2 the limit with the longest values (24, barks 12)
  const longest = (A) => A.reduce((a, b) => (b.length > a.length ? b : a), '');
  const nemM = longest(tab.nemPre) + ' ' + longest(tab.nemCore), othM = longest(tab.mNames);
  const V = { p: '100', n: '9999', f: '12', s: '99', g: longest(tab.grades), c: longest(tab.classes), m: othM.length > nemM.length ? othM : nemM, d: longest(tab.dirs) };
  const fill = await page.evaluate(({ LN, V, SIT }) => { const f = window.__ff.tune('lnFill'); const o = {}; for (const k in LN) { const W = Object.assign({}, V, (SIT[k] && SIT[k].vx) || {}); o[k] = LN[k].map(s => f(s, W)); } return o; }, { LN, V, SIT });
  const l2 = []; for (const k of keys) fill[k].forEach((s, i) => { if (s.length > SIT[k].lim) l2.push(k + ':' + s + '(' + s.length + '/' + SIT[k].lim + ')'); });
  ok('L2 every line fits its limit filled with the longest values ' + JSON.stringify(V) + ' (longest other {m}: ' + othM + ')', !l2.length, JSON.stringify(l2.slice(0, 8)) + (l2.length > 8 ? ' +' + (l2.length - 8) : ''));

  // ---- L3 declared tokens in every line
  const l3 = []; for (const k of keys) for (const t of SIT[k].tok || []) LN[k].forEach(s => { if (s.indexOf(t) < 0) l3.push(k + ':' + s); });
  ok('L3 every line carries its bank\'s declared tokens', !l3.length, JSON.stringify(l3.slice(0, 8)));

  // ---- L4 duplicates
  const l4 = keys.filter(k => new Set(LN[k]).size !== LN[k].length);
  ok('L4 no duplicate line in any bank', !l4.length, JSON.stringify(l4));

  // ---- L5 latin
  const l5 = []; for (const k of keys) LN[k].forEach(s => { if (/[A-Za-z]/.test(s.replace(/\{[a-z]\}/g, ''))) l5.push(k + ':' + s); });
  ok('L5 no latin letters in any line', !l5.length, JSON.stringify(l5.slice(0, 8)));

  // ---- L6 every key the code speaks with has its bank; every dynamic prefix expands (from the game's tables) to banks
  const miss = [...lits].filter(k => !LN[k] && !NOT_BANK[k]).map(k => k + '@' + where[k]);
  const unknownPre = Object.keys(prefixes).filter(p => !EXP[p]);
  const missDyn = []; let dynN = 0;
  for (const p in prefixes) for (const v of EXP[p] || []) { dynN++; if (!LN[p + v]) missDyn.push(p + v); }
  ok('L6 code scan: ' + lits.size + ' literal keys and ' + Object.keys(prefixes).length + ' dynamic prefixes (' + dynN + ' keys) — every one has its bank',
    !miss.length && !unknownPre.length && !missDyn.length && dynN > 40, JSON.stringify({ miss, unknownPre, missDyn, prefixes: Object.keys(prefixes) }));

  // ---- L7 particles after a name / class / grade token: 받침 → 이/을/은/과/으로, none → 가/를/는/와/로
  const l7 = await page.evaluate(({ LN }) => {
    const F = window.__ff, f = F.tune('lnFill'), bat = F.tune('lnBatchim'), J = F.tune('LN_JOSA'), bad = []; let n = 0;
    const S = { c: ['수호자', '검성'], m: ['서리 무르크', '잿불 그락'], g: ['전설', '신화'] };
    for (const k in LN) for (const s of LN[k]) {
      const re = /\{([cmg])\}(이니까|이래|이다|이야|이구나|이네|이냐|이지|으로|이|가|을|를|은|는|과|와|니까|래|다|야|구나|네|냐|지|로)/g; let m;
      while ((m = re.exec(s))) {
        for (const w of S[m[1]]) {
          n++;
          const out = f(s, { [m[1]]: w }); const b = bat(w);
          let want = '';
          for (const P of J) if (P[0] === m[2] || P[1] === m[2]) { want = P[0] === '으로' ? (b === 0 || b === 8 ? '로' : '으로') : (b ? P[0] : P[1]); break; }
          if (want && out.indexOf(w + want) < 0) bad.push(k + ':' + out);
        }
      }
    }
    return { n, bad: bad.slice(0, 8) };
  }, { LN });
  ok('L7 particles follow the filled word (' + l7.n + ' samples: 수호자/검성, 서리 무르크/잿불 그락, 전설/신화)', l7.n >= 20 && !l7.bad.length, JSON.stringify(l7.bad));

  // ---- L8 since ≥ 24: no digit written into a line (facts only through tokens)
  const l8 = []; for (const k of keys) if ((SIT[k].since | 0) >= 24) LN[k].forEach(s => { if (/[0-9]/.test(s.replace(/\{[a-z]\}/g, ''))) l8.push(k + ':' + s); });
  ok('L8 banks since R24: no digit written in a line (' + keys.filter(k => SIT[k].since >= 24).length + ' banks)', !l8.length, JSON.stringify(l8.slice(0, 8)));

  ok('page errors 0', !errs.length, JSON.stringify(errs.slice(0, 3)));
  await browser.close();
  const n = results.filter(Boolean).length;
  console.log('\nLINES LINT: ' + n + '/' + results.length + ' passed');
  process.exit(n === results.length ? 0 : 1);
})();

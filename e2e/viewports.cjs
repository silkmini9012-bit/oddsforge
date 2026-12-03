// R6 new-UI layout check: title (daily card), contract (ranks), relic draft (grade tags), results (primary button, contract/daily lines)
// at 360x780 / 390x844 / 430x932 — no element overflows its box or the viewport, and the new blocks never overlap each other.
const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html');
(async () => {
  const b = await chromium.launch(); const out = {}; let bad = 0;
  for (const [w, h] of [[360, 780], [390, 844], [430, 932]]) {
    const pg = await b.newPage({ viewport: { width: w, height: h } });
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(url); await pg.waitForTimeout(1200);
    const check = (sels) => pg.evaluate((sels) => {
      const vw = innerWidth, vh = innerHeight, issues = [], rects = [];
      for (const el of document.querySelectorAll('.ov *')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        if (r.left < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5 || r.top < -0.5) issues.push('outside: ' + el.className + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
        const cs = getComputedStyle(el);
        if (cs.overflow !== 'hidden' && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && !['IMG', 'svg'].includes(el.tagName)) issues.push('overflow: ' + el.className + ' ' + el.scrollWidth + '>' + el.clientWidth);
      }
      for (const s of sels) document.querySelectorAll(s).forEach((el) => { const r = el.getBoundingClientRect(); if (r.width) rects.push({ s, r }); });
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i].r, c = rects[j].r; if (a.left < c.right - 0.5 && a.right > c.left + 0.5 && a.top < c.bottom - 0.5 && a.bottom > c.top + 0.5) issues.push('overlap: ' + rects[i].s + ' × ' + rects[j].s); }
      return issues;
    }, sels);
    const res = {};
    res.title = await check(['.daily', '.title-bottom > .btn.big', '.title-bottom .row3', '.best', '.title-bottom .unlock', '.tagline']);
    await pg.click('[data-act=start]'); await pg.waitForSelector('.scr-contract'); await pg.waitForTimeout(400);
    res.contract = await check(['.card.contract', '.contractp .timer', '.contractp h2', '.contractp .sub']);
    res.contractInner = await pg.evaluate(() => { const iss = []; document.querySelectorAll('.card.contract').forEach((c) => { const tr = (e) => { if (!e.matches('.cname,.cdesc')) return e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e); return rg.getBoundingClientRect(); }; const parts = ['.cmark', '.cname', '.cdesc', '.pips', '.auto'].map((s) => c.querySelector(s)).filter(Boolean).map(tr);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = parts[i], q = parts[j]; if (a.left < q.right - 0.5 && a.right > q.left + 0.5 && a.top < q.bottom - 0.5 && a.bottom > q.top + 0.5) iss.push('contract inner overlap ' + i + 'x' + j); } }); return iss; });
    await pg.click('[data-act=contract][data-arg="0"]'); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const s = window.__OF.state.sim; s.relicQueued = true; s.openRelic(); }); await pg.waitForSelector('.scr-relic'); await pg.waitForTimeout(500);
    res.relic = await check(['.card.relic', '.scr-relic h2', '.scr-relic .btn.sm']);
    res.relicInner = await pg.evaluate(() => { const iss = []; document.querySelectorAll('.card.relic').forEach((c) => { const t = c.querySelector('.ctags'), n = c.querySelector('.cname'); if (t && n) { const a = t.getBoundingClientRect(), q = n.getBoundingClientRect(); const textW = (() => { const rg = document.createRange(); rg.selectNodeContents(n); return rg.getBoundingClientRect(); })(); if (textW.right > a.left - 1 && textW.top < a.bottom && textW.bottom > a.top) iss.push('name × tags'); } }); return iss; });
    await pg.click('[data-act=relic][data-arg="0"]'); await pg.waitForTimeout(300);
    await pg.evaluate(() => { window.__OF.state.meta.souls = 0; window.__OF.state.sim.finish(false); }); await pg.waitForSelector('.scr-results', { timeout: 8000 }); await pg.waitForTimeout(800);
    res.results = await check(['.results .up2', '.results .row2', '.results .cline', '.results .soulgain', '.results .lnk', '.results .unlock', '.results .news']);
    res.errors = errs;
    for (const k in res) bad += res[k].length;
    out[w + 'x' + h] = res;
    await pg.close();
  }
  console.log(JSON.stringify(out, null, 1)); console.log('ISSUES', bad);
  await b.close(); process.exit(bad ? 1 : 0);
})();

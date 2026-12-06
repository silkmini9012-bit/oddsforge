// R7 smoke: start a run, let it play with spins, collect errors + a few screenshots
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || 'tests/out/r7';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await require('./_pre')(page);   // R26/R27: the rules this round was written for
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  await page.goto('file://' + path.resolve('index.html'));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__ff.start());
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__ff.god(true));
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => { const F = window.__ff; F.SLOT.mom = Math.max(F.SLOT.mom, 1); F.trySpin(); });
    await page.waitForTimeout(700);
    if (i === 3) await page.screenshot({ path: out + '/smoke_a.png' });
  }
  await page.screenshot({ path: out + '/smoke_b.png' });
  const st = await page.evaluate(() => { const F = window.__ff; return { state: F.G.state, wave: F.G.wave, kills: F.G.kills, dmg: F.dmg(), stats: F.stats() }; });
  console.log(JSON.stringify(st).slice(0, 800));
  console.log('ERRORS', errs.length, errs.slice(0, 10).join('\n'));
  await browser.close();
})();

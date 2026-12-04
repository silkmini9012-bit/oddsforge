// quick smoke: title -> start -> play -> screenshots, collect console errors
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || '.';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + path.resolve('index.html'));
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + '/s_title.png' });
  await page.mouse.click(195, 500);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__ff.god(true));
  // drag the stick
  await page.mouse.move(80, 500); await page.mouse.down(); await page.mouse.move(110, 480, { steps: 4 });
  await page.waitForTimeout(3000);
  await page.mouse.up();
  await page.mouse.click(328, 796); // spin
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/s_run1.png' });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: out + '/s_run2.png' });
  const st = await page.evaluate(() => ({ state: window.__ff.G.state, wave: window.__ff.G.wave, kills: window.__ff.G.kills, hp: window.__ff.H.hp }));
  console.log(JSON.stringify(st));
  console.log('ERRORS', errs.length, errs.slice(0, 10).join('\n'));
  await browser.close();
})();

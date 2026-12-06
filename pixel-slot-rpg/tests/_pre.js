// R26/R27: older rounds' tests run on the rules they were written for.
// curse: 'none' -> no run curse (R26); scr: 'off' -> no scratch card, the R25 timed reveal (R26); legacy: true -> R26 balance, no permanent gear / skills (R27).
// Applied as an init script, so it holds across page reloads; it only switches flags the game exposes for tests.
module.exports = async function pre(page, o) {
  o = Object.assign({ curse: 'none', legacy: true, scr: 'off' }, o || {});
  await page.addInitScript((o) => {
    const iv = setInterval(() => {
      const F = window.__ff; if (!F || !F.curseForce) return;
      clearInterval(iv);
      if (o.curse) F.curseForce(o.curse);
      if (o.legacy && F.legacy) F.legacy(true);
      if (o.scr === 'off' && F.SCR) F.SCR.off = true;   // R26: rare+ reveals as they were before the scratch card
    }, 0);
  }, o);
};

// Screenshot helper: node tools/screenshot.js <file-or-url> <out.png> [width=1400] [height=1200] [full=1] [theme=light|dark]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [src, out, w = '1400', hgt = '1200', full = '1', theme] = process.argv.slice(2);
  const url = /^(file|https?):/.test(src) ? src : 'file://' + path.resolve(src);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +hgt } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url); await p.waitForTimeout(400);
  if (theme) { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme); await p.waitForTimeout(100); }
  await p.screenshot({ path: out, fullPage: full === '1' });
  if (errs.length) console.log('errors:', errs.join('\n'));
  await b.close();
})();

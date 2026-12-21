// Screenshots for visual review, saved to qa-output/. Usage: node tools/qa/screens.mjs [route ...]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from '../load.mjs';

const FILE = 'file://' + path.join(ROOT, 'The-Art-of-Feeling-Better.html');
const OUT = path.join(ROOT, 'qa-output');
fs.mkdirSync(OUT, { recursive: true });
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ['now'];
const browser = await chromium.launch();
const shots = [
  { name: 'phone', viewport: { width: 390, height: 844 }, scheme: 'light' },
  { name: 'phone-dark', viewport: { width: 390, height: 844 }, scheme: 'dark' }
];
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.viewport, colorScheme: s.scheme, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  for (const r of routes) {
    const [hash, click] = r.split('@');
    await page.goto(FILE + '#' + hash);
    await page.waitForTimeout(150);
    if (click) { await page.click(click); await page.waitForTimeout(250); }
    const file = path.join(OUT, `${s.name}-${r.replace(/[^a-z0-9]+/gi, '_')}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log('saved', path.relative(ROOT, file));
  }
  if (errs.length) console.log('ERRORS', s.name, errs);
  await ctx.close();
}
await browser.close();

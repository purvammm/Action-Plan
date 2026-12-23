#!/usr/bin/env node
// Render a diagram, a lesson section or any route of the built app to a PNG for visual review.
//   node tools/preview.mjs diagram d6.2-race [--dark] [--width 900]
//   node tools/preview.mjs route '#/learn/m06/l6.2' [--dark] [--width 1280] [--full]
// Output: qa-output/preview-*.png (git-ignored). Uses the Chromium bundled with Playwright.
import { join } from 'node:path';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { loadAll, ROOT } from './lib/content.mjs';
import { renderDiagram } from './lib/diagram.mjs';
const require = createRequire(import.meta.url);
function pw() {
  for (const c of ['playwright', 'playwright-core', '/root/.nvm/versions/node/v24.24.0/lib/node_modules/@playwright/mcp/node_modules/playwright-core']) { try { return require(c); } catch {} }
  throw new Error('playwright not found');
}
const [, , what, id, ...rest] = process.argv;
const dark = rest.includes('--dark');
const width = Number(rest.includes('--width') ? rest[rest.indexOf('--width') + 1] : (what === 'diagram' ? 900 : 1280));
const out = join(ROOT, 'qa-output'); mkdirSync(out, { recursive: true });
import { readdirSync, existsSync } from 'node:fs';
const hs = '/inner_container/opt/playwright/chromium_headless_shell-1232';
const exe = process.env.CHROME || (existsSync(hs) ? join(hs, readdirSync(hs).find((d) => d.startsWith('chrome')), 'chrome-headless-shell') : undefined);
if (!process.env.HOME || process.env.HOME === '/root') { process.env.HOME = '/tmp/h'; mkdirSync('/tmp/h', { recursive: true }); }
const { chromium } = pw();
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1.5 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) errors.push('NETWORK REQUEST: ' + r.url()); });
let file;
if (what === 'diagram') {
  const all = loadAll();
  const d = Object.values(all.modules).flatMap((m) => (m.lessons || []).flatMap((l) => l.diagrams || [])).concat(Object.values(all.pages || {}).flatMap((p) => p.diagrams || [])).find((x) => x.id === id);
  if (!d) { console.error('no diagram ' + id); process.exit(1); }
  const css = readFileSync(join(ROOT, 'src/styles/00-tokens.css'), 'utf8');
  const html = `<!doctype html><html data-theme="${dark ? 'dark' : 'light'}"><head><style>${css} body{padding:16px}</style></head><body>${renderDiagram(d)}</body></html>`;
  const p = join(out, 'diagram.html'); writeFileSync(p, html);
  await page.goto(pathToFileURL(p).href);
  file = join(out, `preview-${id}${dark ? '-dark' : ''}.png`);
  await page.locator('figure').screenshot({ path: file });
} else {
  await page.goto(pathToFileURL(join(ROOT, 'docker-kubernetes-course.html')).href + (id || '#/today'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.waitForTimeout(600);
  file = join(out, `preview-route${dark ? '-dark' : ''}.png`);
  await page.screenshot({ path: file, fullPage: rest.includes('--full') });
}
await browser.close();
for (const e of errors) console.log(e);
console.log(file);

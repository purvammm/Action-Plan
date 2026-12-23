// Shared browser-test harness (Playwright core, no test runner needed).
//   import { launch, open, test, assert, results, report } from './lib.mjs';
// Every page created with open() records console errors, page errors and any
// network request that is not file:, data:, blob: or about: (there must be none).
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readdirSync, existsSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FILE = join(ROOT, 'docker-kubernetes-course.html');
export const URL_ = pathToFileURL(FILE).href;
export const OUT = process.env.QA_OUT || join(ROOT, 'qa-output');
mkdirSync(OUT, { recursive: true });
if (!process.env.HOME || process.env.HOME === '/root') { process.env.HOME = '/tmp/h'; mkdirSync('/tmp/h', { recursive: true }); }

export function playwright() {
  for (const c of [process.env.PLAYWRIGHT_CORE_PATH, 'playwright', 'playwright-core', '/root/.nvm/versions/node/v24.24.0/lib/node_modules/@playwright/mcp/node_modules/playwright-core'].filter(Boolean)) {
    try { return require(c); } catch { /* next */ }
  }
  throw new Error('Playwright not found: npm i -D playwright, or set PLAYWRIGHT_CORE_PATH');
}
function chromeExe() {
  if (process.env.CHROME) return process.env.CHROME;
  const hs = '/inner_container/opt/playwright/chromium_headless_shell-1232';
  if (existsSync(hs)) { const d = readdirSync(hs).find((x) => x.startsWith('chrome')); if (d) return join(hs, d, 'chrome-headless-shell'); }
  return undefined; // let Playwright find its own browser
}

export const devices = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  tablet: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1' },
  small: { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

export async function launch(kind = 'chromium') {
  const pw = playwright();
  if (kind === 'webkit') return pw.webkit.launch();
  return pw.chromium.launch({ executablePath: chromeExe(), args: ['--no-sandbox'] });
}

/** Open the course at a route. opts: {device, theme, init (script string or fn), storage: object to preload, block: true (make localStorage throw)} */
export async function open(browser, route = '#/today', opts = {}) {
  const ctx = await browser.newContext({ locale: 'en-IN', timezoneId: 'Asia/Kolkata', acceptDownloads: true, colorScheme: opts.theme === 'dark' ? 'dark' : 'light', reducedMotion: opts.reducedMotion || 'no-preference', ...devices[opts.device || 'desktop'] });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) requests.push(r.url()); });
  if (opts.storage) await page.addInitScript((s) => { try { localStorage.setItem('k8s-course:v1', JSON.stringify(s)); } catch (e) { /* blocked */ } }, opts.storage);
  if (opts.block) await page.addInitScript(() => {
    const thrower = () => { throw new DOMException('blocked', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: thrower, configurable: true });
  });
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(URL_ + route);
  await page.waitForFunction(() => window.App && window.App.ready === true, null, { timeout: 15000 });
  return { ctx, page, errors, requests };
}

export const results = [];
export async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log('  ✓ ' + name); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, error: String((e && e.stack) || e) }); console.log('  ✗ ' + name + '\n      ' + String((e && e.message) || e).split('\n')[0]); }
}
export function assert(cond, msg) { if (!cond) throw new Error('Assertion failed: ' + msg); }
export function report(name) {
  const failed = results.filter((r) => !r.ok);
  writeFileSync(join(OUT, `results-${name}.json`), JSON.stringify(results, null, 2));
  console.log(`${name}: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) process.exitCode = 1;
}

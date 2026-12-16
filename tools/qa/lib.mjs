// Shared helpers for browser QA. Uses Playwright if available; otherwise PLAYWRIGHT_CORE_PATH.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FILE = join(root, 'The-Art-of-Becoming-60-Day-Journey.html');
export const URL_ = pathToFileURL(FILE).href;
export const OUT = process.env.QA_OUT || join(root, 'qa-output'); // screenshots, exported files, reports (git-ignored)
mkdirSync(OUT, { recursive: true });

export function loadPlaywright() {
  const candidates = ['playwright', 'playwright-core', process.env.PLAYWRIGHT_CORE_PATH].filter(Boolean);
  for (const c of candidates) { try { return require(c); } catch (e) { /* next */ } }
  throw new Error('Playwright not found. Run `npm i -D playwright` or set PLAYWRIGHT_CORE_PATH.');
}

export const devices = {
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' },
  small: { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};

export async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ locale: 'en-IN', timezoneId: 'Asia/Kolkata', acceptDownloads: true }, devices[opts.device || 'desktop'], opts.context || {}));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  if (opts.init) await page.addInitScript(opts.init);
  return { ctx, page, errors };
}

export async function onboard(page, { name = 'Purvam', start } = {}) {
  await page.goto(URL_);
  await page.waitForFunction(() => window.AOB && window.AOB.ready);
  if (await page.locator('text=Begin my journey').count()) {
    if (name) await page.getByLabel('Your name').fill(name);
    if (start) await page.getByLabel('Programme start date').fill(start);
    await page.getByRole('button', { name: 'Begin my journey' }).click();
    // The onboarding screen also has a .hero h1, so wait for it to close before looking for Today.
    await page.getByRole('button', { name: 'Begin my journey' }).waitFor({ state: 'detached' });
  }
  await page.waitForSelector('#day-title, .hero h1');
}

export const results = [];
export async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log('  ✓ ' + name); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, error: String(e && e.stack || e) }); console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); }
}
export function assert(cond, msg) { if (!cond) throw new Error('Assertion failed: ' + msg); }
export const todayKeyIn = (tz, date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
export const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d + n)); return dt.toISOString().slice(0, 10); };

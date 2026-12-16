// Hosted-copy test: serves docs/ over HTTP and checks the manifest, icons, service worker and offline reload.
// Service workers need a secure context (HTTPS or loopback). The app skips registration on "localhost" and
// 127.0.0.1 to avoid stale caches during development, so this test serves on 127.0.0.2, which browsers also
// treat as loopback and therefore secure.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { loadPlaywright, root, test, assert, results } from './lib.mjs';

const DOCS = join(root, 'docs');
const HOST = '127.0.0.2', PORT = 8123, ORIGIN = `http://${HOST}:${PORT}`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, ORIGIN).pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(DOCS, p));
  if (!file.startsWith(DOCS) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(readFileSync(file));
});
await new Promise((r, j) => { server.on('error', j); server.listen(PORT, HOST, r); });

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-IN', timezoneId: 'Asia/Kolkata', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
console.log('Hosted copy (docs/) test');

await test('H-1 hosted page links the manifest and home-screen icon; files are served', async () => {
  await page.goto(ORIGIN + '/');
  await page.waitForFunction(() => window.AOB && window.AOB.ready);
  const links = await page.evaluate(() => ({ manifest: document.querySelector('link[rel=manifest]')?.getAttribute('href'), apple: document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href') }));
  assert(links.manifest === 'manifest.webmanifest', 'manifest link: ' + links.manifest);
  assert(links.apple === 'icon-180.png', 'apple-touch-icon link: ' + links.apple);
  // Fetched from Node: the page itself cannot make requests (connect-src 'none'), which H-2 checks.
  const m = await (await fetch(ORIGIN + '/manifest.webmanifest')).json();
  assert(m.display === 'standalone' && m.start_url === './' && m.icons.length === 2, 'manifest content');
  for (const f of ['icon-180.png', ...m.icons.map((i) => i.src)]) {
    const r = await fetch(ORIGIN + '/' + f);
    assert(r.status === 200 && r.headers.get('content-type') === 'image/png', f + ' status ' + r.status);
  }
});
await test('H-2 the page cannot send data anywhere (fetch blocked by the content security policy)', async () => {
  const blocked = await page.evaluate(async () => { try { await fetch('manifest.webmanifest'); return false; } catch (e) { return true; } });
  assert(blocked, 'same-origin fetch from the page should be blocked');
});
await test('H-3 service worker installs and controls the page after reload', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  assert(await page.evaluate(() => !!navigator.serviceWorker.controller), 'page is controlled by the service worker');
  const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]); return (await c.keys()).map((r) => new URL(r.url).pathname); });
  for (const p of ['/', '/index.html', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png']) assert(cached.includes(p), 'cached ' + p + ' in ' + cached.join(','));
});
await test('H-4 works offline after the first visit and keeps saved progress', async () => {
  if (await page.locator('text=Begin my journey').count()) { await page.getByRole('button', { name: 'Begin my journey' }).click(); await page.waitForSelector('#day-title'); }
  await page.locator('#cb-1-w-arrive').check();
  await ctx.setOffline(true);
  await page.reload(); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  assert(await page.locator('#day-title').count(), 'Today renders offline');
  assert(await page.locator('#cb-1-w-arrive').isChecked(), 'saved tick still there offline');
  await page.evaluate(() => { location.hash = '#/journey'; }); await page.waitForTimeout(100);
  assert(await page.locator('.heat a').count() === 60, 'Journey works offline');
  await ctx.setOffline(false);
});
await test('H-5 no JavaScript errors on the hosted copy', async () => { assert(!errors.length, errors.join(' | ')); });

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { failed.forEach((f) => console.log('\nFAILED: ' + f.name + '\n' + f.error)); process.exit(1); }

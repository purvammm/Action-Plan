// Smoke test: load, onboard, visit every route and every day; report JS errors.
import { loadPlaywright, newPage, onboard, test, assert, results, OUT } from './lib.mjs';
import { join } from 'node:path';

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ headless: true });
console.log('Smoke test');
const { page, errors } = await newPage(browser);
await test('loads and onboards', async () => {
  await onboard(page);
  const title = await page.textContent('#day-title');
  assert(title && title.length > 3, 'day title present: ' + title);
  await page.screenshot({ path: join(OUT, 'smoke-today-desktop.png'), fullPage: false });
});
const routes = ['today', 'journey', 'desires', 'desires/prioritise', 'desires/examples', 'practices', 'practices/scene', 'practices/matrix', 'self', 'self/beliefs', 'self/affirmations', 'meditation', 'journal', 'progress', 'progress/reviews', 'progress/review/7', 'progress/review/30', 'progress/review/60', 'progress/outcomes', 'library', 'library/conflicts', 'library/struggling', 'library/assessment', 'library/teachers', 'library/courses', 'help', 'sources', 'settings', 'settings/privacy', 'print/programme', 'print/journal'];
await test('every main route renders without errors', async () => {
  for (const r of routes) {
    await page.evaluate((h) => { location.hash = '#/' + h; }, r);
    await page.waitForTimeout(60);
    const bad = await page.locator('text=Something went wrong on this page').count();
    assert(!bad, 'route crashed: ' + r);
    const h1 = await page.locator('main h1').count();
    assert(h1 >= 1, 'route has an h1: ' + r);
  }
});
await test('all 60 day pages render', async () => {
  for (let n = 1; n <= 60; n++) {
    await page.evaluate((x) => { location.hash = '#/day/' + x; }, n);
    await page.waitForTimeout(25);
    assert(!(await page.locator('text=Something went wrong on this page').count()), 'day crashed ' + n);
    const items = await page.locator('[data-item]').count();
    assert(items >= 15, 'day ' + n + ' has routine items: ' + items);
  }
});
await test('all technique, meditation and help pages render', async () => {
  const ids = await page.evaluate(() => ({ t: AOB.data.techniques.map((x) => x.id), m: AOB.data.meditations.map((x) => x.id), h: AOB.data.help.map((x) => x.id) }));
  for (const id of ids.t) { await page.evaluate((x) => { location.hash = '#/practices/t/' + x; }, id); await page.waitForTimeout(15); assert(!(await page.locator('text=Something went wrong').count()), 'technique ' + id); }
  for (const id of ids.m) { await page.evaluate((x) => { location.hash = '#/meditation/' + x; }, id); await page.waitForTimeout(15); assert(!(await page.locator('text=Something went wrong').count()), 'meditation ' + id); }
  for (const id of ids.h) { await page.evaluate((x) => { location.hash = '#/help/' + x; }, id); await page.waitForTimeout(15); assert(await page.locator('text=7 · What to avoid right now').count(), 'help has 7 parts ' + id); }
});
await test('no JavaScript errors during navigation', async () => { assert(errors.length === 0, errors.join('\n')); });
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { failed.forEach((f) => console.log('\nFAILED: ' + f.name + '\n' + f.error)); process.exit(1); }

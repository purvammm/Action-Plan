// Smoke test: every registered top-level route renders an h1 without console errors or network requests.
//   node tests/smoke.mjs [--routes '#/a,#/b'] [--device phone]
import { launch, open, test, assert, report } from './lib.mjs';

const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const ROUTES = (arg('--routes') || [
  '#/welcome', '#/today', '#/session/s01', '#/plan', '#/progress', '#/notes', '#/settings', '#/settings/versions',
  '#/learn', '#/learn/m05', '#/learn/m05/l5.1', '#/learn/m06/l6.2', '#/learn/m01/lab01', '#/quiz/module/m05', '#/practice/cards',
  '#/review/rev1', '#/checkpoint/cp1', '#/practice', '#/projects', '#/interview', '#/reference', '#/exams',
].join(',')).split(',');

const b = await launch();
const { page, errors, requests } = await open(b, '#/today', { device: arg('--device') || 'desktop' });
for (const r of ROUTES) {
  await test(`renders ${r}`, async () => {
    const before = errors.length;
    await page.evaluate((x) => { location.hash = x; }, r);
    await page.waitForTimeout(350);
    const h1 = (await page.locator('main h1').first().textContent({ timeout: 2000 }).catch(() => '')) || '';
    assert(h1.trim().length > 0, `no h1 on ${r}`);
    assert(!/page not found/i.test(h1), `${r} is not registered ("${h1.trim()}")`);
    assert(errors.length === before, `console errors on ${r}: ${errors.slice(before).join(' | ')}`);
  });
}
await test('no network requests', async () => assert(requests.length === 0, requests.join(', ')));
await b.close();
report('smoke');

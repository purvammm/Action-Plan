// Browser tests for the resilience-playground (lesson 11.4), plus checks of its model against the
// lesson's recorded runs (research/models/resilience-playground.md, section 5).
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'resilience-playground';
const TITLE = 'Resilience playground';
const LESSON = '#/learn/m11/l11-4';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';

function model() {
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const defs = {};
  new Function('Widgets', `${read('src/app/00-util.js')}\n${read(`src/widgets/${ID}.js`)}`)({ register: (k, d) => (defs[k] = d) });
  return defs[ID].model;
}
const DOWN = { latency: 150, errors: 100 };
const BASE = { rps: 20, timeouts: true, jitter: false, budget: false, breaker: false, bulkhead: false };

async function tabTo(page, selector, max = 200) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((sel) => document.activeElement?.matches(sel), selector)) return;
    const back = await page.evaluate((sel) => {
      const target = document.querySelector(sel);
      const active = document.activeElement;
      return !!(target && active && active !== document.body && target.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING);
    }, selector);
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`Tab never reached ${selector}`);
}
async function skipToMain(page) {
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
}
async function predict(page, success, calls, breaker) {
  await page.locator(`input[name$="-success"][value="${success}"]`).check();
  await page.locator(`input[name$="-calls"][value="${calls}"]`).check();
  await page.locator(`input[name$="-breaker"][value="${breaker}"]`).check();
  await page.getByRole('button', { name: 'Run 120 seconds' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('resilience-playground', () => {
  test('the model reproduces the recorded storm: 27 calls with every layer retrying, 3 with one layer', () => {
    const m = model();
    const every = m.simulate({ ...BASE, ...DOWN, retries: 'every' });
    expect(every.window(30, 90).maxCalls).toBe(27);
    expect(m.storm(3, 2)).toBe(27);
    const one = m.simulate({ ...BASE, ...DOWN, retries: 'one' });
    expect(one.window(30, 90).maxCalls).toBe(3);
    const none = m.simulate({ ...BASE, ...DOWN, retries: 'none' });
    expect(none.window(30, 90).maxCalls).toBe(1);
    // A breaker opens for a failing PaySetu and fails calls fast; without one configured it never opens.
    const breaker = m.simulate({ ...BASE, ...DOWN, retries: 'one', breaker: true });
    expect(breaker.opened).toBe(true);
    expect(breaker.phases.during.amplification).toBeLessThan(0.5);
    expect(breaker.phases.during.pending).toBeGreaterThan(90);
    expect(every.opened).toBe(false);
    // Healthy before the incident in every setting.
    expect(every.phases.before.success).toBeGreaterThan(99);
    // Seeded: the same settings draw the same charts.
    const a = m.simulate({ ...BASE, latency: 1500, errors: 10, retries: 'one', jitter: true });
    const b = m.simulate({ ...BASE, latency: 1500, errors: 10, retries: 'one', jitter: true });
    expect(JSON.stringify(a.series)).toBe(JSON.stringify(b.series));
    // Without timeouts a slow PaySetu is not a failure: nothing retries, everything waits.
    const slow = m.simulate({ ...BASE, latency: 3000, errors: 0, retries: 'every', timeouts: false });
    expect(slow.phases.during.success).toBe(100);
    expect(slow.phases.during.retries).toBe(0);
    expect(slow.phases.during.p95).toBeGreaterThan(5000);
  });

  test('the learner\'s numbers size the defences; the defaults change nothing', () => {
    const m = model();
    const SLOW = { latency: 1500, errors: 0 };
    // The defaults, written out, give exactly the run without them.
    const lesson = { ...BASE, ...SLOW, retries: 'one', jitter: true, budget: true, breaker: true, bulkhead: true };
    const explicit = { readTimeout: 1000, retryCount: 2, brWindow: 10, brMinimum: 5, brThreshold: 50, brOpenMs: 2000, brHalfOpen: 2, bulkheadLimit: 20 };
    expect(JSON.stringify(m.simulate({ ...lesson, ...explicit }).series)).toBe(JSON.stringify(m.simulate(lesson).series));
    // payment-service's retries: 3 retries mean at most 4 calls; every layer keeps the recorded storm's 27.
    expect(m.simulate({ ...BASE, ...DOWN, retries: 'one', retryCount: 3 }).window(30, 90).maxCalls).toBe(4);
    expect(m.simulate({ ...BASE, ...DOWN, retries: 'one', retryCount: 1 }).window(30, 90).maxCalls).toBe(2);
    expect(m.simulate({ ...BASE, ...DOWN, retries: 'every', retryCount: 3 }).window(30, 90).maxCalls).toBe(27);
    // Values outside a range are moved into it; text becomes the default.
    const odd = m.simulate({ ...BASE, ...SLOW, retries: 'one', bulkheadLimit: 999, readTimeout: 'soon', brThreshold: 0 }).config;
    expect([odd.bulkheadLimit, odd.readTimeout, odd.brThreshold]).toEqual([200, 1000, 1]);
    // A read timeout above PaySetu's 1.5 s median lets more checkouts through than 1 s does.
    const long = m.simulate({ ...BASE, ...SLOW, retries: 'one', readTimeout: 2000 }).phases.during.success;
    const short = m.simulate({ ...BASE, ...SLOW, retries: 'one' }).phases.during.success;
    expect(long).toBeGreaterThan(short + 20);
    // A smaller bulkhead rejects more calls.
    const b5 = m.simulate({ ...BASE, ...SLOW, retries: 'one', bulkhead: true, bulkheadLimit: 5 }).phases.during.rejectedBulkhead;
    const b20 = m.simulate({ ...BASE, ...SLOW, retries: 'one', bulkhead: true }).phases.during.rejectedBulkhead;
    expect(b5).toBeGreaterThan(b20);
    // Resilience4j, count-based: a minimum above the window size counts as the window size, so it still opens.
    expect(m.simulate({ ...BASE, ...DOWN, retries: 'one', breaker: true, brMinimum: 100 }).opened).toBe(true);
    // A longer wait in the open state means fewer trips to half-open.
    const opens = (ms) => m.simulate({ ...BASE, ...DOWN, retries: 'one', breaker: true, brOpenMs: ms }).transitions.filter((x) => x.state === 'OPEN').length;
    expect(opens(10000)).toBeLessThan(opens(2000));
  });

  test('your numbers: a smaller bulkhead, explained, and back to the defaults', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await page.locator('.w-res-presets button[data-p="slow"]').click();
    await page.locator('.w-res-presets button[data-p="lesson"]').click();
    await expect(page.locator('.w-res-presets button[data-p="lesson"]')).toHaveAttribute('aria-pressed', 'true');
    // Keyboard only: open the panel and type the number.
    await tabTo(page, '.w-res-numbers summary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-res-numbers')).toHaveAttribute('open', '');
    const bulk = page.getByLabel('Bulkhead limit (calls)');
    await expect(bulk).toHaveValue('20');
    await tabTo(page, 'input[id$="-n-bulkheadLimit"]');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('5');
    await page.keyboard.press('Tab');
    await expect(page.locator('.w-res-toggle').filter({ hasText: 'Bulkhead' })).toContainText('at most 5 PaySetu calls');
    await expect(page.locator('.w-res-presets button[data-p="lesson"]')).toHaveAttribute('aria-pressed', 'false');
    await predict(page, 'none', '3', 'yes');
    await expect(page.locator('.w-res-feedback')).toContainText('never hold more than 5');
    // Out of range: moved to the nearest end.
    await bulk.fill('900');
    await bulk.press('Tab');
    await expect(bulk).toHaveValue('200');
    await expect(page.locator('.w-res-reveal')).toBeHidden();
    await page.getByRole('button', { name: 'Back to the default numbers' }).click();
    await expect(bulk).toHaveValue('20');
    await expect(page.locator('.w-res-presets button[data-p="lesson"]')).toHaveAttribute('aria-pressed', 'true');
    expect(w.errors).toEqual([]);
  });

  test('mounts on its lesson page', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Simulated with a documented model');
    await expect(page.locator('.w-res-toggle')).toHaveCount(5);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('keyboard only: PaySetu down, every layer retrying; predict, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-res-presets button[data-p="down"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-res-presets button[data-p="down"]')).toHaveAttribute('aria-pressed', 'true');
    await tabTo(page, '.w-res-presets button[data-p="storm"]');
    await page.keyboard.press('Enter');
    await tabTo(page, 'input[name$="-success"][value="high"]');
    for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[name$="-success"][value="none"]')).toBeChecked();
    await tabTo(page, 'input[name$="-calls"][value="1"]');
    for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[name$="-calls"][value="27"]')).toBeChecked();
    await tabTo(page, 'input[name$="-breaker"][value="yes"]');
    await page.keyboard.press('ArrowRight');
    await tabTo(page, '.w-res-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-res-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-res-feedback')).toContainText('at most 27 PaySetu calls');
    await tabTo(page, '.w-res-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < 13; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-res-reveal .stepper-count')).toHaveText('Step 13 of 13');
    await expect(page.locator('.w-res-chart')).toHaveCount(4);
    await expect(page.locator('.w-res-cursor')).toHaveCount(0);
    await page.keyboard.press('r');
    await expect(page.locator('.w-res-reveal .stepper-count')).toHaveText('Step 0 of 13');
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; lesson 11.4\'s settings protect PaySetu', async ({ page }) => {
    await open(page, SIM);
    await page.locator('.w-res-presets button[data-p="failing"]').click();
    await page.locator('.w-res-presets button[data-p="lesson"]').click();
    // Wrong on purpose: the breaker opens, so few calls reach PaySetu and most checkouts get PENDING.
    await predict(page, 'high', '27', 'no');
    await expect(page.locator('.w-res-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-res-feedback .w-res-verdict.bad')).toHaveCount(3);
    await expect(page.locator('.w-res-feedback')).toContainText('It opened');
    await predict(page, 'none', '3', 'yes');
    await expect(page.locator('.w-res-feedback')).toHaveClass(/ok/);
    const step = page.locator('.w-res-reveal .stepper-controls .btn').nth(1);
    for (let n = 0; n < 6; n++) await step.click();
    await expect(page.locator('.w-res-reveal .stepper-explain')).toContainText('Breaker');
    await expect(page.locator('.w-res-chart').last()).toContainText('The breaker opened');
    // Changing a setting clears the charts until the next prediction.
    await page.locator('.w-res-retries button[data-v="every"]').click();
    await expect(page.locator('.w-res-reveal')).toBeHidden();
  });

  test('a prediction is required before running', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Run 120 seconds' }).click();
    await expect(page.locator('.w-res-feedback')).toContainText('Answer all three questions first');
    await expect(page.locator('.w-res-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await page.locator('.w-res-presets button[data-p="lesson"]').click();
      // The numbers panel open, so the scan and the screenshot cover it too.
      await page.locator('.w-res-numbers summary').click();
      await expect(page.locator('.w-res-num input')).toHaveCount(8);
      await predict(page, 'none', '3', 'yes');
      for (let n = 0; n < 7; n++) await page.locator('.w-res-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await page.locator('.w-res-presets button[data-p="slow"]').click();
      await page.locator('.w-res-presets button[data-p="lesson"]').click();
      await predict(page, 'none', '3', 'yes');
      for (let n = 0; n < 13; n++) await page.locator('.w-res-reveal .stepper-controls .btn').nth(1).click({ force: n === 12 });
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }
});

// Browser tests for the n-plus-one simulator (lesson 6.3).
// Expectations come from the recorded SQL, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'n-plus-one';
const TITLE = 'N+1 query visualiser';
const LESSON = '#/learn/m06/l6-3';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
const count = (customer, strategy) => rec.runs.find((r) => r.customer === customer && r.strategy === strategy).statements.length;

async function tabTo(page, selector, max = 150) {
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
async function runWith(page, strategy, guess) {
  await page.locator(`.w-np-strat input[value="${strategy}"]`).check();
  await page.locator('.w-np-guess').fill(String(guess));
  await page.getByRole('button', { name: 'Run the page' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('n-plus-one simulator', () => {
  test('mounts on its lesson page with the recorded SQL', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-np-strat')).toHaveCount(5);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('mounts on its Practice route', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.w-np-code')).toContainText('findByCustomerIdOrderByPlacedAtDesc');
    expect(w.errors).toEqual([]);
  });

  test('keyboard only: predict the lazy loop, run it, step through every statement and reset', async ({ page }) => {
    const w = watch(page);
    const n = count('ananya', 'lazy');
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-np-strat input[value="lazy"]');
    await expect(page.locator('.w-np-strat input[value="lazy"]')).toBeChecked();
    await tabTo(page, '.w-np-guess');
    await page.keyboard.type(String(n));
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-np-feedback')).toContainText(`Right. Lazy loop sent ${n} statements`);
    await tabTo(page, '.w-np-reveal .stepper-controls .btn-primary');
    for (let k = 0; k < n; k++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-np-reveal .stepper-count')).toHaveText(`Step ${n} of ${n}`);
    await expect(page.locator('.w-np-count')).toHaveText(String(n));
    await expect(page.locator('.w-np-line:not([hidden])')).toHaveCount(n);
    await page.keyboard.press('r');
    await expect(page.locator('.w-np-reveal .stepper-count')).toHaveText(`Step 0 of ${n}`);
    await expect(page.locator('.w-np-count')).toHaveText('0');
    expect(w.errors).toEqual([]);
  });

  test('a wrong and a right prediction; the comparison shows each count', async ({ page }) => {
    await open(page, SIM);
    const join = count('ananya', 'join-fetch');
    await runWith(page, 'join-fetch', join + 2);
    await expect(page.locator('.w-np-feedback')).toContainText(`Not quite. JOIN FETCH sent ${join} statement`);
    await expect(page.locator('.w-np-bars tbody tr').nth(1)).toContainText(String(join));
    const batch = count('ananya', 'batch');
    await runWith(page, 'batch', batch);
    await expect(page.locator('.w-np-feedback')).toContainText(`Right. Batch fetching sent ${batch} statements`);
    await expect(page.locator('.w-np-reveal .stepper-explain')).toBeVisible();
    await page.locator('.w-np-reveal .stepper-controls .btn').nth(1).click();
    await page.locator('.w-np-reveal .stepper-controls .btn').nth(1).click();
    await expect(page.locator('.w-np-reveal .stepper-explain')).toContainText('any (?)');
    // Rohan's page grows with his 50 orders.
    await page.getByRole('button', { name: /^Rohan/ }).click();
    await expect(page.getByRole('button', { name: /^Rohan/ })).toHaveAttribute('aria-pressed', 'true');
    const lazy = count('rohan', 'lazy');
    await runWith(page, 'lazy', lazy);
    await expect(page.locator('.w-np-feedback')).toContainText(`Right. Lazy loop sent ${lazy} statements`);
    await expect(page.locator('.w-np-bars tbody tr').first()).toContainText(String(lazy));
  });

  test('a prediction is required before running', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Run the page' }).click();
    await expect(page.locator('.w-np-feedback')).toContainText('Enter your prediction first');
    await expect(page.locator('.w-np-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await runWith(page, 'lazy', 11);
      for (let k = 0; k < 5; k++) await page.locator('.w-np-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await runWith(page, 'lazy', count('ananya', 'lazy'));
      await runWith(page, 'entity-graph', 2);
      await page.locator('.w-np-reveal .stepper-controls .btn').nth(1).click();
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }

  test('on its lesson page at 390 x 844 in the dark theme the widget fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, LESSON, { theme: 'dark' });
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    // The widget's own box: inside the viewport, nothing clipped. (Page-level scrolling is checked on
    // the Practice route, where the widget is the only content.)
    const fits = await page.evaluate(() => {
      const sim = document.querySelector('.sim');
      const r = sim.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth + 0.5 && sim.scrollWidth <= sim.clientWidth + 1;
    });
    expect(fits).toBe(true);
  });
});

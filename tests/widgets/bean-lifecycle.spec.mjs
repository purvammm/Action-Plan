// Browser tests for the bean-lifecycle simulator (lesson 2.2).
// Expectations come from the recording itself, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'bean-lifecycle';
const TITLE = 'Bean lifecycle stepper';
const LESSON = '#/learn/m02/l2-2';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
// The lines the learner orders (the widget's ORDER_IDS), in the recorded order.
const ORDER_IDS = ['bfpp', 'construct', 'inject', 'aware', 'post-construct', 'after-properties-set', 'init-method', 'bpp-after', 'lifecycle-start', 'app-ready', 'pre-destroy', 'destroy-method'];
const correct = rec.steps.filter((s) => ORDER_IDS.includes(s.id)).map((s) => s.text);

// Moves focus with Tab or Shift+Tab, as a keyboard user would, until `selector` has focus.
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
// Keyboard entry into the page: the skip link is the first stop and moves focus to <main>.
async function skipToMain(page) {
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
}
const order = async (page) => (await page.locator('.w-bl-order .w-bl-line').allTextContents()).map((t) => correct.find((c) => t.endsWith(` ${c}`)));
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('bean-lifecycle simulator', () => {
  test('mounts on its lesson page with the recorded data', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-bl-order .order-item')).toHaveCount(correct.length);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('mounts on its Practice route', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.w-bl-order .order-item')).toHaveCount(correct.length);
    expect(w.errors).toEqual([]);
  });

  test('keyboard only: put the lines in order, check, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await skipToMain(page);
    for (let k = 0; k < correct.length; k++) {
      const now = await order(page);
      const j = now.indexOf(correct[k]);
      expect(j).toBeGreaterThanOrEqual(k);
      if (j === k) continue;
      await tabTo(page, `.w-bl-order .order-item:nth-child(${j + 1}) .w-bl-up`);
      for (let n = 0; n < j - k; n++) await page.keyboard.press('Enter');
    }
    expect(await order(page)).toEqual(correct);
    await tabTo(page, '.w-bl-task .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-bl-feedback')).toContainText(`Right. All ${correct.length} lines are in the order Spring called them`);
    await expect(page.locator('.w-bl-order .w-bl-mark.ok')).toHaveCount(correct.length);
    // Replay: the right arrow steps, R resets.
    await tabTo(page, '.w-bl-replay .stepper-controls .btn-primary');
    for (let n = 0; n < rec.steps.length; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-bl-replay .stepper-count')).toHaveText(`Step ${rec.steps.length} of ${rec.steps.length}`);
    const last = rec.steps.at(-1);
    await expect(page.locator('.w-bl-replay .stepper-explain')).toContainText(last.text);
    await expect(page.locator('.w-bl-stage.is-current')).toContainText('Close');
    await expect(page.locator('.w-bl-log-line:not([hidden])')).toHaveCount(rec.steps.length);
    await page.keyboard.press('r');
    await expect(page.locator('.w-bl-replay .stepper-count')).toHaveText(`Step 0 of ${rec.steps.length}`);
    await expect(page.locator('.w-bl-stage.is-current')).toHaveCount(0);
    expect(w.errors).toEqual([]);
  });

  test('a wrong order names the first wrong step; a right one is confirmed', async ({ page }) => {
    await open(page, SIM);
    const now = await order(page);
    const k = now.findIndex((t, i) => t !== correct[i]);
    expect(k).toBeGreaterThanOrEqual(0);
    await page.getByRole('button', { name: 'Check my order' }).click();
    await expect(page.locator('.w-bl-feedback')).toContainText('Not yet.');
    await expect(page.locator('.w-bl-feedback')).toContainText(`The first wrong step is line ${k + 1}: Spring logged ${correct[k]} there`);
    await expect(page.locator('.w-bl-order .is-wrong').first()).toBeVisible();
    // Try again with the mouse and solve it.
    await page.getByRole('button', { name: 'Shuffle and try again' }).click();
    for (let i = 0; i < correct.length; i++) {
      let j = (await order(page)).indexOf(correct[i]);
      while (j > i) {
        await page.locator(`.w-bl-order .order-item:nth-child(${j + 1}) .w-bl-up`).click();
        j--;
      }
    }
    await page.getByRole('button', { name: 'Check my order' }).click();
    await expect(page.locator('.w-bl-feedback')).toContainText('Right.');
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await page.getByRole('button', { name: 'Check my order' }).click();
      const step = page.locator('.w-bl-replay .stepper-controls .btn').nth(1);
      for (let n = 0; n < 10; n++) await step.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });
  }

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await page.getByRole('button', { name: 'Check my order' }).click();
      const step = page.locator('.w-bl-replay .stepper-controls .btn').nth(1);
      for (let n = 0; n < 10; n++) await step.click();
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

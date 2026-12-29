// Browser tests for the request-tracer simulator (lesson 4.2).
// Expectations come from the recorded responses, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'request-tracer';
const TITLE = 'Request path tracer';
const LESSON = '#/learn/m04/l4-2';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
const byId = Object.fromEntries(rec.scenarios.map((s) => [s.id, s]));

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
async function predict(page, fault, status, stop) {
  await page.locator('.w-rt-setup select').selectOption(fault);
  await page.locator(`.w-rt-chip input[value="${status}"]`).check();
  await page.locator(`.w-rt-stop input[value="${stop}"]`).check();
  await page.getByRole('button', { name: 'Send the request' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('request-tracer simulator', () => {
  test('mounts on its lesson page with the recorded requests', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-rt-setup option')).toHaveCount(rec.scenarios.length);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('mounts on its Practice route and shows the good request', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.w-rt-request')).toContainText('POST /products/RR-SKU-0042/stock-adjustments HTTP/1.1');
    await expect(page.locator('.w-rt-request .is-changed, .w-rt-request .is-removed')).toHaveCount(0);
    expect(w.errors).toEqual([]);
  });

  test('keyboard only: inject "no token", predict, send, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    const sc = byId['no-token'];
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-rt-setup select');
    await page.keyboard.press('ArrowDown');   // "No Authorization header" follows the good request
    await expect(page.locator('.w-rt-setup select')).toHaveValue('no-token');
    await expect(page.locator('.w-rt-request .is-removed')).toContainText('Authorization');
    await tabTo(page, '.w-rt-chip input[value="200"]');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');   // 200 -> 400 -> 401
    await expect(page.locator('.w-rt-chip input[value="401"]')).toBeChecked();
    await tabTo(page, '.w-rt-stop input[value="security"]');
    await page.keyboard.press('Space');
    await expect(page.locator('.w-rt-stop input[value="security"]')).toBeChecked();
    await tabTo(page, '.w-rt-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-rt-feedback')).toContainText(`Status: right. You said 401; the service answered ${sc.response.status} ${sc.response.reason}`);
    await expect(page.locator('.w-rt-feedback')).toContainText('Where it stopped: right.');
    await expect(page.locator('.w-rt-head')).toContainText('www-authenticate: Bearer');
    const total = sc.trace.length + 2;
    await tabTo(page, '.w-rt-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < total; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-rt-reveal .stepper-count')).toHaveText(`Step ${total} of ${total}`);
    await expect(page.locator('.w-rt-reveal .stepper-explain')).toContainText(`The client receives ${sc.response.status} ${sc.response.reason}`);
    await expect(page.locator('.w-rt-layer.is-stop')).toContainText('Spring Security filter chain');
    await expect(page.locator('.w-rt-layer[data-id="dispatcher"]')).toHaveClass(/is-skipped/);
    await page.keyboard.press('r');
    await expect(page.locator('.w-rt-reveal .stepper-count')).toHaveText(`Step 0 of ${total}`);
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions use the recorded status and stage', async ({ page }) => {
    await open(page, SIM);
    await predict(page, 'unknown-version', 400, 'mapping');
    await expect(page.locator('.w-rt-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-rt-body')).toContainText(JSON.parse(byId['unknown-version'].response.body).detail);
    await predict(page, 'blank-reason', 500, 'handler');
    await expect(page.locator('.w-rt-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-rt-feedback')).toContainText(`Status: not quite. You said 500; the service answered ${byId['blank-reason'].response.status}`);
    await expect(page.locator('.w-rt-feedback')).toContainText('it was "Bean Validation"');
    await expect(page.locator('.w-rt-body')).toContainText('#/reason');
    await predict(page, 'wrong-method', 405, 'mapping');
    await expect(page.locator('.w-rt-head')).toContainText('allow: POST');
  });

  test('a prediction is required before sending', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Send the request' }).click();
    await expect(page.locator('.w-rt-feedback')).toContainText('Choose a status and a stage first');
    await expect(page.locator('.w-rt-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await predict(page, 'missing-int', 400, 'read');
      for (let n = 0; n < 9; n++) await page.locator('.w-rt-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await predict(page, 'read-only-token', 401, 'security');
      for (let n = 0; n < 4; n++) await page.locator('.w-rt-reveal .stepper-controls .btn').nth(1).click();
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

// Browser tests for the autoconfig-explorer simulator (lesson 3.2).
// Expectations come from the recorded condition reports, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'autoconfig-explorer';
const TITLE = 'Auto-configuration explorer';
const LESSON = '#/learn/m03/l3-2';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
const ROW_SOURCES = [1, 2, 3, 4, 5];   // the widget's ROWS, as indexes into rec.sources
// Toggle order of the run keys: micrometer, jackson, baseUrl, disabled, excluded, fakeClient, ownMapper
const DEFAULT_KEY = '0010000';
const applies = (key) => ROW_SOURCES.map((src) => !!(rec.runs[key].e[src] && rec.runs[key].e[src][0] === 1));
const condition = (key, src) => rec.runs[key].e[src] && rec.strings[(rec.runs[key].e[src][1][0] ?? rec.runs[key].e[src][2][0])];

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
async function predictWithMouse(page, answers) {
  for (let k = 0; k < answers.length; k++) await page.locator(`.w-ac-row:nth-child(${k + 1}) input[value="${answers[k] ? 1 : 0}"]`).check();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('autoconfig-explorer simulator', () => {
  test('mounts on its lesson page with the recorded reports', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-ac-row')).toHaveCount(ROW_SOURCES.length);
    await expect(page.locator('.w-ac-meta')).toContainText(`${Object.keys(rec.runs).length} real starts`);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('mounts on its Practice route', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.w-ac-cmd')).toContainText('--rasoi.paysetu.base-url=https://sandbox.paysetu.example/v1');
    expect(w.errors).toEqual([]);
  });

  test('keyboard only: change toggles, predict, check, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await skipToMain(page);
    // Micrometer: Boot's metrics module (third radio); the dev profile's fake client.
    await tabTo(page, '.w-ac-radios input[value="0"]');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.w-ac-radios input[value="2"]')).toBeChecked();
    const fake = page.locator('.w-ac-group').nth(2).locator('input[type="checkbox"]').first();
    await tabTo(page, '.w-ac-group:nth-of-type(3) input[type="checkbox"]:not([disabled])');
    await page.keyboard.press('Space');
    await expect(fake).toBeChecked();
    await expect(page.locator('.w-ac-cmd')).toContainText('--spring.profiles.active=dev');
    const key = '2010010';
    const want = applies(key);
    for (let k = 0; k < want.length; k++) {
      await tabTo(page, `.w-ac-row:nth-child(${k + 1}) input[value="1"]`);
      await page.keyboard.press(want[k] ? 'Space' : 'ArrowRight');
      await expect(page.locator(`.w-ac-row:nth-child(${k + 1}) input[value="${want[k] ? 1 : 0}"]`)).toBeChecked();
    }
    await tabTo(page, '.w-ac-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-ac-message')).toContainText(`${want.length} of ${want.length} right`);
    await expect(page.locator('.w-ac-summary')).toContainText(rec.strings[rec.runs[key].f[0]]);
    await tabTo(page, '.w-ac-replay .stepper-controls .btn-primary');
    const total = Number((await page.locator('.w-ac-replay .stepper-count').textContent()).match(/of (\d+)/)[1]);
    for (let n = 0; n < total; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-ac-replay .stepper-count')).toHaveText(`Step ${total} of ${total}`);
    await expect(page.locator('.w-ac-replay .stepper-explain')).toContainText('fake client from the dev profile');
    await page.keyboard.press('r');
    await expect(page.locator('.w-ac-replay .stepper-count')).toHaveText(`Step 0 of ${total}`);
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; the feedback quotes the deciding condition', async ({ page }) => {
    await open(page, SIM);
    const want = applies(DEFAULT_KEY);
    await predictWithMouse(page, want);
    await page.getByRole('button', { name: 'Check against the real report' }).click();
    await expect(page.locator('.w-ac-message')).toContainText(`${want.length} of ${want.length} right`);
    // MetricsConfiguration did not match: its row quotes the recorded condition.
    const metrics = ROW_SOURCES.indexOf(4);
    await expect(page.locator(`.w-ac-row:nth-child(${metrics + 1}) .w-ac-result`)).toContainText(condition(DEFAULT_KEY, 4));
    // One wrong answer: changing it hides the old result, and the new check marks that row.
    const client = ROW_SOURCES.indexOf(3);
    await page.locator(`.w-ac-row:nth-child(${client + 1}) input[value="${want[client] ? 0 : 1}"]`).check();
    await expect(page.locator('.w-ac-summary')).toBeHidden();
    await page.getByRole('button', { name: 'Check against the real report' }).click();
    await expect(page.locator('.w-ac-message')).toContainText(`${want.length - 1} of ${want.length} right`);
    await expect(page.locator(`.w-ac-row:nth-child(${client + 1})`)).toHaveClass(/is-wrong/);
    await expect(page.locator(`.w-ac-row:nth-child(${client + 1}) .w-ac-result`)).toContainText('Not quite.');
    await expect(page.locator(`.w-ac-row:nth-child(${client + 1}) .w-ac-result`)).toContainText(condition(DEFAULT_KEY, 3));
    // A user JsonMapper needs Jackson: the toggle is disabled until Jackson is on the classpath.
    const mapper = page.locator('.w-ac-group').nth(2).locator('input[type="checkbox"]').nth(1);
    await expect(mapper).toBeDisabled();
    await page.locator('.w-ac-group').first().locator('input[type="checkbox"]').check();
    await expect(mapper).toBeEnabled();
  });

  test('an unanswered prediction is not checked', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Check against the real report' }).click();
    await expect(page.locator('.w-ac-message')).toContainText('Choose Applies or Does not apply for every entry first');
    await expect(page.locator('.w-ac-result:visible')).toHaveCount(0);
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await predictWithMouse(page, applies(DEFAULT_KEY));
      await page.getByRole('button', { name: 'Check against the real report' }).click();
      await page.locator('.w-ac-replay .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await predictWithMouse(page, applies(DEFAULT_KEY).map((a, k) => (k === 2 ? !a : a)));
      await page.getByRole('button', { name: 'Check against the real report' }).click();
      for (let n = 0; n < 4; n++) await page.locator('.w-ac-replay .stepper-controls .btn').nth(1).click();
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

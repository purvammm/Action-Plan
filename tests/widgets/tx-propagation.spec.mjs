// Browser tests for the tx-propagation simulator (lesson 6.5).
// Expectations come from the recorded runs, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'tx-propagation';
const TITLE = 'Transaction propagation simulator';
const LESSON = '#/learn/m06/l6-5';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
const byId = Object.fromEntries(rec.scenarios.map((s) => [s.id, s]));
const kept = (id, table) => (byId[id].rows[table].length > 0 ? '1' : '0');
const callerSees = (id) => (byId[id].outcome === 'returned normally' ? 'normal' : /^UnexpectedRollbackException/.test(byId[id].outcome) ? 'unexpected' : 'thrown');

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
async function predict(page, id, answers) {
  await page.locator('.w-tx-setup select').selectOption(id);
  for (const [table, value] of Object.entries(answers)) await page.locator(`.w-tx-fs[data-table="${table}"] input[value="${value}"]`).check();
  await page.getByRole('button', { name: 'Run it' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('tx-propagation simulator', () => {
  test('mounts on its lesson page with the recorded runs', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-tx-setup option')).toHaveCount(rec.scenarios.length);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('mounts on its Practice route and shows the code that ran', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.w-tx-code')).toContainText('placeIgnoringLoyaltyFailure');
    for (const pre of await page.locator('.w-tx-code pre').all()) await expect(pre).not.toContainText('Trace.');
    expect(w.errors).toEqual([]);
  });

  test('keyboard only: predict REQUIRED with a caught failure, run, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    const id = 'required-inner-fails';
    const sc = byId[id];
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-tx-setup select');
    await expect(page.locator('.w-tx-setup select')).toHaveValue(id);
    // Radio groups: Tab enters a group, the arrow keys choose within it.
    await tabTo(page, '.w-tx-fs[data-table="orders"] input[value="1"]');
    await page.keyboard.press(kept(id, 'orders') === '1' ? 'Space' : 'ArrowRight');
    await tabTo(page, '.w-tx-fs[data-table="loyalty_points"] input[value="1"]');
    await page.keyboard.press(kept(id, 'loyalty_points') === '1' ? 'Space' : 'ArrowRight');
    await tabTo(page, '.w-tx-fs[data-table="caller"] input[value="normal"]');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-tx-fs[data-table="caller"] input[value="unexpected"]')).toBeChecked();
    await tabTo(page, '.w-tx-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-tx-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-tx-feedback')).toContainText('UnexpectedRollbackException');
    const total = sc.events.length;
    await tabTo(page, '.w-tx-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < total; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-tx-reveal .stepper-count')).toHaveText(`Step ${total} of ${total}`);
    await expect(page.locator('.w-tx-rows')).toBeVisible();
    await expect(page.locator('.w-tx-rows')).toContainText(sc.outcome);
    await expect(page.locator('.w-tx-tx').first()).toContainText('rolled back');
    await page.keyboard.press('r');
    await expect(page.locator('.w-tx-reveal .stepper-count')).toHaveText(`Step 0 of ${total}`);
    await expect(page.locator('.w-tx-rows')).toBeHidden();
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; REQUIRES_NEW shows two transactions and the proxies', async ({ page }) => {
    await open(page, SIM);
    const id = 'requires-new-outer-fails';
    const wrongOrders = kept(id, 'orders') === '1' ? '0' : '1';
    await predict(page, id, { orders: wrongOrders, audit_log: kept(id, 'audit_log'), caller: callerSees(id) });
    await expect(page.locator('.w-tx-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-tx-feedback .w-tx-verdict.bad')).toHaveCount(1);
    await expect(page.locator('.w-tx-feedback')).toContainText(`One row is left: ${byId[id].rows.audit_log[0]}`);
    const step = page.locator('.w-tx-reveal .stepper-controls .btn').nth(1);
    for (let n = 0; n < byId[id].events.length; n++) await step.click({ force: n === byId[id].events.length - 1 });
    await expect(page.locator('.w-tx-tx')).toHaveCount(2);
    await expect(page.locator('.w-tx-tx').nth(1)).toContainText('committed');
    await expect(page.locator('.w-tx-tx').nth(0)).toContainText('rolled back');
    await expect(page.locator('.w-tx-frame.is-proxy').first()).toBeVisible();
    // The same scenario predicted correctly.
    await predict(page, id, { orders: kept(id, 'orders'), audit_log: kept(id, 'audit_log'), caller: callerSees(id) });
    await expect(page.locator('.w-tx-feedback')).toHaveClass(/ok/);
    // Self-invocation: the stack shows no proxy between the two methods.
    await predict(page, 'self-invocation', { orders: kept('self-invocation', 'orders'), audit_log: kept('self-invocation', 'audit_log'), caller: callerSees('self-invocation') });
    const enters = byId['self-invocation'].events.findIndex((e, i, all) => e.k === 'enter' && all.slice(0, i).some((x) => x.k === 'enter'));
    for (let n = 0; n <= enters; n++) await step.click();
    await expect(page.locator('.w-tx-stack .w-tx-warn')).toContainText('a call on this');
  });

  test('a prediction is required before running', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Run it' }).click();
    await expect(page.locator('.w-tx-feedback')).toContainText('Answer every question first');
    await expect(page.locator('.w-tx-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      const id = 'requires-new-inner-fails';
      await predict(page, id, { orders: kept(id, 'orders'), audit_log: kept(id, 'audit_log'), caller: callerSees(id) });
      for (let n = 0; n < 12; n++) await page.locator('.w-tx-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      const id = 'requires-new-inner-fails';
      await predict(page, id, { orders: '0', audit_log: kept(id, 'audit_log'), caller: callerSees(id) });
      for (let n = 0; n < 12; n++) await page.locator('.w-tx-reveal .stepper-controls .btn').nth(1).click();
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

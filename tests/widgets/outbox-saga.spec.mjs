// Browser tests for the outbox-saga simulator (lesson 11.6), plus the cross-check of its model against
// labs/m11-saga's chaos test (research/models/outbox-saga.md, section 4).
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'outbox-saga';
const TITLE = 'Outbox and saga simulator';
const LESSON = '#/learn/m11/l11-6';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';

function model() {
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const defs = {};
  new Function('Widgets', `${read('src/app/00-util.js')}\n${read(`src/widgets/${ID}.js`)}`)({ register: (k, d) => (defs[k] = d) });
  return defs[ID].model;
}
const ALL_ON = { inbox: true, state: true, keys: true, trace: true };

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
async function predict(page, debits, saga, stock) {
  await page.locator(`input[name$="-debits"][value="${debits}"]`).check();
  await page.locator(`input[name$="-saga"][value="${saga}"]`).check();
  await page.locator(`input[name$="-stock"][value="${stock}"]`).check();
  await page.getByRole('button', { name: 'Run the order' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('outbox-saga simulator', () => {
  test('cross-check: with every guard on, all 48 single-order runs keep the chaos test\'s invariants', () => {
    const m = model();
    let runs = 0;
    for (const crash of [false, true])
      for (const dup of ['none', 'reserved', 'final'])
        for (const timeout of [false, true])
          for (const answer of ['captured', 'declined', 'late', 'very-late']) {
            const { result, steps } = m.simulate(m.singlePlan({ answer, crash, dup, timeout, guards: ALL_ON }));
            const broken = result.checks.filter((c) => c.bad).map((c) => c.id);
            expect(broken, JSON.stringify({ crash, dup, timeout, answer })).toEqual([]);
            expect(result.checks).toHaveLength(9);
            expect(result.per[0].traces).toBe(1);
            expect(steps.length).toBeGreaterThan(5);
            const want = answer === 'declined' ? 'CANCELLED' : answer === 'very-late' ? 'REFUNDED' : 'COMPLETED';
            expect(result.per[0].saga).toBe(want);
            runs++;
          }
    expect(runs).toBe(48);
  });

  test('cross-check: the lab\'s 1,000-order chaos mix ends as the lab\'s solution and starter did', () => {
    const m = model();
    const run = (guards) => m.simulate({ ...m.labMix(1000), guards, record: false }).result;
    const solution = run(ALL_ON);
    expect(solution.outcomes).toEqual({ COMPLETED: 946, CANCELLED: 34, REFUNDED: 20, other: 0 });
    expect(solution.checks.filter((c) => c.bad)).toEqual([]);
    expect(solution.counters).toMatchObject({ timeouts: 50, pending: 60, declines: 20, outOfStock: 14 });
    expect(solution.compensations).toBe(40);
    expect(solution.counters.relayCrashes).toBeGreaterThan(0);
    // The lab's run: 419 rows sent twice, 385 duplicate deliveries. The model stays within 5 % of both
    // (its crash count is not compared; research/models/outbox-saga.md explains why).
    expect(Math.abs(solution.counters.rowsResent - 419) / 419).toBeLessThan(0.05);
    expect(Math.abs(solution.counters.duplicates - 385) / 385).toBeLessThan(0.05);
    // The lab's last line: 1000 of 1000 orders are one connected trace.
    expect(solution.checks.find((c) => c.id === 'trace').bad).toBe(0);
    // Without the idempotency key (the starter's step 2 gap): the 50 slow payers are debited more than once.
    const noKeys = run({ ...ALL_ON, keys: false });
    expect(noKeys.checks.find((c) => c.id === 'charged-twice').bad).toBe(50);
    expect(noKeys.counters.timeouts).toBe(150);
    // Without the relay's trace context (the starter's step 5 gap): 0 of 1000 orders are one connected trace,
    // and nothing else breaks.
    const noTrace = run({ ...ALL_ON, trace: false });
    expect(noTrace.checks.filter((c) => c.bad).map((c) => [c.id, c.bad])).toEqual([['trace', 1000]]);
    expect(noTrace.outcomes).toEqual(solution.outcomes);
    // Same settings, same result: the model is deterministic.
    expect(JSON.stringify(run(ALL_ON).outcomes)).toBe(JSON.stringify(solution.outcomes));
  });

  test('mounts on its lesson page', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Simulated with a documented model');
    await expect(page.locator('.w-saga-setup input[type="checkbox"]')).toHaveCount(6);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('keyboard only: the double charge without keys, predicted, stepped to the end and reset', async ({ page }) => {
    const w = watch(page);
    const m = model();
    const { steps } = m.simulate(m.singlePlan({ answer: 'captured', crash: false, dup: 'none', timeout: true, guards: { inbox: true, state: true, keys: false } }));
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, 'input[id$="-timeout"]');
    await expect(page.locator('input[id$="-timeout"]')).toBeChecked();
    await expect(page.locator('input[id$="-g-keys"]')).not.toBeChecked();
    // Radio groups: Tab enters a group on its first option, the arrow keys move within it.
    await tabTo(page, 'input[name$="-debits"][value="0"]');
    for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[name$="-debits"][value="3"]')).toBeChecked();
    await tabTo(page, 'input[name$="-saga"][value="COMPLETED"]');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[name$="-saga"][value="CANCELLED"]')).toBeChecked();
    await tabTo(page, 'input[name$="-stock"][value="yes"]');
    await page.keyboard.press('Space');
    await tabTo(page, '.w-saga-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-saga-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-saga-feedback')).toContainText('debited Ananya 3 times');
    await tabTo(page, '.w-saga-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < steps.length; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-saga-reveal .stepper-count')).toHaveText(`Step ${steps.length} of ${steps.length}`);
    await expect(page.locator('.w-saga-checks')).toBeVisible();
    await expect(page.locator('.w-saga-checklist li.bad')).toHaveCount(2);
    await expect(page.locator('.w-saga-checks')).toContainText('FAIL');
    await page.keyboard.press('r');
    await expect(page.locator('.w-saga-reveal .stepper-count')).toHaveText(`Step 0 of ${steps.length}`);
    await expect(page.locator('.w-saga-checks')).toBeHidden();
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; the guards absorb a crash, a duplicate and a late capture', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'All guards on' }).click();
    await page.locator('input[id$="-crash"]').check();
    await page.locator('select[id$="-dup"]').selectOption('reserved');
    await page.locator('select[id$="-ans"]').selectOption('very-late');
    // Wrong: the saga is cancelled at the deadline and refunded when PaySetu captures late.
    await predict(page, '2', 'COMPLETED', 'yes');
    await expect(page.locator('.w-saga-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-saga-feedback .w-saga-verdict.bad')).toHaveCount(2);
    await expect(page.locator('.w-saga-feedback')).toContainText('REFUNDED');
    // Right this time.
    await predict(page, '1', 'REFUNDED', 'yes');
    await expect(page.locator('.w-saga-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-saga-feedback')).toContainText('Every invariant');
    const step = page.locator('.w-saga-reveal .stepper-controls .btn').nth(1);
    const total = Number((await page.locator('.w-saga-reveal .stepper-count').innerText()).split(' of ')[1]);
    for (let n = 0; n < total; n++) await step.click({ force: n === total - 1 });
    await expect(page.locator('.w-saga-checklist li.ok')).toHaveCount(9);
    await expect(page.locator('.w-saga-card.is-trace')).toContainText('the order\'s own');
    await expect(page.locator('.w-saga-card.is-kafka')).toContainText('(resent)');
    await expect(page.locator('.w-saga-card.is-kafka')).toContainText('(copy)');
    // The cross-check against the chaos test, in the page.
    await page.locator('.w-saga-mix summary').click();
    await page.getByRole('button', { name: /Run the 1,000 orders/ }).click();
    await expect(page.locator('.w-saga-mix-out')).toContainText('946');
    await expect(page.locator('.w-saga-mix-out li.bad')).toHaveCount(0);
    await expect(page.locator('.w-saga-mix-out li.ok')).toHaveCount(9);
    // The starter's step 5 gap: without the relay's trace context, no order is one connected trace.
    await page.locator('input[id$="-g-trace"]').uncheck();
    await expect(page.locator('.w-saga-mix')).toHaveAttribute('open', '');
    await page.getByRole('button', { name: /Run the 1,000 orders/ }).click();
    await expect(page.locator('.w-saga-mix-out li.bad')).toHaveCount(1);
    await expect(page.locator('.w-saga-mix-out li.bad')).toContainText('1000 orders that are not one connected trace');
  });

  test('a prediction is required before running', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Run the order' }).click();
    await expect(page.locator('.w-saga-feedback')).toContainText('Answer all three questions first');
    await expect(page.locator('.w-saga-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await predict(page, '3', 'CANCELLED', 'yes');
      for (let n = 0; n < 6; n++) await page.locator('.w-saga-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await page.getByRole('button', { name: 'All guards off' }).click();
      await page.locator('input[id$="-crash"]').check();
      await predict(page, '2', 'COMPLETED', 'no');
      for (let n = 0; n < 8; n++) await page.locator('.w-saga-reveal .stepper-controls .btn').nth(1).click();
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }
});

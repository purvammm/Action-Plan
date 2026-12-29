// Browser tests for the isolation-lab simulator (lesson 5.4).
// Expectations come from the PostgreSQL recording, so the tests follow a re-recorded run.
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'isolation-lab';
const TITLE = 'Isolation anomaly lab';
const LESSON = '#/learn/m05/l5-4';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';
const rec = JSON.parse(fs.readFileSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url), 'utf8'));
const byId = Object.fromEntries(rec.scenarios.map((s) => [s.id, s]));
const run = (sc, schedule, level) => byId[sc].runs[schedule][level];

// The widget's explanation functions, loaded the way the build concatenates the app: src/app/00-util.js first.
function model() {
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const defs = {};
  new Function('Widgets', `${read('src/app/00-util.js')}\n${read(`src/widgets/${ID}.js`)}`)({ register: (k, d) => (defs[k] = d) });
  return defs[ID].model;
}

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
async function schedule(page, letters) {
  await page.getByRole('button', { name: 'Clear' }).click({ force: true });
  for (const c of letters) await page.locator(`.w-iso-next[data-s="${c}"]`).click();
}
async function predict(page, outcome, waited) {
  await page.locator(`input[name$="-outcome"][value="${outcome}"]`).check();
  await page.locator(`input[name$="-wait"][value="${waited ? '1' : '0'}"]`).check();
  await page.getByRole('button', { name: 'Run on PostgreSQL' }).click();
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('isolation-lab simulator', () => {
  test('the recording covers every schedule of every scenario at three levels', () => {
    const count = (a, b) => {
      const f = (n) => (n <= 1 ? 1 : n * f(n - 1));
      return f(a + b) / (f(a) * f(b));
    };
    let runs = 0;
    for (const sc of rec.scenarios) {
      expect(Object.keys(sc.runs)).toHaveLength(count(sc.steps.A.length, sc.steps.B.length));
      for (const lv of Object.values(sc.runs)) {
        expect(Object.keys(lv).sort()).toEqual(['rc', 'rr', 'ser']);
        runs += 3;
      }
    }
    expect(runs).toBe(rec.meta.runs);
    // What lesson 5.4 says, as PostgreSQL recorded it.
    expect(run('lost-update', 'ABABAB', 'rc').o).toBe('lost-update');
    expect(run('lost-update', 'ABABAB', 'rr').o).toBe('serialization-failure');
    expect(run('conditional-update', 'ABAB', 'rc').o).toBe('none');
    expect(run('write-skew', 'ABABAB', 'rr').o).toBe('write-skew');
    expect(run('write-skew', 'ABABAB', 'ser').o).toBe('serialization-failure');
    expect(run('phantom', 'ABBAA', 'rc').o).toBe('phantom');
    expect(run('phantom', 'ABBAA', 'rr').o).toBe('none');
    expect(fs.statSync(new URL(`../../research/recordings/${ID}.json`, import.meta.url)).size).toBeLessThan(100 * 1024);
  });

  test('every recorded event of every run is explained in words', () => {
    const { explainEvents, verdictWhy } = model();
    let events = 0;
    for (const sc of rec.scenarios)
      for (const [schedule, levels] of Object.entries(sc.runs))
        for (const [level, r] of Object.entries(levels)) {
          const notes = explainEvents(sc.id, level, r, sc.text, sc.labels);
          expect(notes).toHaveLength(r.e.length);
          notes.forEach((n, i) => expect(n.length, `${sc.id} ${schedule} ${level} event ${i}`).toBeGreaterThan(30));
          expect(verdictWhy(sc.id, level, r, sc.text).length).toBeGreaterThan(30);
          events += notes.length;
        }
    expect(events).toBeGreaterThan(1000);
  });

  test('mounts on its lesson page with the recorded runs', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Recorded from a real run');
    await expect(page.locator('.w-iso-setup option')).toHaveCount(rec.scenarios.length);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('keyboard only: schedule the lost update, predict, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    const r = run('lost-update', 'ABABAB', 'rc');
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-iso-setup select');
    await expect(page.locator('.w-iso-setup select')).toHaveValue('lost-update');
    for (const c of 'ABABAB') {
      await tabTo(page, `.w-iso-next[data-s="${c}"]`);
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('.w-iso-slot')).toHaveCount(6);
    await expect(page.locator('.w-iso-status')).toContainText('Schedule complete');
    await tabTo(page, '.w-iso-levels button[data-v="rc"]');
    await page.keyboard.press('Space');
    // Radio groups: Tab enters a group, the arrow keys choose within it.
    await tabTo(page, 'input[name$="-outcome"][value="lost-update"]');
    await page.keyboard.press('Space');
    await tabTo(page, 'input[name$="-wait"][value="1"]');
    await page.keyboard.press('Space');
    await tabTo(page, '.w-iso-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-iso-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-iso-feedback')).toContainText('lost update');
    const total = r.e.length;
    await tabTo(page, '.w-iso-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < total; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-iso-reveal .stepper-count')).toHaveText(`Step ${total} of ${total}`);
    await expect(page.locator('.w-iso-final')).toBeVisible();
    await expect(page.locator('.w-iso-final')).toContainText(r.f);
    await expect(page.locator('.w-iso-ev:visible')).toHaveCount(total);
    await page.keyboard.press('r');
    await expect(page.locator('.w-iso-reveal .stepper-count')).toHaveText(`Step 0 of ${total}`);
    await expect(page.locator('.w-iso-final')).toBeHidden();
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; a serialisation failure shows the error and the retry', async ({ page }) => {
    await open(page, SIM);
    await page.locator('.w-iso-setup select').selectOption('write-skew');
    await schedule(page, 'ABABAB');
    await page.locator('.w-iso-levels button[data-v="rr"]').click();
    // Wrong: at REPEATABLE READ write skew goes through silently.
    await predict(page, 'serialization-failure', false);
    await expect(page.locator('.w-iso-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-iso-feedback .w-iso-verdict.bad')).toHaveCount(1);
    await expect(page.locator('.w-iso-feedback')).toContainText('write skew');
    await expect(page.locator('.w-iso-compare tbody tr')).toHaveCount(3);
    // Right, at SERIALIZABLE: B fails with 40001 and its retry refuses the break.
    await page.locator('.w-iso-levels button[data-v="ser"]').click();
    await expect(page.locator('.w-iso-reveal')).toBeHidden();
    const r = run('write-skew', 'ABABAB', 'ser');
    await predict(page, r.o, !!r.w);
    await expect(page.locator('.w-iso-feedback')).toHaveClass(/ok/);
    const step = page.locator('.w-iso-reveal .stepper-controls .btn').nth(1);
    for (let n = 0; n < r.e.length; n++) await step.click({ force: n === r.e.length - 1 });
    await expect(page.locator('.w-iso-ev.k-err')).toContainText('40001');
    await expect(page.locator('.w-iso-ev.k-retry')).toBeVisible();
    await expect(page.locator('.w-iso-final')).toContainText('riders on shift at PNQ-BANER: 1');
  });

  test('a complete schedule and a prediction are required before running', async ({ page }) => {
    await open(page, SIM);
    await page.locator('.w-iso-next[data-s="A"]').click();
    await page.getByRole('button', { name: 'Run on PostgreSQL' }).click();
    await expect(page.locator('.w-iso-feedback')).toContainText('Schedule every step first');
    await page.getByRole('button', { name: 'A, then B' }).click();
    await page.getByRole('button', { name: 'Run on PostgreSQL' }).click();
    await expect(page.locator('.w-iso-feedback')).toContainText('Answer both questions first');
    await expect(page.locator('.w-iso-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await schedule(page, 'ABBABA');
      const r = run('lost-update', 'ABBABA', 'rc');
      await predict(page, r.o, !!r.w);
      for (let n = 0; n < 4; n++) await page.locator('.w-iso-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await page.locator('.w-iso-setup select').selectOption('for-update');
      await schedule(page, 'ABABAB');
      await page.locator('.w-iso-levels button[data-v="rr"]').click();
      await predict(page, 'none', true);
      for (let n = 0; n < 7; n++) await page.locator('.w-iso-reveal .stepper-controls .btn').nth(1).click();
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }

  test('on its lesson page at 390 x 844 in the dark theme the widget fits the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, LESSON, { theme: 'dark' });
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    const fits = await page.evaluate(() => {
      const sim = document.querySelector('.sim');
      const r = sim.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth + 0.5 && sim.scrollWidth <= sim.clientWidth + 1;
    });
    expect(fits).toBe(true);
  });
});

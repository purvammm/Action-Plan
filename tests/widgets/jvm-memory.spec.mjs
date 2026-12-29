// Browser tests for the jvm-memory calculator (lesson 12.3), plus a check of its arithmetic against
// what JDK 25.0.5 printed with -XX:+PrintFlagsFinal (research/models/jvm-memory.md).
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'jvm-memory';
const TITLE = 'JVM container memory calculator';
const LESSON = '#/learn/m12/l12-3';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';

// The widget's own model, loaded the way the build concatenates the app: src/app/00-util.js first.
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
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('jvm-memory calculator', () => {
  test('the heap arithmetic matches JDK 25.0.5 PrintFlagsFinal', () => {
    const m = model();
    // [limit MiB, CPUs, settings, collector the JVM chose, MaxHeapSize MiB it printed]
    const rows = [
      [128, 1, {}, 'serial', 64], [200, 1, {}, 'serial', 100], [248, 1, {}, 'serial', 124], [249, 1, {}, 'serial', 126],
      [256, 1, {}, 'serial', 126], [300, 1, {}, 'serial', 126], [400, 1, {}, 'serial', 126], [512, 1, {}, 'serial', 128],
      [768, 1, {}, 'serial', 192], [777, 1, {}, 'serial', 196], [1024, 1, {}, 'serial', 256], [1001, 1, {}, 'serial', 252],
      [1001, 2, {}, 'g1', 252], [1536, 2, {}, 'g1', 384], [1792, 2, {}, 'g1', 448], [2048, 2, {}, 'g1', 512], [2050, 2, {}, 'g1', 514],
      [3072, 2, {}, 'g1', 768], [3001, 4, {}, 'g1', 752], [4096, 4, {}, 'g1', 1024], [4097, 2, {}, 'g1', 1026], [8192, 4, {}, 'g1', 2048],
      [8193, 4, {}, 'g1', 2050], [9000, 4, {}, 'g1', 2250], [16385, 4, {}, 'g1', 4100], [20001, 4, {}, 'g1', 5004], [33000, 8, {}, 'g1', 8256],
      [128, 1, { pct: 75 }, 'serial', 64], [200, 1, { pct: 75 }, 'serial', 100], [250, 1, { pct: 75 }, 'serial', 188], [300, 1, { pct: 75 }, 'serial', 226],
      [512, 1, { pct: 75 }, 'serial', 384], [1024, 1, { pct: 75 }, 'serial', 768], [1024, 1, { pct: 60 }, 'serial', 616], [1024, 1, { pct: 50 }, 'serial', 512],
      [1024, 2, { mode: 'xmx', xmx: 333 }, 'g1', 334], [1024, 2, { mode: 'xmx', xmx: 515 }, 'serial', 516], [4096, 2, { mode: 'xmx', xmx: 1001 }, 'parallel', 1002],
      [4096, 2, { mode: 'xmx', xmx: 2049 }, 'g1', 2050], [8192, 2, { mode: 'xmx', xmx: 5001 }, 'g1', 5004], [8192, 2, { mode: 'xmx', xmx: 5001 }, 'serial', 5002], [16384, 2, { mode: 'xmx', xmx: 9001 }, 'g1', 9008],
    ];
    for (const [limit, cpus, extra, gc, heap] of rows) {
      const b = m.budget({ limit, cpus, mode: 'pct', pct: 25, gc, ...extra });
      expect(b.heap, `${limit} MiB, ${cpus} CPU, ${JSON.stringify(extra)}`).toBe(heap);
    }
    // JDK 25's collector choice inside a container: G1 only from 2 CPUs and 1,792 MB.
    expect(m.defaultCollector(1024, 2)).toBe('serial');
    expect(m.defaultCollector(1792, 2)).toBe('g1');
    expect(m.defaultCollector(4096, 1)).toBe('serial');
    // The lesson's numbers: 75 % of 1 GiB with 330 MB outside the heap is over the limit; 60 % fits under it.
    expect(m.budget({ limit: 1024, cpus: 2, pct: 75, outside: 'nmt', nmt: 330 }).risk).toBe('over');
    expect(m.budget({ limit: 1024, cpus: 2, pct: 60, outside: 'nmt', nmt: 330 }).headroom).toBeGreaterThan(0);
    // Direct buffers above MaxDirectMemorySize are counted at the cap.
    const capped = m.budget({ limit: 1024, cpus: 2, pct: 60, direct: 200, directCap: 64 });
    expect(capped.directOom).toBe(true);
    expect(capped.direct).toBe(64);
  });

  test('mounts on its lesson page', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Simulated with a documented model');
    await expect(page.locator('.w-jvm-presets button')).toHaveCount(5);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('keyboard only: load the IPL preset, predict, step to the end and reset', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-jvm-presets button[data-p="ipl"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-jvm-presets button[data-p="ipl"]')).toHaveAttribute('aria-pressed', 'true');
    await tabTo(page, 'input[name$="-risk"][value="over"]');
    await page.keyboard.press('Space');
    await tabTo(page, '.w-jvm-guess input');
    await page.keyboard.type('768');
    await tabTo(page, '.w-jvm-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-jvm-feedback')).toHaveClass(/ok/);
    await expect(page.locator('.w-jvm-feedback')).toContainText('1,098 MB');
    await tabTo(page, '.w-jvm-reveal .stepper-controls .btn-primary');
    for (let n = 0; n < 4; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-jvm-reveal .stepper-count')).toHaveText('Step 4 of 4');
    await expect(page.locator('.w-jvm-reveal .stepper-explain')).toContainText('74 MB over');
    await page.keyboard.press('r');
    await expect(page.locator('.w-jvm-reveal .stepper-count')).toHaveText('Step 0 of 4');
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; the itemised budget adds up area by area', async ({ page }) => {
    await open(page, SIM);
    await page.locator('.w-jvm-presets button[data-p="recorded"]').click();
    await page.locator('input[name$="-risk"][value="over"]').check();
    await page.locator('.w-jvm-guess input').fill('700');
    await page.getByRole('button', { name: 'Work it out' }).click();
    await expect(page.locator('.w-jvm-feedback')).toHaveClass(/bad/);
    await expect(page.locator('.w-jvm-feedback .w-jvm-verdict.bad')).toHaveCount(2);
    await expect(page.locator('.w-jvm-feedback')).toContainText('HotSpot picks 616 MiB');
    await page.locator('input[name$="-risk"][value="fits"]').check();
    await page.getByRole('button', { name: 'Work it out' }).click();
    await expect(page.locator('.w-jvm-feedback .w-jvm-verdict.ok')).toHaveCount(1);
    for (let n = 0; n < 9; n++) await page.locator('.w-jvm-reveal .stepper-controls .btn').nth(1).click({ force: n === 8 });
    await expect(page.locator('.w-jvm-reveal .stepper-count')).toHaveText('Step 9 of 9');
    await expect(page.locator('.w-jvm-legend li')).toHaveCount(7);
    await expect(page.locator('.w-jvm-legend .w-jvm-dim')).toHaveCount(0);
    await page.locator('.w-jvm-details summary').click();
    await expect(page.locator('.w-jvm-table .w-jvm-total')).toContainText('803.2 MB');
    // Changing an input clears the reveal: predict again before the next answer.
    await page.locator('[data-k="limit"] input').fill('768');
    await page.locator('[data-k="limit"] input').press('Tab');
    await expect(page.locator('.w-jvm-reveal')).toBeHidden();
  });

  test('a prediction is required before the arithmetic is shown', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Work it out' }).click();
    await expect(page.locator('.w-jvm-feedback')).toContainText('Choose what happens to the pod first');
    await expect(page.locator('.w-jvm-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      await page.locator('.w-jvm-presets button[data-p="tiny"]').click();
      await page.locator('input[name$="-risk"][value="over"]').check();
      await page.getByRole('button', { name: 'Work it out' }).click();
      for (let n = 0; n < 9; n++) await page.locator('.w-jvm-reveal .stepper-controls .btn').nth(1).click({ force: n === 8 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      await page.locator('.w-jvm-presets button[data-p="recorded"]').click();
      await page.locator('input[name$="-risk"][value="fits"]').check();
      await page.getByRole('button', { name: 'Work it out' }).click();
      for (let n = 0; n < 6; n++) await page.locator('.w-jvm-reveal .stepper-controls .btn').nth(1).click();
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }
});

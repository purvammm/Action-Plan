// Browser tests for the course app (brief B9). They open the built single file over
// file://, as a learner does by double-click, and check behaviour, storage, layout,
// keyboard use, accessibility, console errors and network requests.
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { courseUrl, open, onboardedState, stored, watch, waitReady, COURSE_HTML, expect } from './helpers.mjs';

const DATA = (() => {
  // The data block is gzip+base64 inside the HTML; read it once for test parameters.
  const html = fs.readFileSync(COURSE_HTML, 'utf8');
  const m = html.match(/<script type="application\/octet-stream" id="course-data" data-encoding="gzip-base64">([^<]+)<\/script>/);
  return JSON.parse(zlib.gunzipSync(Buffer.from(m[1], 'base64')).toString('utf8'));
})();

const PAST = '2026-01-01'; // a due date that is in the past for any test run

// Saves are debounced (about 300 ms, restarted by every change), so wait for the value.
async function storedWhen(page, check, timeout = 5000) {
  let last;
  await expect.poll(async () => { last = await stored(page); try { return !!check(last); } catch { return false; } }, { timeout }).toBe(true);
  return last;
}

// Answers whatever question is on screen with the first possible input, so that
// Check can be pressed. Correctness does not matter for these tests.
async function answerAnything(q) {
  const choice = q.locator('input[type=radio], input[type=checkbox]');
  if (await choice.count()) return choice.first().check();
  const selects = q.locator('select');
  const n = await selects.count();
  if (n) {
    for (let k = 0; k < n; k++) await selects.nth(k).selectOption({ index: 1 });
    return;
  }
  if (await q.locator('.order-item').count()) return q.locator('.order-item').first().locator('button').nth(1).click();
  if (await q.locator('button.code-line').count()) return q.locator('button.code-line').first().click();
  const text = q.locator('input[type=text], textarea');
  const t = await text.count();
  for (let k = 0; k < t; k++) await text.nth(k).fill('x');
}

test.describe('first run and saved progress', () => {
  test('first run: the welcome screen sets up the plan and lands on Today', async ({ page }) => {
    const w = watch(page);
    await page.goto(courseUrl());
    await waitReady(page);
    await expect(page).toHaveURL(/#\/welcome$/);
    await expect(page.getByLabel('Your name')).toHaveValue('Purvam');
    await page.getByLabel('Your name').fill('Purvam P');
    await page.getByRole('button', { name: /Start the course/ }).click();
    await expect(page).toHaveURL(/#\/today/);
    await expect(page.locator('main')).toContainText('Purvam P');
    const s = await storedWhen(page, (x) => x.profile.onboarded);
    expect(s.schemaVersion).toBe(1);
    expect(s.profile).toMatchObject({ name: 'Purvam P', onboarded: true });
    expect(s.settings.pace).toBe('standard');
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('a finished lesson stays finished after a reload, and its flashcards join the deck', async ({ page }) => {
    await open(page, '#/learn/m01/l1-3');
    await page.getByRole('button', { name: 'Mark complete' }).first().click();
    await expect(page.getByRole('button', { name: 'Completed' }).first()).toBeVisible();
    await storedWhen(page, (x) => x.lessons['l1-3'].done);
    await page.reload();
    await waitReady(page);
    await expect(page.getByRole('button', { name: 'Completed' }).first()).toBeVisible();
    const s = await stored(page);
    expect(s.lessons['l1-3'].done).toBe(true);
    const cards = Object.keys(s.cards).filter((k) => k.startsWith('l1-3-c'));
    expect(cards.length).toBeGreaterThanOrEqual(2);
  });

  test('a module quiz attempt is saved with its answers, score and time', async ({ page }) => {
    await open(page, '#/practice/quiz/m02');
    const total = DATA.modules.find((m) => m.id === 'm02').quiz.length;
    for (let i = 0; i < total; i++) {
      const q = page.locator('.quiz .q').first();
      await answerAnything(q);
      await q.getByRole('button', { name: /^(Check|Reveal model answer)$/ }).click();
      await expect(q.locator('.q-feedback')).toBeVisible();
      await page.getByRole('button', { name: /Next question|See results/ }).click();
    }
    await expect(page.locator('.score-big')).toBeVisible();
    const s = await storedWhen(page, (x) => x.quiz.attempts.some((y) => y.q === 'm02'));
    const a = s.quiz.attempts.find((x) => x.q === 'm02');
    expect(a).toBeTruthy();
    expect(a.total).toBe(total);
    expect(Object.keys(a.ans).length).toBe(total);
    expect(typeof a.score).toBe('number');
    expect(a.secs).toBeGreaterThanOrEqual(0);
  });

  test('flashcards: Good on a new card is due in 1 day, Easy in 3, Again comes back in the same session', async ({ page }) => {
    const card = { e: 2.5, i: 0, d: PAST, r: 0, l: 0, at: null, n: 0 };
    const state = onboardedState({ cards: { 'l1-3-c1': { ...card }, 'l1-3-c2': { ...card }, 'l1-3-c3': { ...card } } });
    await open(page, '#/practice/cards', { state });
    const iso = (offset) => page.evaluate((o) => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, offset);
    await page.locator('.flash-card').focus();
    await page.keyboard.press('Space'); // flip
    await expect(page.locator('.rate-row')).toBeVisible();
    await page.keyboard.press('3'); // Good
    await page.keyboard.press('Space');
    await page.keyboard.press('4'); // Easy
    await page.keyboard.press('Space');
    await page.keyboard.press('1'); // Again: shown again in this session
    await expect(page.locator('.flash-card')).toBeVisible();
    const s = await storedWhen(page, (x) => x.cards['l1-3-c3'].n >= 1);
    expect(s.cards['l1-3-c1']).toMatchObject({ i: 1, r: 1, d: await iso(1) });
    expect(s.cards['l1-3-c2']).toMatchObject({ i: 3, r: 1, d: await iso(3) });
    expect(s.cards['l1-3-c2'].e).toBeCloseTo(2.65, 5);
    expect(s.cards['l1-3-c3']).toMatchObject({ i: 1, r: 0, d: await iso(1) });
    expect(s.cards['l1-3-c3'].e).toBeCloseTo(2.3, 5);
  });

  test('export, reset, then import restores everything', async ({ page }) => {
    const state = onboardedState({
      lessons: { 'l1-1': { done: true, at: '2026-12-01T10:00:00.000Z' }, 'l1-2': { done: true, at: '2026-12-02T10:00:00.000Z' } },
      notes: { 'l1-1': 'SDKMAN! keeps several JDKs side by side.' },
      cards: { 'l1-1-c1': { e: 2.5, i: 3, d: '2026-12-31', r: 2, l: 0, at: null, n: 2 } },
      quiz: { attempts: [{ q: 'm01', at: '2026-12-03T10:00:00.000Z', ans: {}, score: 12, total: 15, secs: 600 }], wrong: {} },
      settings: { theme: 'dark', pace: 'intensive' },
    });
    await open(page, '#/settings', { state });
    const before = await stored(page);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export progress/ }).click()]);
    expect(download.suggestedFilename()).toMatch(/^spring-boot-course-progress-\d{4}-\d{2}-\d{2}\.json$/);
    const file = await download.path();
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toBeTruthy();

    await page.getByRole('button', { name: 'Reset all progress' }).click();
    await page.getByRole('button', { name: 'Skip backup' }).click();
    await page.getByLabel('Type RESET to confirm').fill('RESET');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page).toHaveURL(/#\/welcome/);
    await storedWhen(page, (x) => !x.lessons['l1-1']);

    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup file' }).click()]);
    await chooser.setFiles(file);
    await expect(page.getByRole('dialog')).toContainText('Import progress');
    await page.getByRole('button', { name: 'Replace' }).click();
    await expect(page).toHaveURL(/#\/today/);
    const after = await storedWhen(page, (x) => x.lessons['l1-1']?.done && x.profile.onboarded);
    for (const k of ['profile', 'settings', 'lessons', 'notes', 'cards', 'quiz', 'sessions', 'labs', 'projects']) expect(after[k]).toEqual(before[k]);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('a second tab picks up changes from the first instead of overwriting them', async ({ context }) => {
    const a = await context.newPage();
    await open(a, '#/learn/m01/l1-4');
    const b = await context.newPage();
    await b.goto(courseUrl('#/learn/m01/l1-5'));
    await waitReady(b);
    await a.getByRole('button', { name: 'Mark complete' }).first().click();
    await storedWhen(a, (x) => x.lessons['l1-4']?.done);
    await b.waitForTimeout(200); // the storage event reaches the second tab
    await b.getByRole('button', { name: 'Mark complete' }).first().click();
    const s = await storedWhen(b, (x) => x.lessons['l1-5']?.done);
    expect(s.lessons['l1-4']?.done).toBe(true);
  });

  test('blocked storage: a banner explains it and the app keeps working in memory', async ({ page }) => {
    const w = watch(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
    });
    await page.goto(courseUrl());
    await waitReady(page);
    await expect(page.getByRole('alert').filter({ hasText: 'Progress cannot be saved' })).toBeVisible();
    await page.getByRole('button', { name: /Start the course/ }).click();
    await expect(page).toHaveURL(/#\/today/);
    await page.goto(courseUrl('#/learn/m01/l1-1'));
    await page.getByRole('button', { name: 'Mark complete' }).first().click();
    await expect(page.getByRole('button', { name: 'Completed' }).first()).toBeVisible();
    expect(w.errors).toEqual([]);
  });
});

// Every screen, on a laptop and on a phone: no console errors, no network requests,
// no page-level sideways scrolling, and the right navigation for the width.
const ROUTES = [
  '#/today', '#/session/s001', '#/plan', '#/learn', '#/learn/m06', '#/learn/m06/l6-3', '#/learn/m05/lab/lab-m05-inventory', '#/learn/m04/closing',
  '#/practice', '#/practice/quiz/m03', '#/practice/mixed/week-1', '#/practice/cards', '#/practice/drills', '#/practice/drills/dr-duplicate-upi',
  '#/practice/exercises/ex-returns-api', '#/practice/labs', '#/practice/sims', '#/practice/sims/n-plus-one', '#/projects', '#/projects/P4',
  '#/interview', '#/interview/q/iq-java-01', '#/interview/mock', '#/interview/mock/deep-dive', '#/interview/star', '#/interview/certs',
  '#/reference', '#/reference/glossary', '#/reference/cheatsheets/cs-jpa-fetching', '#/reference/commands', '#/reference/migration',
  '#/reference/annotations', '#/reference/readiness', '#/progress', '#/notes', '#/settings', '#/settings/sources',
];
for (const vp of [{ name: 'laptop 1440x900', width: 1440, height: 900, phone: false }, { name: 'phone 390x844', width: 390, height: 844, phone: true }]) {
  test(`navigation on a ${vp.name}: every screen renders cleanly`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const w = watch(page);
    await open(page, '#/today');
    if (vp.phone) {
      await expect(page.locator('.tabbar')).toBeVisible();
      await expect(page.locator('.sidebar')).toBeHidden();
    } else {
      await expect(page.locator('.sidebar')).toBeVisible();
      await expect(page.locator('.tabbar')).toBeHidden();
    }
    const problems = [];
    for (const r of ROUTES) {
      await page.goto(courseUrl(r));
      await expect(page.locator('main h1').first()).toBeVisible();
      const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      if (sw > iw) problems.push(`${r}: page is ${sw}px wide in a ${iw}px window`);
      if (await page.locator('main h1').first().innerText() === 'Page not found') problems.push(`${r}: not found`);
    }
    expect(problems).toEqual([]);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });
}

test('every lesson, lab and closing session renders with all its parts', async ({ page }) => {
  test.setTimeout(240_000);
  const w = watch(page);
  await open(page, '#/learn');
  const missing = [];
  for (const m of DATA.modules) {
    for (const l of m.lessons) {
      await page.goto(courseUrl(`#/learn/${m.id}/${l.id}`));
      await expect(page.locator('main h1').first()).toContainText(l.title.replace(/`/g, ''));
      for (const id of ['simple', 'analogy', 'how', 'example', 'try', 'mistakes', 'production', 'deeper', 'interview', 'recall', 'refs']) {
        if (!(await page.locator(`section#${id}`).count())) missing.push(`${l.id}: section ${id}`);
      }
      if (!(await page.getByRole('button', { name: /Mark complete|Completed/ }).count())) missing.push(`${l.id}: Mark complete`);
    }
    for (const lab of m.labs) {
      await page.goto(courseUrl(`#/learn/${m.id}/lab/${lab.id}`));
      for (const id of ['goal', 'setup', 'steps', 'expected', 'verify', 'failures', 'cleanup', 'reflection']) {
        if (!(await page.locator(`section#${id}`).count())) missing.push(`${lab.id}: section ${id}`);
      }
    }
    await page.goto(courseUrl(`#/learn/${m.id}/closing`));
    await expect(page.locator('main h1').first()).toBeVisible();
  }
  expect(missing).toEqual([]);
  expect(w.errors).toEqual([]);
  expect(w.requests).toEqual([]);
});

test('keyboard only: skip link, a lesson task and two quiz questions', async ({ page }) => {
  await open(page, '#/learn/m01/l1-3');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  // Tab forward to the first option of the first "Try it" task.
  const firstOption = page.locator('section#try .q').first().locator('input[type=radio]').first();
  let found = false;
  for (let i = 0; i < 400 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await firstOption.evaluate((el) => el === document.activeElement).catch(() => false);
    if (!found) found = await page.evaluate(() => !!document.activeElement?.closest('section#try .q') && document.activeElement.type === 'radio');
  }
  expect(found).toBe(true);
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(page.locator('section#try .q').first().getByRole('button', { name: 'Check' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('section#try .q').first().locator('.q-feedback')).toBeVisible();

  await page.goto(courseUrl('#/practice/quiz/m01'));
  for (let k = 0; k < 2; k++) {
    const q = page.locator('.quiz .q').first();
    await expect(q).toBeVisible();
    for (let i = 0; i < 60; i++) {
      const inside = await page.evaluate(() => !!document.activeElement?.closest('.quiz .q') && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName) && !/^(Check|Copy)$/.test(document.activeElement.textContent.trim()));
      if (inside) break;
      await page.keyboard.press('Tab');
    }
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']).toContain(focusedTag);
    const type = await page.evaluate(() => document.activeElement?.type || document.activeElement?.tagName);
    if (type === 'radio' || type === 'checkbox') await page.keyboard.press('Space');
    else if (type === 'text' || type === 'TEXTAREA' || type === 'textarea') await page.keyboard.type('x');
    else if (type === 'select-one') {
      const n = await q.locator('select').count();
      for (let s = 0; s < n; s++) {
        await page.keyboard.press('ArrowDown');
        if (s < n - 1) await page.keyboard.press('Tab');
      }
    } else await page.keyboard.press('Enter'); // an order item's move button
    // Tab to the Check button and press it, then Enter on the focused Next button.
    for (let i = 0; i < 30; i++) {
      if (await q.getByRole('button', { name: 'Check' }).evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
    await expect(q.locator('.q-feedback')).toBeVisible();
    await expect(page.getByRole('button', { name: /Next question|See results/ })).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.quiz-progress')).toContainText('Question 3 of');
});

// Accessibility: axe-core with the WCAG 2.2 AA rules, light and dark, on the main screen types.
const AXE_ROUTES = ['#/today', '#/learn/m06/l6-3', '#/learn/m05/lab/lab-m05-inventory', '#/learn/m08/closing', '#/practice', '#/practice/quiz/m01', '#/practice/cards', '#/plan', '#/progress', '#/settings', '#/interview', '#/interview/q/iq-data-18', '#/projects/P1', '#/reference/glossary', '#/reference/readiness', '#/notes'];
for (const theme of ['light', 'dark']) {
  for (const r of AXE_ROUTES) {
    test(`axe (${theme}): ${r} has no serious or critical violations`, async ({ page }) => {
      await open(page, r, { theme });
      await page.waitForTimeout(250);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} element(s), e.g. ${v.nodes[0]?.target?.join(' ')}`)).toEqual([]);
    });
  }
}

test('the first view appears quickly and the page makes no network requests', async ({ page }) => {
  const w = watch(page);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('__seeded')) {
      localStorage.setItem('spring-boot-course:v1', JSON.stringify({ schemaVersion: 1, profile: { name: 'Purvam', startDate: '2026-12-29', onboarded: true } }));
      sessionStorage.setItem('__seeded', '1');
    }
  });
  const t0 = Date.now();
  await page.goto(courseUrl('#/today'));
  await expect(page.locator('main h1').first()).toBeVisible();
  const ms = Date.now() - t0;
  test.info().annotations.push({ type: 'first view (ms)', description: String(ms) });
  console.log(`first view of Today: ${ms} ms`);
  expect(ms).toBeLessThan(3000);
  expect(w.requests).toEqual([]);
});

// Functional QA: daily flow, persistence, journal, desires, self-concept, meditation timer, themes,
// backup/restore, start-date changes, missed-day recovery, local dates, reviews, ICS, print, storage failures.
import { loadPlaywright, newPage, onboard, test, assert, results, OUT, URL_, todayKeyIn, addDays } from './lib.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ headless: true });
const TZ = 'Asia/Kolkata';
const today = todayKeyIn(TZ);
const go = async (page, hash) => { await page.evaluate((h) => { document.querySelectorAll('.overlay').forEach((o) => o.remove()); location.hash = h; }, hash); await page.waitForTimeout(80); };
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(AOB.store.state)));
const statusText = (page, n) => page.locator(`[data-pct="${n}"]`).textContent();
const allErrors = [];
const fast = (page) => { page.setDefaultTimeout(8000); return page; };

console.log('Functional QA');
// ---------------------------------------------------------------- A. Daily flow
{
  const { page, ctx, errors } = await newPage(browser); fast(page);
  await test('A1 onboarding sets name and start date; Today shows Day 1', async () => {
    await onboard(page, { name: 'Purvam', start: today });
    const t = await page.textContent('#day-title');
    assert(t.includes('Arriving'), 'Day 1 theme shown, got ' + t);
    const s = await state(page);
    assert(s.onboarded && s.profile.name === 'Purvam' && s.profile.startDate === today, 'profile saved');
    assert((await page.textContent('.hero .eyebrow')).includes('Purvam'), 'greeting uses name');
  });
  await test('A2 mode totals are within the specified ranges', async () => {
    const txt = await page.locator('.hero .seg').innerText();
    const mins = [...txt.matchAll(/(\d+) min/g)].map((m) => Number(m[1]));
    assert(mins.length === 3, 'three totals: ' + txt);
    assert(mins[0] >= 5 && mins[0] <= 10, 'Minimum ' + mins[0]);
    assert(mins[1] >= 25 && mins[1] <= 35, 'Standard ' + mins[1]);
    assert(mins[2] >= 45 && mins[2] <= 60, 'Deep ' + mins[2]);
  });
  await test('A3 Minimum mode: ticking every item completes the day', async () => {
    await page.getByRole('button', { name: /^Minimum/ }).click();
    await page.waitForTimeout(100);
    const boxes = page.locator('[data-item="1"]:not(.optional) > .item-row > .check input');
    const n = await boxes.count();
    assert(n === 8, 'Minimum has 8 items, found ' + n);
    for (let i = 0; i < n; i++) await boxes.nth(i).check();
    const st = await statusText(page, 1);
    assert(/8 of 8/.test(st) && /Minimum routine completed/.test(st), 'status: ' + st);
    assert((await page.locator('[data-ring="1"] text').textContent()) === '100%', 'ring 100%');
  });
  await test('A4 progress persists after reload', async () => {
    await page.reload(); await page.waitForFunction(() => window.AOB && window.AOB.ready);
    const st = await statusText(page, 1);
    assert(/Minimum routine completed/.test(st), 'after reload: ' + st);
  });
  await test('A5 unticking updates completion; switching to Standard keeps ticks', async () => {
    const box = page.locator('#cb-1-e-review');
    await box.uncheck();
    assert(/7 of 8/.test(await statusText(page, 1)), 'untick reflected');
    await box.check();
    await page.getByRole('button', { name: /^Standard/ }).click(); await page.waitForTimeout(100);
    const st = await statusText(page, 1);
    assert(/of 15/.test(st) && /Minimum routine completed/.test(st), 'standard status: ' + st);
  });
  await test('A6 every Deep-mode checkbox toggles and saves', async () => {
    await page.getByRole('button', { name: /^Deep/ }).click(); await page.waitForTimeout(100);
    const ids = await page.locator('[data-item="1"]').evaluateAll((els) => els.map((e) => e.dataset.id));
    for (const id of ids) {
      const box = page.locator('#cb-1-' + id);
      await box.check();
      const s = await state(page);
      assert(s.days[1].checks[id], 'saved check ' + id);
    }
    const st = await statusText(page, 1);
    assert(/Completed/.test(st), 'deep completed: ' + st);
    await page.getByRole('button', { name: /^Standard/ }).click(); await page.waitForTimeout(80);
  });
  await test('A7 morning check-in and evening review save and auto-tick', async () => {
    await go(page, '#/day/2');
    await page.locator('[data-item="2"][data-id="w-arrive"] summary').click();
    await page.getByRole('button', { name: 'Morning mood 6', exact: true }).first().click();
    let s = await state(page);
    assert(s.days[2] && s.days[2].am.mood === 6 && s.days[2].checks['w-arrive'], 'mood saved and w-arrive ticked');
    const did = page.locator('#review-2 textarea').first();
    await did.fill('Did the check-in and sent one email.'); await did.blur(); await page.waitForTimeout(450);
    s = await state(page);
    assert(s.days[2].review.did.includes('sent one email') && s.days[2].checks['e-review'], 'review saved and ticked');
    await page.locator('#review-2').getByRole('button', { name: 'Confidence 7', exact: true }).click();
    s = await state(page);
    assert(s.days[2].pm.confidence === 7, 'evening confidence saved');
  });
  await test('A8 meaningful action card: text and done checkbox', async () => {
    const ta = page.locator('#action-2 textarea').first();
    await ta.fill('Update one resume bullet'); await ta.blur(); await page.waitForTimeout(450);
    await page.locator('#act-cb-2').check();
    const s = await state(page);
    assert(s.days[2].actionText === 'Update one resume bullet' && s.days[2].checks['x-action'], 'action saved');
  });
  await test('A9 rest day toggle', async () => {
    await go(page, '#/day/3');
    await page.getByRole('button', { name: 'Make this a rest day' }).click();
    await page.getByRole('button', { name: 'Mark as rest day' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    assert(s.days[3].rest === true, 'rest saved');
    assert((await statusText(page, 3)).includes('Intentional rest day'), 'rest status shown');
    await page.getByRole('button', { name: 'Remove rest day' }).click(); await page.waitForTimeout(80);
  });

  // ---------------------------------------------------------------- B. Journal
  await test('B1 journal: write from Today, edit, search and delete', async () => {
    await go(page, '#/today');
    await page.getByRole('button', { name: 'Write a short answer' }).click();
    await page.getByLabel('Journal entry', { exact: true }).fill('Quartzlight test entry about my baseline.');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await go(page, '#/journal');
    assert(await page.locator('text=Quartzlight test entry').count(), 'entry listed');
    await page.locator('button.list-item', { hasText: 'Quartzlight' }).click();
    await page.getByLabel('Journal entry', { exact: true }).fill('Quartzlight edited entry.');
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(80);
    assert(await page.locator('text=Quartzlight edited entry').count(), 'entry edited');
    await page.getByLabel('Search your journal').fill('quartzlight'); await page.waitForTimeout(300);
    assert(await page.locator('button.list-item').count() === 1, 'search finds 1');
    await page.locator('button.list-item', { hasText: 'Quartzlight' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.locator('.modal').last().getByRole('button', { name: 'Delete' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    assert(!s.journal.find((e) => e.text.includes('Quartzlight')), 'entry deleted');
  });
  await test('B2 journal export produces readable Markdown', async () => {
    await page.getByRole('button', { name: 'New entry' }).click();
    await page.getByLabel('Journal entry', { exact: true }).fill('Entry for export.');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export \(\.md\)/ }).click()]);
    const p = join(OUT, 'journal.md'); await dl.saveAs(p);
    const md = readFileSync(p, 'utf8');
    assert(md.startsWith('# The Art of Becoming — Journal') && md.includes('Entry for export.') && md.includes('Evening reviews'), 'markdown content');
  });

  // ---------------------------------------------------------------- C. Desires & personalisation
  await test('C1 create a primary desire and see it personalise the day', async () => {
    await go(page, '#/desires');
    await page.getByRole('button', { name: 'New desire' }).click(); await page.waitForTimeout(80);
    await page.getByLabel('Title').fill('A senior backend role');
    await page.getByLabel('My personalised affirmation').fill('I am becoming someone who prepares calmly.');
    await page.getByLabel('My personalised imaginal scene').fill('Neha calls: “Did they confirm?” “Yes, I start on the 1st.”');
    await page.getByLabel('What is my next practical step?').fill('Rewrite my resume summary');
    await page.getByLabel('What kind of person do I want to become?').fill('someone who prepares calmly and backs himself');
    await page.getByLabel('My personalised imaginal scene').blur(); await page.waitForTimeout(450);
    const s = await state(page);
    assert(s.desires.length === 1 && s.focus.primary === s.desires[0].id, 'primary set automatically');
    await go(page, '#/day/4');
    const body = await page.locator('main').innerText();
    assert(body.includes('A senior backend role'), 'Day 4 uses {{primary}}');
    await go(page, '#/day/5');
    assert((await page.locator('#action-5 textarea').first().inputValue()).includes('Rewrite my resume summary'), 'Day 5 action uses {{nextStep}}');
  });
  await test('C2 secondary goals limited to two; archive and delete work', async () => {
    for (const t of ['Emergency fund', 'Run 5 km', 'Inner peace']) {
      await go(page, '#/desires'); await page.getByRole('button', { name: 'New desire' }).click(); await page.waitForTimeout(60);
      await page.getByLabel('Title').fill(t); await page.getByLabel('Title').blur(); await page.waitForTimeout(400);
    }
    await go(page, '#/desires');
    const sec = page.locator('input[id^="sec-"]:not([disabled])');
    await sec.nth(0).check(); await page.waitForTimeout(80);
    await page.locator('input[id^="sec-"]:not([disabled])').nth(1).check(); await page.waitForTimeout(80);
    await page.locator('input[id^="sec-"]:not([disabled]):not(:checked)').first().click(); await page.waitForTimeout(80);
    let s = await state(page);
    assert(s.focus.secondary.length === 2, 'two secondary max, got ' + s.focus.secondary.length);
    await page.locator('section.card', { hasText: 'Inner peace' }).getByRole('button', { name: 'Archive' }).click(); await page.waitForTimeout(80);
    s = await state(page);
    assert(s.desires.find((d) => d.title === 'Inner peace').status === 'archived', 'archived');
    await page.locator('#des-arch summary').click();
    await page.locator('section.card', { hasText: 'Inner peace' }).getByRole('button', { name: 'Delete' }).click();
    await page.locator('.modal').getByRole('button', { name: 'Delete' }).click(); await page.waitForTimeout(80);
    s = await state(page);
    assert(!s.desires.find((d) => d.title === 'Inner peace'), 'deleted');
  });
  await test('C3 worked example becomes an editable template', async () => {
    await go(page, '#/desires/examples');
    await page.locator('details', { hasText: 'Improving my fitness' }).locator('summary').click();
    await page.locator('details', { hasText: 'Improving my fitness' }).getByRole('button', { name: 'Use as a template' }).click(); await page.waitForTimeout(120);
    assert(/#\/desires\/edit\//.test(page.url()), 'opened editor');
    assert((await page.getByLabel('What do I want?').inputValue()).includes('5 km'), 'fields prefilled');
  });
  await test('C4 life-area prioritiser computes a transparent suggestion', async () => {
    await go(page, '#/desires/prioritise');
    await page.locator('details', { hasText: 'Confidence & self-concept' }).locator('summary').click();
    const d = page.locator('details', { hasText: 'Confidence & self-concept' });
    await d.getByRole('button', { name: 'Confidence & self-concept importance 5' }).click();
    await d.getByRole('button', { name: 'Confidence & self-concept satisfaction 2' }).click();
    await d.getByRole('button', { name: 'Confidence & self-concept control 4' }).click();
    await d.getByRole('button', { name: 'Confidence & self-concept leverage 5' }).click();
    const txt = await page.locator('section.card.tint').innerText();
    assert(/Confidence & self-concept — score 29 of 35 \(suggested primary\)/.test(txt), 'score 5×4+4+5=29: ' + txt);
  });

  // ---------------------------------------------------------------- D. Self-concept
  await test('D1 workbook entry saves and lists', async () => {
    await go(page, '#/self');
    await page.locator('#sc-current summary').click();
    await page.locator('#sc-current textarea').first().fill('I am hard-working. I am shy in meetings.');
    await page.locator('#sc-current').getByRole('button', { name: 'Save entry' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    assert(s.selfConcept.current && s.selfConcept.current.length === 1, 'entry saved');
    await page.locator('#sc-current summary').first().click().catch(() => {});
    assert(await page.locator('text=I am hard-working. I am shy in meetings.').count(), 'entry listed');
  });
  await test('D2 belief reframing from the worked example, edit and archive', async () => {
    await go(page, '#/self/beliefs');
    await page.getByRole('button', { name: 'Start from the worked example' }).click(); await page.waitForTimeout(100);
    assert((await page.getByLabel('Current belief').inputValue()) === 'I am stuck in my career.', 'example loaded');
    await page.getByLabel('Balanced replacement belief').fill('My situation can change with learning and better opportunities.');
    await page.getByLabel('Balanced replacement belief').blur(); await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Archive' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    assert(s.beliefs[0].balanced.startsWith('My situation') && s.beliefs[0].status === 'archived', 'belief saved and archived');
  });
  await test('D3 affirmation builder saves a rung and sets the daily affirmation', async () => {
    await go(page, '#/self/affirmations');
    await page.getByRole('button', { name: 'Build my ladder' }).click();
    await page.locator('.card.flat', { hasText: 'Rung 3 · Bridge' }).getByRole('button', { name: 'Use this one' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    const prim = s.desires.find((d) => d.id === s.focus.primary);
    assert(s.affirmations.length === 1 && prim.fields.affirmation === s.affirmations[0].text && /^I am learning to/.test(prim.fields.affirmation), 'affirmation set: ' + prim.fields.affirmation);
  });

  // ---------------------------------------------------------------- F. Themes & accessibility
  await test('F1 dark/light theme and text size apply', async () => {
    await go(page, '#/settings');
    await page.locator('#set-appearance summary').click();
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'dark applied');
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === 'light', 'light applied');
    await page.getByLabel('Text size').fill('1.3');
    assert((await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--scale').trim())) === '1.3', 'scale applied');
    await page.getByLabel('Text size').fill('1');
  });
  await test('F2 keyboard: skip link, Escape closes dialogs, focus trapped', async () => {
    await go(page, '#/today'); await page.reload(); await page.waitForFunction(() => window.AOB && window.AOB.ready);
    await page.keyboard.press('Tab');
    assert((await page.evaluate(() => document.activeElement.className)) === 'skip-link', 'skip link first');
    await page.getByRole('button', { name: 'Write a short answer' }).click();
    await page.waitForSelector('.modal'); await page.waitForTimeout(150);
    for (let i = 0; i < 15; i++) await page.keyboard.press('Tab');
    assert(await page.evaluate(() => !!document.activeElement.closest('.modal')), 'focus stays in modal');
    await page.keyboard.press('Escape');
    assert(!(await page.locator('.overlay').count()), 'Escape closed modal');
  });
  await test('F3 controls have accessible names on main pages', async () => {
    const pages = ['#/today', '#/journey', '#/desires', '#/practices', '#/practices/matrix', '#/self', '#/self/affirmations', '#/meditation', '#/journal', '#/progress', '#/progress/review/7', '#/library', '#/library/assessment', '#/help', '#/help/stuck', '#/sources', '#/settings'];
    const problems = [];
    for (const p of pages) {
      await go(page, p);
      const bad = await page.evaluate(() => {
        const out = [];
        const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim();
        document.querySelectorAll('button, a[href]').forEach((el) => { if (!name(el) && el.offsetParent !== null) out.push(el.outerHTML.slice(0, 80)); });
        document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach((el) => {
          if (el.offsetParent === null && el.type !== 'checkbox' && el.type !== 'file') return;
          const labelled = el.getAttribute('aria-label') || el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.getAttribute('aria-labelledby');
          if (!labelled) out.push(el.outerHTML.slice(0, 80));
        });
        return out;
      });
      bad.forEach((b) => problems.push(p + ' → ' + b));
    }
    assert(problems.length === 0, problems.slice(0, 8).join('\n'));
  });
  await test('F4 reduced motion disables animations', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await go(page, '#/meditation/morning-5');
    await page.getByRole('button', { name: /Start \(5 min\)/ }).click();
    const anim = await page.evaluate(() => { const o = document.querySelector('.player .orb'); o.classList.add('breathing'); return getComputedStyle(o).animationName; });
    assert(anim === 'none', 'animation is ' + anim);
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  // ---------------------------------------------------------------- G. Backup, reset, restore
  let backupPath = null;
  await test('G1 export backup is valid JSON with all data', async () => {
    await go(page, '#/settings');
    await page.locator('#set-backup summary').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export all data/ }).click()]);
    backupPath = join(OUT, 'backup.json'); await dl.saveAs(backupPath);
    const j = JSON.parse(readFileSync(backupPath, 'utf8'));
    assert(j.app === 'The Art of Becoming' && j.data.days[1].checks['w-arrive'] && j.data.desires.length >= 3 && j.data.journal.length >= 1, 'backup content');
    assert((await state(page)).settings.lastBackup, 'lastBackup recorded');
  });
  await test('G2 reset requires typing RESET and clears data', async () => {
    await page.locator('#set-reset summary').click();
    await page.getByRole('button', { name: 'Reset all data' }).click();
    await page.locator('.modal input[type="checkbox"]').uncheck();
    await page.locator('.modal').getByRole('button', { name: 'Erase all data' }).click();
    assert(await page.locator('.overlay').count(), 'still open without typing');
    await page.getByLabel('Type RESET to confirm').fill('RESET');
    await page.locator('.modal').getByRole('button', { name: 'Erase all data' }).click(); await page.waitForTimeout(200);
    const s = await state(page);
    assert(!s.onboarded && Object.keys(s.days).length === 0 && s.journal.length === 0, 'data cleared');
    assert(await page.locator('text=Begin my journey').count(), 'onboarding shown');
  });
  await test('G3 import restores the backup', async () => {
    await page.getByRole('button', { name: 'Begin my journey' }).click(); await page.waitForTimeout(100);
    await go(page, '#/settings');
    await page.locator('#set-backup summary').click();
    await page.setInputFiles('#import-file', backupPath);
    await page.getByRole('button', { name: 'Replace my data with this backup' }).click(); await page.waitForTimeout(200);
    const s = await state(page);
    assert(s.days[1].checks['w-arrive'] && s.desires.length >= 3 && s.journal.length >= 1, 'restored');
  });
  await test('G4 invalid import file is rejected safely', async () => {
    const bad = join(OUT, 'bad.json'); writeFileSync(bad, '{"not":"a backup"}');
    await go(page, '#/settings'); await page.locator('#set-backup summary').click();
    await page.setInputFiles('#import-file', bad); await page.waitForTimeout(200);
    assert(await page.locator('text=does not look like a backup').count(), 'rejected with message');
    const s = await state(page);
    assert(s.desires.length >= 3, 'data untouched');
  });

  // ---------------------------------------------------------------- H. Start date & missed days
  await test('H1 changing the start date moves Today and keeps entries attached to days', async () => {
    await go(page, '#/settings');
    await page.getByLabel('Programme start date').fill(addDays(today, -10));
    await page.locator('.modal').getByRole('button', { name: 'Change start date' }).click(); await page.waitForTimeout(150);
    await go(page, '#/today');
    assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 11 of 60'), 'now Day 11');
    const s = await state(page);
    assert(s.days[1].checks['w-arrive'], 'day 1 data still attached');
  });
  await test('H2 welcome-back offers resume; shifting puts the first missed day on today', async () => {
    const banner = page.locator('section[aria-label="Welcome back"]');
    assert(await banner.count(), 'banner shown');
    const txt = await banner.innerText();
    assert(/Resume from Day 3/.test(txt), 'resume from first missed day (Day 3): ' + txt);
    await banner.getByRole('button', { name: /Resume from Day 3/ }).click(); await page.waitForTimeout(150);
    assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 3 of 60'), 'today is Day 3');
    const s = await state(page);
    assert(s.profile.shifts.length === 1 && s.profile.shifts[0].from === 3, 'shift recorded');
  });
  await test('H3 undo shift, then mark missed days as rest', async () => {
    await go(page, '#/journey');
    await page.getByRole('button', { name: 'Undo last shift' }).click(); await page.waitForTimeout(100);
    await go(page, '#/today');
    assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 11 of 60'), 'back to Day 11');
    await page.evaluate(() => { delete AOB.store.state.settings.dismissed['wb-' + AOB.util.todayKey()]; AOB.app.render(); });
    await page.locator('section[aria-label="Welcome back"]').getByRole('button', { name: 'Mark them as rest days' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    for (let n = 3; n <= 10; n++) assert(s.days[n] && s.days[n].rest, 'rest ' + n);
    await go(page, '#/journey');
    const label = await page.locator('.heat a').nth(4).getAttribute('aria-label');
    assert(/Intentional rest day/.test(label), 'calendar shows rest: ' + label);
  });
  await test('H4 consistency chain treats rest days as neutral', async () => {
    const chain = await page.evaluate(() => AOB.prog.streak());
    assert(chain >= 2, 'chain counts practised days through rest days: ' + chain);
  });

  // ---------------------------------------------------------------- J/K/L. Reviews, outcomes, assessment
  await test('J1 review shows period data and rule-based insights; completing saves', async () => {
    await page.evaluate(() => {
      const s = AOB.store.state;
      for (let n = 1; n <= 7; n++) { const r = s.days[n] = s.days[n] || { checks: {} }; r.rest = false; r.checks = { 'w-arrive': 1, 'w-gratitude': 1, 'w-identity': 1, 'w-action': 1, 'm-meditate': 1, 'm-feature': 1, 'm-plan': 1 }; r.am = { mood: 6, energy: 5 }; }
      AOB.store.saveNow();
    });
    await go(page, '#/progress/review/7');
    const txt = await page.locator('main').innerText();
    assert(/Evening practice is often missed/.test(txt), 'evening insight triggered');
    assert(/Because: Evening items were completed 0%/.test(txt), 'transparent reason');
    await page.getByRole('button', { name: 'Consistency 7', exact: true }).click();
    await page.locator('div', { hasText: /^Revision$/ }).first();
    await page.getByRole('group', { name: 'Bedtime imagination (SATS / lullaby)' }).getByRole('button', { name: 'Stressful' }).click();
    await page.getByRole('button', { name: 'Refresh suggestions' }).click();
    assert(await page.locator('text=Bedtime imagination (SATS / lullaby) felt stressful').count(), 'stressful practice insight with alternative');
    await page.getByRole('button', { name: 'Complete review' }).click(); await page.waitForTimeout(120);
    const s = await state(page);
    assert(s.reviews[7].completedAt && s.reviews[7].ratings.consistency === 7, 'review saved');
    assert(await page.locator('text=Day 7 review').count(), 'summary on Progress');
  });
  await test('K1 outcomes log: add and delete', async () => {
    await go(page, '#/progress/outcomes');
    await page.getByLabel('What happened?').fill('Recruiter scheduled a first-round call.');
    await page.getByRole('button', { name: 'Log outcome' }).click(); await page.waitForTimeout(100);
    assert(await page.locator('text=Recruiter scheduled a first-round call.').count(), 'listed');
    await page.getByRole('button', { name: 'Delete outcome' }).click();
    await page.locator('.modal').getByRole('button', { name: 'Delete' }).click(); await page.waitForTimeout(80);
    assert(!(await page.locator('text=Recruiter scheduled').count()), 'deleted');
  });
  await test('L1 self-assessment requires all answers, saves and recommends', async () => {
    await go(page, '#/library/assessment');
    await page.getByRole('button', { name: 'See my results' }).click();
    assert((await state(page)).assessments.length === 0, 'not saved when incomplete');
    const groups = page.locator('fieldset');
    const n = await groups.count();
    for (let i = 0; i < n; i++) await groups.nth(i).getByRole('button', { name: i % 3 === 0 ? 'Very much like me' : 'A little' }).click();
    await page.getByRole('button', { name: 'See my results' }).click(); await page.waitForTimeout(100);
    const s = await state(page);
    assert(s.assessments.length === 1 && Object.keys(s.assessments[0].answers).length === n, 'saved all answers');
    assert(await page.locator('text=Score 4/4').count(), 'top results shown');
  });
  await test('M1 Help Me Now action switches today to Minimum', async () => {
    await go(page, '#/help/too-busy');
    await page.getByRole('button', { name: 'Switch today to Minimum' }).click(); await page.waitForTimeout(120);
    const s = await state(page);
    const d = await page.evaluate(() => AOB.prog.today().day);
    assert(s.days[d].mode === 'min', 'today is minimum');
  });
  await test('N1 calendar reminders (.ics) are valid', async () => {
    await go(page, '#/settings');
    await page.locator('#set-reminders summary').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download reminders/ }).click()]);
    const p = join(OUT, 'reminders.ics'); await dl.saveAs(p);
    const ics = readFileSync(p, 'utf8');
    assert(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.trim().endsWith('END:VCALENDAR'), 'calendar wrapper');
    assert(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'lines folded to 75 octets');
    const ev = (ics.match(/BEGIN:VEVENT/g) || []).length;
    assert(ev >= 3, 'events present: ' + ev);
    assert(/RRULE:FREQ=DAILY;COUNT=50/.test(ics), 'count covers remaining days (50 from Day 11)');
    assert(/DTSTART:\d{8}T070000/.test(ics), 'wake time 07:00 local');
    assert(/BEGIN:VALARM/.test(ics), 'alarm included');
  });
  await test('O1 print views produce a PDF and hide navigation', async () => {
    await go(page, '#/print/programme');
    await page.emulateMedia({ media: 'print' });
    const hidden = await page.evaluate(() => getComputedStyle(document.querySelector('.tabbar')).display === 'none' && getComputedStyle(document.querySelector('.sidebar')).display === 'none');
    assert(hidden, 'nav hidden in print');
    await page.emulateMedia({ media: 'screen' });
    const pdf = await page.pdf({ format: 'A4' });
    writeFileSync(join(OUT, 'programme.pdf'), pdf);
    assert(pdf.length > 200000, 'pdf size ' + pdf.length);
    const days = await page.locator('article.print-day').count();
    assert(days === 60, 'all 60 days in print view: ' + days);
  });
  allErrors.push(...errors);
  await ctx.close();
}

// ---------------------------------------------------------------- E. Meditation timer with a controllable clock
{
  const { page, ctx, errors } = await newPage(browser); fast(page);
  await page.clock.install();
  await test('E1 timer: start, pause, resume, finish, log and restart', async () => {
    await onboard(page);
    await go(page, '#/today');
    await page.locator('[data-item="1"][data-id="m-meditate"] summary').click();
    await page.locator('[data-item="1"][data-id="m-meditate"]').getByRole('button', { name: 'Start meditation' }).click();
    assert((await page.locator('.player .time').textContent()) === '3:00', 'Day 1 Standard meditation is 3 min');
    await page.locator('.player').getByRole('button', { name: 'Start', exact: true }).click();
    await page.clock.runFor(10500);
    const t1 = await page.locator('.player .time').textContent();
    assert(t1 === '2:50' || t1 === '2:49', 'after 10s: ' + t1);
    await page.locator('.player').getByRole('button', { name: 'Pause' }).click();
    await page.clock.runFor(20000);
    const t2 = await page.locator('.player .time').textContent();
    assert(t2 === t1, 'paused stays ' + t2);
    await page.locator('.player').getByRole('button', { name: 'Resume' }).click();
    await page.clock.runFor(175000);
    assert(await page.locator('text=Session complete.').count(), 'completed');
    const s = await state(page);
    assert(s.meditations.length === 1 && s.meditations[0].completed && Math.abs(s.meditations[0].minutes - 3) < 0.2, 'logged ' + JSON.stringify(s.meditations));
    assert(s.days[1].checks['m-meditate'], 'routine item ticked by timer');
    await page.locator('.player').getByRole('button', { name: 'Restart' }).click();
    assert((await page.locator('.player .time').textContent()) === '3:00', 'restart resets');
    await page.locator('.player').getByRole('button', { name: '5 min' }).click();
    assert((await page.locator('.player .time').textContent()) === '5:00', 'duration selection');
  });
  await test('E2 read-along guidance advances through script steps', async () => {
    await page.locator('.player').getByRole('button', { name: 'Start', exact: true }).click();
    const first = await page.locator('.player .step-text').textContent();
    await page.clock.runFor(60000);
    const later = await page.locator('.player .step-text').textContent();
    assert(first !== later, 'step changed: ' + first + ' → ' + later);
    await page.keyboard.press('Escape');
    const s = await state(page);
    assert(s.meditations.length === 2 && !s.meditations[1].completed, 'partial session logged on close after ≥60s');
  });
  await test('E3 Help 60-second grounding timer completes', async () => {
    await go(page, '#/help/doubting');
    await page.getByRole('button', { name: 'Start 60 seconds' }).click();
    await page.clock.runFor(61000);
    assert(await page.getByRole('button', { name: 'Done' }).count(), 'grounding done');
  });
  await test('E4 timer keeps counting while the screen is locked (no ticks), then finishes on return', async () => {
    await go(page, '#/meditation');
    await page.getByRole('button', { name: '2 min', exact: true }).click();
    await page.locator('.player').getByRole('button', { name: 'Start', exact: true }).click();
    await page.clock.runFor(5000);
    const before = (await state(page)).meditations.length;
    // A locked phone suspends scripts: move the wall clock 3 minutes on without running any timers.
    const now = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(now + 180000);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(50);
    assert(await page.locator('text=Session complete.').count(), 'session completes when the page becomes visible again');
    const s = await state(page);
    assert(s.meditations.length === before + 1 && s.meditations[before].completed, 'completed session logged');
    await page.keyboard.press('Escape');
  });
  allErrors.push(...errors);
  await ctx.close();
}

// ---------------------------------------------------------------- I. Local calendar dates across time zones
await test('I1 local date at 00:30 IST is used (not UTC)', async () => {
  const { page, ctx } = await newPage(browser, { context: { timezoneId: 'Asia/Kolkata' } });
  await page.clock.setFixedTime(new Date('2026-12-16T19:00:00Z')); // 00:30 on 17 Dec in India
  await page.goto(URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  const v = await page.getByLabel('Programme start date').inputValue();
  assert(v === '2026-12-17', 'default start date is local 2026-12-17, got ' + v);
  await page.getByRole('button', { name: 'Begin my journey' }).click();
  await page.waitForSelector('#day-title');
  assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 1 of 60'), 'Day 1 today');
  await ctx.close();
});
await test('I2 same instant in Los Angeles is still 16 Dec', async () => {
  const { page, ctx } = await newPage(browser, { context: { timezoneId: 'America/Los_Angeles' } });
  await page.clock.setFixedTime(new Date('2026-12-16T19:00:00Z'));
  await page.goto(URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  assert((await page.getByLabel('Programme start date').inputValue()) === '2026-12-16', 'LA date');
  await ctx.close();
});
await test('I3 the day advances at local midnight', async () => {
  const { page, ctx } = await newPage(browser, { context: { timezoneId: 'Asia/Kolkata' } });
  await page.clock.install({ time: new Date('2026-12-16T18:28:00Z') }); // 23:58 IST, 16 Dec
  await onboard(page, { start: '2026-12-16' });
  assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 1 of 60'), 'Day 1 before midnight');
  await page.clock.runFor(4 * 60 * 1000); // past midnight; app checks the date every minute
  await page.waitForTimeout(100);
  assert((await page.locator('.hero .eyebrow').textContent()).includes('Day 2 of 60'), 'Day 2 after midnight');
  await ctx.close();
});

// ---------------------------------------------------------------- P. Storage failures
await test('P1 blocked storage: app still works and warns clearly', async () => {
  const { page, ctx, errors } = await newPage(browser, { init: () => { Storage.prototype.setItem = function () { throw new DOMException('blocked', 'SecurityError'); }; } });
  await page.goto(URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  await page.getByRole('button', { name: 'Begin my journey' }).click(); await page.waitForTimeout(100);
  assert(await page.locator('text=not allowing the app to save data').count(), 'warning shown');
  await page.locator('#cb-1-w-arrive').check();
  assert(/1 of/.test(await statusText(page, 1)), 'still interactive in memory');
  assert(errors.length === 0, 'no JS errors: ' + errors.join(' | '));
  await ctx.close();
});
await test('P2 corrupted saved data falls back safely', async () => {
  const { page, ctx } = await newPage(browser, { init: () => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('aob.v1', '{broken json'); sessionStorage.setItem('seeded', '1'); } } });
  await page.goto(URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready);
  assert(await page.locator('text=Begin my journey').count(), 'fresh start offered');
  assert(await page.evaluate(() => /could not be read/.test(AOB.store.error || '')), 'error recorded');
  assert(await page.evaluate(() => !!localStorage.getItem('aob.v1.safety.corrupt')), 'corrupt copy kept');
  await ctx.close();
});

// ---------------------------------------------------------------- Q. Responsive layout (no horizontal overflow)
// Measured against clientWidth: on emulated phones window.innerWidth grows with overflowing content, which hides the problem.
const overflowOf = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const LAYOUT_ROUTES = ['today', 'journey', 'desires', 'desires/prioritise', 'desires/examples', 'practices', 'practices/scene', 'practices/matrix', 'self', 'self/beliefs', 'self/affirmations', 'meditation', 'journal', 'progress', 'progress/reviews', 'progress/review/7', 'progress/review/30', 'progress/review/60', 'progress/outcomes', 'library', 'library/conflicts', 'library/struggling', 'library/assessment', 'library/teachers', 'library/courses', 'help', 'sources', 'settings', 'settings/privacy', 'print/programme', 'print/journal', 'day/7', 'day/30', 'day/60'];
await test('Q1 no horizontal overflow on any page at 320, 390, 820 and 1280 px', async () => {
  const problems = [];
  for (const device of ['small', 'iphone', 'tablet', 'desktop']) {
    const { page, ctx } = await newPage(browser, { device });
    await onboard(page);
    const ids = await page.evaluate(() => [...AOB.data.techniques.map((x) => 'practices/t/' + x.id), ...AOB.data.meditations.map((x) => 'meditation/' + x.id), ...AOB.data.help.map((x) => 'help/' + x.id)]);
    for (const r of [...LAYOUT_ROUTES, ...ids]) {
      await page.evaluate((h) => { location.hash = '#/' + h; }, r); await page.waitForTimeout(30);
      const over = await overflowOf(page);
      if (over > 1) problems.push(device + ' #/' + r + ' overflows by ' + over + 'px');
    }
    await ctx.close();
  }
  assert(!problems.length, problems.join('\n'));
});
await test('Q2 long unbroken text (URLs, pasted strings) does not widen the page at 320 px', async () => {
  const { page, ctx } = await newPage(browser, { device: 'small' });
  await onboard(page, { name: 'Purvam' });
  const long = 'https://example.com/' + 'averyveryverylongpathsegment'.repeat(6);
  await page.evaluate((s) => {
    const S = AOB.store;
    S.update((x) => {
      x.profile.name = 'Purvam' + 'X'.repeat(60);
      x.desires.push({ id: 'dl', area: 'career', title: s, fields: { feeling: s, identity: s, affirmation: s, scene: s, nextStep: s }, status: 'active', createdAt: new Date().toISOString() });
      x.focus.primary = 'dl';
      x.journal.push({ id: 'jl', section: 'free', prompt: s, text: s + ' ' + s, date: AOB.util.todayKey(), day: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      x.selfConcept.current = [{ id: 'sl', date: AOB.util.todayKey(), day: 1, answers: [s, s, s], archived: false }];
      x.beliefs.push({ id: 'bl', status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), current: s, support: s, challenge: s, balanced: s, identity: s, action: s, before: 80, after: 40 });
      x.outcomes.push({ id: 'ol', kind: 'opportunity', text: s, desireId: 'dl', date: AOB.util.todayKey(), createdAt: new Date().toISOString() });
    });
  }, long);
  const problems = [];
  for (const r of ['today', 'desires', 'desires/edit/dl', 'journal', 'progress', 'progress/outcomes', 'practices/scene', 'self', 'self/beliefs', 'self/beliefs/bl', 'self/affirmations', 'print/journal', 'settings']) {
    await page.evaluate((h) => { location.hash = '#/' + h; }, r); await page.waitForTimeout(60);
    const over = await overflowOf(page);
    if (over > 1) problems.push('#/' + r + ' overflows by ' + over + 'px');
  }
  await ctx.close();
  assert(!problems.length, problems.join('\n'));
});

// ---------------------------------------------------------------- Performance
await test('R1 start-up time (desktop and 4× CPU throttling)', async () => {
  const { page, ctx } = await newPage(browser);
  const t0 = Date.now(); await page.goto(URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready); const desk = Date.now() - t0;
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t1 = Date.now(); await page.reload(); await page.waitForFunction(() => window.AOB && window.AOB.ready); const slow = Date.now() - t1;
  console.log(`      start-up: ${desk} ms desktop, ${slow} ms at 4× CPU throttling`);
  assert(slow < 5000, 'throttled start-up under 5s');
  await ctx.close();
});

await test('Z no JavaScript errors in functional runs', async () => { assert(allErrors.length === 0, allErrors.join('\n')); });
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
writeFileSync(join(OUT, 'functional-results.json'), JSON.stringify(results, null, 2));
if (failed.length) { failed.forEach((f) => console.log('\nFAILED: ' + f.name + '\n' + f.error.split('\n').slice(0, 4).join('\n'))); process.exit(1); }

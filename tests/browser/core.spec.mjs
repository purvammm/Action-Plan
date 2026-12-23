// Core shell tests: first run, persistence, store APIs, backup/restore, storage failures, other tabs,
// navigation on desktop and phone, keyboard use, accessibility (axe-core), timer and plan behaviour.
// Tests adapt to the build: with no modules in the content they check the same behaviour through the
// App API and the empty states. Run with node tests/browser/run.mjs.
import fs from 'node:fs';

const ROUTES = ['#/today', '#/plan', '#/learn', '#/practice', '#/projects', '#/interview', '#/reference', '#/progress', '#/notes', '#/settings', '#/settings/sources', '#/welcome'];
const KEY = 'aws-cloud-course:v1';

// A few weeks of progress through the public API (used before scans and visual checks).
async function seed(page) {
  await page.evaluate(() => {
    const today = App.today();
    const add = (n) => Schedule.addDays(today, n);
    const first = App.sessions.list()[0];
    App.update((s) => {
      s.created = add(-10) + 'T18:00:00.000Z';
      s.profile.setup = true;
      s.profile.startDate = add(-10);
      s.log[add(-9)] = { min: 55, act: 2 };
      s.log[add(-7)] = { min: 30 };
      s.log[add(-2)] = { min: 75, act: 1, note: 'Seeded note.' };
      if (first) { s.sessions[first.id] = { status: 'done', at: add(-9), minutes: 55 }; first.items.forEach((id) => { if (/-l\d+$/.test(id)) s.lessons[id] = { done: true, at: add(-9) }; }); }
    });
    App.cards.ensure(['m01-l1-c1', 'm01-l1-c2']);
    App.quiz.record('m01-quiz', { results: { 'm01-q01': true, 'm01-q02': false }, ms: 60000 });
    App.notes.set('m01-l1', 'Seeded lesson note.');
    App.save();
  });
}

export default (t) => {
  t.test('first run: the welcome screen sets up the plan and it survives a reload', async (c) => {
    const { page, assert } = c;
    await c.open();
    assert.equal(await c.hash(), '#/welcome', 'a first run opens the welcome screen');
    await page.fill('#w-name', 'Purvam Test');
    await page.check('input[type="radio"][value="light"]');
    const target = await page.evaluate(() => Schedule.addDays(App.today(), 150));
    await page.fill('#w-target', target);
    const info = await c.info();
    if (info.sessions) assert.match(await page.textContent('.projection'), /projected finish/);
    await page.click('#w-start-course');
    await page.waitForFunction(() => App.current().hash === '#/today');
    assert.match(await c.h1(), /Purvam Test/);
    await c.reload();
    assert.equal(await c.hash(), '#/today', 'reopening returns to Today');
    const p = await page.evaluate(() => App.state.profile);
    assert.equal(p.setup, true);
    assert.equal(p.pace, 'light');
    assert.equal(p.name, 'Purvam Test');
    assert.equal(p.targetDate, target);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    assert.deepEqual(keys, [KEY], 'the app writes only its own key');
  });

  t.test('finish a session (its lesson), reload, and it is still finished', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const info = await c.info();
    if (!info.sessions) {
      await page.evaluate(() => { App.lessons.complete('m01-l1'); App.save(); });
      await c.reload();
      assert.equal(await page.evaluate(() => App.lessons.isDone('m01-l1')), true);
      return;
    }
    await c.go('#/session/s01');
    const lessons = await page.evaluate(() => App.sessions.get('s01').items);
    await page.check('.steps-list input[type="checkbox"] >> nth=0');
    await page.click('#finish-session');
    await page.waitForSelector('.finish-card.is-finished');
    await c.reload();
    const r = await page.evaluate((ids) => ({ st: App.sessions.status('s01'), done: ids.map((id) => App.lessons.isDone(id)), min: App.sessions.minutes('s01'), steps: App.sessions.steps('s01'),
      cards: Object.keys(App.state.cards).length, side: !!document.querySelector('#sidebar .side-lesson.is-done') }), lessons);
    assert.equal(r.st, 'done');
    assert.ok(r.done.every(Boolean), 'the session’s lessons are complete');
    assert.ok(r.min >= 60, 'the planned minutes were logged');
    assert.deepEqual(r.steps, [0]);
    assert.ok(r.cards > 0, 'completing a lesson adds its recall cards');
    await c.go('#/learn/' + info.module);
    assert.ok(await page.evaluate(() => /Completed/.test(document.querySelector('.lesson-list').textContent)), 'the module page shows the lesson as completed');
  });

  t.test('a quiz attempt saved with App.quiz.record is still there after a reload', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await page.evaluate(() => {
      App.quiz.record('m01-quiz', { answers: { 'm01-q01': 0, 'm01-q02': [1, 2] }, results: { 'm01-q01': true, 'm01-q02': false }, ms: 42000 });
      for (let i = 0; i < 6; i += 1) App.quiz.record('m02-quiz', { score: i, max: 6, ms: 1000 * i });
      App.save();
    });
    await c.reload();
    const r = await page.evaluate(() => ({ a: App.quiz.attempts('m01-quiz'), misses: App.quiz.misses('m01-quiz'), many: App.quiz.attempts('m02-quiz').map((x) => x.score) }));
    assert.equal(r.a.length, 1);
    assert.equal(r.a[0].score, 1);
    assert.equal(r.a[0].max, 2);
    assert.equal(r.a[0].ms, 42000);
    assert.deepEqual(r.a[0].answers, { 'm01-q01': 0, 'm01-q02': [1, 2] });
    assert.deepEqual(r.misses, ['m01-q02'], 'the miss is queued for Retry incorrect');
    assert.deepEqual(r.many, [1, 2, 3, 4, 5], 'only the last five attempts are kept');
  });

  t.test('flashcard due dates move correctly through App.cards.rate', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const info = await c.info();
    // A lesson recall card when the build has lessons, otherwise a card the learner made.
    const r = await page.evaluate((lesson) => {
      const today = App.today();
      const add = (n) => Schedule.addDays(today, n);
      let id = lesson ? lesson + '-c1' : null;
      if (id) App.cards.ensure([id]); else id = App.cards.addCustom({ front: 'What does SCP stand for?', back: 'Service control policy' });
      const fresh = App.cards.get(id);
      const dueFresh = App.cards.due().indexOf(id) >= 0;
      const g1 = App.cards.rate(id, 'good');
      const g2 = App.cards.rate(id, 'good');
      const ag = App.cards.rate(id, 'again');
      const ez = App.cards.rate(id, 'easy');
      App.save();
      return { id, today, fresh, dueFresh, g1, g2, ag, ez, d1: add(1), d3: add(3), d4: add(4), dueNow: App.cards.due().indexOf(id) >= 0 };
    }, info.lesson);
    assert.equal(r.dueFresh, true, 'a new card is in the due list');
    assert.equal(r.fresh.due, r.today, 'a new card is due today');
    assert.equal(r.g1.due, r.d1, 'Good on a new card: tomorrow');
    assert.equal(r.g2.due, r.d3, 'Good again: in 3 days');
    assert.equal(r.ag.due, r.d1, 'Again: tomorrow');
    assert.equal(r.ag.lapses, 1, 'Again on a learned card is a lapse');
    assert.equal(r.ez.due, r.d4, 'Easy after a lapse: in 4 days');
    assert.equal(r.dueNow, false, 'a card scheduled in the future is not due');
    // Four days later (fixed clock) the card is due again, and its state survived the reload.
    const later = await c.newPage();
    await later.clock.setFixedTime(new Date(r.d4 + 'T12:00:00'));
    await c.open('', later);
    const l = await later.evaluate((id) => ({ today: App.today(), card: App.cards.get(id), due: App.cards.due() }), r.id);
    assert.equal(l.today, r.d4);
    assert.equal(l.card.due, r.d4);
    assert.ok(l.due.indexOf(r.id) >= 0, 'the card is due on its due date');
  });

  t.test('export, reset (type RESET), then import restores everything; undo and merge work', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup({ name: 'Backup Test' });
    await page.evaluate(() => localStorage.setItem('other-app:data', 'keep me'));
    await page.evaluate(() => {
      App.lessons.complete('m01-l1');
      App.quiz.record('m01-quiz', { results: { 'm01-q01': true, 'm01-q02': false }, ms: 5000 });
      App.notes.set('m01-l1', 'A note to keep.');
      App.cards.rate('m01-l1-c1', 'good');
      App.log.addMinutes(35);
      App.checks.set('lab:m01-lab', 1, true);
      App.attempts.record('interview', 'iv-iam-01', { score: 3 });
      App.save();
    });
    const pick = () => page.evaluate(() => { const s = JSON.parse(JSON.stringify(App.state)); return { profile: s.profile, lessons: s.lessons, quiz: s.quiz, misses: s.misses, notes: s.notes, cards: s.cards, log: s.log, checks: s.checks, attempts: s.attempts }; });
    const before = await pick();
    await c.go('#/settings');
    const dl = await c.download(() => page.click('#export-btn'));
    assert.match(dl.name, /^aws-cloud-course-progress-\d{4}-\d{2}-\d{2}\.json$/);
    const exported = JSON.parse(dl.text);
    assert.equal(exported.app, 'aws-cloud-course');
    assert.equal(exported.schemaVersion, 1);
    // Reset needs the word RESET.
    await page.click('#reset-btn');
    await page.waitForSelector('dialog[open] #reset-confirm');
    assert.equal(await page.isDisabled('#reset-go'), true, 'the reset button waits for RESET');
    await page.fill('#reset-confirm', 'reset');
    assert.equal(await page.isDisabled('#reset-go'), true, 'lower case is not enough');
    await page.fill('#reset-confirm', 'RESET');
    await page.click('#reset-go');
    await page.waitForFunction(() => App.current().hash === '#/welcome');
    const cleared = await page.evaluate(() => ({ lessons: Object.keys(App.state.lessons).length, notes: Object.keys(App.state.notes).length, setup: App.state.profile.setup }));
    assert.deepEqual(cleared, { lessons: 0, notes: 0, setup: false });
    assert.equal(await page.evaluate(() => localStorage.getItem('other-app:data')), 'keep me', 'other keys are never touched');
    // Import (Replace) restores everything.
    await c.go('#/settings');
    await page.setInputFiles('#import-file', dl.path);
    await page.waitForSelector('dialog[open] .choice input[value="replace"]');
    assert.ok(await page.isVisible('dialog[open] table.tbl'), 'the import shows what will change');
    await page.check('dialog[open] input[value="replace"]');
    await page.click('dialog[open] .dlg-foot .btn-primary');
    await page.waitForFunction(() => App.lessons.isDone('m01-l1'));
    assert.deepEqual(await pick(), before, 'Replace restores every section');
    // Undo goes back to the state before the import (the reset one); Merge brings the progress back.
    await page.evaluate(() => App.undoLast());
    assert.equal(await page.evaluate(() => App.lessons.isDone('m01-l1')), false, 'Undo restores the pre-import state');
    await c.go('#/settings');
    await page.setInputFiles('#import-file', dl.path);
    await page.waitForSelector('dialog[open] input[value="merge"]');
    await page.click('dialog[open] .dlg-foot .btn-primary');
    await page.waitForFunction(() => App.lessons.isDone('m01-l1'));
    const merged = await pick();
    assert.deepEqual(merged.notes, before.notes);
    assert.deepEqual(merged.quiz, before.quiz);
    assert.deepEqual(merged.cards, before.cards);
    // An invalid file is refused with a reason and changes nothing.
    const bad = dl.path + '.bad.json';
    fs.writeFileSync(bad, JSON.stringify({ app: 'something-else', lessons: {} }));
    await page.setInputFiles('#import-file', bad);
    await page.waitForSelector('dialog[open]');
    assert.match(await page.textContent('dialog[open]'), /cannot be imported/);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => App.lessons.isDone('m01-l1')), true);
  });

  t.test('reset can be undone once', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await page.evaluate(() => { App.lessons.complete('m01-l2'); App.save(); });
    await c.go('#/settings');
    await page.click('#reset-btn');
    await page.fill('#reset-confirm', 'RESET');
    await page.click('#reset-go');
    await page.waitForFunction(() => App.current().hash === '#/welcome');
    await page.evaluate(() => App.undoLast());
    await page.waitForFunction(() => App.lessons.isDone('m01-l2'));
    assert.equal(await page.evaluate(() => App.store().safety()), null, 'the safety copy is used up');
  });

  t.test('blocked storage: a clear banner, work continues in memory, export still works', async (c) => {
    const { page, assert } = c;
    await c.open();
    assert.ok(await page.isVisible('[data-banner="storage"]'), 'the storage banner is shown');
    assert.match(await page.textContent('[data-banner="storage"]'), /not being saved/);
    await page.evaluate(() => { App.update((s) => { s.profile.setup = true; }); App.lessons.complete('m01-l1'); });
    await c.go('#/plan');
    assert.equal(await page.evaluate(() => App.lessons.isDone('m01-l1')), true, 'progress is kept in memory');
    assert.equal(await page.evaluate(() => App.store().status()), 'blocked');
    const dl = await c.download(() => page.click('[data-banner="storage"] .btn-primary'));
    assert.equal(JSON.parse(dl.text).lessons['m01-l1'].done, true, 'the export holds the in-memory progress');
  }, { init: () => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); } });

  t.test('unreadable saved data: kept, offered for download, never silently lost', async (c) => {
    const { page, assert } = c;
    await c.open();
    assert.ok(await page.isVisible('[data-banner="unreadable"]'));
    assert.equal(await page.evaluate(() => App.state.recovered && App.state.recovered.raw), '{"app":"aws-cloud-course", broken');
    const dl = await c.download(() => page.click('[data-banner="unreadable"] .btn-primary'));
    assert.equal(dl.text, '{"app":"aws-cloud-course", broken');
  }, { init: () => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('aws-cloud-course:v1', '{"app":"aws-cloud-course", broken'); sessionStorage.setItem('seeded', '1'); } } });

  t.test('a full quota shows the message and the export prompt, and clears once saving works', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await page.evaluate(() => { ['m01-l1', 'm01-l2', 'm01-l3', 'm02-l1'].forEach((id) => App.notes.set(id, 'x'.repeat(19000))); App.save(); });
    await page.waitForSelector('[data-banner="storage"]');
    assert.match(await page.textContent('[data-banner="storage"]'), /Storage is full/);
    assert.equal(await page.evaluate(() => App.store().status()), 'quota');
    await page.evaluate(() => { ['m01-l1', 'm01-l2', 'm01-l3', 'm02-l1'].forEach((id) => App.notes.set(id, 'short again')); App.save(); });
    await page.waitForFunction(() => !document.querySelector('[data-banner="storage"]'));
  }, { init: () => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'aws-cloud-course:v1' && String(v).length > 60000) throw new DOMException('Quota exceeded', 'QuotaExceededError'); return orig.call(this, k, v); }; } });

  t.test('another tab: newer progress is picked up quietly, and a real conflict asks first', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    const b = await c.newPage();
    await c.open('#/plan', b);
    await page.evaluate(() => { App.lessons.complete('m01-l1'); App.save(); });
    await b.waitForFunction(() => App.lessons.isDone('m01-l1'), null, { timeout: 5000 });
    assert.equal(await c.hash(b), '#/plan', 'the other tab keeps its own page');
    // Unsaved change in B while A saves: B must ask.
    await b.evaluate(() => App.log.addMinutes(5, { date: '2026-01-05' }));
    await page.evaluate(() => { App.notes.set('m01-l1', 'from tab A'); App.save(); });
    await b.waitForSelector('[data-banner="conflict"]', { timeout: 5000 });
    await b.click('[data-banner="conflict"] .btn-primary');
    await b.waitForFunction(() => App.notes.get('m01-l1') === 'from tab A');
    assert.equal(await b.evaluate(() => !!document.querySelector('[data-banner="conflict"]')), false);
  });

  t.test('navigation at 1440×900: sidebar, every route, back button, not-found page', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await seed(page);
    for (const r of ROUTES) {
      await c.go(r);
      assert.ok((await c.h1()).length > 0, `${r} has a heading`);
      await c.noHScroll(r);
    }
    assert.ok(await page.isVisible('#sidebar .nav-link[href="#/today"]'), 'the sidebar is visible');
    assert.equal(await page.isVisible('#tabbar'), false, 'no bottom tab bar on desktop');
    await c.go('#/plan');
    await page.click('#sidebar .nav-link[href="#/progress"]');
    await page.waitForFunction(() => App.current().hash === '#/progress');
    await page.goBack();
    await page.waitForFunction(() => location.hash === '#/plan' && App.current().hash === '#/plan');
    assert.equal(await c.h1(), 'Your study plan', 'the back button returns to the plan');
    await c.go('#/no-such-page');
    assert.equal(await c.h1(), 'This page is not in the course');
    assert.ok(await page.isVisible('#view a[href="#/today"]'), 'the not-found page links back');
    await c.go('#/session/s999');
    assert.match(await c.h1(), /not in the plan/);
  });

  t.test('navigation at 390×844: tab bar, More sheet, drawer, no sideways scrolling', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await seed(page);
    assert.ok(await page.isVisible('#tabbar'), 'the bottom tab bar is shown on phones');
    assert.equal(await page.isVisible('#sidebar .nav-link[href="#/today"]'), false, 'the sidebar is hidden on phones');
    for (const r of ROUTES) { await c.go(r); await c.noHScroll(r + ' at 390 px'); }
    await page.click('#tabbar a[href="#/learn"]');
    await page.waitForFunction(() => App.current().hash === '#/learn');
    await page.click('#more-btn');
    await page.waitForSelector('dialog[open].sheet');
    await page.click('dialog[open] a[href="#/plan"]');
    await page.waitForFunction(() => App.current().hash === '#/plan');
    assert.equal(await page.evaluate(() => !!document.querySelector('dialog[open]')), false, 'the sheet closes after a choice');
    await page.goBack();
    await page.waitForFunction(() => App.current().hash === '#/learn');
    await page.click('#menu-btn');
    await page.waitForFunction(() => document.getElementById('sidebar').classList.contains('is-open'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('sidebar').classList.contains('is-open'));
    await page.setViewportSize({ width: 320, height: 640 });
    for (const r of ['#/today', '#/plan', '#/progress', '#/settings']) { await c.go(r); await c.noHScroll(r + ' at 320 px'); }
  }, { viewport: { width: 390, height: 844 }, isMobile: true });

  t.test('keyboard only: skip link, Today, search, Plan and Settings', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await c.go('#/today');
    await c.reload();
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'skip-link', 'the first Tab reaches the skip link');
    await page.keyboard.press('Enter');
    assert.ok(await page.evaluate(() => document.getElementById('main').contains(document.activeElement)), 'the skip link moves focus into the main content');
    const info = await c.info();
    if (info.sessions) {
      assert.ok(await c.tabTo('#start-session'), 'Start session is reachable with Tab');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => /^#\/session\//.test(location.hash));
      assert.ok(await c.tabTo('.steps-list input[type="checkbox"]'), 'the first step checkbox is reachable');
      await page.keyboard.press('Space');
      assert.ok(await page.evaluate(() => App.sessions.steps(App.current().params.sid).indexOf(0) >= 0), 'Space ticks the step');
    }
    await page.keyboard.press('/');
    await page.waitForSelector('dialog[open] #search-input');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'search-input', 'search opens with the input focused');
    await page.keyboard.type('plan');
    await page.waitForSelector('#search-list .sr-item');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => App.current().hash === '#/plan');
    assert.ok(await c.tabTo('.acc-btn'), 'an accordion button is reachable');
    const was = await page.evaluate(() => document.activeElement.getAttribute('aria-expanded'));
    await page.keyboard.press('Enter');
    assert.notEqual(await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')), was, 'Enter toggles the section');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('dialog[open] #search-input');
    await page.keyboard.type('settings');
    await page.waitForSelector('#search-list .sr-item');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => App.current().hash === '#/settings');
    assert.ok(await c.tabTo('input[name="set-theme"]'), 'the theme choice is reachable');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
    assert.ok(await c.tabTo('#reset-btn', 120), 'Reset is reachable');
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open] #reset-confirm');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'reset-btn', 'focus returns to the button that opened the dialog');
  });

  t.test('axe-core: no serious or critical issues on Today, Plan, Progress and Settings, light and dark', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await seed(page);
    const problems = [];
    for (const theme of ['light', 'dark']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      for (const r of ['#/today', '#/plan', '#/progress', '#/settings']) {
        await c.go(r);
        problems.push(...await c.axe(`${r} (${theme})`));
      }
    }
    assert.deepEqual(problems, []);
  });

  t.test('reopening returns to the last screen and scroll position', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await seed(page);
    await c.go('#/settings');
    const y = await page.evaluate(() => { const max = document.documentElement.scrollHeight - innerHeight; const want = Math.min(600, Math.max(0, max)); window.scrollTo(0, want); return Math.round(window.scrollY); });
    await page.evaluate(() => { App.saveScroll(); App.save(); });
    const again = await c.newPage();
    await c.open('', again);
    assert.equal(await c.hash(again), '#/settings');
    const y2 = await again.evaluate(() => Math.round(window.scrollY));
    assert.ok(Math.abs(y2 - y) <= 2, `scroll restored (${y2} vs ${y})`);
  });

  t.test('every core route renders in both themes without errors or requests', async (c) => {
    const { page, assert } = c;
    await c.open();
    await c.setup();
    await seed(page);
    for (const theme of ['dark', 'light']) {
      await page.evaluate((th) => App.setSetting('theme', th), theme);
      for (const r of ROUTES.concat(['#/session/s01', '#/learn/m01', '#/nope'])) {
        await c.go(r);
        assert.ok((await c.h1()).length > 0, `${r} (${theme}) has a heading`);
      }
    }
    assert.equal(await page.evaluate(() => document.querySelectorAll('#view').length), 1);
  });

  t.test('focus timer: a 25-minute block logs 25 minutes to the session and the day, then a 5-minute break', async (c) => {
    const { page, assert } = c;
    await page.clock.install();
    await c.open();
    await c.setup();
    const info = await c.info();
    const sid = info.sessions ? 's01' : null;
    if (sid) await c.go('#/session/' + sid);
    await page.evaluate((s) => App.timer.start({ minutes: 25, session: s }), sid);
    assert.equal(await page.evaluate(() => App.timer.state().phase), 'focus');
    assert.ok(await page.isVisible('#timer-slot .timer-chip'), 'the top bar shows the timer');
    await page.clock.runFor(25 * 60 * 1000 + 1500);
    const r = await page.evaluate((s) => ({ phase: App.timer.state().phase, day: App.log.minutes(), sess: s ? App.sessions.minutes(s) : null }), sid);
    assert.equal(r.phase, 'break');
    assert.equal(r.day, 25);
    if (sid) assert.equal(r.sess, 25);
    await page.clock.runFor(5 * 60 * 1000 + 1500);
    assert.equal(await page.evaluate(() => App.timer.state().phase), 'idle');
    // A paused block logs whole minutes once.
    await page.evaluate(() => App.timer.start({ minutes: 50 }));
    await page.clock.runFor(7 * 60 * 1000 + 20000);
    await page.evaluate(() => App.timer.pause());
    await page.evaluate(() => App.timer.stop());
    assert.equal(await page.evaluate(() => App.log.minutes()), 32);
  });

  t.test('plan: pace changes move the finish date at once; missed days bring the Welcome back card', async (c) => {
    const { page, assert } = c;
    await c.open();
    const info = await c.info();
    await page.evaluate(() => {
      const start = Schedule.addDays(App.today(), -6);
      App.update((s) => { s.created = start + 'T08:00:00.000Z'; s.profile.setup = true; s.profile.startDate = start; s.profile.pace = 'standard'; s.log[Schedule.addDays(App.today(), -6)] = { min: 40, act: 1 }; });
      App.save();
    });
    if (info.sessions) {
      await c.go('#/plan');
      const f1 = await page.evaluate(() => App.plan().finish);
      await page.selectOption('#plan-pace', 'light');
      const f2 = await page.evaluate(() => App.plan().finish);
      assert.ok(f2 > f1, `Light finishes later (${f2} after ${f1})`);
      await page.selectOption('#plan-pace', 'intensive');
      const f3 = await page.evaluate(() => App.plan().finish);
      assert.ok(f3 < f1, 'Intensive finishes earlier');
      assert.ok(await page.isVisible('.cal-wrap table.cal'), 'the month calendar is shown on wide screens');
      await c.go('#/today');
      assert.ok(await page.isVisible('.welcome-back'), 'missed planned days bring the Welcome back card');
      const missed = await page.evaluate(() => App.plan().missed.length);
      assert.ok(missed >= 2);
      await page.click('.welcome-back .btn:has-text("as rest")');
      await page.waitForFunction(() => !document.querySelector('.welcome-back'));
      const after = await page.evaluate(() => ({ missed: App.plan().missed.length, rest: App.plan().dayStatus(Schedule.addDays(App.today(), -1)) }));
      assert.equal(after.missed, 0);
      assert.equal(after.rest, 'rest');
    } else {
      await c.go('#/plan');
      assert.match(await page.textContent('#view'), /no sessions|not in this build/i, 'the plan explains that there is no content yet');
    }
  });
};

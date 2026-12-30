#!/usr/bin/env node
// The B9 browser test suite for genai-llm-engineering-course.html (Playwright library, no test runner needed).
//
//   node tests/ui/run.mjs --app /root/.cache/preview/ui-test.html [--browser chromium|firefox|webkit]
//                         [--origin http|file] [--only <text>] [--screens <dir>] [--quick]
//
// Needs NODE_PATH with playwright and axe-core (source /root/.cache/tools/env.sh). tools/test_ui.sh builds the app to a
// scratch path and runs this file. Every test gets a fresh browser context (empty localStorage); after each test the
// harness fails it on any console error or warning, uncaught exception, or request other than the page itself, data:
// and blob:. Exit code 1 when any test fails.
//
// Origin: by default the built file is served as http://course.localhost/<file> by Playwright itself (no server, no
// network): in this sandbox's headless Chromium, file:// localStorage is unreliable across documents under load (a
// reload or a second tab sometimes sees an empty or older store; 7 of 24 cross-document reads missed a value at a load
// average of 11, against 0 of 24 over http). `--origin file` runs everything from file:// instead, and the
// "file:// start-up" test always checks the double-clicked file: it starts, saves, and makes no requests.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : dflt; };
const APP = path.resolve(opt('app', process.env.APP || '/root/.cache/preview/ui-test.html'));
const BROWSER = opt('browser', 'chromium');
const ONLY = opt('only', '');
const SCREENS = opt('screens', '');
const QUICK = !!opt('quick', false);
const ORIGIN = opt('origin', 'http');
const KEY = 'genai-course:v1';
const FILE_URL = 'file://' + APP;
const HTTP_URL = `http://course.localhost/${path.basename(APP)}`;
const URL0 = ORIGIN === 'file' ? FILE_URL : HTTP_URL;

// Firefox needs GTK 3 and a few other libraries this image lacks. tools/dev/setup-sandbox.sh unpacks them into
// /root/.cache/sysroot/lib64 (links to missing libraries only) and its launcher shim adds that folder for Firefox, but
// Playwright first checks the host with ldd from this process ("Host system is missing dependencies"), so the folder
// must be on this process's library path as well.
const SYSROOT_LIBS = process.env.SANDBOX_SYSROOT_LIBS || '/root/.cache/sysroot/lib64';
if (BROWSER === 'firefox' && fs.existsSync(SYSROOT_LIBS) && !(process.env.LD_LIBRARY_PATH || '').split(':').includes(SYSROOT_LIBS)) {
  process.env.LD_LIBRARY_PATH = SYSROOT_LIBS + (process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : '');
}
let pw, axeSource;
try { pw = require('playwright'); } catch (e) { console.error('playwright not found: run `source /root/.cache/tools/env.sh` first (sets NODE_PATH)'); process.exit(2); }
try { axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) { axeSource = null; }
if (!fs.existsSync(APP)) { console.error(`app not found: ${APP} (build it with tools/build.py --out ${APP})`); process.exit(2); }

// The course data, read from the built file, so tests follow whatever content the build contains.
const DATA = await (async () => {
  const html = fs.readFileSync(APP, 'utf8');
  const m = /id="ga-data" data-enc="([^"]*)">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('no #ga-data in the app');
  if (m[1] !== 'gzip+base64') return JSON.parse(m[2]);
  const zlib = await import('node:zlib');
  return JSON.parse(zlib.gunzipSync(Buffer.from(m[2].trim(), 'base64')).toString('utf8'));
})();
const MODULES = DATA.modules || [];
const LESSONS = MODULES.flatMap((m) => m.lessons || []);
const L1 = LESSONS[0], L2 = LESSONS[1];
const lessonRoute = (L) => `/learn/${L.module}/${L.id.split('-')[1]}`;

// ------------------------------------------------------------------ harness
const tests = [];
const test = (name, fn, o) => tests.push({ name, fn, o: o || {} });
const results = [];
let browser;

function expect(cond, msg) { if (!cond) throw new Error(msg); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A console message that fails a test: any error or warning, except one browser-engine diagnostic. Firefox's own
 *  DecompressionStream (which unpacks the course data at start-up) logs "microtasks ... reordered" on every page that
 *  uses it, even a ten-line test page; it is not an app warning. */
function isProblem(m) {
  if (m.type() !== 'error' && m.type() !== 'warning') return false;
  return !(BROWSER === 'firefox' && /microtasks on this page was reordered to avoid unsafe execution/.test(m.text()));
}
async function newPage(o = {}) {
  const context = await browser.newContext({ viewport: o.viewport || { width: 1440, height: 900 }, acceptDownloads: true, reducedMotion: o.reducedMotion || 'reduce', locale: 'en-GB', timezoneId: 'Asia/Kolkata' });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (isProblem(m)) problems.push(`console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.split(/[?#]/)[0] === HTTP_URL && route.request().isNavigationRequest()) return route.fulfill({ path: APP, contentType: 'text/html; charset=utf-8' });
    if (/^(file|data|blob):/.test(u)) return route.continue();
    problems.push(`network request: ${u}`);
    return route.abort();
  });
  page._problems = problems;
  page._context = context;
  return page;
}
/** True in the page once the router has rendered the screen named by the current hash (or `want`, a route). */
function routed(want) {
  const hash = location.hash.replace(/^#/, '') || '/today';
  if (want && hash !== want) return false;
  const G = window.GA;
  return !!(G && G.router && G.router.current().path === hash.split('?')[0] && document.querySelector('#main h1'));
}
async function ready(page) {
  await page.waitForFunction(() => window.GA && window.GA.router && document.getElementById('main') && !document.getElementById('app').hasAttribute('aria-busy'), null, { timeout: 15000 });
  await page.waitForFunction(routed, null, { timeout: 15000 });
  await sleep(60);
}
/** Wait until the hash is `route` and the router has rendered it (a hash change renders on the next event). */
async function at(page, route, timeout = 10000) {
  await page.waitForFunction(routed, route, { timeout });
  await sleep(40);
}
/* Chromium commits a localStorage write to the browser process asynchronously. Under load (this sandbox is shared),
 * a page reloaded straight after a write can read the previous value for a moment; the store then adopts the late
 * write from its 'storage' event. So saved progress is seeded from inside the loading document (open), and a check
 * after a reload waits for the saved state instead of reading it once (reloadUntil). */

/** Open the app at a route, optionally with saved progress (an object, or raw text). The progress is written by an
 *  init script inside the loading document, before the app's scripts run, and only when the URL carries ?ga-seed
 *  (which the script then removes), so later reloads read what the app itself saved. Call it once per page. */
async function open(page, route, state, base = URL0) {
  if (state != null) {
    const raw = typeof state === 'string' ? state : JSON.stringify(state);
    await page.addInitScript(([k, v]) => {
      if (location.search !== '?ga-seed') return;
      try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: the test says so */ }
      history.replaceState(null, '', location.pathname + location.hash);
    }, [KEY, raw]);
  }
  await page.goto(base + (state != null ? '?ga-seed' : '') + '#' + route);
  await ready(page);
}
/** Reload at `route` and wait until pred(arg) holds in the page; up to three reloads (see the note above). */
async function reloadUntil(page, route, pred, arg, what) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate((r) => history.replaceState(null, '', '#' + r), route);
    await page.reload();
    await ready(page);
    try { await page.waitForFunction(pred, arg, { timeout: 3000 }); return; } catch (e) { /* reload again */ }
  }
  throw new Error(what);
}
async function go(page, route) {
  await page.evaluate((r) => { location.hash = r; }, route);
  await at(page, route);
}
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
async function flush(page) { await page.evaluate(() => window.GA.store.flush()); }
function onboarded(extra) {
  return Object.assign({ schemaVersion: 1, profile: { name: 'Purvam', startDate: '2026-12-21', pace: 'standard', onboarded: true }, settings: { theme: 'light' } }, extra || {});
}
async function noHorizontalOverflow(page, where) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  expect(r.sw <= r.w + 1, `${where}: page scrolls sideways (${r.sw} px content in a ${r.w} px window)`);
}
async function h1(page) { return (await page.locator('#main h1').first().textContent()).trim(); }

// ------------------------------------------------------------------ tests
test('first-run setup: welcome form, plan saved, reload keeps it', async () => {
  const page = await newPage();
  await page.goto(URL0);
  await ready(page);
  expect(page.url().endsWith('#/welcome'), `a first visit opens Welcome, got ${page.url()}`);
  await page.fill('#w-name', 'Asha');
  await page.fill('#w-start', '2027-01-04');
  await page.fill('#w-target', '2027-06-30');
  await page.check('#w-pace-intensive');
  await page.click('button[type=submit]');
  await at(page, '/today');
  expect((await h1(page)).includes('Asha'), `Today greets the learner by name: "${await h1(page)}"`);
  await flush(page);
  const s = await stored(page);
  expect(s && s.schemaVersion === 1, 'state saved under genai-course:v1 with a schemaVersion');
  expect(s.profile.name === 'Asha' && s.profile.pace === 'intensive' && s.profile.startDate === '2027-01-04' && s.profile.targetDate === '2027-06-30' && s.profile.onboarded, `profile saved: ${JSON.stringify(s.profile)}`);
  await reloadUntil(page, '/today', () => location.hash === '#/today' && /Asha/.test(document.querySelector('#main h1').textContent), null,
    'after a reload the course reopens on Today, not Welcome');
  // the plan follows the chosen pace and start date
  await go(page, '/plan');
  const body = await page.locator('#main').textContent();
  expect(/Intensive/.test(body), 'Plan shows the chosen pace');
  return page;
});

test('file:// start-up: the double-clicked file opens, renders every main screen, saves, makes no requests', async () => {
  const page = await newPage();
  await open(page, '/today', onboarded(), FILE_URL);
  expect(page.url().startsWith('file://') && (await h1(page)).startsWith('Good'), `Today opens from file:// ("${await h1(page)}")`);
  await go(page, lessonRoute(L1));
  await page.getByRole('button', { name: 'Mark complete' }).first().click();
  await flush(page);
  const s = await stored(page);
  expect(await page.evaluate(() => window.GA.store.mode) === 'local' && s && s.lessons[L1.id] && s.lessons[L1.id].done, 'progress is written to localStorage from file://');
  for (const r of ['/plan', '/learn', `/learn/${MODULES[0].id}`, `/practice/quiz/${MODULES[0].id}`, '/practice/cards', '/projects', '/interview', '/reference/matrix', '/progress', '/notes', '/settings', '/settings/sources']) await go(page, r);
  return page;
});

test('finish a lesson, reload, still finished (lesson page and Session)', async () => {
  const page = await newPage();
  await open(page, lessonRoute(L1), onboarded());
  const btn = page.getByRole('button', { name: 'Mark complete' }).first();
  await btn.click();
  await page.getByRole('button', { name: '✓ Completed' }).first().waitFor();
  await flush(page);
  await reloadUntil(page, lessonRoute(L1), (id) => { const x = window.GA.store.state.lessons[id]; return !!(x && x.done) && [...document.querySelectorAll('#main button')].some((b) => b.textContent.trim() === '✓ Completed'); },
    L1.id, 'the lesson is still complete after a reload');
  const s = await stored(page);
  expect(s.lessons[L1.id] && s.lessons[L1.id].done && /^\d{4}-\d\d-\d\dT/.test(s.lessons[L1.id].at), 'completion saved with a timestamp');
  const cards = (L1.recall && L1.recall.cards) || [];
  expect(cards.every((c) => s.cards[c.id]), `the lesson's ${cards.length} flashcards joined the deck`);
  expect(await page.locator(`.side-mod a.done[href="#${lessonRoute(L1)}"]`).count() === 1, 'the sidebar marks the lesson done');
  // Session: finish the next session (lesson 2) with logged minutes; the plan moves on
  await go(page, `/session/${L2.id}`);
  await page.getByRole('button', { name: 'Finish session' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.locator('#fin-mins').fill('48');
  await dlg.getByRole('button', { name: 'Finish' }).click();
  await at(page, '/today');
  await flush(page);
  await reloadUntil(page, '/today', (id) => { const x = window.GA.store.state.sessions[id]; return !!(x && x.status === 'done'); }, L2.id, 'the finished session is still done after a reload');
  const s2 = await stored(page);
  expect(s2.sessions[L2.id] && s2.sessions[L2.id].status === 'done' && s2.sessions[L2.id].minutes === 48, `session saved as done with 48 minutes: ${JSON.stringify(s2.sessions[L2.id])}`);
  expect(s2.lessons[L2.id] && s2.lessons[L2.id].done, 'finishing a lesson session completes the lesson');
  const today = Object.keys(s2.log).sort().pop();
  expect(s2.log[today].m >= 48, 'minutes logged to the daily log');
  const next = DATA.plan[2];
  expect((await page.locator('#main').textContent()).includes(next.title), `Today offers the next unfinished session (${next.title})`);
  return page;
});

test('a quiz attempt is saved with score and time', async () => {
  const page = await newPage();
  const m = MODULES[0];
  await open(page, `/practice/quiz/${m.id}`, onboarded());
  const n = (m.quiz || []).length;
  for (let i = 0; i < n; i++) await answerQuestion(page, 'mouse');
  await page.getByText(/You scored \d+ out of \d+/).waitFor();
  await flush(page);
  await reloadUntil(page, `/practice/quiz/${m.id}`, (k) => { const a = window.GA.store.state.quiz[k]; return !!(a && a.length); }, `${m.id}-quiz`, 'the quiz attempt is still saved after a reload');
  const s = await stored(page);
  const att = (s.quiz[`${m.id}-quiz`] || [])[0];
  expect(att && att.total === n && att.score >= 0 && att.secs >= 0 && Array.isArray(att.wrong) && att.at, `attempt saved: ${JSON.stringify(att)}`);
  expect(Object.keys(s.qstats || {}).length >= n, 'per-question statistics saved for mastery and retry');
  await go(page, '/practice/quizzes');
  expect(/best \d+%/.test(await page.locator('#main').textContent()), 'the quiz list shows the best score');
  if (att.wrong.length) {
    await go(page, '/practice/retry');
    expect(await page.locator('.quiz fieldset.q').count() === 1, 'Retry incorrect re-asks a missed question');
  }
  return page;
});

test('flashcard due dates follow the Leitner schedule (1, 3, 7, 16, 35 days)', async () => {
  const page = await newPage();
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+05:30'));
  const state = onboarded();
  await open(page, lessonRoute(L1), state);
  await page.getByRole('button', { name: 'Mark complete' }).first().click();
  await go(page, '/practice/cards');
  const ids = ((L1.recall && L1.recall.cards) || []).map((c) => c.id);
  expect(ids.length >= 3, 'the first lesson has at least three cards');
  const ratings = ['good', 'again', 'easy', 'hard'].slice(0, ids.length);
  for (const r of ratings) {
    await page.getByRole('button', { name: 'Show answer' }).click();
    await page.getByRole('button', { name: new RegExp(`^\\d\\. ${r[0].toUpperCase() + r.slice(1)}`) }).click();
  }
  await page.getByText(/Reviewed \d+ cards?/).waitFor();
  await flush(page);
  const s = await stored(page);
  // cards are reviewed in id order (all due today), so rating i applies to ids[i]
  const want = { good: ['2026-12-28', 2], again: ['2026-12-26', 1], easy: ['2027-01-01', 3], hard: ['2026-12-26', 1] };
  ratings.forEach((r, i) => {
    const c = s.cards[ids[i]];
    expect(c.due === want[r][0] && c.box === want[r][1] && c.reps === 1 && c.last === '2026-12-25', `${r}: due ${c.due}, box ${c.box} (want ${want[r].join(', box ')})`);
  });
  expect(s.cards[ids[1]].lapses === 1, 'Again counts a lapse');
  // the next day: Again and Hard cards are due; Today shows them
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00+05:30'));
  const dueNext = ratings.filter((r) => r === 'again' || r === 'hard').length;
  await reloadUntil(page, '/practice/cards', (n) => window.GA.cards.dueCount() === n, dueNext, `on 26 Dec ${dueNext} card(s) are due`).catch(async (e) => {
    const next = await page.evaluate(() => ({ n: window.GA.cards.dueCount(), today: window.GA.today(), due: Object.values(window.GA.store.state.cards).map((c) => c.due) }));
    throw new Error(`${e.message}; got ${JSON.stringify(next)}`);
  });
  await go(page, '/today');
  expect((await page.locator('#main').textContent()).includes(`${dueNext} flashcard${dueNext === 1 ? '' : 's'} due`), 'Today shows the due cards');
  // a Good review of a box-2 card moves it to box 3 (7 days)
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00+05:30'));
  await reloadUntil(page, '/practice/cards', (id) => window.GA.cards.due().includes(id), ids[0], 'the Good card is due again after 3 days');
  await page.evaluate((id) => window.GA.cards.schedule(id, 'good'), ids[0]);
  await flush(page);
  const c0 = (await stored(page)).cards[ids[0]];
  expect(c0.box === 3 && c0.due === '2027-01-04', `box 2 + Good -> box 3, due in 7 days (got box ${c0.box}, ${c0.due})`);
  return page;
});

test('export, reset, then import restores everything (and undo)', async () => {
  const page = await newPage();
  await open(page, lessonRoute(L1), onboarded());
  await page.getByRole('button', { name: 'Mark complete' }).first().click();
  await page.locator(`#${L1.id}-notes-box`).fill('BPE merges frequent pairs; Hindi costs more tokens.');
  await sleep(500);
  await go(page, `/practice/quiz/${MODULES[0].id}`);
  for (let i = 0; i < (MODULES[0].quiz || []).length; i++) await answerQuestion(page, 'mouse');
  await go(page, '/today');
  await page.locator('#day-note').fill('Lesson 1.1 done; start 1.2 tomorrow.');
  await sleep(600);
  await flush(page);
  const before = await stored(page);
  // export
  await go(page, '/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress (.json)' }).click()]);
  const file = path.join(os.tmpdir(), `ga-backup-${process.pid}-${Date.now()}.json`);
  await dl.saveAs(file);
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(backup.app === 'genai-course' && backup.key === KEY && backup.state && backup.state.schemaVersion === 1, 'backup file has app, key and state');
  expect(/^genai-course-backup-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), `backup file name: ${dl.suggestedFilename()}`);
  // reset needs RESET
  await page.getByRole('button', { name: /Reset progress/ }).click();
  let dlg = page.getByRole('dialog');
  await dlg.locator('#reset-confirm').fill('reset');
  await dlg.getByRole('button', { name: 'Reset' }).click();
  expect(await dlg.isVisible(), 'a lower-case "reset" does not reset');
  await dlg.locator('#reset-confirm').fill('RESET');
  await dlg.getByRole('button', { name: 'Reset' }).click();
  await at(page, '/welcome');
  await flush(page);
  const wiped = await stored(page);
  expect(!Object.keys(wiped.lessons).length && !Object.keys(wiped.notes).length && !Object.keys(wiped.quiz).length && !wiped.profile.onboarded, 'reset clears progress');
  expect(wiped._undo && wiped._undo.kind === 'reset', 'reset keeps one undo');
  // a file that is not a backup is refused
  const junk = path.join(os.tmpdir(), `ga-junk-${process.pid}.json`);
  fs.writeFileSync(junk, '{"hello": 1}');
  await go(page, '/settings');
  await page.setInputFiles('#import-file', junk);
  dlg = page.getByRole('dialog');
  await dlg.getByText(/Cannot import this file/).waitFor();
  await dlg.getByRole('button', { name: 'Close' }).click();
  // import the backup: summary, then Replace
  await page.setInputFiles('#import-file', file);
  dlg = page.getByRole('dialog');
  await dlg.getByText('Here is what will change.', { exact: false }).waitFor();
  const summary = await dlg.locator('table').textContent();
  expect(/Lessons complete\s*0\s*1/.test(summary.replace(/\s+/g, ' ')), `import summary compares this browser with the file: ${summary.replace(/\s+/g, ' ')}`);
  await dlg.getByRole('button', { name: 'Replace' }).click();
  await page.getByText('Backup restored.').waitFor();
  await flush(page);
  const after = await stored(page);
  const strip = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.ui; delete c._undo; delete c._corrupt; return c; };
  const a = JSON.stringify(strip(after)), b = JSON.stringify(strip(before));
  expect(a === b, `import restores the exported state exactly\n before: ${b.slice(0, 300)}\n after:  ${a.slice(0, 300)}`);
  await go(page, '/notes');
  expect((await page.locator('#main').textContent()).includes('BPE merges frequent pairs'), 'notes are back');
  // undo the import once: back to the reset state
  await go(page, '/settings');
  await page.getByRole('button', { name: /^Undo last import/ }).click();
  await flush(page);
  expect(!Object.keys((await stored(page)).lessons).length, 'Undo returns to the state before the import');
  fs.rmSync(file, { force: true }); fs.rmSync(junk, { force: true });
  return page;
});

test('blocked storage shows a banner, keeps working in memory; a full quota warns', async () => {
  const page = await newPage();
  await page._context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
  });
  await page.goto(URL0);
  await ready(page);
  const banner = page.locator('#banners .banner[role=alert]');
  await banner.waitFor();
  expect(/Progress cannot be saved/.test(await banner.textContent()), 'banner explains that progress cannot be saved');
  expect(await banner.getByRole('button', { name: 'Export backup' }).isVisible(), 'banner offers an export');
  await page.click('button[type=submit]');
  await at(page, '/today');
  await go(page, lessonRoute(L1));
  await page.getByRole('button', { name: 'Mark complete' }).first().click();
  await page.getByRole('button', { name: '✓ Completed' }).first().waitFor();
  expect(await page.evaluate((id) => window.GA.store.mode === 'memory' && window.GA.store.state.lessons[id].done, L1.id), 'progress kept in memory');
  await go(page, '/settings');
  expect((await page.locator('#main').textContent()).includes('NOT saved: storage is blocked'), 'Settings says progress is not saved');
  // quota: writes larger than 3 KB fail with QuotaExceededError
  const p2 = await newPage();
  await p2._context.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(v).length > 3000) throw new DOMException('quota', 'QuotaExceededError'); return set.call(this, k, v); };
  });
  await open(p2, lessonRoute(L1), onboarded());
  await p2.locator(`#${L1.id}-notes-box`).fill('x'.repeat(4000));
  await sleep(450);
  await p2.evaluate(() => window.GA.store.flush());
  await p2.getByText(/Browser storage is full/).waitFor({ timeout: 3000 });
  expect(await p2.evaluate(() => window.GA.store.mode) === 'local', 'a full quota keeps local mode (the next smaller save can succeed)');
  await p2._context.close();
  return page;
});

test('unreadable saved data: starts fresh, keeps a raw copy to download', async () => {
  const page = await newPage();
  await open(page, '/today', '{"schemaVersion":1, "profile": {broken');
  const banner = page.locator('#banners .banner', { hasText: 'could not be read' });
  await banner.waitFor();
  const [dl] = await Promise.all([page.waitForEvent('download'), banner.getByRole('button', { name: 'Download raw copy' }).click()]);
  const raw = fs.readFileSync(await dl.path(), 'utf8');
  expect(raw.includes('{broken'), 'the raw copy is the unreadable text');
  await banner.getByRole('button', { name: 'Dismiss' }).click();
  expect(await page.locator('#banners .banner').count() === 0, 'the banner can be dismissed');
  return page;
});

test('two open tabs: each picks up the other\'s progress, unsaved work is merged, writes never echo', async () => {
  const page = await newPage();
  await open(page, '/today', onboarded());
  const other = await page._context.newPage();
  other.on('console', (m) => { if (isProblem(m)) page._problems.push(`other tab: ${m.text()}`); });
  other.on('pageerror', (e) => page._problems.push(`other tab: uncaught ${e.message}`));
  await other.goto(URL0 + '#' + lessonRoute(L1));
  await ready(other);
  const countWrites = (k) => { window.__writes = 0; window.addEventListener('storage', (e) => { if (e.key === k) window.__writes++; }); };
  await page.evaluate(countWrites, KEY);
  await other.evaluate(countWrites, KEY);
  // 1. the first tab has no unsaved progress: it adopts the other tab's write and keeps its own screen
  await other.getByRole('button', { name: 'Mark complete' }).first().click();
  await other.evaluate(() => window.GA.store.flush());
  const diag = (p) => p.evaluate((k) => { const s = window.GA.store.state, ls = JSON.parse(localStorage.getItem(k) || 'null');
    return { onboarded: s.profile.onboarded, lessons: Object.keys(s.lessons), stored: ls && { onboarded: ls.profile.onboarded, lessons: Object.keys(ls.lessons || {}) }, url: location.hash, writes: window.__writes }; }, KEY);
  await page.waitForFunction((id) => { const s = window.GA.store.state; return !!(s.lessons[id] && s.lessons[id].done); }, L1.id, { timeout: 8000 })
    .catch(async () => { throw new Error(`the first tab sees the lesson completed in the other tab: first ${JSON.stringify(await diag(page))}, other ${JSON.stringify(await diag(other))}`); });
  await page.getByText('Progress updated from another tab.').first().waitFor({ timeout: 5000 });
  expect(page.url().endsWith('#/today'), `the first tab stays on its own screen (${page.url().split('#')[1]}, h1 ${await h1(page)})`);
  // ... and its redraw does not write back, so the tabs do not trigger each other's saves in a loop
  await sleep(1200);
  const seen = await page.evaluate(() => window.__writes);
  await sleep(1000);
  expect(await other.evaluate(() => window.__writes) === 0, `the first tab echoed ${await other.evaluate(() => window.__writes)} write(s) back to the other tab`);
  expect(await page.evaluate(() => window.__writes) === seen, 'with nobody acting, no further writes arrive (no save loop between the tabs)');
  // 2. the first tab has unsaved progress (a note being typed) when the other tab saves: both are kept
  await page.evaluate((id) => { const st = window.GA.store; st.update((s) => { s.notes[id] = 'typed in the first tab'; }); clearTimeout(st.timer); }, L1.id);
  await other.evaluate((id) => { window.GA.learn.markLesson(id, true); window.GA.store.flush(); }, L2.id);
  await page.getByText(/merged with this tab/).first().waitFor({ timeout: 5000 });
  await flush(page);
  const s = await stored(page);
  expect(s.notes[L1.id] === 'typed in the first tab' && s.lessons[L1.id] && s.lessons[L1.id].done && s.lessons[L2.id] && s.lessons[L2.id].done,
    `the saved progress has the first tab's note and both lessons: ${JSON.stringify({ notes: s.notes, lessons: Object.keys(s.lessons) })}`);
  await other.waitForFunction((id) => window.GA.store.state.notes[id] === 'typed in the first tab', L1.id, { timeout: 5000 })
    .catch(() => { throw new Error('the other tab picks up the merged progress'); });
  await other.close();
  return page;
});

test('navigation at 1440×900: top bar, sidebar, breadcrumbs, back button, search, On this page', async () => {
  const page = await newPage();
  await open(page, '/today', onboarded());
  for (const id of ['plan', 'learn', 'practice', 'interview', 'progress', 'today']) {
    await page.click(`nav.topnav a[data-nav="${id}"]`);
    await at(page, `/${id}`);
    await page.locator('#main h1').first().waitFor();
    expect(await page.locator(`nav.topnav a[data-nav="${id}"][aria-current="page"]`).count() === 1, `${id} marked current`);
    await noHorizontalOverflow(page, id);
  }
  await page.click(`.side-link[data-nav="settings"]`);
  await at(page, '/settings');
  // sidebar: open module 1 and a lesson
  const det = page.locator(`.side-mod[data-module="${L2.module}"]`);
  if (!(await det.evaluate((d) => d.open))) await det.locator('summary').click();
  await det.locator(`a[href="#${lessonRoute(L2)}"]`).click();
  await at(page, lessonRoute(L2));
  expect((await h1(page)).includes(L2.title), 'sidebar opens the lesson');
  await page.getByRole('link', { name: 'Learn', exact: true }).first().click();
  await at(page, '/learn');
  await page.goBack();
  await at(page, lessonRoute(L2));
  expect((await h1(page)).includes(L2.title), 'the back button returns to the lesson');
  // On this page
  const toc = page.locator('#toc a', { hasText: 'Common mistakes' });
  await toc.click();
  await sleep(300);
  const inView = await page.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight; }, `${L2.id}-mistakes`);
  expect(inView, '"On this page" scrolls to the section');
  // search with / and Ctrl+K, keyboard selection
  await page.keyboard.press('/');
  const dlg = page.locator('dialog.search-dlg');
  await dlg.waitFor();
  const from = page.url();
  await page.keyboard.type(L1.title);
  await dlg.locator('li[role=option]').first().waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  const target = await dlg.locator('li[role=option][aria-selected=true] a').getAttribute('href');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('dialog.search-dlg'));
  expect(page.url() !== from && page.url().endsWith(target), `Enter opens the selected result ${target} (${page.url()})`);
  await page.keyboard.press('Control+k');
  await dlg.waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog.search-dlg'));
  // reopening the file returns to the last screen
  for (let i = 0; i < 3 && !page.url().endsWith('#/reference'); i++) { // see the note on reloadUntil
    await go(page, '/reference');
    await flush(page);
    await page.goto(URL0);
    await ready(page);
  }
  expect(page.url().endsWith('#/reference'), `reopening returns to the last screen, got ${page.url()}`);
  return page;
});

test('navigation at 390×844: tab bar, More sheet, drawer, no sideways scrolling', async () => {
  const page = await newPage({ viewport: { width: 390, height: 844 } });
  await open(page, '/today', onboarded());
  expect(await page.locator('.tabbar').isVisible() && !(await page.locator('.topnav').isVisible()), 'phones show the tab bar, not the top navigation');
  for (const id of ['learn', 'practice', 'progress', 'today']) {
    await page.click(`.tabbar a[data-nav="${id}"]`);
    await at(page, `/${id}`);
    await page.locator('#main h1').first().waitFor();
    await noHorizontalOverflow(page, id);
  }
  const more = page.locator('.tabbar button', { hasText: 'More' });
  await more.click();
  const sheet = page.locator('#more-sheet');
  await sheet.waitFor({ state: 'visible' });
  expect(await more.getAttribute('aria-expanded') === 'true', 'More reports expanded');
  await sheet.getByRole('link', { name: 'Reference' }).click();
  await at(page, '/reference');
  await sheet.waitFor({ state: 'hidden' });
  await noHorizontalOverflow(page, 'reference');
  await more.click();
  await sheet.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  // the course drawer
  await page.click('#menu-btn');
  await page.locator('#sidebar').getByRole('link', { name: 'Plan' }).click();
  await at(page, '/plan');
  expect(!(await page.evaluate(() => document.getElementById('app').classList.contains('sidebar-open'))), 'the drawer closes after navigating');
  await noHorizontalOverflow(page, 'plan');
  await go(page, lessonRoute(L1));
  await noHorizontalOverflow(page, 'lesson');
  return page;
});

test('keyboard only: skip link, a lesson (complete, try it, quick check) and a full quiz', async () => {
  const page = await newPage();
  await open(page, '/today', onboarded());
  const focusLog = [];
  const active = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return null;
    const cs = getComputedStyle(a);
    const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
    const first = (sel) => { const el = document.querySelector(sel); return !!(el && el.contains(a)); };
    return { tag: a.tagName, type: a.type || '', text: (a.getAttribute('aria-label') || a.textContent || a.value || '').trim().slice(0, 60), id: a.id, cls: String(a.className), ring,
      inTry: first('.tryit'), inQuick: first('.quick-q') };
  });
  async function tabTo(pred, what, max = 250) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      const a = await active();
      if (a) focusLog.push(a);
      if (a && pred(a)) return a;
    }
    throw new Error(`could not reach ${what} with Tab`);
  }
  // skip link first
  await page.keyboard.press('Tab');
  const first = await active();
  expect(first && /skip-link/.test(first.cls), `the first Tab stop is the skip link, got ${JSON.stringify(first)}`);
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement && document.activeElement.id === 'main'), 'the skip link moves focus to the main content');
  expect(page.url().endsWith('#/today') && (await h1(page)).startsWith('Good'), 'the skip link keeps the current screen');
  // search to the lesson
  await page.keyboard.press('/');
  await page.keyboard.type(L1.title);
  await page.locator('dialog.search-dlg li[role=option]').first().waitFor();
  await page.keyboard.press('Enter');
  await at(page, lessonRoute(L1));
  await page.locator('#main h1').first().waitFor();
  await tabTo((a) => a.tag === 'BUTTON' && a.text === 'Mark complete', 'Mark complete');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '✓ Completed' }).first().waitFor();
  // first try-it task (widgets with their own inputs may come before it): answer with the keyboard and check
  const tryKind = await page.locator('.tryit').first().evaluate((el) => (el.querySelector('.opts input[type=radio]') ? 'radio' : el.querySelector('.order-list') ? 'order' : el.querySelector('input.blank') ? 'fill' : el.querySelector('input, textarea') ? 'text' : 'none'));
  if (tryKind === 'radio') {
    await tabTo((a) => a.inTry && a.tag === 'INPUT' && a.type === 'radio', 'the first try-it option');
    await page.keyboard.press('Space');
  } else if (tryKind === 'order') {
    await tabTo((a) => a.inTry && a.tag === 'BUTTON' && /down$/.test(a.text), 'a try-it move-down button');
    await page.keyboard.press('Enter');
  } else if (tryKind !== 'none') {
    await tabTo((a) => a.inTry && (a.tag === 'INPUT' || a.tag === 'TEXTAREA'), 'the first try-it input');
    await page.keyboard.type('42');
    if (tryKind === 'fill') for (let i = 1; i < await page.locator('.tryit').first().locator('input.blank').count(); i++) { await page.keyboard.press('Tab'); await page.keyboard.type('42'); }
  }
  await tabTo((a) => a.inTry && a.tag === 'BUTTON' && /^Check my answer|^Reveal model answer/.test(a.text), 'Check my answer');
  await page.keyboard.press('Enter');
  await page.locator('.tryit .feedback p').first().waitFor();
  // first quick question
  const quick = page.locator('.quick-q').first();
  await quick.scrollIntoViewIfNeeded();
  await tabTo((a) => a.inQuick && a.tag === 'INPUT' && (a.type === 'radio' || a.type === 'checkbox'), 'the first quick question');
  await page.keyboard.press('Space');
  await tabTo((a) => a.inQuick && a.tag === 'BUTTON' && a.text === 'Check', 'Check');
  await page.keyboard.press('Enter');
  await quick.locator('.q-feedback').waitFor();
  // a full module quiz by keyboard
  await page.keyboard.press('/');
  await page.keyboard.type(`M${MODULES[0].num} `);
  await page.locator('dialog.search-dlg li[role=option]').first().waitFor();
  await page.keyboard.press('Enter');
  await at(page, `/learn/${MODULES[0].id}`);
  await tabTo((a) => a.tag === 'A' && a.text === 'Take the module quiz', 'Take the module quiz');
  await page.keyboard.press('Enter');
  await at(page, `/practice/quiz/${MODULES[0].id}`);
  const n = (MODULES[0].quiz || []).length;
  for (let i = 0; i < n; i++) await answerQuestion(page, 'keyboard', tabTo);
  await page.getByText(/You scored \d+ out of \d+/).waitFor();
  const missing = focusLog.filter((f) => !f.ring && f.tag !== 'MAIN' && f.tag !== 'H1');
  expect(!missing.length, `every keyboard stop shows a focus ring; none on: ${missing.slice(0, 5).map((f) => `${f.tag}.${f.cls} "${f.text}"`).join('; ')}`);
  return page;
});

test('scroll boxes: a box whose content overflows is a Tab stop, also when it is laid out late (Versions & sources parts)', async () => {
  const page = await newPage({ viewport: { width: 390, height: 844 } });
  await open(page, '/settings/sources', onboarded());
  const tabStop = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return { over: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, tab: el.getAttribute('tabindex') }; }, sel);
  // 1. a table box laid out only near the screen (content-visibility: auto), rows of plain text and no control: it
  //    keeps its own size when its table is laid out, so only the table's size shows that it now overflows
  await page.evaluate(() => {
    const rows = Array.from({ length: 80 }, (_, i) => `<tr><td>row ${i + 1}</td><td>plain text, no link</td></tr>`).join('');
    const box = document.createElement('div');
    box.className = 'table-wrap';
    box.id = 'qa-late-box';
    // the estimate is taller than the box's max-height (70vh), as on Versions & sources, so the box is the same
    // height before and after its table is laid out
    box.style.cssText = 'content-visibility: auto; contain-intrinsic-size: auto 3600px; margin-top: 4000px';
    box.innerHTML = `<table><thead><tr><th>Row</th><th>Text</th></tr></thead><tbody>${rows}</tbody></table>`;
    document.getElementById('main').appendChild(box);
  });
  await sleep(300);
  await page.evaluate(() => document.getElementById('qa-late-box').scrollIntoView());
  await sleep(500);
  let s = await tabStop('#qa-late-box');
  expect(s.over && s.tab === '0', `a late-laid-out box that overflows is a Tab stop (overflows: ${s.over}, tabindex ${s.tab})`);
  await page.evaluate(() => { const tb = document.querySelector('#qa-late-box tbody'); while (tb.rows.length > 2) tb.deleteRow(-1); });
  await sleep(400);
  s = await tabStop('#qa-late-box');
  expect(!s.over && s.tab === null, `once everything fits, it is not a Tab stop (overflows: ${s.over}, tabindex ${s.tab})`);
  await page.evaluate(() => document.getElementById('qa-late-box').remove());
  // 2. every part of the real page that has no link of its own, checked while it is on screen
  const parts = await page.evaluate(() => [...document.querySelectorAll('#main .table-wrap')].map((el, i) => (el.querySelector('a[href], button, input, select, textarea') ? -1 : i)).filter((i) => i >= 0));
  for (const i of parts) {
    await page.evaluate((k) => document.querySelectorAll('#main .table-wrap')[k].scrollIntoView(), i);
    await sleep(400);
    const r = await page.evaluate((k) => { const el = document.querySelectorAll('#main .table-wrap')[k]; return { over: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, tab: el.getAttribute('tabindex') }; }, i);
    expect(!r.over || r.tab === '0', `Versions & sources: table box ${i + 1} overflows without a control inside and is not a Tab stop`);
  }
  console.log(`      ${parts.length} Versions & sources table boxes without a link checked on screen`);
  await page._context.close();
});

/** Answer the current quiz question and move on. mode 'mouse' clicks; 'keyboard' uses only Tab, Space, arrows, typing, Enter. */
async function answerQuestion(page, mode, tabTo) {
  const q = page.locator('.quiz fieldset.q').first();
  await q.waitFor();
  const kind = await q.evaluate((el) => (el.querySelector('input[type=radio]') ? 'single' : el.querySelector('input[type=checkbox]') ? 'multi' : el.querySelector('select') ? 'match' : el.querySelector('.order-list') ? 'order' : 'short'));
  if (mode === 'mouse') {
    if (kind === 'single' || kind === 'multi') await q.locator('label.opt').first().click();
    else if (kind === 'match') { const sels = q.locator('select'); for (let i = 0; i < await sels.count(); i++) await sels.nth(i).selectOption({ index: 1 + (i % ((await sels.nth(i).locator('option').count()) - 1)) }); }
    else if (kind === 'short') await q.locator('input[type=text]').fill('test');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.locator('.quiz .q-feedback').waitFor();
    await page.locator('.quiz button.btn.primary:not([hidden])', { hasText: /Next question|See results/ }).click();
    return;
  }
  if (kind === 'single' || kind === 'multi') {
    await tabTo((a) => a.tag === 'INPUT' && (a.type === 'radio' || a.type === 'checkbox'), 'an answer option');
    await page.keyboard.press('Space');
  } else if (kind === 'match') {
    const count = await q.locator('select').count();
    for (let i = 0; i < count; i++) { await tabTo((a) => a.tag === 'SELECT', 'a match list'); await page.keyboard.press('ArrowDown'); }
  } else if (kind === 'short') {
    await tabTo((a) => a.tag === 'INPUT' && a.type === 'text', 'the short answer');
    await page.keyboard.type('test');
  } else {
    await tabTo((a) => a.tag === 'BUTTON' && /down$/.test(a.text), 'a move-down button');
    await page.keyboard.press('Enter');
  }
  await tabTo((a) => a.tag === 'BUTTON' && a.text === 'Check', 'Check');
  await page.keyboard.press('Enter');
  await page.locator('.quiz .q-feedback').waitFor();
  const a = await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
  expect(/Next question|See results/.test(a), `after Check, focus moves to the next button (got "${a}")`);
  await page.keyboard.press('Enter');
}

/** Files of a ZIP written by GA.zip (stored entries only): {name: Buffer}. */
function readStoredZip(buf) {
  const out = {};
  for (let at = 0; at + 30 <= buf.length && buf.readUInt32LE(at) === 0x04034b50;) {
    const method = buf.readUInt16LE(at + 8), size = buf.readUInt32LE(at + 18), nameLen = buf.readUInt16LE(at + 26), extra = buf.readUInt16LE(at + 28);
    expect(method === 0, `zip entry at ${at} is compressed (method ${method}); GA.zip stores files`);
    const name = buf.subarray(at + 30, at + 30 + nameLen).toString('utf8');
    out[name] = buf.subarray(at + 30 + nameLen + extra, at + 30 + nameLen + extra + size);
    at += 30 + nameLen + extra + size;
  }
  return out;
}
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const isLab = (id) => MODULES.some((m) => (m.labs || []).some((l) => l.id === id));

test('lab downloads rebuild each uv.lock byte for byte (lab page zip and single file, checkpoint session zip)', async () => {
  const packed = (id) => ((DATA.labfiles || {})[id] || []).some((f) => f.lock);
  const labId = Object.keys(DATA.labfiles || {}).find((id) => isLab(id) && packed(id));
  const cp = MODULES.map((m) => m.checkpoint && m.checkpoint.id).find((id) => id && packed(id));
  expect(labId && cp && (DATA.lockblocks || []).length, 'the build stores lock files as shared blocks (a lab and a checkpoint with a packed uv.lock)');
  const page = await newPage();
  const fromRepo = (p) => fs.readFileSync(path.join(REPO, 'labs', p));
  async function zipOf(button) {
    const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
    return readStoredZip(fs.readFileSync(await dl.path()));
  }
  for (const [route, id] of [[`/practice/lab/${labId}`, labId], [`/session/${cp}`, cp]]) {
    if (route === `/practice/lab/${labId}`) await open(page, route, onboarded()); else await go(page, route);
    const files = DATA.labfiles[id];
    const zip = await zipOf(page.getByRole('button', { name: /^Download all as \.zip/ }).first());
    expect(Object.keys(zip).length === files.length, `${id}: the zip holds ${Object.keys(zip).length} of ${files.length} files`);
    for (const f of files) {
      const got = zip[f.path];
      expect(got, `${id}: ${f.path} is missing from the zip`);
      if (f.lock) expect(got.equals(fromRepo(f.path)), `${id}: ${f.path} in the zip differs from labs/${f.path} (${got.length} against ${fromRepo(f.path).length} bytes)`);
      else if (f.text != null) expect(got.equals(Buffer.from(f.text, 'utf8')), `${id}: ${f.path} in the zip differs from the build's copy`);
    }
    if (id === labId) {   // the single-file download in the file list
      const lock = files.find((f) => f.lock);
      await page.getByText(/^Individual files \(/).first().click();
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: lock.path, exact: true }).click()]);
      const one = fs.readFileSync(await dl.path());
      expect(dl.suggestedFilename() === 'uv.lock' && one.equals(fromRepo(lock.path)), `the single ${lock.path} download is byte-identical to labs/${lock.path}`);
      const shown = await page.locator('.file-list li', { hasText: lock.path }).textContent();
      expect(new RegExp(`${(fromRepo(lock.path).length / 1024).toFixed(1)} KB`).test(shown), `the file list shows the rebuilt size: "${shown.trim()}"`);
    }
  }
  return page;
});
test('unbuilt widget embeds render nothing and log nothing; built ones mount', async () => {
  const page = await newPage();
  await open(page, '/today', onboarded());
  const info = await page.evaluate(() => {
    const out = [];
    for (const m of window.GA.data.modules) for (const L of m.lessons) {
      const ids = (L.how_html.match(/data-widget="([\w-]+)"/g) || []).map((x) => x.slice(13, -1));
      for (const id of ids) out.push({ route: `/learn/${m.id}/${L.id.split('-')[1]}`, id, built: window.GA.widgets.has(id) });
    }
    return out;
  });
  expect(info.length > 0, 'the content embeds widgets');
  let unbuilt = 0;
  for (const w of info) {
    await go(page, w.route);
    const el = page.locator(`.ga-widget[data-widget="${w.id}"]`).first();
    if (w.built) expect(await el.locator('.widget-shell').isVisible(), `${w.id} mounts in ${w.route}`);
    else { unbuilt++; expect(!(await el.isVisible()) && (await el.evaluate((x) => x.getBoundingClientRect().height)) === 0, `${w.id} (not built) shows nothing in ${w.route}`); }
  }
  // an unbuilt widget id in a fresh embed: hidden, silent
  const hidden = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<div class="ga-widget" data-widget="not-built-yet"></div>'; document.getElementById('main').appendChild(d); window.GA.ui.enhance(d); return d.firstChild.hidden && d.firstChild.textContent === ''; });
  expect(hidden, 'a placeholder for an unknown widget is hidden and empty');
  console.log(`      ${info.length} embeds, ${unbuilt} not built yet`);
  return page;
});

test('simulator keys: Space presses a widget\'s own buttons and summaries, the stepper\'s keys act on its controls, reduced motion never auto-plays', async () => {
  const status = (page) => page.locator('.widget-shell .stepper .stepper-status').first().textContent();
  const playLabel = (page) => page.locator('.widget-shell .stepper button').first().textContent();
  const stepperBtn = (page, name) => page.locator('.widget-shell .stepper button', { hasText: name }).first();
  // 1. reduced motion (the system setting): Play shows the last step at once; keys work on the stepper's controls
  const page = await newPage();
  await open(page, '/practice/sim/tokeniser', onboarded());
  const total = Number(((await status(page)).match(/(\d+) steps/) || [])[1]);
  expect(total > 1, `the tokeniser's stepper is ready ("${await status(page)}")`);
  await page.locator('.widget-shell input[type=number]').first().fill('12');
  await page.locator('.widget-shell button', { hasText: 'Commit prediction' }).focus();
  await page.keyboard.press('Space');
  await page.getByText(/o200k_base uses \d+ tokens/).first().waitFor({ timeout: 3000 })
    .catch(() => { throw new Error('Space on the widget\'s own "Commit prediction" button presses it'); });
  expect(/^Ready/.test(await status(page)), `Space on another button leaves the stepper alone ("${await status(page)}")`);
  await stepperBtn(page, 'Play').focus();
  await page.keyboard.press('Space');
  expect((await status(page)).startsWith(`Step ${total} of ${total}`) && (await playLabel(page)).trim() === 'Play', `with reduced motion, Space on Play shows step ${total} at once without a timer ("${await status(page)}", button "${(await playLabel(page)).trim()}")`);
  await page.keyboard.press('r');
  expect(/^Ready/.test(await status(page)), 'R on the stepper resets');
  await stepperBtn(page, 'Step').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  expect((await status(page)).startsWith(`Step 2 of ${total}`), `the right arrow steps ("${await status(page)}")`);
  await page.locator('.widget-shell input[type=range]').first().focus();
  await page.keyboard.press('r');
  await page.keyboard.press('Space');
  expect((await status(page)).startsWith(`Step 2 of ${total}`), `keys outside the stepper's controls do not drive it ("${await status(page)}")`);
  // 2. a widget's stage buttons keep Space (RAG step-through)
  await go(page, '/practice/sim/ragstep');
  await page.locator('.rs-strip button').nth(2).focus();
  await page.keyboard.press('Space');
  expect((await status(page)).startsWith('Step 3 of'), `Space on a stage button selects that stage ("${await status(page)}")`);
  // 2b. the agent trace viewer: Space on a summary opens it and leaves the replay alone
  await go(page, '/practice/sim/tracer');
  await page.locator('.tr-seg label', { hasText: /loop/i }).first().click();
  const trStatus = () => page.locator('.widget-shell .stepper .stepper-status').first().textContent();
  const before = await trStatus();
  const summary = page.locator('.tr-fails > summary').first();
  await summary.focus();
  await page.keyboard.press('Space');
  expect(await page.locator('.tr-fails').first().evaluate((d) => d.open), 'Space on the trace viewer\'s "What the checker reported" opens it');
  expect((await trStatus()) === before, `Space on a summary leaves the trace replay alone ("${before}" became "${await trStatus()}")`);
  // 3. motion allowed: Space on Play starts and stops the timer; the Reduce motion setting turns auto-play off
  const p2 = await newPage({ reducedMotion: 'no-preference' });
  await open(p2, '/practice/sim/tokeniser', onboarded());
  await stepperBtn(p2, 'Play').focus();
  await p2.keyboard.press('Space');
  expect((await playLabel(p2)).trim() === 'Pause', 'without reduced motion, Space on Play starts playing');
  await p2.keyboard.press('Space');
  expect((await playLabel(p2)).trim() === 'Play', 'Space again pauses');
  await p2.evaluate(() => window.GA.store.update((s) => { s.settings.reducedMotion = true; }));
  await p2.keyboard.press('Space');
  expect((await status(p2)).startsWith(`Step ${total} of ${total}`) && (await playLabel(p2)).trim() === 'Play', `with the Reduce motion setting on, Play shows the last step at once ("${await status(p2)}")`);
  page._problems.push(...p2._problems);
  await p2._context.close();
  return page;
});

test('every route renders at 1440×900, 390×844 and 320×640 (and key screens at 768, 1024, 1920): no errors, no sideways scroll, diagram text 12 px or more', async () => {
  const routes = allRoutes();
  const sizes = [[1440, 900, routes], [390, 844, routes], [320, 640, routes], [768, 1024, KEY_SCREENS], [1024, 768, KEY_SCREENS], [1920, 1080, KEY_SCREENS]];
  const problems = [];
  let pages = 0;
  for (const [w, hh, list] of (QUICK ? sizes.slice(0, 2).map(([a, b]) => [a, b, KEY_SCREENS]) : sizes)) {
    const page = await newPage({ viewport: { width: w, height: hh } });
    await open(page, '/today', onboarded({ settings: { theme: w === 390 ? 'dark' : 'light' } }));
    for (const r of list) {
      await page.evaluate((x) => { location.hash = x; }, r);
      await at(page, r).catch(() => problems.push(`${w}px ${r}: not rendered (no h1)`));
      await sleep(120);
      const res = await page.evaluate(() => {
        const de = document.documentElement;
        const out = { sw: de.scrollWidth, w: window.innerWidth, small: [] };
        for (const t of document.querySelectorAll('.diagram-fig svg text')) {
          const svg = t.ownerSVGElement, vb = svg.viewBox.baseVal;
          const scale = vb && vb.width ? svg.getBoundingClientRect().width / vb.width : 1;
          const px = parseFloat(t.getAttribute('font-size')) * scale;
          if (svg.getBoundingClientRect().width > 0 && px < 11.95) { out.small.push(`"${t.textContent.slice(0, 24)}" at ${px.toFixed(1)} px`); break; }
        }
        return out;
      });
      pages++;
      if (res.sw > res.w + 1) problems.push(`${w}px ${r}: scrolls sideways (${res.sw} > ${res.w})`);
      if (res.small.length) problems.push(`${w}px ${r}: diagram text ${res.small[0]}`);
    }
    problems.push(...page._problems.map((p) => `${w}px: ${p}`));
    page._problems.length = 0;
    await page._context.close();
  }
  console.log(`      ${pages} route renders checked`);
  expect(!problems.length, problems.slice(0, 15).join('\n'));
});

const KEY_SCREENS = ['/today', '/plan', '/learn', '/learn/m01', '/learn/m01/l1', '/practice', '/practice/quiz/m01', '/practice/cards', '/practice/lab/m01-lab1',
  '/projects', '/interview', '/reference', '/reference/matrix', '/progress', '/notes', '/settings', '/settings/sources', '/session/m01-l1'];
function allRoutes() {
  const R = ['/today', '/plan', '/learn', '/practice', '/practice/labs', '/practice/quizzes', '/practice/mixed', '/practice/retry', '/practice/catchup', '/practice/cards', '/practice/drills', '/practice/sims',
    '/projects', '/interview', '/interview/mock', '/interview/designs', '/interview/star', '/interview/certification', '/reference', '/reference/cheatsheets', '/reference/glossary',
    '/reference/commands', '/reference/matrix', '/reference/changed', '/reference/prompts', '/reference/checklists', '/progress', '/notes', '/settings', '/settings/sources', '/no-such-page'];
  for (const m of MODULES) {
    R.push(`/learn/${m.id}`, `/practice/quiz/${m.id}`);
    for (const L of m.lessons || []) R.push(lessonRoute(L));
    for (const lab of m.labs || []) R.push(`/practice/lab/${lab.id}`);
    for (const c of m.cheatsheets || []) R.push(`/reference/cheatsheet/${c.id}`);
  }
  for (const p of DATA.plan || []) if (p.kind !== 'lesson') R.push(`/session/${p.id}`);
  if (DATA.plan && DATA.plan[0]) R.push(`/session/${DATA.plan[0].id}`);
  for (const id of Object.keys(DATA.recordings || {})) R.push(`/practice/sim/${id}`);
  for (const p of DATA.projects || []) R.push(`/projects/${p.id}`);
  const q = ((DATA.interview || {}).questions || [])[0];
  if (q) R.push(`/interview/q/${q.id}`);
  for (const f of (DATA.interview || {}).formats || []) R.push(`/interview/mock/${f.id}`);
  for (const d of (DATA.interview || {}).drills || []) R.push(`/practice/drill/${d.id}`);
  return Array.from(new Set(R));
}

test('axe-core: no serious or critical issues on the main screens and the simulators, light and dark (simulators: heading order too)', async () => {
  expect(axeSource, 'axe-core not found on NODE_PATH');
  const screens = ['/welcome', ...KEY_SCREENS, '/reference/cheatsheet/' + ((MODULES[0].cheatsheets || [])[0] || {}).id, '/reference/changed', '/interview/q/' + (((DATA.interview || {}).questions || [])[0] || {}).id];
  const found = [];
  let scans = 0;
  for (const theme of ['light', 'dark']) {
    for (const [w, hh] of [[1440, 900], [390, 844]]) {
      const page = await newPage({ viewport: { width: w, height: hh } });
      // a reviewed lesson so flashcards and progress show real content
      await open(page, '/today', onboarded({ settings: { theme } }));
      await page.evaluate((id) => { window.GA.learn.markLesson(id, true); window.GA.router.resolve(); }, L1.id);
      // every simulator page: the widget's outline (h3 title, h4 parts) must follow the page's h1 without a skipped level
      const sims = w === 390 ? [] : await page.evaluate(() => window.GA.widgets.list().map((x) => `/practice/sim/${x.id}`));
      for (const r of (w === 390 ? ['/today', '/learn/m01/l1', '/practice/cards', '/settings'] : screens.concat(sims))) {
        if (r === '/welcome') await page.evaluate(() => { window.GA.store.state.profile.onboarded = false; });
        await page.evaluate((x) => { location.hash = x; }, r);
        await at(page, r);
        await sleep(150);
        if (r === '/welcome') await page.evaluate(() => { window.GA.store.state.profile.onboarded = true; });
        if (w === 390 && r === '/today') { await page.locator('.tabbar button', { hasText: 'More' }).click(); await sleep(100); }
        const v = await axeScan(page, r.startsWith('/practice/sim/') ? ['heading-order'] : []);
        scans++;
        for (const x of v) found.push(`${theme} ${w}px ${r}: [${x.impact}] ${x.id} — ${x.help} (${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')})`);
        if (w === 390 && r === '/today') await page.keyboard.press('Escape');
      }
      await page._context.close();
    }
  }
  console.log(`      ${scans} axe scans`);
  expect(!found.length, found.slice(0, 20).join('\n'));
});
/** Serious and critical axe violations, plus violations of any impact for the rule ids in `alsoRules`. */
async function axeScan(page, alsoRules = []) {
  const has = await page.evaluate(() => !!window.axe);
  if (!has) await page.evaluate(axeSource);
  const res = await page.evaluate(async (also) => {
    const r = await window.axe.run(document, { resultTypes: ['violations'] });
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical' || also.includes(v.id)).map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target })) }));
  }, alsoRules);
  return res;
}

test('first paint and first screen in under 1 s', async () => {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const page = await newPage();
    await page._context.addInitScript(() => {
      new MutationObserver((_, obs) => { if (document.querySelector('#main h1')) { window.__firstScreen = performance.now(); obs.disconnect(); } }).observe(document, { childList: true, subtree: true });
    });
    // a returning learner: progress saved, the file reopened on Today
    await open(page, '/today', onboarded());
    expect(await page.evaluate(() => location.hash) === '#/today', 'reopened on Today');
    const t = await page.evaluate(() => ({ fcp: ((performance.getEntriesByName('first-contentful-paint')[0]) || {}).startTime, screen: window.__firstScreen }));
    runs.push(t);
    await page._context.close();
  }
  const med = (k) => runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b)[1];
  console.log(`      first contentful paint ${Math.round(med('fcp'))} ms, Today rendered at ${Math.round(med('screen'))} ms (median of 3)`);
  expect(med('fcp') < 1000, `first contentful paint ${med('fcp')} ms`);
  expect(med('screen') < 1000, `Today rendered after ${med('screen')} ms`);
});

test('screenshots for visual review (Today, lesson, quiz, Progress, Settings; desktop and phone; light and dark)', async () => {
  if (!SCREENS) { console.log('      skipped (no --screens directory)'); return; }
  fs.mkdirSync(SCREENS, { recursive: true });
  let n = 0;
  for (const theme of ['light', 'dark']) for (const [w, hh, name] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    const page = await newPage({ viewport: { width: w, height: hh } });
    await open(page, '/today', onboarded({ settings: { theme } }));
    await page.evaluate((id) => { window.GA.learn.markLesson(id, true); window.GA.router.resolve(); }, L1.id);
    for (const [r, label] of [['/today', 'today'], [lessonRoute(L2), 'lesson'], [`/practice/quiz/${MODULES[0].id}`, 'quiz'], ['/progress', 'progress'], ['/settings', 'settings']]) {
      await go(page, r);
      await sleep(250);
      await page.screenshot({ path: path.join(SCREENS, `${label}-${name}-${theme}.png`) });
      n++;
    }
    await page._context.close();
  }
  console.log(`      ${n} screenshots in ${SCREENS}`);
});

// ------------------------------------------------------------------ run
const type = pw[BROWSER];
if (!type) { console.error(`unknown browser ${BROWSER}`); process.exit(2); }
try { browser = await type.launch(); } catch (e) { console.error(`${BROWSER} cannot start here: ${String(e.message).split('\n').slice(0, 4).join(' ')}`); process.exit(3); }
console.log(`B9 browser tests · ${BROWSER} ${browser.version()} · ${path.basename(APP)} (${(fs.statSync(APP).size / 1e6).toFixed(2)} MB, ${MODULES.length} modules, ${LESSONS.length} lessons) · served as ${URL0}`);
const t0 = Date.now();
for (const t of tests) {
  if (ONLY && !t.name.toLowerCase().includes(String(ONLY).toLowerCase())) continue;
  const start = Date.now();
  let page = null, err = null;
  try { page = await t.fn(); } catch (e) { err = e; }
  const extra = page && page._problems ? page._problems : [];
  if (!err && extra.length) err = new Error(extra.slice(0, 8).join('\n'));
  if (page && page._context) await page._context.close().catch(() => {});
  results.push({ name: t.name, ok: !err, ms: Date.now() - start, err });
  console.log(`${err ? '  FAIL' : '  ok  '} ${t.name} (${((Date.now() - start) / 1000).toFixed(1)} s)${err ? '\n        ' + String(err.message || err).split('\n').join('\n        ') : ''}`);
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed in ${((Date.now() - t0) / 1000).toFixed(0)} s (${BROWSER})`);
process.exit(failed.length ? 1 : 0);

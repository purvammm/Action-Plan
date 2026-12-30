// Shared helpers for the QA part 2 scripts (perf.mjs, axe-all.mjs, print.mjs, screenshots.mjs).
//
// The built file is served the way tests/ui/run.mjs serves it: as http://course.localhost/<file> through Playwright's
// request interception (no server, no network). Every other request is aborted and recorded as a problem, and so is
// any console error or warning and any uncaught exception. Needs NODE_PATH from /root/.cache/tools/env.sh.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const require = createRequire(import.meta.url);
export const pw = require('playwright');
export const KEY = 'genai-course:v1';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function args() {
  const a = process.argv.slice(2);
  const opt = (name, dflt) => { const i = a.indexOf(`--${name}`); return i >= 0 ? (a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true) : dflt; };
  return opt;
}

/** The course data embedded in the built file. */
export function appData(app) {
  const html = fs.readFileSync(app, 'utf8');
  const m = /id="ga-data" data-enc="([^"]*)">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('no #ga-data in the app');
  return m[1] === 'gzip+base64' ? JSON.parse(zlib.gunzipSync(Buffer.from(m[2].trim(), 'base64')).toString('utf8')) : JSON.parse(m[2]);
}

export function urlOf(app) { return `http://course.localhost/${path.basename(app)}`; }

/** A fresh context and page; problems collects console errors and warnings, uncaught exceptions and requests. */
export async function newPage(browser, app, o = {}) {
  const URL0 = urlOf(app);
  const context = await browser.newContext({ viewport: o.viewport || { width: 1440, height: 900 }, reducedMotion: o.reducedMotion || 'no-preference',
    colorScheme: o.colorScheme || 'light', locale: 'en-GB', timezoneId: 'Asia/Kolkata', acceptDownloads: true, deviceScaleFactor: o.dpr || 1 });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { if (!/microtasks on this page was reordered/.test(m.text())) problems.push(`console.${m.type()}: ${m.text()}`); } });
  page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (u.split(/[?#]/)[0] === URL0 && route.request().isNavigationRequest()) return route.fulfill({ path: app, contentType: 'text/html; charset=utf-8' });
    if (/^(file|data|blob):/.test(u)) return route.continue();
    problems.push(`network request: ${u}`);
    return route.abort();
  });
  page._problems = problems;
  page._context = context;
  page._url = URL0;
  return page;
}

export function routed(want) {
  const hash = location.hash.replace(/^#/, '') || '/today';
  if (want && hash !== want) return false;
  const G = window.GA;
  return !!(G && G.router && G.router.current().path === hash.split('?')[0] && document.querySelector('#main h1'));
}
export async function ready(page) {
  await page.waitForFunction(() => window.GA && window.GA.router && document.getElementById('main') && !document.getElementById('app').hasAttribute('aria-busy'), null, { timeout: 20000 });
  await page.waitForFunction(routed, null, { timeout: 20000 });
}
export async function go(page, route) {
  await page.evaluate((r) => { location.hash = r; }, route);
  await page.waitForFunction(routed, route, { timeout: 15000 });
}

/** Open at a route with saved progress written before the app's scripts run (only on the first load). */
export async function open(page, route, state) {
  if (state != null) {
    const raw = typeof state === 'string' ? state : JSON.stringify(state);
    await page.addInitScript(([k, v]) => {
      if (location.search !== '?ga-seed') return;
      try { localStorage.setItem(k, v); } catch (e) { /* blocked */ }
      history.replaceState(null, '', location.pathname + location.hash);
    }, [KEY, raw]);
  }
  await page.goto(page._url + (state != null ? '?ga-seed' : '') + '#' + route);
  await ready(page);
}

/** Every route the app has, as tests/ui/run.mjs lists them, plus Welcome. */
export function allRoutes(DATA) {
  const MODULES = DATA.modules || [];
  const lessonRoute = (L) => `/learn/${L.module}/${L.id.split('-')[1]}`;
  const R = ['/welcome', '/today', '/plan', '/learn', '/practice', '/practice/labs', '/practice/quizzes', '/practice/mixed', '/practice/retry', '/practice/catchup', '/practice/cards', '/practice/drills', '/practice/sims',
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
  for (const q of ((DATA.interview || {}).questions || [])) R.push(`/interview/q/${q.id}`);
  for (const f of (DATA.interview || {}).formats || []) R.push(`/interview/mock/${f.id}`);
  for (const d of (DATA.interview || {}).drills || []) R.push(`/practice/drill/${d.id}`);
  return Array.from(new Set(R));
}

const IST = (day, time) => new Date(`${day}T${time}+05:30`);
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/**
 * A learner built by the app itself, day by day: the Welcome form on Monday 14 December 2026 (Purvam, Standard
 * pace), then the sessions each day's pace allows, finished through GA.plan.markSession with 45 to 60 minutes,
 * lessons marked complete (their flashcards join the deck), due cards reviewed, the module 1 and 2 quizzes taken
 * through the quiz screen, one lesson note, and one missed day (24 December). Ends on `today` (default 30 December
 * 2026, 08:30 IST) with nothing done yet that day. Returns the saved state.
 */
export async function buildLearner(page, { today = '2026-12-30', time = '08:30:00', skip = ['2026-12-24'] } = {}) {
  await page.clock.setFixedTime(IST('2026-12-14', '07:45:00'));
  await page.goto(page._url + '#/welcome');
  await ready(page);
  await page.fill('#w-name', 'Purvam');
  await page.fill('#w-start', '2026-12-14');
  await page.click('button[type=submit]');
  await page.waitForFunction(routed, '/today');
  const ratings = ['good', 'good', 'easy', 'good', 'hard', 'good', 'again', 'good'];
  let k = 0;
  for (let day = '2026-12-14'; day < today; day = addDays(day, 1)) {
    await page.clock.setFixedTime(IST(day, '19:30:00'));
    if (skip.includes(day)) continue;
    await page.evaluate(([rs, k0, day]) => {
      const G = window.GA;
      let i = k0;
      for (const id of G.cards.due()) G.cards.schedule(id, rs[i++ % rs.length]);
      const todays = G.plan.today().filter((e) => e.status !== 'done');
      todays.forEach((e, j) => {
        if (e.kind === 'lesson') G.learn.markLesson(e.id, true);
        G.plan.markSession(e.id, 'done', [52, 47, 58, 50, 45, 60][(i + j) % 6]);
      });
      if (day === '2026-12-16') G.store.update((s) => { s.notes['m01-l3'] = 'Prefill is compute-bound, decode is memory-bound: long prompts hurt time to first token, long answers hurt total latency. KV cache = 2 x layers x heads x dim x tokens x bytes.'; });
      G.log.note(day === '2026-12-29' ? 'Lab 2 tests green with the local model. Tomorrow: lesson 2.7 and the M2 review.' : '');
      G.store.flush();
      return i;
    }, [ratings, k, day]).then((i) => { k = i; });
    // module quizzes, taken through the quiz screen on the day each module's review session was done
    for (const [m, onDay] of [['m01', '2026-12-20'], ['m02', '2026-12-28']]) {
      if (day !== onDay) continue;
      await go(page, `/practice/quiz/${m}`);
      await takeQuiz(page);
      await go(page, '/today');
    }
  }
  await page.clock.setFixedTime(IST(today, time));
  await page.evaluate(() => window.GA.store.flush());
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
}

/** Answer every question of the open quiz: the authored answer for single and multiple choice (the app keeps the
 *  authored indices as input values), the order and matches as first shown (usually wrong), a short typed answer. */
export async function takeQuiz(page) {
  for (let n = 0; n < 40; n++) {
    const q = page.locator('.quiz fieldset.q').first();
    if (!(await q.count())) break;
    const qid = await q.evaluate((el) => el.dataset.qid || el.id || '');
    const info = await page.evaluate(() => {
      const fs = document.querySelector('.quiz fieldset.q');
      return { radio: !!fs.querySelector('input[type=radio]'), check: !!fs.querySelector('input[type=checkbox]'), select: fs.querySelectorAll('select').length, text: !!fs.querySelector('input[type=text]'),
        legend: (fs.querySelector('legend, .q-text') || fs).textContent.slice(0, 120) };
    });
    const answer = await page.evaluate((legend) => {
      for (const m of window.GA.data.modules) for (const q of m.quiz || []) {
        const t = document.createElement('div'); t.innerHTML = q.q_html;
        if (legend.includes(t.textContent.slice(0, 60))) return q.answer;
      }
      return null;
    }, info.legend);
    if (info.radio || info.check) {
      const want = answer == null ? [0] : [].concat(answer);
      for (const v of want) await q.locator(`input[value="${v}"]`).check();
    } else if (info.select) {
      const sels = q.locator('select');
      for (let i = 0; i < info.select; i++) await sels.nth(i).selectOption({ index: 1 + (i % ((await sels.nth(i).locator('option').count()) - 1)) });
    } else if (info.text) await q.locator('input[type=text]').fill('top-p');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.locator('.quiz .q-feedback').waitFor();
    const next = page.locator('.quiz button.btn.primary:not([hidden])', { hasText: /Next question|See results/ });
    const label = await next.textContent();
    await next.click();
    if (/See results/.test(label)) break;
    void qid;
  }
  await page.getByText(/You scored \d+ out of \d+/).waitFor();
}

#!/usr/bin/env node
// QA part 2: performance of the built file, served the way tests/ui/run.mjs serves it (Chromium).
//
//   node research/qa/perf.mjs --app /root/.cache/preview/qa2.html [--runs 5] [--json out.json]
//
// 1. Cold load of Today for a returning learner (qa-lib.mjs buildLearner), each run in a fresh context: first
//    contentful paint, largest contentful paint, Today's h1 in the DOM, long tasks (50 ms or more), and "interactive":
//    the end of the last long task, or Today's render if later, after which a click on Start session was handled
//    (its Event Timing entry is reported too). Unthrottled and with Chromium's CPU throttling at 4x.
// 2. Cumulative layout shift while the app moves through Today, a lesson (scrolled to the end), a quiz (one answer
//    checked), Progress and Settings, at 1440x900 and 390x844. Navigation is by location.hash, so no shift is
//    excused by recent input; every layout-shift entry counts.
// 3. Interactions measured with the Event Timing API (duration = input to the next paint, 8 ms granularity), driven by
//    Playwright's real mouse and keyboard. The slowest of each kind is reported.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { args, pw, appData, newPage, open, go, sleep, buildLearner, ready } from './qa-lib.mjs';

const opt = args();
const APP = path.resolve(opt('app', '/root/.cache/preview/qa2.html'));
const RUNS = Number(opt('runs', 5));
const JSON_OUT = opt('json', '');
const DATA = appData(APP);
const browser = await pw.chromium.launch();
const problems = [];
const result = { app: path.basename(APP), bytes: fs.statSync(APP).size, browser: `chromium ${browser.version()}`, load: os.loadavg().map((x) => x.toFixed(1)).join(' '), cores: os.cpus().length };

// ------------------------------------------------------------------ the learner
const p0 = await newPage(browser, APP);
const state = await buildLearner(p0);
problems.push(...p0._problems);
await p0._context.close();
const NOW = new Date('2026-12-30T08:30:00+05:30');

const observe = () => {
  window.__perf = { shifts: [], long: [], events: [], lcp: 0 };
  const desc = (n) => (n && n.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${n.classList && n.classList.length ? '.' + [...n.classList].slice(0, 2).join('.') : ''}` : '?');
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.shifts.push({ t: e.startTime, v: e.value, input: e.hadRecentInput, route: location.hash, src: (e.sources || []).slice(0, 2).map((x) => desc(x.node)).join(' ') }); }).observe({ type: 'layout-shift', buffered: true });
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, (e) => { window.__perf.input = e.timeStamp; }, true);
  // the first DOM change after an input, and the frame that paints it (the visible response); later batches are kept
  // too (the sidebar refreshes about 120 ms after a change to saved progress, on purpose)
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
    const P = window.__perf, now = performance.now();
    if (P.input && !P.first) { P.first = now; requestAnimationFrame(() => { P.paint = performance.now(); }); }
    P.mut = now;
  }).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true }));
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.long.push({ t: e.startTime, d: e.duration }); }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = Math.max(window.__perf.lcp, e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.events.push({ name: e.name, t: e.startTime, d: e.duration, ps: e.processingStart, pe: e.processingEnd, id: e.interactionId || 0, target: e.target ? (e.target.id || e.target.className || e.target.tagName || '').toString().slice(0, 40) : '' }); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  new MutationObserver((_, obs) => { const h = document.querySelector('#main h1'); if (h && /^#\/today/.test(location.hash || '#/today') && window.GA && window.GA.router && window.GA.router.current().path === '/today') { window.__perf.today = performance.now(); obs.disconnect(); } }).observe(document, { childList: true, subtree: true });
};

// ------------------------------------------------------------------ 1. cold load
async function coldLoad(throttle) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const page = await newPage(browser, APP);
    // no fake clock here: Playwright's clock also fakes performance.now() and the timing entries (the sandbox date is 30 December 2026)
    await page.addInitScript(observe);
    if (throttle > 1) { const cdp = await page._context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
    await open(page, '/today', state);
    await page.waitForFunction(() => window.__perf && window.__perf.today, null, { timeout: 30000 });
    await sleep(1500);
    const clickAt = await page.evaluate(() => performance.now());
    await page.getByRole('button', { name: 'Start session' }).first().click().catch(async () => { await page.getByRole('link', { name: 'Start session' }).first().click(); });
    await page.waitForFunction(() => location.hash.startsWith('#/session/'), null, { timeout: 10000 });
    await sleep(300);
    const r = await page.evaluate((clickAt) => {
      const P = window.__perf, nav = performance.getEntriesByType('navigation')[0];
      const fcp = (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime;
      const before = P.long.filter((x) => x.t + x.d <= clickAt);
      const lastLong = before.reduce((m, x) => Math.max(m, x.t + x.d), 0);
      const clicks = P.events.filter((e) => e.name === 'click' || e.name === 'pointerup' || e.name === 'pointerdown');
      return { fcp, lcp: P.lcp, today: P.today, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, longTasks: before.map((x) => Math.round(x.d)), longTotal: Math.round(before.reduce((a, x) => a + x.d, 0)),
        interactive: Math.max(P.today, lastLong), startClick: clicks.length ? Math.max(...clicks.map((e) => e.d)) : 0, startPaint: P.paint && P.input ? P.paint - P.input : null };
    }, clickAt);
    runs.push(r);
    problems.push(...page._problems.map((x) => `cold load x${throttle}: ${x}`));
    await page._context.close();
  }
  const med = (k) => { const v = runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? Math.round(v[Math.floor(v.length / 2)]) : null; };
  const max = (k) => Math.round(Math.max(...runs.map((r) => r[k] || 0)));
  return { throttle, runs: runs.length, fcp: med('fcp'), fcpMax: max('fcp'), lcp: med('lcp'), today: med('today'), interactive: med('interactive'), interactiveMax: max('interactive'), dcl: med('dcl'), load: med('load'),
    longTasks: runs.map((r) => r.longTasks.join('+') || '0'), longTotal: med('longTotal'), startSessionClick: med('startClick'), startSessionPaint: med('startPaint') };
}
result.cold = [await coldLoad(1), await coldLoad(4)];
for (const c of result.cold) console.log(`cold load x${c.throttle} (median of ${c.runs}): FCP ${c.fcp} ms (max ${c.fcpMax}), LCP ${c.lcp} ms, Today in the DOM ${c.today} ms, interactive ${c.interactive} ms (max ${c.interactiveMax}), DOMContentLoaded ${c.dcl} ms, load ${c.load} ms; long tasks per run ${c.longTasks.join(' | ')} ms; Start session: click event ${c.startSessionClick} ms, input to the session screen's frame ${c.startSessionPaint} ms`);

// ------------------------------------------------------------------ 2. layout shift
const lessonEntry = DATA.plan.find((e) => e.kind === 'lesson' && !(state.sessions[e.id] && state.sessions[e.id].status === 'done'));
const LESSON = `/learn/${lessonEntry.module}/${lessonEntry.id.split('-')[1]}`;
result.cls = [];
for (const [w, hh] of [[1440, 900], [390, 844]]) {
  for (const theme of ['light', 'dark']) {
    const page = await newPage(browser, APP, { viewport: { width: w, height: hh } });
    // no fake clock here: Playwright's clock also fakes performance.now() and the timing entries (the sandbox date is 30 December 2026)
    await page.addInitScript(observe);
    const seeded = JSON.parse(JSON.stringify(state)); seeded.settings.theme = theme;
    await open(page, '/today', seeded);
    await sleep(1200);
    const per = {};
    const mark = async (label) => { per[label] = await page.evaluate(() => window.__perf.shifts.length); };
    await mark('start');
    for (const [route, label] of [['/today', 'today'], [LESSON, 'lesson'], [`/practice/quiz/${lessonEntry.module}`, 'quiz'], ['/progress', 'progress'], ['/settings', 'settings']]) {
      const before = await page.evaluate(() => window.__perf.shifts.length);
      if (label !== 'today') await go(page, route);
      await sleep(1000);
      if (label === 'lesson') {   // scroll through the whole lesson: diagrams, code and widgets lay out as they come into view
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < H; y += Math.round(hh * 0.8)) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await sleep(120); }
        await sleep(600);
      }
      if (label === 'quiz') {
        await page.locator('.quiz fieldset.q label.opt').first().click().catch(() => {});
        await page.getByRole('button', { name: 'Check', exact: true }).click().catch(() => {});
        await sleep(600);
      }
      const shifts = await page.evaluate((b) => window.__perf.shifts.slice(b), before);
      per[label] = { total: shifts.reduce((a, s) => a + s.v, 0), excusedByInput: shifts.filter((s) => s.input).reduce((a, s) => a + s.v, 0), n: shifts.length };
    }
    const all = await page.evaluate(() => window.__perf.shifts);
    // session windows as Chromium's CLS defines them: gap under 1 s, window under 5 s; the largest window
    let best = 0, cur = 0, ws = 0, last = -1e9;
    for (const s of all.filter((x) => !x.input)) { if (s.t - last > 1000 || s.t - ws > 5000) { cur = 0; ws = s.t; } cur += s.v; last = s.t; best = Math.max(best, cur); }
    const row = { size: `${w}x${hh}`, theme, total: all.reduce((a, s) => a + s.v, 0), counted: all.filter((s) => !s.input).reduce((a, s) => a + s.v, 0), largestWindow: best, perScreen: per,
      top: all.slice().sort((a, b) => b.v - a.v).slice(0, 4).map((s) => `${s.v.toFixed(4)} at ${s.route}${s.input ? ' (after input)' : ''} [${s.src}]`) };
    result.cls.push(row);
    console.log(`CLS ${row.size} ${theme}: total ${row.total.toFixed(4)} (largest session window ${row.largestWindow.toFixed(4)}); ${Object.entries(per).filter(([k]) => k !== 'start').map(([k, v]) => `${k} ${v.total.toFixed(4)}`).join(', ')}${row.top.length ? '; largest: ' + row.top.join(', ') : ''}`);
    problems.push(...page._problems.map((x) => `cls ${w} ${theme}: ${x}`));
    await page._context.close();
  }
}

// ------------------------------------------------------------------ 3. interactions
const biggestLesson = DATA.modules.flatMap((m) => m.lessons).map((L) => ({ L, n: (L.how_html || '').length + (L.example_html || '').length + JSON.stringify(L.examples || L.worked || '').length })).sort((a, b) => b.n - a.n)[0].L;
const BIG = `/learn/${biggestLesson.module}/${biggestLesson.id.split('-')[1]}`;
const labIds = Object.keys(DATA.labfiles || {}).filter((id) => DATA.modules.some((m) => (m.labs || []).some((l) => l.id === id)));
const bigLab = labIds.map((id) => ({ id, n: JSON.stringify(DATA.labfiles[id]).length })).sort((a, b) => b.n - a.n)[0];
result.interactions = [];
async function measure(page, label, act, settle = 400) {
  const before = await page.evaluate(() => { const P = window.__perf; P.input = 0; P.paint = 0; P.mut = 0; P.first = 0; return [P.events.length, P.long.length]; });
  await act();
  await sleep(settle);
  const { evs, input, paint, mut, long } = await page.evaluate((b) => ({ evs: window.__perf.events.slice(b[0]), long: window.__perf.long.slice(b[1]), input: window.__perf.input, paint: window.__perf.paint, mut: window.__perf.mut }), before);
  const worst = evs.reduce((m, e) => (e.d > m.d ? e : m), { d: 0, name: '-' });
  const frame = input && paint ? Math.round(paint - input) : 0;
  const settled = input && mut > input ? Math.round(mut - input) : 0;
  const row = { label, ms: Math.round(worst.d), event: worst.name, processing: worst.pe ? Math.round(worst.pe - worst.ps) : 0, frame, settled, longTasks: long.map((x) => Math.round(x.d)) };
  result.interactions.push(row);
  console.log(`  ${String(row.ms).padStart(4)} ms  ${String(frame).padStart(4)} ms  ${String(settled).padStart(4)} ms  ${label} (${row.event}${row.processing ? `, handler ${row.processing} ms` : ''}${row.longTasks.length ? `; long tasks ${row.longTasks.join('+')} ms` : ''})`);
  return row;
}
{
  const page = await newPage(browser, APP, { viewport: { width: 1440, height: 900 } });
  // no fake clock here: Playwright's clock also fakes performance.now() and the timing entries (the sandbox date is 30 December 2026)
  await page.addInitScript(observe);
  await open(page, '/today', state);
  await sleep(1000);
  console.log(`interactions at 1440x900 (largest lesson ${biggestLesson.id}, largest lab download ${bigLab.id}); columns: Event Timing duration, input to the frame that paints the first DOM change, input to the last DOM change`);
  const nav = (id) => measure(page, `top navigation: ${id}`, async () => { await page.click(`nav.topnav a[data-nav="${id}"]`); await page.waitForFunction((r) => location.hash === r, `#/${id}`); });
  await nav('plan');
  await measure(page, 'Plan: "By phase and module" tab', () => page.getByRole('tab', { name: 'By phase and module' }).click());
  await measure(page, 'Plan: pace Intensive (every date recalculated)', () => page.getByRole('group', { name: 'Pace' }).getByRole('button', { name: 'Intensive' }).click());
  await measure(page, 'Plan: pace back to Standard', () => page.getByRole('group', { name: 'Pace' }).getByRole('button', { name: 'Standard' }).click());
  await nav('learn');
  await measure(page, `Learn: open module ${biggestLesson.module}`, async () => { await page.locator(`#main a[href="#/learn/${biggestLesson.module}"]`).first().click(); await page.waitForFunction((r) => location.hash === r, `#/learn/${biggestLesson.module}`); }, 600);
  await measure(page, `open the largest lesson (${biggestLesson.id}) from its module page`, async () => { await page.locator(`#main a[href="#${BIG}"]`).first().click(); await page.waitForFunction((r) => location.hash === '#' + r, BIG); }, 900);
  await measure(page, 'lesson: Mark complete / Completed toggle', () => page.locator('#main .lesson-head button[aria-pressed], #main button[aria-pressed]').first().click());
  const tabs = page.locator('#main [role=tab]');
  if (await tabs.count() > 1) await measure(page, 'lesson: second worked-example tab', () => tabs.nth(1).click());
  const tryOpt = page.locator('.tryit .opts label').first();
  if (await tryOpt.count()) { await measure(page, 'lesson: choose a try-it option', () => tryOpt.click()); }
  const checkBtn = page.locator('.tryit button', { hasText: /^Check my answer|^Reveal model answer/ }).first();
  if (await checkBtn.count()) await measure(page, 'lesson: Check my answer', () => checkBtn.click());
  const flip = page.locator('button.flip').first();
  if (await flip.count()) { await flip.scrollIntoViewIfNeeded(); await measure(page, 'lesson: flip a flashcard', () => flip.click()); }
  await measure(page, 'search: press /', () => page.keyboard.press('/'));
  for (const ch of 'retrieval') await measure(page, `search: type "${ch}"`, () => page.keyboard.type(ch), 120);
  await measure(page, 'search: Enter opens the result', () => page.keyboard.press('Enter'), 800);
  await go(page, `/practice/quiz/${lessonEntry.module}`); await sleep(400);
  await measure(page, 'quiz: choose an option', () => page.locator('.quiz fieldset.q label.opt').first().click());
  await measure(page, 'quiz: Check', () => page.getByRole('button', { name: 'Check', exact: true }).click());
  await measure(page, 'quiz: Next question', () => page.locator('.quiz button.btn.primary:not([hidden])', { hasText: /Next question/ }).click());
  await go(page, '/practice/cards'); await sleep(400);
  if (await page.getByRole('button', { name: 'Show answer' }).count()) {
    await measure(page, 'flashcards: Show answer', () => page.getByRole('button', { name: 'Show answer' }).click());
    await measure(page, 'flashcards: rate Good', () => page.getByRole('button', { name: /^\d\. Good/ }).click());
  }
  await nav('progress');
  await nav('interview');
  const filter = page.locator('#main input[type=search], #main input[type=text]').first();
  if (await filter.count()) { await filter.click(); for (const ch of 'rag') await measure(page, `interview bank: type "${ch}" in the filter`, () => page.keyboard.type(ch), 150); }
  await go(page, '/reference/glossary'); await sleep(300);
  const gf = page.locator('#main input[type=search], #main input[type=text]').first();
  if (await gf.count()) { await gf.click(); for (const ch of 'kv') await measure(page, `glossary: type "${ch}" in the filter`, () => page.keyboard.type(ch), 150); }
  await go(page, '/practice/sim/ragstep'); await sleep(500);
  const step = page.locator('.widget-shell .stepper button', { hasText: 'Step' }).first();
  if (await step.count()) await measure(page, 'RAG step-through: Step', () => step.click());
  const toggle = page.locator('.widget-shell input[type=checkbox], .widget-shell select').first();
  if (await toggle.count()) await measure(page, 'RAG step-through: change a toggle', async () => { if (await toggle.evaluate((e) => e.tagName) === 'SELECT') await toggle.selectOption({ index: 1 }); else await toggle.click(); });
  await go(page, '/practice/sim/embedmap'); await sleep(500);
  const pt = page.locator('.widget-shell button').first();
  if (await pt.count()) await measure(page, 'embedding map: first button', () => pt.click());
  await go(page, `/practice/lab/${bigLab.id}`); await sleep(400);
  await measure(page, `lab ${bigLab.id}: Download all as .zip`, async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download all as \.zip/ }).first().click()]); await dl.path(); }, 300);
  await nav('today');
  await measure(page, 'revision mode on (redraw)', () => page.click('#revision-btn'));
  await measure(page, 'revision mode off', () => page.click('#revision-btn'));
  await measure(page, 'theme button: dark', () => page.click('#theme-btn'));
  await measure(page, 'theme button: light', () => page.click('#theme-btn'));
  await go(page, '/settings'); await sleep(300);
  await measure(page, 'Settings: text size L', () => page.getByRole('group', { name: /text size/i }).getByRole('button', { name: 'L' }).click().catch(() => page.locator('.seg button[data-v="L"]').click()));
  await measure(page, 'Settings: text size M', () => page.locator('.seg button[data-v="M"]').click());
  await measure(page, 'Settings: Export progress (.json)', async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress (.json)' }).click()]); await dl.path(); });
  // heavier screens and widgets, opened by clicking their links
  const viaLink = async (from, href, label, settle = 900) => {
    await go(page, from); await sleep(300);
    const a = page.locator(`#main a[href="#${href}"]`).first();
    if (!(await a.count())) { console.log(`  (no link to ${href} on ${from})`); return; }
    await measure(page, label, async () => { await a.click(); await page.waitForFunction((r) => location.hash === '#' + r, href); }, settle);
  };
  await viaLink('/settings', '/settings/sources', 'Settings: open Versions & sources');
  await viaLink('/reference', '/reference/matrix', 'Reference: open the model matrix');
  await viaLink('/reference', '/reference/glossary', 'Reference: open the glossary');
  await viaLink('/reference', '/reference/commands', 'Reference: open the command reference');
  await viaLink('/reference', '/reference/cheatsheets', 'Reference: open the cheat sheets (all printable sheets in the page)');
  await viaLink('/interview', '/interview/mock', 'Interview: open the mock interview list');
  await viaLink('/practice', '/practice/sims', 'Practice: open the simulators list');
  for (const id of ['tokeniser', 'sampling', 'embedmap', 'chunking', 'ragstep', 'injection', 'tracer', 'scorecard', 'costcalc', 'gpucalc']) await viaLink('/practice/sims', `/practice/sim/${id}`, `simulator: mount ${id}`);
  await go(page, '/practice/sim/tokeniser'); await sleep(400);
  const play = page.locator('.widget-shell .stepper button', { hasText: 'Play' }).first();
  if (await play.count()) await measure(page, 'tokeniser: Play to the end', () => play.click(), 1500);
  await go(page, '/practice/sim/chunking'); await sleep(400);
  const run = page.locator('.widget-shell button', { hasText: /hit rate|Run|Check/i }).first();
  if (await run.count()) await measure(page, `chunking: ${(await run.textContent()).trim().slice(0, 40)}`, () => run.click(), 1200);
  await go(page, '/plan'); await sleep(300);
  const nextMonth = page.getByRole('button', { name: 'Next month' });
  if (await nextMonth.count()) await measure(page, 'Plan: calendar next month', () => nextMonth.click());
  await go(page, BIG); await sleep(500);
  await measure(page, `largest lesson: theme button with ${await page.evaluate(() => document.querySelectorAll('#main *').length)} elements in the page`, () => page.click('#theme-btn'));
  await page.click('#theme-btn'); await sleep(200);
  problems.push(...page._problems.map((x) => `interactions: ${x}`));
  await page._context.close();
}
{
  const page = await newPage(browser, APP, { viewport: { width: 390, height: 844 } });
  // no fake clock here: Playwright's clock also fakes performance.now() and the timing entries (the sandbox date is 30 December 2026)
  await page.addInitScript(observe);
  await open(page, '/today', state);
  await sleep(800);
  console.log('interactions at 390x844:');
  await measure(page, 'phone: More sheet', () => page.locator('.tabbar button', { hasText: 'More' }).click());
  await page.keyboard.press('Escape'); await sleep(200);
  await measure(page, 'phone: open the course drawer', () => page.click('#menu-btn'));
  await measure(page, 'phone: Plan from the drawer', () => page.locator('#sidebar').getByRole('link', { name: 'Plan' }).click(), 600);
  await measure(page, 'phone: tab bar Learn', () => page.click('.tabbar a[data-nav="learn"]'), 600);
  await measure(page, 'phone: tab bar Progress', () => page.click('.tabbar a[data-nav="progress"]'), 600);
  problems.push(...page._problems.map((x) => `phone interactions: ${x}`));
  await page._context.close();
}
await browser.close();
const worst = result.interactions.slice().sort((a, b) => b.ms - a.ms);
result.slowest = worst.slice(0, 5);
const byFrame = result.interactions.slice().sort((a, b) => b.frame - a.frame);
result.slowestFrame = byFrame.slice(0, 5);
console.log(`slowest by Event Timing: ${worst.slice(0, 5).map((r) => `${r.label} ${r.ms} ms`).join('; ')}`);
console.log(`slowest input to first painted response: ${byFrame.slice(0, 5).map((r) => `${r.label} ${r.frame} ms`).join('; ')}`);
console.log(`${result.interactions.length} interactions measured; ${result.interactions.filter((r) => r.ms >= 100).length} at 100 ms or more by Event Timing, ${result.interactions.filter((r) => r.frame >= 100).length} by first painted response; long tasks during interactions: ${result.interactions.filter((r) => r.longTasks.length).map((r) => `${r.label} ${r.longTasks.join('+')} ms`).join('; ') || 'none'}`);
result.problems = problems;
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(result, null, 1));
if (problems.length) { console.log('problems:\n  ' + problems.slice(0, 20).join('\n  ')); process.exit(1); }
void ready;

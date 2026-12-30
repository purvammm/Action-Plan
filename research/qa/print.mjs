#!/usr/bin/env node
// QA part 2: print emulation in Chromium. Saves A4 PDFs of a lesson, a cheat sheet, all cheat sheets, the plan (each
// tab) and Versions & sources, as the browser's own print would make them (print media, no background graphics).
// Chromium fires beforeprint and afterprint around page.pdf() as around a real print; the script records that.
// Check the PDFs with print_check.py (text per page).
//
//   node research/qa/print.mjs --app /root/.cache/preview/qa2.html --out /root/.cache/qa2/print [--theme dark]
import fs from 'node:fs';
import path from 'node:path';
import { args, pw, appData, newPage, open, go, sleep, buildLearner } from './qa-lib.mjs';

const opt = args();
const APP = path.resolve(opt('app', '/root/.cache/preview/qa2.html'));
const OUT = path.resolve(opt('out', '/root/.cache/qa2/print'));
const THEME = opt('theme', 'light');
const DATA = appData(APP);
fs.mkdirSync(OUT, { recursive: true });
const browser = await pw.chromium.launch();
const p0 = await newPage(browser, APP);
const state = await buildLearner(p0);
await p0._context.close();
state.settings.theme = THEME;

const lesson = DATA.modules.find((m) => m.id === 'm04').lessons.find((L) => L.id === 'm04-l3') || DATA.modules[0].lessons[0];
const sheet = (DATA.modules.find((m) => m.id === 'm04').cheatsheets || [])[0] || DATA.modules.flatMap((m) => m.cheatsheets || [])[0];
const jobs = [
  { name: 'lesson', route: `/learn/${lesson.module}/${lesson.id.split('-')[1]}` },
  { name: 'cheatsheet', route: `/reference/cheatsheet/${sheet.id}` },
  { name: 'cheatsheets-all', route: '/reference/cheatsheets' },
  { name: 'plan-calendar', route: '/plan', tab: 'Calendar' },
  { name: 'plan-modules', route: '/plan', tab: 'By phase and module' },
  { name: 'plan-agenda', route: '/plan', tab: 'Agenda' },
  { name: 'sources', route: '/settings/sources' },
];
const page = await newPage(browser, APP, { viewport: { width: 1280, height: 900 } });
await page.clock.setFixedTime(new Date('2026-12-30T08:30:00+05:30'));
await page.addInitScript(() => { window.__printEvents = []; addEventListener('beforeprint', () => window.__printEvents.push('before')); addEventListener('afterprint', () => window.__printEvents.push('after')); });
await open(page, '/today', state);
const summary = { lesson: lesson.id, sheet: sheet.id, theme: THEME, jobs: [] };
for (const j of jobs) {
  await go(page, j.route);
  if (j.tab) { await page.getByRole('tab', { name: j.tab }).click(); await sleep(200); }
  await sleep(400);
  await page.evaluate(() => { window.__printEvents = []; });
  const closedBefore = await page.evaluate(() => [...document.querySelectorAll('#main details')].filter((d) => !d.open).length);
  const file = path.join(OUT, `${j.name}-${THEME}.pdf`);
  await page.pdf({ path: file, format: 'A4', printBackground: false, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });
  await sleep(200);
  const events = await page.evaluate(() => window.__printEvents.join(','));
  const closedAfter = await page.evaluate(() => [...document.querySelectorAll('#main details')].filter((d) => !d.open).length);
  summary.jobs.push({ ...j, file, bytes: fs.statSync(file).size, printEvents: events, detailsClosedBefore: closedBefore, detailsClosedAfter: closedAfter });
  console.log(`${j.name}: ${path.basename(file)} ${(fs.statSync(file).size / 1024).toFixed(0)} KB; print events ${events || 'none'}; closed sections ${closedBefore} before printing, ${closedAfter} after`);
}
summary.problems = page._problems;
fs.writeFileSync(path.join(OUT, `summary-${THEME}.json`), JSON.stringify(summary, null, 1));
await browser.close();
if (page._problems.length) { console.log('problems:\n  ' + page._problems.slice(0, 10).join('\n  ')); process.exit(1); }

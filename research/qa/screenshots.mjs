#!/usr/bin/env node
// QA part 2: the 20 review screenshots (B9): Today, a lesson, a quiz, Progress and Settings at 1440×900 and 390×844,
// light and dark, viewport only, for a learner the app itself set up (qa-lib.mjs buildLearner: first run on
// 14 December 2026, two weeks of sessions, today 30 December 2026 at 08:30 IST).
//
//   node research/qa/screenshots.mjs --app /root/.cache/preview/qa2.html [--out research/qa/screenshots] [--browser chromium]
//
// PNG unless a PNG would exceed 250 KB; then JPEG at quality 82. Exits 1 on any console error, uncaught exception or
// network request.
import fs from 'node:fs';
import path from 'node:path';
import { args, pw, appData, newPage, open, go, sleep, buildLearner } from './qa-lib.mjs';

const opt = args();
const APP = path.resolve(opt('app', '/root/.cache/preview/qa2.html'));
const OUT = path.resolve(opt('out', 'research/qa/screenshots'));
const BROWSER = opt('browser', 'chromium');
const DATA = appData(APP);
fs.mkdirSync(OUT, { recursive: true });

const browser = await pw[BROWSER].launch();
const problems = [];
// 1. the learner, built once at desktop size
const p0 = await newPage(browser, APP);
const state = await buildLearner(p0);
problems.push(...p0._problems);
await p0._context.close();
const done = Object.values(state.sessions || {}).filter((s) => s.status === 'done').length;
const next = DATA.plan.find((e) => !(state.sessions[e.id] && state.sessions[e.id].status === 'done'));
const lessonEntry = DATA.plan.find((e) => e.kind === 'lesson' && !(state.sessions[e.id] && state.sessions[e.id].status === 'done'));
const lessonRoute = `/learn/${lessonEntry.module}/${lessonEntry.id.split('-')[1]}`;
const quizModule = lessonEntry.module;
console.log(`learner: ${done} sessions done, ${Object.keys(state.cards || {}).length} flashcards, next session ${next.n}. ${next.title}; lesson shown ${lessonEntry.id}, quiz ${quizModule}`);
if (process.env.QA_STATE_OUT) fs.writeFileSync(process.env.QA_STATE_OUT, JSON.stringify(state, null, 1));

// 2. the 20 screenshots
const shots = [];
for (const theme of ['light', 'dark']) {
  for (const [w, hh, size] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    const page = await newPage(browser, APP, { viewport: { width: w, height: hh } });
    await page.clock.setFixedTime(new Date('2026-12-30T08:30:00+05:30'));
    const seeded = JSON.parse(JSON.stringify(state));
    seeded.settings = Object.assign({}, seeded.settings, { theme });
    await open(page, '/today', seeded);
    for (const [route, label] of [['/today', 'today'], [lessonRoute, 'lesson'], [`/practice/quiz/${quizModule}`, 'quiz'], ['/progress', 'progress'], ['/settings', 'settings']]) {
      await go(page, route);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (label === 'quiz') {   // the first question answered and checked, so the feedback shows
        const q = page.locator('.quiz fieldset.q').first();
        const first = q.locator('label.opt').first();
        if (await first.count()) { await first.click(); await page.getByRole('button', { name: 'Check', exact: true }).click(); await page.locator('.quiz .q-feedback').waitFor(); }
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      await sleep(350);
      let file = path.join(OUT, `${label}-${size}-${theme}.png`);
      let buf = await page.screenshot({ type: 'png' });
      if (buf.length > 250 * 1024) { file = file.replace(/\.png$/, '.jpg'); buf = await page.screenshot({ type: 'jpeg', quality: 82 }); }
      for (const other of ['.png', '.jpg']) { const f = file.replace(/\.(png|jpg)$/, other); if (f !== file && fs.existsSync(f)) fs.rmSync(f); }
      fs.writeFileSync(file, buf);
      shots.push({ file: path.basename(file), kb: Math.round(buf.length / 1024) });
    }
    problems.push(...page._problems.map((x) => `${theme} ${size}: ${x}`));
    await page._context.close();
  }
}
await browser.close();
for (const s of shots) console.log(`  ${s.file} ${s.kb} KB`);
console.log(`${shots.length} screenshots in ${OUT}; largest ${Math.max(...shots.map((s) => s.kb))} KB`);
if (problems.length) { console.log('problems:\n  ' + problems.slice(0, 20).join('\n  ')); process.exit(1); }

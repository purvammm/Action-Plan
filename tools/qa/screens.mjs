#!/usr/bin/env node
// Screenshots for visual review: Today, a lesson, a quiz, Progress and Settings at 1440x900 (desktop) and
// 390x844 (phone), in the light and the dark theme, saved as docs/screenshots/<screen>-<device>-<theme>.png.
// A fresh browser profile gets a few weeks of sample progress first (set up through the App API), so the
// screens show real states. The learner's own data is never touched.
//   node tools/qa/screens.mjs                  the real build (run node tools/build.mjs first)
//   node tools/qa/screens.mjs --fixture        the test build with fixture content (built automatically)
//   node tools/qa/screens.mjs --only today,progress --out docs/screenshots --full
// Round 2 adds screens by extending SCREENS (the lesson and quiz routes come from App.href).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const arg = (name, d) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const FIXTURE = args.includes('--fixture');
const OUT = path.resolve(ROOT, arg('--out', 'docs/screenshots'));
const ONLY = (arg('--only', '') || '').split(',').filter(Boolean);
const FULL = args.includes('--full');

const { chromium } = await import(pathToFileURL(path.join(ROOT, 'node_modules/playwright/index.mjs')).href);
let file = path.join(ROOT, 'aws-cloud-course.html');
if (FIXTURE) { const { buildFixture } = await import(pathToFileURL(path.join(ROOT, 'tests/browser/build-fixture.mjs')).href); file = buildFixture().file; }
if (!fs.existsSync(file)) { console.error(`${path.relative(ROOT, file)} is missing: run node tools/build.mjs --no-validate first.`); process.exit(1); }
const URL0 = pathToFileURL(file).href;

// route(page) -> hash; lesson and quiz use the first module that has lessons.
export const SCREENS = [
  { id: 'today', route: () => '#/today' },
  { id: 'lesson', route: (info) => info.lesson || '#/learn' },
  { id: 'quiz', route: (info) => info.quiz || '#/practice' },
  { id: 'progress', route: () => '#/progress' },
  { id: 'settings', route: () => '#/settings' }
];
const DEVICES = [{ id: 'desktop', viewport: { width: 1440, height: 900 } }, { id: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }];
const THEMES = ['light', 'dark'];

// Sample progress: started 24 days ago, the first sessions done on earlier days, minutes in the log,
// cards reviewed, one quiz attempt with a miss, a note and today's note.
function seed() {
  /* global App, Srs */
  const today = App.today();
  const add = (n) => { const d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const sessions = App.sessions.list();
  App.update((s) => {
    s.created = add(-24) + 'T18:00:00.000Z';
    s.profile.setup = true;
    s.profile.startDate = add(-24);
    s.profile.targetDate = add(70);
    let day = -24;
    sessions.slice(0, Math.min(6, Math.max(0, sessions.length - 2))).forEach((x, i) => {
      day += i % 2 ? 2 : 3;
      const at = add(day);
      s.sessions[x.id] = { status: 'done', at, minutes: 50 + (i % 3) * 10 };
      s.log[at] = { min: 50 + (i % 3) * 10, sessions: [x.id] };
      if (x.kind === 'lesson') x.items.forEach((id) => { s.lessons[id] = { done: true, at }; });
    });
    [-20, -16, -13, -9, -6, -3, -2].forEach((d) => { const k = add(d); if (!s.log[k]) s.log[k] = { min: 20 + (d % 4 + 4) * 10, act: 2 }; });
    s.log[add(-1)] = { min: 25, act: 3, note: 'Route tables finally clicked. Tomorrow: the NAT gateway costs.' };
  });
  Object.keys(App.state.lessons).forEach((id) => App.cards.ensure(App.course.cardsOf(id).map((c) => c.id)));
  App.cards.due().slice(0, 3).forEach((id, i) => App.cards.rate(id, i === 1 ? 'again' : 'good'));
  const m = App.course.modules().find((x) => x.quiz && x.quiz.length);
  if (m) {
    const results = {};
    m.quiz.forEach((q, i) => { results[q.id] = i !== 1; });
    App.quiz.record(m.id + '-quiz', { results, ms: 312000, answers: {} });
  }
  const first = App.course.lessons()[0];
  if (first) App.notes.set(first.id, 'Shared responsibility: AWS runs the hypervisor; I patch the guest OS on EC2.');
  App.log.setNote('Finished the first lab. Next: review the IAM cards.');
  App.save();
}

const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });
let n = 0;
const problems = [];
for (const dev of DEVICES) {
  for (const theme of THEMES) {
    const context = await browser.newContext({ viewport: dev.viewport, isMobile: !!dev.isMobile, hasTouch: !!dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor || 1, colorScheme: theme, reducedMotion: 'reduce' });
    await context.route(/^(https?|wss?):/, (r) => { problems.push(`network request blocked: ${r.request().url()}`); r.abort(); });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${dev.id}/${theme}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`${dev.id}/${theme}: ${m.text()}`); });
    await page.goto(URL0 + '#/today');
    await page.waitForFunction(() => window.App && App.state && App.router.started());
    await page.evaluate(seed);
    await page.evaluate((t) => { App.setSetting('theme', t); }, theme);
    const info = await page.evaluate(() => {
      const m = App.course.modules().find((x) => (x.lessons || []).length);
      return m ? { lesson: App.href.lesson(m.lessons[0].id), quiz: App.href.quiz(m.id) } : {};
    });
    for (const s of SCREENS) {
      if (ONLY.length && !ONLY.includes(s.id)) continue;
      await page.evaluate((h) => App.navigate(h), s.route(info));
      await page.waitForTimeout(250);
      await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('.toast, .celebrate').forEach((e) => e.remove()); if (document.activeElement) document.activeElement.blur(); });
      const name = `${s.id}-${dev.id}-${theme}.png`;
      await page.screenshot({ path: path.join(OUT, name), fullPage: FULL });
      n += 1;
    }
    await context.close();
  }
}
await browser.close();
console.log(`Saved ${n} screenshots to ${path.relative(ROOT, OUT)}/ from ${path.relative(ROOT, file)}.`);
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }

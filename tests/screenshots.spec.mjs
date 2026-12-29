// Screenshots for visual review (brief B9): Today, a lesson, a quiz, Progress and
// Settings, on a laptop and a phone, in the light and dark themes.
// They are written to tests/screenshots/ only when asked for:
//   RR_SCREENSHOTS=1 npx playwright test tests/screenshots.spec.mjs
import { test } from '@playwright/test';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { open, onboardedState, COURSE_HTML } from './helpers.mjs';

test.skip(process.env.RR_SCREENSHOTS !== '1', 'set RR_SCREENSHOTS=1 to write the review screenshots');

const DATA = (() => {
  const html = fs.readFileSync(COURSE_HTML, 'utf8');
  const m = html.match(/id="course-data" data-encoding="gzip-base64">([^<]+)<\/script>/);
  return JSON.parse(zlib.gunzipSync(Buffer.from(m[1], 'base64')).toString('utf8'));
})();

const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

// Eight days of steady work at the Standard pace (one session a weekday, two a day at
// weekends), finished yesterday, so Today and Progress show a real streak and real numbers.
function progressState(theme) {
  const sessions = {};
  const lessons = {};
  const log = {};
  const cards = {};
  let next = 0;
  for (let back = 8; back >= 1; back--) {
    const d = daysAgo(back);
    const date = iso(d);
    const dow = d.getUTCDay(); // 0 Sunday, 6 Saturday
    const capacity = dow === 0 || dow === 6 ? 2 : 1;
    const done = [];
    for (let k = 0; k < capacity && next < DATA.sessions.length; k++) {
      const s = DATA.sessions[next++];
      const min = s.minutes - 5 + (next % 3) * 5;
      sessions[s.id] = { st: 'done', min, at: `${date}T19:${10 + k * 40}:00.000Z` };
      done.push(s.id);
      if (s.type === 'lesson') {
        lessons[s.ref] = { done: true, at: `${date}T20:00:00.000Z` };
        const lesson = DATA.modules.flatMap((m) => m.lessons).find((l) => l.id === s.ref);
        lesson.recall.cards.forEach((c, i) => (cards[c.id] = { e: 2.5, i: 1 + i, d: iso(daysAgo(1 - i)), r: 1, l: 0, at: `${date}T20:05:00.000Z`, n: 1 }));
      }
    }
    log[date] = { min: done.reduce((a, id) => a + sessions[id].min, 0), s: done, note: '', rv: 6, ok: 5 };
  }
  const m01 = DATA.modules.find((m) => m.id === 'm01').quiz;
  const results = Object.fromEntries(m01.map((q, i) => [q.id, i % 5 !== 2]));
  return onboardedState({
    profile: { startDate: iso(daysAgo(8)) },
    settings: { theme },
    sessions,
    lessons,
    log,
    cards,
    quiz: {
      attempts: [{ q: 'm01', at: `${iso(daysAgo(2))}T20:30:00.000Z`, ans: {}, results, score: Object.values(results).filter(Boolean).length, total: m01.length, secs: 840 }],
      wrong: Object.fromEntries(Object.entries(results).filter(([, ok]) => !ok).map(([id]) => [id, 1])),
    },
  });
}

// Answers the visible quiz question correctly where the type allows it, so the
// screenshot shows the feedback with its explanations.
async function answerCorrectly(page) {
  const q = page.locator('.quiz .q').first();
  const id = await q.getAttribute('data-qid');
  const question = DATA.modules.flatMap((m) => m.quiz).find((x) => x.id === id);
  if (question.options) {
    for (const [i, o] of question.options.entries()) if (o.correct) await q.locator(`.q-opt[data-i="${i}"] input`).check();
  } else if (question.type === 'short') {
    await q.locator('input[type=text]').fill(question.accept.find((a) => !a.startsWith('/')) || question.answer);
  } else return;
  await q.getByRole('button', { name: 'Check' }).click();
}

const SHOTS = [
  ['today', '#/today'],
  ['lesson', '#/learn/m06/l6-3'],
  ['quiz', '#/practice/quiz/m06'],
  ['progress', '#/progress'],
  ['settings', '#/settings'],
];
const VIEWPORTS = [['desktop', 1440, 900], ['phone', 390, 844]];

for (const theme of ['light', 'dark']) {
  for (const [vp, width, height] of VIEWPORTS) {
    for (const [name, route] of SHOTS) {
      test(`${name} · ${vp} · ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, route, { state: progressState(theme) });
        if (name === 'quiz') await answerCorrectly(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(300);
        await page.screenshot({ path: `tests/screenshots/${name}-${vp}-${theme}.png` });
      });
    }
  }
}

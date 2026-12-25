// Unit tests for SD.srs (src/app/09-srs.js): Leitner boxes 1, 3, 7, 16, 35 days; Again/Hard/Good/Easy; due
// lists; lesson cards; cards from quiz misses; the learner's own cards; retention.
// Run: node --test tests/unit/srs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const plain = (x) => JSON.parse(JSON.stringify(x));
function loadApp(files, extra) {
  const ctx = Object.assign({ console, TextEncoder, setTimeout, clearTimeout }, extra || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8'), ctx, { filename: f });
  return ctx.SD;
}
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

const SD = loadApp(['00-core.js', '09-srs.js']);
const S = SD.srs.pure;
const T = '2027-01-10';

test('the documented intervals', () => {
  assert.deepEqual(plain(SD.srs.INTERVALS), [1, 3, 7, 16, 35]);
});

test('a new card enters box 0, due the next day', () => {
  assert.deepEqual(plain(S.newCard(T)), { box: 0, due: '2027-01-11', reps: 0, lapses: 0, last: null });
});

test('Again: back to box 0, due tomorrow, one more lapse', () => {
  const c = S.schedule({ box: 3, due: T, reps: 4, lapses: 1, last: '2027-01-01' }, 'again', T);
  assert.equal(c.box, 0);
  assert.equal(c.due, '2027-01-11');
  assert.equal(c.lapses, 2);
  assert.equal(c.reps, 5);
  assert.equal(c.last, T);
});

test('Hard: same box, half its interval, at least one day', () => {
  assert.equal(S.schedule({ box: 0 }, 'hard', T).due, '2027-01-11'); // 1 / 2 → 1
  assert.equal(S.schedule({ box: 1 }, 'hard', T).due, '2027-01-11'); // 3 / 2 → 1
  const c = S.schedule({ box: 2 }, 'hard', T);                       // 7 / 2 → 3
  assert.equal(c.box, 2);
  assert.equal(c.due, '2027-01-13');
  assert.equal(S.schedule({ box: 3 }, 'hard', T).due, '2027-01-18'); // 16 / 2 → 8
  assert.equal(S.schedule({ box: 4 }, 'hard', T).due, '2027-01-27'); // 35 / 2 → 17
});

test('Good: next box and its interval; box 4 repeats every 35 days', () => {
  let c = S.schedule(S.newCard('2027-01-09'), 'good', T);
  assert.equal(c.box, 1);
  assert.equal(c.due, '2027-01-13');
  c = S.schedule(c, 'good', '2027-01-13');
  assert.equal(c.box, 2);
  assert.equal(c.due, '2027-01-20');
  assert.equal(S.schedule({ box: 3 }, 'good', T).due, '2027-02-14'); // box 4: 35 days
  const top = S.schedule({ box: 4 }, 'good', T);
  assert.equal(top.box, 4);
  assert.equal(top.due, '2027-02-14');
});

test('Easy: two boxes up, never above box 4', () => {
  let c = S.schedule({ box: 0 }, 'easy', T);
  assert.equal(c.box, 2);
  assert.equal(c.due, '2027-01-17');
  c = S.schedule({ box: 1 }, 'easy', T);
  assert.equal(c.box, 3);
  assert.equal(c.due, '2027-01-26');
  c = S.schedule({ box: 3 }, 'easy', T);
  assert.equal(c.box, 4);
  assert.equal(c.due, '2027-02-14');
});

test('ratings also work as numbers 1–4, and unknown ratings throw', () => {
  assert.equal(S.schedule({ box: 1 }, 3, T).box, 2);
  assert.equal(S.schedule({ box: 1 }, 1, T).box, 0);
  assert.throws(() => S.schedule({ box: 1 }, 'perfect', T));
  assert.equal(S.intervalFor({ box: 2 }, 'good'), 16);
  assert.equal(S.intervalFor({ box: 2 }, 'easy'), 35);
});

test('the review history is kept short', () => {
  let c = S.newCard(T);
  for (let i = 0; i < 9; i++) c = S.schedule(c, 'hard', SD.util.addDays(T, i));
  assert.equal(c.h.length, 6);
  assert.deepEqual(plain(c.h[5]), ['2027-01-18', 0, 2]);
});

test('due lists: on or before the date, oldest first, then lower boxes', () => {
  const cards = {
    a: { box: 2, due: '2027-01-09' }, b: { box: 0, due: '2027-01-10' }, c: { box: 1, due: '2027-01-09' },
    d: { box: 0, due: '2027-01-11' }, e: { box: 3, due: '2027-01-08' },
  };
  assert.deepEqual(plain(S.dueIds(cards, T)), ['e', 'c', 'a', 'b']);
  assert.deepEqual(plain(S.dueIds({}, T)), []);
});

test('retention: Good or Easy among reviews at box 2 or higher in the last 30 days', () => {
  const cards = {
    a: { h: [['2027-01-05', 2, 3], ['2027-01-08', 3, 1]] }, // one good, one again (both count)
    b: { h: [['2027-01-09', 1, 4]] },                       // box 1: ignored
    c: { h: [['2026-12-01', 4, 4], ['2027-01-10', 4, 4]] }, // the December review is too old
  };
  const r = S.retention(cards, T, 30);
  assert.equal(r.n, 3);
  assert.equal(r.ok, 2);
  assert.ok(Math.abs(r.rate - 2 / 3) < 1e-9);
  assert.equal(S.retention({}, T, 30).rate, null);
});

test('stats count boxes, due, new and learned cards', () => {
  const st = S.stats({ a: { box: 0, due: T, reps: 0 }, b: { box: 2, due: '2027-02-01', reps: 3, last: T }, c: { box: 4, due: '2027-01-02', reps: 6 } }, T);
  assert.deepEqual(plain(st.byBox), [1, 0, 1, 0, 1]);
  assert.equal(st.total, 3);
  assert.equal(st.due, 2);
  assert.equal(st.fresh, 1);
  assert.equal(st.learned, 2);
  assert.equal(st.reviewedToday, 1);
});

test('store-backed: lesson cards, rating, the learner\'s own cards and cards from quiz misses', () => {
  const App = loadApp(['00-core.js', '04-store.js', '09-srs.js'], { localStorage: memoryStorage() });
  let now = new Date(2027, 0, 10, 8, 0, 0);
  App.util.now = () => now;
  App.C = { lessons: { 'm03-l4': { id: 'm03-l4', num: '3.4', title: 'Caching patterns', module: 'm03', recall: { cards: [{ front: 'Q1', back: 'A1' }, { front: 'Q2', back: 'A2' }, { front: 'Q3', back: '<em>A3</em>' }] } } } };
  App.store.open('test:v1');
  assert.deepEqual(plain(App.srs.addLesson('m03-l4')), ['m03-l4#1', 'm03-l4#2', 'm03-l4#3']);
  assert.deepEqual(plain(App.srs.addLesson('m03-l4')), []); // already in the deck: unchanged
  assert.equal(App.store.data.cards['m03-l4#1'].due, '2027-01-11');
  assert.deepEqual(plain(App.srs.due()), []);
  now = new Date(2027, 0, 11, 8, 0, 0);
  assert.deepEqual(plain(App.srs.due()), ['m03-l4#1', 'm03-l4#2', 'm03-l4#3']);
  const c = App.srs.rate('m03-l4#1', 'good');
  assert.equal(c.box, 1);
  assert.equal(App.store.data.cards['m03-l4#1'].due, '2027-01-14');
  assert.equal(App.srs.preview('m03-l4#2', 'again'), 'tomorrow');
  assert.equal(App.srs.preview('m03-l4#2', 'easy'), 'in 7 days');
  // Content: lesson cards are build HTML; their source links to the lesson.
  const content = App.srs.content('m03-l4#3');
  assert.equal(String(content.back), '<em>A3</em>');
  assert.equal(content.href, '#/learn/m03/m03-l4');
  // A card whose lesson is not in the build is not offered for review.
  App.srs.add(['m09-l1#1']);
  now = new Date(2027, 0, 12, 8, 0, 0);
  assert.equal(App.srs.due().includes('m09-l1#1'), false);
  assert.equal(App.store.data.cards['m09-l1#1'].box, 0);
  // The learner's own card: text is escaped when shown.
  const mine = App.srs.addUser({ front: 'What is <b>p99</b>?', back: 'The 99th percentile.' });
  assert.equal(mine.existed, false);
  assert.match(mine.id, /^u-/);
  assert.equal(String(App.srs.content(mine.id).front), 'What is &lt;b&gt;p99&lt;/b&gt;?');
  // Cards from a quiz miss are not duplicated.
  const q1 = App.srs.addUser({ front: 'Q', back: 'A', source: 'quiz:m03-quiz/m03-q07' });
  const q2 = App.srs.addUser({ front: 'Q', back: 'A', source: 'quiz:m03-quiz/m03-q07' });
  assert.equal(q2.existed, true);
  assert.equal(q2.id, q1.id);
  App.srs.removeUser(mine.id);
  assert.equal(App.store.data.cards[mine.id], undefined);
  assert.equal(App.store.data.userCards.length, 1);
});

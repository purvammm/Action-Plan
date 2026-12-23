import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Srs = require('../../src/lib/srs.js');

const T = '2026-12-23';

test('a new card is due on the day it is added', () => {
  const c = Srs.newCard(T);
  assert.equal(c.due, T);
  assert.equal(c.ease, 2.5);
  assert.equal(c.reps, 0);
  assert.equal(Srs.isDue(c, T), true);
  assert.equal(Srs.isDue(c, '2026-12-22'), false);
});

test('Good on a new card: 1 day, then 3 days, then interval x ease', () => {
  let c = Srs.rate(Srs.newCard(T), 'good', T);
  assert.equal(c.interval, 1);
  assert.equal(c.due, '2026-12-24');
  assert.equal(c.reps, 1);
  c = Srs.rate(c, 'good', '2026-12-24');
  assert.equal(c.interval, 3);
  assert.equal(c.due, '2026-12-27');
  c = Srs.rate(c, 'good', '2026-12-27');
  assert.equal(c.interval, 8); // round(3 x 2.5) = 8
  assert.equal(c.due, '2027-01-04');
  assert.equal(c.ease, 2.5);
});

test('Easy on a new card schedules 4 days and raises ease', () => {
  const c = Srs.rate(Srs.newCard(T), 'easy', T);
  assert.equal(c.interval, 4);
  assert.equal(c.due, '2026-12-27');
  assert.equal(c.ease, 2.65);
});

test('Hard lowers ease and never schedules beyond Good', () => {
  let c = Srs.newCard(T);
  c = Srs.rate(c, 'good', T);
  c = Srs.rate(c, 'good', '2026-12-24');
  const iv = Srs.intervals(c);
  assert.ok(iv.hard < iv.good, `hard ${iv.hard} should be less than good ${iv.good}`);
  const h = Srs.rate(c, 'hard', '2026-12-27');
  assert.equal(h.ease, 2.35);
  assert.equal(h.interval, iv.hard);
});

test('Again resets reps, counts a lapse on a learned card and is due tomorrow', () => {
  let c = Srs.rate(Srs.newCard(T), 'good', T);
  c = Srs.rate(c, 'again', '2026-12-24');
  assert.equal(c.reps, 0);
  assert.equal(c.lapses, 1);
  assert.equal(c.interval, 1);
  assert.equal(c.due, '2026-12-25');
  assert.equal(c.ease, 2.3);
  assert.equal(c.again, 1);
  assert.equal(c.n, 2);
  const fresh = Srs.rate(Srs.newCard(T), 'again', T);
  assert.equal(fresh.lapses, 0, 'a card that was never learned cannot lapse');
});

test('ease never falls below the minimum', () => {
  let c = Srs.newCard(T);
  for (let i = 0; i < 20; i += 1) c = Srs.rate(c, 'again', T);
  assert.equal(c.ease, Srs.MIN_EASE);
});

test('intervals are capped at one year', () => {
  let c = Object.assign(Srs.newCard(T), { reps: 8, interval: 300, ease: 3 });
  c = Srs.rate(c, 'easy', T);
  assert.equal(c.interval, 365);
});

test('ratings can be given as numbers 0–3', () => {
  const c = Srs.rate(Srs.newCard(T), 3, T);
  assert.equal(c.interval, 4);
  assert.throws(() => Srs.rate(Srs.newCard(T), 'perfect', T));
});

test('rate does not mutate the input card', () => {
  const c = Srs.newCard(T);
  const copy = JSON.stringify(c);
  Srs.rate(c, 'good', T);
  assert.equal(JSON.stringify(c), copy);
});

test('dueIds sorts the most overdue first', () => {
  const cards = { a: { due: '2026-12-23' }, b: { due: '2026-12-20' }, c: { due: '2026-12-30' }, d: { due: '2026-12-21' } };
  assert.deepEqual(Srs.dueIds(cards, T), ['b', 'd', 'a']);
});

test('retention is the share of reviews not rated Again', () => {
  assert.equal(Srs.retention({}).rate, null);
  const r = Srs.retention({ a: { n: 4, again: 1 }, b: { n: 6, again: 0 }, c: { n: 0 } });
  assert.equal(r.reviews, 10);
  assert.equal(r.rate, 0.9);
});

test('forecast counts cards falling due on each coming day', () => {
  const cards = { a: { due: '2026-12-20' }, b: { due: '2026-12-23' }, c: { due: '2026-12-24' }, d: { due: '2027-02-01' } };
  assert.deepEqual(Srs.forecast(cards, T, 3), [2, 1, 0]);
});

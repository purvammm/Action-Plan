// Unit tests for SD.quiz.check and its helpers (src/app/10-quiz.js), plus the answer helpers in SD.util.
// Run: node --test tests/unit/quiz.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
function loadApp(files, extra) {
  const ctx = Object.assign({ console, TextEncoder, setTimeout, clearTimeout }, extra || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8'), ctx, { filename: f });
  return ctx;
}
const ctx = loadApp(['00-core.js', '10-quiz.js']);
const { SD } = ctx;
const check = (q, a) => SD.quiz.check(q, a);

const single = { id: 'a', type: 'single', q: 'Pick', options: [{ text: 'x', why: '.' }, { text: 'y', correct: true, why: '.' }, { text: 'z', why: '.' }] };
const multi = { id: 'b', type: 'multi', q: 'Pick', options: [{ text: 'a', correct: true }, { text: 'b', correct: true }, { text: 'c' }, { text: 'd', correct: true }] };

test('single: only the correct option passes', () => {
  assert.equal(check(single, 1).ok, true);
  assert.equal(check(single, 1).points, 1);
  assert.equal(check(single, 0).ok, false);
  assert.equal(check(single, null).ok, false);
  assert.equal(check(single, '1').ok, true);
});

test('multi: all and only the correct options; partial credit with a penalty for wrong picks', () => {
  assert.equal(check(multi, [0, 1, 3]).ok, true);
  const two = check(multi, [0, 1]);
  assert.equal(two.ok, false);
  assert.equal(two.partial, true);
  assert.equal(two.points, 0.67);
  const withWrong = check(multi, [0, 1, 2]);
  assert.equal(withWrong.points, 0.33);
  assert.equal(withWrong.wrongPicks, 1);
  assert.equal(check(multi, [2]).points, 0);
  assert.equal(check(multi, []).ok, false);
});

test('order: exact order passes; otherwise the share of items in place', () => {
  const q = { type: 'order', items: ['a', 'b', 'c', 'd'] };
  assert.equal(check(q, [0, 1, 2, 3]).ok, true);
  const r = check(q, [0, 1, 3, 2]);
  assert.equal(r.ok, false);
  assert.equal(r.points, 0.5);
  assert.equal(r.right, 2);
});

test('match: every left item to its own right item', () => {
  const q = { type: 'match', pairs: [{ left: 'a', right: '1' }, { left: 'b', right: '2' }, { left: 'c', right: '3' }] };
  assert.equal(check(q, [0, 1, 2]).ok, true);
  assert.equal(check(q, [0, 2, 1]).points, 0.33);
  assert.equal(check(q, [-1, -1, -1]).points, 0);
});

test('text: tolerant matching (case, spaces, punctuation, hyphens, accents) and an optional pattern', () => {
  const q = { type: 'text', accept: ['Write-ahead log', 'WAL'] };
  assert.equal(check(q, 'write ahead log').ok, true);
  assert.equal(check(q, '  WRITE-AHEAD   LOG. ').ok, true);
  assert.equal(check(q, 'wal').ok, true);
  assert.equal(check(q, 'write log').ok, false);
  assert.equal(check(q, '').ok, false);
  assert.equal(check({ type: 'text', accept: ['café'] }, 'CAFE').ok, true);
  const p = { type: 'text', accept: ['429'], pattern: '^4\\d\\d\\s+too many' };
  assert.equal(check(p, '429 Too Many Requests').ok, true);
  assert.equal(check({ type: 'text', accept: [], pattern: '([' }, 'x').ok, false); // a broken pattern is ignored
});

test('number: relative, absolute and factor tolerances; human formats', () => {
  const rel = { type: 'number', answer: 50, unit: 'GB', tolerance: { rel: 0.1 } };
  assert.equal(check(rel, '50').ok, true);
  assert.equal(check(rel, '46 GB').ok, true);
  assert.equal(check(rel, '44').ok, false);
  assert.equal(check({ type: 'number', answer: 120, tolerance: { abs: 5 } }, '125').ok, true);
  assert.equal(check({ type: 'number', answer: 120, tolerance: { abs: 5 } }, '126').ok, false);
  const f = { type: 'number', answer: 1000, tolerance: { factor: 2 } };
  assert.equal(check(f, '1.9k').ok, true);
  assert.equal(check(f, '500').ok, true);
  assert.equal(check(f, '499').ok, false);
  assert.equal(check(f, '-1000').ok, false);
  assert.equal(check({ type: 'number', answer: 2500 }, '2,500').ok, true);
  assert.equal(check({ type: 'number', answer: 150000 }, '1.5 lakh').ok, true);
  assert.equal(check({ type: 'number', answer: 3e6 }, '3e6').ok, true);
  assert.equal(check({ type: 'number', answer: 10 }, 'ten').ok, false);
});

test('SD.util.parseNumber and normAnswer', () => {
  const U = SD.util;
  assert.equal(U.parseNumber('2k'), 2000);
  assert.equal(U.parseNumber('3.2 million'), 3.2e6);
  assert.equal(U.parseNumber('2 crore'), 2e7);
  assert.equal(U.parseNumber('₹1,299'), 1299);
  assert.equal(U.parseNumber('20 GB'), 2e10);
  assert.equal(U.parseNumber('20 GB', 'GB'), 20);
  assert.equal(U.parseNumber('~40'), 40);
  assert.ok(Number.isNaN(U.parseNumber('abc')));
  assert.equal(U.normAnswer('  Read-Your-Writes! '), 'readyourwrites');
});

test('estimate: factor-of-two band around the estimator\'s value, or the question\'s value without it', () => {
  const q = { type: 'estimate', inputs: { dau: 1e7, readsPerUser: 20, peakFactor: 3 }, ask: 'peakReadQps', answer: 6944 };
  // Without SDEstimator the question's own value is the model.
  let r = check(q, '7k');
  assert.equal(r.ok, true);
  assert.equal(r.model.source, 'question');
  assert.equal(check(q, '3,400').ok, false);
  assert.equal(check(q, '13,888').ok, true);
  // With an estimator, its value wins (and objects with { value } are read too).
  const c2 = loadApp(['00-core.js', '10-quiz.js']);
  c2.SDEstimator = { compute: (inp) => ({ peakReadQps: { value: (inp.dau * inp.readsPerUser / 86400) * inp.peakFactor }, formulas: [{ name: 'peakReadQps', formula: 'readQps × peakFactor', value: 6944.4 }] }) };
  r = c2.SD.quiz.check(q, '6000');
  assert.equal(r.ok, true);
  assert.equal(r.model.source, 'estimator');
  assert.ok(Math.abs(r.model.value - 6944.44) < 0.01);
  assert.equal(r.model.formulas.length, 1);
  // Presets come from COURSE.presets.
  c2.SD.C = { presets: { 'link-shortener': { inputs: { dau: 1e6, readsPerUser: 10, peakFactor: 2 } } } };
  r = c2.SD.quiz.check({ type: 'estimate', preset: 'link-shortener', ask: 'peakReadQps' }, '231');
  assert.equal(r.ok, true);
  // No estimator and no value: cannot be checked, so it is excluded from the score.
  r = check({ type: 'estimate', inputs: {}, ask: 'peakReadQps' }, '10');
  assert.equal(r.excluded, true);
  assert.equal(r.ok, null);
});

test('open and design: self-checked ratings', () => {
  assert.equal(check({ type: 'open' }, { text: 'x', rating: 1 }).ok, true);
  const p = check({ type: 'design' }, { text: 'x', rating: 0.5 });
  assert.equal(p.partial, true);
  assert.equal(p.points, 0.5);
  assert.equal(p.selfChecked, true);
  assert.equal(check({ type: 'open' }, { rating: 0 }).points, 0);
});

test('code: Surefire summaries and verify PASS/FAIL lines', () => {
  const q = { type: 'code', expect: 'Tests run: 12, Failures: 0, Errors: 0' };
  const out = '[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.1 s\n[INFO] Results:\n[INFO] Tests run: 12, Failures: 0, Errors: 0, Skipped: 0\n[INFO] BUILD SUCCESS';
  let r = check(q, { text: out });
  assert.equal(r.ok, true);
  assert.equal(r.summary.run, 12);
  assert.equal(r.selfChecked, 'local');
  assert.equal(check(q, { text: 'Tests run: 12, Failures: 1, Errors: 0, Skipped: 0' }).ok, false);
  assert.equal(check(q, { text: 'Tests run: 12, Failures: 0, Errors: 2' }).ok, false);
  r = check(q, { text: 'Tests run: 10, Failures: 0, Errors: 0, Skipped: 0' });
  assert.equal(r.ok, false); // fewer tests than the reference build: not every class ran
  assert.equal(r.need, 12);
  assert.equal(check({ type: 'code' }, { text: 'building…\nPASS' }).ok, true);
  assert.equal(check({ type: 'code' }, { text: 'PASS\nFAIL: p99 above 250 ms' }).ok, false);
  assert.equal(check({ type: 'code' }, { text: 'hello' }).invalid, true);
  assert.deepEqual(JSON.parse(JSON.stringify(SD.quiz.parseSummary('[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 1'))), { kind: 'surefire', run: 3, failures: 0, errors: 0, skipped: 1, line: 'Tests run: 3, Failures: 0, Errors: 0, Skipped: 1' });
  assert.equal(SD.quiz.parseSummary(''), null);
});

test('unknown types are not counted', () => {
  const r = check({ type: 'riddle' }, 'x');
  assert.equal(r.excluded, true);
});

test('the right answer as text (for reveals and "Make a card")', () => {
  const C = SD.quiz.correctText;
  assert.equal(C(single), 'y');
  assert.equal(C(multi), 'a; b; d');
  assert.equal(C({ type: 'order', items: ['<b>one</b>', 'two'] }), 'one → two');
  assert.equal(C({ type: 'match', pairs: [{ left: 'a', right: '1' }] }), 'a → 1');
  assert.equal(C({ type: 'text', accept: ['WAL', 'log'] }), 'WAL');
  assert.equal(C({ type: 'number', answer: 2500000, unit: 'QPS' }), '2.5 million QPS');
  assert.equal(C({ type: 'open', model: '<p>Use a queue &amp; retry.</p>' }), 'Use a queue & retry.');
});

test('quiz ids map to their pages', () => {
  const R = SD.quiz.routeFor;
  assert.equal(R('m03-quiz'), '#/quiz/m03-quiz');
  assert.equal(R('m03-l4-quick'), '#/learn/m03/m03-l4');
  assert.equal(R('m03-l4-tryit'), '#/learn/m03/m03-l4');
  assert.equal(R('m03-review'), '#/review/m03-review');
  assert.equal(R('m02-checkpoint'), '#/checkpoint/m02-checkpoint');
  assert.equal(R('weekly-2027-w02'), '#/practice/weekly');
});

test('readable quiz titles', () => {
  const T = SD.quiz.titleFor;
  assert.equal(T('m03-quiz'), 'Module 3 quiz');
  assert.equal(T('m10-l4-quick'), 'Lesson m10-l4 quick questions');
  assert.equal(T('weekly-2027-w02'), 'Weekly mixed quiz, week 2');
  assert.equal(T('place-m09'), 'Placement: module 9');
  assert.equal(T('m04-review'), 'Module 4 review quiz');
});

test('tolerance helper', () => {
  const W = SD.quiz.within;
  assert.equal(W(105, 100, { rel: 0.05 }), true);
  assert.equal(W(106, 100, { rel: 0.05 }), false);
  assert.equal(W(0, 0, { factor: 2 }), true);
  assert.equal(W(NaN, 1), false);
  assert.equal(W(1.009, 1), true); // default: ±1%
});

// Unit tests for the App progress APIs (src/app/02-app.js, 03-plan.js, 10-view-kit.js) on top of the
// store, run in Node with the fixture content and an in-memory Storage. Browser behaviour (DOM, routing)
// is covered by tests/browser/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] || null, get length() { return m.size; }, _m: m };
}

// A fresh app with the fixture course; returns the vm context (App, COURSE, Schedule, …).
function load() {
  const ctx = vm.createContext({ console, setTimeout, clearTimeout, Date, Math, JSON });
  ctx.window = ctx;
  const libs = fs.readdirSync(path.join(ROOT, 'src/lib')).filter((f) => f.endsWith('.js')).sort().map((f) => 'src/lib/' + f);
  for (const f of libs.concat(['src/app/00-util.js', 'src/app/01-store.js', 'src/app/02-app.js', 'src/app/03-plan.js', 'src/app/10-view-kit.js'])) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  vm.runInContext(read('src/content/00-registry.js'), ctx, { filename: '00-registry.js' });
  for (const f of ['src/content/01-course.js', 'src/content/02-facts.js', 'tests/fixtures/content/m01-fixture.js', 'tests/fixtures/content/m02-fixture.js']) {
    if (fs.existsSync(path.join(ROOT, f))) vm.runInContext('{' + read(f) + '\n}', ctx, { filename: f });
  }
  const local = memoryStorage();
  const session = memoryStorage();
  ctx.__local = local;
  ctx.__session = session;
  vm.runInContext('var celebrated = []; App.celebrate = function (k, m) { celebrated.push(k + ": " + m); };', ctx);
  ctx.App.initStore({ storage: () => local, session: () => session });
  return ctx;
}
const run = (ctx, code) => vm.runInContext(code, ctx);

test('completing a lesson adds its recall cards; uncomplete clears it', () => {
  const c = load();
  run(c, "App.lessons.complete('m01-l1')");
  assert.equal(run(c, "App.lessons.isDone('m01-l1')"), true);
  assert.deepEqual([...run(c, 'Object.keys(App.state.cards)')], ['m01-l1-c1', 'm01-l1-c2']);
  assert.equal(run(c, "App.cards.content('m01-l1-c2').front"), 'What the cloud changes for a Java developer: front two');
  assert.deepEqual(JSON.parse(JSON.stringify(run(c, "App.lessons.count('m01')"))), { done: 1, total: 3 });
  run(c, "App.lessons.uncomplete('m01-l1')");
  assert.equal(run(c, "App.lessons.isDone('m01-l1')"), false);
});

test('quiz.record derives the score, keeps five attempts and maintains the misses', () => {
  const c = load();
  const a = run(c, "App.quiz.record('m01-quiz', { results: { 'm01-q01': true, 'm01-q02': false, 'm01-q03': false }, ms: 1200 })");
  assert.equal(a.score, 1);
  assert.equal(a.max, 3);
  assert.deepEqual([...run(c, "App.quiz.misses('m01-quiz')")], ['m01-q02', 'm01-q03']);
  run(c, "App.quiz.record('m01-quiz', { results: { 'm01-q02': true }, retry: true })");
  assert.deepEqual([...run(c, "App.quiz.misses('m01-quiz')")], ['m01-q03'], 'a right retry clears the miss');
  for (let i = 0; i < 6; i += 1) run(c, `App.quiz.record('m02-quiz', { score: ${i}, max: 5 })`);
  assert.deepEqual([...run(c, "App.quiz.attempts('m02-quiz').map(function (x) { return x.score; })")], [1, 2, 3, 4, 5]);
  const acc = run(c, "App.quiz.accuracy('m01')");
  assert.equal(acc.total, 3);
  assert.equal(acc.correct, 2, 'accuracy uses the latest answer per question');
});

test('placement: 80% or more tests the module out and skips its lesson sessions; less changes nothing', () => {
  const c = load();
  const low = run(c, "App.placement.result('m02', { score: 7, max: 10 })");
  assert.equal(low.passed, false);
  assert.equal(run(c, "App.lessons.isDone('m02-l1')"), false);
  const ok = run(c, "App.placement.result('m01', { score: 8, max: 10 })");
  assert.equal(ok.passed, true);
  assert.equal(run(c, "App.lessons.isTested('m01-l2')"), true);
  assert.deepEqual([...run(c, "['s01','s02','s03','s04'].map(App.sessions.status)")], ['skipped', 'skipped', 'skipped', 'todo'], 'the lab stays in the plan');
  assert.equal(run(c, 'App.sessions.next().id'), 's04');
  assert.equal(run(c, "App.placement.get('m01').pct"), 0.8);
});

test('finishing a session logs minutes, completes its lessons and moves the plan on', () => {
  const c = load();
  assert.equal(run(c, 'App.sessions.list().length'), 10);
  assert.equal(run(c, 'App.sessions.next().id'), 's01');
  run(c, "App.sessions.finish('s06', { minutes: 55 })");
  assert.equal(run(c, "App.sessions.status('s06')"), 'done');
  assert.equal(run(c, "App.lessons.isDone('m02-l2') && App.lessons.isDone('m02-l3')"), true, 'both paired 30-minute lessons are complete');
  assert.equal(run(c, "App.sessions.minutes('s06')"), 55);
  assert.equal(run(c, 'App.log.minutes()'), 55);
  assert.equal(run(c, 'App.sessions.next().id'), 's01', 'the queue still starts with the first unfinished session');
  ['s01', 's02', 's03', 's04'].forEach((s) => run(c, `App.sessions.finish('${s}', { minutes: 60 })`));
  assert.ok(run(c, 'celebrated.join("|")').includes('module: Module 1 complete'), 'finishing module 1 celebrates it');
});

test('session steps follow the session kind', () => {
  const c = load();
  const keys = (sid) => [...run(c, `App.sessions.stepsFor('${sid}').map(function (s) { return s.key; })`)];
  assert.deepEqual(keys('s06'), ['read:m02-l2', 'try:m02-l2', 'quick:m02-l2', 'read:m02-l3', 'try:m02-l3', 'quick:m02-l3', 'cards']);
  assert.deepEqual(keys('s04'), ['setup', 'steps', 'verify', 'cleanup', 'reflect', 'quiz']);
  assert.deepEqual(keys('s09'), ['mixed', 'step:0', 'step:1', 'cards']);
  assert.deepEqual(keys('s10'), ['test', 'practical', 'selfcheck']);
  assert.match(run(c, "App.sessions.stepsFor('s08')[0].label"), /50-minute timer/, 'hourly labs start with the billing timer');
  assert.equal(run(c, "App.sessions.stepsFor('s01')[0].href"), '#/learn/m01/l1');
  assert.equal(run(c, "App.sessions.stepsFor('s01')[1].href"), '#/learn/m01/l1?part=try');
});

test('changing the pace recomputes the projected finish at once', () => {
  const c = load();
  const finish = (pace) => run(c, `App.update(function (s) { s.profile.pace = '${pace}'; }); App.plan().finish`);
  const standard = finish('standard');
  const light = finish('light');
  const intensive = finish('intensive');
  assert.ok(light > standard && standard > intensive, `${intensive} < ${standard} < ${light}`);
  run(c, "App.update(function (s) { s.profile.pace = 'custom'; s.profile.custom = { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, sun: 0 }; })");
  assert.equal(run(c, 'App.plan().finish'), null, 'no study days, no finish date');
});

test('route and scroll writes do not count as unsaved progress', () => {
  const c = load();
  run(c, 'App.save()');
  run(c, "App.update(function (s) { s.ui.route = '#/plan'; }, 'ui')");
  assert.equal(run(c, 'App.hasUnsavedProgress()'), false);
  run(c, "App.notes.set('m01-l1', 'hello')");
  assert.equal(run(c, 'App.hasUnsavedProgress()'), true);
  run(c, 'App.save()');
  assert.equal(run(c, 'App.hasUnsavedProgress()'), false);
  assert.deepEqual([...c.__local._m.keys()], ['aws-cloud-course:v1'], 'only the course key is written');
});

test('mdContext resolves prices, costs, facts, lessons and glossary terms', () => {
  const c = load();
  run(c, "COURSE.setFacts({ prices: { 'test.unit.hour': { label: 'Test', usd: 0.5, unit: 'per hour', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/' } }, values: { test: { n: { value: 3 } } } })");
  assert.equal(run(c, "App.mdContext().price('test.unit.hour').usd"), 0.5);
  const cost = run(c, "App.mdContext().cost('test.unit.hour * 730')");
  assert.equal(cost.usd, 365);
  assert.deepEqual([...cost.ids], ['test.unit.hour']);
  assert.equal(run(c, "App.mdContext().fact('values.test.n').value"), 3);
  const l = run(c, "App.mdContext().lesson('m02-l3')");
  assert.equal(l.num, '2.3');
  assert.equal(l.hash, '#/learn/m02/l3');
  assert.equal(run(c, "App.mdContext().term('az').term"), 'Availability Zone', 'aka names find the entry');
  assert.equal(run(c, "App.mdContext().term('nothing')"), null);
});

test('rating a card schedules it with Srs and counts as study activity today', () => {
  const c = load();
  run(c, "App.cards.ensure(['m01-l1-c1'])");
  const today = run(c, 'App.today()');
  const next = run(c, "App.cards.rate('m01-l1-c1', 'good')");
  assert.equal(next.due, run(c, `Schedule.addDays('${today}', 1)`));
  assert.equal(run(c, 'App.log.day().act'), 1);
  assert.equal(run(c, 'App.plan().streak.todayActive'), true, 'a review keeps the streak alive');
  const id = run(c, "App.cards.addCustom({ front: 'Q', back: 'A', src: 'm01-q02' })");
  assert.match(id, /^u-/);
  assert.equal(run(c, `App.cards.content('${id}').custom`), true);
  assert.ok([...run(c, 'App.cards.due()')].includes(id), 'a new custom card is due today');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../../src/app/01-store.js');

const KEY = 'aws-cloud-course:v1';
const TODAY = '2026-12-23';
const NOW = '2026-12-23T18:30:00.000Z';

// A Storage double: optional failure modes for getItem / setItem.
function fakeStorage(init = {}, { failGet, failSet } = {}) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem(k) { if (failGet) throw failGet; return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { if (failSet) throw failSet; data.set(k, String(v)); },
    removeItem(k) { data.delete(k); }
  };
}
// Manual timers so the 300 ms debounce can be driven by the test.
function fakeTimers() {
  const q = [];
  return { q, setTimeout: (f) => { q.push(f); return q.length; }, clearTimeout: (id) => { q[id - 1] = null; }, flush() { q.splice(0).forEach((f) => f && f()); } };
}
function makeStore(local, session, extra = {}) {
  const events = [];
  const timers = fakeTimers();
  const store = S.create({ key: KEY, storage: () => local, session: () => session, today: () => TODAY, now: () => NOW,
    onEvent: (type, detail) => events.push({ type, detail }), setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, ...extra });
  return { store, events, timers };
}
const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError', code: 22 });
const security = () => Object.assign(new Error('Access is denied for this document.'), { name: 'SecurityError', code: 18 });

test('defaults have every section, the schema version and the default learner', () => {
  const d = S.defaults({ today: TODAY, now: NOW });
  assert.equal(d.schemaVersion, S.SCHEMA_VERSION);
  assert.equal(d.app, 'aws-cloud-course');
  assert.equal(d.profile.name, 'Purvam');
  assert.equal(d.profile.startDate, TODAY);
  assert.equal(d.profile.pace, 'standard');
  assert.equal(d.profile.setup, false);
  assert.deepEqual(d.settings, { theme: 'light', text: 'm', motion: 'system', revision: false, timer: 25 });
  for (const k of ['sessions', 'lessons', 'quiz', 'misses', 'cards', 'custom', 'checks', 'notes', 'log', 'attempts', 'ext']) assert.deepEqual(d[k], {}, k);
});

test('migrate upgrades a version 0 object and refuses a newer schema', () => {
  const m = S.migrate({ profile: { name: 'P' } });
  assert.equal(m.schemaVersion, 1);
  assert.throws(() => S.migrate({ schemaVersion: S.SCHEMA_VERSION + 1 }), /newer version/);
});

test('sanitize keeps valid data and drops malformed entries', () => {
  const s = S.sanitize({
    profile: { name: '  Asha  ', pace: 'warp', startDate: 'yesterday', restDays: ['sun', 'funday'], custom: { mon: 9, tue: -1 } },
    settings: { theme: 'neon', text: 'l', timer: 50 },
    sessions: { s01: { status: 'done', at: '2026-12-20', minutes: 55.4, steps: [2, 0, 2, -1, 'x'] }, s02: { status: 'weird' }, s03: 'junk' },
    lessons: { 'm01-l1': { done: true, at: '2026-12-20' }, 'm01-l2': { done: false } },
    cards: { a: { due: '2026-12-24', ease: 9, reps: 2 }, b: { due: 'soon' } },
    log: { '2026-12-20': { min: 30, note: 'ok' }, 'not-a-date': { min: 5 } },
    quiz: { q: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ at: `2026-12-2${i}T00:00:00Z`, score: i, max: 10 })) },
    ui: { route: 'javascript:alert(1)', scroll: { '#/plan': 300 } }
  }, { today: TODAY, now: NOW });
  assert.equal(s.profile.name, 'Asha');
  assert.equal(s.profile.pace, 'standard');
  assert.equal(s.profile.startDate, TODAY);
  assert.deepEqual(s.profile.restDays, ['sun']);
  assert.equal(s.profile.custom.mon, 6, 'clamped to 6 a day');
  assert.equal(s.profile.custom.tue, 0);
  assert.equal(s.settings.theme, 'light');
  assert.equal(s.settings.text, 'l');
  assert.equal(s.settings.timer, 50);
  assert.deepEqual(s.sessions.s01, { status: 'done', at: '2026-12-20', minutes: 55, steps: [0, 2] });
  assert.equal(s.sessions.s02, undefined);
  assert.equal(s.sessions.s03, undefined);
  assert.deepEqual(Object.keys(s.lessons), ['m01-l1']);
  assert.equal(s.cards.a.ease, 3);
  assert.equal(s.cards.b, undefined);
  assert.deepEqual(Object.keys(s.log), ['2026-12-20']);
  assert.equal(s.quiz.q.length, S.KEEP, 'keeps the last five attempts');
  assert.equal(s.quiz.q[0].score, 3);
  assert.equal(s.ui.route, null, 'only #/ routes are kept');
  assert.equal(s.ui.scroll['#/plan'], 300);
});

test('validate accepts an export and rejects other files with a reason', () => {
  const ok = S.validate({ app: 'aws-cloud-course', schemaVersion: 1, profile: { name: 'P' }, lessons: {} }, { today: TODAY });
  assert.equal(ok.ok, true);
  assert.equal(ok.state.profile.name, 'P');
  assert.match(S.validate('text').errors[0], /progress object/);
  assert.match(S.validate([1, 2]).errors[0], /progress object/);
  assert.match(S.validate({ app: 'other-app', profile: {} }).errors[0], /another app/);
  assert.match(S.validate({ schemaVersion: 99, profile: {} }).errors[0], /newer version/);
  assert.match(S.validate({ hello: 'world' }).errors[0], /No course progress/);
});

test('a fresh store starts with defaults and saves only after a change, debounced', () => {
  const local = fakeStorage();
  const { store, timers } = makeStore(local, fakeStorage());
  const s = store.load();
  assert.equal(s.profile.setup, false);
  assert.equal(local.data.size, 0, 'nothing written on load');
  store.update((st) => { st.profile.name = 'Purvam P'; });
  store.update((st) => { st.lessons['m01-l1'] = { done: true, at: TODAY }; });
  assert.equal(local.data.size, 0, 'debounced');
  timers.flush();
  const saved = JSON.parse(local.data.get(KEY));
  assert.equal(saved.profile.name, 'Purvam P');
  assert.ok(saved.lessons['m01-l1'].done);
  assert.equal(local.data.size, 1, 'only our own key is written');
});

test('save() flushes immediately and reloading gives the same state', () => {
  const local = fakeStorage({ 'other-course:v1': '{"keep":"me"}' });
  const a = makeStore(local, fakeStorage()).store;
  a.load();
  a.update((st) => { st.cards['m01-l1-c1'] = { ease: 2.5, interval: 1, due: '2026-12-24', reps: 1, lapses: 0, last: TODAY, n: 1, again: 0 }; });
  assert.equal(a.save(), true);
  const b = makeStore(local, fakeStorage()).store;
  assert.deepEqual(b.load(), a.get());
  assert.equal(local.data.get('other-course:v1'), '{"keep":"me"}', 'other keys are never touched');
});

test('unparsable data: raw copy kept in memory and in the new state, fresh start, nothing overwritten until a change', () => {
  const local = fakeStorage({ [KEY]: '{"profile": {"name": "Pur' });
  const { store, events } = makeStore(local, fakeStorage());
  const s = store.load();
  assert.equal(events[0].type, 'unreadable');
  assert.match(store.unreadable().reason, /not valid JSON/);
  assert.equal(store.unreadable().raw, '{"profile": {"name": "Pur');
  assert.equal(s.recovered.raw, '{"profile": {"name": "Pur');
  assert.equal(s.profile.setup, false);
  store.save();
  assert.equal(local.data.get(KEY), '{"profile": {"name": "Pur', 'old data stays until the learner changes something');
});

test('a large unreadable copy stays in memory only', () => {
  const big = 'x'.repeat(S.RAW_IN_STATE_MAX + 10);
  const { store } = makeStore(fakeStorage({ [KEY]: big }), fakeStorage());
  const s = store.load();
  assert.equal(s.recovered, undefined);
  assert.equal(store.unreadable().raw.length, big.length);
});

test('blocked storage: works in memory and reports blocked', () => {
  const local = fakeStorage({}, { failGet: security(), failSet: security() });
  const { store, events, timers } = makeStore(local, null);
  const s = store.load();
  assert.equal(store.status(), 'blocked');
  assert.ok(events.some((e) => e.type === 'blocked'));
  store.update((st) => { st.notes['m01-l1'] = { text: 'still works', at: TODAY }; });
  timers.flush();
  assert.equal(store.get().notes['m01-l1'].text, 'still works');
  assert.equal(s, store.get());
});

test('storage that throws on access (no localStorage at all) is blocked too', () => {
  const store = S.create({ key: KEY, storage: () => { throw security(); }, today: () => TODAY, now: () => NOW });
  store.load();
  assert.equal(store.status(), 'blocked');
});

test('quota exceeded on a large save reports quota; small payloads count as blocked', () => {
  const local = fakeStorage();
  const { store, events } = makeStore(local, fakeStorage());
  store.load();
  local.setItem = () => { throw quota(); };
  store.update((st) => { st.notes.big = { text: 'n'.repeat(60 * 1024), at: TODAY }; });
  assert.equal(store.save(), false);
  assert.equal(store.status(), 'quota');
  assert.ok(events.some((e) => e.type === 'quota'));
  local.setItem = (k, v) => local.data.set(k, v);
  store.update((st) => { delete st.notes.big; });
  assert.equal(store.save(), true);
  assert.equal(store.status(), 'ok', 'recovers once a save fits again');

  const tiny = makeStore(fakeStorage({}, { failSet: quota() }), fakeStorage());
  tiny.store.load();
  tiny.store.update((st) => { st.profile.name = 'x'; });
  tiny.store.save();
  assert.equal(tiny.store.status(), 'blocked');
});

test('another tab saving raises a conflict, pauses saving, and resolves both ways', () => {
  const local = fakeStorage();
  const { store, events } = makeStore(local, fakeStorage());
  store.load();
  store.update((st) => { st.profile.name = 'This tab'; });
  store.save();
  const other = S.sanitize({ profile: { name: 'Other tab', setup: true } }, { today: TODAY, now: NOW });
  const otherJson = JSON.stringify(other);
  local.data.set(KEY, otherJson);
  assert.equal(store.onStorage({ key: 'some-other-key', newValue: 'x' }), false, 'other keys are ignored');
  assert.equal(store.onStorage({ key: KEY, newValue: otherJson }), true);
  assert.ok(events.some((e) => e.type === 'conflict'));
  store.update((st) => { st.profile.name = 'Changed meanwhile'; });
  assert.equal(store.save(), false, 'paused while the conflict is open');
  assert.equal(local.data.get(KEY), otherJson, 'the other tab\'s data is not overwritten');
  store.resolveConflict('reload');
  assert.equal(store.get().profile.name, 'Other tab');

  local.data.set(KEY, JSON.stringify(S.sanitize({ profile: { name: 'Third' } }, { today: TODAY })));
  store.onStorage({ key: KEY, newValue: local.data.get(KEY) });
  store.resolveConflict('keep');
  assert.equal(JSON.parse(local.data.get(KEY)).profile.name, 'Other tab', 'keep writes this tab\'s state');
});

test('import Replace keeps a safety copy in sessionStorage and Undo restores it', () => {
  const local = fakeStorage();
  const session = fakeStorage();
  const { store } = makeStore(local, session);
  store.load();
  store.update((st) => { st.profile.setup = true; st.lessons['m01-l1'] = { done: true, at: '2026-12-20' }; st.ui.route = '#/plan'; });
  store.save();
  const incoming = { app: 'aws-cloud-course', schemaVersion: 1, profile: { name: 'Imported', setup: true }, lessons: { 'm02-l1': { done: true, at: '2026-12-21' } }, ui: { route: '#/settings' } };
  const pv = store.preview(incoming, 'replace');
  assert.equal(pv.ok, true);
  assert.ok(pv.rows.some((r) => r.key === 'name' && r.to === 'Imported'));
  const r = store.importData(incoming, 'replace');
  assert.equal(r.ok, true);
  assert.equal(store.get().profile.name, 'Imported');
  assert.equal(store.get().lessons['m01-l1'], undefined);
  assert.equal(store.get().ui.route, '#/plan', 'this device keeps its own route');
  assert.ok(session.data.get(KEY), 'safety copy in sessionStorage under the same key');
  assert.equal(JSON.parse(session.data.get(KEY)).kind, 'import');
  const undone = store.undo();
  assert.equal(undone.kind, 'import');
  assert.ok(store.get().lessons['m01-l1'].done);
  assert.equal(store.get().profile.name, 'Purvam');
  assert.equal(session.data.has(KEY), false, 'one undo only');
  assert.equal(store.undo(), null);
});

test('the safety copy survives a reload of the tab (sessionStorage)', () => {
  const local = fakeStorage();
  const session = fakeStorage();
  const a = makeStore(local, session).store;
  a.load();
  a.update((st) => { st.notes.n1 = { text: 'before reset', at: TODAY }; });
  a.save();
  a.reset();
  const b = makeStore(local, session).store;
  b.load();
  assert.equal(b.get().notes.n1, undefined);
  assert.equal(b.safety().kind, 'reset');
  b.undo();
  assert.equal(b.get().notes.n1.text, 'before reset');
});

test('import rejects invalid files without changing anything', () => {
  const { store } = makeStore(fakeStorage(), fakeStorage());
  store.load();
  const before = JSON.stringify(store.get());
  const r = store.importData({ app: 'something-else', profile: {} }, 'replace');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /another app/);
  assert.equal(JSON.stringify(store.get()), before);
  assert.equal(store.safety(), null);
});

test('reset can keep the appearance settings and is undoable once', () => {
  const { store } = makeStore(fakeStorage(), fakeStorage());
  store.load();
  store.update((st) => { st.settings.theme = 'dark'; st.profile.setup = true; st.sessions.s01 = { status: 'done', at: TODAY }; });
  store.reset({ keepSettings: true });
  assert.equal(store.get().settings.theme, 'dark');
  assert.equal(store.get().profile.setup, false);
  assert.deepEqual(store.get().sessions, {});
  store.undo();
  assert.equal(store.get().sessions.s01.status, 'done');
});

test('merge never loses progress', () => {
  const o = { today: TODAY, now: NOW };
  const mine = S.sanitize({
    profile: { name: 'Mine', setup: true, pace: 'light' },
    sessions: { s01: { status: 'partial', at: '2026-12-20', minutes: 20, steps: [0] }, s02: { status: 'done', at: '2026-12-21', minutes: 60 } },
    lessons: { 'm01-l1': { done: true, at: '2026-12-21' } },
    cards: { c1: { due: '2026-12-25', last: '2026-12-22', n: 2, ease: 2.5, interval: 3, reps: 2 } },
    notes: { 'm01-l1': { text: 'old note', at: '2026-12-20T10:00:00Z' } },
    log: { '2026-12-21': { min: 30, sessions: ['s02'] } },
    quiz: { 'm01-quiz': [{ at: '2026-12-21T10:00:00Z', score: 5, max: 10, results: { a: false } }] },
    misses: { 'm01-quiz': ['a'] },
    checks: { 'lab:m01-lab': [0, 1] }
  }, o);
  const theirs = S.sanitize({
    profile: { name: 'Theirs', setup: true, pace: 'intensive' },
    sessions: { s01: { status: 'done', at: '2026-12-22', minutes: 50, steps: [1] }, s03: { status: 'skipped', at: '2026-12-22' } },
    lessons: { 'm01-l1': { done: true, at: '2026-12-19' }, 'm01-l2': { done: true, at: '2026-12-22' } },
    cards: { c1: { due: '2026-12-30', last: '2026-12-23', n: 3, ease: 2.6, interval: 7, reps: 3 }, c2: { due: '2026-12-24' } },
    notes: { 'm01-l1': { text: 'new note', at: '2026-12-22T10:00:00Z' } },
    log: { '2026-12-21': { min: 45, note: 'from phone' }, '2026-12-22': { min: 50 } },
    quiz: { 'm01-quiz': [{ at: '2026-12-22T10:00:00Z', score: 9, max: 10, results: { a: true } }] },
    checks: { 'lab:m01-lab': [1, 3] }
  }, o);
  const m = S.merge(mine, theirs);
  assert.equal(m.profile.name, 'Mine', 'this device keeps its profile');
  assert.deepEqual(m.sessions.s01, { status: 'done', at: '2026-12-22', minutes: 50, steps: [0, 1] });
  assert.equal(m.sessions.s02.status, 'done');
  assert.equal(m.sessions.s03.status, 'skipped');
  assert.equal(m.lessons['m01-l1'].at, '2026-12-19', 'earliest completion date');
  assert.ok(m.lessons['m01-l2'].done);
  assert.equal(m.cards.c1.interval, 7, 'the later review wins');
  assert.ok(m.cards.c2);
  assert.equal(m.notes['m01-l1'].text, 'new note');
  assert.equal(m.log['2026-12-21'].min, 45);
  assert.equal(m.log['2026-12-21'].note, 'from phone');
  assert.deepEqual(m.log['2026-12-21'].sessions, ['s02']);
  assert.equal(m.quiz['m01-quiz'].length, 2);
  assert.equal(m.misses['m01-quiz'], undefined, 'the newer attempt decides what is left to retry');
  assert.deepEqual(m.checks['lab:m01-lab'], [0, 1, 3]);
  const fresh = S.sanitize(null, o);
  assert.equal(S.merge(fresh, theirs).profile.name, 'Theirs', 'a device that was never set up takes the imported profile');
});

test('summarize lists what an import changes', () => {
  const o = { today: TODAY, now: NOW };
  const a = S.sanitize({ profile: { name: 'A' }, lessons: { x: { done: true, at: TODAY } } }, o);
  const b = S.sanitize({ profile: { name: 'B' }, lessons: { x: { done: true, at: TODAY }, y: { done: true, at: TODAY } }, notes: { x: { text: 'n', at: TODAY } } }, o);
  const rows = S.summarize(a, b);
  assert.deepEqual(rows.find((r) => r.key === 'lessons'), { key: 'lessons', label: 'Lessons completed', from: 1, to: 2 });
  assert.deepEqual(rows.find((r) => r.key === 'notes'), { key: 'notes', label: 'Lesson notes', from: 0, to: 1 });
  assert.equal(rows.find((r) => r.key === 'name').to, 'B');
  assert.equal(rows.find((r) => r.key === 'cards'), undefined, 'unchanged rows are left out');
});

test('months of heavy use stay well under 500 KB', () => {
  const o = { today: TODAY, now: NOW };
  const s = S.defaults(o);
  const day = (i) => new Date(Date.UTC(2026, 11, 23 + i)).toISOString().slice(0, 10);
  for (let i = 1; i <= 90; i += 1) s.sessions[`s${String(i).padStart(2, '0')}`] = { status: 'done', at: day(i), minutes: 60, steps: [0, 1, 2, 3] };
  for (let m = 1; m <= 13; m += 1) {
    for (let l = 1; l <= 7; l += 1) {
      const id = `m${String(m).padStart(2, '0')}-l${l}`;
      s.lessons[id] = { done: true, at: day(l) };
      for (let c = 1; c <= 4; c += 1) s.cards[`${id}-c${c}`] = { ease: 2.5, interval: 30, due: day(60), reps: 5, lapses: 1, last: day(30), n: 9, again: 1 };
      s.notes[id] = { text: 'A note of a few sentences about what mattered in this lesson. '.repeat(4), at: NOW };
      const results = {};
      const answers = {};
      for (let q = 1; q <= 3; q += 1) { results[`${id}-q${q}`] = q !== 2; answers[`${id}-q${q}`] = [q]; }
      s.quiz[`${id}-quick`] = Array.from({ length: 5 }, (_, k) => ({ at: `${day(k)}T20:00:00Z`, score: 2, max: 3, ms: 64000, answers, results }));
    }
    const results = {};
    const answers = {};
    for (let q = 1; q <= 15; q += 1) { results[`m${m}-q${q}`] = q % 3 !== 0; answers[`m${m}-q${q}`] = [0, 2]; }
    s.quiz[`m${String(m).padStart(2, '0')}-quiz`] = Array.from({ length: 5 }, (_, k) => ({ at: `${day(k)}T21:00:00Z`, score: 10, max: 15, ms: 900000, answers, results }));
  }
  for (let i = 0; i < 200; i += 1) s.log[day(i - 100)] = { min: 55, sessions: ['s01'], note: 'Two lines about the day.', act: 12 };
  for (let i = 0; i < 175; i += 1) s.attempts.interview = Object.assign(s.attempts.interview || {}, { [`iv-${i}`]: [{ at: NOW, self: 3, ms: 90000 }] });
  for (let i = 0; i < 170; i += 1) s.attempts.saa = Object.assign(s.attempts.saa || {}, { [`saa-${i}`]: Array.from({ length: 5 }, () => ({ at: NOW, ok: true, ms: 70000, kw: [2, 3] })) });
  const bytes = JSON.stringify(S.sanitize(s, o)).length;
  assert.ok(bytes < 500 * 1024, `state is ${Math.round(bytes / 1024)} KB`);
});

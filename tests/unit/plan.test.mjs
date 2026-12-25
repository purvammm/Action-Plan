// Unit tests for SD.plan (src/app/08-plan.js): pace, projected dates, welcome back, streak, phases, .ics.
// Run: node --test tests/unit/plan.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as yaml from 'js-yaml';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const plain = (x) => JSON.parse(JSON.stringify(x));

/** Loads app scripts into a fresh vm context (classic scripts attach to window.SD). */
function loadApp(files, extra) {
  const ctx = Object.assign({ console, TextEncoder, setTimeout, clearTimeout }, extra || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8'), ctx, { filename: f });
  return ctx.SD;
}
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}

const REAL = yaml.load(fs.readFileSync(path.join(ROOT, 'src', 'content', 'course.yaml'), 'utf8'));

// A small course: two phases of three sessions; s03 is the phase 1 checkpoint.
const MINI = {
  paces: REAL.paces,
  phases: [
    { id: 'p1', num: 1, title: 'One', sessions: ['s01', 's02', 's03'], checkpoint: 'm01-checkpoint' },
    { id: 'p2', num: 2, title: 'Two', sessions: ['s04', 's05', 's06'], checkpoint: 'm02-checkpoint' },
  ],
  modules: [
    { id: 'm01', num: 1, phase: 1, sessions: ['s01', 's02', 's03'], lessons: ['m01-l1', 'm01-l2'], quiz: [{ id: 'm01-q1', type: 'text' }, { id: 'm01-q2', type: 'text' }, { id: 'm01-q3', type: 'text' }] },
    { id: 'm02', num: 2, phase: 2, sessions: ['s04', 's05', 's06'], lessons: ['m02-l1'], quiz: [{ id: 'm02-q1', type: 'text' }, { id: 'm02-q2', type: 'text' }] },
  ],
  sessions: [
    { id: 's01', num: 1, module: 'm01', phase: 1, kind: 'lesson', minutes: 60, items: ['m01-l1'], title: 'One' },
    { id: 's02', num: 2, module: 'm01', phase: 1, kind: 'lesson', minutes: 60, items: ['m01-l2'], title: 'Two' },
    { id: 's03', num: 3, module: 'm01', phase: 1, kind: 'checkpoint', minutes: 60, items: ['m01-checkpoint'], title: 'Checkpoint: Phase 1' },
    { id: 's04', num: 4, module: 'm02', phase: 2, kind: 'lesson', minutes: 60, items: ['m02-l1'], title: 'Four' },
    { id: 's05', num: 5, module: 'm02', phase: 2, kind: 'lab', minutes: 60, items: ['m02-lab'], title: 'Five, with a comma; and a semicolon' },
    { id: 's06', num: 6, module: 'm02', phase: 2, kind: 'checkpoint', minutes: 60, items: ['m02-checkpoint'], title: 'Checkpoint: Phase 2' },
  ],
  orders: { standard: ['s01', 's02', 's03', 's04', 's05', 's06'], lldFirst: ['s01', 's04', 's05', 's02', 's03', 's06'] },
};

const SD = loadApp(['00-core.js', '08-plan.js']);
const P = SD.plan.pure;

function data(over) {
  const d = {
    profile: { name: 'Purvam', startDate: '2027-01-04', onboarded: true },
    settings: { pace: 'standard', custom: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 }, restDays: [], order: 'standard' },
    sessions: {}, lessons: {}, daily: {},
  };
  return Object.assign(d, over || {}, { settings: Object.assign(d.settings, (over || {}).settings || {}), profile: Object.assign(d.profile, (over || {}).profile || {}) });
}
const done = (date, minutes) => ({ status: 'done', minutes: minutes || 60, finishedAt: `${date}T09:00:00` });

test('date helpers work in local days (2027-01-04 is a Monday)', () => {
  assert.equal(SD.util.weekday('2027-01-04'), 0);
  assert.equal(SD.util.weekdayKey('2027-01-10'), 'sun');
  assert.equal(SD.util.addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(SD.util.diffDays('2027-03-01', '2027-02-01'), 28);
  assert.equal(SD.util.weekStart('2027-01-07'), '2027-01-04');
  assert.deepEqual(plain(SD.util.isoWeek('2027-01-04')), { year: 2027, week: 1 });
  assert.deepEqual(plain(SD.util.isoWeek('2026-12-31')), { year: 2026, week: 53 });
});

test('capacity follows the pace, custom table and rest days', () => {
  const std = P.capacityFn(MINI, data().settings);
  assert.equal(std('2027-01-08'), 1); // Friday
  assert.equal(std('2027-01-09'), 2); // Saturday
  const light = P.capacityFn(MINI, data({ settings: { pace: 'light' } }).settings);
  assert.equal(light('2027-01-08'), 0); // Light has no Friday session
  const intensive = P.capacityFn(MINI, data({ settings: { pace: 'intensive' } }).settings);
  assert.equal(intensive('2027-01-06'), 2);
  const custom = P.capacityFn(MINI, data({ settings: { pace: 'custom', custom: { mon: 3, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, sun: 0 } } }).settings);
  assert.equal(custom('2027-01-04'), 3);
  assert.equal(custom('2027-01-05'), 0);
  const rest = P.capacityFn(MINI, data({ settings: { restDays: ['2027-01-09'] } }).settings);
  assert.equal(rest('2027-01-09'), 0);
  assert.equal(P.weekTotal(REAL, { pace: 'light' }), 6);
  assert.equal(P.weekTotal(REAL, { pace: 'standard' }), 9);
  assert.equal(P.weekTotal(REAL, { pace: 'intensive' }), 14);
});

test('a fresh plan is laid out from today at the pace', () => {
  const L = P.layout({ course: MINI, data: data(), today: '2027-01-04' });
  assert.deepEqual(plain(L.items.map((i) => [i.sid, i.date])), [
    ['s01', '2027-01-04'], ['s02', '2027-01-05'], ['s03', '2027-01-06'], ['s04', '2027-01-07'], ['s05', '2027-01-08'], ['s06', '2027-01-09'],
  ]);
  assert.equal(L.finish, '2027-01-09');
  assert.equal(L.remaining, 6);
  assert.equal(L.complete, false);
});

test('done sessions keep their dates; the rest move from today; today\'s finished work uses today\'s capacity', () => {
  const d = data({ sessions: { s01: done('2027-01-04'), s02: done('2027-01-07') } });
  const L = P.layout({ course: MINI, data: d, today: '2027-01-07' });
  assert.equal(L.bySid.s01.date, '2027-01-04');
  assert.equal(L.bySid.s01.projected, false);
  assert.equal(L.bySid.s02.date, '2027-01-07');
  // Thursday allows one session and s02 was finished today, so s03 goes to Friday.
  assert.equal(L.bySid.s03.date, '2027-01-08');
  assert.deepEqual(plain(L.byDate['2027-01-09']), ['s04', 's05']); // Saturday holds two
  assert.equal(L.bySid.s06.date, '2027-01-10');
});

test('a missed day never breaks the plan: projections start from today', () => {
  const d = data({ sessions: { s01: done('2027-01-04') } });
  const L = P.layout({ course: MINI, data: d, today: '2027-01-11' });
  assert.equal(L.bySid.s02.date, '2027-01-11');
  assert.equal(L.bySid.s02.status, 'todo');
});

test('a start date in the future is where the plan begins', () => {
  const L = P.layout({ course: MINI, data: data({ profile: { startDate: '2027-02-01' } }), today: '2027-01-20' });
  assert.equal(L.bySid.s01.date, '2027-02-01');
});

test('skipped sessions count as handled; partial ones stay in the queue', () => {
  const d = data({ sessions: { s01: { status: 'skipped', finishedAt: '2027-01-04T08:00:00' }, s02: { status: 'partial', minutes: 20 } } });
  const L = P.layout({ course: MINI, data: d, today: '2027-01-05' });
  assert.equal(L.bySid.s01.projected, false);
  assert.equal(L.bySid.s02.projected, true);
  assert.equal(L.bySid.s02.date, '2027-01-05');
});

test('changing the pace recalculates the finish date (the real 90-session course)', () => {
  const base = { course: REAL, today: '2027-01-04' };
  const fin = (pace) => P.layout(Object.assign({}, base, { data: data({ settings: { pace } }) })).finish;
  assert.equal(REAL.sessions.length, 90);
  assert.equal(fin('standard'), '2027-03-14'); // 9 a week: exactly 10 weeks
  assert.equal(fin('light'), '2027-04-18');    // 6 a week: exactly 15 weeks
  assert.equal(fin('intensive'), '2027-02-17'); // 14 a week: 6 weeks and 3 days
  const custom = P.layout(Object.assign({}, base, { data: data({ settings: { pace: 'custom', custom: { mon: 3, tue: 3, wed: 3, thu: 3, fri: 3, sat: 3, sun: 3 } } }) }));
  assert.equal(custom.finish, '2027-02-02'); // 21 a week: 90 sessions in 30 days
});

test('a pace with no sessions leaves dates empty instead of looping', () => {
  const L = P.layout({ course: MINI, data: data({ settings: { pace: 'custom', custom: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, sun: 0 } } }), today: '2027-01-04' });
  assert.equal(L.items.every((i) => i.date === null), true);
  assert.equal(L.finish, null);
});

test('the LLD-first order changes the queue (real course: M9 follows M2)', () => {
  const q = P.queue(REAL, { order: 'lldFirst' });
  assert.equal(q.length, 90);
  assert.equal(q[17], 's18');
  assert.equal(q[18], 's73');
  assert.equal(q[89], 's90');
  const L = P.layout({ course: MINI, data: data({ settings: { order: 'lldFirst' } }), today: '2027-01-04' });
  assert.deepEqual(plain(L.items.map((i) => i.sid)), ['s01', 's04', 's05', 's02', 's03', 's06']);
});

test('welcome back lists the run of missed planned days before today', () => {
  const d = data({ sessions: { s01: done('2027-01-04') } });
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: d, today: '2027-01-07' })), ['2027-01-05', '2027-01-06']);
  // Days marked as rest are not missed.
  d.settings.restDays = ['2027-01-05', '2027-01-06'];
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: d, today: '2027-01-07' })), []);
  // 15 logged minutes count as activity.
  const d2 = data({ sessions: { s01: done('2027-01-04') }, daily: { '2027-01-06': { minutes: 15 } } });
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: d2, today: '2027-01-07' })), []);
  // Light pace: Friday has nothing planned, so it is not a missed day.
  const d3 = data({ settings: { pace: 'light' }, sessions: { s01: done('2027-01-07') } });
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: d3, today: '2027-01-09' })), []);
  // Nothing before the start date.
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: data(), today: '2027-01-04' })), []);
  // A start date in the past does not create missed days before the progress existed.
  const d4 = data({ createdAt: '2027-01-08T10:00:00' });
  assert.deepEqual(plain(P.missedRun({ course: MINI, data: d4, today: '2027-01-09' })), ['2027-01-08']);
  assert.equal(P.streak({ course: MINI, data: d4, today: '2027-01-09' }).missedOnce, true);
  assert.equal(P.streak({ course: MINI, data: d4, today: '2027-01-08' }).missedOnce, false);
});

test('streak: never miss twice', () => {
  const day = (d) => done(d);
  // Mon and Tue active, Wed missed (flagged), Thu active.
  let d = data({ sessions: { a: day('2027-01-04'), b: day('2027-01-05'), c: day('2027-01-07') } });
  let s = P.streak({ course: MINI, data: d, today: '2027-01-07' });
  assert.equal(s.current, 3);
  assert.equal(s.missedOnce, false);
  // Today (Fri) is not over, so no penalty yet; the Wednesday flag was cleared by Thursday.
  s = P.streak({ course: MINI, data: d, today: '2027-01-08' });
  assert.equal(s.current, 3);
  // Fri missed: flagged but kept.
  s = P.streak({ course: MINI, data: d, today: '2027-01-09' });
  assert.equal(s.current, 3);
  assert.equal(s.missedOnce, true);
  assert.equal(s.missedDay, '2027-01-08');
  // Fri and Sat missed in a row: reset.
  s = P.streak({ course: MINI, data: d, today: '2027-01-10' });
  assert.equal(s.current, 0);
  assert.equal(s.best, 3);
  // Rest days never break it (Light pace has no Friday): Thu active, Fri rest, Sat active.
  d = data({ settings: { pace: 'light' }, sessions: { a: day('2027-01-07'), b: day('2027-01-09') } });
  s = P.streak({ course: MINI, data: d, today: '2027-01-09' });
  assert.equal(s.current, 2);
  assert.equal(s.missedOnce, false);
  // 15 minutes count, 10 do not.
  d = data({ daily: { '2027-01-04': { minutes: 15 }, '2027-01-05': { minutes: 10 } } });
  s = P.streak({ course: MINI, data: d, today: '2027-01-06' });
  assert.equal(s.current, 1);
  assert.equal(s.missedOnce, true);
});

test('week info: day number, course week and ISO week', () => {
  const w = P.weekInfo({ data: data(), today: '2027-01-13' });
  assert.equal(w.day, 10);
  assert.equal(w.week, 2);
  assert.equal(w.weekStart, '2027-01-11');
  assert.equal(w.weekEnd, '2027-01-17');
  assert.equal(w.iso.week, 2);
  assert.equal(P.weekOf('2027-01-10', '2027-01-04'), 1);
  assert.equal(P.weekOf('2027-01-11', '2027-01-04'), 2);
});

test('finishing the checkpoint session completes its phase', () => {
  let ph = P.phases({ course: MINI, data: data({ sessions: { s01: done('2027-01-04'), s02: done('2027-01-05') } }) });
  assert.equal(ph[0].complete, false);
  assert.equal(ph[0].done, 2);
  ph = P.phases({ course: MINI, data: data({ sessions: { s03: done('2027-01-06') } }) });
  assert.equal(ph[0].complete, true);
  assert.equal(ph[0].checkpointSession, 's03');
  assert.equal(ph[1].complete, false);
});

test('mixed quizzes are seeded, interleaved and limited', () => {
  const a = P.selectMixed(MINI, ['m01', 'm02'], 'weekly-2027-w02', 4);
  const b = P.selectMixed(MINI, ['m01', 'm02'], 'weekly-2027-w02', 4);
  assert.deepEqual(plain(a.map((q) => q.id)), plain(b.map((q) => q.id)));
  assert.equal(a.length, 4);
  // Round-robin: the first two come from different modules.
  assert.notEqual(a[0]._module, a[1]._module);
  assert.equal(a[0]._ref.endsWith(a[0].id), true);
  assert.equal(P.selectMixed(MINI, ['m02'], 'x', 10).length, 2);
  assert.equal(P.selectMixed(MINI, [], 'x', 10).length, 0);
});

test('the .ics file has one all-day event per projected session, folded lines and CRLF', () => {
  const d = data({ sessions: { s01: done('2027-01-04') } });
  const text = P.ics({ course: MINI, data: d, today: '2027-01-05', now: Date.UTC(2027, 0, 5, 10, 0, 0) });
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(text, /END:VCALENDAR\r\n$/);
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 5);
  assert.match(text, /DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270106/);
  assert.match(text, /DTSTAMP:20270105T100000Z/);
  assert.match(text, /SUMMARY:Session 5: Five\\, with a comma\\; and a semicolon/);
  assert.equal(text.includes('\n') && !/[^\r]\n/.test(text), true);
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`);
  const folded = P.fold(`DESCRIPTION:${'é'.repeat(60)}`);
  assert.ok(folded.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.equal(folded.split('\r\n ').join(''), `DESCRIPTION:${'é'.repeat(60)}`);
});

test('store-backed wrappers: logMinutes, finish, skip and reopen', () => {
  const ls = memoryStorage();
  const S = loadApp(['00-core.js', '04-store.js', '08-plan.js'], { localStorage: ls });
  let now = new Date(2027, 0, 4, 9, 0, 0);
  S.util.now = () => now;
  S.C = MINI;
  S.store.open('test:v1');
  S.store.update((d) => { d.profile.startDate = '2027-01-04'; d.profile.onboarded = true; });
  assert.equal(S.plan.nextSession().id, 's01');
  assert.deepEqual(plain(S.plan.today().due), ['s01']);
  S.plan.logMinutes('s01', 25);
  assert.equal(S.store.data.sessions.s01.status, 'partial');
  assert.equal(S.store.data.daily['2027-01-04'].minutes, 25);
  S.plan.finish('s01', 50);
  assert.equal(S.store.data.sessions.s01.status, 'done');
  assert.equal(S.store.data.sessions.s01.minutes, 50);
  assert.equal(S.store.data.daily['2027-01-04'].minutes, 50); // 25 logged + 25 more at finish
  assert.equal(S.store.data.streak.current, 1);
  assert.deepEqual(plain(S.plan.today().due), []);
  assert.deepEqual(plain(S.plan.today().doneToday), ['s01']);
  S.plan.skip('s02');
  assert.equal(S.plan.status('s02'), 'skipped');
  S.plan.reopen('s02');
  assert.equal(S.plan.status('s02'), 'todo');
  // The checkpoint completes phase 1.
  now = new Date(2027, 0, 6, 9, 0, 0);
  S.plan.finish('s02', 60);
  const r = S.plan.finish('s03', 60);
  assert.equal(r.phaseCompleted.id, 'p1');
  // Welcome back after two missed planned days.
  now = new Date(2027, 0, 9, 9, 0, 0);
  const wb = S.plan.welcomeBack();
  assert.deepEqual(plain(wb.missed), ['2027-01-07', '2027-01-08']);
  S.plan.markRest(wb.missed);
  assert.equal(S.plan.welcomeBack(), null);
  assert.deepEqual(plain(S.store.data.settings.restDays), ['2027-01-07', '2027-01-08']);
  S.store.save();
  assert.ok(JSON.parse(ls.getItem('test:v1')).sessions.s03.status === 'done');
});

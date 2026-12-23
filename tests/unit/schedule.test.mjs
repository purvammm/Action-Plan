import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../../src/lib/schedule.js');

const PACES = {
  light: { days: { mon: 1, tue: 0, wed: 1, thu: 0, fri: 1, sat: 2, sun: 1 } },
  standard: { days: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 } },
  intensive: { days: { mon: 2, tue: 2, wed: 2, thu: 2, fri: 2, sat: 2, sun: 2 } }
};
const sessions = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${String(i + 1).padStart(2, '0')}`, n: i + 1 }));
// 2026-12-21 is a Monday; 2026-12-23 a Wednesday.
const MON = '2026-12-21';
const WED = '2026-12-23';

test('date helpers work across months, years and weekdays', () => {
  assert.equal(S.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(S.addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(S.daysBetween('2026-12-23', '2027-01-02'), 10);
  assert.equal(S.dayKey(MON), 'mon');
  assert.equal(S.dayKey('2026-12-27'), 'sun');
});

test('weekPlan uses the preset, the custom counts and the rest days', () => {
  assert.equal(S.perWeek(S.weekPlan({ pace: 'standard' }, PACES)), 9);
  assert.equal(S.perWeek(S.weekPlan({ pace: 'light' }, PACES)), 6);
  assert.equal(S.perWeek(S.weekPlan({ pace: 'intensive' }, PACES)), 14);
  const custom = S.weekPlan({ pace: 'custom', custom: { mon: 2, tue: 0, wed: 2, thu: 0, fri: 1, sat: 3, sun: 0 } }, PACES);
  assert.deepEqual(custom, { mon: 2, tue: 0, wed: 2, thu: 0, fri: 1, sat: 3, sun: 0 });
  const rested = S.weekPlan({ pace: 'standard', restDays: ['sun'] }, PACES);
  assert.equal(rested.sun, 0);
  assert.equal(S.perWeek(rested), 7);
  assert.equal(S.perWeek(S.weekPlan({ pace: 'unknown' }, null)), 9, 'falls back to Standard');
});

test('Standard pace fits 90 sessions into 10 weeks', () => {
  const week = S.weekPlan({ pace: 'standard' }, PACES);
  const p = S.project({ sessions: sessions(90), records: {}, week, today: MON });
  assert.equal(p.remaining, 90);
  assert.equal(p.list[0].date, MON);
  assert.equal(p.list[5].date, '2026-12-26', 'Saturday takes two sessions (s06, s07)');
  assert.equal(p.list[6].date, '2026-12-26');
  assert.equal(p.finish, '2027-02-28', '90 sessions at 9 a week end on the Sunday of week 10');
  assert.deepEqual(p.todayIds, ['s01']);
});

test('changing the pace recomputes the finish date', () => {
  const base = { sessions: sessions(90), records: {}, today: MON };
  const light = S.project({ ...base, week: S.weekPlan({ pace: 'light' }, PACES) });
  const intensive = S.project({ ...base, week: S.weekPlan({ pace: 'intensive' }, PACES) });
  assert.equal(intensive.finish, S.addDays(MON, 44), '90 sessions at 2 a day take 45 days');
  assert.ok(light.finish > intensive.finish);
  assert.equal(S.daysBetween(MON, light.finish) > 100, true);
});

test('finished sessions keep their dates and the rest are queued from today', () => {
  const week = S.weekPlan({ pace: 'standard' }, PACES);
  const records = { s01: { status: 'done', at: '2026-12-14' }, s02: { status: 'skipped', at: '2026-12-15' }, s03: { status: 'partial', at: '2026-12-16' } };
  const p = S.project({ sessions: sessions(5), records, week, today: WED });
  assert.deepEqual(p.list.map((x) => [x.id, x.date, x.status]), [
    ['s01', '2026-12-14', 'done'], ['s02', '2026-12-15', 'skipped'], ['s03', WED, 'partial'], ['s04', '2026-12-24', 'todo'], ['s05', '2026-12-25', 'todo']
  ]);
  assert.equal(p.remaining, 3);
});

test('sessions finished today use up today\'s capacity', () => {
  const week = S.weekPlan({ pace: 'standard' }, PACES);
  const p = S.project({ sessions: sessions(3), records: { s01: { status: 'done', at: WED } }, week, today: WED });
  assert.equal(p.list[1].date, '2026-12-24');
  assert.deepEqual(p.todayIds, []);
});

test('a future start date starts the queue on that date', () => {
  const p = S.project({ sessions: sessions(2), records: {}, week: S.weekPlan({ pace: 'standard' }, PACES), today: WED, startDate: '2027-01-04' });
  assert.equal(p.list[0].date, '2027-01-04');
});

test('rest days in the log and rest weekdays get no sessions', () => {
  const week = S.weekPlan({ pace: 'light' }, PACES); // Tuesday and Thursday are rest days
  const p = S.project({ sessions: sessions(3), records: {}, week, today: MON, restLog: { '2026-12-23': { rest: true } } });
  assert.deepEqual(p.list.map((x) => x.date), [MON, '2026-12-25', '2026-12-26']);
});

test('a week with no planned sessions gives no finish date instead of looping', () => {
  const week = S.weekPlan({ pace: 'custom', custom: {} }, PACES);
  const p = S.project({ sessions: sessions(3), records: {}, week, today: MON });
  assert.equal(p.finish, null);
  assert.equal(p.list[0].date, null);
});

test('all sessions finished: the finish date is the last finished date', () => {
  const p = S.project({ sessions: sessions(2), records: { s01: { status: 'done', at: '2026-12-01' }, s02: { status: 'done', at: '2026-12-09' } }, week: S.STANDARD, today: WED });
  assert.equal(p.remaining, 0);
  assert.equal(p.finish, '2026-12-09');
});

test('day statuses: done, partial, missed, rest, today, future, before', () => {
  const week = S.weekPlan({ pace: 'standard' }, PACES);
  const records = { s01: { status: 'done', at: '2026-12-14' }, s02: { status: 'done', at: '2026-12-19' }, s03: { status: 'partial', at: '2026-12-16' } };
  const log = { '2026-12-17': { min: 20 }, '2026-12-18': { rest: true } };
  const o = { today: WED, trackFrom: '2026-12-14', week, restLog: log, activity: S.activity(records, log) };
  assert.equal(S.dayStatus('2026-12-14', o), 'done');
  assert.equal(S.dayStatus('2026-12-15', o), 'missed');
  assert.equal(S.dayStatus('2026-12-16', o), 'partial');
  assert.equal(S.dayStatus('2026-12-17', o), 'partial', 'minutes without a finished session');
  assert.equal(S.dayStatus('2026-12-18', o), 'rest');
  assert.equal(S.dayStatus('2026-12-19', o), 'partial', 'one of two planned Saturday sessions');
  assert.equal(S.dayStatus('2026-12-13', o), 'before');
  assert.equal(S.dayStatus(WED, o), 'today');
  assert.equal(S.dayStatus('2026-12-24', o), 'future');
});

function streakFor(statusByDay, today, extraLog = {}) {
  // statusByDay: { 'YYYY-MM-DD': 'x' (studied) | '-' (missed) | 'r' (rest) }
  const records = {};
  const log = { ...extraLog };
  let i = 0;
  for (const [d, s] of Object.entries(statusByDay)) {
    if (s === 'x') { i += 1; records[`s${i}`] = { status: 'done', at: d }; }
    if (s === 'r') log[d] = { rest: true };
  }
  const week = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 1, sun: 1 };
  const first = Object.keys(statusByDay).sort()[0];
  return S.streak({ today, trackFrom: first, week, restLog: log, activity: S.activity(records, log) });
}

test('streak: one missed day does not break it, two in a row do', () => {
  let s = streakFor({ '2026-12-16': 'x', '2026-12-17': 'x', '2026-12-18': '-', '2026-12-19': 'x', '2026-12-20': 'x' }, '2026-12-21');
  assert.equal(s.current, 4);
  assert.equal(s.atRisk, false);
  s = streakFor({ '2026-12-16': 'x', '2026-12-17': 'x', '2026-12-18': '-', '2026-12-19': '-', '2026-12-20': 'x' }, '2026-12-21');
  assert.equal(s.current, 1);
  assert.equal(s.best, 2);
});

test('streak: rest days neither count nor break it', () => {
  const s = streakFor({ '2026-12-16': 'x', '2026-12-17': 'r', '2026-12-18': 'r', '2026-12-19': 'x' }, '2026-12-20');
  assert.equal(s.current, 2);
});

test('streak: a missed day, a rest day and another missed day break it', () => {
  const s = streakFor({ '2026-12-16': 'x', '2026-12-17': '-', '2026-12-18': 'r', '2026-12-19': '-' }, '2026-12-20');
  assert.equal(s.current, 0);
});

test('streak: yesterday missed puts the streak at risk; studying today counts', () => {
  let s = streakFor({ '2026-12-18': 'x', '2026-12-19': 'x', '2026-12-20': '-' }, '2026-12-21');
  assert.equal(s.current, 2);
  assert.equal(s.atRisk, true);
  s = streakFor({ '2026-12-18': 'x', '2026-12-19': 'x', '2026-12-20': '-', '2026-12-21': 'x' }, '2026-12-21');
  assert.equal(s.current, 3);
  assert.equal(s.atRisk, false);
  assert.equal(s.todayActive, true);
});

test('missedRun lists the missed planned days before today, skipping rest days', () => {
  const week = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 0, sun: 0 };
  const records = { s1: { status: 'done', at: '2026-12-16' } };
  const o = { today: '2026-12-22', trackFrom: '2026-12-14', week, restLog: {}, activity: S.activity(records, {}) };
  assert.deepEqual(S.missedRun(o), ['2026-12-17', '2026-12-18', '2026-12-21']);
  assert.deepEqual(S.missedRun({ ...o, today: '2026-12-17' }), []);
});

test('monthGrid starts weeks on Monday and covers the month', () => {
  const g = S.monthGrid(2026, 12);
  assert.equal(g[0][0], '2026-11-30');
  assert.ok(g.flat().includes('2026-12-31'));
  assert.ok(g.every((w) => w.length === 7));
  const feb = S.monthGrid(2027, 2);
  assert.equal(feb[0][0], '2027-02-01');
  assert.equal(feb.length, 4);
});

test('onTrack compares the projected finish with the target date', () => {
  assert.equal(S.onTrack({ target: null }).status, 'none');
  assert.deepEqual(S.onTrack({ target: '2027-03-10', finish: '2027-02-28', remaining: 80, today: WED, weekly: 9 }), { status: 'on-track', days: 10 });
  const behind = S.onTrack({ target: '2027-02-01', finish: '2027-02-28', remaining: 90, today: WED, weekly: 9 });
  assert.equal(behind.status, 'behind');
  assert.equal(behind.days, 27);
  assert.equal(behind.neededPerWeek, Math.ceil(90 / (41 / 7)));
  assert.equal(S.onTrack({ target: '2026-12-01', finish: '2027-02-28', remaining: 9, today: WED }).status, 'passed');
  assert.equal(S.onTrack({ target: '2027-01-01', finish: '2026-12-01', remaining: 0, today: WED }).status, 'done');
});

test('other study actions (reviews, quiz attempts) make a day partial and keep the streak alive', () => {
  const week = { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 1, sun: 1 };
  const log = { '2026-12-21': { act: 3 }, '2026-12-22': { act: 1 } };
  const o = { today: WED, trackFrom: '2026-12-21', week, restLog: log, activity: S.activity({}, log) };
  assert.equal(S.dayStatus('2026-12-21', o), 'partial');
  assert.equal(S.streak(o).current, 2);
  assert.equal(S.streak({ ...o, restLog: {}, activity: S.activity({}, { [WED]: { act: 2 } }) }).todayActive, true);
});

test('ics writes all-day events with escaping, CRLF and folding at 75 octets', () => {
  const txt = S.ics([
    { uid: 's05-20261223@aws-cloud-course', date: '2026-12-23', summary: 'Session 5: 3.2 Subnets, route tables; gateways', description: 'Lesson session\nModule 3' },
    { uid: 's06@x', date: '2026-12-31', summary: 'Lab: ' + 'Build the KiranaLoop VPC with two AZs · '.repeat(3) }
  ], { stamp: '20261223T100000Z', name: 'AWS course plan' });
  const lines = txt.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.ok(txt.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(txt), 'every line ends with CRLF');
  assert.ok(lines.includes('DTSTART;VALUE=DATE:20261223'));
  assert.ok(lines.includes('DTEND;VALUE=DATE:20261224'));
  assert.ok(lines.includes('DTEND;VALUE=DATE:20270101'), 'the end date rolls over the year');
  assert.ok(lines.includes('SUMMARY:Session 5: 3.2 Subnets\\, route tables\\; gateways'));
  assert.ok(lines.includes('DESCRIPTION:Lesson session\\nModule 3'));
  for (const l of lines) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, `line too long: ${l}`);
  const unfolded = txt.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('SUMMARY:Lab: Build the KiranaLoop VPC with two AZs · Build'), 'folding is reversible');
  assert.equal((txt.match(/BEGIN:VEVENT/g) || []).length, 2);
});

test('ics can write timed events', () => {
  const txt = S.ics([{ uid: 'a', date: '2026-12-23', time: '23:30', minutes: 60, summary: 'Late session' }], { stamp: '20261223T100000Z' });
  assert.ok(txt.includes('DTSTART:20261223T233000'));
  assert.ok(txt.includes('DTEND:20261224T003000'));
});

// Unit tests for the cost estimator logic (src/widgets/cost.js): real arithmetic with a fixture price table (hourly
// versus usage parts, the 730-hour month, 24 hours and 7 days, missing prices, the Free plan credits comparison and
// the orders-per-1000 sums), CSV and Markdown export, and every catalogue preset against the course's own price
// table, including the totals quoted by lesson 1.4, lesson 3.4 and the M3 lab's cost.md, and the M10 lab's cost table.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const Tokens = require('../../src/lib/tokens.js');
const C = require('../../src/widgets/cost.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

const near = (a, b, eps = 1e-9, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} expected ${b}, got ${a}`);
const fx = (usd, unit, notes) => ({ label: 'Fixture price ' + unit, usd, unit, region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/pricing/', notes: notes || '' });
const FIX = {
  'vpc.nat.zonal.hour': fx(0.05, 'per hour', 'Charged for every hour the NAT gateway exists.'),
  'vpc.nat.zonal.gb': fx(0.04, 'per GB processed'),
  'vpc.ipv4.hour': fx(0.005, 'per hour'),
  'vpc.endpoint.interface.hour': fx(0.01, 'per hour'),
  'vpc.endpoint.interface.gb': fx(0.01, 'per GB processed'),
  'vpc.endpoint.gateway': fx(0, 'no charge'),
  'data.interaz.gb': fx(0.01, 'per GB in each direction'),
  'ebs.gp3.gbmonth': fx(0.073, 'per GB-month'),
  'ec2.t4g.small.hour': fx(0.01, 'per hour'),
  'route53.zone.month': fx(0.5, 'per month', 'Not prorated.'),
  'apigw.http.million': fx(1, 'per million requests'),
  'lambda.requests.million': fx(0.2, 'per million requests'),
  'lambda.gbsecond.arm': fx(0.00001, 'per GB-second'),
  'ddb.ondemand.wru.million': fx(1, 'per million WRUs'),
  'ddb.ondemand.rru.million': fx(0.25, 'per million RRUs'),
  'ddb.storage.gbmonth': fx(0.25, 'per GB-month', 'The first 25 GB-month per Region is free.'),
  'sfn.standard.1k': fx(0.025, 'per 1,000 transitions', 'The first 4,000 transitions per month are free.'),
  'eventbridge.events.million': fx(1, 'per million events'),
  'sqs.standard.million': fx(0.4, 'per million requests', 'The first 1 million requests per month are free.')
};
const L = (type, q, label) => C.line(type, q, label);

function loadFacts() {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/content/00-registry.js'), 'utf8'), ctx);
  const dir = path.join(ROOT, 'src/content');
  for (const f of fs.readdirSync(dir).filter((x) => /^0[23]-facts.*\.js$/.test(x)).sort()) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
  return JSON.parse(JSON.stringify(vm.runInContext('COURSE.facts', ctx)));
}
const FACTS = loadFacts();
const PRICES = FACTS.prices;

test('hourly parts keep charging while they exist; usage parts are counted once', () => {
  const lines = [L('nat', { count: 2, hours: 730, gb: 100 }), L('ebs', { gb: 10 })];
  const e = C.estimate(lines, FIX);
  assert.deepEqual(e.items.map((i) => [i.priceId, i.kind]), [['vpc.nat.zonal.hour', 'time'], ['vpc.nat.zonal.gb', 'usage'], ['ebs.gp3.gbmonth', 'time']]);
  near(e.items[0].monthly, 2 * 730 * 0.05);
  near(e.items[1].monthly, 100 * 0.04);
  near(e.items[2].monthly, 10 * 0.073);
  near(e.perHour, 2 * 0.05 + 10 * 0.073 / 730);
  near(e.monthly.time, 73.73, 1e-9);
  near(e.monthly.usage, 4);
  near(e.monthly.total, 77.73, 1e-9);
  assert.equal(e.usageBasis, 'once');
  assert.deepEqual(e.periods.map((p) => [p.id, p.hours]), [['day', 24], ['week', 168], ['month', 730]]);
  near(e.periods[0].time, e.perHour * 24, 1e-12, '24 h');
  near(e.periods[0].total, e.perHour * 24 + 4, 1e-12, '24 h total');
  near(e.periods[1].total, e.perHour * 168 + 4, 1e-12, '7 days total');
  near(e.periods[2].total, e.monthly.total, 1e-9, 'a month left running is the 730-hour month');
  assert.equal(C.KIND_LABEL.time, 'Keeps charging while it exists');
  assert.equal(C.KIND_LABEL.usage, 'Stops when you clean up');
  assert.equal(e.items[0].qtyText, '2 × 730 h');
  assert.equal(e.items[0].region, 'ap-south-1');
  assert.equal(e.items[0].checked, '2026-12-23');
  assert.equal(e.items[0].url, 'https://aws.amazon.com/pricing/');
});

test('hours per month on a line change the monthly cost, not the cost of leaving it running', () => {
  const e = C.estimate([L('ec2', { type: 't4g.small', count: 3, hours: 100 })], FIX);
  near(e.monthly.total, 3 * 100 * 0.01);
  near(e.periods[0].total, 3 * 24 * 0.01);
  near(e.periods[1].total, 3 * 168 * 0.01);
  near(e.periods[2].total, 3 * 730 * 0.01);
});

test('usage given as a monthly rate is prorated over the period', () => {
  const lines = [L('nat', { count: 1, gb: 730 })];
  const e = C.estimate(lines, FIX, { usage: 'month' });
  assert.equal(e.usageBasis, 'month');
  near(e.periods[0].usage, 730 * 0.04 * 24 / 730);
  near(e.periods[0].total, 0.05 * 24 + 0.04 * 24, 1e-12);
  near(e.periods[2].total, e.monthly.total, 1e-9);
});

test('a lab session uses the same rule: hourly parts for the session, usage once', () => {
  const e = C.estimate([L('ec2', { type: 't4g.small', count: 1 }), L('nat', { count: 1, gb: 2 })], FIX, { sessionHours: 2 });
  near(e.session.total, 2 * (0.01 + 0.05) + 2 * 0.04, 1e-12);
  assert.match(e.session.label, /One lab session \(2 h, then clean up\)/);
});

test('a Route 53 hosted zone is charged for the month once kept, not prorated', () => {
  const e = C.estimate([L('route53', { zones: 2 })], FIX);
  near(e.monthly.total, 1);
  for (const p of e.periods) near(p.total, 1, 1e-12, p.id);
  near(C.timeCost(e.items[0].part, 0.5, 6), 0, 1e-12, 'deleted within 12 hours');
});

test('a missing price shows "price not available in this build" and is left out of every total', () => {
  const lines = [L('nat', { count: 1, gb: 0 }), L('nat-regional', { azs: 3 }), L('ec2', { type: 'm8g.large', count: 2 })];
  const e = C.estimate(lines, FIX);
  assert.equal(C.MISSING, 'price not available in this build');
  assert.deepEqual(e.missing.map((m) => m.priceId), ['vpc.nat.regional.hour', 'ec2.m8g.large.hour']);
  for (const m of e.missing) { assert.equal(m.priceText, C.MISSING); assert.equal(m.monthly, 0); assert.equal(m.missing, true); }
  near(e.monthly.total, 730 * 0.05, 1e-9);
  near(e.perHour, 0.05, 1e-12);
  near(e.periods[0].total, 24 * 0.05, 1e-12);
});

test('parts with nothing to count are left out, unpriced but free parts stay', () => {
  const e = C.estimate([L('nat', { count: 1, gb: 0 }), L('endpoint-gateway', { count: 2 })], FIX);
  assert.deepEqual(e.items.map((i) => i.priceId), ['vpc.nat.zonal.hour', 'vpc.endpoint.gateway']);
  assert.equal(e.items[1].monthly, 0);
  assert.equal(e.items[1].priceText, 'no charge');
});

test('lines can be switched off, and free-tier notes come only from the price object', () => {
  const lines = [L('sqs', { requests: 2e6 }), L('apigw', { requests: 1e6 })];
  lines[1].on = false;
  const e = C.estimate(lines, FIX);
  assert.deepEqual(e.items.map((i) => i.priceId), ['sqs.standard.million']);
  assert.equal(e.items[0].freeTier, true);
  assert.match(e.items[0].notes, /first 1 million requests/);
  const e2 = C.estimate([L('nat', { count: 1 })], FIX);
  assert.equal(e2.items[0].freeTier, false);
});

test('Free plan credits: the default comes from the facts (object .value or number), else 100', () => {
  const cf = C.creditFacts({ values: { freePlan: { creditsAtSignup: { value: 100 }, creditsEarnMax: { value: 100 }, creditsTotalMax: { value: 200 } } } });
  assert.deepEqual(cf, { atSignup: 100, fromFacts: true, earnMax: 100, totalMax: 200 });
  assert.equal(C.creditFacts({ values: { freePlan: { creditsAtSignup: 80 } } }).atSignup, 80);
  const none = C.creditFacts({});
  assert.equal(none.atSignup, 100);
  assert.equal(none.fromFacts, false);
  assert.match(C.creditsNote(cf), /can earn up to USD 100 more \(USD 200 in total\)/);
  assert.match(C.creditsNote(none), /earn more credits/);
  const real = C.creditFacts(FACTS);
  assert.equal(real.atSignup, FACTS.values.freePlan.creditsAtSignup.value);
});

test('the credits comparison: credits left after a day, a week and a month, and the days until they run out', () => {
  const e = C.estimate([L('nat', { count: 1, gb: 50 })], FIX);
  const cc = C.compareCredits(e, 50);
  assert.equal(cc.credits, 50);
  near(cc.rows[0].left, 50 - (24 * 0.05 + 2), 1e-12);
  near(cc.rows[1].left, 50 - (168 * 0.05 + 2), 1e-12);
  near(cc.rows[2].left, 50 - (730 * 0.05 + 2), 1e-12);
  near(cc.rows[2].pct, (730 * 0.05 + 2) / 50 * 100, 1e-9);
  assert.equal(cc.rows[2].exceeded, false);
  near(cc.daysToZero, (50 - 2) / (0.05 * 24), 1e-9);
  const small = C.compareCredits(e, 10);
  assert.equal(small.rows[2].exceeded, true);
  assert.ok(small.rows[2].left < 0);
  const monthly = C.compareCredits(C.estimate([L('nat', { count: 1, gb: 730 })], FIX, { usage: 'month' }), 50);
  near(monthly.daysToZero, 50 / ((0.05 + 0.04) * 24), 1e-9);
  const idle = C.compareCredits(C.estimate([L('sqs', { requests: 1e6 })], FIX), 100);
  assert.equal(idle.daysToZero, null, 'usage alone never runs the credits down while idle');
  assert.equal(C.compareCredits(e).credits, 100, 'defaults to 100');
});

test('orders-per-1000 sums the serverless order path with editable per-order assumptions', () => {
  const m = C.preset('orders-per-1000');
  assert.equal(m.kind, 'unit');
  const e = C.estimateModel(m, FIX);
  const want = {
    'apigw.http.million': 2000 * 1 / 1e6,
    'lambda.requests.million': 7000 * 0.2 / 1e6,
    'lambda.gbsecond.arm': 7000 * 0.12 * (512 / 1024) * 0.00001,
    'ddb.ondemand.wru.million': 6000 * 1 / 1e6,
    'ddb.ondemand.rru.million': 4000 * 0.25 / 1e6,
    'sfn.standard.1k': 5000 * 0.025 / 1000,
    'eventbridge.events.million': 1000 * 1 / 1e6,
    'sqs.standard.million': 9000 * 0.4 / 1e6
  };
  assert.deepEqual(e.items.map((i) => i.priceId), Object.keys(want));
  for (const it of e.items) near(it.monthly, want[it.priceId], 1e-12, it.priceId);
  const sum = Object.values(want).reduce((a, b) => a + b, 0);
  near(e.monthly.total, sum, 1e-12);
  assert.equal(e.hasTime, false);
  const u = C.unitCost(e, m.scenario.orders);
  near(u.per1000, sum, 1e-12);
  near(u.perOrder, sum / 1000, 1e-15);
  const m2 = C.preset('orders-per-1000');
  m2.scenario.orders = 2000;
  m2.scenario.sfnTransitions = 0;
  m2.scenario.arch = 'x86';
  const e2 = C.estimateModel(m2, { ...FIX, 'lambda.gbsecond.x86': fx(0.00002, 'per GB-second') });
  const u2 = C.unitCost(e2, 2000);
  near(u2.total, 2 * (sum - want['sfn.standard.1k'] - want['lambda.gbsecond.arm']) + 2 * 7000 * 0.12 * 0.5 * 0.00002, 1e-12);
  near(u2.per1000, u2.total / 2, 1e-12);
  assert.deepEqual(C.unitScenario({ apiRequests: '3', arch: 'mips' }).arch, 'arm');
  assert.equal(C.unitScenario({ apiRequests: '3' }).apiRequests, 3);
});

test('CSV export: one row per priced part, quoted fields, totals, credits and missing prices', () => {
  const lines = [L('nat', { count: 1, gb: 10 }, 'NAT gateway, "lab"'), L('nat-regional', { azs: 2 })];
  const e = C.estimate(lines, FIX, { sessionHours: 1 });
  const csv = C.toCsv(e, { credits: 100 });
  const rows = csv.trimEnd().split('\r\n');
  assert.equal(rows[0], 'Section,Resource,Item,Price id,Quantity,Unit price (USD),Unit,Monthly (USD),Region,Checked on,Source');
  assert.ok(rows[1].startsWith('Keeps charging while it exists,"NAT gateway, ""lab""",'));
  assert.ok(rows[1].includes(',vpc.nat.zonal.hour,1 × 730 h,0.05,per hour,36.5,ap-south-1,2026-12-23,https://aws.amazon.com/pricing/'));
  assert.ok(rows.some((r) => r.startsWith('Stops when you clean up,"NAT gateway, ""lab""",') && r.includes(',0.04,per GB processed,0.4,')));
  assert.ok(rows.some((r) => r.includes('vpc.nat.regional.hour') && r.includes('price not available in this build')));
  assert.ok(rows.includes('Total,,"Monthly (730 h, or the hours set per line)",,,,,36.9'));
  assert.ok(rows.some((r) => r.startsWith('If left running,,1 day (24 h),') && r.endsWith(',' + String(Math.round((24 * 0.05 + 0.4) * 1e6) / 1e6))));
  assert.ok(rows.some((r) => r.startsWith('Free plan credits left,,After 1 week (from 100)')));
  assert.ok(rows.some((r) => r.startsWith('Not included,,vpc.nat.regional.hour')));
  assert.ok(csv.endsWith('\r\n'));
});

test('Markdown export: a pipe table with sources, totals, the left-running rows and missing prices', () => {
  const lines = [L('nat', { count: 2, gb: 100 }, 'NAT | per AZ'), L('nat-regional', { azs: 2 })];
  const mdOut = C.toMarkdown(C.estimate(lines, FIX), { credits: 100, title: 'Fixture' });
  const rows = mdOut.split('\n');
  assert.equal(rows[0], '**Fixture**');
  assert.equal(rows[2], '| Item | Charges | Quantity × price | Monthly | Region | Checked on | Source |');
  assert.equal(rows[3], '|---|---|---|---|---|---|---|');
  assert.ok(mdOut.includes('| NAT \\| per AZ: Fixture price per hour | while it exists | 2 × 730 h × USD 0.05 per hour | USD 73.00 | ap-south-1 | 2026-12-23 | [pricing](https://aws.amazon.com/pricing/) |'));
  assert.ok(mdOut.includes('| when used | 100 GB × USD 0.04 per GB processed | USD 4.00 |'));
  assert.ok(mdOut.includes('| **Monthly total** | | 730 h, or the hours set per line | **USD 77.00** | | | |'));
  assert.ok(mdOut.includes('| **If left running 1 week** | | 168 h of the hourly items, plus the usage once | **USD 20.80** | | | |'));
  assert.ok(mdOut.includes('price not available in this build'));
  assert.ok(mdOut.includes('`vpc.nat.regional.hour`'));
  assert.ok(mdOut.includes('Free plan credits: USD 100.'));
  for (const r of rows.filter((x) => x.startsWith('| '))) assert.equal(r.split(/(?<!\\)\|/).length, 9, r);
});

test('every catalogue preset is implemented and fully priced by the course price table', () => {
  const ids = Object.keys(CATALOG['cost-estimator'].presets);
  assert.equal(ids.length, 10);
  assert.deepEqual([...C.presets].sort(), [...ids].sort());
  for (const id of ids) {
    const m = C.preset(id);
    const e = C.estimateModel(m, PRICES);
    assert.deepEqual(e.missing.map((x) => x.priceId), [], id);
    assert.ok(e.items.length > 0 && e.monthly.total > 0, id);
    assert.ok(m.title && m.intro, id);
  }
});

test('every resource option maps to price ids in the course price table', () => {
  const combos = (fields) => fields.reduce((acc, f) => {
    const vals = f.type === 'select' ? f.options.map((o) => o[0]) : f.type === 'bool' ? [false, true] : [f.def || 1];
    return acc.flatMap((q) => vals.map((v) => ({ ...q, [f.key]: v })));
  }, [{}]);
  for (const [type, r] of Object.entries(C.RESOURCES)) {
    for (const q of combos(r.fields)) {
      for (const p of r.parts(C.normalise(type, q))) assert.ok(PRICES[p.price], `${type} ${JSON.stringify(q)} uses ${p.price}`);
    }
  }
});

test('prices come only from the price table (doubling every price doubles every total)', () => {
  const doubled = Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, { ...v, usd: v.usd * 2 }]));
  for (const id of C.presets) {
    const a = C.estimateModel(C.preset(id), PRICES), b = C.estimateModel(C.preset(id), doubled);
    near(b.monthly.total, 2 * a.monthly.total, 1e-9, id);
    near(b.periods[1].total, 2 * a.periods[1].total, 1e-9, id);
  }
  const src = fs.readFileSync(path.join(ROOT, 'src/widgets/cost.js'), 'utf8');
  assert.ok(!/usd\s*:/.test(src), 'no usd: literals in the widget');
});

test('nat-vs-endpoints reproduces the four designs of lesson 3.4', () => {
  const run = (set) => { const m = C.preset('nat-vs-endpoints'); set(m.scenario); return C.estimateModel(m, PRICES).monthly.total; };
  const designs = [
    ['all NAT', () => {}, 150.83, '(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 1103'],
    ['gateway endpoints', (s) => { s.gatewayEndpoints = true; }, 91.47, '(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 43'],
    ['gateway endpoints and one NAT', (s) => { s.gatewayEndpoints = true; s.oneNat = true; }, 47.37, '(vpc.nat.zonal.hour + vpc.ipv4.hour) * 730 + vpc.nat.zonal.gb * 43 + data.interaz.gb * 21.5 * 2'],
    ['all endpoints and NAT per AZ', (s) => { s.gatewayEndpoints = true; s.interfaces = { ecr: true, logs: true, secrets: true }; }, 185.13,
      '(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 16 + vpc.endpoint.interface.hour * 7300 + vpc.endpoint.interface.gb * 27']
  ];
  for (const [name, set, approx, expr] of designs) {
    const total = run(set);
    near(total, approx, 0.006, name);
    near(total, Tokens.evalCost(expr, PRICES).usd, 1e-9, name + ' equals the lesson cost token');
  }
  const m = C.preset('nat-vs-endpoints');
  m.scenario.gatewayEndpoints = true;
  assert.deepEqual(C.natSummary(m.scenario), { nat: 43, gateway: 1060, interface: 0 });
  const total = C.NAT_FLOWS.reduce((a, f) => a + f.gb, 0);
  assert.equal(total, 1103);
});

test('left-running matches lesson 1.4: what was left behind, after a day, a week and a month, against the credits', () => {
  const m = C.preset('left-running');
  const types = m.lines.map((l) => l.type);
  for (const t of ['nat', 'ipv4', 'endpoint-interface', 'ec2', 'rds', 'alb']) assert.ok(types.includes(t), t);
  assert.ok(m.lines.some((l) => /Elastic IP/.test(l.label)), 'an Elastic IP');
  const e = C.estimateModel(m, PRICES);
  assert.equal(e.hasUsage, false);
  const cc = C.compareCredits(e, C.creditFacts(FACTS).atSignup);
  assert.deepEqual(cc.rows.map((r) => r.hours), [24, 168, 730]);
  assert.ok(cc.rows[0].total < cc.rows[1].total && cc.rows[1].total < cc.rows[2].total);
  assert.ok(cc.daysToZero > 7 && cc.daysToZero < 30, 'a forgotten lab uses the credits within weeks: ' + cc.daysToZero);
  const before = e.monthly.total;
  m.lines.find((l) => l.type === 'nat').on = false;
  assert.ok(C.estimateModel(m, PRICES).monthly.total < before);
});

test('m10-fargate-lab has every priced line of the M10 lab cost table except the capacity units', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/content/00-registry.js'), 'utf8'), ctx);
  vm.runInContext(`{${fs.readFileSync(path.join(ROOT, 'src/content/m10-y-lab.js'), 'utf8')}\n}`, ctx);
  const lab = JSON.parse(JSON.stringify(vm.runInContext("COURSE.modules.find((m) => m.id === 'm10').lab", ctx)));
  const items = lab.cost.items.filter((it) => it.price && it.price !== 'elb.alb.lcu.hour');
  let perHour = 0, once = 0;
  for (const it of items) {
    const usd = PRICES[it.price].usd;
    if (it.per === 'lab') once += usd * it.qty;
    else perHour += it.per === 'month' ? usd * it.qty / 730 : usd * it.qty;
  }
  const e = C.estimateModel(C.preset('m10-fargate-lab'), PRICES);
  const ids = new Set(e.items.map((i) => i.priceId));
  for (const it of items) assert.ok(ids.has(it.price), it.price);
  assert.ok(ids.has('vpc.endpoint.interface.hour'), 'the interface endpoints, the largest hourly line');
  near(e.perHour, perHour, 1e-12, 'per hour while it exists');
  near(e.monthly.usage, once, 1e-12, 'usage once');
  near(e.session.total, perHour + once, 1e-12, 'one session');
  near(e.periods[0].total, perHour * 24 + once, 1e-12, '24 hours');
  near(e.periods[2].total, perHour * 730 + once, 1e-12, '730 hours');
});

test('m03-vpc-lab matches the cost.md of lab 3 (one session, 24 hours, 730 hours)', () => {
  const e = C.estimateModel(C.preset('m03-vpc-lab'), PRICES);
  assert.equal(Tokens.formatUsd(e.session.total), 'USD 0.133');
  assert.equal(Tokens.formatUsd(e.periods[0].total), 'USD 0.882');
  assert.equal(Tokens.formatUsd(e.periods[2].total), 'USD 23.90');
  assert.equal(Tokens.formatUsd(e.monthly.total), 'USD 23.90');
});

// Unit tests for the DR strategy planner logic (src/widgets/dr-plan.js): outputs for every catalogue preset, the
// strategy ordering (RPO and RTO: active/active <= warm standby <= pilot light <= backup and restore; standby cost the
// reverse), the documented replication facts behind the RPO, the failover timeline and failback checklist, standby
// cost computed from the course price table (with missing prices reported), and the warnings for mismatched choices.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
require('../../src/lib/tokens.js');
const D = require('../../src/widgets/dr-plan.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

function loadPrices() {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/content/00-registry.js'), 'utf8'), ctx);
  const dir = path.join(ROOT, 'src/content');
  for (const f of fs.readdirSync(dir).filter((x) => /^0[23]-facts.*\.js$/.test(x)).sort()) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
  return JSON.parse(JSON.stringify(vm.runInContext('COURSE.facts.prices', ctx)));
}
const PRICES = loadPrices();
const PHASES = ['detect', 'decide', 'promote', 'scale', 'switch', 'verify'];
const MIN = 60, HOUR = 3600;
const withStrategy = (id, s) => ({ ...D.preset(id), strategy: s });

test('every catalogue preset is implemented and gives complete, labelled outputs', () => {
  const ids = Object.keys(CATALOG['dr-planner'].presets);
  assert.deepEqual([...D.presets].sort(), [...ids].sort());
  for (const id of ids) {
    const p = D.plan(D.preset(id), PRICES);
    assert.equal(p.label, 'Simulated estimates; the M13 drill measures the real numbers.');
    assert.equal(p.regions.primary.code, 'ap-south-1');
    assert.equal(p.regions.recovery.code, 'ap-south-2');
    assert.ok(p.rpo.min <= p.rpo.max && p.rpo.max > 0, id + ' rpo');
    assert.ok(p.rto.min <= p.rto.max && p.rto.max > 0, id + ' rto');
    assert.ok(p.cost.low <= p.cost.high && p.cost.high > 0, id + ' cost');
    assert.ok(p.rpo.why && p.rto.why, id + ' reasoning');
    assert.ok(p.rpo.by.every((r) => r.why && D.SOURCES[r.src]), id + ' every RPO estimate cites a source');
    assert.ok(p.failback.length >= 6, id + ' failback checklist');
    assert.ok(p.sources.some((s) => /disaster-recovery-workloads-on-aws/.test(s.url) && s.checked === '2026-12-23'), id + ' cites the whitepaper');
    assert.ok(['meets', 'may miss', 'misses'].includes(p.rpo.verdict) && ['meets', 'may miss', 'misses'].includes(p.rto.verdict), id + ' verdicts');
  }
});

test('the failover timeline has detect, decide, promote, scale, switch and verify, with manual and automated steps', () => {
  for (const id of D.presets) {
    const p = D.plan(D.preset(id), PRICES);
    const phases = [...new Set(p.timeline.map((s) => s.phase))];
    assert.deepEqual(phases, PHASES, id);
    for (const s of p.timeline) {
      assert.ok(s.who === 'manual' || s.who === 'automated', id + ' ' + s.phase);
      assert.ok(s.min <= s.max && s.title && s.text && s.range, id + ' ' + s.phase);
      assert.ok(s.end[0] === s.start[0] + s.min && s.end[1] === s.start[1] + s.max, id + ' ' + s.phase + ' times');
    }
    assert.ok(p.timeline.some((s) => s.who === 'manual') && p.timeline.some((s) => s.who === 'automated'), id);
    const last = p.timeline[p.timeline.length - 1];
    assert.deepEqual([p.rto.min, p.rto.max], last.end, id + ' RTO ends with verification');
    const sc = p.timeline.find((s) => s.phase === 'scale');
    const firstPromote = p.timeline.find((s) => s.phase === 'promote');
    assert.deepEqual(sc.start, firstPromote.start, id + ' promote and scale run in parallel');
  }
});

test('RTO adds detect, decide, the slower of promote and scale, switch and verify', () => {
  const p = D.plan(D.preset('pilot-light'), PRICES);
  const ph = (n) => p.timeline.filter((s) => s.phase === n);
  const maxOf = (arr, k) => Math.max(...arr.map((s) => s[k]));
  for (const [i, k] of [[0, 'min'], [1, 'max']]) {
    const want = ph('detect')[0][k] + ph('decide')[0][k] + Math.max(maxOf(ph('promote'), k), ph('scale')[0][k]) + ph('switch')[0][k] + ph('verify')[0][k];
    assert.equal(i === 0 ? p.rto.min : p.rto.max, want);
  }
  const auto = D.plan({ ...D.preset('pilot-light'), decision: 'auto' }, PRICES);
  assert.ok(auto.rto.max < p.rto.max, 'an automatic trigger shortens the RTO');
  assert.equal(p.timeline.find((s) => s.phase === 'decide').who, 'manual');
});

test('across strategies: RPO and RTO active/active <= warm standby <= pilot light <= backup and restore; cost the reverse', () => {
  for (const id of D.presets) {
    const rows = D.sweep(D.preset(id), PRICES);
    assert.deepEqual(rows.map((r) => r.strategy), ['active-active', 'warm-standby', 'pilot-light', 'backup-restore']);
    for (let i = 1; i < rows.length; i += 1) {
      const a = rows[i - 1], b = rows[i];
      const tag = `${id}: ${a.strategy} vs ${b.strategy}`;
      assert.ok(a.rpo.min <= b.rpo.min && a.rpo.max <= b.rpo.max, tag + ' RPO');
      assert.ok(a.rto.min <= b.rto.min && a.rto.max <= b.rto.max, tag + ' RTO');
      assert.ok(a.cost.low >= b.cost.low - 1e-9 && a.cost.high >= b.cost.high - 1e-9, tag + ' cost');
    }
    assert.ok(rows[0].rto.max < rows[3].rto.max, id + ' active/active recovers faster than backup and restore');
  }
});

test('with the typical data stores of each strategy the whitepaper order holds strictly', () => {
  const rows = D.ORDER.map((s) => D.plan({ strategy: s, stores: D.typicalStores(s), compute: { type: 'asg', count: 4 }, entry: 'route53' }, PRICES));
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i - 1].rpo.max <= rows[i].rpo.max, 'RPO ' + D.ORDER[i]);
    assert.ok(rows[i - 1].rto.max < rows[i].rto.max, 'RTO ' + D.ORDER[i]);
  }
  assert.ok(rows[3].rpo.max >= 24 * HOUR, 'backup and restore: hours');
  assert.ok(rows[2].rpo.max < rows[3].rpo.max && rows[1].rpo.max < rows[2].rpo.max, 'live replication beats backups');
  assert.ok(rows[0].rto.max <= 10 * MIN, 'active/active: minutes at most');
});

test('documented replication facts drive the RPO estimates', () => {
  const one = (id, q) => D.plan({ strategy: 'pilot-light', stores: { [id]: q || {} }, compute: { type: 'lambda' }, entry: 'route53' }, PRICES).rpo;
  const rtc = one('s3', { rtc: true });
  assert.equal(rtc.max, 15 * MIN);
  assert.match(rtc.by[0].why, /99\.9% of them within 15 minutes/);
  const noRtc = one('s3', { rtc: false });
  assert.ok(noRtc.max > 15 * MIN && noRtc.by[0].estimate, 'no time commitment without RTC');
  assert.match(noRtc.by[0].why, /majority of objects replicate within 15 minutes/);
  assert.match(one('ddb-global').by[0].why, /within a second or less/);
  assert.match(one('aurora-global').by[0].why, /under a second/);
  const snap = one('rds-snapshot', { interval: 6 });
  assert.equal(snap.max, 6 * HOUR + 2 * HOUR);
  assert.equal(snap.by[0].estimate, true);
  const plan = D.plan({ strategy: 'backup-restore', stores: { 'rds-snapshot': {}, 'backup-copy': {} }, compute: { type: 'asg' }, entry: 'route53' }, PRICES);
  for (const s of plan.timeline.filter((x) => x.phase === 'promote')) assert.equal(s.estimate, true, 'restore times are labelled estimates');
  const rpo = D.plan(D.preset('warm-standby'), PRICES).rpo;
  assert.equal(rpo.max, Math.max(...rpo.by.map((r) => r.max)), 'the worst store sets the RPO');
});

test('kl-default: Mumbai primary, Hyderabad recovery, S3 and DynamoDB behind a CloudFront origin group', () => {
  const m = D.preset('kl-default');
  assert.deepEqual(Object.keys(m.stores).sort(), ['ddb-global', 's3']);
  assert.equal(m.entry, 'cloudfront');
  const p = D.plan(m, PRICES);
  assert.ok(p.warnings.some((w) => /GET, HEAD and OPTIONS/.test(w) && /POST \/orders/.test(w)));
  assert.ok(p.notes.some((n) => /RTC/.test(n)), 'suggests RTC for a bounded object RPO');
  assert.ok(p.failback.some((f) => /^S3:/.test(f)) && p.failback.some((f) => /^DynamoDB:/.test(f)));
  assert.equal(p.cost.extra, 'CloudFront origin groups have no extra charge: the distribution costs the same with or without DR.');
});

test('payments-rpo-1min meets a one-minute RPO, and S3 without RTC would not', () => {
  const m = D.preset('payments-rpo-1min');
  assert.equal(m.targets.rpo, 1);
  const p = D.plan(m, PRICES);
  assert.ok(p.rpo.max <= 60);
  assert.equal(p.rpo.verdict, 'meets');
  assert.ok(p.notes.some((n) => /MRSC/.test(n) && /not ap-south-2/.test(n)));
  const withS3 = D.plan({ ...m, stores: { ...m.stores, s3: { rtc: false } } }, PRICES);
  assert.notEqual(withS3.rpo.verdict, 'meets');
  assert.ok(withS3.rpo.max >= HOUR);
});

test('pilot-light and warm-standby presets: compute off until failover versus a scaled-down copy', () => {
  const pl = D.plan(D.preset('pilot-light'), PRICES), ws = D.plan(D.preset('warm-standby'), PRICES);
  assert.equal(pl.strategy.id, 'pilot-light');
  assert.equal(ws.strategy.id, 'warm-standby');
  assert.ok(!pl.cost.rows.some((r) => /Standby instances/.test(r.label)), 'no running instances in a pilot light');
  const tasks = ws.cost.rows.find((r) => r.label === 'Standby tasks: vCPU');
  assert.equal(tasks.lowQty, 1 * 0.5 * 730, 'one task at the low end');
  assert.equal(tasks.highQty, 2 * 0.5 * 730, 'half of production at the high end');
  assert.ok(pl.timeline.find((s) => s.phase === 'scale').max > ws.timeline.find((s) => s.phase === 'scale').max);
});

test('standby cost comes from the shared price table; missing prices are listed, not guessed', () => {
  const m = D.preset('warm-standby');
  const a = D.plan(m, PRICES);
  const doubled = Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, { ...v, usd: v.usd * 2 }]));
  const b = D.plan(m, doubled);
  assert.ok(Math.abs(b.cost.low - 2 * a.cost.low) < 1e-9 && Math.abs(b.cost.high - 2 * a.cost.high) < 1e-9);
  const ids = a.cost.missing.map((r) => r.priceIds[0]);
  for (const id of ids) assert.equal(PRICES[id], undefined, id + ' really is missing');
  assert.ok(!ids.includes('s3.rtc.transfer.gb'), 'the S3 RTC fee is priced');
  for (const r of a.cost.missing) { assert.equal(r.priceText, D.MISSING); assert.equal(r.low + r.high, 0); }
  const row = a.cost.rows.find((r) => r.label === 'Replicated writes in ap-south-2');
  assert.ok(Math.abs(row.low - 1e6 * PRICES['ddb.global.rwru.million'].usd / 1e6) < 1e-12);
  assert.equal(row.sources[0].checked, PRICES['ddb.global.rwru.million'].checked);
  const rtc = a.cost.rows.find((r) => r.label === 'S3 RTC charge per GB replicated');
  assert.deepEqual(rtc.priceIds, ['s3.rtc.transfer.gb']);
  assert.equal(rtc.missing, false);
  assert.ok(Math.abs(rtc.low - m.stores.s3.changeGb * PRICES['s3.rtc.transfer.gb'].usd) < 1e-12 && rtc.high === rtc.low);
  assert.equal(rtc.sources[0].url, PRICES['s3.rtc.transfer.gb'].url);
  const noRtc = D.plan({ ...m, stores: { ...m.stores, s3: { ...m.stores.s3, rtc: false } } }, PRICES);
  assert.ok(!noRtc.cost.rows.some((r) => r.label === rtc.label), 'no RTC row without RTC');
  assert.ok(Math.abs(a.cost.low - noRtc.cost.low - rtc.low) < 1e-12, 'RTC adds exactly its own row');
  const { 's3.rtc.transfer.gb': dropped, ...without } = PRICES;
  assert.ok(dropped, 'the price exists in the course price table');
  const gap = D.plan(m, without);
  assert.deepEqual(gap.cost.missing.map((r) => r.priceIds[0]), ['s3.rtc.transfer.gb']);
  for (const r of gap.cost.missing) { assert.equal(r.priceText, D.MISSING); assert.equal(r.low + r.high, 0); }
  assert.ok(Math.abs(a.cost.low - gap.cost.low - rtc.low) < 1e-12, 'a missing price is left out of the total, not guessed');
});

test('warnings for choices that do not fit the strategy', () => {
  const plan = (strategy, stores, extra) => D.plan({ strategy, stores, compute: { type: 'asg' }, entry: 'route53', ...(extra || {}) }, PRICES);
  assert.ok(plan('backup-restore', { 'ddb-global': {} }).warnings.some((w) => /more than backup and restore needs/.test(w)));
  assert.ok(plan('pilot-light', { 'rds-snapshot': {} }).warnings.some((w) => /keeps the RPO in hours/.test(w)));
  assert.ok(plan('active-active', { 'rds-replica': {} }).warnings.some((w) => /takes no writes until it is promoted/.test(w)));
  assert.ok(plan('active-active', { 'aurora-global': {} }).warnings.some((w) => /one writer Region/.test(w)));
  assert.ok(plan('pilot-light', {}).warnings.some((w) => /Pick at least one data store/.test(w)));
  assert.ok(plan('pilot-light', { s3: {} }, { decision: 'auto' }).notes.some((n) => /caution/.test(n)));
  const aa = plan('active-active', { 'ddb-global': {} });
  assert.equal(aa.timeline.find((s) => s.phase === 'decide').max, 0, 'active/active has no failover decision');
});

test('durations are written in words a learner can read', () => {
  assert.equal(D.fmtDuration(0), '0 s');
  assert.equal(D.fmtDuration(90), '90 s');
  assert.equal(D.fmtDuration(150), '2.5 min');
  assert.equal(D.fmtDuration(45 * MIN), '45 min');
  assert.equal(D.fmtDuration(26 * HOUR), '26 h');
  assert.equal(D.fmtRange(30, 90), '30 s to 90 s');
});

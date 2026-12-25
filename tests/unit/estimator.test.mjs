// Unit tests for src/shared/estimator.js (SDEstimator, docs/MODELS.md §2) and src/content/presets.yaml.
// Run: node --test tests/unit/estimator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { loadShared } from '../../tools/lib/shared.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
await import(new URL('../../src/shared/models/00-core.js', import.meta.url));
await import(new URL('../../src/shared/estimator.js', import.meta.url));
const E = globalThis.SDEstimator;
const PRESETS = yaml.load(fs.readFileSync(path.join(ROOT, 'src/content/presets.yaml'), 'utf8'));
const preset = (id) => PRESETS.find((p) => p.id === id);
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg || ''} ${a} ≠ ${b}`);

// The output names of MODELS.md §2 (content expect: blocks use them).
const OUTPUTS = ['writeQps', 'readQps', 'totalQps', 'peakWriteQps', 'peakReadQps', 'peakQps', 'readWriteRatio', 'storageYear1',
  'storageByYear', 'storageTotal', 'ingressBps', 'egressBps', 'peakEgressBps', 'egressGbMonth', 'cacheBytes', 'servers',
  'costMonthlyInr', 'costBreakdown', 'formulas', 'driver'];

test('SangamLink: the MODELS.md formulas with the default inputs', () => {
  const r = E.compute(preset('sangamlink').inputs);
  const writesPerDay = 100e6 / 30, readsPerDay = writesPerDay * 100;
  close(r.writeQps, writesPerDay / 86400);
  close(r.readQps, readsPerDay / 86400);
  close(r.peakReadQps, (readsPerDay / 86400) * 3);
  close(r.peakQps, ((writesPerDay + readsPerDay) / 86400) * 3);
  close(r.readWriteRatio, 100);
  const year = writesPerDay * 365 * 500 * 1.3 * 3;
  close(r.storageYear1, year);
  assert.equal(r.storageByYear.length, 5);
  r.storageByYear.forEach((v, i) => close(v, year * (i + 1)));
  close(r.storageTotal, year * 5);
  close(r.egressBps, (readsPerDay / 86400) * 500);
  close(r.egressGbMonth, 5000);
  close(r.cacheBytes, 50e9);
  assert.equal(r.servers, 20);   // ceil(11,690 ÷ 600) = 20
  const p = E.builtinPrices;
  close(r.costBreakdown.servers, 20 * p.serverMonth);
  close(r.costBreakdown.storage, (year / 1e9) * p.storageGbMonth);
  close(r.costBreakdown.egress, 5000 * p.egressGb);
  close(r.costBreakdown.cache, 50 * p.cacheGbMonth);
  close(r.costMonthlyInr, r.costBreakdown.servers + r.costBreakdown.storage + r.costBreakdown.egress + r.costBreakdown.cache);
  for (const k of OUTPUTS) assert.ok(k in r, `output ${k}`);
});

test('formulas spell out the arithmetic with the actual numbers', () => {
  const r = E.compute(preset('sangamlink').inputs);
  const by = Object.fromEntries(r.formulas.map((f) => [f.name, f]));
  for (const f of r.formulas) {
    assert.equal(typeof f.formula, 'string');
    assert.ok(f.formula.length > 10, f.name);
    assert.ok('value' in f && typeof f.label === 'string' && typeof f.display === 'string', f.name);
  }
  assert.equal(by.writesPerDay.formula, '100,000,000 writes a month ÷ 30 days = 3,333,333 writes a day');
  assert.equal(by.writeQps.formula, '3,333,333 writes a day ÷ 86,400 s = 38.58 writes/s');
  assert.equal(by.peakReadQps.formula, '3,858 reads/s × peak factor 3 = 11,574 reads/s');
  assert.equal(by.cacheBytes.formula, '333,333,333 reads a day × 500 B × 20% hot × 1.5 overhead = 50 GB');
  assert.match(by.servers.formula, /= 20 servers$/);
  assert.match(by.egressBps.formula, /MB\/s \(15\.4 Mbit\/s\)/, 'bytes and bits per second are both labelled');
  for (const name of ['writeQps', 'peakQps', 'storageYear1', 'storageTotal', 'egressGbMonth', 'cacheBytes', 'servers', 'costMonthlyInr']) assert.ok(by[name], name);
  assert.equal(by.storageTotal.value, r.storageTotal);
});

test('the driver is the input whose doubling moves the monthly cost most', () => {
  const inputs = preset('sangamlink').inputs;
  const r = E.compute(inputs);
  assert.equal(r.driver.input, 'writesPerMonth');
  const doubled = E.compute({ ...inputs, writesPerMonth: inputs.writesPerMonth * 2 });
  close(r.driver.factor, doubled.costMonthlyInr / r.costMonthlyInr);
  const weight = (s) => Math.abs(Math.log(s.factor));
  for (const s of r.sensitivity) assert.ok(weight(s) <= weight(r.sensitivity[0]) + 1e-12);
  assert.ok(r.sensitivity.some((s) => s.input === 'perServerQps' && s.factor < 1), 'faster servers lower the cost');
  assert.match(r.driver.text, /^doubling writesPerMonth \(100,000,000 → 200,000,000\) multiplies the monthly cost by 1\.9\d/);
});

test('inputs: per-day overrides, users, reads per write and defaults', () => {
  const users = E.compute({ dau: 1e6, writesPerUser: 2, readsPerUser: 20 });
  close(users.writeQps, 2e6 / 86400);
  close(users.readQps, 2e7 / 86400);
  const given = E.compute({ dau: 1e6, writesPerUser: 2, readsPerUser: 20, writesPerDay: 500, readsPerDay: 5000 });
  close(given.writeQps, 500 / 86400);
  close(given.readQps, 5000 / 86400);
  const perWrite = E.compute({ writesPerDay: 1000, readsPerWrite: 7 });
  close(perWrite.readsPerDay, 7000);
  assert.equal(E.compute({ writesPerDay: 1000 }).readQps, 0);
  const sizes = E.compute({ writesPerDay: 86400, readsPerDay: 86400, writeSize: 2000 });
  close(sizes.egressBps, 2000, 'readSize defaults to writeSize');
  close(E.compute({ writesPerDay: 86400, readsPerDay: 86400, writeSize: 2000, readSize: 100 }).egressBps, 100);
  assert.equal(E.compute({ readsPerDay: 1000 }).readWriteRatio, null);
  assert.deepEqual(E.defaults.peakFactor, 3);
  assert.ok(E.inputs.some((d) => d.name === 'writesPerMonth') && E.inputs.every((d) => typeof d.help === 'string'));
});

test('storage: growth, fractional retention and replication', () => {
  const g = E.compute({ writesPerDay: 1000, writeSize: 1000, indexOverhead: 0, replication: 1, growthPerYear: 0.5, retentionYears: 3 });
  const y1 = 1000 * 365 * 1000;
  close(g.storageByYear[0], y1);
  close(g.storageByYear[1], y1 + y1 * 1.5);
  close(g.storageByYear[2], y1 + y1 * 1.5 + y1 * 2.25);
  const q = E.compute({ writesPerDay: 1000, writeSize: 1000, indexOverhead: 0, replication: 2, retentionYears: 0.25 });
  assert.equal(q.storageByYear.length, 1);
  close(q.storageYear1, y1 * 2 * 0.25, 'three months kept');
  close(q.storageTotal, q.storageYear1);
  const h = E.compute({ writesPerDay: 1000, writeSize: 1000, indexOverhead: 0, replication: 1, retentionYears: 2.5 });
  assert.equal(h.storageByYear.length, 3);
  close(h.storageTotal, y1 * 2.5);
  assert.match(h.formulas.find((f) => f.name === 'storageTotal').formula, /after 2\.5 years/);
  assert.match(q.formulas.find((f) => f.name === 'storageTotal').formula, /after 3 months/);
});

test('cache rules and servers', () => {
  const base = { writesPerDay: 1000, readsPerDay: 1e6, writeSize: 100 };
  close(E.compute(base).cacheBytes, 1e6 * 100 * 0.2 * 1.5);
  close(E.compute({ ...base, cacheRule: 'items', cacheItems: 5000 }).cacheBytes, 5000 * 100 * 1.5);
  close(E.compute({ ...base, cacheRule: 'items', cacheItems: 5000, cacheItemSize: 40, cacheOverhead: 1 }).cacheBytes, 5000 * 40);
  assert.equal(E.compute({ ...base, cacheRule: 'none' }).cacheBytes, 0);
  assert.match(E.compute({ ...base, cacheRule: 'items' }).warnings[0], /cacheItems/);
  assert.equal(E.compute({ writesPerDay: 1 }).servers, 2, 'never fewer than minServers');
  assert.equal(E.compute({ writesPerDay: 1, minServers: 0 }).servers, 1);
  // 600 QPS at peak with 1,000 per server at 60%: exactly one server, not two (floating-point tolerance).
  assert.equal(E.compute({ writesPerDay: 600 * 86400 / 3, minServers: 0 }).servers, 1);
  assert.equal(E.compute({ writesPerDay: 601 * 86400 / 3, minServers: 0 }).servers, 2);
});

test('prices: the built-in copy equals prices-2026-12 in presets.yaml, and COURSE presets win', () => {
  assert.deepEqual({ ...E.builtinPrices }, preset('prices-2026-12').inputs.prices, 'update BUILTIN_PRICES in src/shared/estimator.js');
  const r = E.compute({ writesPerDay: 1000 });
  assert.match(r.pricesSource, /built-in/);
  const partial = E.compute({ writesPerDay: 1000, prices: { serverMonth: 1 } });
  assert.equal(partial.prices.serverMonth, 1);
  assert.equal(partial.prices.egressGb, E.builtinPrices.egressGb);
  assert.equal(partial.costBreakdown.servers, 2);
  globalThis.SD = { C: { presets: { 'prices-2026-12': { id: 'prices-2026-12', inputs: { prices: { serverMonth: 10, storageGbMonth: 1, egressGb: 1, cacheGbMonth: 1 } } } } } };
  try {
    const c = E.compute({ writesPerDay: 1000 });
    assert.equal(c.costBreakdown.servers, 20);
    assert.match(c.pricesSource, /COURSE\.presets/);
    assert.equal(E.fromPreset('prices-2026-12', { writesPerDay: 5 }).writesPerDay, 5);
  } finally { delete globalThis.SD; }
});

test('bad inputs fail with a message that names the input', () => {
  assert.throws(() => E.compute({}), /dau .*writesPerDay/);
  assert.throws(() => E.compute(null), /object of inputs/);
  assert.throws(() => E.compute({ dau: -1 }), /"dau" must be at least 0/);
  assert.throws(() => E.compute({ dau: 'many' }), /"dau" must be a number/);
  assert.throws(() => E.compute({ dau: 10, peakFactor: 0.5 }), /"peakFactor" must be at least 1/);
  assert.throws(() => E.compute({ dau: 10, cacheRule: 'lru' }), /"cacheRule" must be one of pareto, items, none/);
  assert.throws(() => E.compute({ dau: 10, prices: { serverMonth: -5 } }), /prices/);
  assert.equal(E.compute({ dau: '1000000', writesPerUser: '1' }).writesPerDay, 1e6, 'numeric strings are accepted');
  assert.match(E.compute({ dau: 10, peakfactor: 4 }).warnings[0], /"peakfactor" is not an estimator input/);
});

test('the factor-of-two check and output formatting', () => {
  assert.deepEqual(E.check(150, 100), { ok: true, ratio: 1.5, low: 50, high: 200 });
  assert.equal(E.check(201, 100).ok, false);
  assert.equal(E.check(49, 100).ok, false);
  assert.equal(E.check('abc', 100).ok, false);
  assert.equal(E.check(0, 0).ok, true);
  assert.equal(E.format('peakReadQps', 11574.07), '11.6K QPS');
  assert.equal(E.format('storageTotal', 11.8625e12), '11.9 TB');
  assert.equal(E.format('costMonthlyInr', 243220), '₹2.43 lakh');
  assert.equal(E.format('egressBps', 1929012), '1.93 MB/s (15.4 Mbit/s)');
  assert.equal(E.format('servers', 1670), '1,670 servers');
  assert.equal(E.value(E.compute({ writesPerDay: 86400 }), 'storageByYear[4]') > 0, true);
  assert.equal(typeof E.fmt.inr, 'function');
  assert.equal(E.fmt.inr(1.5e10), '₹1,500 crore');
});

test('every preset computes; sprint presets have a prompt and numeric asks; public figures are cited', () => {
  const ids = new Set();
  for (const p of PRESETS) {
    assert.ok(p.id && p.title && p.inputs, `preset ${p.id}`);
    assert.ok(!ids.has(p.id), `duplicate ${p.id}`);
    ids.add(p.id);
    if (p.id.startsWith('prices-')) continue;
    const r = E.compute(p.inputs);
    assert.deepEqual(r.warnings, [], p.id);
    for (const k of ['peakQps', 'storageTotal', 'servers', 'costMonthlyInr']) assert.ok(Number.isFinite(r[k]), `${p.id}.${k}`);
    if (p.source) assert.match(String(p.checked), /^\d{4}-\d{2}-\d{2}$/, `${p.id} cites a source, so it needs checked`);
  }
  const sprints = PRESETS.filter((p) => /^sprint-\d\d$/.test(p.id));
  assert.deepEqual(sprints.map((p) => p.id), Array.from({ length: 10 }, (_, i) => `sprint-${String(i + 1).padStart(2, '0')}`));
  for (const p of sprints) {
    assert.ok(typeof p.prompt === 'string' && p.prompt.length > 150 && !p.prompt.includes('\n\n'), `${p.id}: one paragraph`);
    assert.ok(Array.isArray(p.ask) && p.ask.length >= 1, p.id);
    const r = E.compute(p.inputs);
    for (const a of p.ask) assert.ok(Number.isFinite(E.value(r, a)), `${p.id}: ${a} is a number`);
  }
  for (const id of ['sangamlink', 'sangampaste', 'upi-2026-11', 'tatkal-10am', 'live-final-stream', 'chat-messages', 'photo-uploads',
    'ride-locations', 'food-orders', 'ad-clicks', 'notifications', 'prices-2026-12']) assert.ok(ids.has(id), id);
  close(E.compute(preset('tatkal-10am').inputs).peakWriteQps, 2500, 'Tatkal peak = 1.5 lakh bookings a minute');
  close(E.compute(preset('ad-clicks').inputs).peakWriteQps, 1e6);
  close(E.compute(preset('ride-locations').inputs).peakWriteQps, 5e5);
});

test('the validator path: SDEstimator works in the Node vm sandbox without the page', () => {
  const sh = loadShared(ROOT);
  assert.deepEqual(sh.errors.filter((e) => /estimator\.js|\/models\//.test(e.file)), [], 'the estimator and the models load as classic scripts');
  const r = sh.call('SDEstimator.compute', preset('sangamlink').inputs);
  assert.equal(r.servers, 20);
  assert.ok(r.formulas.length > 20);
  const names = sh.get('SDEstimator.inputs').map((d) => d.name);
  assert.ok(names.includes('dau') && names.includes('prices'));
});

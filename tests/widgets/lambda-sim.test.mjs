// Unit tests for the Lambda concurrency and cold-start simulator logic (src/widgets/lambda-sim.js): invariants of
// the documented scaling rules (concurrency never above the reserved or account limit, throttles only at a limit,
// provisioned concurrency removes cold starts up to its size, the 1,000-per-10-seconds scaling rate, the 10x RPS
// limit, Little's law in steady state, async retries) and every catalogue preset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../../src/widgets/lambda-sim.js');
const { CATALOG } = require('../../src/lib/widget-catalog.js');

const run = (id, over) => { const p = L.preset(id); return L.simulate(Object.assign(p.cfg, over || {})); };
const capOf = (r) => r.limits.cap;

test('every catalogue preset exists and runs without errors', () => {
  const ids = Object.keys(CATALOG['lambda-sim'].presets);
  assert.deepEqual(ids.slice().sort(), L.presets.slice().sort());
  for (const id of ids) {
    const r = run(id);
    assert.deepEqual(r.issues.filter((x) => x.level === 'error'), [], id);
    assert.equal(r.ticks.length, r.cfg.seconds * 10, id + ': 100 ms ticks');
    assert.equal(r.seconds.length, r.cfg.seconds, id);
    assert.ok(r.seconds.every((s) => typeof s.text === 'string' && s.text.length > 20), id + ' explains every second');
    assert.ok(r.totals.served > 0, id);
  }
});

test('concurrency never exceeds the reserved or account limit', () => {
  const configs = [run('default'), run('burst-cold-starts'), run('reserved-throttle'), run('provisioned'), run('snapstart'), run('littles-law'),
    run('burst-cold-starts', { accountLimit: 150 }), run('default', { arrival: { mode: 'constant', rate: 3000 }, durationMs: 1000 })];
  for (const r of configs) {
    for (const t of r.ticks) assert.ok(t.conc <= capOf(r), 'tick ' + t.t + ': ' + t.conc + ' > ' + capOf(r));
    assert.ok(r.totals.maxConc <= capOf(r));
  }
  const acct = run('default', { arrival: { mode: 'constant', rate: 3000 }, durationMs: 1000 });
  assert.equal(acct.totals.maxConc, 1000);
  assert.ok(acct.totals.throttledByCap > 0);
});

test('throttles happen above the cap: reserved concurrency of 20 serves about 100 requests a second', () => {
  const r = run('reserved-throttle');
  assert.equal(r.limits.cap, 20);
  assert.equal(r.limits.capKind, 'reserved');
  assert.ok(r.totals.throttled > 0);
  const steady = r.seconds.filter((s) => s.t >= 10);
  for (const s of steady) {
    assert.ok(Math.abs(s.warm + s.cold - 100) <= 2, 't=' + s.t + ' served ' + (s.warm + s.cold));
    assert.ok(Math.abs(s.throttled - 50) <= 2, 't=' + s.t + ' throttled ' + s.throttled);
  }
  // a second with throttles by the cap always has concurrency at the cap
  for (const s of r.seconds) if (s.byCap) assert.equal(s.maxConc, 20);
  // without the reservation nothing is throttled
  assert.equal(run('reserved-throttle', { reserved: null }).totals.throttled, 0);
});

test('provisioned concurrency removes cold starts up to its size', () => {
  const steady = run('default', { arrival: { mode: 'constant', rate: 200 }, provisioned: 50 }); // needs 40
  assert.equal(steady.totals.cold, 0);
  assert.equal(steady.totals.warm, steady.totals.warmProv);
  const r = run('provisioned');
  for (const s of r.seconds) if (s.cold) assert.equal(s.provBusyMax, 50, 't=' + s.t + ': a cold start while provisioned environments were idle');
  assert.ok(r.totals.cold > 0, 'beyond 50 the burst spills over to cold on-demand environments');
  assert.ok(r.totals.cold < run('burst-cold-starts').totals.cold);
  assert.ok(r.events.some((e) => e.kind === 'prov-full'));
});

test('Little\'s law: steady-state concurrency is arrival rate times duration (within 5%)', () => {
  const d = run('default');
  assert.ok(Math.abs(d.littles.simulated - 10) / 10 < 0.05, 'default ' + d.littles.simulated);
  assert.ok(Math.abs(d.littles.simulated - d.littles.formula) / d.littles.formula < 0.05);
  const l = run('littles-law');
  assert.equal(l.littles.from >= 40, true);
  assert.ok(Math.abs(l.littles.simulated - 60) / 60 < 0.05, 'littles-law ' + l.littles.simulated);
  const early = l.seconds.filter((s) => s.t >= 10 && s.t < 40);
  const avg = early.reduce((t, s) => t + s.avgConc, 0) / early.length;
  assert.ok(Math.abs(avg - 30) / 30 < 0.05, 'before the step ' + avg);
  const b = run('burst-cold-starts');
  assert.ok(Math.abs(b.littles.simulated - 80) / 80 < 0.05, 'burst ' + b.littles.simulated);
});

test('burst scaling rate: at most 1,000 new environments, refilled at 100 a second', () => {
  const r = L.simulate({ arrival: { mode: 'burst', rate: 0, peak: 5000, start: 5, length: 40 }, durationMs: 1000, initMs: 500, accountLimit: 20000, seconds: 50 });
  let cum = 0;
  for (const s of r.seconds) {
    cum += s.cold;
    const t = s.t + 1 - 5;
    if (t > 0) assert.ok(cum <= 1000 + 100 * t + 1, 'by ' + (s.t + 1) + ' s: ' + cum + ' new environments');
  }
  // once the bucket is empty, no 10-second window adds more than 1,000 (plus what the bucket held)
  for (let i = 10; i + 10 <= r.seconds.length; i += 1) {
    const w = r.seconds.slice(i, i + 10).reduce((t, s) => t + s.cold, 0);
    assert.ok(w <= 1000 + 2, 'window ' + i + ': ' + w);
  }
  assert.ok(r.totals.throttledByRate > 0);
  assert.ok(r.events.some((e) => e.kind === 'rate'));
  assert.ok(r.totals.maxConc < 5000 && r.totals.maxConc > 3000);
});

test('requests per second are limited to 10 x the concurrency limit', () => {
  const r = L.simulate({ arrival: { mode: 'constant', rate: 30000 }, durationMs: 20, initMs: 100, runtime: 'python', seconds: 20 });
  assert.ok(r.totals.throttledByRps > 0);
  assert.ok(r.totals.maxConc <= 1000);
  const late = r.seconds.filter((s) => s.t >= 5);
  for (const s of late) assert.ok(s.warm + s.cold <= 10000 + 200, 't=' + s.t + ' served ' + (s.warm + s.cold));
});

test('SnapStart shortens cold starts; it cannot be combined with provisioned concurrency or Node.js', () => {
  const plain = run('burst-cold-starts'), snap = run('snapstart');
  assert.equal(snap.limits.coldMs, 400);
  assert.ok(snap.totals.maxConc < plain.totals.maxConc, snap.totals.maxConc + ' vs ' + plain.totals.maxConc);
  const both = L.simulate(Object.assign(L.preset('snapstart').cfg, { provisioned: 20 }));
  assert.equal(both.cfg.provisioned, 0);
  assert.ok(both.issues.some((x) => /does not support provisioned/.test(x.text)));
  const node = L.simulate(Object.assign(L.preset('snapstart').cfg, { runtime: 'node' }));
  assert.equal(node.cfg.snapStart, false);
});

test('the words for each second name the restore, not Init, when SnapStart is on', () => {
  const snap = run('snapstart'), plain = run('burst-cold-starts');
  assert.ok(snap.seconds.some((s) => /busy for the SnapStart restore plus the handler/.test(s.text)));
  assert.ok(snap.seconds.every((s) => !/busy for Init/.test(s.text)));
  assert.ok(plain.seconds.some((s) => /busy for Init plus the handler/.test(s.text)));
});

test('async invocation: throttled events are retried with backoff instead of failing the caller', () => {
  const over = { arrival: { mode: 'burst', rate: 0, peak: 150, start: 2, length: 10 }, reserved: 20, seconds: 60 };
  const sync = L.simulate(Object.assign(L.preset('default').cfg, over));
  const asyn = L.simulate(Object.assign(L.preset('default').cfg, over, { invocation: 'async' }));
  assert.equal(sync.totals.retried, 0);
  assert.ok(asyn.totals.retried > 0);
  assert.ok(asyn.totals.served > sync.totals.served);
  assert.equal(asyn.totals.arrivals, sync.totals.arrivals);
  assert.ok(asyn.totals.served + asyn.totals.pendingAsync >= asyn.totals.arrivals - 1, 'no event is lost inside the window');
  for (const t of asyn.ticks) assert.ok(t.conc <= 20);
});

test('validation: reserved leaves 100 unreserved; provisioned cannot exceed reserved', () => {
  const a = L.simulate({ reserved: 950 });
  assert.equal(a.cfg.reserved, 900);
  assert.ok(a.issues.some((x) => x.level === 'error' && /100/.test(x.text)));
  const b = L.simulate({ reserved: 20, provisioned: 30 });
  assert.equal(b.cfg.provisioned, 20);
  assert.ok(b.issues.some((x) => x.level === 'error' && /cannot be more than reserved/.test(x.text)));
  const z = L.simulate({ reserved: 0, seconds: 10 });
  assert.equal(z.totals.served, 0);
  assert.equal(z.totals.throttled, z.totals.arrivals);
});

test('init estimate follows the vCPU share of memory; runs are deterministic', () => {
  assert.equal(L.initEstimate('java', 1769).ms, 1300);
  assert.ok(Math.abs(L.initEstimate('java', 1769).vcpu - 1) < 1e-9);
  assert.ok(L.initEstimate('java', 512).ms > L.initEstimate('java', 1024).ms);
  assert.equal(L.initEstimate('java', 3538).ms, 1300);
  assert.equal(JSON.stringify(run('burst-cold-starts')), JSON.stringify(run('burst-cold-starts')));
  const hourly = L.provisionedHourly(run('provisioned').cfg, { 'lambda.provisioned.gbsecond.x86': { usd: 0.000004 } });
  assert.ok(Math.abs(hourly.usd - 50 * 1 * 3600 * 0.000004) < 1e-9);
  assert.equal(L.provisionedHourly(run('default').cfg, {}), null);
});

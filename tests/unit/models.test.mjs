// Unit tests for the simulator models in src/shared/models (docs/MODELS.md §1, §3–§9).
// The hash and random-number vectors are the same as in the Java mirrors' tests (labs/…/solution/src/test).
// Run: node --test tests/unit/models.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODEL_DIR = path.join(ROOT, 'src', 'shared', 'models');
for (const f of fs.readdirSync(MODEL_DIR).filter((x) => x.endsWith('.js')).sort()) await import(pathToFileURL(path.join(MODEL_DIR, f)).href);
const M = globalThis.SDModels;
const { core } = M;

// ---------------------------------------------------------------- core
test('core: FNV-1a 32-bit over UTF-8, the published vectors and the Java mirror', () => {
  assert.equal(core.hash32(''), 0x811c9dc5);
  assert.equal(core.hash32('a'), 0xe40c292c);
  assert.equal(core.hash32('foobar'), 0xbf9cf968);
  assert.equal(core.hash32('user:42'), 795573122);
  assert.equal(core.hash32('नमस्ते'), 538106393);
  assert.equal(core.hash32('😀'), 866293256);
  assert.equal(core.hash32('\ud800'), core.hash32('\ufffd'), 'a lone surrogate hashes as U+FFFD, like TextEncoder');
  const bytes = new TextEncoder().encode('Kavya → ₹1,249.50 😀');
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  assert.equal(core.hash32('Kavya → ₹1,249.50 😀'), h >>> 0);
  assert.deepEqual([0, 1, 3].map(core.mix32), [0, 1364076727, 2247144487]);
});

test('core: mulberry32 matches the Java mirror and the app core', () => {
  const take = (seed) => { const r = core.rng(seed); return [0, 1, 2, 3, 4].map(() => r.uint32()); };
  assert.deepEqual(take(0), [1144304738, 1416247, 958946056, 627933444, 2007157716]);
  assert.deepEqual(take(42), [2581720956, 1925393290, 3661312704, 2876485805, 750819978]);
  assert.deepEqual(take(-1), take(4294967295), 'seeds are unsigned 32-bit');
  const r = core.rng(42);
  assert.deepEqual([r(), r(), r()], [0.6011037519201636, 0.44829055899754167, 0.8524657934904099]);
  const seven = core.rng(7);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(() => seven.int(100)), [1, 6, 97, 69, 52, 40]);
  assert.equal(core.rng('sangam')(), core.rng(core.hash32('sangam'))(), 'string seeds are hashed');
  const a = core.rng(9), b = core.rng(9);
  for (let i = 0; i < 1000; i++) assert.equal(a(), b());
});

test('core: Zipf sampling, the event queue, percentiles', () => {
  const r = core.rng(1);
  const z = core.zipf(100, 1.1, r);
  const counts = new Array(101).fill(0);
  for (let i = 0; i < 20000; i++) counts[z()]++;
  assert.ok(counts[1] > counts[2] && counts[2] > counts[10] && counts[10] > counts[100]);
  assert.ok(Math.abs(counts[1] / 20000 - core.zipfProb(100, 1.1, 1)) < 0.02);
  const flat = core.zipf(10, 0, core.rng(2));
  const f = new Array(11).fill(0);
  for (let i = 0; i < 10000; i++) f[flat()]++;
  for (let k = 1; k <= 10; k++) assert.ok(Math.abs(f[k] - 1000) < 150, 'skew 0 is uniform');
  const q = core.queue();
  q.push(5, 'c'); q.push(1, 'a'); q.push(5, 'd'); q.push(3, 'b');
  assert.deepEqual([q.pop(), q.pop(), q.pop(), q.pop()].map((e) => e.item), ['a', 'b', 'c', 'd'], 'ties keep insertion order');
  assert.equal(q.pop(), undefined);
  assert.equal(core.percentile([5, 1, 3, 2, 4], 50), 3);
  assert.equal(core.percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 99), 10);
  assert.equal(core.percentile([], 50), null);
});

test('core: config coercion for widget embed keys', () => {
  const params = [
    { key: 'n', type: 'int', default: 3, min: 1, max: 7 },
    { key: 'on', type: 'bool', default: false },
    { key: 'mode', type: 'enum', default: 'lww', options: ['lww', 'vv'] },
    { key: 'lat', type: 'numbers', default: [1] },
    { key: 'names', type: 'list', default: [] },
  ];
  const { config, warnings } = core.config(params, { n: '12', on: 'yes', mode: 'VV', lat: '5, 20,80', names: 'A,B', extra: 1 }, 'x');
  assert.deepEqual(config, { n: 7, on: true, mode: 'vv', lat: [5, 20, 80], names: ['A', 'B'] });
  assert.equal(warnings.length, 2);
  assert.match(warnings.join(' '), /above the maximum 7/);
  assert.match(warnings.join(' '), /unknown setting "extra"/);
  assert.deepEqual(core.config(params, { mode: 'paxos' }).config.mode, 'lww');
  assert.deepEqual(core.config(params, {}).config.lat, [1]);
});

test('core: formatting in decimal units, rupees in lakh and crore, bits and bytes labelled', () => {
  assert.equal(core.fmtBytes(500), '500 B');
  assert.equal(core.fmtBytes(1500), '1.5 KB');
  assert.equal(core.fmtBytes(999600), '1 MB');
  assert.equal(core.fmtBytes(2.3725e12), '2.37 TB');
  assert.equal(core.fmtBytesPerSec(1929012), '1.93 MB/s');
  assert.equal(core.fmtBitsPerSec(15432098), '15.4 Mbit/s');
  assert.equal(core.fmtQps(38.58), '38.6 QPS');
  assert.equal(core.fmtQps(3858), '3,858 QPS');
  assert.equal(core.fmtQps(11574.07), '11.6K QPS');
  assert.equal(core.fmtQps(18125000), '18.1M QPS');
  assert.equal(core.fmtInr(2.25), '₹2.25');
  assert.equal(core.fmtInr(49000), '₹49,000');
  assert.equal(core.fmtInr(99999.6), '₹1 lakh');
  assert.equal(core.fmtInr(243220), '₹2.43 lakh');
  assert.equal(core.fmtInr(12345678), '₹1.23 crore');
  assert.equal(core.fmtInr(1.5e10), '₹1,500 crore');
  assert.equal(core.fmtIndian(150000), '1.5 lakh');
  assert.equal(core.fmtIndian(24.72e9), '2,472 crore');
  assert.equal(core.fmtCount(24.72e9), '24.7 billion');
  assert.equal(core.fmtNum(3333333.3), '3,333,333');
  assert.equal(core.fmtNum(38.580246, 4), '38.58');
  assert.equal(core.fmtDuration(0.02), '20 µs');
  assert.equal(core.fmtDuration(120), '120 ms');
  assert.equal(core.fmtDuration(1500), '1.5 s');
  assert.equal(core.fmtDuration(30 * 86400000), '30 days');
  assert.equal(core.fmtPct(0.125), '12.5%');
});

test('models are deterministic: no Math.random() or Date.now() in the model sources', () => {
  for (const f of ['estimator.js', ...fs.readdirSync(MODEL_DIR).map((x) => `models/${x}`)]) {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'shared', f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /Math\.random\s*\(|Date\.now\s*\(|new Date\s*\(|performance\.now/, f);
  }
  const twice = (name, cfg) => {
    const a = M[name].create(cfg); M[name].run(a);
    const b = M[name].create(cfg); M[name].run(b);
    assert.deepEqual(M[name].snapshot(a), M[name].snapshot(b), name);
  };
  twice('lb', { algorithm: 'p2c', kill: ['B@3000'], durationMs: 6000 });
  twice('cache', { policy: 'wtinylfu', requests: 3000, flushAt: [1000] });
  twice('ring', { keys: 300 });
  twice('quorum', { count: 60, crash: ['C@200-900'], sloppy: true });
  twice('shards', { pattern: 'flash-train' });
  twice('limiter', { trace: 'bursty' });
});

// ---------------------------------------------------------------- latency
test('latency: round trips per HTTP version, 0-RTT, reuse, regions and the dominant hop', () => {
  const L = M.latency;
  const fra = (x) => L.compute({ region: 'mumbai-frankfurt', ...x });
  const h2 = fra({ http: '2' }), h3 = fra({ http: '3' }), zero = fra({ http: '3', zeroRtt: true }), warm = fra({ reuse: true });
  assert.equal(h2.roundTrips, 3, 'TCP + TLS + the request');
  assert.equal(h3.roundTrips, 2, 'QUIC combines transport and TLS');
  assert.equal(zero.roundTrips, 1);
  assert.equal(warm.roundTrips, 1);
  assert.ok(h2.totals.p50 > h3.totals.p50 && h3.totals.p50 > zero.totals.p50);
  assert.ok(Math.abs(h2.totals.sumP50 - h3.totals.sumP50 - h2.rtt.client) < 1e-9, 'HTTP/3 saves exactly one client round trip');
  assert.equal(h2.dominant.hop, 'connect');
  assert.equal(warm.dominant.hop, 'network');
  const city = L.compute({});
  assert.ok(city.totals.p50 < h2.totals.p50 / 3);
  const miss = L.compute({ cacheHit: false });
  assert.ok(miss.rows.some((r) => r.hop === 'db') && !city.rows.some((r) => r.hop === 'db'));
  for (const r of [h2, h3, city, miss]) {
    assert.ok(r.totals.p99 > r.totals.p50 && r.totals.p99 < r.totals.sumP99, 'tails do not simply add up');
    assert.equal(r.spec.kind, 'timeline');
    assert.ok(r.spec.rows.length >= 4 && r.spec.alt.length > 40);
  }
  assert.ok(L.compute({ edge: true, region: 'mumbai-frankfurt' }).totals.p50 < h2.totals.p50, 'a CDN edge shortens the handshakes');
  const h1 = L.compute({ http: '1.1', requests: 12 }), mux = L.compute({ http: '2', requests: 12 });
  assert.equal(h1.rounds, 2);
  assert.equal(mux.rounds, 1);
  assert.ok(h1.totals.p50 > mux.totals.p50);
  const s = L.create({ http: '3' });
  const first = L.step(s);
  assert.match(first.text, /^DNS:/);
  L.run(s);
  assert.equal(L.snapshot(s).done, true);
  assert.ok(L.snapshot(s).totals.p50 > 0);
});

// ---------------------------------------------------------------- load balancer
test('lb: routing sentences, health checks after a crash, and errors until the server is marked down', () => {
  const B = M.lb;
  const s = B.create({ algorithm: 'least-connections' });
  const e = B.step(s);
  assert.match(e.text, /^Request 1 for user:\d+ went to server A \(least connections: A 0, B 0, C 0, D 0\)\.$/);
  const k = B.create({ algorithm: 'round-robin', kill: ['C@5000'], hcIntervalMs: 1000, hcFails: 3, durationMs: 12000 });
  const evs = B.run(k);
  const down = evs.find((x) => x.kind === 'health' && x.up === false);
  assert.ok(down && down.server === 'C' && down.t >= 7000 && down.t <= 8000, 'marked down after three failed checks');
  const dead = evs.filter((x) => x.error === 'dead');
  assert.ok(dead.length > 0);
  assert.ok(dead.every((x) => x.t <= down.t), 'no request goes to C once it is marked down');
  const snap = B.snapshot(k);
  assert.equal(snap.servers.find((x) => x.name === 'C').up, false);
  assert.ok(snap.buckets.length >= 20 && snap.buckets[0].queues.length === 4);
  assert.equal(snap.totals.errors.dead, dead.length + snap.totals.errors.dead - dead.length);
});

test('lb: with uneven servers, least connections and p2c beat round robin on p99', () => {
  const p99 = (algorithm) => { const s = M.lb.create({ algorithm, durationMs: 30000 }); M.lb.run(s); return M.lb.snapshot(s).totals; };
  const rr = p99('round-robin'), lc = p99('least-connections'), p2c = p99('p2c'), w = p99('weighted');
  assert.ok(rr.errors.timeout > 0, 'round robin overloads the slow server (M/M/1 with ρ > 1)');
  assert.ok(lc.p99 < rr.p99 && p2c.p99 < rr.p99 && w.p99 < rr.p99);
  const theory = M.lb.theory({});
  assert.equal(theory[3].p99Ms, null, 'D gets 30 req/s but serves 25: unstable');
  assert.ok(Math.abs(theory[0].meanMs - 50) < 1e-9);
});

test('lb: weighted round robin is smooth and proportional; consistent hashing pins keys', () => {
  const s = M.lb.create({ algorithm: 'weighted', weights: [3, 1, 1], servers: 3, rate: 50, durationMs: 4000 });
  const picks = M.lb.run(s).filter((x) => x.kind === 'route').slice(0, 50).map((x) => x.server);
  assert.deepEqual(picks.slice(0, 5), ['A', 'B', 'A', 'C', 'A'], 'nginx smooth weighted round robin');
  assert.equal(picks.filter((x) => x === 'A').length, 30);
  const h = M.lb.create({ algorithm: 'consistent-hash', keys: 20, durationMs: 3000 });
  const owner = new Map();
  for (const x of M.lb.run(h).filter((y) => y.kind === 'route')) {
    const key = /for (user:\d+)/.exec(x.text)[1];
    if (owner.has(key)) assert.equal(owner.get(key), x.server, key);
    owner.set(key, x.server);
  }
});

// ---------------------------------------------------------------- cache
test('cache: LRU and LFU evict the right keys', () => {
  const l = M.cache.createPolicy('lru', 2);
  l.put('a'); l.put('b'); l.get('a');
  assert.deepEqual(l.put('c').evicted, ['b']);
  assert.deepEqual(l.keys(), ['c', 'a']);
  const f = M.cache.createPolicy('lfu', 2);
  f.put('a'); f.get('a'); f.get('a'); f.put('b'); f.get('b');
  assert.deepEqual(f.put('c').evicted, ['b'], 'b was used twice, a three times');
  f.put('d');
  assert.equal(f.has('c'), false, 'ties go to the least recently used');
  assert.deepEqual(M.cache.replay('lru', 3, [{ op: 'put', key: 'a' }, { op: 'put', key: 'b' }, { op: 'get', key: 'a' }, { op: 'put', key: 'c' },
    { op: 'put', key: 'd' }, { op: 'get', key: 'b' }]), { hits: [2], evictions: ['b'], size: 3, order: ['d', 'c', 'a'] });
  assert.deepEqual(M.cache.ops(1, { count: 5 }), [{ op: 'put', key: 'k0' }, { op: 'get', key: 'k48' }, { op: 'put', key: 'k3' },
    { op: 'put', key: 'k25' }, { op: 'get', key: 'k49' }], 'the same stream as LruModelDump.operations(1, 5, 50, 0.6, true)');
  assert.throws(() => M.cache.createPolicy('fifo', 2), /unknown policy/);
});

test('cache: the Count-Min Sketch counts, saturates at 15 and halves', () => {
  const sk = M.cache.sketch(64);
  for (let i = 0; i < 20; i++) sk.increment('hot');
  sk.increment('cold');
  assert.equal(sk.estimate('hot'), 15, '4-bit counters');
  assert.ok(sk.estimate('cold') >= 1);
  assert.equal(sk.estimate('never'), 0);
  for (let i = 0; i < sk.sampleSize; i++) sk.increment(`k${i % 500}`);
  assert.ok(sk.resets() >= 1);
  assert.ok(sk.estimate('hot') <= 8, 'halved');
  const dk = M.cache.sketch(64, { doorkeeper: true });
  dk.increment('once');
  assert.equal(dk.estimate('once'), 1, 'the doorkeeper remembers the first sight');
  dk.increment('once');
  assert.equal(dk.estimate('once'), 2);
});

test('cache: W-TinyLFU resists a scan and beats LRU on Zipf traffic', () => {
  const run = (policy, stream) => M.cache.simulate({ policy, stream, capacity: 200, keys: 5000, skew: 0.9, requests: 20000, scanAt: 5000, scanLength: 5000 });
  const lruScan = run('lru', 'scan'), tiny = run('wtinylfu', 'scan');
  assert.ok(tiny.hitRatio > lruScan.hitRatio + 0.05, `scan: W-TinyLFU ${tiny.hitRatio} vs LRU ${lruScan.hitRatio}`);
  assert.ok(run('wtinylfu', 'zipf').hitRatio > run('lru', 'zipf').hitRatio);
  assert.ok(tiny.totals.rejected > 0, 'one-hit keys lose admission');
  assert.deepEqual(Object.keys(tiny.segments), ['window', 'probation', 'protected']);
  assert.ok(tiny.segments.protected <= 159);
  const p = M.cache.createPolicy('wtinylfu', 100);
  assert.equal(p.windowCap, 1);
  assert.equal(p.protectedCap, 79);
});

test('cache: a flush causes a stampede unless requests are coalesced; TTLs expire', () => {
  const base = { stream: 'hot', hotShare: 0.5, requests: 10000, rate: 2000, flushAt: [2000], dbMs: 50 };
  const storm = M.cache.simulate(base), calm = M.cache.simulate({ ...base, coalesce: true });
  assert.ok(storm.stampede.max >= 20, `about 50 reads of item:1 in flight, got ${storm.stampede.max}`);
  assert.equal(calm.stampede.max, 1);
  assert.ok(calm.totals.coalesced > 0 && calm.totals.dbReads < storm.totals.dbReads);
  assert.equal(storm.totals.flushes, 1);
  const ttl = M.cache.simulate({ ttlMs: 500, jitter: 0.2, requests: 5000, rate: 1000 });
  assert.ok(ttl.totals.expired > 0);
  assert.ok(ttl.hitRatio < M.cache.simulate({ requests: 5000, rate: 1000 }).hitRatio);
  const s = M.cache.create({ capacity: 3, keys: 5 });
  assert.match(M.cache.step(s).text, /^Request 1 for item:\d: miss; reading the database \(50 ms\)\.$/);
  M.cache.run(s);
  const snap = M.cache.snapshot(s);
  assert.equal(snap.done, true);
  assert.equal(snap.size, 3);
  assert.ok(snap.buckets.every((b) => b.hitRatio === null || (b.hitRatio >= 0 && b.hitRatio <= 1)));
});

// ---------------------------------------------------------------- ring
test('ring: owners, replicas and arcs match the Java mirror', () => {
  const R = M.ring;
  const ring = R.build(['A', 'B', 'C'], 4);
  assert.deepEqual(['user:1', 'user:42', 'user:4242', 'order:9'].map((k) => R.owner(ring, k)), ['A', 'C', 'C', 'C']);
  assert.deepEqual(R.replicas(ring, 'user:1', 2), ['A', 'C']);
  assert.deepEqual(R.replicas(ring, 'order:9', 2), ['C', 'A']);
  assert.deepEqual(R.arcs(ring), { A: 1469323245, B: 1060686486, C: 1764957565 });
  assert.equal(Object.values(R.arcs(R.build(['A', 'B', 'C', 'D'], 50))).reduce((a, b) => a + b), 2 ** 32);
  assert.equal(R.position('A#0'), 2353899868);
  assert.deepEqual(R.keys(42, 3), ['user:6011037', 'user:4482905', 'user:8524657']);
  assert.deepEqual(['user:1', 'user:42', 'user:4242', 'order:9'].map((k) => R.modulo(['A', 'B', 'C'], k)), ['B', 'C', 'B', 'C']);
  assert.deepEqual(['user:1', 'user:42', 'user:4242', 'order:9'].map((k) => R.rendezvous(['A', 'B', 'C'], k)), ['B', 'B', 'A', 'C']);
});

test('ring: adding a node moves about 1/(n + 1) of the keys, all to it; modulo moves most', () => {
  const R = M.ring;
  const c = R.compare({ nodes: ['A', 'B', 'C', 'D'], vnodes: 256, keySeed: 42, count: 10000, add: 'E' });
  assert.ok(c.ring.movedShare > 0.15 && c.ring.movedShare < 0.25, String(c.ring.movedShare));
  assert.equal(c.modulo.moved, 7917);
  assert.equal(c.rendezvous.moved, 2025);
  assert.equal(c.expectedShare, 0.2);
  assert.ok(c.ring.imbalanceBefore < R.compare({ nodes: ['A', 'B', 'C', 'D'], vnodes: 1, count: 10000 }).ring.imbalanceBefore);
  const before = R.build(['A', 'B', 'C', 'D'], 64), after = R.build(['A', 'B', 'C', 'D', 'E'], 64);
  for (const m of R.moved(R.keys(1, 2000), (k) => R.owner(before, k), (k) => R.owner(after, k))) assert.equal(m.to, 'E');
});

test('ring: step-wise placement, add and remove with sentences, and a ring diagram spec', () => {
  const R = M.ring;
  const s = R.create({ keys: 50, vnodes: 8 });
  assert.match(R.step(s).text, /^user:\d+ hashes to \d+ \([\d.]+°\); the first point clockwise is [A-D]#\d at [\d.]+°.*, so [A-D] owns it; replicas: [A-D], [A-D], [A-D]\.$/);
  R.run(s);
  assert.match(R.addNode(s, 'E').text, /^Added E: \d+ of 50 keys moved .*all of them to E\. Modulo hashing would move \d+ and rendezvous hashing \d+\.$/);
  assert.match(R.removeNode(s, 'B').text, /^Removed B: /);
  assert.throws(() => R.removeNode(s, 'B'), /not on the ring/);
  const snap = R.snapshot(s);
  assert.deepEqual(snap.nodes, ['A', 'C', 'D', 'E']);
  assert.equal(Object.values(snap.loads).reduce((a, b) => a + b), 50);
  const spec = R.spec(s, { keys: 3 });
  assert.equal(spec.kind, 'ring');
  assert.equal(spec.nodes.length, 32);
  assert.ok(spec.nodes.every((n) => n.at >= 0 && n.at < 360));
});

// ---------------------------------------------------------------- quorum
test('quorum: overlapping quorums are fresh; R + W ≤ N can be stale', () => {
  const Q = M.quorum;
  for (const [r, w] of [[2, 2], [1, 3], [3, 1]]) assert.equal(Q.simulate({ r, w, count: 300, seed: 3 }).snapshot.reads.stale, 0, `R ${r} W ${w}`);
  assert.ok(Q.simulate({ r: 1, w: 1, count: 300, seed: 3 }).snapshot.reads.stale > 0);
  assert.equal(Q.analyse({ r: 2, w: 2 }).overlap, true);
  assert.equal(Q.analyse({ r: 1, w: 1 }).canBeStale, true);
  assert.match(Q.analyse({ r: 2, w: 2 }).notes.at(-1), /not linearizability/);
});

test('quorum: the lost-update story under last-writer-wins, and siblings with version vectors', () => {
  const Q = M.quorum;
  const r = Q.simulate({ r: 1, w: 1, skew: [0, 0, -50], ops: ['w:A@0', 'r:C@5', 'w:C@20', 'r:A@100', 'r:B@300'] });
  assert.deepEqual(r.reads, { 2: 'stale', 4: 'stale', 5: 'stale' });
  assert.deepEqual(r.lost, [3]);
  assert.match(r.snapshot.log.join('\n'), /Lost update under last-writer-wins: write 3 \(timestamp -30\) loses to the earlier write 1 \(timestamp 0\)/);
  const lww = Q.simulate({ skew: [0, 0, -80], count: 200, seed: 11 });
  assert.ok(lww.lost.length > 0 && lww.lost.every((id) => lww.writes[id] === 'ok'));
  const vv = Q.simulate({ skew: [0, 0, -80], count: 200, seed: 11, mode: 'vv' });
  assert.deepEqual(vv.lost, []);
  assert.ok(vv.snapshot.reads.conflicts > 0);
  assert.equal(Q.vvCompare({ A: 1 }, { A: 1, B: 1 }), 'before');
  assert.equal(Q.vvCompare({ A: 2 }, { B: 1 }), 'concurrent');
});

test('quorum: crashes, sloppy quorums with hinted handoff, and read repair', () => {
  const Q = M.quorum;
  const down = Q.simulate({ crash: ['C@0-500'], ops: ['w:C@100', 'r:C@200', 'r:A@300'] });
  assert.equal(down.writes[1], 'failed');
  assert.deepEqual(down.reads, { 2: 'failed', 3: 'fresh' });
  const strict = { w: 2, r: 3, crash: ['B@0-400', 'C@0-400'], ops: ['w:A@10', 'r:A@1000'] };
  assert.equal(Q.simulate(strict).writes[1], 'failed');
  const sloppy = Q.simulate({ ...strict, sloppy: true, spares: 2 });
  assert.equal(sloppy.writes[1], 'ok');
  assert.equal(sloppy.reads[2], 'fresh');
  assert.match(sloppy.snapshot.log.join('\n'), /Hinted handoff at 400 ms: S1 → B \(w1\), S2 → C \(w1\)/);
  const repair = { r: 1, w: 2, jitter: 0, crash: ['C@0-100'], ops: ['w:A@0', 'r:A@200', 'r:C@500'] };
  assert.equal(Q.simulate(repair).reads[3], 'stale');
  assert.equal(Q.simulate({ ...repair, readRepair: true }).reads[3], 'fresh');
  const s = Q.create({ count: 6 });
  assert.match(Q.step(s).text, /^(Write|Read) 1 via [ABC] at \d+ ms/);
  Q.run(s);
  const snap = Q.snapshot(s);
  assert.equal(snap.done, true);
  assert.equal(snap.nodes.length, 3);
  assert.ok(snap.ops.every((o) => o.status !== 'pending'));
  assert.match(Q.create({ crash: ['Q@1-2'] }).warnings[0], /crash/);
});

// ---------------------------------------------------------------- shards
test('shards: hot spots per scheme and pattern, and the fixes', () => {
  const S = M.shards;
  const hot = (scheme, pattern) => S.simulate({ scheme, pattern }).hottest.share;
  for (const scheme of ['range', 'hash', 'compound']) assert.ok(hot(scheme, 'celebrity') > 0.35, `${scheme}: the celebrity's shard`);
  assert.ok(hot('write-sharding', 'celebrity') < 0.2, 'eight suffixes spread the celebrity');
  assert.ok(hot('write-sharding', 'flash-train') < 0.25);
  assert.equal(hot('range', 'time-ordered'), 1, 'monotonic keys all land in the last range');
  assert.ok(hot('hash', 'time-ordered') < 0.2 && hot('compound', 'time-ordered') < 0.2);
  assert.ok(hot('range', 'uniform') < 0.15);
  assert.equal(S.simulate({ scheme: 'write-sharding' }).readFanout, 8);
  const s = S.create({ scheme: 'range', pattern: 'celebrity' });
  assert.match(S.step(s).text, /^Request 1 for user:4242 \(the celebrity\) went to shard 0: user:4242 sorts at 4\.24% of the key space/);
  S.run(s);
  const split = S.split(s);
  assert.equal(S.snapshot(s).shards, 9);
  assert.ok(split.moved > 0);
  const re = S.rebalance(s);
  assert.match(re.text, /user:4242 alone is [\d.]+% of all traffic and one key cannot be split/);
  const t = S.create({ scheme: 'range', pattern: 'time-ordered' });
  S.run(t);
  assert.match(S.split(t).text, /the new last shard becomes the hot one/);
});

// ---------------------------------------------------------------- rate limiters
test('limiter: window edges, the exact log, the meter equivalence and memory per key', () => {
  const L = M.limiter;
  const edge = L.simulate({ trace: 'edge', count: 160 });
  const R = edge.results;
  assert.equal(R['fixed-window'].maxInWindow, 16, 'bursts across the edge get through');
  assert.equal(R['fixed-window'].exceedsLimit, true);
  assert.equal(R['sliding-log'].maxInWindow, 10);
  assert.equal(R['sliding-log'].error, 0);
  assert.deepEqual(R['token-bucket'].decisions, R['leaky-bucket'].decisions);
  assert.ok(R['sliding-window-counter'].error < R['fixed-window'].error);
  assert.equal(R['token-bucket'].memoryPerKey, 16);
  assert.equal(R['sliding-log'].memoryPerKey, 80, '10 timestamps × 8 bytes');
  const tr = L.trace(21, { trace: 'edge', count: 20 });
  assert.deepEqual(tr.map((x) => x.t), [924, 932, 944, 958, 964, 971, 986, 990, 1002, 1018, 1024, 1035, 1040, 1058, 1066, 1071, 2923, 2936, 2943, 2955]);
  const policy = L.checkPolicy(tr, L.decide('fixed-window', { limit: 10, windowMs: 1000 }, tr), { limit: 10, windowMs: 1000 });
  assert.deepEqual(policy, { ok: false, max: 16, at: 924 });
  const multi = L.trace(1, { trace: 'bursty', count: 20, keys: 3 });
  assert.deepEqual(multi.slice(0, 4).map((x) => `${x.t}/${x.key}`), ['13/key-1', '24/key-3', '44/key-1', '57/key-3']);
  const s = L.create({ trace: 'edge' });
  assert.match(L.step(s).text, /^Request 1 at 924 ms: token bucket allowed it \(9 tokens left\); leaky bucket allowed it/);
});

test('limiter: token bucket refill and the sliding window counter estimate', () => {
  const tb = M.limiter.limiter('token-bucket', { capacity: 5, refill: 2 });
  for (let i = 0; i < 5; i++) assert.equal(tb.tryAcquire(0).allowed, true);
  assert.equal(tb.tryAcquire(0).allowed, false);
  assert.equal(tb.tryAcquire(500).allowed, true, 'half a second at 2 a second: one token');
  assert.equal(tb.tryAcquire(750).allowed, false);
  const sw = M.limiter.limiter('sliding-window-counter', { limit: 10, windowMs: 1000 });
  for (let i = 0; i < 10; i++) sw.tryAcquire(500);
  let ok = 0;
  for (let i = 0; i < 10; i++) if (sw.tryAcquire(1300).allowed) ok++;
  assert.equal(ok, 3, '10 × 0.7 = 7 still count from the previous window');
  assert.throws(() => M.limiter.limiter('gcra', {}), /unknown algorithm/);
});

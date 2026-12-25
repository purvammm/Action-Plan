// SDModels.cache: cache simulation, "Real algorithms on seeded streams" (docs/MODELS.md §5 and §11).
// Policies are the real algorithms: LRU (hash map + doubly linked list), LFU (O(1) frequency buckets, ties
// broken by recency) and W-TinyLFU (a 1% window LRU, a Count-Min Sketch of 4-bit counters with periodic halving
// and an optional doorkeeper, and a segmented LRU main area split 20/80). The simulation is cache-aside with
// TTLs: a miss reads the database (dbMs) and then fills the cache; concurrent misses for one key each read the
// database (a stampede) unless request coalescing (single-flight) is on. The LRU policy is checked against
// example.sangam.lru.LruCache (labs/mc/01-lru-cache/solution) by tools/compare-models.mjs.
(function (root) {
  'use strict';

  function core() { return root.SDModels.core; }

  // ---------------------------------------------------------------- doubly linked list (head = most recent)
  class List {
    constructor() { this.head = null; this.tail = null; this.size = 0; }
    pushHead(node) {
      node.prev = null; node.next = this.head;
      if (this.head) this.head.prev = node; else this.tail = node;
      this.head = node; this.size++;
      node.list = this;
      return node;
    }
    remove(node) {
      if (node.prev) node.prev.next = node.next; else this.head = node.next;
      if (node.next) node.next.prev = node.prev; else this.tail = node.prev;
      node.prev = node.next = null; node.list = null; this.size--;
      return node;
    }
    moveToHead(node) { this.remove(node); this.pushHead(node); }
    popTail() { return this.tail ? this.remove(this.tail) : null; }
    *keys() { for (let n = this.head; n; n = n.next) yield n.key; }
  }

  // ---------------------------------------------------------------- LRU
  /** LRU: a Map from key to list node; get and put move the key to the head; eviction takes the tail. */
  function lru(capacity) {
    const map = new Map();
    const list = new List();
    return {
      name: 'lru', capacity,
      has: (k) => map.has(k),
      get(k) {
        const n = map.get(k);
        if (!n) return false;
        list.moveToHead(n);
        return true;
      },
      put(k) {
        const n = map.get(k);
        if (n) { list.moveToHead(n); return { evicted: [], admitted: true }; }
        map.set(k, list.pushHead({ key: k }));
        const evicted = [];
        while (map.size > capacity) { const t = list.popTail(); map.delete(t.key); evicted.push(t.key); }
        return { evicted, admitted: true, why: evicted.length ? `evicted ${evicted.join(', ')}, the least recently used` : '' };
      },
      remove(k) { const n = map.get(k); if (!n) return false; list.remove(n); map.delete(k); return true; },
      size: () => map.size,
      keys: () => [...list.keys()],
      position(k) { let i = 1; for (const x of list.keys()) { if (x === k) return i; i++; } return 0; },
      clear() { map.clear(); list.head = list.tail = null; list.size = 0; },
      segments: () => ({ lru: map.size }),
    };
  }

  // ---------------------------------------------------------------- LFU
  /** LFU with O(1) operations: frequency buckets of recency lists; evicts the least recently used key of the lowest frequency. */
  function lfu(capacity) {
    const map = new Map();          // key → { key, freq }
    const buckets = new Map();      // freq → List
    let minFreq = 0;
    const bucket = (f) => { let b = buckets.get(f); if (!b) { b = new List(); buckets.set(f, b); } return b; };
    function touch(n) {
      const b = buckets.get(n.freq);
      b.remove(n);
      if (!b.size) { buckets.delete(n.freq); if (minFreq === n.freq) minFreq = n.freq + 1; }
      n.freq++;
      bucket(n.freq).pushHead(n);
    }
    return {
      name: 'lfu', capacity,
      has: (k) => map.has(k),
      get(k) { const n = map.get(k); if (!n) return false; touch(n); return true; },
      put(k) {
        const n = map.get(k);
        if (n) { touch(n); return { evicted: [], admitted: true }; }
        const evicted = [];
        let why = '';
        if (map.size >= capacity) {
          const b = buckets.get(minFreq);
          const victim = b.popTail();
          if (!b.size) buckets.delete(minFreq);
          map.delete(victim.key);
          evicted.push(victim.key);
          why = `evicted ${victim.key} (used ${victim.freq} time${victim.freq === 1 ? '' : 's'}, the least frequently used)`;
        }
        const node = { key: k, freq: 1 };
        map.set(k, node);
        bucket(1).pushHead(node);
        minFreq = 1;
        return { evicted, admitted: true, why };
      },
      remove(k) {
        const n = map.get(k);
        if (!n) return false;
        const b = buckets.get(n.freq);
        b.remove(n);
        if (!b.size) buckets.delete(n.freq);
        map.delete(k);
        if (!map.size) minFreq = 0;
        else if (!buckets.has(minFreq)) minFreq = Math.min(...buckets.keys());
        return true;
      },
      size: () => map.size,
      frequency: (k) => (map.get(k) ? map.get(k).freq : 0),
      keys() { return [...buckets.keys()].sort((a, b) => b - a).flatMap((f) => [...buckets.get(f).keys()]); },
      position(k) { return this.keys().indexOf(k) + 1; },
      clear() { map.clear(); buckets.clear(); minFreq = 0; },
      segments: () => ({ lfu: map.size }),
    };
  }

  // ---------------------------------------------------------------- W-TinyLFU
  const nextPow2 = (x) => { let p = 1; while (p < x) p *= 2; return p; };
  const ROW_SEEDS = [0x97cb3127, 0x0b0b0b0b, 0x2545f491, 0x9e3779b9];

  /**
   * Count-Min Sketch with 4 rows of 4-bit counters (0–15). increment(k) adds one to the key's counter in each
   * row; estimate(k) is the minimum of the four. After sampleSize increments every counter is halved (aging),
   * so old popularity fades. With a doorkeeper (a Bloom filter cleared at each halving), a key's first
   * appearance only sets its doorkeeper bits; estimates add one when the doorkeeper has seen the key.
   */
  function sketch(capacity, { doorkeeper = false, sampleFactor = 10 } = {}) {
    const c = core();
    const width = nextPow2(Math.max(16, capacity));
    const rows = ROW_SEEDS.map(() => new Uint8Array(width));
    const sampleSize = Math.max(16, sampleFactor * capacity);
    const dkBits = doorkeeper ? nextPow2(Math.max(64, 8 * capacity)) : 0;
    const dk = doorkeeper ? new Uint8Array(dkBits) : null;
    let additions = 0;
    let resets = 0;
    const index = (h, i) => c.mix32((h + ROW_SEEDS[i]) | 0) & (width - 1);
    const dkIndex = (h, i) => c.mix32((h ^ ROW_SEEDS[(i + 2) % 4]) + i) & (dkBits - 1);
    const dkHas = (h) => dk[dkIndex(h, 0)] && dk[dkIndex(h, 1)] && dk[dkIndex(h, 2)];
    const dkAdd = (h) => { dk[dkIndex(h, 0)] = 1; dk[dkIndex(h, 1)] = 1; dk[dkIndex(h, 2)] = 1; };
    function estimateHash(h) {
      let m = 15;
      for (let i = 0; i < rows.length; i++) m = Math.min(m, rows[i][index(h, i)]);
      return m + (dk && dkHas(h) ? 1 : 0);
    }
    return {
      width, sampleSize,
      increment(k) {
        const h = c.hash32(k);
        if (dk && !dkHas(h)) dkAdd(h);
        else for (let i = 0; i < rows.length; i++) { const j = index(h, i); if (rows[i][j] < 15) rows[i][j]++; }
        if (++additions >= sampleSize) {
          for (const r of rows) for (let j = 0; j < r.length; j++) r[j] >>= 1;
          if (dk) dk.fill(0);
          additions = Math.floor(additions / 2);
          resets++;
        }
      },
      estimate: (k) => estimateHash(c.hash32(k)),
      resets: () => resets,
    };
  }

  /**
   * W-TinyLFU (as in Caffeine, simplified): new keys enter a window LRU (1% of the capacity); when the window
   * overflows, its oldest key is a candidate for the main area, a segmented LRU (20% probation, 80% protected).
   * The candidate is admitted only if the sketch says it is used more often than the main area's victim
   * (the oldest key in probation). Hits in probation promote a key to protected; protected overflow demotes
   * its oldest key back to probation. Simplifications: the window stays at 1% (Caffeine adapts it with a hill
   * climber) and there is no random admission of warm candidates (Caffeine's defence against hash flooding).
   */
  function wtinylfu(capacity, opts = {}) {
    const windowCap = Math.max(1, Math.round(capacity * 0.01));
    const mainCap = Math.max(1, capacity - windowCap);
    const protectedCap = Math.max(0, Math.floor(mainCap * 0.8));
    const map = new Map();   // key → node { key, seg }
    const win = new List(), prob = new List(), prot = new List();
    const freq = sketch(capacity, opts);
    const mainSize = () => prob.size + prot.size;
    function demoteOverflow() {
      while (prot.size > protectedCap) { const n = prot.popTail(); n.seg = 'probation'; prob.pushHead(n); }
    }
    function access(n) {
      if (n.seg === 'window') win.moveToHead(n);
      else if (n.seg === 'probation') { prob.remove(n); n.seg = 'protected'; prot.pushHead(n); demoteOverflow(); }
      else prot.moveToHead(n);
    }
    return {
      name: 'wtinylfu', capacity, windowCap, mainCap, protectedCap, sketch: freq,
      has: (k) => map.has(k),
      /** Records the access in the sketch (hit or miss), then promotes the key if it is cached. */
      get(k) {
        freq.increment(k);
        const n = map.get(k);
        if (!n) return false;
        access(n);
        return true;
      },
      put(k) {
        const n0 = map.get(k);
        if (n0) { access(n0); return { evicted: [], admitted: true }; }
        const node = { key: k, seg: 'window' };
        map.set(k, node);
        win.pushHead(node);
        if (win.size <= windowCap) return { evicted: [], admitted: true, why: 'entered the window' };
        const cand = win.popTail();
        if (mainSize() < mainCap) { cand.seg = 'probation'; prob.pushHead(cand); return { evicted: [], admitted: true, why: `${cand.key} moved from the window into probation (space free)` }; }
        const victimNode = prob.tail || prot.tail;
        const fc = freq.estimate(cand.key), fv = freq.estimate(victimNode.key);
        if (fc > fv) {
          victimNode.list.remove(victimNode);
          map.delete(victimNode.key);
          cand.seg = 'probation';
          prob.pushHead(cand);
          return { evicted: [victimNode.key], admitted: true, candidate: cand.key, victim: victimNode.key, fc, fv,
            why: `${cand.key} left the window and won admission over ${victimNode.key} (estimated frequency ${fc} vs ${fv}), so ${victimNode.key} was evicted` };
        }
        map.delete(cand.key);
        return { evicted: [cand.key], admitted: true, dropped: cand.key, candidate: cand.key, victim: victimNode.key, fc, fv,
          why: `${cand.key} left the window but lost admission to ${victimNode.key} (estimated frequency ${fc} vs ${fv}), so ${cand.key} was dropped` };
      },
      remove(k) { const n = map.get(k); if (!n) return false; n.list.remove(n); map.delete(k); return true; },
      size: () => map.size,
      keys: () => [...win.keys(), ...prot.keys(), ...prob.keys()],
      segmentOf: (k) => (map.get(k) ? map.get(k).seg : null),
      position(k) { return this.keys().indexOf(k) + 1; },
      clear() { map.clear(); for (const l of [win, prob, prot]) { l.head = l.tail = null; l.size = 0; } },
      segments: () => ({ window: win.size, probation: prob.size, protected: prot.size }),
    };
  }

  const POLICIES = { lru, lfu, wtinylfu };
  /**
   * createPolicy(name, capacity, { doorkeeper }) → { get(k) → hit, put(k) → { evicted, admitted, dropped?, why },
   * has, remove, size, keys (most valuable first), position, clear, segments }.
   */
  function createPolicy(name, capacity, opts) {
    const f = POLICIES[name];
    if (!f) throw new Error(`cache: unknown policy "${name}" (use ${Object.keys(POLICIES).join(', ')})`);
    if (!(capacity >= 1)) throw new Error('cache: capacity must be at least 1');
    return f(Math.floor(capacity), opts || {});
  }

  /**
   * replay(policy, capacity, ops) runs operations [{ op: 'get' | 'put', key }] through a policy and returns
   * { hits: [index of each get that hit], evictions: [keys in eviction order] }: the shape the Java LruModelDump prints.
   */
  function replay(name, capacity, ops, opts) {
    const p = createPolicy(name, capacity, opts);
    const hits = [];
    const evictions = [];
    ops.forEach((o, i) => {
      if (o.op === 'get') { if (p.get(o.key)) hits.push(i); }
      else evictions.push(...p.put(o.key).evicted);
    });
    return { hits, evictions, size: p.size(), order: p.keys() };
  }

  /**
   * The seeded operation stream that example.sangam.lru.LruModelDump replays (identical in Java):
   * for each of `count` operations, u = rand() decides get (u < getShare) or put, then the key is
   * k<floor(v × keys)> (uniform) or k<floor(v × v × keys)> (skewed towards small numbers), v = rand().
   */
  function ops(seed, { count = 1000, keys = 50, getShare = 0.6, skewed = true } = {}) {
    const r = core().rng(seed);
    const out = [];
    for (let i = 0; i < count; i++) {
      const op = r() < getShare ? 'get' : 'put';
      const v = r();
      const idx = Math.floor(skewed ? v * v * keys : v * keys);
      out.push({ op, key: `k${idx}` });
    }
    return out;
  }

  // ---------------------------------------------------------------- simulation
  const PARAMS = [
    { key: 'policy', type: 'enum', default: 'lru', options: Object.keys(POLICIES), help: 'eviction policy' },
    { key: 'capacity', type: 'int', default: 100, min: 1, max: 100000, help: 'items the cache holds' },
    { key: 'keys', type: 'int', default: 10000, min: 1, max: 1000000, help: 'distinct keys in the stream (item:1 … item:N)' },
    { key: 'stream', type: 'enum', default: 'zipf', options: ['uniform', 'zipf', 'hot', 'scan'], help: 'key stream: uniform, zipf (skew), hot (one key takes hotShare), scan (zipf plus a one-off sequential scan)' },
    { key: 'skew', type: 'number', default: 1, min: 0, max: 3, help: 'Zipf exponent for zipf and scan streams' },
    { key: 'hotShare', type: 'number', default: 0.3, min: 0, max: 1, help: 'share of requests for item:1 in the hot stream' },
    { key: 'scanAt', type: 'int', default: 3000, min: 0, help: 'request number where the scan starts (scan stream)' },
    { key: 'scanLength', type: 'int', default: 2000, min: 1, help: 'distinct keys the scan touches once each' },
    { key: 'scanShare', type: 'number', default: 0.5, min: 0, max: 1, help: 'share of requests during the scan that belong to it' },
    { key: 'requests', type: 'int', default: 10000, min: 1, max: 2000000, help: 'requests to simulate' },
    { key: 'rate', type: 'number', default: 1000, min: 1, max: 1000000, help: 'requests per second (Poisson arrivals)' },
    { key: 'ttlMs', type: 'number', default: 0, min: 0, help: 'time to live of a cached item (0 = no expiry)' },
    { key: 'jitter', type: 'number', default: 0, min: 0, max: 1, help: 'TTL jitter: each TTL is ttlMs × (1 + jitter × u), u uniform in [0, 1)' },
    { key: 'dbMs', type: 'number', default: 50, min: 0, max: 10000, help: 'time one database read takes (fixed)' },
    { key: 'coalesce', type: 'bool', default: false, help: 'request coalescing (single-flight): concurrent misses for one key share one database read' },
    { key: 'doorkeeper', type: 'bool', default: false, help: 'W-TinyLFU only: put a doorkeeper Bloom filter in front of the sketch' },
    { key: 'flushAt', type: 'numbers', default: [], help: 'times (ms) at which the cache is emptied, for example 5000' },
    { key: 'bucketMs', type: 'number', default: 250, min: 10, help: 'width of one time-series bucket (ms)' },
    { key: 'seed', type: 'int', default: 3, help: 'random seed of the stream and arrival times' },
    { key: 'logLimit', type: 'int', default: 300, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];

  function keyStream(cfg, rand) {
    const c = core();
    const z = c.zipf(cfg.keys, cfg.skew, rand);
    let scanNext = 1;
    return function next(i) {
      switch (cfg.stream) {
        case 'uniform': return `item:${1 + rand.int(cfg.keys)}`;
        case 'hot': return rand() < cfg.hotShare ? 'item:1' : `item:${2 + rand.int(Math.max(1, cfg.keys - 1))}`;
        case 'scan':
          if (i >= cfg.scanAt && scanNext <= cfg.scanLength && rand() < cfg.scanShare) return `scan:${scanNext++}`;
          return `item:${z()}`;
        default: return `item:${z()}`;
      }
    };
  }

  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'cache');
    const rand = c.rng(cfg.seed);
    const state = {
      model: 'cache', config: cfg, warnings, t: 0, done: false, rand,
      policy: createPolicy(cfg.policy, cfg.capacity, { doorkeeper: cfg.doorkeeper }),
      nextKey: keyStream(cfg, rand), q: c.queue(), issued: 0,
      expires: new Map(), inflight: new Map(), waiting: new Map(),
      totals: { requests: 0, hits: 0, misses: 0, coalesced: 0, dbReads: 0, evictions: 0, rejected: 0, expired: 0, flushes: 0 },
      stampede: { max: 0, key: null, at: null }, dbInflight: 0,
      bucket: null, buckets: [], log: [], logCount: 0,
    };
    state.bucket = newBucket(cfg, 0);
    state.q.push(0, { type: 'tick' });
    state.q.push(rand.exp(1000 / cfg.rate), { type: 'request' });
    for (const t of cfg.flushAt) state.q.push(t, { type: 'flush' });
    return state;
  }

  const newBucket = (cfg, t0) => ({ t0, t1: t0 + cfg.bucketMs, requests: 0, hits: 0, dbReads: 0, evictions: 0, stampede: 0 });

  function say(state, t, kind, text, extra) {
    const ev = Object.assign({ t, kind, text }, extra || {});
    state.log.push(ev);
    state.logCount++;
    const lim = state.config.logLimit;
    if (state.log.length > lim * 2) state.log.splice(0, state.log.length - lim);
    return ev;
  }

  function handle(state, ev) {
    const c = core();
    const cfg = state.config;
    const t = ev.t;
    const item = ev.item;
    state.t = t;
    const T = state.totals;
    const B = state.bucket;
    switch (item.type) {
      case 'tick': {
        if (t > 0) closeBucket(state);
        if (state.issued < cfg.requests || state.dbInflight) state.q.push(t + cfg.bucketMs, { type: 'tick' });
        return null;
      }
      case 'flush': {
        const n = state.policy.size();
        state.policy.clear();
        state.expires.clear();
        T.flushes++;
        return say(state, t, 'flush', `Cache flushed at ${c.fmtDuration(t)}: ${n} items gone, so the next requests for hot keys all miss${cfg.coalesce ? ' (coalescing keeps it to one database read per key)' : ' and each one reads the database'}.`);
      }
      case 'request': {
        const i = state.issued++;
        if (state.issued < cfg.requests) state.q.push(t + state.rand.exp(1000 / cfg.rate), { type: 'request' });
        const key = state.nextKey(i);
        const n = i + 1;
        T.requests++; B.requests++;
        const exp = state.expires.get(key);
        let expiredNote = '';
        if (exp != null && exp <= t && state.policy.has(key)) {
          state.policy.remove(key);
          state.expires.delete(key);
          T.expired++;
          expiredNote = ' (its TTL had expired)';
        }
        if (state.policy.get(key)) {
          T.hits++; B.hits++;
          return say(state, t, 'hit', `Request ${n} for ${key}: hit${state.policy.name === 'lru' ? '; it moves to the front of the LRU list' : state.policy.name === 'wtinylfu' ? ` in ${state.policy.segmentOf(key)}` : ` (used ${state.policy.frequency(key)} times)`}.`, { key, hit: true });
        }
        T.misses++;
        const busy = state.inflight.get(key) || 0;
        if (cfg.coalesce && busy > 0) {
          T.coalesced++;
          state.waiting.set(key, (state.waiting.get(key) || 0) + 1);
          return say(state, t, 'miss', `Request ${n} for ${key}: miss${expiredNote}; a database read for it is already in flight, so the request waits for that one (coalesced).`, { key, hit: false, coalesced: true });
        }
        state.inflight.set(key, busy + 1);
        state.dbInflight++;
        T.dbReads++; B.dbReads++;
        if (busy + 1 > state.stampede.max) state.stampede = { max: busy + 1, key, at: t };
        B.stampede = Math.max(B.stampede, busy + 1);
        state.q.push(t + cfg.dbMs, { type: 'fill', key });
        return say(state, t, 'miss', `Request ${n} for ${key}: miss${expiredNote}; reading the database (${c.fmtDuration(cfg.dbMs)})${busy ? `: ${busy + 1} reads of ${key} are now in flight at once (stampede)` : ''}.`, { key, hit: false, dbReads: busy + 1 });
      }
      case 'fill': {
        const key = item.key;
        const busy = state.inflight.get(key) - 1;
        if (busy > 0) state.inflight.set(key, busy); else state.inflight.delete(key);
        state.dbInflight--;
        const waited = state.waiting.get(key) || 0;
        if (busy === 0) state.waiting.delete(key);
        const r = state.policy.put(key);
        if (cfg.ttlMs > 0) state.expires.set(key, t + cfg.ttlMs * (1 + cfg.jitter * state.rand()));
        for (const k of r.evicted) state.expires.delete(k);
        const evicted = r.evicted;
        T.evictions += evicted.length; B.evictions += evicted.length;
        if (r.dropped) T.rejected++;
        const extra = r.why ? `; ${r.why}` : '';
        return say(state, t, 'fill', `Database answered for ${key}${waited ? ` (and ${waited} waiting request${waited === 1 ? '' : 's'})` : ''}; the cache stores it${cfg.ttlMs > 0 ? ` with a TTL of about ${c.fmtDuration(cfg.ttlMs)}` : ''}${extra}.`, { key, evicted });
      }
      default: return null;
    }
  }

  function closeBucket(state) {
    const b = state.bucket;
    const sec = (b.t1 - b.t0) / 1000;
    state.buckets.push({ t: b.t1, requests: b.requests, hits: b.hits, hitRatio: b.requests ? b.hits / b.requests : null,
      dbReads: b.dbReads, dbQps: b.dbReads / sec, evictions: b.evictions, stampede: b.stampede, size: state.policy.size() });
    state.bucket = newBucket(state.config, b.t1);
  }

  function step(state) {
    for (;;) {
      if (state.done) return null;
      const next = state.q.pop();
      if (!next) { finish(state); return null; }
      const ev = handle(state, next);
      if (ev) return ev;
    }
  }

  function run(state, untilMs) {
    const out = [];
    while (!state.done) {
      const next = state.q.peek();
      if (!next) { finish(state); break; }
      if (untilMs != null && next.t > untilMs) { state.t = Math.max(state.t, untilMs); break; }
      const ev = handle(state, state.q.pop());
      if (ev) out.push(ev);
    }
    return out;
  }

  function finish(state) {
    if (state.done) return;
    if (state.bucket.requests || state.bucket.dbReads) closeBucket(state);
    state.done = true;
  }

  /** Empties the cache now (or at time t) to provoke a stampede. */
  function flush(state, t) { state.q.push(t == null ? state.t : t, { type: 'flush' }); }

  function snapshot(state, { contents = 60 } = {}) {
    const T = state.totals;
    const p = state.policy;
    const last = state.buckets[state.buckets.length - 1] || null;
    const keys = p.keys().slice(0, contents);
    return {
      model: 'cache', t: state.t, done: state.done, policy: p.name, capacity: p.capacity, size: p.size(),
      hitRatio: T.requests ? T.hits / T.requests : null,
      recent: last ? { hitRatio: last.hitRatio, dbQps: last.dbQps, stampede: last.stampede } : null,
      totals: { ...T }, stampede: { ...state.stampede }, dbInflight: state.dbInflight,
      segments: p.segments(),
      contents: keys.map((k) => ({ key: k, segment: p.segmentOf ? p.segmentOf(k) : p.name, frequency: p.frequency ? p.frequency(k) : p.sketch ? p.sketch.estimate(k) : null })),
      buckets: state.buckets.slice(),
      log: state.log.slice(-50).map((e) => e.text),
    };
  }

  /** Runs a whole config and returns its final snapshot (handy for comparisons and tests). */
  function simulate(config) { const s = create(config); run(s); return snapshot(s); }

  const api = { version: 1, params: PARAMS, policies: Object.keys(POLICIES), createPolicy, replay, ops, sketch, create, step, run, snapshot, flush, simulate };
  root.SDModels = Object.assign(root.SDModels || {}, { cache: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

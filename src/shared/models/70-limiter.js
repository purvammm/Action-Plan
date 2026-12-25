// SDModels.limiter: rate limiters, "Real algorithms" (docs/MODELS.md §9 and §11), mirrored exactly by
// labs/mc/02-rate-limiter/solution (example.sangam.ratelimit; tools/compare-models.mjs compares the decisions
// on the same seeded traces). Timestamps are integer milliseconds from the start of the trace (t ≥ 0).
//
// - token-bucket: starts full (capacity tokens); before each request it adds elapsed × refill / 1000 tokens (up to
//   capacity); a request takes one token or is rejected.
// - leaky-bucket (a meter): a level that drains at leak per second; a request is allowed if level + 1 ≤ capacity,
//   and then adds 1. As a meter it makes the same decisions as a token bucket with the same numbers.
// - fixed-window: a counter per window [k × window, (k + 1) × window); at most `limit` requests in each.
// - sliding-log: the timestamps of allowed requests in the last window (now − window, now]; exact.
// - sliding-window-counter: counters for the current and the previous fixed window; the estimate is
//   previous × (window − elapsed) / window + current, compared in integers: previous × (window − elapsed) +
//   current × window < limit × window.
// Rejected requests do not count against any limit. The buckets compare with a tolerance of 1e-9 (EPS), so a token
// that is due exactly now counts despite floating-point drift (0.1 + 0.2 is not exactly 0.3); the Java mirror does
// the same, and with it the meter and the token bucket decide alike.
(function (root) {
  'use strict';

  const ALGORITHMS = ['token-bucket', 'leaky-bucket', 'fixed-window', 'sliding-log', 'sliding-window-counter'];
  const NAMES = { 'token-bucket': 'token bucket', 'leaky-bucket': 'leaky bucket', 'fixed-window': 'fixed window', 'sliding-log': 'sliding log', 'sliding-window-counter': 'sliding window counter' };
  const PARAMS = [
    { key: 'algorithms', type: 'list', default: ALGORITHMS.slice(), help: 'limiters to run side by side on the same trace' },
    { key: 'limit', type: 'int', default: 10, min: 1, max: 1000000, help: 'requests allowed per window (window algorithms)' },
    { key: 'windowMs', type: 'int', default: 1000, min: 1, max: 86400000, help: 'window length (ms)' },
    { key: 'capacity', type: 'number', default: 10, min: 1, max: 1000000, help: 'token bucket size and leaky bucket queue size' },
    { key: 'refill', type: 'number', default: 10, min: 0, max: 1000000, help: 'token bucket refill and leaky bucket leak rate (per second)' },
    { key: 'trace', type: 'enum', default: 'edge', options: ['steady', 'bursty', 'edge'], help: 'request trace: steady (Poisson-like), bursty (bursts then quiet), edge (bursts across window edges)' },
    { key: 'count', type: 'int', default: 120, min: 1, max: 1000000, help: 'requests in the trace' },
    { key: 'rate', type: 'number', default: 15, min: 0.001, max: 100000, help: 'average requests per second (steady trace)' },
    { key: 'burstSize', type: 'int', default: 16, min: 1, max: 100000, help: 'requests per burst (bursty and edge traces)' },
    { key: 'burstGapMs', type: 'int', default: 10, min: 1, max: 60000, help: 'gap inside a burst (ms)' },
    { key: 'quietMs', type: 'int', default: 1500, min: 0, max: 3600000, help: 'quiet time between bursts (bursty trace; plus a random part of the same size)' },
    { key: 'keys', type: 'int', default: 1, min: 1, max: 100000, help: 'API keys in the trace (each key has its own limiters)' },
    { key: 'seed', type: 'int', default: 21, help: 'random seed of the trace' },
    { key: 'logLimit', type: 'int', default: 300, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];

  const EPS = 1e-9;

  function core() { return root.SDModels.core; }

  // ---------------------------------------------------------------- traces (identical in Java: LimiterModelDump)
  /**
   * trace(seed, opts) → [{ i, t, key }]. Per request, one draw for the time step, then one for the key:
   * steady: t += 1 + floor(u × 2 × (1000 / rate)); bursty: t += 1 + floor(u × 2 × burstGapMs) inside a burst and
   * quietMs + floor(u × quietMs) before each new burst; edge: burst c straddles the window edge b = (2c + 1) × windowMs:
   * t = max(previous t, b + (j − floor(burstSize / 2)) × burstGapMs + floor(u × burstGapMs)) for the j-th request of
   * the burst (never before 0). key = "key-" + (1 + floor(u × keys)).
   */
  function trace(seed, { trace: pattern = 'edge', count = 120, rate = 15, burstSize = 16, burstGapMs = 10, quietMs = 1500, windowMs = 1000, keys = 1 } = {}) {
    const r = core().rng(seed);
    const out = [];
    let t = 0;
    const half = Math.floor(burstSize / 2);
    for (let i = 0; i < count; i++) {
      if (pattern === 'steady') t += 1 + Math.floor(r() * 2 * (1000 / rate));
      else if (pattern === 'bursty') t += (i > 0 && i % burstSize === 0) ? quietMs + Math.floor(r() * quietMs) : 1 + Math.floor(r() * 2 * burstGapMs);
      else {
        const cycle = Math.floor(i / burstSize), j = i % burstSize;
        t = Math.max(t, (2 * cycle + 1) * windowMs + (j - half) * burstGapMs + Math.floor(r() * burstGapMs));
      }
      const key = `key-${1 + Math.floor(r() * keys)}`;
      out.push({ i: i + 1, t, key });
    }
    return out;
  }

  // ---------------------------------------------------------------- the algorithms
  /** create(algorithm, params) → a limiter for one key: { tryAcquire(now) → { allowed, info }, memoryBytes(), state() }. */
  function limiter(algorithm, p) {
    const c = core();
    switch (algorithm) {
      case 'token-bucket': {
        let tokens = p.capacity, last = 0;
        return {
          tryAcquire(now) {
            tokens = Math.min(p.capacity, tokens + (now - last) * p.refill / 1000);
            last = now;
            if (tokens >= 1 - EPS) { tokens -= 1; return { allowed: true, info: `${c.fmtNum(tokens, 3)} token${tokens === 1 ? '' : 's'} left` }; }
            return { allowed: false, info: `${c.fmtNum(tokens, 3)} tokens, needs 1` };
          },
          memoryBytes: () => 16, state: () => ({ tokens, last }),
        };
      }
      case 'leaky-bucket': {
        let level = 0, last = 0;
        return {
          tryAcquire(now) {
            level = Math.max(0, level - (now - last) * p.refill / 1000);
            last = now;
            if (level + 1 <= p.capacity + EPS) { level += 1; return { allowed: true, info: `level ${c.fmtNum(level, 3)} of ${c.fmtNum(p.capacity)}` }; }
            return { allowed: false, info: `level ${c.fmtNum(level, 3)} of ${c.fmtNum(p.capacity)} is full` };
          },
          memoryBytes: () => 16, state: () => ({ level, last }),
        };
      }
      case 'fixed-window': {
        let start = 0, count = 0;
        return {
          tryAcquire(now) {
            const ws = Math.floor(now / p.windowMs) * p.windowMs;
            if (ws !== start) { start = ws; count = 0; }
            if (count < p.limit) { count++; return { allowed: true, info: `${count} of ${p.limit} in the window from ${c.fmtNum(start)} ms` }; }
            return { allowed: false, info: `${count} of ${p.limit} already used in the window from ${c.fmtNum(start)} ms` };
          },
          memoryBytes: () => 12, state: () => ({ start, count }),
        };
      }
      case 'sliding-log': {
        const log = [];
        let head = 0, peak = 0;
        return {
          tryAcquire(now) {
            while (head < log.length && log[head] <= now - p.windowMs) head++;
            if (head > 1024 && head * 2 > log.length) { log.splice(0, head); head = 0; }
            const n = log.length - head;
            if (n < p.limit) { log.push(now); peak = Math.max(peak, n + 1); return { allowed: true, info: `${n + 1} in the last ${c.fmtNum(p.windowMs)} ms` }; }
            return { allowed: false, info: `${n} already in the last ${c.fmtNum(p.windowMs)} ms` };
          },
          memoryBytes: () => 8 * peak, state: () => ({ size: log.length - head, peak }),
        };
      }
      case 'sliding-window-counter': {
        let start = 0, current = 0, previous = 0;
        return {
          tryAcquire(now) {
            const ws = Math.floor(now / p.windowMs) * p.windowMs;
            if (ws !== start) { previous = ws - start === p.windowMs ? current : 0; current = 0; start = ws; }
            const elapsed = now - ws;
            const weighted = previous * (p.windowMs - elapsed) + current * p.windowMs;   // estimate × windowMs
            const estimate = weighted / p.windowMs;
            if (weighted < p.limit * p.windowMs) { current++; return { allowed: true, info: `estimate ${c.fmtNum(estimate, 3)} < ${p.limit}` }; }
            return { allowed: false, info: `estimate ${c.fmtNum(estimate, 3)} ≥ ${p.limit} (${previous} earlier × ${c.fmtPct((p.windowMs - elapsed) / p.windowMs)} + ${current} now)` };
          },
          memoryBytes: () => 16, state: () => ({ start, current, previous }),
        };
      }
      default: throw new Error(`limiter: unknown algorithm "${algorithm}" (use ${ALGORITHMS.join(', ')})`);
    }
  }

  /** decide(algorithm, params, trace) → [true|false per request], one limiter per key. */
  function decide(algorithm, p, tr) {
    const byKey = new Map();
    return tr.map((req) => {
      let l = byKey.get(req.key);
      if (!l) { l = limiter(algorithm, p); byKey.set(req.key, l); }
      return l.tryAcquire(req.t).allowed;
    });
  }

  /** The largest number of allowed requests of one key inside any window of windowMs: { max, at }. */
  function maxInWindow(tr, decisions, windowMs) {
    const per = new Map();
    tr.forEach((r, i) => { if (decisions[i]) { if (!per.has(r.key)) per.set(r.key, []); per.get(r.key).push(r.t); } });
    let max = 0, at = null;
    for (const ts of per.values()) {
      let lo = 0;
      for (let hi = 0; hi < ts.length; hi++) {
        while (ts[hi] - ts[lo] >= windowMs) lo++;
        if (hi - lo + 1 > max) { max = hi - lo + 1; at = ts[lo]; }
      }
    }
    return { max, at };
  }

  /** Checks allowed requests against a policy { limit, windowMs }: { ok, max, at }. */
  function checkPolicy(tr, decisions, policy) {
    const m = maxInWindow(tr, decisions, policy.windowMs);
    return { ok: m.max <= policy.limit, max: m.max, at: m.at };
  }

  // ---------------------------------------------------------------- step-wise API
  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'limiter');
    const algorithms = cfg.algorithms.filter((a) => { const ok = ALGORITHMS.includes(a); if (!ok) warnings.push(`limiter: unknown algorithm "${a}" (ignored)`); return ok; });
    if (!algorithms.includes('sliding-log')) algorithms.push('sliding-log');   // the exact reference for the error figures
    const tr = trace(cfg.seed, cfg);
    return {
      model: 'limiter', config: cfg, warnings, algorithms, trace: tr, i: 0, done: false,
      limiters: Object.fromEntries(algorithms.map((a) => [a, new Map()])),
      decisions: Object.fromEntries(algorithms.map((a) => [a, []])),
      log: [], logCount: 0,
    };
  }
  const paramsOf = (cfg) => ({ limit: cfg.limit, windowMs: cfg.windowMs, capacity: cfg.capacity, refill: cfg.refill });

  function step(state) {
    if (state.i >= state.trace.length) { state.done = true; return null; }
    const c = core();
    const req = state.trace[state.i++];
    const parts = [];
    for (const a of state.algorithms) {
      const m = state.limiters[a];
      let l = m.get(req.key);
      if (!l) { l = limiter(a, paramsOf(state.config)); m.set(req.key, l); }
      const r = l.tryAcquire(req.t);
      state.decisions[a].push(r.allowed);
      parts.push(`${NAMES[a]} ${r.allowed ? 'allowed' : 'rejected'} it (${r.info})`);
    }
    if (state.i >= state.trace.length) state.done = true;
    const ev = { i: req.i, t: req.t, key: req.key, text: `Request ${req.i} at ${c.fmtNum(req.t)} ms${state.config.keys > 1 ? ` for ${req.key}` : ''}: ${parts.join('; ')}.` };
    state.log.push(ev);
    state.logCount++;
    if (state.log.length > state.config.logLimit * 2) state.log.splice(0, state.log.length - state.config.logLimit);
    return ev;
  }
  function run(state) { const out = []; let e; while ((e = step(state))) out.push(e); return out; }

  function snapshot(state) {
    const cfg = state.config;
    const tr = state.trace.slice(0, state.i);
    const exact = state.decisions['sliding-log'];
    const results = {};
    for (const a of state.algorithms) {
      const d = state.decisions[a];
      let falseAllows = 0, falseRejects = 0;
      d.forEach((x, i) => { if (x && !exact[i]) falseAllows++; if (!x && exact[i]) falseRejects++; });
      const allowed = d.filter(Boolean).length;
      const mem = [...state.limiters[a].values()].reduce((s, l) => s + l.memoryBytes(), 0);
      const win = maxInWindow(tr, d, cfg.windowMs);
      results[a] = {
        name: NAMES[a], allowed, rejected: d.length - allowed, decisions: d.map((x) => (x ? 1 : 0)),
        maxInWindow: win.max, maxAt: win.at, exceedsLimit: win.max > cfg.limit,
        falseAllows, falseRejects, error: d.length ? (falseAllows + falseRejects) / d.length : 0,
        memoryBytes: mem, memoryPerKey: state.limiters[a].size ? mem / state.limiters[a].size : 0,
      };
    }
    return {
      model: 'limiter', done: state.done, processed: state.i, total: state.trace.length,
      policy: { limit: cfg.limit, windowMs: cfg.windowMs }, trace: tr.map((r) => ({ i: r.i, t: r.t, key: r.key })), results,
      memoryNote: 'State per key: token and leaky bucket 16 bytes (a double and a timestamp); fixed window 12 (a timestamp and an int); sliding window counter 16 (a timestamp and two ints); sliding log 8 bytes per logged timestamp (the peak shown). Key strings and map overhead come on top.',
      log: state.log.slice(-50).map((e) => e.text),
    };
  }

  function simulate(config) { const s = create(config); run(s); return snapshot(s); }

  const api = { version: 1, params: PARAMS, algorithms: ALGORITHMS, names: NAMES, trace, limiter, decide, maxInWindow, checkPolicy, create, step, run, snapshot, simulate };
  root.SDModels = Object.assign(root.SDModels || {}, { limiter: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

// SDModels.lb: load-balancer simulation, "Simulated" (docs/MODELS.md §4 and §11).
// Discrete-event simulation: Poisson arrivals; each server is an M/M/1 FIFO queue (one request in service at a
// time, exponential service times around its own mean); the balancer picks a server with the chosen algorithm
// among the servers its health checks consider up. Faults (kill, slow, revive) are scheduled events. Requests
// sent to a dead server before the health checks notice fail, as do requests that finish after the client's
// time-out and requests that find a full queue.
(function (root) {
  'use strict';

  const NAMES = 'ABCDEFGH'.split('');
  const ALGORITHMS = ['round-robin', 'weighted', 'least-connections', 'p2c', 'consistent-hash'];
  const PARAMS = [
    { key: 'algorithm', type: 'enum', default: 'round-robin', options: ALGORITHMS, help: 'how the balancer picks a server' },
    { key: 'servers', type: 'int', default: 4, min: 3, max: 8, help: 'number of servers (named A, B, C, …)' },
    { key: 'speeds', type: 'numbers', default: [1, 1, 0.75, 0.5], help: 'relative speed per server (1 = serviceMs on average; 0.5 = twice as slow); missing entries are 1' },
    { key: 'weights', type: 'numbers', default: [], help: 'weights for the weighted algorithm; empty = proportional to speeds' },
    { key: 'serviceMs', type: 'number', default: 20, min: 1, max: 2000, help: 'mean service time of a speed-1 server (ms)' },
    { key: 'rate', type: 'number', default: 120, min: 1, max: 5000, help: 'arrivals per second (Poisson)' },
    { key: 'keys', type: 'int', default: 1000, min: 1, max: 100000, help: 'distinct request keys (user:1 … user:N), used by consistent-hash' },
    { key: 'skew', type: 'number', default: 0.8, min: 0, max: 3, help: 'Zipf exponent of the key popularity (0 = uniform)' },
    { key: 'vnodes', type: 'int', default: 50, min: 1, max: 500, help: 'virtual nodes per server on the consistent-hash ring' },
    { key: 'hcIntervalMs', type: 'number', default: 1000, min: 50, max: 30000, help: 'active health-check interval per server (ms)' },
    { key: 'hcFails', type: 'int', default: 3, min: 1, max: 10, help: 'consecutive failed checks before a server is marked down' },
    { key: 'hcRises', type: 'int', default: 2, min: 1, max: 10, help: 'consecutive passed checks before a server is marked up again' },
    { key: 'timeoutMs', type: 'number', default: 1000, min: 10, max: 60000, help: 'client time-out: a response after this counts as an error' },
    { key: 'queueLimit', type: 'int', default: 100, min: 1, max: 10000, help: 'requests that may wait per server; beyond it the server rejects (503)' },
    { key: 'durationMs', type: 'number', default: 20000, min: 1000, max: 600000, help: 'simulated time for run(state) without a limit' },
    { key: 'bucketMs', type: 'number', default: 500, min: 50, max: 10000, help: 'width of one time-series bucket (ms)' },
    { key: 'kill', type: 'list', default: [], help: 'scheduled kills: "C@5000" kills server C at 5 s (comma-separated)' },
    { key: 'slow', type: 'list', default: [], help: 'scheduled slow-downs: "B*4@8000" makes B four times slower at 8 s' },
    { key: 'revive', type: 'list', default: [], help: 'scheduled restarts: "C@12000"' },
    { key: 'seed', type: 'int', default: 11, help: 'random seed (arrivals, service times, keys, p2c picks)' },
    { key: 'logLimit', type: 'int', default: 300, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];

  function core() { return root.SDModels.core; }

  function parseFaults(list, kind, names, warnings) {
    const out = [];
    for (const raw of list || []) {
      const s = String(raw).trim();
      const m = kind === 'slow' ? /^([A-H])\s*\*\s*([\d.]+)\s*@\s*(\d+)$/i.exec(s) : /^([A-H])\s*@\s*(\d+)$/i.exec(s);
      if (!m) { warnings.push(`lb: ${kind} "${s}" is not in the form ${kind === 'slow' ? 'B*4@8000' : 'C@5000'} (ignored)`); continue; }
      const server = m[1].toUpperCase();
      if (!names.includes(server)) { warnings.push(`lb: ${kind} "${s}" names server ${server}, but there are only ${names.join(', ')} (ignored)`); continue; }
      out.push(kind === 'slow' ? { kind, server, factor: Number(m[2]), t: Number(m[3]) } : { kind, server, t: Number(m[2]) });
    }
    return out;
  }

  // ---------------------------------------------------------------- state
  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'lb');
    const names = NAMES.slice(0, cfg.servers);
    const speeds = names.map((_, i) => (cfg.speeds[i] > 0 ? cfg.speeds[i] : 1));
    const weights = names.map((_, i) => (cfg.weights.length ? (cfg.weights[i] > 0 ? cfg.weights[i] : 1) : speeds[i]));
    const rand = c.rng(cfg.seed);
    const state = {
      model: 'lb', config: cfg, warnings, t: 0, done: false, rand,
      sampleKey: c.zipf(cfg.keys, cfg.skew, rand),
      q: c.queue(),
      servers: names.map((name, i) => ({
        i, name, speed: speeds[i], weight: weights[i], slow: 1, alive: true, up: true, hcFail: 0, hcOk: 0, gen: 0,
        queue: [], busy: null, busySince: 0, busyMs: 0, served: 0, errors: 0, current: 0,
      })),
      ring: null, rr: -1, last: -1,
      nextId: 1, arrivals: 0, completed: 0,
      errors: { dead: 0, timeout: 0, rejected: 0, noServer: 0 },
      latencies: [], bucket: null, buckets: [], log: [], logCount: 0,
    };
    rebuildRing(state);
    state.q.push(0, { type: 'tick' });
    state.q.push(interArrival(state), { type: 'arrival' });
    state.servers.forEach((s) => state.q.push((cfg.hcIntervalMs * s.i) / cfg.servers, { type: 'hc', server: s.i }));
    const faults = [...parseFaults(cfg.kill, 'kill', names, warnings), ...parseFaults(cfg.slow, 'slow', names, warnings), ...parseFaults(cfg.revive, 'revive', names, warnings)]
      .sort((a, b) => a.t - b.t);
    for (const f of faults) schedule(state, f);
    state.bucket = newBucket(state, 0);
    return state;
  }

  function newBucket(state, t) {
    return { t0: t, t1: t + state.config.bucketMs, arrivals: 0, completed: 0, errors: 0, latencies: [] };
  }
  const interArrival = (state) => state.t + state.rand.exp(1000 / state.config.rate);
  const connections = (s) => s.queue.length + (s.busy ? 1 : 0);

  function schedule(state, f) {
    const s = state.servers.find((x) => x.name === f.server);
    state.q.push(Math.max(state.t, f.t), { type: 'fault', kind: f.kind, server: s.i, factor: f.factor });
  }

  function rebuildRing(state) {
    if (state.config.algorithm !== 'consistent-hash') return;
    const c = core();
    const points = [];
    // Positions as in SDModels.ring: FNV-1a with the MurmurHash3 finaliser (see 40-ring.js).
    for (const s of state.servers) if (s.up) for (let v = 0; v < state.config.vnodes; v++) points.push({ h: c.mix32(c.hash32(`${s.name}#${v}`)), s: s.i, v });
    points.sort((a, b) => a.h - b.h || a.s - b.s || a.v - b.v);
    state.ring = points;
  }

  function ringLookup(state, h) {
    const pts = state.ring;
    if (!pts.length) return null;
    let lo = 0, hi = pts.length;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (pts[mid].h >= h) hi = mid; else lo = mid + 1; }
    return pts[lo === pts.length ? 0 : lo];
  }

  // ---------------------------------------------------------------- algorithms
  function choose(state, req) {
    const S = state.servers;
    const up = S.filter((s) => s.up);
    if (!up.length) return { server: null, why: 'no server is marked up' };
    const conns = () => up.map((s) => `${s.name} ${connections(s)}`).join(', ');
    switch (state.config.algorithm) {
      case 'round-robin': {
        const skipped = [];
        for (let k = 1; k <= S.length; k++) {
          const i = (state.rr + k) % S.length;
          if (S[i].up) { state.rr = i; return { server: S[i], why: `round robin: next in turn${skipped.length ? `, skipping ${skipped.join(' and ')} (marked down)` : ''}` }; }
          skipped.push(S[i].name);
        }
        return { server: null, why: 'no server is marked up' };
      }
      case 'weighted': {
        // Smooth weighted round robin (as in nginx): add each weight to its running score, pick the highest,
        // subtract the total from the winner. Over a cycle every server is picked in proportion to its weight.
        let total = 0;
        let best = null;
        for (const s of up) { s.current += s.weight; total += s.weight; if (!best || s.current > best.current) best = s; }
        best.current -= total;
        return { server: best, why: `weighted round robin: weights ${up.map((s) => `${s.name} ${core().fmtNum(s.weight, 2)}`).join(', ')}` };
      }
      case 'least-connections': {
        let best = null;
        for (let k = 1; k <= S.length; k++) {
          const s = S[(state.last + k) % S.length];
          if (s.up && (!best || connections(s) < connections(best))) best = s;
        }
        return { server: best, why: `least connections: ${conns()}` };
      }
      case 'p2c': {
        if (up.length === 1) return { server: up[0], why: 'power of two choices: only one server is up' };
        // Two distinct servers, uniformly: draw i, then j from the others.
        const i = state.rand.int(up.length);
        let j = state.rand.int(up.length - 1);
        if (j >= i) j++;
        const a = up[i], b = up[j];
        const pick = connections(b) < connections(a) ? b : a;
        return { server: pick, why: `power of two choices: drew ${a.name} (${connections(a)}) and ${b.name} (${connections(b)}), kept the less busy` };
      }
      case 'consistent-hash': {
        const h = core().mix32(core().hash32(req.key));
        const p = ringLookup(state, h);
        return { server: S[p.s], why: `consistent hashing: ${req.key} hashes to ${h}, owned by ${S[p.s].name}#${p.v}` };
      }
      default: return { server: up[0], why: 'first server' };
    }
  }

  // ---------------------------------------------------------------- events
  function say(state, t, kind, text, extra) {
    const ev = Object.assign({ t, kind, text }, extra || {});
    state.log.push(ev);
    state.logCount++;
    const lim = state.config.logLimit;
    if (state.log.length > lim * 2) state.log.splice(0, state.log.length - lim);
    return ev;
  }
  const ms = (x) => core().fmtDuration(x);
  const at = (t) => `at ${ms(t)}`;

  function startService(state, s) {
    const req = s.queue.shift();
    if (!req) return;
    s.busy = req;
    s.busySince = state.t;
    const mean = (state.config.serviceMs / s.speed) * s.slow;
    req.start = state.t;
    state.q.push(state.t + state.rand.exp(mean), { type: 'done', server: s.i, gen: s.gen, id: req.id });
  }

  function fail(state, kind, n = 1) {
    state.errors[kind] += n;
    state.bucket.errors += n;
  }

  function handle(state, ev) {
    const S = state.servers;
    const item = ev.item;
    const t = ev.t;
    state.t = t;
    switch (item.type) {
      case 'tick': {
        if (t > 0) closeBucket(state);
        state.q.push(t + state.config.bucketMs, { type: 'tick' });
        return null;
      }
      case 'arrival': {
        state.q.push(interArrival(state), { type: 'arrival' });
        const req = { id: state.nextId++, key: `user:${state.sampleKey()}`, t0: t };
        state.arrivals++;
        state.bucket.arrivals++;
        const { server: s, why } = choose(state, req);
        if (!s) { fail(state, 'noServer'); return say(state, t, 'error', `Request ${req.id} for ${req.key} ${at(t)} failed: ${why}.`, { id: req.id, error: 'noServer' }); }
        state.last = s.i;
        if (!s.alive) { s.errors++; fail(state, 'dead'); return say(state, t, 'error', `Request ${req.id} for ${req.key} went to server ${s.name} (${why}), but ${s.name} is dead and the health checks have not noticed yet: error.`, { id: req.id, server: s.name, error: 'dead' }); }
        if (s.queue.length >= state.config.queueLimit) { s.errors++; fail(state, 'rejected'); return say(state, t, 'error', `Request ${req.id} for ${req.key} went to server ${s.name} (${why}), whose queue is full (${s.queue.length}): rejected with 503.`, { id: req.id, server: s.name, error: 'rejected' }); }
        s.queue.push(req);
        if (!s.busy) startService(state, s);
        return say(state, t, 'route', `Request ${req.id} for ${req.key} went to server ${s.name} (${why}).`, { id: req.id, server: s.name });
      }
      case 'done': {
        const s = S[item.server];
        if (item.gen !== s.gen || !s.busy || s.busy.id !== item.id) return null;   // the server died meanwhile
        const req = s.busy;
        s.busy = null;
        s.busyMs += t - s.busySince;
        const latency = t - req.t0;
        let ev2;
        if (latency > state.config.timeoutMs) {
          s.errors++;
          fail(state, 'timeout');
          ev2 = say(state, t, 'error', `Server ${s.name} finished request ${req.id} after ${ms(latency)}, but the client gave up at ${ms(state.config.timeoutMs)}: time-out error.`, { id: req.id, server: s.name, error: 'timeout', latency });
        } else {
          s.served++;
          state.completed++;
          state.bucket.completed++;
          state.latencies.push(latency);
          if (state.latencies.length > 200000) state.latencies.splice(0, 100000);
          state.bucket.latencies.push(latency);
          ev2 = say(state, t, 'done', `Server ${s.name} answered request ${req.id} in ${ms(latency)} (${ms(t - req.start)} of work, ${ms(req.start - req.t0)} waiting; ${s.queue.length} still queued).`, { id: req.id, server: s.name, latency });
        }
        startService(state, s);
        return ev2;
      }
      case 'hc': {
        const s = S[item.server];
        state.q.push(t + state.config.hcIntervalMs, { type: 'hc', server: s.i });
        if (s.alive) {
          s.hcOk++; s.hcFail = 0;
          if (!s.up && s.hcOk >= state.config.hcRises) {
            s.up = true; rebuildRing(state);
            return say(state, t, 'health', `Health check ${at(t)}: ${s.name} passed ${s.hcOk} checks in a row, so the balancer marks it up again.`, { server: s.name, up: true });
          }
          return null;
        }
        s.hcFail++; s.hcOk = 0;
        if (s.up && s.hcFail >= state.config.hcFails) {
          s.up = false; rebuildRing(state);
          return say(state, t, 'health', `Health check ${at(t)}: ${s.name} failed ${s.hcFail} checks in a row, so the balancer marks it down and stops sending it requests.`, { server: s.name, up: false });
        }
        return say(state, t, 'health', `Health check ${at(t)}: ${s.name} did not answer (${s.hcFail} of ${state.config.hcFails} failures needed to mark it down).`, { server: s.name });
      }
      case 'fault': {
        const s = S[item.server];
        if (item.kind === 'kill') {
          if (!s.alive) return null;
          s.alive = false;
          s.gen++;
          const lost = s.queue.length + (s.busy ? 1 : 0);
          if (s.busy) s.busyMs += t - s.busySince;
          s.queue = []; s.busy = null;
          s.errors += lost;
          if (lost) fail(state, 'dead', lost);
          return say(state, t, 'fault', `Server ${s.name} crashed ${at(t)}; ${lost} request${lost === 1 ? '' : 's'} in its queue failed. The balancer keeps sending it traffic until ${state.config.hcFails} health checks fail.`, { server: s.name });
        }
        if (item.kind === 'revive') {
          if (s.alive) return null;
          s.alive = true; s.hcOk = 0;
          return say(state, t, 'fault', `Server ${s.name} restarted ${at(t)}; it gets traffic again after ${state.config.hcRises} passed health checks.`, { server: s.name });
        }
        s.slow = item.factor;
        return say(state, t, 'fault', `Server ${s.name} became ${core().fmtNum(item.factor, 3)} times slower ${at(t)} (for example a noisy neighbour or a long GC pause); health checks still pass.`, { server: s.name });
      }
      default: return null;
    }
  }

  function closeBucket(state) {
    const b = state.bucket;
    const c = core();
    state.buckets.push({
      t: b.t1, arrivals: b.arrivals, completed: b.completed, errors: b.errors,
      p50: c.percentile(b.latencies, 50), p99: c.percentile(b.latencies, 99),
      queues: state.servers.map((s) => connections(s)), up: state.servers.map((s) => s.up),
    });
    state.bucket = newBucket(state, b.t1);
  }

  /** Processes events until one produces a log sentence (or the run ends); returns that event. */
  function step(state) {
    for (;;) {
      if (state.done) return null;
      const next = state.q.peek();
      if (!next || next.t > state.config.durationMs) { finish(state); return null; }
      const ev = handle(state, state.q.pop());
      if (ev) return ev;
    }
  }

  /** Runs until simulated time untilMs (default: durationMs); returns the events with sentences. */
  function run(state, untilMs) {
    const until = Math.min(untilMs == null ? state.config.durationMs : untilMs, state.config.durationMs);
    const out = [];
    while (!state.done) {
      const next = state.q.peek();
      if (!next || next.t > until) break;
      const ev = handle(state, state.q.pop());
      if (ev) out.push(ev);
    }
    if (until >= state.config.durationMs) finish(state);
    else state.t = Math.max(state.t, until);
    return out;
  }

  function finish(state) {
    if (state.done) return;
    state.t = state.config.durationMs;
    for (const s of state.servers) if (s.busy) { s.busyMs += state.t - s.busySince; s.busySince = state.t; }
    state.done = true;
  }

  // ---------------------------------------------------------------- faults from the widget
  const fault = (kind) => (state, server, a, b) => {
    const s = state.servers.find((x) => x.name === String(server).toUpperCase() || x.i === server);
    if (!s) throw new Error(`lb: no server ${server}`);
    if (kind === 'slow') schedule(state, { kind, server: s.name, factor: Number(a), t: b == null ? state.t : Number(b) });
    else schedule(state, { kind, server: s.name, t: a == null ? state.t : Number(a) });
  };

  function snapshot(state) {
    const c = core();
    const elapsed = Math.max(1, state.t);
    const errs = state.errors;
    const errorTotal = errs.dead + errs.timeout + errs.rejected + errs.noServer;
    return {
      model: 'lb', t: state.t, done: state.done, algorithm: state.config.algorithm,
      servers: state.servers.map((s) => ({
        name: s.name, speed: s.speed, weight: s.weight, slow: s.slow, alive: s.alive, up: s.up,
        queue: s.queue.length, busy: !!s.busy, connections: connections(s), served: s.served, errors: s.errors,
        utilisation: Math.min(1, (s.busyMs + (s.busy ? state.t - s.busySince : 0)) / elapsed),
      })),
      totals: {
        arrivals: state.arrivals, completed: state.completed, errors: { ...errs, total: errorTotal },
        errorRate: state.arrivals ? errorTotal / state.arrivals : 0,
        p50: c.percentile(state.latencies, 50), p99: c.percentile(state.latencies, 99), p999: c.percentile(state.latencies, 99.9),
        throughput: (state.completed * 1000) / elapsed,
      },
      buckets: state.buckets.slice(),
      log: state.log.slice(-50).map((e) => e.text),
    };
  }

  /**
   * M/M/1 reference numbers for an even split (round robin) or a split proportional to speed (ideal weights):
   * per server { name, arrivalRate, serviceRate, utilisation, meanMs, p99Ms } (null when the queue is unstable).
   */
  function theory(config, split = 'even') {
    const c = core();
    const { config: cfg } = c.config(PARAMS, config, 'lb');
    const names = NAMES.slice(0, cfg.servers);
    const mus = names.map((_, i) => (1000 / cfg.serviceMs) * (cfg.speeds[i] > 0 ? cfg.speeds[i] : 1));
    const totalMu = mus.reduce((a, b) => a + b, 0);
    return names.map((name, i) => {
      const lambda = split === 'even' ? cfg.rate / names.length : cfg.rate * (mus[i] / totalMu);
      const rho = lambda / mus[i];
      const stable = rho < 1;
      return { name, arrivalRate: lambda, serviceRate: mus[i], utilisation: rho,
        meanMs: stable ? 1000 / (mus[i] - lambda) : null, p99Ms: stable ? (1000 * Math.log(100)) / (mus[i] - lambda) : null };
    });
  }

  const api = {
    version: 1,
    params: PARAMS, algorithms: ALGORITHMS, create, step, run, snapshot, theory,
    kill: fault('kill'), slow: fault('slow'), revive: fault('revive'),
  };
  root.SDModels = Object.assign(root.SDModels || {}, { lb: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

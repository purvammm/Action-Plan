/* Lambda concurrency and cold-start simulator logic for the 'lambda-sim' widget (A8 item 6). No DOM.
   Global `LambdaSim` in the browser, module.exports in Node.
   simulate(config) runs a discrete-time simulation (10 ms internal steps, reported in 100 ms ticks and per second)
   of one function: arrivals (constant or a burst), warm reuse, cold starts (Init, or a SnapStart restore),
   provisioned concurrency, reserved concurrency and the account limit, the scaling rate, throttles (429) and, for
   asynchronous invocation, retries of throttled events from Lambda's internal queue. It is an approximation built
   from the documented rules, not a benchmark: real init times vary and idle environments are not reclaimed here.

   Rules encoded here, checked on 23 Dec 2026 in the AWS Lambda Developer Guide (https://docs.aws.amazon.com/lambda/latest/dg/):
   - scaling-behavior.html: each function can add 1,000 execution environments every 10 seconds (10,000 requests per
     second every 10 seconds); Lambda refills this continuously and unused capacity does not accrue, so it is modelled
     as a bucket of 1,000 new environments refilled at 100 per second. Requests beyond it are throttled (429).
   - lambda-concurrency.html: the default account concurrency limit is 1,000 per Region; concurrency = average requests
     per second x average duration (Little's law); reserved concurrency is both the maximum and a guaranteed minimum,
     and 100 units always stay unreserved; provisioned concurrency is pre-initialised, cannot exceed reserved
     concurrency, and spills over to on-demand (cold start) environments; Lambda also limits requests per second to 10
     times the concurrency limit; provisioned environments are allocated at up to 6,000 a minute.
   - snapstart.html: SnapStart supports Java 11 and later, Python 3.12 and later and .NET 8 and later; it does not
     support provisioned concurrency; new environments resume from a cached snapshot instead of running Init.
   - lambda-runtime-environment.html: the Init phase is limited to 10 seconds for on-demand environments.
   - configuration-memory.html: memory 128 MB to 10,240 MB; CPU is proportional, 1,769 MB = one vCPU.
   - invocation-async-error-handling.html: throttled asynchronous events return to the queue and are retried for up to
     6 hours, the interval growing from 1 second to at most 5 minutes; function errors are retried twice. */
(function (root) {
  'use strict';

  var RULES = {
    accountDefault: 1000,
    unreservedMin: 100,
    scalingBucket: 1000,
    scalingRefillPerSec: 100,
    rpsPerConcurrency: 10,
    vcpuMemoryMb: 1769,
    minMemoryMb: 128,
    maxMemoryMb: 10240,
    initLimitMs: 10000,
    asyncRetryFirstS: 1,
    asyncRetryMaxS: 300,
    asyncMaxAgeS: 6 * 3600,
    provisionedPerMinute: 6000
  };
  var STEP_MS = 10;   // internal resolution
  var TICK_MS = 100;  // reported resolution
  var RUNTIMES = {
    java: { label: 'Java 25', snapStart: true, cpuMs: 1000, ioMs: 300 },
    python: { label: 'Python 3.13', snapStart: true, cpuMs: 200, ioMs: 100 },
    node: { label: 'Node.js 24', snapStart: false, cpuMs: 150, ioMs: 100 }
  };

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function num(v, d) { var n = Number(v); return v === '' || v === null || v === undefined || !isFinite(n) ? d : n; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function fmt(n, d) {
    var r = Math.round(n * Math.pow(10, d || 0)) / Math.pow(10, d || 0);
    var p = String(Math.abs(r)).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (r < 0 ? '-' : '') + p.join('.');
  }
  function sec(ms) { return ms >= 1000 ? fmt(ms / 1000, ms % 1000 ? 1 : 0) + ' s' : fmt(ms) + ' ms'; }
  function plural(n, one, many) { return fmt(n) + ' ' + (n === 1 ? one : (many || one + 's')); }

  /* A rough init-time hint from memory: CPU-bound start-up work scales with the vCPU share up to one vCPU.
     Illustrative numbers for a small function with the AWS SDK, not a measurement. */
  function initEstimate(runtime, memoryMb) {
    var r = RUNTIMES[runtime] || RUNTIMES.java;
    var mem = clamp(num(memoryMb, 1024), RULES.minMemoryMb, RULES.maxMemoryMb);
    var vcpu = mem / RULES.vcpuMemoryMb;
    var ms = Math.round((r.cpuMs / Math.min(1, vcpu) + r.ioMs) / 50) * 50;
    return {
      ms: ms, vcpu: vcpu,
      text: 'At ' + fmt(mem) + ' MB the function gets about ' + fmt(vcpu, 2) + ' vCPU (1,769 MB = one vCPU). A ' + r.label + ' function whose start-up does about ' + sec(r.cpuMs) + ' of CPU work at one vCPU would take roughly ' + sec(ms) + ' to initialise' + (vcpu < 1 ? '; more memory shortens it' : '; above one vCPU single-threaded start-up gets little faster') + '. A rough guide, not a measurement.'
    };
  }

  function normalise(cfg) {
    cfg = cfg || {};
    var issues = [];
    var a = cfg.arrival || {};
    var c = {
      arrival: {
        mode: a.mode === 'burst' ? 'burst' : 'constant',
        rate: clamp(num(a.rate, 50), 0, 50000),
        peak: clamp(num(a.peak, 400), 0, 50000),
        start: clamp(num(a.start, 20), 0, 600),
        length: clamp(num(a.length, 30), 0, 600)
      },
      durationMs: clamp(Math.round(num(cfg.durationMs, 200)), 10, 30000),
      memoryMb: clamp(Math.round(num(cfg.memoryMb, 1024)), RULES.minMemoryMb, RULES.maxMemoryMb),
      runtime: RUNTIMES[cfg.runtime] ? cfg.runtime : 'java',
      initMs: clamp(Math.round(num(cfg.initMs, 1500)), 0, 30000),
      snapStart: !!cfg.snapStart,
      restoreMs: clamp(Math.round(num(cfg.restoreMs, 400)), 10, 10000),
      accountLimit: clamp(Math.round(num(cfg.accountLimit, RULES.accountDefault)), 100, 100000),
      reserved: cfg.reserved === null || cfg.reserved === undefined || cfg.reserved === '' ? null : clamp(Math.round(num(cfg.reserved, 0)), 0, 100000),
      provisioned: clamp(Math.round(num(cfg.provisioned, 0)), 0, 100000),
      invocation: cfg.invocation === 'async' ? 'async' : 'sync',
      seconds: clamp(Math.round(num(cfg.seconds, 90)), 10, 180)
    };
    if (num(cfg.memoryMb, c.memoryMb) !== c.memoryMb) issues.push({ level: 'warn', text: 'Memory must be between 128 MB and 10,240 MB; using ' + fmt(c.memoryMb) + ' MB.' });
    var maxReserve = c.accountLimit - RULES.unreservedMin;
    if (c.reserved !== null && c.reserved > maxReserve) {
      issues.push({ level: 'error', text: 'Reserved concurrency can be at most ' + fmt(maxReserve) + ': Lambda always keeps 100 of the account limit (' + fmt(c.accountLimit) + ') unreserved. Using ' + fmt(maxReserve) + '.' });
      c.reserved = maxReserve;
    }
    if (c.reserved === 0) issues.push({ level: 'warn', text: 'Reserved concurrency of 0 throttles every request: it is how you switch a function off in an emergency.' });
    if (c.snapStart && !RUNTIMES[c.runtime].snapStart) {
      issues.push({ level: 'warn', text: 'SnapStart supports Java 11 and later, Python 3.12 and later and .NET 8 and later, not ' + RUNTIMES[c.runtime].label + '. SnapStart is off in this run.' });
      c.snapStart = false;
    }
    if (c.snapStart && c.provisioned > 0) {
      issues.push({ level: 'warn', text: 'SnapStart does not support provisioned concurrency, so the ' + fmt(c.provisioned) + ' provisioned environments are ignored in this run. Pick one or the other.' });
      c.provisioned = 0;
    }
    if (c.reserved !== null && c.provisioned > c.reserved) {
      issues.push({ level: 'error', text: 'Provisioned concurrency (' + fmt(c.provisioned) + ') cannot be more than reserved concurrency (' + fmt(c.reserved) + '). Using ' + fmt(c.reserved) + '.' });
      c.provisioned = c.reserved;
    }
    if (c.provisioned > maxReserve) {
      issues.push({ level: 'error', text: 'Provisioned concurrency counts against the account limit and must leave 100 unreserved; using ' + fmt(maxReserve) + '.' });
      c.provisioned = maxReserve;
    }
    if (c.initMs > RULES.initLimitMs && !c.snapStart) issues.push({ level: 'warn', text: 'On-demand Init is limited to 10 seconds; an Init of ' + sec(c.initMs) + ' would time out and be retried at the first invocation.' });
    return { cfg: c, issues: issues };
  }

  function rateAt(arr, t) {
    if (arr.mode === 'burst' && t >= arr.start && t < arr.start + arr.length) return arr.peak;
    return arr.rate;
  }

  function simulate(input) {
    var norm = normalise(input);
    var c = norm.cfg;
    var dt = STEP_MS / 1000;
    var steps = Math.round(c.seconds * 1000 / STEP_MS);
    var perTick = TICK_MS / STEP_MS;
    var cap = c.reserved !== null ? c.reserved : c.accountLimit;
    var capKind = c.reserved !== null ? 'reserved' : 'account';
    var rpsCap = RULES.rpsPerConcurrency * cap;
    var P = c.provisioned;
    var coldMs = c.snapStart ? c.restoreMs : c.initMs;
    var durSteps = Math.max(1, Math.round(c.durationMs / STEP_MS));
    var coldSteps = Math.max(0, Math.round(coldMs / STEP_MS));
    var horizon = steps + durSteps + coldSteps + 2;
    var doneProv = new Float64Array(horizon), doneOd = new Float64Array(horizon), initDone = new Float64Array(horizon);
    var st = { idleProv: P, idleOd: 0, busyProv: 0, busyOd: 0, initialising: 0, tokens: RULES.scalingBucket, carry: 0, rpsCarry: 0 };
    var asyncQ = []; // { due, n, attempt }
    var totals = { arrivals: 0, served: 0, warm: 0, warmProv: 0, cold: 0, throttled: 0, throttledByCap: 0, throttledByRate: 0, throttledByRps: 0, retried: 0, busySteps: 0 };
    var ticks = [], seconds = [];
    var tk = null, sc = null;
    var lastLimitKind = null;
    var events = [];
    var marks = {};
    function mark(key, t, text) { if (!marks[key]) { marks[key] = true; events.push({ t: t, kind: key, text: text }); } }

    for (var k = 0; k < steps; k += 1) {
      var t = k * dt;
      if (k % perTick === 0) { tk = { t: t, conc: 0, concProv: 0, init: 0, cold: 0, warm: 0, throttled: 0, arrivals: 0, queue: 0, tokens: 0, rate: rateAt(c.arrival, t) }; ticks.push(tk); }
      if (k % (1000 / STEP_MS) === 0) { sc = { t: Math.round(t), arrivals: 0, retries: 0, cold: 0, warm: 0, warmProv: 0, throttled: 0, byCap: 0, byRate: 0, byRps: 0, maxConc: 0, sumConc: 0, n: 0, queueEnd: 0, rate: rateAt(c.arrival, t), tokensMin: st.tokens, provBusyMax: 0 }; seconds.push(sc); }
      // 1. invocations that finish now free their environments
      st.idleProv += doneProv[k]; st.busyProv -= doneProv[k];
      st.idleOd += doneOd[k]; st.busyOd -= doneOd[k];
      st.initialising -= initDone[k];
      // 2. demand: due async retries first, then new arrivals
      st.carry += rateAt(c.arrival, t) * dt;
      var fresh = Math.floor(st.carry + 1e-9);
      st.carry -= fresh;
      totals.arrivals += fresh;
      sc.arrivals += fresh;
      tk.arrivals += fresh;
      var demand = [];
      if (asyncQ.length) {
        var keep = [];
        for (var q = 0; q < asyncQ.length; q += 1) { if (asyncQ[q].due <= k) demand.push(asyncQ[q]); else keep.push(asyncQ[q]); }
        asyncQ = keep;
        demand.forEach(function (g) { sc.retries += g.n; totals.retried += g.n; });
      }
      if (fresh) demand.push({ n: fresh, attempt: 0 });
      // 3. requests-per-second limit (10 x the concurrency limit)
      st.rpsCarry = Math.min(st.rpsCarry + rpsCap * dt, rpsCap * dt * 2);
      for (var gi = 0; gi < demand.length; gi += 1) {
        var g = demand[gi];
        var n = g.n;
        var rpsOk = cap === 0 ? n : Math.min(n, Math.floor(st.rpsCarry + 1e-9));
        st.rpsCarry -= rpsOk;
        var overRps = n - rpsOk;
        n = rpsOk;
        // 4a. warm: provisioned first, then on-demand environments that are idle
        var w1 = Math.min(n, st.idleProv); n -= w1;
        var w2 = Math.min(n, st.idleOd); n -= w2;
        st.idleProv -= w1; st.busyProv += w1;
        st.idleOd -= w2; st.busyOd += w2;
        if (w1) doneProv[k + durSteps] += w1;
        if (w2) doneOd[k + durSteps] += w2;
        // 4b. cold starts: limited by the concurrency cap and the scaling-rate bucket
        var room = Math.max(0, cap - (st.busyProv + st.busyOd));
        var cold = Math.min(n, room, Math.floor(st.tokens + 1e-9));
        n -= cold;
        st.tokens -= cold;
        st.busyOd += cold;
        st.initialising += cold;
        if (cold) { doneOd[k + coldSteps + durSteps] += cold; initDone[k + coldSteps] += cold; }
        // 4c. what is left is throttled (429)
        var byCap = Math.min(n, Math.max(0, cap - (st.busyProv + st.busyOd)) === 0 ? n : 0);
        var byRate = n - byCap;
        var thr = n + overRps;
        totals.warm += w1 + w2; totals.warmProv += w1; totals.cold += cold; totals.served += w1 + w2 + cold;
        sc.warm += w1 + w2; sc.warmProv += w1; sc.cold += cold;
        tk.warm += w1 + w2; tk.cold += cold;
        if (thr) {
          totals.throttled += thr; totals.throttledByCap += byCap; totals.throttledByRate += byRate; totals.throttledByRps += overRps;
          sc.throttled += thr; sc.byCap += byCap; sc.byRate += byRate; sc.byRps += overRps;
          tk.throttled += thr;
          lastLimitKind = byCap ? capKind : byRate ? 'rate' : 'rps';
          if (c.invocation === 'async') {
            var att = g.attempt + 1;
            var waitS = Math.min(RULES.asyncRetryMaxS, RULES.asyncRetryFirstS * Math.pow(2, att - 1));
            asyncQ.push({ due: k + Math.round(waitS * 1000 / STEP_MS), n: thr, attempt: att });
          }
        }
        if (cold) mark('first-cold', t, 'First cold start: no environment existed, so Lambda created one and ran ' + (c.snapStart ? 'a SnapStart restore (' + sec(c.restoreMs) + ')' : 'its Init phase (' + sec(c.initMs) + ')') + ' before the handler.');
        if (w1 && st.idleProv === 0 && P > 0) mark('prov-full', t, 'All ' + fmt(P) + ' provisioned environments are busy. Further requests spill over to on-demand environments, which start cold.');
        if (byRate) mark('rate', t, 'The scaling rate ran out: Lambda can add only 1,000 new environments per 10 seconds per function (refilled at about 100 a second), so the rest were throttled even though concurrency was below the limit.');
        if (byCap) mark('cap-' + capKind, t, 'Concurrency reached the ' + (capKind === 'reserved' ? 'reserved concurrency of ' + fmt(cap) : 'account concurrency limit of ' + fmt(cap)) + '. Requests that find no free environment are throttled with 429 errors' + (c.invocation === 'async' ? ' and go back to the event queue for a retry.' : '; the caller must retry.'));
        if (overRps) mark('rps', t, 'More than ' + fmt(rpsCap) + ' requests a second (10 times the concurrency limit of ' + fmt(cap) + ') arrived, so the excess was throttled even with free concurrency.');
      }
      // 5. the scaling bucket refills continuously
      st.tokens = Math.min(RULES.scalingBucket, st.tokens + RULES.scalingRefillPerSec * dt);
      // 6. record
      var conc = st.busyProv + st.busyOd;
      totals.busySteps += conc;
      if (conc > tk.conc) { tk.conc = conc; tk.concProv = st.busyProv; tk.init = st.initialising; }
      tk.tokens = st.tokens;
      var qn = asyncQ.reduce(function (s, x) { return s + x.n; }, 0);
      tk.queue = qn;
      sc.maxConc = Math.max(sc.maxConc, conc);
      sc.provBusyMax = Math.max(sc.provBusyMax, st.busyProv);
      sc.sumConc += conc; sc.n += 1;
      sc.queueEnd = qn;
      sc.tokensMin = Math.min(sc.tokensMin, st.tokens);
    }
    seconds.forEach(function (s) { s.avgConc = s.n ? s.sumConc / s.n : 0; delete s.sumConc; });
    var maxConc = 0;
    ticks.forEach(function (x) { maxConc = Math.max(maxConc, x.conc); });
    totals.maxConc = maxConc;
    totals.pendingAsync = asyncQ.reduce(function (s, x) { return s + x.n; }, 0);
    totals.coldShare = totals.served ? totals.cold / totals.served : 0;
    var res = { cfg: c, issues: norm.issues, ticks: ticks, seconds: seconds, totals: totals, events: events.sort(function (a, b) { return a.t - b.t; }),
      limits: { cap: cap, capKind: capKind, rpsCap: rpsCap, provisioned: P, bucket: RULES.scalingBucket, coldMs: coldMs }, tickMs: TICK_MS };
    res.littles = littles(res);
    seconds.forEach(function (s, i) { s.text = explainSecond(res, s, i); });
    return res;
  }

  /* Little's law over the last steady stretch of the run: L = lambda x W. */
  function littles(res) {
    var c = res.cfg, secs = res.seconds;
    var endT = c.seconds;
    var from = Math.floor(endT * 0.5), to = endT;
    var warmUp = Math.ceil((c.durationMs + res.limits.coldMs) / 1000) + 3;
    if (c.arrival.mode === 'burst' && c.arrival.peak !== c.arrival.rate) {
      var a0 = c.arrival.start + warmUp, a1 = Math.min(endT, c.arrival.start + c.arrival.length);
      if (a1 - a0 >= 5) { from = a0; to = a1; } // the steady part of the burst
      else { from = Math.max(a1 + warmUp, Math.floor((a1 + endT) / 2)); to = endT; }
    }
    from = Math.min(from, to - 2);
    var win = secs.filter(function (s) { return s.t >= from && s.t < to; });
    var endT2 = to;
    var n = win.length || 1;
    var served = win.reduce(function (s, x) { return s + x.warm + x.cold; }, 0) / n;
    var cold = win.reduce(function (s, x) { return s + x.cold; }, 0);
    var all = win.reduce(function (s, x) { return s + x.warm + x.cold; }, 0) || 1;
    var W = c.durationMs / 1000 + (cold / all) * (res.limits.coldMs / 1000);
    var L = win.reduce(function (s, x) { return s + x.avgConc; }, 0) / n;
    var arrivals = win.reduce(function (s, x) { return s + x.arrivals; }, 0) / n;
    var out = { from: from, to: endT2, lambda: served, arrivals: arrivals, W: W, formula: served * W, simulated: L, demand: arrivals * c.durationMs / 1000 };
    out.text = 'From ' + from + ' s to ' + endT2 + ' s Lambda served ' + fmt(served, 1) + ' requests a second, and each kept an environment busy for ' + fmt(W * 1000) + ' ms on average' + (cold ? ' (including cold starts)' : '') + '. Little\'s law: concurrency L = λ × W = ' + fmt(served, 1) + ' × ' + fmt(W, 3) + ' s = ' + fmt(out.formula, 1) + '. The simulation averaged ' + fmt(L, 1) + ' concurrent executions.' +
      (arrivals - served > 0.5 ? ' Demand was ' + fmt(arrivals, 1) + ' requests a second, which would need ' + fmt(out.demand, 1) + ' concurrent executions; the difference was throttled.' : '');
    return out;
  }

  function limitName(res, kind) {
    if (kind === 'reserved') return 'the reserved concurrency of ' + fmt(res.limits.cap);
    if (kind === 'account') return 'the account limit of ' + fmt(res.limits.cap);
    if (kind === 'rate') return 'the scaling rate (1,000 new environments per 10 seconds)';
    return 'the requests-per-second limit (' + fmt(res.limits.rpsCap) + ')';
  }

  function explainSecond(res, s, i) {
    var c = res.cfg;
    var parts = [];
    var prev = res.seconds[i - 1];
    var label = s.t + '–' + (s.t + 1) + ' s: ';
    if (c.arrival.mode === 'burst' && s.t === c.arrival.start && c.arrival.peak !== c.arrival.rate) parts.push('The ' + (c.arrival.peak > c.arrival.rate ? 'burst starts' : 'traffic drops') + ': arrivals jump from ' + fmt(c.arrival.rate) + ' to ' + fmt(c.arrival.peak) + ' a second.');
    if (c.arrival.mode === 'burst' && s.t === c.arrival.start + c.arrival.length && c.arrival.peak !== c.arrival.rate) parts.push('The burst ends: arrivals return to ' + fmt(c.arrival.rate) + ' a second. The extra environments stay warm (Lambda reclaims idle ones later, which this run does not show).');
    var arr = plural(s.arrivals, 'request') + ' arrived' + (s.retries ? ' and ' + plural(s.retries, 'throttled event') + ' came back from the async queue for a retry' : '') + '.';
    parts.push(arr);
    var served = s.warm + s.cold;
    if (served) {
      if (s.cold && s.warm) parts.push(fmt(s.warm) + ' ran on warm environments' + (s.warmProv ? ' (' + fmt(s.warmProv) + ' on provisioned concurrency)' : '') + ' and ' + fmt(s.cold) + ' needed new ones: cold starts that add ' + sec(res.limits.coldMs) + (c.snapStart ? ' (SnapStart restore)' : ' (Init)') + ' before the handler runs.');
      else if (s.cold) parts.push('All ' + fmt(s.cold) + ' served requests needed new environments: cold starts that add ' + sec(res.limits.coldMs) + (c.snapStart ? ' (SnapStart restore)' : ' (Init)') + '.');
      else parts.push('All ' + fmt(s.warm) + ' ran on warm environments' + (s.warmProv === s.warm && s.warm ? ' from provisioned concurrency' : s.warmProv ? ' (' + fmt(s.warmProv) + ' provisioned)' : '') + ', so no cold starts.');
    }
    if (s.throttled) {
      var why = s.byCap ? limitName(res, res.limits.capKind) : s.byRate ? limitName(res, 'rate') : limitName(res, 'rps');
      parts.push(fmt(s.throttled) + ' were throttled (429) by ' + why + (c.invocation === 'async' ? '; they wait in the event queue and are retried after 1 s, then 2 s, 4 s and so on (up to 5 minutes).' : '; a synchronous caller gets the error and must retry.'));
    }
    parts.push('Concurrency peaked at ' + fmt(s.maxConc) + (prev && s.maxConc > prev.maxConc * 1.5 && s.cold ? ', higher than requests per second × duration because each cold environment is busy for ' + (c.snapStart ? 'the SnapStart restore' : 'Init') + ' plus the handler' : '') + '.');
    if (c.invocation === 'async' && s.queueEnd) parts.push(plural(s.queueEnd, 'event') + ' still wait in the queue.');
    return label + parts.join(' ');
  }

  // ------------------------------------------------------------------ presets
  var BASE = { arrival: { mode: 'constant', rate: 50, peak: 400, start: 20, length: 30 }, durationMs: 200, memoryMb: 1024, runtime: 'java', initMs: 2000, snapStart: false, restoreMs: 400,
    accountLimit: 1000, reserved: null, provisioned: 0, invocation: 'sync', seconds: 60 };
  function merge(over) { var c = clone(BASE); Object.keys(over || {}).forEach(function (k) { c[k] = k === 'arrival' ? Object.assign(c.arrival, over.arrival) : over[k]; }); return c; }
  var PRESETS = {
    'default': { title: 'Steady traffic', intro: 'kl-place-order (Java 25, 1,024 MB) takes 50 requests a second at 200 ms each. After the first few cold starts every request reuses a warm environment, and concurrency settles at 50 × 0.2 = 10.', cfg: merge({}) },
    'burst-cold-starts': { title: 'Festival-sale burst', intro: 'Traffic jumps from 5 to 400 requests a second at 20 s. Lambda creates environments as fast as requests need them, and every new one starts cold, so concurrency overshoots while the Init phases run.', cfg: merge({ arrival: { mode: 'burst', rate: 5, peak: 400, start: 20, length: 30 }, seconds: 90 }) },
    'reserved-throttle': { title: 'Reserved concurrency caps the function', intro: 'Reserved concurrency of 20 protects the database behind kl-place-order. At 150 requests a second × 200 ms the function needs 30, so about a third of the requests are throttled.', cfg: merge({ arrival: { mode: 'constant', rate: 150 }, reserved: 20 }) },
    'provisioned': { title: 'Provisioned concurrency for the burst', intro: 'Fifty pre-initialised environments absorb the start of the burst with no cold starts. Beyond 50 concurrent requests the function spills over to on-demand environments, which start cold. Provisioned concurrency is billed every hour it is configured.', cfg: merge({ arrival: { mode: 'burst', rate: 5, peak: 400, start: 20, length: 30 }, provisioned: 50, seconds: 90 }) },
    'snapstart': { title: 'The same burst with SnapStart', intro: 'SnapStart (Java) resumes new environments from a snapshot taken when the version was published, so a cold start costs a restore of about 400 ms (an assumption you can change) instead of a 2 s Init.', cfg: merge({ arrival: { mode: 'burst', rate: 5, peak: 400, start: 20, length: 30 }, snapStart: true, seconds: 90 }) },
    'littles-law': { title: 'Little\'s law', intro: 'Concurrency = arrival rate × duration. At 100 requests a second × 300 ms the function needs 30 concurrent executions; when traffic doubles at 40 s it needs 60.', cfg: merge({ arrival: { mode: 'burst', rate: 100, peak: 200, start: 40, length: 40 }, durationMs: 300, runtime: 'python', memoryMb: 512, initMs: 600, seconds: 80 }) }
  };
  function preset(id) { var p = PRESETS[id] || PRESETS['default']; return { id: PRESETS[id] ? id : 'default', title: p.title, intro: p.intro, cfg: clone(p.cfg) }; }

  /* Cost of provisioned concurrency per hour, if the price is known (COURSE.facts.prices). */
  function provisionedHourly(cfg, prices) {
    var p = prices && prices['lambda.provisioned.gbsecond.x86'];
    if (!p || typeof p.usd !== 'number' || !cfg.provisioned) return null;
    var gb = cfg.memoryMb / 1024;
    return { usd: cfg.provisioned * gb * 3600 * p.usd, id: 'lambda.provisioned.gbsecond.x86', gbSeconds: cfg.provisioned * gb * 3600 };
  }

  var api = { RULES: RULES, RUNTIMES: RUNTIMES, STEP_MS: STEP_MS, TICK_MS: TICK_MS, simulate: simulate, normalise: normalise, initEstimate: initEstimate,
    preset: preset, presets: Object.keys(PRESETS), provisionedHourly: provisionedHourly, rateAt: rateAt, fmt: fmt };
  root.LambdaSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

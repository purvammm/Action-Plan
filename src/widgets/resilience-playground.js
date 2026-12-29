// Resilience playground (lesson 11.4). A checkout goes gateway → order-service → payment-service →
// PaySetu. The learner sets how PaySetu misbehaves during a 60-second incident and which timeouts, retries,
// jitter, retry budget, circuit breaker and bulkhead the layers have, predicts, and steps through charts of
// success rate, latency, retry amplification and breaker state. A seeded discrete-event simulation:
// research/models/resilience-playground.md documents every assumption.
{
  const ID = 'resilience-playground';
  // ---------------------------------------------------------------- the model
  // A seeded discrete-event simulation of one checkout path: client → gateway → order-service →
  // payment-service → PaySetu, documented in research/models/resilience-playground.md. Same settings,
  // same seed, same chart.
  const D = {
    duration: 120, incidentFrom: 30, incidentTo: 90,
    hop: 5,                                     // ms per hop between our services
    timeouts: { gateway: 1800, order: 1500, payment: 1000 },
    base: 200, multiplier: 2, jitter: 0.5,      // back-off 200 ms, 400 ms; jitter = ±50 % (randomized-wait-factor)
    budgetRatio: 0.1, budgetMax: 10,            // retry budget: 0.1 token per call, at most 10 tokens
    breaker: { window: 10, minimum: 5, threshold: 0.5, openMs: 2000, halfOpenCalls: 2 },
    bulkhead: 20,
    healthy: { median: 150, sigma: 0.4, errors: 0 },
    errorLatency: 50,                           // a 503 comes back fast
    capacity: 60,                               // PaySetu serves 60 calls at once before it queues
    maxSlowdown: 4,                             // queueing makes it at most 4 times slower
  };

  // The numbers the learner may change, with the defaults of lesson 11.4 and labs/m11-saga.
  const NUMBERS = [
    { key: 'readTimeout', label: 'Read timeout to PaySetu', unit: 'ms', min: 200, max: 3000, step: 50, def: D.timeouts.payment },
    { key: 'retryCount', label: 'Retries of a PaySetu call', unit: '', min: 1, max: 3, step: 1, def: 2, note: 'when only payment-service retries' },
    { key: 'brWindow', label: 'Breaker window', unit: 'calls', min: 2, max: 100, step: 1, def: D.breaker.window },
    { key: 'brMinimum', label: 'Breaker minimum', unit: 'calls', min: 1, max: 100, step: 1, def: D.breaker.minimum },
    { key: 'brThreshold', label: 'Breaker failure threshold', unit: '%', min: 1, max: 100, step: 1, def: D.breaker.threshold * 100 },
    { key: 'brOpenMs', label: 'Breaker open for', unit: 'ms', min: 500, max: 30000, step: 500, def: D.breaker.openMs },
    { key: 'brHalfOpen', label: 'Breaker half-open trials', unit: 'calls', min: 1, max: 10, step: 1, def: D.breaker.halfOpenCalls },
    { key: 'bulkheadLimit', label: 'Bulkhead limit', unit: 'calls', min: 1, max: 200, step: 1, def: D.bulkhead },
  ];
  const NUMBER_DEFAULTS = Object.fromEntries(NUMBERS.map((n) => [n.key, n.def]));
  // A whole number inside the field's range, or its default when the value is not a number.
  const clampNumber = (n, v) => {
    const x = Math.round(Number(v) / n.step) * n.step;
    return Number.isFinite(x) ? Math.min(n.max, Math.max(n.min, x)) : n.def;
  };

  function simulate(cfg) {
    const c = { rps: 20, latency: 1500, errors: 0, timeouts: true, retries: 'every', jitter: false, budget: false, breaker: false, bulkhead: false, ...NUMBER_DEFAULTS, ...cfg };
    for (const n of NUMBERS) c[n.key] = clampNumber(n, c[n.key]);
    // The seed leaves the numbers out on purpose: changing only a number keeps the seed, so the customers
    // arrive at exactly the same moments (they are drawn first) and two runs differ by the policy.
    const rng = U.rng(U.hash(JSON.stringify(['resilience-playground', c.rps, c.latency, c.errors, c.timeouts, c.retries, c.jitter, c.budget, c.breaker, c.bulkhead])));
    const normal = () => {
      const u = Math.max(1e-12, rng());
      const v = rng();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const N = D.duration;
    const m = { arrivals: new Array(N).fill(0), ok: new Array(N).fill(0), pending: new Array(N).fill(0), failed: new Array(N).fill(0), lat: Array.from({ length: N }, () => []), calls: new Array(N).fill(0), timeouts: new Array(N).fill(0), errors503: new Array(N).fill(0), rejectedBreaker: new Array(N).fill(0), rejectedBulkhead: new Array(N).fill(0), retries: new Array(N).fill(0), inflight: new Array(N).fill(0), budgetDenied: new Array(N).fill(0) };
    const sec = (t) => Math.min(N - 1, Math.max(0, Math.floor(t / 1000)));
    // heap of timed actions
    const heap = [];
    let seq = 0;
    const less = (a, b) => a.t < b.t || (a.t === b.t && a.n < b.n);
    const at = (t, fn) => {
      heap.push({ t, n: seq++, fn });
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!less(heap[i], heap[p])) break;
        [heap[i], heap[p]] = [heap[p], heap[i]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let k = i;
          if (l < heap.length && less(heap[l], heap[k])) k = l;
          if (r < heap.length && less(heap[r], heap[k])) k = r;
          if (k === i) break;
          [heap[i], heap[k]] = [heap[k], heap[i]];
          i = k;
        }
      }
      return top;
    };
    const incident = (t) => t >= D.incidentFrom * 1000 && t < D.incidentTo * 1000;
    // --- PaySetu
    let paysetuInflight = 0;
    let clientInflight = 0;
    let peakInflight = 0;
    function paysetuAnswer(t) {
      const inc = incident(t);
      const errors = inc ? c.errors / 100 : D.healthy.errors;
      const median = inc ? c.latency : D.healthy.median;
      if (rng() < errors) return { ok: false, ms: D.errorLatency };
      const load = Math.min(D.maxSlowdown, Math.max(1, paysetuInflight / D.capacity));
      return { ok: true, ms: Math.round(median * Math.exp(D.healthy.sigma * normal()) * load) };
    }
    // --- the circuit breaker around payment-service's PaySetu client (Resilience4j semantics)
    const br = { state: 'CLOSED', window: [], openedAt: 0, trials: 0, trialResults: [], transitions: [{ t: 0, state: 'CLOSED' }] };
    const toState = (s, t) => {
      br.state = s;
      br.transitions.push({ t, state: s });
    };
    function permit(t) {
      if (!c.breaker) return true;
      if (br.state === 'OPEN') {
        if (t - br.openedAt < c.brOpenMs) return false;
        toState('HALF_OPEN', t);
        br.trials = 0;
        br.trialResults = [];
      }
      if (br.state === 'HALF_OPEN') {
        if (br.trials >= c.brHalfOpen) return false;
        br.trials++;
      }
      return true;
    }
    function recordOutcome(ok, t) {
      if (!c.breaker) return;
      if (br.state === 'HALF_OPEN') {
        br.trialResults.push(ok);
        if (br.trialResults.length >= c.brHalfOpen) {
          const rate = br.trialResults.filter((x) => !x).length / br.trialResults.length;
          if (rate >= c.brThreshold / 100) {
            toState('OPEN', t);
            br.openedAt = t;
          } else {
            toState('CLOSED', t);
            br.window = [];
          }
        }
        return;
      }
      if (br.state !== 'CLOSED') return;
      br.window.push(ok);
      if (br.window.length > c.brWindow) br.window.shift();
      // Resilience4j, count-based: the minimum never exceeds the window size.
      if (br.window.length >= Math.min(c.brMinimum, c.brWindow)) {
        const rate = br.window.filter((x) => !x).length / br.window.length;
        if (rate >= c.brThreshold / 100) {
          toState('OPEN', t);
          br.openedAt = t;
          br.window = [];
        }
      }
    }
    // --- one PaySetu call from payment-service, with its read timeout, breaker and bulkhead
    function paysetuCall(req, t, cb) {
      if (!permit(t)) {
        m.rejectedBreaker[sec(t)]++;
        return at(t + 1, () => cb('rejected', t + 1));
      }
      if (c.bulkhead && clientInflight >= c.bulkheadLimit) {
        m.rejectedBulkhead[sec(t)]++;
        if (c.breaker && br.state === 'HALF_OPEN') br.trials--;
        return at(t + 1, () => cb('rejected', t + 1));
      }
      clientInflight++;
      paysetuInflight++;
      peakInflight = Math.max(peakInflight, paysetuInflight);
      m.inflight[sec(t)] = Math.max(m.inflight[sec(t)], paysetuInflight);
      m.calls[sec(t)]++;
      req.calls++;
      const a = paysetuAnswer(t);
      at(t + a.ms, () => paysetuInflight--);
      const limit = c.timeouts ? c.readTimeout : Infinity;
      if (a.ms > limit) {
        at(t + limit, () => {
          clientInflight--;
          m.timeouts[sec(t + limit)]++;
          recordOutcome(false, t + limit);
          cb('timeout', t + limit);
        });
      } else {
        at(t + a.ms, () => {
          clientInflight--;
          if (!a.ok) m.errors503[sec(t + a.ms)]++;
          recordOutcome(a.ok, t + a.ms);
          cb(a.ok ? 'ok' : 'error', t + a.ms);
        });
      }
    }
    // --- a caller with a timeout and a retry policy
    const budgets = { gateway: D.budgetMax, order: D.budgetMax, payment: D.budgetMax };
    // payment-service alone retries PaySetu as often as the learner set (default 2). With every layer retrying,
    // each layer retries twice, as in lesson 11.4's recorded storm; this also bounds the run's cost.
    const retriesAt = (layer) => (c.retries === 'every' ? 2 : c.retries === 'one' && layer === 'payment' ? c.retryCount : 0);
    function withPolicy(layer, t, invoke, cb) {
      const maxRetries = retriesAt(layer);
      const timeout = c.timeouts && layer !== 'payment' ? D.timeouts[layer] : Infinity;
      let attempt = 0;
      const tryOnce = (ta) => {
        attempt++;
        if (c.budget) budgets[layer] = Math.min(D.budgetMax, budgets[layer] + D.budgetRatio);
        let settled = false;
        if (timeout !== Infinity) {
          at(ta + timeout, () => {
            if (settled) return;
            settled = true;
            done('timeout', ta + timeout);
          });
        }
        invoke(ta, (res, tr) => {
          if (settled) return; // an orphan: the caller gave up, the work went on
          settled = true;
          done(res, tr);
        });
      };
      const done = (res, tr) => {
        const retryable = res === 'error' || res === 'timeout';
        if (!retryable || attempt > maxRetries) return cb(res, tr);
        if (c.budget) {
          if (budgets[layer] < 1) {
            m.budgetDenied[sec(tr)]++;
            return cb(res, tr);
          }
          budgets[layer] -= 1;
        }
        m.retries[sec(tr)]++;
        const base = D.base * D.multiplier ** (attempt - 1);
        const wait = c.jitter ? base * (1 - D.jitter + 2 * D.jitter * rng()) : base;
        at(tr + wait, () => tryOnce(tr + wait));
      };
      tryOnce(t);
    }
    // payment-service: retries PaySetu; an open breaker or a full bulkhead answers PENDING at once
    const payment = (req, t, cb) => withPolicy('payment', t, (ta, k) => paysetuCall(req, ta, k), (res, tr) => cb(res === 'ok' ? 'ok' : res === 'rejected' ? 'pending' : 'error', tr + D.hop));
    const order = (req, t, cb) => withPolicy('order', t, (ta, k) => at(ta + D.hop, () => payment(req, ta + D.hop, k)), (res, tr) => cb(res, tr + D.hop));
    const gateway = (req, t, cb) => withPolicy('gateway', t, (ta, k) => at(ta + D.hop, () => order(req, ta + D.hop, k)), (res, tr) => cb(res, tr + D.hop));
    // --- the customers: a Poisson stream for the whole run
    let t = 0;
    let requests = 0;
    const reqs = [];
    for (;;) {
      t += (-Math.log(Math.max(1e-12, rng())) / c.rps) * 1000;
      if (t >= N * 1000) break;
      const t0 = t;
      requests++;
      m.arrivals[sec(t0)]++;
      const req = { t0, calls: 0 };
      reqs.push(req);
      at(t0, () => gateway(req, t0, (res, tEnd) => {
        const s0 = sec(t0);
        if (res === 'ok') m.ok[s0]++;
        else if (res === 'pending') m.pending[s0]++;
        else m.failed[s0]++;
        m.lat[s0].push(tEnd - t0);
      }));
    }
    let guard = 0;
    while (heap.length) {
      pop().fn();
      if (++guard > 3e6) throw new Error('the simulation did not settle');
    }
    // --- per-second series; amplification counts every PaySetu call a checkout caused, orphans included
    const perReq = new Array(N).fill(0);
    let maxCalls = 0;
    for (const r of reqs) {
      perReq[sec(r.t0)] += r.calls;
      maxCalls = Math.max(maxCalls, r.calls);
    }
    const pct = (a, b) => (b ? (100 * a) / b : null);
    const q = (arr, p) => {
      if (!arr.length) return null;
      const s = [...arr].sort((x, y) => x - y);
      return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
    };
    const series = {
      success: m.arrivals.map((a, i) => pct(m.ok[i], a)),
      pendingShare: m.arrivals.map((a, i) => pct(m.pending[i], a)),
      p95: m.lat.map((l) => q(l, 95)),
      p50: m.lat.map((l) => q(l, 50)),
      amplification: m.arrivals.map((a, i) => (a ? perReq[i] / a : null)),
    };
    const breakerAt = (time) => {
      let s = 'CLOSED';
      for (const x of br.transitions) if (x.t <= time) s = x.state;
      return s;
    };
    const sum = (arr, from, to) => arr.slice(from, to).reduce((x, y) => x + y, 0);
    function window(from, to) {
      const arrivals = sum(m.arrivals, from, to);
      const lats = m.lat.slice(from, to).flat();
      const amps = series.amplification.slice(from, to).filter((x, i) => x != null && m.arrivals[from + i] >= 3);
      return {
        from, to, arrivals,
        success: pct(sum(m.ok, from, to), arrivals),
        pending: pct(sum(m.pending, from, to), arrivals),
        failed: pct(sum(m.failed, from, to), arrivals),
        p50: q(lats, 50), p95: q(lats, 95), p99: q(lats, 99),
        calls: sum(m.calls, from, to),
        amplification: arrivals ? sum(perReq, from, to) / arrivals : 0,
        maxCalls: Math.max(0, ...reqs.filter((r) => r.t0 >= from * 1000 && r.t0 < to * 1000).map((r) => r.calls)),
        peakAmplification: amps.length ? Math.max(...amps) : 0,
        timeouts: sum(m.timeouts, from, to), errors503: sum(m.errors503, from, to), retries: sum(m.retries, from, to),
        rejectedBreaker: sum(m.rejectedBreaker, from, to), rejectedBulkhead: sum(m.rejectedBulkhead, from, to), budgetDenied: sum(m.budgetDenied, from, to),
        peakInflight: Math.max(0, ...m.inflight.slice(from, to)),
        transitions: br.transitions.filter((x) => x.t >= from * 1000 && x.t < to * 1000 && x.t > 0),
      };
    }
    const amps = series.amplification.filter((x, i) => x != null && m.arrivals[i] >= 3);
    return {
      config: c, requests, events: guard, series, m, transitions: br.transitions, breakerAt, window,
      phases: { before: window(0, D.incidentFrom), during: window(D.incidentFrom, D.incidentTo), after: window(D.incidentTo, N) },
      peakAmplification: amps.length ? Math.max(...amps) : 0,
      maxCalls,
      opened: br.transitions.some((x) => x.state === 'OPEN'),
      peakInflight,
    };
  }

  // The worst case of the lesson's recorded storm: PaySetu down, every layer retrying twice.
  function storm(layers, retries) {
    return (retries + 1) ** layers;
  }

  const INCIDENTS = [
    { id: 'slow', label: 'Slow: answers take 1.5 s', v: { latency: 1500, errors: 0 } },
    { id: 'failing', label: 'Failing: 70 % fast 503s', v: { latency: 200, errors: 70 } },
    { id: 'down', label: 'Down: every call 503', v: { latency: 150, errors: 100 } },
  ];
  // Each ready-made setting also puts the numbers back to their defaults.
  const POLICIES = [
    { id: 'storm', label: 'The incident: every layer retries', v: { timeouts: true, retries: 'every', jitter: false, budget: false, breaker: false, bulkhead: false, ...NUMBER_DEFAULTS } },
    { id: 'lesson', label: 'Lesson 11.4\'s settings', v: { timeouts: true, retries: 'one', jitter: true, budget: true, breaker: true, bulkhead: true, ...NUMBER_DEFAULTS } },
    { id: 'none', label: 'Nothing configured', v: { timeouts: false, retries: 'none', jitter: false, budget: false, breaker: false, bulkhead: false, ...NUMBER_DEFAULTS } },
  ];
  const DEFAULTS = { rps: 20, latency: 1500, errors: 0, timeouts: true, retries: 'every', jitter: false, budget: false, breaker: false, bulkhead: false, ...NUMBER_DEFAULTS };
  const SUCCESS_BANDS = [['high', 'Almost all (90 % or more)', 90, 101], ['most', 'Most (50 to 90 %)', 50, 90], ['few', 'Few (10 to 50 %)', 10, 50], ['none', 'Almost none (under 10 %)', -1, 10]];
  const CALL_BANDS = [['1', '1', 0, 1.5], ['3', '2 or 3', 1.5, 3.5], ['9', '4 to 9', 3.5, 9.5], ['27', '10 or more', 9.5, 1e9]];
  // 1000 → "1 s", 1250 → "1.25 s", 800 → "800 ms"
  const dur = (ms) => (ms >= 1000 ? `${(ms / 1000).toLocaleString('en-GB')} s` : `${ms} ms`);
  // The back-off waits before each retry: 200 ms, then 400 ms, ...
  const waitsText = (n) => {
    const w = Array.from({ length: n }, (_, i) => `${D.base * D.multiplier ** i} ms`);
    return w.length === 1 ? w[0] : `${w.slice(0, -1).join(', ')}, then ${w[w.length - 1]}`;
  };
  const COUNT_WORDS = ['no', 'one', 'two', 'three'];
  const band = (bands, x) => bands.find(([, , lo, hi]) => x >= lo && x < hi)[0];
  const r0 = (x) => (x == null ? '–' : Math.round(x).toLocaleString('en-GB'));
  const pc = (x) => (x == null ? '–' : `${Math.round(x)} %`);
  const s1 = (x) => (x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('en-GB'));

  Widgets.register(ID, {
    title: 'Resilience playground',
    source: 'Simulated with a documented model: seeded discrete-event simulation of gateway, order-service, payment-service and PaySetu (research/models/resilience-playground.md)',
    model: { simulate, D, storm },
    mount(el, ctx) {
      const { h } = ctx;
      const uid = U.uid('res');
      const saved = ctx.load() || {};
      const s = { ...DEFAULTS, ...saved };
      if (![10, 15, 20].includes(s.rps)) s.rps = DEFAULTS.rps;
      for (const n of NUMBERS) s[n.key] = clampNumber(n, s[n.key]);
      let stepper = null;
      let run = null;
      let cursor = 0;
      let ro = null;

      const chips = (items, onPick, label) => h('div', { class: 'chip-row w-res-presets', role: 'group', 'aria-label': label }, items.map((p) => h('button', { type: 'button', class: 'chip', 'data-p': p.id, 'aria-pressed': 'false', text: p.label, on: { click: () => onPick(p) } })));
      const incidentChips = chips(INCIDENTS, (p) => { Object.assign(s, p.v); changed(); ctx.announce(`${p.label} loaded.`); }, 'Ready-made incidents');
      const policyChips = chips(POLICIES, (p) => { Object.assign(s, p.v); changed(); ctx.announce(`${p.label} loaded.`); }, 'Ready-made settings');
      const range = (key, label, min, max, step, unit) => {
        const id = `${uid}-${key}`;
        const out = h('output', { for: id, class: 'w-res-out num', id: `${id}-o` });
        const input = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(s[key]), 'aria-describedby': `${id}-o` });
        input.addEventListener('input', () => {
          s[key] = Number(input.value);
          out.textContent = `${s[key].toLocaleString('en-GB')} ${unit}`;
          changed(false);
        });
        out.textContent = `${s[key].toLocaleString('en-GB')} ${unit}`;
        return { el: h('div', { class: 'field w-res-range' }, h('label', { for: id }, label, ' ', out), input), input, out, unit };
      };
      const lat = range('latency', 'Median answer time', 100, 3000, 50, 'ms');
      const err = range('errors', 'Share of calls that fail fast with 503', 0, 100, 5, '%');
      const rpsSel = h('select', { id: `${uid}-rps` }, [10, 15, 20].map((v) => h('option', { value: String(v), text: `${v} checkouts per second`, selected: v === s.rps })));
      rpsSel.addEventListener('change', () => { s.rps = Number(rpsSel.value); changed(); });
      // A switch with a description that follows the numbers below.
      const toggle = (key, label, desc) => {
        const id = `${uid}-${key}`;
        const box = h('input', { type: 'checkbox', id, checked: !!s[key] });
        box.addEventListener('change', () => { s[key] = box.checked; changed(); });
        const text = h('span');
        return { el: h('label', { class: 'check w-res-toggle', for: id }, box, h('span', null, h('strong', { text: `${label}. ` }), text)), box, key, text, desc };
      };
      const toggles = [
        toggle('timeouts', 'Timeouts', () => `gateway → order-service 1.8 s, order-service → payment-service 1.5 s, payment-service → PaySetu ${dur(s.readTimeout)}.`),
        toggle('jitter', 'Jitter', () => `each back-off wait (${waitsText(s.retries === 'one' ? s.retryCount : 2)}) moves by up to ±50 % at random.`),
        toggle('budget', 'Retry budget', () => 'each layer may retry at most 10 % of its calls (0.1 token per call, 1 token per retry, at most 10 saved).'),
        toggle('breaker', 'Circuit breaker', () => `around PaySetu: count-based window of ${s.brWindow}, at least ${Math.min(s.brMinimum, s.brWindow)} calls, opens at ${s.brThreshold} % failures, open ${dur(s.brOpenMs)}, ${s.brHalfOpen} trial call${s.brHalfOpen === 1 ? '' : 's'}.`),
        toggle('bulkhead', 'Bulkhead', () => `at most ${s.bulkheadLimit} PaySetu call${s.bulkheadLimit === 1 ? '' : 's'} in flight from payment-service; the next one is rejected at once.`),
      ];
      // The learner's own numbers (lesson 11.4's exercise): applied on change, kept inside each range.
      const numberInputs = NUMBERS.map((n) => {
        const id = `${uid}-n-${n.key}`;
        const input = h('input', { type: 'number', id, min: String(n.min), max: String(n.max), step: String(n.step), value: String(s[n.key]), inputmode: 'numeric', 'aria-describedby': `${id}-r` });
        input.addEventListener('change', () => {
          s[n.key] = clampNumber(n, input.value);
          changed();
        });
        const rangeText = `${n.min.toLocaleString('en-GB')} to ${n.max.toLocaleString('en-GB')}${n.unit ? ` ${n.unit}` : ''}, default ${n.def.toLocaleString('en-GB')}${n.note ? `; ${n.note}` : ''}`;
        return { n, input, el: h('div', { class: 'field w-res-num' }, h('label', { for: id, text: n.unit ? `${n.label} (${n.unit})` : n.label }), input, h('span', { class: 'hint', id: `${id}-r`, text: rangeText })) };
      });
      const numbersReset = h('button', { type: 'button', class: 'btn btn-sm', text: 'Back to the default numbers' });
      numbersReset.addEventListener('click', () => {
        Object.assign(s, NUMBER_DEFAULTS);
        changed();
        ctx.announce('The numbers are back to their defaults.');
      });
      const numbersBox = h('details', { class: 'acc w-res-numbers' }, h('summary', { text: 'Your numbers: timeouts, retries, breaker and bulkhead' }), h('div', { class: 'acc-body' }, h('p', { class: 'small', text: 'Test your own settings against a slow and a failing PaySetu. The switches above decide whether a defence is on; these numbers size it. The defaults come from lesson 11.4 and labs/m11-saga; a value outside its range is moved to the nearest end.' }), h('div', { class: 'w-res-nums' }, numberInputs.map((x) => x.el)), h('div', { class: 'btn-row' }, numbersReset)));
      const retryLabel = h('p', { class: 'w-res-label', id: `${uid}-rl`, text: 'Retries' });
      const retryHint = h('p', { class: 'small muted w-res-hint', id: `${uid}-rh` });
      const retrySeg = h('div', { class: 'seg w-res-retries', role: 'group', 'aria-labelledby': `${uid}-rl`, 'aria-describedby': `${uid}-rh` }, [['none', 'No retries'], ['one', 'payment-service only'], ['every', 'Every layer']].map(([v, t]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': v === s.retries ? 'true' : 'false', text: t })));
      for (const b of retrySeg.querySelectorAll('button')) b.addEventListener('click', () => { s.retries = b.dataset.v; changed(); });
      const q = (name, legend, options) => h('fieldset', { class: 'w-res-fs', 'data-q': name }, h('legend', { text: legend }), h('div', { class: 'w-res-choices' }, options.map(([v, t]) => h('label', { class: 'w-res-choice' }, h('input', { type: 'radio', name: `${uid}-${name}`, value: v, on: { change: clearReveal } }), h('span', { text: t })))));
      const predict = h('div', { class: 'w-res-predict-rows' }, q('success', 'During the incident, how many checkouts succeed?', SUCCESS_BANDS.map(([v, t]) => [v, t])), q('calls', 'At most, how many PaySetu calls does one checkout cause?', CALL_BANDS.map(([v, t]) => [v, t])), q('breaker', 'Does the circuit breaker open?', [['yes', 'Yes'], ['no', 'No']]));
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Run 120 seconds');
      const feedback = h('div', { class: 'w-res-feedback', 'aria-live': 'polite' });
      const charts = h('div', { class: 'w-res-charts' });
      const reveal = h('section', { class: 'w-res-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Step through the two minutes' }));

      function sync() {
        lat.input.value = String(s.latency);
        lat.out.textContent = `${s.latency.toLocaleString('en-GB')} ms`;
        err.input.value = String(s.errors);
        err.out.textContent = `${s.errors} %`;
        rpsSel.value = String(s.rps);
        for (const t of toggles) {
          t.box.checked = !!s[t.key];
          t.text.innerHTML = ctx.inline(t.desc());
        }
        for (const x of numberInputs) x.input.value = String(s[x.n.key]);
        retryHint.textContent = `payment-service only: ${COUNT_WORDS[s.retryCount]} retries, after ${waitsText(s.retryCount)}. Every layer: two in each layer, as in the recorded storm.`;
        for (const b of retrySeg.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === s.retries ? 'true' : 'false');
        for (const b of incidentChips.querySelectorAll('button')) {
          const p = INCIDENTS.find((x) => x.id === b.dataset.p);
          b.setAttribute('aria-pressed', p.v.latency === s.latency && p.v.errors === s.errors ? 'true' : 'false');
        }
        for (const b of policyChips.querySelectorAll('button')) {
          const p = POLICIES.find((x) => x.id === b.dataset.p);
          b.setAttribute('aria-pressed', Object.entries(p.v).every(([k, v]) => s[k] === v) ? 'true' : 'false');
        }
      }
      function changed(resync = true) {
        ctx.save({ ...s });
        if (resync) sync();
        else for (const b of incidentChips.querySelectorAll('button')) {
          const p = INCIDENTS.find((x) => x.id === b.dataset.p);
          b.setAttribute('aria-pressed', p.v.latency === s.latency && p.v.errors === s.errors ? 'true' : 'false');
        }
        clearReveal();
      }
      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-res-feedback';
        reveal.hidden = true;
        run = null;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }

      // ---- charts, drawn at the container's real width so the text stays readable on a phone
      const NS = 'http://www.w3.org/2000/svg';
      const sv = (tag, attrs, text) => {
        const e = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
        if (text != null) e.textContent = text;
        return e;
      };
      function frame(W, H, padL, label, yTicks, fmtY, yMax) {
        const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'w-res-svg', role: 'img', 'aria-label': label });
        const x = (sec) => padL + ((W - padL - 8) * sec) / D.duration;
        const y = (v) => 8 + (H - 30) * (1 - Math.min(1, v / yMax));
        svg.append(sv('rect', { x: x(D.incidentFrom), y: 6, width: x(D.incidentTo) - x(D.incidentFrom), height: H - 32, class: 'w-res-incident' }));
        svg.append(sv('text', { x: (x(D.incidentFrom) + x(D.incidentTo)) / 2, y: 18, 'text-anchor': 'middle', class: 'w-res-incident-label' }, 'incident'));
        for (const v of yTicks) {
          svg.append(sv('line', { x1: padL, x2: W - 8, y1: y(v), y2: y(v), class: 'w-res-grid' }));
          svg.append(sv('text', { x: padL - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'w-res-tick' }, fmtY(v)));
        }
        for (const sec of [0, 30, 60, 90, 120]) svg.append(sv('text', { x: x(sec), y: H - 8, 'text-anchor': sec === 0 ? 'start' : sec === 120 ? 'end' : 'middle', class: 'w-res-tick' }, `${sec} s`));
        return { svg, x, y };
      }
      function pathOf(values, x, y, upTo) {
        let d = '';
        let pen = false;
        values.forEach((v, i) => {
          if (i >= upTo || v == null) {
            pen = false;
            return;
          }
          d += `${pen ? 'L' : 'M'}${x(i + 0.5).toFixed(1)},${y(v).toFixed(1)}`;
          pen = true;
        });
        return d;
      }
      function lineChart(W, title, values, yMax, ticks, fmtY, cls, summary, upTo) {
        const H = 150;
        const f = frame(W, H, 44, `${title}. ${summary}`, ticks, fmtY, yMax);
        f.svg.append(sv('path', { d: pathOf(values, f.x, f.y, upTo), class: `w-res-line ${cls}` }));
        if (upTo < D.duration) f.svg.append(sv('line', { x1: f.x(upTo), x2: f.x(upTo), y1: 6, y2: H - 26, class: 'w-res-cursor' }));
        return h('figure', { class: 'w-res-chart' }, h('figcaption', null, h('strong', { text: title })), f.svg, h('p', { class: 'small w-res-sum', text: summary }));
      }
      function breakerChart(W, r, upTo) {
        const H = 74;
        const padL = 44;
        const x = (sec) => padL + ((W - padL - 8) * sec) / D.duration;
        const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'w-res-svg', role: 'img' });
        const tr = r.transitions;
        const spans = [];
        for (let i = 0; i < tr.length; i++) {
          const from = tr[i].t / 1000;
          const to = i + 1 < tr.length ? tr[i + 1].t / 1000 : D.duration;
          spans.push({ state: tr[i].state, from: Math.min(from, upTo), to: Math.min(to, upTo) });
        }
        if (!s.breaker) {
          spans.length = 0;
          svg.append(sv('rect', { x: x(0), y: 10, width: Math.max(0.8, x(upTo) - x(0)), height: 30, class: 'w-res-state is-none' }));
          if (x(upTo) - x(0) > 130) svg.append(sv('text', { x: x(0) + 6, y: 30, class: 'w-res-state-label' }, 'no breaker configured'));
        }
        for (const sp of spans) {
          if (sp.to <= sp.from) continue;
          svg.append(sv('rect', { x: x(sp.from), y: 10, width: Math.max(0.8, x(sp.to) - x(sp.from)), height: 30, class: `w-res-state is-${sp.state.toLowerCase()}` }));
          if (x(sp.to) - x(sp.from) > 54) svg.append(sv('text', { x: x(sp.from) + 4, y: 30, class: `w-res-state-label is-${sp.state.toLowerCase()}` }, sp.state));
        }
        for (const sec of [0, 30, 60, 90, 120]) svg.append(sv('text', { x: x(sec), y: H - 8, 'text-anchor': sec === 0 ? 'start' : sec === 120 ? 'end' : 'middle', class: 'w-res-tick' }, `${sec} s`));
        const opens = tr.filter((t) => t.state === 'OPEN').length;
        const halfs = tr.filter((t) => t.state === 'HALF_OPEN').length;
        const summary = s.breaker ? (opens ? `The breaker opened ${opens} time${opens > 1 ? 's' : ''}, first at ${(tr.find((t) => t.state === 'OPEN').t / 1000).toFixed(1)} s, and went half-open ${halfs} time${halfs === 1 ? '' : 's'}; it was ${r.breakerAt(D.duration * 1000 - 1)} at the end.` : `The breaker stayed CLOSED: the failure rate never reached ${s.brThreshold} % of at least ${Math.min(s.brMinimum, s.brWindow)} recorded calls.`) : 'No circuit breaker is configured, so calls keep going to PaySetu whatever it answers.';
        svg.setAttribute('aria-label', `Circuit-breaker state over time. ${summary}`);
        const legend = h('span', { class: 'w-res-legend' }, ['closed', 'open', 'half_open'].map((k) => h('span', null, h('i', { class: `w-res-key is-${k}`, 'aria-hidden': 'true' }), k.toUpperCase())));
        const caption = h('figcaption', null, h('strong', { text: 'Circuit-breaker state' }), legend);
        return h('figure', { class: 'w-res-chart' }, caption, svg, h('p', { class: 'small w-res-sum', text: summary }));
      }
      function phaseLine(name, w, f) {
        return `${name} ${f(w)}`;
      }
      function drawCharts(upTo) {
        if (!run) return;
        cursor = upTo;
        const W = Math.max(280, Math.floor(charts.clientWidth || 600));
        const ph = run.phases;
        const sumSuccess = `Checkouts that succeeded: ${pc(ph.before.success)} before the incident, ${pc(ph.during.success)} during it, ${pc(ph.after.success)} after it${ph.during.pending ? `; ${pc(ph.during.pending)} during it got a fast PENDING instead` : ''}.`;
        const p95max = Math.max(1, ...run.series.p95.filter((v) => v != null));
        const latTop = p95max <= 500 ? 500 : p95max <= 2000 ? 2000 : p95max <= 6000 ? 6000 : Math.ceil(p95max / 5000) * 5000;
        const sumLat = `p95 latency of checkouts: ${r0(ph.before.p95)} ms before, ${r0(ph.during.p95)} ms during, ${r0(ph.after.p95)} ms after the incident.`;
        const ampTop = run.peakAmplification <= 3 ? 3 : run.peakAmplification <= 9 ? 9 : run.peakAmplification <= 27 ? 27 : Math.ceil(run.peakAmplification / 30) * 30;
        const sumAmp = `PaySetu calls per checkout, orphaned retries included: ${s1(ph.before.amplification)} before, ${s1(ph.during.amplification)} during (one checkout caused at most ${run.window(D.incidentFrom, D.incidentTo).maxCalls}), ${s1(ph.after.amplification)} after.`;
        charts.replaceChildren(
          lineChart(W, 'Success rate', run.series.success, 100, [0, 50, 100], (v) => `${v} %`, 'is-success', sumSuccess, upTo),
          lineChart(W, 'Latency, p95', run.series.p95, latTop, [0, latTop / 2, latTop], (v) => (v >= 1000 ? `${v / 1000} s` : `${v} ms`), 'is-latency', sumLat, upTo),
          lineChart(W, 'Retry amplification', run.series.amplification, ampTop, [0, ampTop / 3, ampTop], (v) => `${Math.round(v * 10) / 10}×`, 'is-amp', sumAmp, upTo),
          breakerChart(W, run, upTo),
        );
      }
      function windowText(w) {
        const phase = w.to <= D.incidentFrom ? 'before the incident' : w.from >= D.incidentTo ? 'after the incident' : 'during the incident';
        const parts = [];
        if (w.from === D.incidentFrom) parts.push(`The incident starts: PaySetu now answers in about ${s.latency.toLocaleString('en-GB')} ms and fails ${s.errors} % of calls fast with 503.`);
        if (w.from === D.incidentTo) parts.push('PaySetu is healthy again: about 150 ms, no errors.');
        if (w.from === 0) parts.push(`${s.rps} checkouts a second; PaySetu answers in about 150 ms.`);
        parts.push(`Checkouts started ${phase}: ${pc(w.success)} succeeded${w.pending ? `, ${pc(w.pending)} got a fast PENDING` : ''}${w.failed ? `, ${pc(w.failed)} failed` : ''}; p95 ${r0(w.p95)} ms.`);
        parts.push(`PaySetu received ${r0(w.calls)} calls, ${s1(w.amplification)} per checkout${w.maxCalls > 1 ? ` (at most ${w.maxCalls} for one checkout)` : ''}.`);
        const bits = [];
        if (w.timeouts) bits.push(`${r0(w.timeouts)} read timeouts`);
        if (w.errors503) bits.push(`${r0(w.errors503)} 503s`);
        if (w.retries) bits.push(`${r0(w.retries)} retries`);
        if (w.budgetDenied) bits.push(`${r0(w.budgetDenied)} retries refused by the budget`);
        if (w.rejectedBreaker) bits.push(`${r0(w.rejectedBreaker)} calls failed fast by the open breaker`);
        if (w.rejectedBulkhead) bits.push(`${r0(w.rejectedBulkhead)} calls rejected by the bulkhead`);
        if (bits.length) parts.push(`${bits.join(', ')}.`.replace(/^./, (c) => c.toUpperCase()));
        if (w.transitions.length) parts.push(`Breaker: ${w.transitions.slice(0, 4).map((t) => `${t.state} at ${(t.t / 1000).toFixed(1)} s`).join(', ')}${w.transitions.length > 4 ? `, and ${w.transitions.length - 4} more changes` : ''}.`);
        if (w.peakInflight > D.capacity) parts.push(`Up to ${r0(w.peakInflight)} calls were in flight at PaySetu, above the ${D.capacity} it serves at once, so it slowed down further: abandoned calls still cost it work.`);
        return parts.join(' ');
      }
      function summaryText(r) {
        const d = r.phases.during;
        const lines = [];
        if (!s.timeouts && s.latency > 1000) lines.push('Without timeouts a slow PaySetu is not a failure: nothing retries and no breaker opens, but every checkout waits as long as PaySetu does.');
        const k = s.retryCount + 1;
        if (s.retries === 'every') lines.push(`Retries in every layer multiply: one checkout caused up to ${r.maxCalls} PaySetu calls, and the worst case is 3 × 3 × 3 = 27, the lesson's recorded storm.`);
        if (s.retries === 'one') lines.push(`One retry layer caps a checkout at ${k} PaySetu calls.`);
        if (s.timeouts && s.readTimeout >= D.timeouts.order) lines.push(`PaySetu's read timeout (${dur(s.readTimeout)}) is not below order-service's ${dur(D.timeouts.order)}: when PaySetu is slow, order-service gives up first and payment-service's call carries on as an orphan.`);
        if (s.breaker && r.opened) lines.push(`The open breaker answered PENDING within milliseconds and cut PaySetu's load to ${s1(d.amplification)} calls per checkout during the incident.`);
        if (s.bulkhead && d.rejectedBulkhead) lines.push(`The bulkhead rejected ${r0(d.rejectedBulkhead)} calls, so a slow PaySetu could never hold more than ${s.bulkheadLimit} of payment-service's calls.`);
        const after = r.phases.after;
        if (after.success != null && after.success < 95) {
          const closed = r.transitions.find((x) => x.t >= D.incidentTo * 1000 && x.state === 'CLOSED');
          if (s.breaker && after.pending > after.failed) lines.push(`After the incident, ${pc(after.pending)} of the checkouts still got a fast PENDING until the breaker's trial calls succeeded${closed ? ` and it closed at ${(closed.t / 1000).toFixed(1)} s` : ''}.`);
          else lines.push(`After the incident only ${pc(after.success)} succeeded: the backlog of retries and abandoned calls kept PaySetu slow.`);
        }
        return lines.join(' ') || 'Compare the three phases in the charts.';
      }

      function start() {
        const a = predict.querySelector(`input[name="${uid}-success"]:checked`)?.value;
        const b = predict.querySelector(`input[name="${uid}-calls"]:checked`)?.value;
        const c = predict.querySelector(`input[name="${uid}-breaker"]:checked`)?.value;
        if (!a || !b || !c) {
          feedback.className = 'w-res-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Answer all three questions first: commit to a prediction before you see the charts.' }));
          ctx.announce('Answer all three questions first.');
          return;
        }
        const r = simulate(s);
        run = r;
        const succ = r.phases.during.success ?? 0;
        const realA = band(SUCCESS_BANDS, succ);
        const maxCalls = r.window(D.incidentFrom, D.incidentTo).maxCalls;
        const realB = band(CALL_BANDS, maxCalls);
        const realC = r.opened ? 'yes' : 'no';
        const items = [
          { ok: a === realA, html: ctx.inline(`Success: ${a === realA ? 'right' : 'not quite'}. **${pc(succ)}** of the checkouts started during the incident succeeded.`) },
          { ok: b === realB, html: ctx.inline(`Calls: ${b === realB ? 'right' : 'not quite'}. One checkout caused at most **${maxCalls}** PaySetu call${maxCalls === 1 ? '' : 's'}.`) },
          { ok: c === realC, html: ctx.inline(`Breaker: ${c === realC ? 'right' : 'not quite'}. ${s.breaker ? (r.opened ? 'It opened.' : 'It never opened.') : 'None is configured, so it cannot open.'}`) },
        ];
        const right = items.filter((x) => x.ok).length;
        feedback.className = `w-res-feedback ${right === 3 ? 'ok' : 'bad'}`;
        feedback.replaceChildren(...items.map((x) => h('p', { class: ['w-res-verdict', x.ok ? 'ok' : 'bad'] }, ctx.icon(x.ok ? 'check' : 'close'), h('span', { html: x.html }))), h('p', { html: ctx.inline(summaryText(r)) }));
        ctx.announce(`${right} of 3 predictions right.`);
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        const steps = [];
        for (let from = 0; from < D.duration; from += 10) {
          const w = r.window(from, from + 10);
          steps.push({ title: `${from} to ${from + 10} s`, explain: windowText(w), run: () => drawCharts(from + 10) });
        }
        steps.push({ title: 'The whole run', explain: `${summaryText(r)} Same settings, same seed: run it again and the charts are identical.`, run: () => drawCharts(D.duration) });
        stepper = ctx.stepper({ label: 'The simulated two minutes, ten seconds at a time', intervalMs: 1800, onReset: () => drawCharts(0), steps });
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', text: `${r.requests.toLocaleString('en-GB')} checkouts, simulated. Each step shows ten more seconds. Play, Step or the right arrow key moves on; R resets.` }), stepper, charts);
        reveal.hidden = false;
        drawCharts(0);
      }
      runBtn.addEventListener('click', start);
      if (typeof ResizeObserver === 'function') {
        let last = 0;
        ro = new ResizeObserver(() => {
          const w = Math.floor(charts.clientWidth);
          if (run && Math.abs(w - last) > 4) {
            last = w;
            drawCharts(cursor);
          }
        });
        ro.observe(charts);
      }

      el.append(
        h('p', { class: 'w-res-intro', html: ctx.inline('A checkout goes gateway → order-service → payment-service → PaySetu. The simulation covers two minutes, and from 30 s to 90 s PaySetu has an incident. Choose how PaySetu misbehaves and which resilience settings the layers have, predict, then step through the charts. The model is seeded: the same settings always draw the same charts.') }),
        h('section', { class: 'w-res-setup', 'aria-labelledby': `${uid}-s1` }, h('h4', { id: `${uid}-s1`, text: '1. Set up the incident and the defences' }),
          h('div', { class: 'w-res-grid' },
            h('fieldset', { class: 'w-res-group' }, h('legend', { text: 'PaySetu during the incident' }), incidentChips, lat.el, err.el, h('div', { class: 'field' }, h('label', { for: `${uid}-rps`, text: 'Traffic' }), rpsSel)),
            h('fieldset', { class: 'w-res-group' }, h('legend', { text: 'Resilience settings' }), policyChips, retryLabel, retrySeg, retryHint, toggles.map((t) => t.el))),
          numbersBox),
        h('section', { class: 'w-res-predict', 'aria-labelledby': `${uid}-s2` }, h('h4', { id: `${uid}-s2`, text: '2. Predict' }), predict, h('div', { class: 'btn-row' }, runBtn), feedback),
        reveal,
        h('p', { class: 'small muted w-res-meta', text: 'A model, not a recording: PaySetu\'s answer times are log-normal around the median you set, it slows down when more than 60 calls are in flight, and every number above is documented in research/models/resilience-playground.md. The default timeout, retry, breaker and bulkhead numbers follow lesson 11.4 and labs/m11-saga; change them under Your numbers.' }),
      );
      sync();
      return {
        destroy() {
          if (stepper) stepper.destroy();
          if (ro) ro.disconnect();
        },
      };
    },
  });
}

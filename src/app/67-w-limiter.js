/* Widget "rate-limiter": five rate limiters on one request trace (BRIEF A8 #8; SDModels.limiter, docs/MODELS.md §9
   and §11). Real algorithms on a seeded trace, mirrored by the lesson 9.8 solution (labs/mc/02-rate-limiter).
   Built on SD.wkit (59-w-kit.js). Token bucket, leaky bucket (as a meter), fixed window, sliding log and sliding
   window counter decide every request of the same trace; a timeline shows allowed and rejected requests with the
   window edges, and a table the busiest window, the disagreement with the exact sliding log and the memory per key.
   The learner predicts first, then sets the limits to meet a stated policy and the widget checks them against the
   trace. Embed keys: the model's (algorithms, limit, windowMs, capacity, refill, trace, count, rate, burstSize,
   burstGapMs, quietMs, keys, seed, logLimit) plus preset=<id>. The policy to meet is the first limit and windowMs. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;

  const RUN_SECONDS = 8;
  const SHORT = { 'token-bucket': 'Token bucket', 'leaky-bucket': 'Leaky bucket', 'fixed-window': 'Fixed window', 'sliding-log': 'Sliding log', 'sliding-window-counter': 'Sliding counter' };
  const LONG = { 'token-bucket': 'Token bucket', 'leaky-bucket': 'Leaky bucket (meter)', 'fixed-window': 'Fixed window', 'sliding-log': 'Sliding log (exact)', 'sliding-window-counter': 'Sliding window counter' };
  const PRESETS = [
    { id: 'edge', label: 'Bursts at window edges', ask: { kind: 'max', algo: 'fixed-window' },
      about: 'The SangamLink API allows 10 requests a second per key. A client sends bursts of 16 requests that straddle the edges between fixed one-second windows.',
      config: { trace: 'edge', count: 120, burstSize: 16, burstGapMs: 10, limit: 10, windowMs: 1000, capacity: 10, refill: 10 } },
    { id: 'steady', label: '15 a second against 10', ask: { kind: 'max', algo: 'token-bucket' },
      about: 'A client sends about 15 requests a second, steadily, against a policy of 10 a second. The token bucket holds 10 tokens and refills 10 a second.',
      config: { trace: 'steady', count: 150, rate: 15, limit: 10, windowMs: 1000, capacity: 10, refill: 10 } },
    { id: 'bursty', label: 'Bursts after quiet spells', ask: { kind: 'allowed', algo: 'token-bucket' },
      about: 'A batch job sends 16 requests in quick succession, then waits 1.5 to 3 seconds. The policy is still 10 a second.',
      config: { trace: 'bursty', count: 128, burstSize: 16, burstGapMs: 10, quietMs: 1500, limit: 10, windowMs: 1000, capacity: 10, refill: 10 } },
    { id: 'keys', label: 'Memory for 50 keys', ask: { kind: 'memory' },
      about: '50 API keys share 200 requests a second, each with its own limiter. What does each algorithm keep in memory per key?',
      config: { trace: 'steady', count: 2000, rate: 200, keys: 50, limit: 10, windowMs: 1000, capacity: 10, refill: 10 } },
  ];
  const ASSUMPTIONS = [
    'Token bucket: starts full and adds refill × elapsed seconds before each request (up to the capacity); a request takes one token or is rejected.',
    'Leaky bucket as a meter: a level drains at the leak rate; a request is allowed if level + 1 ≤ capacity. With the same numbers it decides exactly like the token bucket.',
    'Fixed window: a counter per window [k × window, (k + 1) × window). Sliding log: the timestamps allowed in the last window, which is exact. Sliding window counter: previous window × the share it still overlaps + the current window, compared with the limit.',
    'Rejected requests never count against a limit. One limiter per API key; times are integer milliseconds from the start of the trace (seeded).',
    'Memory per key counts the state only: buckets 16 bytes, fixed window 12, sliding counter 16, sliding log 8 bytes per kept timestamp (at its peak). Key strings and map entries come on top.',
    'The policy check counts the most requests a limiter allowed for one key inside any window of the policy’s length, sliding over the whole trace.',
    'The lesson 9.8 Java solution makes the same decisions on the same seeded traces (node tools/compare-models.mjs compares them).',
  ];

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const L = root.SDModels && root.SDModels.limiter;
    if (!K || !L || !root.SDModels.core) throw new Error('This build has no rate-limiter model (SDModels.limiter) or widget toolkit (SD.wkit).');
    const c = root.SDModels.core;
    const id = K.uid('wrl');
    const msT = (x) => (x >= 10000 ? `${c.fmtNum(x / 1000, 3)} s` : `${c.fmtNum(Math.round(x))} ms`);
    /** "second" for a 1,000 ms window, "minute" for 60,000, else "1,500 ms window". */
    const per = (w) => (w === 1000 ? 'second' : w === 60000 ? 'minute' : `${msT(w)} window`);

    // Embed keys: preset=<id> picks a scenario; every other key is a model key (MODELS.md §11).
    const given = Object.assign({}, config || {});
    delete given.id;
    const presetKey = given.preset != null ? String(given.preset) : null;
    delete given.preset;
    const notes = [];
    let base = PRESETS.find((p) => p.id === presetKey) || null;
    if (presetKey && !base) notes.push(`rate-limiter: preset "${presetKey}" is not one of ${PRESETS.map((p) => p.id).join(', ')} (ignored)`);
    const scenarios = PRESETS.slice();
    if (Object.keys(given).length) {
      scenarios.unshift({ id: 'lesson', label: 'This lesson’s trace', about: base ? base.about : '', ask: base ? base.ask : { kind: 'max', algo: 'fixed-window' }, config: Object.assign({}, base ? base.config : {}, given) });
      base = scenarios[0];
    }
    let scn = base || scenarios[0];

    // ---------------------------------------------------------------- state
    let raw0 = null;
    let cfg = null;
    let warnings = [];
    let policy = { limit: 10, windowMs: 1000 };
    let st = null;
    let done = false;
    let acc = 0;
    let lastDraw = 0;
    let view = { mode: 'close', v0: 0 };    // 'close': 40% of a window; 'two': two windows; 'all': the whole trace
    let checked = null;                      // the last policy check: { params, rows, ok, exact }
    let loggedCheck = false;

    el.innerHTML = String(html`<div class="wk wrl" data-testid="widget-rate-limiter">
      <div class="wk-top"><div data-presets></div>${K.honest(el, { label: 'Real algorithms on a seeded trace', model: 'SDModels.limiter: the five algorithms as the lesson 9.8 solution implements them, on one seeded request trace (MODELS.md §9).', assumptions: ASSUMPTIONS })}</div>
      <div data-devnote></div>
      <p class="wk-intro" data-about></p>
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint wrl-left"><p class="wk-section-title">The trace</p><form data-settings novalidate aria-label="Trace settings"></form></div>
        <div class="wrl-main">
          <p class="wrl-policy" data-policy></p>
          <section data-predict aria-label="Your prediction"></section>
          <section class="wk-panel wrl-task" data-task aria-label="Meet the policy" hidden></section>
          <div data-transport></div>
          <div class="wk-panel wrl-chart-panel">
            <div class="wrl-chart-head"><p class="wk-section-title">Allowed and rejected requests on the timeline</p>
              <div class="wrl-view" data-viewbar></div></div>
            <div class="wk-chart-box" data-chart></div>
            <ul class="wk-legend wrl-legend" data-legend></ul>
          </div>
          <section class="wk-panel wrl-results" aria-label="Results per limiter"><p class="wk-section-title" data-results-title>Results per limiter</p><div data-results></div><p class="wk-small wk-muted" data-memnote></p></section>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const $ = (s) => el.querySelector(s);
    const box = {
      presets: $('[data-presets]'), devnote: $('[data-devnote]'), about: $('[data-about]'), settings: $('[data-settings]'), policy: $('[data-policy]'), predict: $('[data-predict]'),
      task: $('[data-task]'), transport: $('[data-transport]'), chart: $('[data-chart]'), viewbar: $('[data-viewbar]'), legend: $('[data-legend]'), results: $('[data-results]'), resultsTitle: $('[data-results-title]'),
      memnote: $('[data-memnote]'), log: $('[data-log]'),
    };
    const log = K.log(box.log, { label: 'Each request, decided five ways', limit: 6, empty: 'Press Step to send one request through every limiter, or Play to send the whole trace.' });

    function build(settings, keepPolicy) {
      raw0 = settings;
      const r = K.config(L.params, settings, 'rate-limiter');
      warnings = r.warnings.concat(notes);
      st = L.create(r.config);
      warnings.push(...st.warnings);
      cfg = st.config;
      if (!keepPolicy) policy = { limit: cfg.limit, windowMs: cfg.windowMs };
      done = false;
      acc = 0;
    }
    build(Object.assign({}, scn.config));
    const traceEnd = () => (st.trace.length ? st.trace[st.trace.length - 1].t : 0);
    const params = () => ({ limit: cfg.limit, windowMs: cfg.windowMs, capacity: cfg.capacity, refill: cfg.refill });
    const exactAllowed = () => L.decide('sliding-log', { limit: policy.limit, windowMs: policy.windowMs }, st.trace).filter(Boolean).length;
    function policyRows(s) {
      return st.algorithms.map((a) => {
        const r = s.results[a];
        const chk = L.checkPolicy(s.trace, r.decisions, policy);
        return { a, r, max: chk.max, at: chk.at, ok: chk.ok };
      });
    }

    // ---------------------------------------------------------------- the prediction
    function askSpec() {
      const ask = scn.ask || { kind: 'max', algo: 'fixed-window' };
      const win = per(policy.windowMs);
      if (ask.kind === 'memory') {
        return { question: `${c.fmtNum(cfg.keys)} keys, each with its own limiters. Which algorithm keeps the most bytes per key?`, fields: [{ key: 'algo', label: 'Most memory per key', kind: 'choice', options: st.algorithms.map((a) => ({ value: a, label: SHORT[a] })) }] };
      }
      if (ask.kind === 'allowed') {
        return { question: `${c.fmtNum(st.trace.length)} requests in bursts of ${cfg.burstSize}. The ${LONG[ask.algo].toLowerCase()} holds ${c.fmtNum(cfg.capacity)} and refills ${c.fmtNum(cfg.refill)} a second. How many of the ${c.fmtNum(st.trace.length)} requests will it allow?`, fields: [{ key: 'n', label: `Allowed by the ${SHORT[ask.algo].toLowerCase()}`, kind: 'number', min: 0, max: st.trace.length, placeholder: 'for example 80' }] };
      }
      const how = ask.algo === 'fixed-window' ? `counts up to ${cfg.limit} in each fixed ${per(cfg.windowMs)}` : ask.algo === 'token-bucket' ? `holds ${c.fmtNum(cfg.capacity)} tokens and refills ${c.fmtNum(cfg.refill)} a second` : `allows ${cfg.limit} per ${per(cfg.windowMs)}`;
      return { question: `The policy: at most ${policy.limit} requests in any ${win}. The ${LONG[ask.algo].toLowerCase()} ${how}. In the busiest ${win} of this trace, how many requests will it let through?`, fields: [{ key: 'n', label: `Most in any ${win}`, kind: 'number', min: 0, max: 1000000, placeholder: `for example ${policy.limit}` }] };
    }
    const predict = K.predict(box.predict, Object.assign({
      ctx, commitLabel: 'Commit and send the trace', skipLabel: 'Send without predicting',
      onCommit() { tr.play(); },
      onAgain() { restart(); },
    }, askSpec()));

    const tr = K.transport(box.transport, {
      ctx, label: 'Trace controls', speeds: [0.5, 1, 2, 4, 8], speed: 1,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Send without predicting.'); },
      onTick(dt, speed) {
        acc += (dt * speed * Math.max(5, st.trace.length / RUN_SECONDS)) / 1000;
        let n = Math.floor(acc);
        acc -= n;
        let ev = null;
        while (n-- > 0 && st.i < st.trace.length) ev = L.step(st);
        if (ev) log.push(ev.text);
        if (st.i >= st.trace.length) { finish(); return false; }
        const now = performance.now();
        if (now - lastDraw > 60) { lastDraw = now; follow(); draw(); }
        return true;
      },
      onSkip() { L.run(st); finish(); return false; },
      onStep() {
        const ev = L.step(st);
        if (ev) log.push(ev.text);
        if (!ev || st.i >= st.trace.length) { finish(); return false; }
        follow();
        draw();
        return true;
      },
      onReset() { restart(); },
      onChange(playing) { log.busy(playing); if (!playing && !done && st.i) { draw(); log.push(`Paused after ${c.fmtNum(st.i)} of ${c.fmtNum(st.trace.length)} requests.`, 'info'); } },
    });

    function finish() {
      if (done) { draw(); return; }
      if (st.i < st.trace.length) L.run(st);
      done = true;
      tr.done(true);
      log.busy(false);
      const s = L.snapshot(st);
      const rows = policyRows(s);
      const over = rows.filter((x) => !x.ok);
      log.push(`All ${c.fmtNum(s.total)} requests decided. ${over.length ? `Over the policy: ${over.map((x) => `${SHORT[x.a].toLowerCase()} (${x.max} in one window)`).join(', ')}.` : 'Every limiter met the policy.'}`, over.length ? 'warn' : 'ok');
      if (!checked) focusBusiest(rows);
      draw();
      reveal(s, rows);
      openTask();
    }
    function reveal(s, rows) {
      const stt = predict.state();
      if (stt === 'open' || checked) return;
      const ask = scn.ask || { kind: 'max', algo: 'fixed-window' };
      const v = predict.values() || {};
      const win = per(policy.windowMs);
      let ok = null;
      let title;
      const body = [];
      if (ask.kind === 'memory') {
        const most = st.algorithms.slice().sort((a, b) => s.results[b].memoryPerKey - s.results[a].memoryPerKey)[0];
        if (stt !== 'skipped') ok = v.algo === most;
        title = `${SHORT[most]}: ${c.fmtNum(s.results[most].memoryPerKey, 3)} bytes per key`;
        if (stt !== 'skipped') body.push(html`<p>You chose the ${SHORT[v.algo].toLowerCase()}.</p>`);
        body.push(html`<p>The sliding log keeps a timestamp (8 bytes) for every request it allowed in the last ${win}, up to ${policy.limit} per key, so its memory grows with the limit: ${c.fmtNum(s.results['sliding-log'].memoryBytes)} bytes for ${c.fmtNum(cfg.keys)} keys. The buckets and counters keep two or three numbers per key, whatever the limit: 12 to 16 bytes.</p>`);
      } else if (ask.kind === 'allowed') {
        const real = s.results[ask.algo].allowed;
        const tol = Math.max(2, Math.round(real * 0.1));
        if (stt !== 'skipped') ok = Math.abs(Number(v.n) - real) <= tol;
        title = `The ${SHORT[ask.algo].toLowerCase()} allowed ${c.fmtNum(real)} of ${c.fmtNum(s.total)}`;
        if (stt !== 'skipped') body.push(html`<p>You said ${c.fmtNum(Number(v.n))} (right within ${tol}).</p>`);
        body.push(html`<p>Each burst finds the bucket full again after the quiet spell, so it passes ${c.fmtNum(cfg.capacity)} at once plus the tokens that drip in during the burst, about ${c.fmtNum(Math.round(real / Math.max(1, Math.ceil(s.total / cfg.burstSize))))} a burst; the rest of the burst is rejected.</p>`);
      } else {
        const row = rows.find((x) => x.a === ask.algo) || rows[0];
        const real = row.max;
        const tol = Math.max(1, Math.round(real * 0.15));
        if (stt !== 'skipped') ok = Math.abs(Number(v.n) - real) <= tol;
        title = `The ${SHORT[row.a].toLowerCase()} let ${real} through in one ${win}${real > policy.limit ? `: ${real - policy.limit} over the policy` : ''}`;
        if (stt !== 'skipped') body.push(html`<p>You said ${c.fmtNum(Number(v.n))} (right within ${tol}).${row.at != null ? ` The busiest ${win} starts at ${msT(row.at)}.` : ''}</p>`);
        if (row.a === 'fixed-window') body.push(html`<p>The fixed window resets its counter at every window edge. A burst that straddles an edge gets up to ${cfg.limit} requests before the edge and ${cfg.limit} more after it, so one sliding ${win} can hold up to ${2 * cfg.limit}.</p>`);
        else if (row.a === 'token-bucket' || row.a === 'leaky-bucket') body.push(html`<p>A full bucket passes ${c.fmtNum(cfg.capacity)} at once, and refill adds ${c.fmtNum(cfg.refill * policy.windowMs / 1000, 3)} more within one ${win}: up to ${c.fmtNum(cfg.capacity + cfg.refill * policy.windowMs / 1000, 3)} in a window, more than the ${policy.limit} the policy allows. Capacity is the burst you accept; refill is the long-run rate.</p>`);
        else if (row.a === 'sliding-window-counter') body.push(html`<p>The counter assumes the previous window’s requests were spread evenly, so it can overshoot slightly when they were bunched at its end.</p>`);
      }
      const line = rows.map((x) => html`<li>${SHORT[x.a]}: ${x.max} in its busiest ${win}${x.ok ? '' : html` <strong>(over)</strong>`}</li>`);
      predict.reveal({ ok, title, html: String(html`${body}<ul>${line}</ul>`) });
    }

    // ---------------------------------------------------------------- meet the policy
    function taskHtml() {
      const p = checked ? checked.params : params();
      const win = per(policy.windowMs);
      const f = (k, label, unit, value, hint) => K.numField({ id: `${id}-${k}`, label, unit, value, hint, attrs: { 'data-p': k } });
      return html`<div class="wrl-task-head"><span class="wk-predict-icon" aria-hidden="true">${SD.ui.icon('flag', { size: 18 })}</span><div><p class="wrl-task-title">Meet the policy</p>
          <p class="wk-small">At most <strong>${policy.limit} requests in any ${win}</strong> per key. Set the limiters so that every one of them meets it on this trace, while letting through as many requests as you can.</p></div></div>
        <form class="wrl-task-form" data-task-form novalidate aria-label="Limiter settings to check">
          <div class="wrl-task-fields">
            ${f('limit', 'Limit per window', 'requests', p.limit, 'fixed window, sliding log and counter')}
            ${f('windowMs', 'Window', 'ms', p.windowMs, 'the window those three count in')}
            ${f('capacity', 'Bucket capacity', 'tokens', c.fmtNum(p.capacity, 6), 'the burst a bucket accepts')}
            ${f('refill', 'Refill or leak rate', 'a second', c.fmtNum(p.refill, 6), 'tokens added (or drained) per second')}
          </div>
          <p class="wk-predict-error" data-task-error role="alert" hidden></p>
          <div class="wk-predict-actions">${SD.ui.button({ label: 'Check against the trace', kind: 'primary', size: 'sm', icon: 'check', type: 'submit', testid: 'rl-check' })}${SD.ui.button({ label: 'Back to the scenario’s limits', kind: 'ghost', size: 'sm', icon: 'reset', attrs: { 'data-act': 'task-reset' } })}</div>
        </form>
        <div data-task-result aria-live="polite"></div>`;
    }
    function openTask() {
      if (!box.task.hidden && box.task.dataset.ready === '1') return;
      box.task.hidden = false;
      box.task.dataset.ready = '1';
      box.task.innerHTML = String(taskHtml());
      if (checked) drawCheck();
    }
    function readTask() {
      const out = {};
      const err = box.task.querySelector('[data-task-error]');
      for (const k of ['limit', 'windowMs', 'capacity', 'refill']) {
        const inp = box.task.querySelector(`[data-p="${k}"]`);
        const p = L.params.find((x) => x.key === k);
        const n = U.parseNumber(inp.value, k === 'windowMs' ? 'ms' : null);
        const bad = !Number.isFinite(n) || n < p.min || n > p.max;
        inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) {
          err.hidden = false;
          err.textContent = `${inp.closest('.field').querySelector('label').textContent} must be between ${c.fmtNum(p.min)} and ${c.fmtNum(p.max)}.`;
          inp.focus();
          return null;
        }
        out[k] = p.type === 'int' ? Math.round(n) : n;
      }
      err.hidden = true;
      return out;
    }
    function check() {
      const p = readTask();
      if (!p) return;
      tr.pause();
      build(Object.assign({}, raw0, p), true);
      L.run(st);
      done = true;
      tr.done(true);
      log.busy(false);
      const s = L.snapshot(st);
      const rows = policyRows(s);
      const exact = exactAllowed();
      checked = { params: p, rows, ok: rows.every((x) => x.ok), exact, total: s.total };
      log.clear();
      log.push(`Checked limit ${p.limit} per ${msT(p.windowMs)}, capacity ${c.fmtNum(p.capacity, 4)} and refill ${c.fmtNum(p.refill, 4)} a second: ${checked.ok ? 'every limiter meets the policy' : `${rows.filter((x) => !x.ok).length} limiter${rows.filter((x) => !x.ok).length === 1 ? '' : 's'} break it`}.`, checked.ok ? 'ok' : 'warn');
      if (!loggedCheck && ctx && typeof ctx.log === 'function') { loggedCheck = true; ctx.log(checked.ok); }
      focusBusiest(rows);
      drawCheck();
      drawPolicy();
      draw();
      SD.ui.announce(checked.ok ? 'Every limiter meets the policy.' : 'Some limiters break the policy; the reasons are listed.');
    }
    function advice(x, p) {
      const win = per(policy.windowMs);
      if (x.ok) return '';
      if (x.a === 'fixed-window') return p.windowMs >= policy.windowMs ? `Two fixed windows meet at every edge, so a sliding ${win} can hold two windows’ worth: use at most half the limit per window, or a shorter window.` : 'A sliding window can still touch one more fixed window than it covers: lower the limit per window.';
      if (x.a === 'token-bucket' || x.a === 'leaky-bucket') return `In one ${win} a bucket passes its capacity plus refill × ${c.fmtNum(policy.windowMs / 1000, 3)} s: keep capacity + ${c.fmtNum(policy.windowMs / 1000, 3)} × refill at or below ${policy.limit}.`;
      if (x.a === 'sliding-window-counter') return 'The counter estimates the previous window as evenly spread and overshoots when it was bunched: leave it some headroom below the limit.';
      if (x.a === 'sliding-log') return p.windowMs < policy.windowMs ? `The log only remembers ${msT(p.windowMs)}: give it the policy’s window.` : 'Give the log the policy’s limit.';
      return '';
    }
    function drawCheck() {
      const res = box.task.querySelector('[data-task-result]');
      if (!res || !checked) return;
      const win = per(policy.windowMs);
      const p = checked.params;
      const items = checked.rows.map((x) => html`<li class="${x.ok ? 'is-right' : 'is-wrong'}">${SD.ui.icon(x.ok ? 'check' : 'x', { size: 15 })}<div><p><strong>${SHORT[x.a]}</strong>: at most ${x.max} in any ${win}${x.ok ? '' : html`, <strong>over by ${x.max - policy.limit}</strong> from ${msT(x.at)}`}; allows ${c.fmtNum(x.r.allowed)} of ${c.fmtNum(checked.total)}.</p>${x.ok ? '' : html`<p class="wk-small wk-muted">${advice(x, p)}</p>`}</div></li>`);
      const best = checked.rows.filter((x) => x.ok).sort((a, b) => b.r.allowed - a.r.allowed)[0];
      res.innerHTML = String(html`<div class="wk-verdict ${checked.ok ? 'wk-verdict-ok' : 'wk-verdict-off'}" data-testid="rl-verdict">${SD.ui.icon(checked.ok ? 'check-circle' : 'alert', { size: 18 })}<div>
        <p class="wk-verdict-title">${checked.ok ? 'Every limiter meets the policy' : `${checked.rows.filter((x) => !x.ok).length} of ${checked.rows.length} limiters break the policy`}</p>
        <ul class="wrl-checks">${items}</ul>
        <p>The sliding log with the policy’s own numbers allows ${c.fmtNum(checked.exact)} of ${c.fmtNum(checked.total)}: it rejects only what the policy forces it to.${best ? ` Of your settings, the ${SHORT[best.a].toLowerCase()} lets through the most while meeting the policy (${c.fmtNum(best.r.allowed)}).` : ''}</p>
      </div></div>`);
    }

    // ---------------------------------------------------------------- the timeline
    const ROWS = () => st.algorithms;
    const spanLen = () => (view.mode === 'close' ? Math.max(50, Math.round(policy.windowMs * 0.4)) : 2 * policy.windowMs);
    function span() {
      const end = Math.max(1, traceEnd());
      if (view.mode === 'all') return [0, end + Math.max(10, end * 0.01)];
      return [view.v0, view.v0 + spanLen()];
    }
    /** The zoom that shows single requests best: close-up for bursts and dense traces, two windows otherwise. */
    function defaultZoom() {
      const perWindow = st.trace.length / Math.max(1, traceEnd() / policy.windowMs);
      return cfg.trace !== 'steady' || perWindow > 40 ? 'close' : 'two';
    }
    const lead = () => Math.round(spanLen() * 0.2);
    function focusBusiest(rows) {
      if (view.mode === 'all') return;
      const prefer = (scn.ask && scn.ask.algo) || 'fixed-window';
      const r = rows.find((x) => x.a === prefer && x.at != null) || rows.filter((x) => x.at != null).sort((a, b) => b.max - a.max)[0];
      if (r && r.at != null) view.v0 = Math.max(0, r.at - lead());
    }
    function follow() {
      if (view.mode === 'all' || !st.i) return;
      const t = st.trace[st.i - 1].t;
      const [v0, v1] = span();
      if (t > v1 || t < v0) view.v0 = Math.max(0, t - lead());
    }
    /** The next (or previous) part of the trace that has requests: quiet spells are skipped. */
    function page(dir) {
      const [v0, v1] = span();
      const tr0 = st.trace;
      if (dir > 0) {
        const nx = tr0.find((r) => r.t > v1);
        if (nx) view.v0 = Math.max(0, nx.t - lead());
      } else {
        let pv = null;
        for (const r of tr0) { if (r.t < v0) pv = r; else break; }
        if (pv) view.v0 = Math.max(0, pv.t - spanLen() + lead());
      }
    }
    function viewbarHtml() {
      const [v0, v1] = span();
      const all = view.mode === 'all';
      const before = !all && st.trace.some((r) => r.t < v0);
      const after = !all && st.trace.some((r) => r.t > v1);
      return html`${SD.ui.segmented({ name: `${id}-zoom`, label: 'Zoom', options: [{ value: 'close', label: 'Close-up' }, { value: 'two', label: 'Two windows' }, { value: 'all', label: 'Whole trace' }], value: view.mode, size: 'sm', cls: 'wrl-zoom' })}
        ${SD.ui.button({ label: 'Earlier', icon: 'chevron-left', size: 'sm', kind: 'ghost', disabled: !before, attrs: { 'data-view': 'prev', 'aria-label': 'Earlier requests' } })}${SD.ui.button({ label: 'Later', iconRight: 'chevron', size: 'sm', kind: 'ghost', disabled: !after, attrs: { 'data-view': 'next', 'aria-label': 'Later requests' } })}`;
    }
    function timeline(width) {
      const W = Math.max(280, Math.floor(width));
      const narrow = W < 480;
      const algos = ROWS();
      const labelW = narrow ? 0 : 112;
      const rowH = narrow ? 40 : 32;
      const top = 30;
      const x0 = labelW + 6;
      const pw = W - x0 - 8;
      const nRows = algos.length + 1;
      const H = top + nRows * rowH + 34;
      const [v0, v1] = span();
      const X = (t) => x0 + ((t - v0) / (v1 - v0)) * pw;
      const s = L.snapshot(st);
      const tr0 = st.trace;
      const vis = [];
      for (let i = 0; i < tr0.length; i++) if (tr0[i].t >= v0 && tr0[i].t <= v1) vis.push(i);
      const dense = vis.length > pw / 4;
      const rowsChk = done || st.i ? policyRows(s) : [];
      const pid = K.uid('wrlp');
      const out = [];
      const desc = `${vis.length} requests between ${msT(v0)} and ${msT(v1)}. ${rowsChk.map((x) => `${SHORT[x.a]}: allowed ${x.r.allowed} of ${s.processed}, at most ${x.max} in any ${per(policy.windowMs)}`).join('; ')}.`;
      out.push(`<svg class="wk-chart wrl-svg" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-labelledby="${pid}-t ${pid}-d" focusable="false"><title id="${pid}-t">Allowed and rejected requests, ${esc(msT(v0))} to ${esc(msT(v1))}</title><desc id="${pid}-d">${esc(desc)}</desc>`);
      out.push(`<defs><pattern id="${pid}-over" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="wrl-over-bg"/><rect width="2" height="6" class="wrl-over-fg"/></pattern></defs>`);
      // window edges
      const k0 = Math.ceil(v0 / cfg.windowMs);
      for (let k = k0; k * cfg.windowMs <= v1 && k - k0 < 60; k++) {
        const x = X(k * cfg.windowMs).toFixed(1);
        out.push(`<line class="wrl-edge" x1="${x}" x2="${x}" y1="${top - 8}" y2="${top + nRows * rowH}"/>`);
        if ((v1 - v0) / cfg.windowMs <= (narrow ? 6 : 16)) out.push(`<text class="wk-ch-tick" x="${x}" y="${top - 12}" text-anchor="middle">${esc(k * cfg.windowMs >= 1000 && (k * cfg.windowMs) % 1000 === 0 ? `${c.fmtNum(k * cfg.windowMs / 1000)} s` : `${c.fmtNum(k * cfg.windowMs)} ms`)}</text>`);
      }
      // rows
      const rowY = (r) => top + r * rowH;
      const labels = [{ name: 'Requests', y: rowY(0) }].concat(algos.map((a, i) => ({ name: SHORT[a], y: rowY(i + 1) })));
      labels.forEach((lb, r) => {
        out.push(`<line class="wrl-row" x1="${x0}" x2="${x0 + pw}" y1="${(lb.y + rowH - 6).toFixed(1)}" y2="${(lb.y + rowH - 6).toFixed(1)}"/>`);
        if (narrow) out.push(`<text class="wrl-row-label wrl-halo" x="${x0}" y="${(lb.y + 9).toFixed(1)}">${esc(lb.name)}</text>`);
        else out.push(`<text class="wrl-row-label" x="${labelW}" y="${(lb.y + rowH / 2 + 3).toFixed(1)}" text-anchor="end">${esc(lb.name)}</text>`);
      });
      // the busiest policy window per limiter (a bracket over its row)
      rowsChk.forEach((x, i) => {
        if (x.at == null || x.max === 0) return;
        const a = Math.max(v0, x.at), b = Math.min(v1, x.at + policy.windowMs);
        if (b <= a) return;
        const y = rowY(i + 1) + (narrow ? 12 : 4);
        const xa = X(a), xb = X(b);
        out.push(`<rect class="wrl-busiest${x.ok ? '' : ' is-over'}" x="${xa.toFixed(1)}" y="${y}" width="${Math.max(1, xb - xa).toFixed(1)}" height="${rowH - (narrow ? 18 : 10)}" rx="3"${x.ok ? '' : ` style="fill:url(#${pid}-over)"`}/>`);
        const lab = `${x.max} in one ${per(policy.windowMs)}${x.ok ? '' : ' (over)'}`;
        const lx = Math.min(xb - 3, x0 + pw - 2);
        if (!narrow) out.push(`<text class="wrl-busiest-label wrl-halo${x.ok ? '' : ' is-over'}" x="${lx.toFixed(1)}" y="${(y + 9).toFixed(1)}" text-anchor="end">${esc(lab)}</text>`);
        else {
          // On phones the label shares the row-name line, right-aligned, when it does not run into the name.
          const short = `${x.max}${x.ok ? '' : ' over'}`;
          const nameEnd = x0 + SHORT[algos[i]].length * 6.6 + 8;
          if (lx - short.length * 6.2 > nameEnd) out.push(`<text class="wrl-busiest-label wrl-halo${x.ok ? '' : ' is-over'}" x="${lx.toFixed(1)}" y="${(rowY(i + 1) + 9).toFixed(1)}" text-anchor="end">${esc(short)}</text>`);
        }
      });
      // requests: tall bars are allowed, short bars with a cross are rejected; the trace row shows every request
      const bw = dense ? 1.2 : Math.min(3, Math.max(1.4, pw / Math.max(1, vis.length) / 3));
      for (const i of vis) {
        const x = X(tr0[i].t);
        const processed = i < st.i;
        const ty = rowY(0);
        out.push(`<rect class="wrl-req${processed ? '' : ' is-future'}" x="${(x - bw / 2).toFixed(2)}" y="${(ty + rowH - 22).toFixed(1)}" width="${bw.toFixed(2)}" height="16"/>`);
        if (!processed) continue;
        algos.forEach((a, r) => {
          const y = rowY(r + 1);
          const ok = s.results[a].decisions[i] === 1;
          if (ok) out.push(`<rect class="wrl-ok" x="${(x - bw / 2).toFixed(2)}" y="${(y + rowH - 22).toFixed(1)}" width="${bw.toFixed(2)}" height="16"/>`);
          else if (dense) out.push(`<rect class="wrl-no" x="${(x - bw / 2).toFixed(2)}" y="${(y + rowH - 11).toFixed(1)}" width="${bw.toFixed(2)}" height="5"/>`);
          else out.push(`<path class="wrl-no-x" d="M${(x - 2.6).toFixed(1)} ${(y + rowH - 13.6).toFixed(1)}l5.2 5.2M${(x + 2.6).toFixed(1)} ${(y + rowH - 13.6).toFixed(1)}l-5.2 5.2"/>`);
        });
      }
      // time axis
      const ax = K.niceAxis(v0, v1, narrow ? 3 : 6, true);
      const fx = v1 - v0 >= 4000 ? (t) => `${c.fmtNum(t / 1000, 3)} s` : (t) => `${c.fmtNum(t)} ms`;
      for (const t of ax.ticks) {
        if (t < v0 - 1e-6 || t > v1 + 1e-6) continue;
        const x = X(t).toFixed(1);
        out.push(`<line class="wk-ch-tickmark" x1="${x}" x2="${x}" y1="${top + nRows * rowH}" y2="${top + nRows * rowH + 4}"/><text class="wk-ch-tick" x="${x}" y="${top + nRows * rowH + 16}" text-anchor="${Number(x) < x0 + 14 ? 'start' : Number(x) > x0 + pw - 14 ? 'end' : 'middle'}">${esc(fx(t))}</text>`);
      }
      out.push(`<line class="wk-ch-axis" x1="${x0}" x2="${x0 + pw}" y1="${top + nRows * rowH}" y2="${top + nRows * rowH}"/>`);
      out.push(`<text class="wk-ch-axis-label" x="${(x0 + pw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle">Time since the first request (window edges dashed)</text>`);
      out.push('</svg>');
      return out.join('');
    }
    function legendHtml() {
      return html`<li><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true" focusable="false"><rect class="wrl-ok" x="3.5" y="0" width="3" height="14"/></svg>allowed (tall bar)</li>
        <li><svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" focusable="false"><path class="wrl-no-x" d="M3 4l6 6M9 4l-6 6"/></svg>rejected (cross or short bar)</li>
        <li><svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true" focusable="false"><rect class="wrl-busiest" x="1" y="2" width="20" height="10" rx="3"/></svg>busiest ${esc(per(policy.windowMs))}</li>
        <li><svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true" focusable="false"><rect class="wrl-busiest is-over" x="1" y="2" width="20" height="10" rx="3" style="fill:var(--danger-tint)"/></svg>over the policy (hatched)</li>
        <li><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true" focusable="false"><line class="wrl-edge" x1="5" x2="5" y1="0" y2="14"/></svg>window edge</li>`;
    }
    function drawResults(s) {
      const win = per(policy.windowMs);
      if (!s.processed) { box.results.innerHTML = String(html`<p class="wk-small wk-muted">No requests yet. Commit a prediction, then press Play or Step.</p>`); box.memnote.textContent = ''; return; }
      const rows = policyRows(s);
      const body = rows.map((x) => {
        const r = x.r;
        const dis = r.falseAllows + r.falseRejects;
        return html`<tr class="${x.ok ? '' : 'is-over'}"><th scope="row">${SHORT[x.a]}${x.a === 'sliding-log' ? html`<span class="wrl-sub">exact</span>` : x.a === 'leaky-bucket' ? html`<span class="wrl-sub">as a meter</span>` : ''}</th><td class="nums">${c.fmtNum(r.allowed)} <span class="wk-muted">of ${c.fmtNum(s.processed)}</span></td><td class="nums">${x.ok ? html`${x.max}` : html`${SD.ui.icon('alert', { size: 14 })} <strong>${x.max}</strong> <span class="wk-muted">over ${policy.limit}</span>`}</td><td class="nums">${x.a === 'sliding-log' ? html`<span class="wk-muted">reference</span>` : dis ? html`${c.fmtPct(r.error, 2)}<span class="wrl-sub">${r.falseAllows ? `${r.falseAllows} let through` : ''}${r.falseAllows && r.falseRejects ? ', ' : ''}${r.falseRejects ? `${r.falseRejects} refused` : ''}</span>` : '0%'}</td><td class="nums">${c.fmtNum(r.memoryPerKey, 3)} B</td></tr>`;
      });
      box.resultsTitle.textContent = `Results after ${c.fmtNum(s.processed)} of ${c.fmtNum(s.total)} requests`;
      box.results.innerHTML = String(html`<div class="table-wrap wrl-table" tabindex="0" role="region" aria-label="Results per limiter"><table><thead><tr><th scope="col">Limiter</th><th scope="col">Allowed</th><th scope="col">Busiest ${win}</th><th scope="col">Differs from the log</th><th scope="col">State per key</th></tr></thead><tbody>${body}</tbody></table></div>`);
      box.memnote.textContent = `${s.memoryNote} “Differs from the log” is the share of requests a limiter decided differently from the sliding log with the same numbers: let through where the log refuses, or refused where it lets through.`;
    }
    function draw() {
      const s = L.snapshot(st);
      box.chart.innerHTML = timeline(box.chart.clientWidth || 600);
      drawResults(s);
      const a = document.activeElement;
      const keep = a && box.viewbar.contains(a) ? (a.dataset.view ? `[data-view="${a.dataset.view}"]` : a.name ? `input[name="${a.name}"][value="${a.value}"]` : null) : null;
      box.viewbar.innerHTML = String(viewbarHtml());
      if (keep) { const f = box.viewbar.querySelector(keep); if (f && !f.disabled) f.focus(); else { const alt = box.viewbar.querySelector('[data-view]:not([disabled])'); if (alt) alt.focus(); } }
      tr.progress(s.total ? s.processed / s.total : 0);
      tr.status(done ? `All ${c.fmtNum(s.total)} requests decided${checked ? ' with your limits' : ''}` : s.processed ? `${c.fmtNum(s.processed)} of ${c.fmtNum(s.total)} requests` : `${c.fmtNum(s.total)} requests over ${msT(traceEnd())}`);
    }

    // ---------------------------------------------------------------- settings
    function settingsHtml() {
      const sel = (k, label, options, value) => html`<div class="field wk-field"><label class="field-label" for="${id}-${k}">${label}</label><select class="select wrl-select" id="${id}-${k}" data-k="${k}">${options.map((o) => html`<option value="${o.value}"${raw(String(o.value) === String(value) ? ' selected' : '')}>${o.label}</option>`)}</select></div>`;
      const num = (k, label, unit, hint) => K.numField({ id: `${id}-${k}`, label, unit, value: c.fmtNum(cfg[k], 6), hint, attrs: { 'data-num': k } });
      const was = box.settings.querySelector('details[data-d="trace"]');
      const open = was ? was.open : false;
      const sum = cfg.trace === 'steady' ? `${c.fmtNum(cfg.count)} requests at about ${c.fmtNum(cfg.rate, 4)} a second` : `${c.fmtNum(cfg.count)} requests in bursts of ${c.fmtNum(cfg.burstSize)}`;
      return html`<div class="wk-form wrl-settings">
        ${SD.ui.segmented({ name: `${id}-trace`, label: 'Request trace', options: [{ value: 'steady', label: 'Steady' }, { value: 'bursty', label: 'Bursty' }, { value: 'edge', label: 'Edge bursts' }], value: cfg.trace, size: 'sm', hideLabel: false, cls: 'wrl-seg' })}
        <details class="wrl-more" data-d="trace"${raw(open ? ' open' : '')}><summary>${sum}${cfg.keys > 1 ? `, ${c.fmtNum(cfg.keys)} keys` : ''}</summary><div class="wk-form-grid">
          ${num('count', 'Requests', '', '1 – 1,000,000')}
          ${cfg.trace === 'steady' ? num('rate', 'Rate', 'a second', 'average') : num('burstSize', 'Burst size', 'requests')}
          ${cfg.trace !== 'steady' ? num('burstGapMs', 'Gap in a burst', 'ms') : ''}
          ${cfg.trace === 'bursty' ? num('quietMs', 'Quiet spell', 'ms', 'plus up to the same again') : ''}
          ${num('keys', 'API keys', 'keys', 'each with its own limiters')}
          ${num('seed', 'Seed', '')}
        </div></details>
        ${sel('policy', 'Policy to meet', [5, 10, 20, 50, 100].map((n) => ({ value: n, label: `${n} a second` })).concat(policy.windowMs !== 1000 || ![5, 10, 20, 50, 100].includes(policy.limit) ? [{ value: 'given', label: `${policy.limit} per ${msT(policy.windowMs)}` }] : []), policy.windowMs !== 1000 || ![5, 10, 20, 50, 100].includes(policy.limit) ? 'given' : policy.limit)}
        <p class="wk-small wk-muted">Changing the policy sets every limiter to its numbers again (limit and capacity = the policy, refill = the policy per second).</p>
      </div>`;
    }
    function drawPolicy() {
      box.policy.innerHTML = String(html`${SD.ui.icon('flag', { size: 16 })}<span>Policy: at most <strong>${policy.limit} requests per key in any ${per(policy.windowMs)}</strong>. ${checked ? 'Your limiters' : 'The limiters'}: limit ${cfg.limit} per ${per(cfg.windowMs)}, bucket capacity ${c.fmtNum(cfg.capacity, 4)}, refill ${c.fmtNum(cfg.refill, 4)} a second.</span>`);
    }
    function chrome() {
      box.devnote.innerHTML = String(K.devNote(warnings));
      box.about.textContent = scn.about || `Your trace: ${c.fmtNum(cfg.count)} requests, ${cfg.trace}.`;
      box.settings.innerHTML = String(settingsHtml());
      drawPolicy();
      box.legend.innerHTML = String(legendHtml());
      box.task.hidden = true;
      box.task.dataset.ready = '';
      box.task.innerHTML = '';
      checked = null;
      loggedCheck = false;
      view = { mode: defaultZoom(), v0: st.trace.length ? Math.max(0, st.trace[0].t - Math.round(policy.windowMs * 0.08)) : 0 };
      tr.done(false);
      log.busy(false);
      log.clear();
      predict.reset(askSpec());
      draw();
    }
    function restart() {
      // Replay keeps the limits of the last check (or the scenario's).
      build(Object.assign({}, raw0), true);
      tr.done(false);
      log.busy(false);
      log.clear();
      draw();
    }
    function load(s, focusSel) {
      tr.pause();
      scn = s;
      build(Object.assign({}, s.config));
      box.presets.innerHTML = String(K.presets({ label: 'Scenarios', items: scenarios.map((p) => ({ id: p.id, label: p.label, hint: p.about })), value: s.id }));
      chrome();
      if (focusSel) { const f = el.querySelector(focusSel); if (f) f.focus(); }
    }
    function change(patch, focusSel, keepPolicy) {
      tr.pause();
      build(Object.assign({}, raw0, patch), keepPolicy);
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', 'false'));
      chrome();
      if (focusSel) { const f = el.querySelector(focusSel); if (f) f.focus(); }
    }
    const offs = [
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const s = scenarios.find((x) => x.id === b.dataset.preset);
        if (!s) return;
        load(s, `[data-preset="${CSS.escape(s.id)}"]`);
        SD.ui.announce(`Scenario: ${s.label}. Predict, then send the trace.`);
      }),
      U.on(el, 'submit', '[data-settings]', (e) => e.preventDefault()),
      U.on(el, 'change', '.wrl-seg input[type="radio"]', (e, inp) => change({ trace: inp.value }, `input[name="${id}-trace"][value="${inp.value}"]`, true)),
      U.on(el, 'change', 'select[data-k="policy"]', (e, s) => {
        if (s.value === 'given') return;
        const n = Number(s.value);
        policy = { limit: n, windowMs: 1000 };
        change({ limit: n, windowMs: 1000, capacity: n, refill: n }, `#${s.id}`, true);
      }),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const k = inp.dataset.num;
        const p = L.params.find((x) => x.key === k);
        const n = U.parseNumber(inp.value, k.endsWith('Ms') ? 'ms' : null);
        if (!Number.isFinite(n) || (p.min != null && n < p.min) || (p.max != null && n > p.max)) {
          inp.setAttribute('aria-invalid', 'true');
          SD.ui.announce(`${inp.closest('.field').querySelector('label').textContent} must be ${p.min != null && p.max != null ? `between ${c.fmtNum(p.min)} and ${c.fmtNum(p.max)}` : 'a number'}.`);
          return;
        }
        change({ [k]: p.type === 'int' ? Math.round(n) : n }, `#${inp.id}`, true);
      }),
      U.on(el, 'submit', '[data-task-form]', (e) => { e.preventDefault(); check(); }),
      U.on(el, 'click', '[data-act="task-reset"]', () => {
        const sc = scn.config || {};
        const p = { limit: sc.limit != null ? sc.limit : policy.limit, windowMs: sc.windowMs != null ? sc.windowMs : policy.windowMs, capacity: sc.capacity != null ? sc.capacity : policy.limit, refill: sc.refill != null ? sc.refill : policy.limit };
        for (const k of Object.keys(p)) { const inp = box.task.querySelector(`[data-p="${k}"]`); if (inp) { inp.value = c.fmtNum(p[k], 6); inp.setAttribute('aria-invalid', 'false'); } }
        const f = box.task.querySelector('[data-p="limit"]');
        if (f) f.focus();
      }),
      U.on(el, 'click', '[data-view]', (e, b) => { page(b.dataset.view === 'next' ? 1 : -1); draw(); }),
      U.on(el, 'change', '.wrl-zoom input[type="radio"]', (e, inp) => {
        const [v0, v1] = span();
        const mid = (v0 + v1) / 2;
        view.mode = inp.value;
        if (view.mode !== 'all') view.v0 = Math.max(0, Math.round(mid - spanLen() / 2));
        if (view.mode !== 'all' && mid > traceEnd() && st.trace.length) view.v0 = Math.max(0, st.trace[0].t - lead());
        draw();
      }),
    ];
    const widthObs = K.observeWidth(box.chart, () => { if (st) draw(); });

    load(scn);
    return {
      destroy() { tr.destroy(); predict.destroy(); widthObs.stop(); offs.forEach((f) => f()); },
      _state: () => ({ processed: st.i, total: st.trace.length, done, policy: Object.assign({}, policy), params: params(), checked: checked ? { ok: checked.ok, params: checked.params } : null, view: Object.assign({}, view) }),
    };
  }

  SD.widgets.register('rate-limiter', { title: 'Rate-limiter visualiser', label: 'Real algorithms on a seeded trace', mount });
})(typeof window !== 'undefined' ? window : globalThis);

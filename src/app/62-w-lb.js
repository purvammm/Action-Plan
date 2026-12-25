/* Widget "lb-sim": the load-balancer simulator (BRIEF A8 #3, docs/MODELS.md §4). Simulated.
   {{widget:lb-sim algorithm=least-connections kill="C@5000"}}: embed keys are SDModels.lb.params, plus preset=<id>
   (uneven, kill, slow, hash) for one of the scenarios below; explicit keys win over the preset's.
   3–8 servers of different speeds behind round robin, weighted, least connections, power of two choices or
   consistent hashing, with active health checks. The learner predicts the errors and the p99 first, then
   plays the run, kills or slows servers, and reads queue depth per server and p99 over time. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw } = U;
  const M = () => root.SDModels.lb;
  const C = () => root.SDModels.core;

  const ALGO_LABEL = { 'round-robin': 'Round robin', weighted: 'Weighted round robin', 'least-connections': 'Least connections', p2c: 'Power of two choices', 'consistent-hash': 'Consistent hashing' };
  const PRESETS = [
    { id: 'uneven', label: 'Uneven servers, round robin', hint: 'Four servers, one of them half as fast; every server gets a quarter of the traffic',
      set: { algorithm: 'round-robin', servers: 4, speeds: [1, 1, 0.75, 0.5], rate: 120, serviceMs: 20, kill: [], slow: [], revive: [], skew: 0.8 } },
    { id: 'kill', label: 'Kill a server, least connections', hint: 'C crashes at 5 s and restarts at 14 s; the health checks take a few seconds to notice',
      set: { algorithm: 'least-connections', servers: 4, speeds: [1, 1, 1, 1], rate: 120, serviceMs: 20, kill: ['C@5000'], slow: [], revive: ['C@14000'], skew: 0.8 } },
    { id: 'slow', label: 'A slow server, power of two choices', hint: 'B becomes five times slower at 6 s (a long GC pause); health checks still pass',
      set: { algorithm: 'p2c', servers: 4, speeds: [1, 1, 1, 1], rate: 140, serviceMs: 20, kill: [], slow: ['B*5@6000'], revive: [], skew: 0.8 } },
    { id: 'hash', label: 'Hot keys on a hash ring', hint: 'Consistent hashing pins each user to a server; popular users make one server hot',
      set: { algorithm: 'consistent-hash', servers: 4, speeds: [1, 1, 1, 1], rate: 150, serviceMs: 20, kill: [], slow: [], revive: [], skew: 1.2 } },
  ];
  const ERR_BUCKETS = [
    { value: 'none', label: 'None', test: (r) => r === 0 },
    { value: 'few', label: 'Under 1%', test: (r) => r > 0 && r < 0.01 },
    { value: 'some', label: '1–10%', test: (r) => r >= 0.01 && r <= 0.1 },
    { value: 'many', label: 'Over 10%', test: (r) => r > 0.1 },
  ];
  const SERIES_STYLE = [['accent', ''], ['ink', '6 3'], ['warn', '2 3'], ['hot', '8 3 2 3'], ['ok', ''], ['muted', '6 3'], ['accent', '2 3'], ['ink', '8 3 2 3']];

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const c = C();
    const ms = (x) => (x == null ? '–' : c.fmtDuration(x));
    const pc = K.withPreset(PRESETS, config, 'lb');
    const parsed = K.config(M().params, pc.config, 'lb');
    parsed.warnings.push(...pc.warnings);
    const id = K.uid('lb');
    let cfg = parsed.config;
    let sim = null;
    let events = [];          // fault marks for the charts: { t, label }
    let lastDraw = 0;
    let finished = false;
    let lastFault = null;     // the newest kill, slow-down or health change (kept visible in the log while playing)
    const offs = [];

    function presetOf(conf) {
      const p = PRESETS.find((x) => Object.keys(x.set).every((k) => JSON.stringify(conf[k]) === JSON.stringify(x.set[k])));
      return p ? p.id : '';
    }
    function scheduled(conf) {
      const out = [];
      for (const s of conf.kill || []) { const m = /^([A-H])@(\d+)$/i.exec(String(s).trim()); if (m) out.push({ t: Number(m[2]), label: `${m[1].toUpperCase()} killed` }); }
      for (const s of conf.slow || []) { const m = /^([A-H])\*([\d.]+)@(\d+)$/i.exec(String(s).replace(/\s/g, '')); if (m) out.push({ t: Number(m[3]), label: `${m[1].toUpperCase()} ×${m[2]} slower` }); }
      for (const s of conf.revive || []) { const m = /^([A-H])@(\d+)$/i.exec(String(s).trim()); if (m) out.push({ t: Number(m[2]), label: `${m[1].toUpperCase()} restarted` }); }
      return out.sort((a, b) => a.t - b.t);
    }
    function fresh() {
      sim = M().create(cfg);
      events = scheduled(cfg);
      finished = false;
      lastFault = null;
    }
    fresh();

    // ---------------------------------------------------------------- markup
    const names = () => sim.servers.map((s) => s.name);
    const field = (key, label, unit, hint, value) => K.numField({ id: `${id}-${key}`, label, unit, hint, value: value != null ? value : cfg[key], attrs: { 'data-num': key } });
    const settingsHtml = () => html`<div class="wk-form lb-settings">
        ${SD.ui.field({ id: `${id}-algorithm`, label: 'Algorithm', type: 'select', value: cfg.algorithm, options: M().algorithms.map((a) => ({ value: a, label: ALGO_LABEL[a] })), attrs: { 'data-sel': 'algorithm' }, cls: 'wk-field' })}
        <div class="wk-form-grid">
          ${SD.ui.field({ id: `${id}-servers`, label: 'Servers', type: 'select', value: cfg.servers, options: [3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: `${n} (A–${'ABCDEFGH'[n - 1]})` })), attrs: { 'data-sel': 'servers' }, cls: 'wk-field' })}
          ${field('rate', 'Arrival rate', 'per s', 'Poisson arrivals, 1–5,000')}
        </div>
        ${K.numField({ id: `${id}-speeds`, label: 'Server speeds', unit: '× normal', value: speedsText(), hint: `comma-separated for ${names().join(', ')}; 0.5 = twice as slow`, attrs: { 'data-list': 'speeds', inputmode: 'text' } })}
        <details class="lb-more"><summary>Service time, health checks and limits</summary><div class="wk-form-grid">
          ${field('serviceMs', 'Service time', 'ms', 'mean at speed 1')}
          ${field('hcIntervalMs', 'Health checks every', 'ms', 'per server')}
          ${field('hcFails', 'Fails to mark down', 'checks', 'in a row')}
          ${field('timeoutMs', 'Client time-out', 'ms', 'slower answers are errors')}
          ${field('queueLimit', 'Queue limit', 'requests', 'then 503')}
          ${field('durationMs', 'Run length', 'ms', '1,000–600,000')}
        </div></details>
        <p class="wk-small wk-muted lb-capacity" data-capacity></p>
      </div>`;
    function speedsText() { return sim.servers.map((s) => c.fmtNum(s.speed, 3)).join(', '); }
    function capacityText() {
      const th = M().theory(cfg, cfg.algorithm === 'round-robin' ? 'even' : 'proportional');
      const mu = th.reduce((a, x) => a + x.serviceRate, 0);
      const over = th.filter((x) => x.utilisation >= 1);
      const split = cfg.algorithm === 'round-robin' ? 'an even split' : 'a split in proportion to speed';
      return `Capacity ${th.map((x) => `${x.name} ${c.fmtNum(x.serviceRate, 3)}/s`).join(', ')}: ${c.fmtNum(mu, 3)} requests a second for ${c.fmtNum(cfg.rate, 3)} arriving (${c.fmtPct(cfg.rate / mu, 2)} busy on average).${over.length ? ` With ${split}, ${over.map((x) => x.name).join(' and ')} would get more than ${over.length === 1 ? 'it' : 'they'} can serve.` : ''}`;
    }
    el.innerHTML = String(html`<div class="wk lb" data-testid="widget-lb-sim">
      <div class="wk-top">${K.presets({ label: 'Scenarios', items: PRESETS, value: presetOf(cfg) })}${K.honest(el, { label: 'Simulated', model: 'SDModels.lb: a seeded discrete-event simulation of a balancer in front of M/M/1 servers (MODELS.md §4).', assumptions: [
        'Arrivals are Poisson at the chosen rate; each server works on one request at a time (FIFO) with exponential service times around serviceMs ÷ speed.',
        'Health checks run per server every interval, staggered; a dead server is marked down after the set number of failed checks in a row and up again after 2 passes. A slow server still passes.',
        'Errors: sent to a dead server before the checks notice, finished after the client time-out, rejected with 503 when the queue is full, or no server marked up.',
        'Weighted uses nginx’s smooth weighted round robin (weights = speeds); p2c draws two servers and keeps the less busy; consistent hashing uses 50 virtual nodes per server and Zipf-popular user keys.',
        'Left out: network time, retries, connection reuse and autoscaling.',
      ] })}</div>
      ${K.devNote(parsed.warnings)}
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint lb-left"><p class="wk-section-title">Servers and traffic</p><form data-settings novalidate aria-label="Simulation settings">${settingsHtml()}</form></div>
        <div class="lb-main">
          <section data-predict aria-label="Your prediction"></section>
          <div data-transport></div>
          <div class="wk-panel lb-servers-panel"><div class="lb-servers-head"><p class="wk-section-title">Servers now</p><p class="wk-small wk-muted">Kill or slow a server at any time, even while it runs.</p></div><div data-servers></div></div>
          <div class="wk-stats-box" data-stats></div>
          <div class="lb-charts">
            <div class="wk-panel"><p class="wk-section-title">Queue depth per server</p><div class="wk-chart-box" data-chart="queues"></div></div>
            <div class="wk-panel"><p class="wk-section-title">Latency over time</p><div class="wk-chart-box" data-chart="p99"></div></div>
          </div>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const settingsBox = el.querySelector('[data-settings]');
    const capBox = () => el.querySelector('[data-capacity]');
    capBox().textContent = capacityText();

    const log = K.log(el.querySelector('[data-log]'), { label: 'What the balancer did', limit: 6, empty: 'Press Play to send traffic, or Step to follow one request at a time.' });
    const predictQ = () => `${c.fmtNum(cfg.durationMs / 1000, 3)} s of traffic at ${c.fmtNum(cfg.rate, 3)} requests a second (about ${c.fmtNum(cfg.rate * cfg.durationMs / 1000)} requests) with ${ALGO_LABEL[cfg.algorithm].toLowerCase()}${events.length ? ` and ${events.map((e) => `${e.label} at ${ms(e.t)}`).join(', ')}` : ''}. What share of requests will fail, and what will the p99 latency be?`;
    const predict = K.predict(el.querySelector('[data-predict]'), {
      ctx,
      question: predictQ(),
      fields: [
        { key: 'errors', label: 'Failed requests', kind: 'choice', options: ERR_BUCKETS.map((b) => ({ value: b.value, label: b.label })) },
        { key: 'p99', label: 'p99 latency', kind: 'number', unit: 'ms', min: 0, placeholder: 'for example 120' },
      ],
      onCommit() { predictedFor = JSON.stringify(cfg); tr.play(); },
      onAgain() { reset(); },
    });
    let predictedFor = null;
    const tr = K.transport(el.querySelector('[data-transport]'), {
      ctx,
      label: 'Simulation controls',
      speeds: [0.5, 1, 2, 4, 8],
      speed: 2,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Run without predicting.'); },
      onTick(dt, speed) {
        const evs = M().run(sim, sim.t + dt * speed);
        if (evs.length) events.push(...faultMarks(evs));
        const now = performance.now();
        if (now - lastDraw > 90 || sim.done) {
          lastDraw = now;
          log.set(liveEntries());
          draw();
        }
        if (sim.done) { finish(); return false; }
        return true;
      },
      onSkip() {
        const t0 = performance.now();
        while (!sim.done && performance.now() - t0 < 10) events.push(...faultMarks(M().run(sim, sim.t + 250)));
        tr.progress(sim.t / cfg.durationMs);
        tr.status(`Computing… ${c.fmtDuration(sim.t)} of ${c.fmtDuration(cfg.durationMs)}`);
        if (sim.done) { draw(); finish(); return false; }
        return true;
      },
      onStep() {
        const ev = M().step(sim);
        if (ev) { events.push(...faultMarks([ev])); log.push(toEntry(ev)); }
        draw();
        if (!ev || sim.done) { finish(); return false; }
        return true;
      },
      onReset: () => reset(),
      onChange(playing) {
        log.busy(playing);
        if (!playing && !sim.done && sim.t > 0) {
          const s = M().snapshot(sim);
          log.push(`Paused at ${ms(sim.t)}: ${c.fmtNum(s.totals.arrivals)} requests, ${c.fmtNum(s.totals.errors.total)} errors, p99 so far ${ms(s.totals.p99)}.`, 'info');
        }
      },
    });
    function toEntry(ev) { return { text: ev.text, kind: ev.kind === 'error' ? 'error' : ev.kind === 'fault' || ev.kind === 'health' ? 'warn' : '' }; }
    /** The newest sentences while the run plays; a kill, slow-down or health change of the last 3 simulated seconds stays
        at the bottom of the list (it would scroll out within a frame among the request sentences). */
    function liveEntries() {
      const recent = sim.log.slice(-6);
      const out = recent.slice().reverse().map(toEntry);
      if (lastFault && !recent.includes(lastFault) && sim.t - lastFault.t <= 3000) { out.length = Math.min(out.length, 5); out.push(toEntry(lastFault)); }
      return out;
    }
    function faultMarks(evs) {
      const out = [];
      for (const e of evs) if (e && (e.kind === 'fault' || e.kind === 'health')) lastFault = e;
      for (const e of evs) {
        if (e.kind !== 'fault' && !(e.kind === 'health' && e.up != null)) continue;
        const label = e.kind === 'health' ? `${e.server} marked ${e.up ? 'up' : 'down'}` : /crashed/.test(e.text) ? `${e.server} killed` : /restarted/.test(e.text) ? `${e.server} restarted` : `${e.server} slower`;
        if (!events.some((x) => x.label === label && Math.abs(x.t - e.t) < 1)) out.push({ t: e.t, label, health: e.kind === 'health' });
      }
      return out;
    }
    function finish() {
      if (finished) return;
      finished = true;
      tr.done(true);
      log.busy(false);
      const s = M().snapshot(sim);
      const e = s.totals.errors;
      log.push(`Finished at ${ms(sim.t)}: ${c.fmtNum(s.totals.arrivals)} requests, ${c.fmtNum(e.total)} errors (${c.fmtPct(s.totals.errorRate, 2)}), p50 ${ms(s.totals.p50)}, p99 ${ms(s.totals.p99)}.`, e.total ? 'warn' : 'ok');
      draw();
      reveal(s);
    }
    function why(s) {
      const out = [];
      const th = M().theory(cfg, cfg.algorithm === 'round-robin' ? 'even' : 'proportional');
      const e = s.totals.errors;
      const worst = s.servers.slice().sort((a, b) => b.errors - a.errors || b.utilisation - a.utilisation)[0];
      if (cfg.algorithm === 'round-robin') {
        const over = th.filter((x) => x.utilisation >= 1);
        if (over.length) out.push(`Round robin gives every server ${c.fmtNum(cfg.rate / cfg.servers, 3)} requests a second, but ${over.map((x) => `${x.name} serves only ${c.fmtNum(x.serviceRate, 3)}`).join(' and ')}, so ${over.length === 1 ? 'its queue grows' : 'their queues grow'} until requests time out or are rejected.`);
        else out.push('Round robin splits the traffic evenly; every server can keep up, so the queues stay short.');
      } else if (cfg.algorithm === 'weighted') out.push('Weighted round robin sends traffic in proportion to the weights (the speeds), so the slower servers get less of it.');
      else if (cfg.algorithm === 'least-connections') out.push('Least connections sends each request to the server with the fewest requests in flight, so slow servers get fewer.');
      else if (cfg.algorithm === 'p2c') out.push('Power of two choices draws two servers at random and keeps the less busy one: nearly as good as least connections, without asking every server.');
      else out.push(`Consistent hashing pins each user to one server, whatever its load. With skew ${c.fmtNum(cfg.skew, 2)}, server ${s.servers.slice().sort((a, b) => b.served + b.errors - (a.served + a.errors))[0].name} gets the most popular users.`);
      if (e.dead) out.push(`${c.fmtNum(e.dead)} requests went to a dead server before ${cfg.hcFails} failed health checks (about ${ms(cfg.hcFails * cfg.hcIntervalMs)}) marked it down${cfg.algorithm === 'least-connections' ? '; least connections made it worse, because a dead server with an empty queue looks like the least busy one' : ''}.`);
      if (e.timeout) out.push(`${c.fmtNum(e.timeout)} requests finished after the ${ms(cfg.timeoutMs)} time-out.`);
      if (e.rejected) out.push(`${c.fmtNum(e.rejected)} found a full queue (${c.fmtNum(cfg.queueLimit)} waiting) and got a 503.`);
      if (e.noServer) out.push(`${c.fmtNum(e.noServer)} found no server marked up.`);
      if (worst && (worst.errors || worst.utilisation > 0.8)) out.push(`The p99 of ${ms(s.totals.p99)} is set by the busiest queue: server ${worst.name} was busy ${c.fmtPct(worst.utilisation, 2)} of the time.`);
      else out.push(`Every server stayed below 80% busy, so the p99 (${ms(s.totals.p99)}) is a few service times.`);
      return out;
    }
    function reveal(s) {
      let st = predict.state();
      if (st === 'open') return;
      const stale = st !== 'skipped' && predictedFor !== JSON.stringify(cfg);
      if (stale) {
        predict.reveal({ ok: null, title: 'What happened with the new settings', html: String(html`<p>${c.fmtNum(s.totals.errors.total)} failed requests (${c.fmtPct(s.totals.errorRate, 2)}) and p99 ${ms(s.totals.p99)}. Your prediction was for the earlier settings: choose Predict again to test yourself on this one.</p><ul>${why(s).map((x) => html`<li>${x}</li>`)}</ul>`) });
        return;
      }
      const v = predict.values() || {};
      const rate = s.totals.errorRate;
      const bucket = ERR_BUCKETS.find((b) => b.test(rate));
      const p99 = s.totals.p99 || 0;
      const errOk = st !== 'skipped' && v.errors === bucket.value;
      const p99Ok = st !== 'skipped' && v.p99 >= p99 / 2 && v.p99 <= p99 * 2;
      const lines = html`<p>Result: <strong>${c.fmtNum(s.totals.errors.total)} failed requests (${c.fmtPct(rate, 2)}, “${bucket.label}”)</strong> and <strong>p99 ${ms(p99)}</strong>${st === 'skipped' ? '' : html`; you said “${(ERR_BUCKETS.find((b) => b.value === v.errors) || {}).label}” (${errOk ? 'right' : 'not quite'}) and ${ms(v.p99)} (${p99Ok ? 'within a factor of two' : 'off by more than a factor of two'})`}.</p><ul>${why(s).map((x) => html`<li>${x}</li>`)}</ul>`;
      predict.reveal({ ok: st === 'skipped' ? null : errOk && p99Ok, title: st === 'skipped' ? 'What happened' : errOk && p99Ok ? 'Your prediction holds' : 'Not quite', html: String(lines) });
    }
    function reset() {
      fresh();
      tr.done(false);
      log.busy(false);
      log.clear();
      draw();
    }

    // ---------------------------------------------------------------- drawing
    const obs = [];
    function serversHtml(s) {
      const maxQ = Math.max(10, ...s.servers.map((x) => x.connections));
      return html`<ul class="lb-servers" role="list">${s.servers.map((x) => {
        const status = !x.alive ? (x.up ? ['danger', 'alert', 'Dead, still marked up'] : ['danger', 'x', 'Dead, marked down']) : !x.up ? ['warn', 'alert', 'Alive, marked down'] : x.slow > 1 ? ['warn', 'clock', `Slow ×${c.fmtNum(x.slow, 2)}`] : ['ok', 'check', 'Up'];
        const pat = !x.alive ? 'is-dead' : x.slow > 1 ? 'is-slow' : '';
        return html`<li class="lb-srv ${pat}" data-server="${x.name}">
          <span class="lb-srv-name">${x.name}<span class="wk-muted"> ×${c.fmtNum(x.speed, 2)}</span></span>
          ${SD.ui.badge(status[2], status[0], { icon: status[1], cls: 'lb-srv-status' })}
          <span class="lb-srv-q" aria-label="Queue ${x.connections}"><span class="lb-qbar" aria-hidden="true"><span class="lb-qfill ${pat}" style="width:${Math.min(100, (x.connections / maxQ) * 100).toFixed(1)}%"></span></span><span class="lb-qnum">${c.fmtNum(x.connections)} in queue</span></span>
          <span class="lb-srv-stats wk-muted">${c.fmtPct(x.utilisation, 2)} busy · ${c.fmtNum(x.served)} served · ${c.fmtNum(x.errors)} errors</span>
          <span class="lb-srv-acts">${x.alive ? SD.ui.button({ label: 'Kill', size: 'sm', kind: 'secondary', attrs: { 'data-fault': 'kill', 'data-name': x.name, 'aria-label': `Kill server ${x.name}` } }) : SD.ui.button({ label: 'Restart', size: 'sm', kind: 'secondary', attrs: { 'data-fault': 'revive', 'data-name': x.name, 'aria-label': `Restart server ${x.name}` } })}${x.slow > 1 ? SD.ui.button({ label: 'Normal speed', size: 'sm', kind: 'ghost', attrs: { 'data-fault': 'unslow', 'data-name': x.name, 'aria-label': `Give server ${x.name} its normal speed` } }) : SD.ui.button({ label: 'Slow ×4', size: 'sm', kind: 'ghost', attrs: { 'data-fault': 'slow', 'data-name': x.name, 'aria-label': `Slow ×4 server ${x.name} (four times slower)`, disabled: !x.alive } })}</span>
        </li>`;
      })}</ul>`;
    }
    function draw() {
      const s = M().snapshot(sim);
      // The list is redrawn while the run plays: keep keyboard focus on the same server's button.
      const a = document.activeElement;
      const keep = a && el.contains(a) && a.dataset && a.dataset.fault ? { name: a.dataset.name, slot: a.dataset.fault === 'kill' || a.dataset.fault === 'revive' ? 0 : 1 } : null;
      el.querySelector('[data-servers]').innerHTML = String(serversHtml(s));
      if (keep) { const b = el.querySelectorAll(`[data-server="${keep.name}"] [data-fault]`)[keep.slot]; if (b) b.focus(); }
      const t = s.totals;
      el.querySelector('[data-stats]').innerHTML = String(K.stats([
        { id: 'arrivals', label: 'Requests', value: c.fmtNum(t.arrivals), sub: `${c.fmtNum(t.throughput, 3)} answered a second`, icon: 'arrow-right' },
        { id: 'errors', label: 'Errors', value: `${c.fmtNum(t.errors.total)} (${c.fmtPct(t.errorRate, 2)})`, sub: `dead ${t.errors.dead} · time-out ${t.errors.timeout} · 503 ${t.errors.rejected}`, icon: 'alert', tone: t.errors.total ? 'danger' : '' },
        { id: 'p50', label: 'p50', value: ms(t.p50), sub: 'answered requests', icon: 'clock' },
        { id: 'p99', label: 'p99', value: ms(t.p99), sub: `p99.9 ${ms(t.p999)}`, icon: 'clock', tone: t.p99 > cfg.timeoutMs / 2 ? 'warn' : '' },
      ]));
      drawCharts(s);
      tr.progress(sim.t / cfg.durationMs);
      tr.status(sim.done ? `Done: ${ms(cfg.durationMs)} simulated` : `${ms(sim.t)} of ${ms(cfg.durationMs)} simulated`);
    }
    function drawCharts(s) {
      s = s || M().snapshot(sim);
      const xmax = cfg.durationMs / 1000;
      const xs = { label: 'Simulated time (s)', min: 0, max: xmax, fmt: (v) => `${c.fmtNum(v, 3)} s` };
      const marks = events.filter((e) => !e.health || /down|up/.test(e.label)).map((e) => ({ x: e.t / 1000, label: e.label, tone: /killed|down/.test(e.label) ? 'hot' : /slower/.test(e.label) ? 'warn' : 'ok' }));
      const qBox = el.querySelector('[data-chart="queues"]');
      const pBox = el.querySelector('[data-chart="p99"]');
      const qs = s.servers.map((x, i) => ({ name: `${x.name} ×${c.fmtNum(x.speed, 2)}`, tone: SERIES_STYLE[i][0], dash: SERIES_STYLE[i][1], points: [[0, 0], ...s.buckets.map((b) => [b.t / 1000, b.queues[i]])] }));
      if (qBox.clientWidth) qBox.innerHTML = K.lineChart({ width: qBox.clientWidth, height: 200, title: 'Queue depth per server', desc: `Requests queued or in service on each server every ${ms(cfg.bucketMs)}: ${s.servers.map((x) => `${x.name} now ${x.connections}`).join(', ')}.`, x: xs, y: { label: 'Requests waiting or in service', min: 0, fmt: (v) => c.fmtNum(v) }, series: qs, marks, empty: 'Press Play to start' });
      const p99 = s.buckets.map((b) => [b.t / 1000, b.p99]);
      const p50 = s.buckets.map((b) => [b.t / 1000, b.p50]);
      if (pBox.clientWidth) pBox.innerHTML = K.lineChart({ width: pBox.clientWidth, height: 200, title: 'Latency over time', desc: `p50 and p99 of the requests answered in each ${ms(cfg.bucketMs)}; overall p99 ${ms(s.totals.p99)}; client time-out ${ms(cfg.timeoutMs)}.`, x: xs, y: { label: 'Latency (ms)', min: 0, fmt: (v) => c.fmtNum(v) }, series: [{ name: 'p99', points: p99, tone: 'hot', marker: 'triangle' }, { name: 'p50', points: p50, tone: 'accent', dash: '6 3', marker: 'circle' }], hlines: [{ y: cfg.timeoutMs, label: `time-out ${ms(cfg.timeoutMs)}`, tone: 'muted' }], marks, legend: true, empty: 'Press Play to start' });
    }

    // ---------------------------------------------------------------- settings and faults
    function applyConfig(next, keepPrediction) {
      tr.pause();
      cfg = K.config(M().params, next, 'lb').config;
      fresh();
      settingsBox.innerHTML = String(settingsHtml());
      capBox().textContent = capacityText();
      const pid = presetOf(cfg);
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === pid ? 'true' : 'false'));
      tr.done(false);
      log.busy(false);
      log.clear();
      if (!keepPrediction) predict.reset({ question: predictQ() });
      else if (predict.state() === 'open') predict.reset({ question: predictQ() });
      draw();
    }
    const current = () => JSON.parse(JSON.stringify(cfg));
    offs.push(
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const p = PRESETS.find((x) => x.id === b.dataset.preset);
        if (!p) return;
        applyConfig(Object.assign(current(), p.set), false);
        SD.ui.announce(`Scenario: ${p.label}. Predict, then press Play.`);
      }),
      U.on(el, 'change', '[data-sel]', (e, s) => {
        const next = current();
        next[s.dataset.sel] = s.dataset.sel === 'servers' ? Number(s.value) : s.value;
        const keepFocus = s.id;
        applyConfig(next, true);
        const f = el.querySelector(`#${CSS.escape(keepFocus)}`);
        if (f) f.focus();
      }),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const key = inp.dataset.num;
        const p = M().params.find((x) => x.key === key);
        const n = U.parseNumber(inp.value, p.key.endsWith('Ms') ? 'ms' : null);
        if (!Number.isFinite(n) || n < p.min || n > p.max) {
          inp.setAttribute('aria-invalid', 'true');
          SD.ui.announce(`${inp.closest('.field').querySelector('label').textContent} must be between ${c.fmtNum(p.min)} and ${c.fmtNum(p.max)}.`);
          return;
        }
        const next = current();
        next[key] = p.type === 'int' ? Math.round(n) : n;
        applyConfig(next, true);
        const f = el.querySelector(`#${id}-${key}`);
        if (f) f.focus();
      }),
      U.on(el, 'change', '[data-list="speeds"]', (e, inp) => {
        const arr = inp.value.split(/[,\s]+/).filter(Boolean).map(Number);
        if (!arr.length || arr.some((x) => !(x > 0) || x > 100)) { inp.setAttribute('aria-invalid', 'true'); SD.ui.announce('Speeds must be positive numbers separated by commas, for example 1, 1, 0.5.'); return; }
        const next = current();
        next.speeds = arr;
        applyConfig(next, true);
        const f = el.querySelector(`#${id}-speeds`);
        if (f) f.focus();
      }),
      U.on(el, 'submit', '[data-settings]', (e) => e.preventDefault()),
      U.on(el, 'click', '[data-fault]', (e, b) => {
        const name = b.dataset.name;
        const kind = b.dataset.fault;
        if (finished) return;
        if (!predict.ready()) { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Run without predicting.'); return; }
        if (kind === 'kill') M().kill(sim, name);
        else if (kind === 'revive') M().revive(sim, name);
        else if (kind === 'slow') M().slow(sim, name, 4);
        else M().slow(sim, name, 1);
        // Apply the fault now, so the panel shows it even while paused.
        const evs = M().run(sim, sim.t);
        if (kind === 'unslow') {
          events.push({ t: sim.t, label: `${name} normal speed` });
          log.push(`Server ${name} is back to its normal speed at ${ms(sim.t)}.`, 'info');
        } else {
          events.push(...faultMarks(evs));
          evs.filter((x) => x.kind === 'fault').forEach((x) => log.push(toEntry(x)));
        }
        draw();
      }),
    );
    obs.push(K.observeWidth(el.querySelector('[data-chart="queues"]'), () => drawCharts()));
    obs.push(K.observeWidth(el.querySelector('[data-chart="p99"]'), () => drawCharts()));
    draw();
    return {
      destroy() { tr.destroy(); predict.destroy(); offs.forEach((f) => f()); obs.forEach((o) => o.stop()); },
      _state: () => ({ cfg, t: sim.t, done: sim.done, snapshot: M().snapshot(sim) }),
    };
  }

  SD.widgets.register('lb-sim', { title: 'Load-balancer simulator', label: 'Simulated', mount });
})(typeof window !== 'undefined' ? window : globalThis);

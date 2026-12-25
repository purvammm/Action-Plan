/* Widget "latency": the request-path latency waterfall (BRIEF A8 #2, docs/MODELS.md §3). Simulated.
   {{widget:latency http=2 dnsCached=true cacheHit=true}}: embed keys are SDModels.latency.params, plus preset=<id>
   (cold, warm, fra, edge) for one of the scenarios below; explicit keys win over the preset's.
   The learner predicts the total p50 and p99 first; Play or Step reveals one hop at a time (DNS, TCP, TLS or
   QUIC, network, load balancer, service, cache, database); the reveal names the dominant hop and the tail. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw } = U;
  const M = () => root.SDModels.latency;
  const C = () => root.SDModels.core;

  const PRESETS = [
    { id: 'cold', label: 'First request, same city', hint: 'A phone in Mumbai opens a new HTTP/2 connection: DNS, TCP and TLS first', set: { http: '2', reuse: false, zeroRtt: false, dnsCached: false, region: 'same-city', edge: false, requests: 1 } },
    { id: 'warm', label: 'Warm connection', hint: 'The same request on a connection that is already open', set: { http: '2', reuse: true, zeroRtt: false, dnsCached: true, region: 'same-city', edge: false, requests: 1 } },
    { id: 'fra', label: 'Frankfurt, no CDN', hint: 'Lena in Frankfurt reaches the Mumbai servers directly', set: { http: '2', reuse: false, zeroRtt: false, dnsCached: false, region: 'mumbai-frankfurt', edge: false, requests: 1 } },
    { id: 'edge', label: 'Frankfurt via a CDN edge', hint: 'TLS ends at an edge in Frankfurt that keeps warm connections to Mumbai; HTTP/3', set: { http: '3', reuse: false, zeroRtt: false, dnsCached: false, region: 'mumbai-frankfurt', edge: true, requests: 1 } },
  ];
  const REGION_OPTS = [{ value: 'same-city', label: 'Same city' }, { value: 'mumbai-hyderabad', label: 'Hyderabad' }, { value: 'mumbai-frankfurt', label: 'Frankfurt' }];
  const SWITCHES = [
    ['reuse', 'Reuse an open connection', 'no DNS, TCP or TLS'],
    ['zeroRtt', '0-RTT resumption', 'the request rides the first flight'],
    ['dnsCached', 'DNS answer cached', 'on the phone, within its TTL'],
    ['cacheHit', 'Cache hit', 'off adds a database read'],
    ['edge', 'CDN edge in the client’s city', 'TLS ends near the client'],
  ];
  const TONE = { dns: 'muted', connect: 'muted', network: 'accent', lb: 'ink', service: 'ink', cache: 'ok', db: 'warn', rounds: 'hot' };
  const TONE_VAR = { muted: '--d-muted', accent: '--d-accent', ink: '--d-line', ok: '--d-ok', warn: '--d-warn', hot: '--d-hot' };
  const KEY_TEXT = {
    http: (v) => `HTTP/${v}`, reuse: (v) => (v ? 'reusing an open connection' : 'a new connection'), zeroRtt: (v) => (v ? '0-RTT on' : '0-RTT off'),
    dnsCached: (v) => (v ? 'DNS cached' : 'DNS not cached'), cacheHit: (v) => (v ? 'a cache hit' : 'a cache miss'),
    region: (v) => ({ 'same-city': 'the client in Mumbai', 'mumbai-hyderabad': 'the client in Hyderabad', 'mumbai-frankfurt': 'the client in Frankfurt' }[v] || v),
    edge: (v) => (v ? 'a CDN edge near the client' : 'no CDN edge'), lastMileMs: (v) => `an access network of ${v} ms`, requests: (v) => `${v} parallel request${Number(v) === 1 ? '' : 's'}`,
  };

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const c = C();
    const ms = (x) => c.fmtDuration(x);
    const pc = K.withPreset(PRESETS, config, 'latency');
    const parsed = K.config(M().params, pc.config, 'latency');
    parsed.warnings.push(...pc.warnings);
    const id = K.uid('lat');
    let cfg = parsed.config;
    let sim = M().create(cfg);
    let tick = 0;
    let lastPreset = presetOf(cfg);
    const offs = [];

    function presetOf(conf) {
      const p = PRESETS.find((x) => Object.keys(x.set).every((k) => String(conf[k]) === String(x.set[k])));
      return p ? p.id : '';
    }
    const settingsHtml = () => html`<div class="wk-form lat-settings" role="group" aria-label="Request path settings">
        <div class="lat-segs">${SD.ui.segmented({ name: `${id}-http`, label: 'HTTP version', options: [{ value: '1.1', label: 'HTTP/1.1' }, { value: '2', label: 'HTTP/2' }, { value: '3', label: 'HTTP/3' }], value: cfg.http, size: 'sm', hideLabel: false, cls: 'lat-seg' })}
        ${SD.ui.segmented({ name: `${id}-region`, label: 'Client region (servers in Mumbai)', options: REGION_OPTS, value: cfg.region, size: 'sm', hideLabel: false, cls: 'lat-seg' })}</div>
        <div class="wk-toggles lat-switches">${SWITCHES.map(([k, label, hint]) => SD.ui.switchField({ id: `${id}-${k}`, label, checked: !!cfg[k], hint }))}</div>
        <div class="wk-form-grid">${K.numField({ id: `${id}-lastMileMs`, label: 'Access network round trip', unit: 'ms', value: cfg.lastMileMs, hint: '4G or broadband, 0–200', attrs: { 'data-num': 'lastMileMs' } })}${K.numField({ id: `${id}-requests`, label: 'Parallel requests', unit: 'requests', value: cfg.requests, hint: '1–24 to the same origin', attrs: { 'data-num': 'requests' } })}</div>
      </div>`;

    el.innerHTML = String(html`<div class="wk lat" data-testid="widget-latency">
      <div class="wk-top">${K.presets({ label: 'Scenarios', items: PRESETS, value: lastPreset })}<div data-honest></div></div>
      ${K.devNote(parsed.warnings)}
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint lat-left"><p class="wk-section-title">Settings</p><div data-settings>${settingsHtml()}</div></div>
        <div class="lat-main">
          <section data-predict aria-label="Your prediction"></section>
          <div data-transport></div>
          <div class="wk-panel lat-chart-panel"><div class="lat-chart-head"><p class="wk-section-title">Waterfall at p50, with each hop’s p99 tail</p><ul class="wk-legend lat-legend" aria-hidden="true"><li><span class="lat-key-bar"></span>p50 time</li><li><span class="lat-key-tail"></span>p99 tail of the hop</li><li>★ dominant hop</li></ul></div><div class="wk-chart-box" data-chart></div></div>
          <div data-totals></div>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const honestBox = el.querySelector('[data-honest]');
    const drawHonest = () => { honestBox.innerHTML = String(K.honest(el, { label: 'Simulated', model: 'SDModels.latency: per-hop p50 and p99 from the course latency table; totals from a seeded Monte Carlo run of log-normal hops (MODELS.md §3).', assumptions: sim.result.assumptions })); };
    drawHonest();

    const log = K.log(el.querySelector('[data-log]'), { label: 'Each hop, explained', limit: 6, empty: 'Press Play or Step to send the request one hop at a time.' });
    const predict = K.predict(el.querySelector('[data-predict]'), {
      ctx,
      question: 'How long will this request take end to end? Give the total at p50 (a typical request) and at p99 (1 in 100 is slower).',
      fields: [
        { key: 'p50', label: 'Total p50', kind: 'number', unit: 'ms', min: 0, placeholder: 'for example 80' },
        { key: 'p99', label: 'Total p99', kind: 'number', unit: 'ms', min: 0, placeholder: 'for example 150' },
      ],
      skipLabel: 'Run without predicting',
      onCommit() { predictedFor = JSON.stringify(cfg); tr.play(); },
      onAgain() { reset(); },
    });
    let predictedFor = null;
    const tr = K.transport(el.querySelector('[data-transport]'), {
      ctx,
      label: 'Waterfall controls',
      speeds: [0.5, 1, 2, 4],
      speed: 1,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Run without predicting.'); },
      onTick(dt, speed) {
        tick += dt * speed;
        if (tick >= 650) { tick = 0; if (!stepOnce()) return false; }
        return !sim.done;
      },
      onSkip() { while (stepOnce()) { /* reveal every hop without animating */ } return false; },
      onStep: () => stepOnce() && !sim.done,
      onReset: () => reset(),
      onChange(playing) { if (!playing && sim.done) finish(); },
    });

    function stepOnce() {
      const ev = M().step(sim);
      if (!ev) { finish(); return false; }
      log.push(ev.text, 'info');
      draw();
      if (sim.done) finish();
      return true;
    }
    let finished = false;
    function finish() {
      if (finished) { draw(); return; }
      finished = true;
      tr.done(true);
      const r = sim.result;
      log.push(r.log[r.log.length - 1], 'ok');
      draw();
      reveal();
    }
    function reveal() {
      const st = predict.state();
      if (st === 'open') return;
      const r = sim.result;
      if (st !== 'skipped' && predictedFor !== JSON.stringify(cfg)) {
        predict.reveal({ ok: null, title: 'What the waterfall shows now', html: String(html`<p>With these settings: <strong>p50 ${ms(r.totals.p50)}</strong> and <strong>p99 ${ms(r.totals.p99)}</strong>. <strong>The dominant hop is ${r.dominant.label.toLowerCase()}</strong> (${c.fmtPct(r.dominant.share)} of the p50 path). ${dominantWhy(r)}</p><p>Your prediction was for the earlier settings: choose Predict again to test yourself on these.</p>`) });
        return;
      }
      const v = predict.values() || {};
      const near = (g, x) => g >= x / 2 && g <= x * 2;
      const both = st !== 'skipped' && near(v.p50, r.totals.p50) && near(v.p99, r.totals.p99);
      const tail = r.dominantTail;
      const lines = html`<p>Simulated over ${c.fmtNum(r.config.samples)} requests: <strong>p50 ${ms(r.totals.p50)}</strong> and <strong>p99 ${ms(r.totals.p99)}</strong>${st === 'skipped' ? '' : html` (you said ${ms(v.p50)} and ${ms(v.p99)}; ${near(v.p50, r.totals.p50) ? 'the p50 is within a factor of two' : 'the p50 is off by more than a factor of two'}, ${near(v.p99, r.totals.p99) ? 'the p99 too' : 'the p99 is not'})`}.</p>
        <p><strong>The dominant hop is ${r.dominant.label.toLowerCase()}</strong>: ${ms(r.dominant.p50)}, ${c.fmtPct(r.dominant.share)} of the p50 path. ${dominantWhy(r)}</p>
        <p>The tail comes mostly from ${tail.label.toLowerCase()} (${ms(tail.excess)} between its p50 and p99). Adding every hop’s p99 gives ${ms(r.totals.sumP99)}, more than the real p99, because hops rarely hit their tails in the same request.</p>`;
      predict.reveal({ ok: st === 'skipped' ? null : both, title: st === 'skipped' ? 'What the waterfall shows' : both ? 'Both totals within a factor of two' : 'Not quite', html: String(lines) });
    }
    function dominantWhy(r) {
      switch (r.dominant.hop) {
        case 'connect': return cfg.http === '3' ? 'QUIC still needs a round trip unless 0-RTT resumes a session; reuse removes it.' : 'TCP and TLS cost a round trip each on a new connection: reuse, 0-RTT or HTTP/3 remove some of them.';
        case 'network': return r.config.edge ? 'The legs to the edge and on to Mumbai set the floor.' : 'Distance and the access network set a floor that faster code cannot remove; a CDN edge or a nearer region can.';
        case 'dns': return 'A cold lookup goes to the resolver; a cached answer (within its TTL) skips it.';
        case 'service': return 'The service’s own work dominates once the network is close and the connection is warm.';
        case 'db': return 'The cache miss sends the request to PostgreSQL; a better hit ratio helps.';
        case 'rounds': return 'HTTP/1.1 sends one request at a time per connection; HTTP/2 and HTTP/3 send them all at once.';
        default: return '';
      }
    }
    function reset() {
      sim = M().create(cfg);
      tick = 0;
      finished = false;
      tr.done(false);
      log.clear();
      draw();
    }

    // ---------------------------------------------------------------- the waterfall
    let obs = null;
    function draw() {
      const box = el.querySelector('[data-chart]');
      const w = obs ? obs.width() : box.clientWidth || 600;
      box.innerHTML = waterfall(w);
      const snap = M().snapshot(sim);
      const shown = snap.rows.length;
      const total = sim.result.rows.length;
      tr.progress(shown / total);
      tr.status(sim.done ? `All ${total} hops shown` : shown ? `Hop ${shown} of ${total}` : `${total} hops to reveal`);
      const t = el.querySelector('[data-totals]');
      if (!sim.done) { t.innerHTML = ''; return; }
      const r = sim.result;
      t.innerHTML = String(K.stats([
        { id: 'p50', label: 'Total p50', value: ms(r.totals.p50), sub: `${c.fmtNum(r.roundTrips)} round trips of ${ms(r.rtt.client)}`, icon: 'clock', tone: 'blue' },
        { id: 'p99', label: 'Total p99', value: ms(r.totals.p99), sub: `p99.9 ${ms(r.totals.p999)}`, icon: 'clock' },
        { id: 'sum', label: 'Sum of hop p99s', value: ms(r.totals.sumP99), sub: 'more than the real p99', icon: 'plus' },
        { id: 'dominant', label: 'Dominant hop ★', value: r.dominant.label, sub: `${c.fmtPct(r.dominant.share)} of the p50 path`, icon: 'star', tone: 'warn' },
      ]));
    }
    function waterfall(width) {
      const r = sim.result;
      const rows = r.rows;
      const shown = sim.shown;
      const W = Math.max(260, Math.round(width));
      const stacked = W < 540;
      const labelW = stacked ? 0 : Math.min(190, Math.round(W * 0.3));
      const rowH = stacked ? 44 : 32;
      const top = 22;
      const axisH = 34;
      const right = stacked ? 10 : 64;
      const H = top + rows.length * rowH + axisH + 4;
      const ext = Math.max(1, ...rows.map((x) => x.start + x.p99), r.totals.sumP50);
      const ax = K.niceAxis(0, ext, stacked ? 3 : 5, false);
      const x0 = labelW + 8;
      const pw = W - x0 - right;
      const X = (v) => x0 + (v / ax.hi) * pw;
      const done = sim.done;
      const out = [];
      out.push(`<svg class="wk-chart lat-wf" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-labelledby="${id}-wt ${id}-wd" focusable="false">`);
      out.push(`<title id="${id}-wt">${U.esc(r.spec.title)}</title><desc id="${id}-wd">${U.esc(done ? r.spec.alt : `${shown} of ${rows.length} hops revealed: ${rows.slice(0, shown).map((x) => `${x.label} ${x.skipped ? 'skipped' : ms(x.p50)}`).join(', ') || 'none yet'}.`)}</desc>`);
      for (const t of ax.ticks) {
        const x = X(t).toFixed(1);
        out.push(`<line class="wk-ch-grid" x1="${x}" x2="${x}" y1="${top}" y2="${top + rows.length * rowH}"/>`);
        out.push(`<text class="wk-ch-tick" x="${x}" y="${top + rows.length * rowH + 16}" text-anchor="middle">${U.esc(t === 0 ? '0' : ms(t))}</text>`);
      }
      out.push(`<text class="wk-ch-axis-label" x="${(x0 + pw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">Time since the tap (ms, p50 timeline)</text>`);
      rows.forEach((row, i) => {
        const y = top + i * rowH;
        const by = stacked ? y + 22 : y + 9;
        const visible = i < shown;
        const dom = done && row.hop === r.dominant.hop && !row.skipped && row.p50 > 0;
        const tone = TONE_VAR[TONE[row.hop] || 'ink'];
        const lx = stacked ? x0 : labelW;
        const anchor = stacked ? 'start' : 'end';
        const ly = stacked ? y + 14 : y + 20;
        out.push(`<text class="lat-label${visible ? '' : ' is-hidden'}${dom ? ' is-dom' : ''}" x="${lx}" y="${ly}" text-anchor="${anchor}">${U.esc(row.label)}${dom ? ' ★' : ''}</text>`);
        if (!visible) {
          out.push(`<line x1="${x0}" x2="${x0 + pw}" y1="${by + 7}" y2="${by + 7}" style="stroke:var(--d-muted);stroke-width:1;stroke-dasharray:2 5;opacity:0.6"/>`);
          return;
        }
        if (row.skipped || row.p50 <= 0) {
          out.push(`<text class="lat-skip" x="${X(row.start).toFixed(1)}" y="${by + 11}">${row.skipped ? 'skipped' : '0 ms (0-RTT)'}</text>`);
          return;
        }
        const a = X(row.start), b = Math.max(a + 2, X(row.end)), t99 = X(row.start + row.p99);
        out.push(`<line x1="${b.toFixed(1)}" x2="${t99.toFixed(1)}" y1="${by + 7}" y2="${by + 7}" style="stroke:var(${tone});stroke-width:1.6;stroke-dasharray:4 3"/>`);
        out.push(`<line x1="${t99.toFixed(1)}" x2="${t99.toFixed(1)}" y1="${by + 2}" y2="${by + 12}" style="stroke:var(${tone});stroke-width:1.6"/>`);
        out.push(`<rect x="${a.toFixed(1)}" y="${by}" width="${(b - a).toFixed(1)}" height="14" rx="3" style="fill:var(${tone});fill-opacity:${dom ? 0.55 : 0.28};stroke:var(${tone});stroke-width:${dom ? 2.2 : 1.2}"/>`);
        // The value goes right of the tail, else left of the bar, else above the bar at the right edge
        // (on narrow screens always on the label line, at the right).
        const lab = `${ms(row.p50)} · p99 ${ms(row.p99)}`;
        const lw = lab.length * 6.1;
        if (stacked) out.push(`<text class="lat-val" x="${W - 2}" y="${ly}" text-anchor="end">${U.esc(lab)}</text>`);
        else if (t99 + 6 + lw <= W - 2) out.push(`<text class="lat-val lat-halo" x="${(t99 + 6).toFixed(1)}" y="${by + 11}">${U.esc(lab)}</text>`);
        else if (a - 6 - lw >= x0) out.push(`<text class="lat-val lat-halo" x="${(a - 6).toFixed(1)}" y="${by + 11}" text-anchor="end">${U.esc(lab)}</text>`);
        else out.push(`<text class="lat-val lat-halo" x="${(W - 2).toFixed(1)}" y="${by - 3}" text-anchor="end">${U.esc(lab)}</text>`);
      });
      if (done) {
        const xm = X(r.totals.sumP50).toFixed(1);
        out.push(`<line x1="${xm}" x2="${xm}" y1="${top - 4}" y2="${top + rows.length * rowH}" style="stroke:var(--d-ink);stroke-width:1.4;stroke-dasharray:6 3"/>`);
        const right = Number(xm) > x0 + pw * 0.55;
        out.push(`<text class="wk-ch-note lat-halo" x="${right ? Number(xm) - 5 : Number(xm) + 5}" y="${top - 8}" text-anchor="${right ? 'end' : 'start'}" style="fill:var(--d-ink)">p50 path ${U.esc(ms(r.totals.sumP50))} (sum of the hops)</text>`);
      }
      out.push('</svg>');
      return out.join('');
    }

    // ---------------------------------------------------------------- settings
    function applyConfig(next, why) {
      const before = sim.done ? sim.result : null;
      cfg = K.config(M().params, next, 'latency').config;
      const wasDone = sim.done;
      sim = M().create(cfg);
      drawHonest();
      const pid = presetOf(cfg);
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === pid ? 'true' : 'false'));
      if (wasDone && predict.state() !== 'open' && why !== 'preset') {
        // After a reveal, changes redraw the whole waterfall at once and say what moved.
        M().run(sim);
        finished = true;
        tr.done(true);
        const r = sim.result;
        log.push(`${why ? `With ${why}: ` : ''}p50 ${ms(before.totals.p50)} → ${ms(r.totals.p50)}, p99 ${ms(before.totals.p99)} → ${ms(r.totals.p99)}; the largest part is ${r.dominant.label.toLowerCase()} (${c.fmtPct(r.dominant.share)}).`, 'info');
        draw();
        reveal();
        return;
      }
      tick = 0;
      finished = false;
      tr.done(false);
      log.clear();
      draw();
    }
    const current = () => Object.assign({}, cfg);
    offs.push(
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const p = PRESETS.find((x) => x.id === b.dataset.preset);
        if (!p) return;
        tr.pause();
        const next = Object.assign(current(), p.set);
        lastPreset = p.id;
        applyConfig(next, 'preset');
        el.querySelector('[data-settings]').innerHTML = String(settingsHtml());
        predict.reset();
        SD.ui.announce(`Scenario: ${p.label}. Predict the totals, then press Play.`);
      }),
      U.on(el, 'change', '.lat-seg input[type="radio"]', (e, inp) => {
        const key = inp.name.slice(id.length + 1);
        const next = current();
        next[key] = inp.value;
        applyConfig(next, KEY_TEXT[key] ? KEY_TEXT[key](inp.value) : '');
      }),
      U.on(el, 'change', '.lat-switches input[type="checkbox"]', (e, inp) => {
        const key = inp.id.slice(id.length + 1);
        const next = current();
        next[key] = inp.checked;
        applyConfig(next, KEY_TEXT[key] ? KEY_TEXT[key](inp.checked) : '');
      }),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const key = inp.dataset.num;
        const n = U.parseNumber(inp.value, 'ms');
        const p = M().params.find((x) => x.key === key);
        const bad = !Number.isFinite(n) || n < p.min || n > p.max;
        inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) { inp.value = cfg[key]; inp.setAttribute('aria-invalid', 'false'); SD.ui.announce(`${key === 'requests' ? 'Parallel requests' : 'Access network'} must be between ${p.min} and ${p.max}.`); return; }
        const next = current();
        next[key] = key === 'requests' ? Math.round(n) : n;
        inp.value = next[key];
        applyConfig(next, KEY_TEXT[key] ? KEY_TEXT[key](next[key]) : '');
      }),
    );
    obs = K.observeWidth(el.querySelector('[data-chart]'), () => draw());
    draw();
    return {
      destroy() { tr.destroy(); predict.destroy(); offs.forEach((f) => f()); if (obs) obs.stop(); },
      _state: () => ({ cfg, shown: sim.shown, done: sim.done, result: sim.result }),
    };
  }

  SD.widgets.register('latency', { title: 'Request-path latency waterfall', label: 'Simulated', mount });
})(typeof window !== 'undefined' ? window : globalThis);

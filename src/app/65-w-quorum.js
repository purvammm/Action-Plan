/* Widget "quorum": leaderless quorum replication (BRIEF A8 #6; SDModels.quorum, docs/MODELS.md §7 and §11). Simulated.
   Built on SD.wkit (59-w-kit.js). N replicas with R and W, per-replica latency, crashes, partitions and clock skew;
   a schedule of writes and reads is replayed on a space-time diagram (one lane per replica, every message drawn).
   The learner predicts, read by read, whether it returns fresh data, stale data or fails; stale reads, lost updates
   under last-writer-wins, hinted handoff and read repair are highlighted. Embed keys: the model's (n, r, w, latency,
   jitter, skew, mode, sloppy, spares, spareLatency, readRepair, timeoutMs, handoffMs, crash, partition, ops, count,
   writeShare, gapMs, settleMs, key, seed, logLimit) plus preset=<id> for one of the scenarios below. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;

  const MAX_PREDICT = 8;          // reads the learner predicts (the first ones in the schedule)
  const RUN_SECONDS = 8;          // a whole schedule plays in about 8 s at 1×
  const PRESETS = [
    { id: 'overlap', label: 'R + W > N', about: 'Three replicas of Kavya’s cart; C is the far one (40 ms to the backbone). Every write waits for 2 acknowledgements and every read for 2 answers, so each read quorum shares a replica with each write quorum.',
      config: { n: 3, r: 2, w: 2 } },
    { id: 'fast', label: 'R = 1, W = 1 and a missed write', about: 'Each write and read waits for one replica only, the coordinator itself. C is down from 95 to 180 ms and misses write 3. Predict each read, then switch on read repair and replay.',
      config: { n: 3, r: 1, w: 1, crash: ['C@95-180'], ops: ['w:A@0', 'r:C@20', 'w:A@100', 'r:B@140', 'r:C@250', 'r:C@350'] } },
    { id: 'skew', label: 'Clock skew loses an update', about: 'C’s clock runs 80 ms slow. Write 2 goes through C 40 ms after write 1 goes through A, so it carries the older timestamp. Under last-writer-wins, which value survives? Then try version vectors.',
      config: { n: 3, r: 2, w: 2, skew: [0, 0, -80], ops: ['w:A@0', 'w:C@40', 'r:B@200', 'r:A@300'] } },
    { id: 'sloppy', label: 'Partition and hinted handoff', about: 'B and C are cut off from A until 400 ms. With a sloppy quorum, A’s write is acknowledged by A and the spare S1, which keeps a hint for B and hands it over after the partition heals.',
      config: { n: 3, r: 2, w: 2, sloppy: true, spares: 1, partition: ['B+C@0-400'], ops: ['w:A@20', 'r:B@120', 'r:A@200', 'r:C@600'] } },
  ];
  const ASSUMPTIONS = [
    'Every replica hangs off a backbone with its own one-way latency: a message from x to y takes latency(x) + latency(y) plus a seeded jitter; a node’s messages to itself take 0 ms.',
    'A message is lost when its destination is down as it arrives, or when a partition separates the two nodes as it is sent or as it arrives. Crashed replicas keep their data.',
    'A write goes to every home replica and succeeds with W acknowledgements within the time-out (replicas that applied a failed write keep it). A read asks every home replica and returns the newest of the first R answers; with version vectors, the merged siblings.',
    'Last-writer-wins stamps a write with its coordinator’s clock (the time plus that replica’s skew): an acknowledged write is lost when an earlier-issued write carries a later timestamp.',
    'Sloppy quorum: a write that cannot reach a home replica goes to a spare, which keeps a hint and hands it back every handoff interval. Read repair sends the newest version to every replica that answered with an older one.',
    'A read is fresh if it returns the latest write acknowledged before it started (or a later one), stale if it returns something older, failed with fewer than R answers. One key, integer milliseconds, no anti-entropy and no client retries.',
    'The M4 lab’s Java QuorumSimulator replays the same seeded schedules; node tools/compare-models.mjs compares every read classification and lost write.',
  ];
  const CHOICES = [{ value: 'fresh', label: 'Fresh' }, { value: 'stale', label: 'Stale' }, { value: 'failed', label: 'Fails' }];
  const CLASS_TEXT = { fresh: 'fresh', stale: 'stale', failed: 'failed' };
  // Message styles: never colour alone (dash patterns differ, and the legend names each one).
  const MSG = {
    write: { cls: 'wq-m-write', label: 'write' }, ack: { cls: 'wq-m-ack', label: 'acknowledgement' },
    read: { cls: 'wq-m-read', label: 'read request' }, resp: { cls: 'wq-m-resp', label: 'read answer' },
    repair: { cls: 'wq-m-repair', label: 'read repair' }, hint: { cls: 'wq-m-hint', label: 'hinted handoff' }, hintAck: { cls: 'wq-m-ack', label: 'acknowledgement' },
  };

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const Q = root.SDModels && root.SDModels.quorum;
    if (!K || !Q || !root.SDModels.core) throw new Error('This build has no quorum model (SDModels.quorum) or widget toolkit (SD.wkit).');
    const c = root.SDModels.core;
    const id = K.uid('wq');
    const ms = (x) => `${c.fmtNum(Math.round(x))} ms`;

    // Embed keys: preset=<id> picks a scenario; every other key is a model key (MODELS.md §11).
    const given = Object.assign({}, config || {});
    delete given.id;
    const presetKey = given.preset != null ? String(given.preset) : null;
    delete given.preset;
    const notes = [];
    let base = PRESETS.find((p) => p.id === presetKey) || null;
    if (presetKey && !base) notes.push(`quorum: preset "${presetKey}" is not one of ${PRESETS.map((p) => p.id).join(', ')} (ignored)`);
    const scenarios = PRESETS.slice();
    if (Object.keys(given).length) {
      scenarios.unshift({ id: 'lesson', label: 'This lesson’s replicas', about: base ? base.about : '', config: Object.assign({}, base ? base.config : {}, given) });
      base = scenarios[0];
    }
    let scn = base || scenarios[0];

    // ---------------------------------------------------------------- state
    let raw0 = null;            // the scenario's settings as given (before parsing)
    let cfg = null;             // the model's normalised settings
    let warnings = [];
    let fieldWarn = {};         // settings key → the model's complaint about it
    let st = null;              // the live model state
    let msgs = [];              // messages sent so far: { kind, from, to, sent, at, op, write }
    let names = [];
    let extent = 1;             // time axis (ms)
    let cursor = 0;             // simulated time shown
    let counts = { repairs: 0, handoffs: 0 };
    let finished = false;
    let lostText = '';
    const readText = new Map(); // read id → the model's sentence about it
    let lastDraw = 0;

    el.innerHTML = String(html`<div class="wk wq" data-testid="widget-quorum">
      <div class="wk-top"><div data-presets></div>${K.honest(el, { label: 'Simulated', model: 'SDModels.quorum: a seeded discrete-event model of leaderless replication for one key (MODELS.md §7).', assumptions: ASSUMPTIONS })}</div>
      <div data-devnote></div>
      <p class="wk-intro" data-about></p>
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint wq-left"><p class="wk-section-title">Replicas and schedule</p><form data-settings novalidate aria-label="Quorum settings"></form></div>
        <div class="wq-main">
          <section data-predict aria-label="Your prediction"></section>
          <div data-transport></div>
          <div class="wk-panel wq-chart-panel">
            <div class="wq-chart-head"><p class="wk-section-title">Messages between replicas over time</p><p class="wk-small wk-muted" data-quorum-line></p></div>
            <div class="wq-scroll" data-scroll><div data-chart></div></div>
            <ul class="wk-legend wq-legend" data-legend></ul>
          </div>
          <div data-stats></div>
          <div class="wq-tables">
            <section class="wk-panel wq-ops-panel" aria-label="Operations"><p class="wk-section-title">Operations</p><div data-ops></div></section>
            <section class="wk-panel wq-nodes-panel" aria-label="Replicas now"><p class="wk-section-title" data-nodes-title>Replicas now</p><div data-nodes></div></section>
          </div>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const $ = (s) => el.querySelector(s);
    const box = {
      presets: $('[data-presets]'), devnote: $('[data-devnote]'), about: $('[data-about]'), settings: $('[data-settings]'), predict: $('[data-predict]'),
      transport: $('[data-transport]'), scroll: $('[data-scroll]'), chart: $('[data-chart]'), legend: $('[data-legend]'), quorumLine: $('[data-quorum-line]'),
      stats: $('[data-stats]'), ops: $('[data-ops]'), nodes: $('[data-nodes]'), nodesTitle: $('[data-nodes-title]'), log: $('[data-log]'),
    };
    const log = K.log(box.log, { label: 'What happened, step by step', limit: 6, empty: 'Press Step to follow one message at a time, or Play to replay the schedule.' });

    /** Wraps the model's event queue so the widget sees every message it sends (to draw them). */
    function instrument(s) {
      const sent = [];
      if (s.q && typeof s.q.push === 'function') {
        const push = s.q.push;
        s.q.push = (t, item) => {
          if (item && item.type === 'msg') sent.push({ kind: item.kind, from: item.from, to: item.to, sent: item.sentAt, at: t, op: item.op, write: item.versions && item.versions[0] ? item.versions[0].writeId : null });
          return push(t, item);
        };
      }
      return sent;
    }
    const upAt = (node, t) => !(st.crashes || []).some((w) => w.nodes.includes(node) && w.from <= t && t < w.to);
    const joined = (a, b, t) => !(st.partitions || []).some((p) => p.from <= t && t < p.to && p.nodes.includes(a) !== p.nodes.includes(b));
    const delivered = (m) => upAt(m.to, m.at) && joined(m.from, m.to, m.sent) && joined(m.from, m.to, m.at);

    function build(settings) {
      raw0 = settings;
      const r = K.config(Q.params, settings, 'quorum');
      warnings = r.warnings.concat(notes);
      // A first run sets the time axis: up to the last sentence (or message) of the schedule.
      const pre = Q.create(r.config);
      const preMsgs = instrument(pre);
      const evs = Q.run(pre);
      let last = 0;
      for (const e of evs) if (e.kind !== 'lost' && e.t > last) last = e.t;
      for (const m of preMsgs) if (m.at > last && m.sent <= last) last = m.at;
      extent = Math.max(50, last * 1.04 + 10);
      // The live run.
      st = Q.create(r.config);
      msgs = instrument(st);
      cfg = st.config;
      names = st.names;
      fieldWarn = {};
      for (const w of st.warnings) {
        warnings.push(w);
        const m = /^quorum: (crash|partition|operation|r |w )/.exec(w);
        if (m) { const k = m[1] === 'operation' ? 'ops' : m[1].trim(); fieldWarn[k] = fieldWarn[k] ? `${fieldWarn[k]} ${w.slice(8)}` : w.slice(8); }
      }
      cursor = 0;
      counts = { repairs: 0, handoffs: 0 };
      finished = false;
      lostText = '';
      readText.clear();
    }

    // ---------------------------------------------------------------- the prediction
    const opsNow = () => Q.snapshot(st).ops;
    function predictSpec() {
      const reads = opsNow().filter((o) => o.type === 'read');
      const overlap = cfg.r + cfg.w > cfg.n;
      if (!reads.length) {
        return { question: `This schedule has no reads. N = ${cfg.n}, W = ${cfg.w}: how many of its ${opsNow().length} writes will be acknowledged?`, fields: [{ key: 'acked', label: 'Acknowledged writes', kind: 'number', min: 0, max: opsNow().length, placeholder: 'for example 3' }] };
      }
      const some = reads.slice(0, MAX_PREDICT);
      return {
        question: `N = ${cfg.n}, R = ${cfg.r}, W = ${cfg.w} (R + W ${overlap ? '>' : '≤'} N). For ${some.length === reads.length ? 'each read' : `the first ${some.length} reads`}: will it return the latest acknowledged write (fresh), something older (stale), or fail with fewer than R answers?`,
        fields: some.map((o) => ({ key: `r${o.id}`, label: `Read ${o.id} via ${o.via} at ${ms(o.t)}`, kind: 'choice', options: CHOICES })),
      };
    }
    let predict = null;
    function arm() {
      const spec = predictSpec();
      if (!predict) {
        predict = K.predict(box.predict, Object.assign({
          ctx, commitLabel: 'Commit and replay', skipLabel: 'Replay without predicting',
          onCommit() { tr.play(); },
          onAgain() { restart(); },
        }, spec));
      } else predict.reset(spec);
    }

    const tr = K.transport(box.transport, {
      ctx, label: 'Replay controls', speeds: [0.25, 0.5, 1, 2, 4], speed: 1,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Replay without predicting.'); },
      onTick(dt, speed) {
        cursor = Math.min(extent, cursor + (dt * speed * extent) / (RUN_SECONDS * 1000));
        take(Q.run(st, cursor));
        if (cursor >= extent) { take(Q.run(st)); finish(); return false; }
        const now = performance.now();
        if (now - lastDraw > 50) { lastDraw = now; draw(); }
        return true;
      },
      onSkip() { take(Q.run(st)); cursor = extent; finish(); return false; },
      onStep() {
        const ev = Q.step(st);
        if (!ev) { cursor = extent; finish(); return false; }
        cursor = Math.max(cursor, Math.min(extent, ev.t));
        take([ev]);
        draw();
        if (st.done) { cursor = extent; finish(); return false; }
        return true;
      },
      onReset() { restart(); },
      onChange(playing) {
        log.busy(playing);
        if (!playing && !finished && cursor > 0) { draw(); log.push(`Paused at ${ms(cursor)}.`, 'info'); }
      },
    });

    /** Takes model events into the log (one sentence each; silent while Play keeps the log busy) and the counters. */
    function take(evs) {
      for (const e of evs) {
        if (e.kind === 'repair' && /^Read repair for/.test(e.text)) counts.repairs++;
        if (e.kind === 'handoff' && /received the hinted write/.test(e.text)) counts.handoffs++;
        if (e.kind === 'read' && e.op) readText.set(e.op, e.text);
        if (e.kind === 'op' && e.op && /^Read \d+ (via .+ failed|failed)/.test(e.text)) readText.set(e.op, e.text);
        if (e.kind === 'lost') lostText = e.text;
        const kind = e.class === 'stale' || e.kind === 'lost' ? 'error' : e.kind === 'drop' || /failed/.test(e.text) ? 'warn' : e.kind === 'repair' || e.kind === 'handoff' ? 'ok' : '';
        log.push(e.text, kind);
      }
    }

    function finish() {
      if (finished) { draw(); return; }
      finished = true;
      if (!st.done) take(Q.run(st));
      tr.done(true);
      log.busy(false);
      const s = Q.snapshot(st);
      log.push(`Replay finished: ${s.reads.fresh} fresh, ${s.reads.stale} stale and ${s.reads.failed} failed read${s.reads.total === 1 ? '' : 's'}; ${s.writes.ok} of ${s.writes.total} writes acknowledged${s.writes.lost ? `, ${s.writes.lost} lost under last-writer-wins` : ''}.`, s.reads.stale || s.writes.lost ? 'warn' : 'ok');
      draw();
      reveal(s);
    }
    function reveal(s) {
      const stt = predict.state();
      if (stt === 'open') return;
      const v = predict.values() || {};
      const notesA = Q.analyse(cfg).notes;
      const reads = s.ops.filter((o) => o.type === 'read');
      if (!reads.length) {
        const acked = s.writes.ok;
        const ok = stt === 'skipped' ? null : Number(v.acked) === acked;
        predict.reveal({ ok, title: ok == null ? `${acked} of ${s.writes.total} writes acknowledged` : ok ? `Right: ${acked} acknowledged` : `Not quite: ${acked} acknowledged`, html: String(html`<ul>${notesA.map((x) => html`<li>${x}</li>`)}</ul>`) });
        return;
      }
      const some = reads.slice(0, MAX_PREDICT);
      let right = 0;
      const items = some.map((o) => {
        const guess = v[`r${o.id}`];
        const hit = guess === o.class;
        if (hit) right++;
        const text = readText.get(o.id) || '';
        return html`<li class="wq-verdict-item${stt === 'skipped' ? '' : hit ? ' is-right' : ' is-wrong'}">${stt === 'skipped' ? '' : SD.ui.icon(hit ? 'check' : 'x', { size: 15 })}<div><p><strong>Read ${o.id} via ${o.via}</strong>: ${classBadge(o)}${stt === 'skipped' ? '' : html` <span class="wk-muted">(you said ${CLASS_TEXT[guess] || guess})</span>`}${o.conflict ? ' with siblings to merge' : ''}</p>${text ? html`<p class="wk-small wk-muted">${text}</p>` : ''}</div></li>`;
      });
      const ok = stt === 'skipped' ? null : right === some.length;
      const title = stt === 'skipped' ? `${s.reads.stale} stale, ${s.reads.fresh} fresh and ${s.reads.failed} failed read${s.reads.total === 1 ? '' : 's'}` : ok ? `All ${some.length} reads right` : `${right} of ${some.length} reads right`;
      const lost = lostText ? html`<p class="wq-lost">${SD.ui.icon('alert', { size: 15 })}<span>${lostText}</span></p>` : '';
      predict.reveal({ ok, title, html: String(html`<ul class="wq-verdicts">${items}</ul>${lost}<p class="wq-why-title">Why, from the settings</p><ul>${notesA.map((x) => html`<li>${x}</li>`)}</ul>${tips()}`) });
    }
    function tips() {
      const t = [];
      if (scn.id === 'fast' && !cfg.readRepair) t.push('Switch on read repair and replay: the replica that missed a write is repaired after a read that asked it, so the next read through it is fresh.');
      if (cfg.mode === 'lww' && (cfg.skew || []).some((x) => x)) t.push('Switch to version vectors and replay: the concurrent writes come back as two siblings instead of one silently winning.');
      if (cfg.sloppy) t.push('Switch the sloppy quorum off and replay: the write then needs two home replicas, cannot get them during the partition and fails instead of hiding on a spare.');
      if (!(cfg.r + cfg.w > cfg.n)) t.push(`Raise R or W until R + W > N (${cfg.n}) and replay.`);
      return t.length ? html`<p class="wq-why-title">Try next</p><ul>${t.map((x) => html`<li>${x}</li>`)}</ul>` : '';
    }
    function classBadge(o) {
      if (o.class === 'stale') return SD.ui.badge('stale', 'danger', { icon: 'alert' });
      if (o.class === 'failed') return SD.ui.badge('failed', 'warn', { icon: 'x' });
      if (o.class === 'fresh') return SD.ui.badge('fresh', 'ok', { icon: 'check' });
      return SD.ui.badge('waiting', 'outline');
    }

    // ---------------------------------------------------------------- settings
    const txt = (arr) => (arr || []).join(', ');
    /** Which collapsed settings groups are open: kept across redraws, or opened when the scenario uses them. */
    function openGroups(keep) {
      const was = keep ? Object.fromEntries(U.$$('details[data-d]', box.settings).map((d) => [d.dataset.d, d.open])) : {};
      const faults = (cfg.crash || []).length > 0 || (cfg.partition || []).length > 0 || (cfg.skew || []).some((x) => x) || !!fieldWarn.crash || !!fieldWarn.partition;
      return { faults: was.faults != null ? was.faults || !!fieldWarn.crash || !!fieldWarn.partition : faults, schedule: was.schedule != null ? was.schedule || !!fieldWarn.ops : !!fieldWarn.ops };
    }
    function settingsHtml(open) {
      open = open || {};
      const opt = (n) => Array.from({ length: n }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
      const sel = (k, label, options, value, hint) => html`<div class="field wk-field"><label class="field-label" for="${id}-${k}">${label}</label><select class="select wq-select" id="${id}-${k}" data-k="${k}"${raw(hint ? ` aria-describedby="${id}-${k}-hint"` : '')}>${options.map((o) => html`<option value="${o.value}"${raw(String(o.value) === String(value) ? ' selected' : '')}>${o.label}</option>`)}</select>${hint ? html`<p class="field-hint" id="${id}-${k}-hint">${hint}</p>` : ''}</div>`;
      const text = (k, label, value, hint, ph, area) => {
        const bad = fieldWarn[k];
        const hid = `${id}-${k}-hint`;
        const a = { id: `${id}-${k}`, 'data-t': k, autocomplete: 'off', spellcheck: 'false', placeholder: ph, 'aria-describedby': hid, 'aria-invalid': bad ? 'true' : null };
        const control = area ? html`<textarea class="textarea wq-text" rows="2"${SD.ui.attrs(a)}>${value}</textarea>` : html`<input class="input wq-text" type="text" value="${value}"${SD.ui.attrs(a)}>`;
        return html`<div class="field wk-field${bad ? ' is-invalid' : ''}"><label class="field-label" for="${id}-${k}">${label}</label>${control}<p class="field-hint" id="${hid}">${bad ? html`<span class="wq-bad">${SD.ui.icon('alert', { size: 14 })}${bad}</span> ` : ''}${hint}</p></div>`;
      };
      const overlap = cfg.r + cfg.w > cfg.n;
      return html`<div class="wk-form wq-settings">
        <div class="wq-nrw">${sel('n', 'N replicas', opt(7), cfg.n)}${sel('r', 'R (read)', opt(cfg.n), cfg.r)}${sel('w', 'W (write)', opt(cfg.n), cfg.w)}</div>
        <p class="wq-overlap ${overlap ? 'is-ok' : 'is-warn'}">${SD.ui.icon(overlap ? 'check-circle' : 'alert', { size: 16 })}<span>R + W = ${cfg.r + cfg.w} ${overlap ? '>' : '≤'} N = ${cfg.n}: ${overlap ? 'every read quorum overlaps every write quorum' : 'a read can miss every replica with the latest write'}</span></p>
        ${SD.ui.segmented({ name: `${id}-mode`, label: 'Conflicts', options: [{ value: 'lww', label: 'Last writer wins' }, { value: 'vv', label: 'Version vectors' }], value: cfg.mode, size: 'sm', hideLabel: false, cls: 'wq-seg' })}
        <div class="wk-toggles">
          ${SD.ui.switchField({ id: `${id}-readRepair`, label: 'Read repair', checked: cfg.readRepair, hint: 'fix replicas that answered with an older copy' })}
          ${SD.ui.switchField({ id: `${id}-sloppy`, label: 'Sloppy quorum', checked: cfg.sloppy, hint: 'spares take writes for unreachable replicas (hinted handoff)' })}
        </div>
        <details class="wq-more" data-d="faults"${raw(open.faults ? ' open' : '')}><summary>Latency, clock skew and failures</summary><div class="wq-more-body">
          ${text('latency', 'Latency to the backbone', txt(cfg.latency), `ms per replica, ${names.slice(0, cfg.n).join(', ')}`, '5, 10, 40')}
          ${text('skew', 'Clock skew', txt(cfg.skew), 'ms per replica; empty = all clocks right', '0, 0, -80')}
          ${text('crash', 'Crashes', txt(cfg.crash), 'C@1000-3000: C is down from 1 s to 3 s', 'none')}
          ${text('partition', 'Partitions', txt(cfg.partition), 'B+C@2000-4000 cuts B and C off from the rest', 'none')}
        </div></details>
        <details class="wq-more" data-d="schedule"${raw(open.schedule ? ' open' : '')}><summary>Schedule, time-outs and jitter</summary><div class="wq-more-body">
          ${text('ops', 'Schedule', txt(cfg.ops), 'w:A@0 writes via A at 0 ms, r:B@40 reads via B; empty = a seeded schedule', 'seeded', true)}
          <div class="wk-form-grid">
          ${K.numField({ id: `${id}-timeoutMs`, label: 'Time-out', unit: 'ms', value: cfg.timeoutMs, attrs: { 'data-num': 'timeoutMs' } })}
          ${K.numField({ id: `${id}-jitter`, label: 'Jitter', unit: 'ms', value: cfg.jitter, hint: '0 … this per message', attrs: { 'data-num': 'jitter' } })}
          ${K.numField({ id: `${id}-handoffMs`, label: 'Handoff every', unit: 'ms', value: cfg.handoffMs, attrs: { 'data-num': 'handoffMs' } })}
          ${K.numField({ id: `${id}-count`, label: 'Seeded operations', unit: 'ops', value: cfg.count, attrs: { 'data-num': 'count' } })}
          ${K.numField({ id: `${id}-gapMs`, label: 'Mean gap', unit: 'ms', value: cfg.gapMs, attrs: { 'data-num': 'gapMs' } })}
          ${K.numField({ id: `${id}-seed`, label: 'Seed', value: cfg.seed, attrs: { 'data-num': 'seed' } })}
          </div>
        </div></details>
      </div>`;
    }

    // ---------------------------------------------------------------- drawing
    const nodeName = (i) => names[i];
    function geometry(width) {
      const W = Math.max(560, Math.floor(width));
      const lanes = names.length;
      const laneH = 66;
      const top = 54;            // two rows of window notes (crashes, partitions) and the "now" label above the lanes
      const left = 78;
      const right = 16;
      const H = top + lanes * laneH + 34;
      const pw = W - left - right;
      return { W, H, laneH, top, left, right, pw, X: (t) => left + (Math.max(0, Math.min(extent, t)) / extent) * pw, Y: (i) => top + i * laneH + laneH / 2 };
    }
    function doneAt(o) {
      if (o.status === 'pending') return null;
      if (o.latency != null) return o.t + o.latency;
      const via = names.indexOf(o.via);
      return upAt(via, o.t) ? o.t + cfg.timeoutMs : o.t;
    }
    function diagram(width) {
      const g = geometry(width);
      const snap = Q.snapshot(st);
      const pid = `${id}-pat`;
      const out = [];
      const desc = `Space-time diagram of ${names.length} replicas over ${ms(extent)}. ${snap.ops.filter((o) => o.t <= cursor).map((o) => `${o.type === 'write' ? 'Write' : 'Read'} ${o.id} via ${o.via} at ${ms(o.t)}: ${o.status === 'pending' ? 'in progress' : o.type === 'read' ? o.class : o.status === 'ok' ? (o.lost ? 'acknowledged, then lost' : 'acknowledged') : 'failed'}`).join('; ') || 'nothing has happened yet'}.`;
      out.push(`<svg class="wq-svg" width="${g.W}" height="${g.H}" viewBox="0 0 ${g.W} ${g.H}" role="img" aria-labelledby="${id}-dt ${id}-dd" focusable="false">`);
      out.push(`<title id="${id}-dt">Messages between replicas over time</title><desc id="${id}-dd">${esc(desc)}</desc>`);
      out.push(`<defs><pattern id="${pid}-down" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" class="wq-down-bg"/><rect width="2.4" height="7" class="wq-down-fg"/></pattern>` +
        `<pattern id="${pid}-stale" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="wq-stale-bg"/><rect width="2" height="5" class="wq-stale-fg"/></pattern>` +
        `<marker id="${pid}-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" class="wq-arrowhead"/></marker></defs>`);
      // time grid
      const ax = K.niceAxis(0, extent, g.W < 700 ? 5 : 8, true);
      for (const t of ax.ticks) {
        if (t > extent + 1e-6) continue;
        const x = g.X(t).toFixed(1);
        out.push(`<line class="wq-grid" x1="${x}" x2="${x}" y1="${g.top - 4}" y2="${g.top + names.length * g.laneH}"/>`);
        out.push(`<text class="wq-tick" x="${x}" y="${g.top + names.length * g.laneH + 15}" text-anchor="middle">${esc(t ? ms(t) : '0')}</text>`);
      }
      out.push(`<text class="wq-axis-label" x="${(g.left + g.pw / 2).toFixed(1)}" y="${g.H - 3}" text-anchor="middle">Simulated time (ms)</text>`);
      // partitions: a dashed frame around the cut-off lanes for the window
      const notes = [];          // window notes for the band above the lanes: { x, text, cls }
      (st.partitions || []).forEach((p) => {
        if (p.from > cursor) return;
        const x0 = g.X(p.from);
        const x1 = g.X(Math.min(p.to, cursor));
        for (const i of p.nodes) out.push(`<rect class="wq-part" x="${x0.toFixed(1)}" y="${(g.Y(i) - g.laneH / 2 + 4).toFixed(1)}" width="${Math.max(1, x1 - x0).toFixed(1)}" height="${g.laneH - 8}" rx="6"/>`);
        notes.push({ x: x0, text: `partition ${ms(p.from)}–${ms(p.to)}: ${p.nodes.map(nodeName).join(' + ')} cut off`, cls: 'wq-note-part' });
      });
      // lanes
      names.forEach((n, i) => {
        const y = g.Y(i).toFixed(1);
        const spare = i >= cfg.n;
        out.push(`<text class="wq-lane-name" x="6" y="${(g.Y(i) - 2).toFixed(1)}">${esc(n)}</text>`);
        const skew = st.skew ? st.skew[i] : 0;
        out.push(`<text class="wq-lane-sub" x="6" y="${(g.Y(i) + 12).toFixed(1)}">${esc(spare ? 'spare' : `${st.lat ? st.lat[i] : ''} ms`)}${skew ? esc(` · ${skew > 0 ? '+' : ''}${skew}`) : ''}</text>`);
        out.push(`<line class="wq-lane${spare ? ' is-spare' : ''}" x1="${g.left}" x2="${g.left + g.pw}" y1="${y}" y2="${y}"/>`);
        for (const w of st.crashes || []) {
          if (!w.nodes.includes(i) || w.from > cursor) continue;
          const x0 = g.X(w.from);
          const x1 = g.X(Math.min(w.to, cursor));
          out.push(`<rect x="${x0.toFixed(1)}" y="${(g.Y(i) - 7).toFixed(1)}" width="${Math.max(1, x1 - x0).toFixed(1)}" height="14" rx="3" style="fill:url(#${pid}-down)" class="wq-down"/>`);
          notes.push({ x: x0, text: `${n} down ${ms(w.from)}–${ms(w.to)}`, cls: 'wq-note-down' });
        }
      });
      // operations: a band on the coordinator's lane from start to completion
      for (const o of snap.ops) {
        if (o.t > cursor) continue;
        const i = names.indexOf(o.via);
        const end = doneAt(o);
        const x0 = g.X(o.t);
        const x1 = g.X(end == null || end > cursor ? cursor : end);
        out.push(`<rect class="wq-op-band ${o.type === 'write' ? 'is-write' : 'is-read'}" x="${x0.toFixed(1)}" y="${(g.Y(i) - 4).toFixed(1)}" width="${Math.max(1.5, x1 - x0).toFixed(1)}" height="8" rx="4"/>`);
      }
      // messages
      for (const m of msgs) {
        if (m.from === m.to || m.sent > cursor) continue;
        const s = MSG[m.kind] || MSG.read;
        const x0 = g.X(m.sent), y0 = g.Y(m.from);
        let x1 = g.X(m.at), y1 = g.Y(m.to);
        const arrived = m.at <= cursor;
        if (!arrived) {
          const f = (cursor - m.sent) / Math.max(1e-9, m.at - m.sent);
          x1 = x0 + (x1 - x0) * f;
          y1 = y0 + (y1 - y0) * f;
        }
        const lost = arrived && !delivered(m);
        out.push(`<line class="wq-msg ${s.cls}${lost ? ' is-lost' : ''}" x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"${arrived && !lost ? ` marker-end="url(#${pid}-arr)"` : ''}/>`);
        if (lost) out.push(`<path class="wq-x" d="M${(x1 - 4).toFixed(1)} ${(y1 - 4).toFixed(1)}l8 8M${(x1 + 4).toFixed(1)} ${(y1 - 4).toFixed(1)}l-8 8"/>`);
        if ((m.kind === 'hint' || m.kind === 'repair') && arrived) out.push(`<text class="wq-note wq-halo ${m.kind === 'hint' ? 'wq-note-hint' : 'wq-note-repair'}" x="${((x0 + x1) / 2 + 4).toFixed(1)}" y="${((y0 + y1) / 2 - 4).toFixed(1)}">${m.kind === 'hint' ? 'hint' : 'repair'}${m.write ? ` w${m.write}` : ''}</text>`);
      }
      // window notes in up to two rows above the lanes, each starting where its window starts
      const noteRows = [-1e9, -1e9];
      notes.sort((a, b) => a.x - b.x).forEach((nt) => {
        const w = nt.text.length * 6.2;
        const x = Math.min(nt.x, g.left + g.pw - w);
        let k = noteRows.findIndex((end) => end + 8 < x);
        if (k < 0) k = noteRows.indexOf(Math.min(...noteRows));
        noteRows[k] = x + w;
        out.push(`<line class="wq-note-tick ${nt.cls}" x1="${nt.x.toFixed(1)}" x2="${nt.x.toFixed(1)}" y1="${(16 + k * 13).toFixed(1)}" y2="${g.top - 6}"/><text class="wq-note ${nt.cls} wq-halo" x="${(x + 3).toFixed(1)}" y="${(13 + k * 13).toFixed(1)}">${esc(nt.text)}</text>`);
      });
      // operation markers and results (labels in two rows above and two below each lane)
      const rowsAbove = names.map(() => [-1e9, -1e9]);
      const rowsBelow = names.map(() => [-1e9, -1e9]);
      const place = (rows, x, w) => { for (let k = 0; k < rows.length; k++) if (x - w / 2 > rows[k] + 3) { rows[k] = x + w / 2; return k; } return -1; };
      for (const o of snap.ops) {
        if (o.t > cursor) continue;
        const i = names.indexOf(o.via);
        const x = g.X(o.t), y = g.Y(i);
        const label = `${o.type === 'write' ? 'W' : 'R'}${o.id}`;
        if (o.type === 'write') out.push(`<rect class="wq-op is-write${o.lost && finished ? ' is-lost' : ''}" x="${(x - 5).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="10" height="10" rx="2"${o.lost && finished ? ` style="fill:url(#${pid}-stale)"` : ''}/>`);
        else out.push(`<circle class="wq-op is-read" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.2"/>`);
        const k = place(rowsAbove[i], x, label.length * 7 + 4);
        if (k >= 0) out.push(`<text class="wq-op-label wq-halo" x="${x.toFixed(1)}" y="${(y - 10 - k * 13).toFixed(1)}" text-anchor="middle">${label}</text>`);
        const end = doneAt(o);
        if (end == null || end > cursor) continue;
        const xe = g.X(end);
        let res;
        let cls;
        if (o.type === 'read') {
          res = o.class === 'stale' ? `R${o.id} stale` : o.class === 'failed' ? `R${o.id} failed` : `R${o.id} fresh`;
          cls = o.class === 'stale' ? 'is-stale' : o.class === 'failed' ? 'is-failed' : 'is-fresh';
        } else {
          res = o.status === 'failed' ? `W${o.id} failed` : o.lost && finished ? `W${o.id} lost` : `W${o.id} ok`;
          cls = o.status === 'failed' ? 'is-failed' : o.lost && finished ? 'is-stale' : 'is-fresh';
        }
        const mark = cls === 'is-fresh' ? `<path class="wq-res-mark ${cls}" d="M${(xe - 4).toFixed(1)} ${y.toFixed(1)}l3 3l5 -6"/>` : cls === 'is-failed' ? `<path class="wq-res-mark ${cls}" d="M${(xe - 4).toFixed(1)} ${(y - 4).toFixed(1)}l8 8M${(xe + 4).toFixed(1)} ${(y - 4).toFixed(1)}l-8 8"/>` : `<rect class="wq-res-mark ${cls}" x="${(xe - 5).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="10" height="10" rx="2" style="fill:url(#${pid}-stale)"/>`;
        out.push(mark);
        const kb = place(rowsBelow[i], xe, res.length * 6.6 + 4);
        if (kb >= 0) out.push(`<text class="wq-res wq-halo ${cls}" x="${xe.toFixed(1)}" y="${(y + 18 + kb * 12).toFixed(1)}" text-anchor="middle">${esc(res)}</text>`);
      }
      // the cursor
      if (cursor > 0 && cursor < extent) {
        const x = g.X(cursor).toFixed(1);
        out.push(`<line class="wq-now" x1="${x}" x2="${x}" y1="${g.top - 12}" y2="${g.top + names.length * g.laneH}"/>`);
        out.push(`<text class="wq-note wq-now-label wq-halo" x="${x}" y="${g.top - 15}" text-anchor="${Number(x) > g.left + g.pw * 0.85 ? 'end' : Number(x) < g.left + 30 ? 'start' : 'middle'}">now ${esc(ms(cursor))}</text>`);
      }
      out.push('</svg>');
      return out.join('');
    }
    function legendHtml() {
      const seg = (cls) => html`<svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" focusable="false"><line class="wq-msg ${cls}" x1="1" y1="5" x2="25" y2="5"/></svg>`;
      const items = [
        html`<li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><rect class="wq-op is-write" x="1" y="1" width="10" height="10" rx="2"/></svg>write (W)</li>`,
        html`<li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><circle class="wq-op is-read" cx="6" cy="6" r="4.6"/></svg>read (R)</li>`,
        html`<li>${seg('wq-m-write')}write message</li>`, html`<li>${seg('wq-m-read')}read request</li>`, html`<li>${seg('wq-m-ack')}answer or acknowledgement</li>`,
      ];
      if (cfg.readRepair) items.push(html`<li>${seg('wq-m-repair')}read repair</li>`);
      if (cfg.sloppy) items.push(html`<li>${seg('wq-m-hint')}hinted handoff</li>`);
      items.push(html`<li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path class="wq-x" d="M2 2l8 8M10 2l-8 8"/></svg>message lost</li>`);
      if ((st.crashes || []).length) items.push(html`<li><svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true" focusable="false"><rect x="1" y="1" width="18" height="10" rx="2" style="fill:url(#${id}-pat-down)" class="wq-down"/></svg>replica down</li>`);
      if ((st.partitions || []).length) items.push(html`<li><svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true" focusable="false"><rect class="wq-part" x="1" y="1" width="18" height="10" rx="3"/></svg>partitioned</li>`);
      items.push(html`<li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><rect class="wq-res-mark is-stale" x="1" y="1" width="10" height="10" rx="2" style="fill:url(#${id}-pat-stale)"/></svg>stale read or lost write</li>`);
      return html`${items}`;
    }
    function drawChart() {
      const w = Math.floor(box.scroll.clientWidth || el.clientWidth || 600);
      box.chart.innerHTML = diagram(w);
      const wide = box.chart.firstElementChild && box.chart.firstElementChild.getAttribute('width') > w + 1;
      box.scroll.classList.toggle('is-scroll', !!wide);
      if (wide) { box.scroll.setAttribute('tabindex', '0'); box.scroll.setAttribute('role', 'region'); box.scroll.setAttribute('aria-label', 'Messages between replicas (scrolls sideways)'); }
      else { box.scroll.removeAttribute('tabindex'); box.scroll.removeAttribute('role'); box.scroll.removeAttribute('aria-label'); }
    }
    function drawStats(s) {
      const overlap = cfg.r + cfg.w > cfg.n;
      box.stats.innerHTML = String(K.stats([
        { id: 'reads', label: 'Stale reads', value: `${s.reads.stale} of ${s.reads.total}`, sub: `${s.reads.fresh} fresh · ${s.reads.failed} failed${s.reads.conflicts ? ` · ${s.reads.conflicts} with siblings` : ''}`, icon: s.reads.stale ? 'alert' : 'check-circle', tone: s.reads.stale ? 'danger' : s.reads.total && s.reads.fresh === s.reads.total && finished ? 'ok' : '' },
        { id: 'writes', label: 'Writes acknowledged', value: `${s.writes.ok} of ${s.writes.total}`, sub: `${s.writes.failed} failed · ${s.writes.lost} lost${cfg.mode === 'vv' ? ' (version vectors keep siblings)' : ''}`, icon: s.writes.lost ? 'alert' : 'database', tone: s.writes.lost ? 'danger' : '' },
        { id: 'quorum', label: 'Quorums', value: `R ${cfg.r} + W ${cfg.w} ${overlap ? '>' : '≤'} N ${cfg.n}`, sub: overlap ? 'read and write quorums overlap' : 'no overlap: stale reads possible', icon: overlap ? 'check' : 'alert', tone: overlap ? '' : 'warn' },
        { id: 'repairs', label: 'Repairs and hints', value: `${counts.repairs} · ${counts.handoffs}`, sub: `read repairs · hints handed back${cfg.readRepair || cfg.sloppy ? '' : ' (both off)'}`, icon: 'reset' },
      ]));
    }
    function drawOps(s) {
      const rows = s.ops.map((o) => {
        const started = o.t <= cursor;
        const end = doneAt(o);
        const done = started && end != null && end <= cursor;
        let outcome;
        if (!started) outcome = html`<span class="wk-muted">at ${ms(o.t)}</span>`;
        else if (!done) outcome = html`<span class="wk-muted">in progress…</span>`;
        else if (o.type === 'read') outcome = o.class === 'failed' ? html`${classBadge(o)} <span class="wk-muted">fewer than ${cfg.r} answer${cfg.r === 1 ? '' : 's'} in time</span>` : html`${classBadge(o)} returns ${o.result && o.result.length ? o.result.map((x) => `w${x}`).join(' and ') : 'nothing'}${o.expected ? html`<span class="wk-muted"> (latest acknowledged: w${o.expected})</span>` : ''}`;
        else outcome = o.status === 'failed' ? html`${SD.ui.badge('failed', 'warn', { icon: 'x' })} <span class="wk-muted">fewer than ${cfg.w} acknowledgements</span>` : html`${o.lost && finished ? SD.ui.badge('lost update', 'danger', { icon: 'alert' }) : SD.ui.badge('acknowledged', 'ok', { icon: 'check' })} <span class="wk-muted">by ${o.acks.join(', ')} in ${ms(o.latency)}${o.ts != null ? ` · ts ${o.ts}` : o.vv ? ` · ${o.vv}` : ''}</span>`;
        return html`<tr class="${done && (o.class === 'stale' || (o.lost && finished)) ? 'is-bad' : ''}"><th scope="row"><span class="wq-op-tag ${o.type === 'write' ? 'is-write' : 'is-read'}">${o.type === 'write' ? 'W' : 'R'}${o.id}</span> ${o.type === 'write' ? 'write' : 'read'} via ${o.via}</th><td class="nums">${ms(o.t)}</td><td>${outcome}</td></tr>`;
      });
      box.ops.innerHTML = String(html`<div class="table-wrap wq-table" tabindex="0" role="region" aria-label="Operations and their outcomes"><table><thead><tr><th scope="col">Operation</th><th scope="col">Starts</th><th scope="col">Outcome</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    }
    function drawNodes(s) {
      box.nodesTitle.textContent = cursor > 0 && !finished ? `Replicas at ${ms(cursor)}` : finished ? 'Replicas at the end' : 'Replicas';
      const rows = s.nodes.map((n, i) => {
        const up = upAt(i, Math.min(cursor, extent));
        const holds = n.versions.length ? n.versions.map((x) => `w${x}`).join(' and ') + (n.versions.length > 1 ? ' (siblings)' : '') + (n.ts != null && cfg.mode === 'lww' ? ` · ts ${n.ts}` : '') : 'nothing yet';
        return html`<tr><th scope="row">${n.name}${n.spare ? html` <span class="wk-muted">spare</span>` : ''}</th><td>${up ? SD.ui.badge('up', 'ok', { icon: 'check' }) : SD.ui.badge('down', 'danger', { icon: 'x' })}</td><td class="wq-holds">${holds}</td><td>${n.hints.length ? n.hints.map((h) => `w${h.write} for ${h.for}`).join(', ') : html`<span class="wk-muted">–</span>`}</td></tr>`;
      });
      box.nodes.innerHTML = String(html`<div class="table-wrap wq-table" tabindex="0" role="region" aria-label="What each replica holds"><table><thead><tr><th scope="col">Replica</th><th scope="col">State</th><th scope="col">Holds</th><th scope="col">Hints</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    }
    function draw() {
      const s = Q.snapshot(st);
      drawChart();
      drawStats(s);
      drawOps(s);
      drawNodes(s);
      tr.progress(cursor / extent);
      tr.status(finished ? `Replayed to ${ms(extent)}` : cursor > 0 ? `${ms(cursor)} of ${ms(extent)}` : `${s.ops.length} operations to replay`);
    }

    // ---------------------------------------------------------------- loading and settings
    function restart() {
      build(raw0);
      tr.done(false);
      log.busy(false);
      log.clear();
      draw();
    }
    function load(s, keepFocus) {
      tr.pause();
      scn = s;
      build(Object.assign({}, s.config));
      box.presets.innerHTML = String(K.presets({ label: 'Scenarios', items: scenarios.map((p) => ({ id: p.id, label: p.label, hint: p.about })), value: s.id }));
      refreshChrome();
      tr.done(false);
      log.busy(false);
      log.clear();
      arm();
      draw();
      if (keepFocus) { const f = el.querySelector(keepFocus); if (f) f.focus(); }
    }
    function refreshChrome(keepOpen) {
      box.devnote.innerHTML = String(K.devNote(warnings));
      box.about.textContent = scn.about || `Your settings: ${cfg.n} replicas, R = ${cfg.r}, W = ${cfg.w}.`;
      box.settings.innerHTML = String(settingsHtml(openGroups(keepOpen)));
      box.legend.innerHTML = String(legendHtml());
      box.quorumLine.textContent = `${cfg.mode === 'lww' ? 'Last writer wins' : 'Version vectors'}${cfg.readRepair ? ', read repair' : ''}${cfg.sloppy ? ', sloppy quorum' : ''}; time-out ${ms(cfg.timeoutMs)}.`;
    }
    /** A settings change: the run starts again and the prediction is asked again for the new schedule. */
    function change(patch, focusSel) {
      tr.pause();
      const next = Object.assign({}, raw0, patch);
      if (patch.n != null) { next.r = Math.min(Number(next.r != null ? next.r : cfg.r), patch.n); next.w = Math.min(Number(next.w != null ? next.w : cfg.w), patch.n); }
      build(next);
      refreshChrome(true);
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', 'false'));
      tr.done(false);
      log.busy(false);
      log.clear();
      arm();
      draw();
      if (focusSel) { const f = el.querySelector(focusSel); if (f) f.focus(); }
    }

    const offs = [
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const s = scenarios.find((x) => x.id === b.dataset.preset);
        if (!s) return;
        load(s, `[data-preset="${CSS.escape(s.id)}"]`);
        SD.ui.announce(`Scenario: ${s.label}. Predict each read, then replay.`);
      }),
      U.on(el, 'submit', '[data-settings]', (e) => e.preventDefault()),
      U.on(el, 'change', 'select[data-k]', (e, s) => change({ [s.dataset.k]: Number(s.value) }, `#${s.id}`)),
      U.on(el, 'change', '.wq-seg input[type="radio"]', (e, inp) => change({ mode: inp.value }, `input[name="${id}-mode"][value="${inp.value}"]`)),
      U.on(el, 'change', '.wq-settings input[type="checkbox"]', (e, inp) => change({ [inp.id.slice(id.length + 1)]: inp.checked }, `#${inp.id}`)),
      U.on(el, 'change', '[data-t]', (e, inp) => {
        const k = inp.dataset.t;
        const v = inp.value.trim();
        if (k === 'latency' || k === 'skew') {
          const nums = v ? v.split(/[,\s]+/).filter(Boolean).map(Number) : [];
          if (nums.some((x) => !Number.isFinite(x))) { inp.setAttribute('aria-invalid', 'true'); SD.ui.announce('Use numbers separated by commas, for example 5, 10, 40.'); return; }
          change({ [k]: nums }, `#${inp.id}`);
          return;
        }
        change({ [k]: v ? v.split(',').map((x) => x.trim()).filter(Boolean) : [] }, `#${inp.id}`);
        if (fieldWarn[k]) SD.ui.announce(fieldWarn[k]);
      }),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const k = inp.dataset.num;
        const p = Q.params.find((x) => x.key === k);
        const n = U.parseNumber(inp.value, k.endsWith('Ms') ? 'ms' : null);
        if (!Number.isFinite(n) || (p.min != null && n < p.min) || (p.max != null && n > p.max)) {
          inp.setAttribute('aria-invalid', 'true');
          SD.ui.announce(`${inp.closest('.field').querySelector('label').textContent} must be ${p.min != null && p.max != null ? `between ${c.fmtNum(p.min)} and ${c.fmtNum(p.max)}` : 'a number'}.`);
          return;
        }
        change({ [k]: Math.round(n) }, `#${inp.id}`);
      }),
    ];
    const widthObs = K.observeWidth(box.scroll, () => { if (st) drawChart(); });

    load(scn);
    return {
      destroy() { tr.destroy(); if (predict) predict.destroy(); widthObs.stop(); offs.forEach((f) => f()); },
      _state: () => ({ t: cursor, done: finished, extent, cfg: Object.assign({}, cfg), snapshot: Q.snapshot(st), messages: msgs.length }),
    };
  }

  SD.widgets.register('quorum', { title: 'Quorum simulator', label: 'Simulated', mount });
})(typeof window !== 'undefined' ? window : globalThis);

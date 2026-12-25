/* Widget "cache-sim": the cache simulator (BRIEF A8 #4, docs/MODELS.md §5). Real algorithms on seeded streams.
   {{widget:cache-sim stream=zipf skew=1.1 policy=lru}}: embed keys are SDModels.cache.params, plus compare=true|false
   (run LRU, LFU and W-TinyLFU side by side on the same stream; on by default) and preset=<id> (zipf, hot, scan,
   stampede) for one of the scenarios below; explicit keys win over the preset's.
   Key streams (uniform, Zipf, one hot key, a scan) against LRU, LFU and W-TinyLFU with TTLs, jitter and a Flush
   button that provokes a stampede with or without request coalescing; hit ratio, database reads and evictions. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw } = U;
  const M = () => root.SDModels.cache;
  const C = () => root.SDModels.core;

  const POLICY_LABEL = { lru: 'LRU', lfu: 'LFU', wtinylfu: 'W-TinyLFU' };
  const POLICY_STYLE = { lru: ['accent', '', 'circle'], lfu: ['warn', '6 3', 'square'], wtinylfu: ['ok', '2 3', 'triangle'] };
  const STREAM_LABEL = { uniform: 'Uniform', zipf: 'Zipf (skewed)', hot: 'One hot key', scan: 'Zipf plus a scan' };
  const BASE = { keys: 10000, capacity: 100, requests: 10000, rate: 1000, dbMs: 50, ttlMs: 0, jitter: 0, coalesce: false, doorkeeper: false, flushAt: [], skew: 1, hotShare: 0.3, scanAt: 3000, scanLength: 2000, scanShare: 0.5 };
  const PRESETS = [
    { id: 'zipf', label: 'Zipf 1.1, LRU', hint: 'Popular keys follow a Zipf curve with skew 1.1; 100 of 10,000 keys fit in the cache', set: Object.assign({}, BASE, { stream: 'zipf', skew: 1.1, policy: 'lru' }), ask: 'ratio' },
    { id: 'hot', label: 'One hot key', hint: 'item:1 takes 30% of all requests and expires every 2 s: watch the reads pile up when it does', set: Object.assign({}, BASE, { stream: 'hot', hotShare: 0.3, policy: 'lru', ttlMs: 2000 }), ask: 'stampede' },
    { id: 'scan', label: 'Scan pollution', hint: 'At request 3,000 a one-off scan reads 2,000 keys once each, mixed into the normal traffic', set: Object.assign({}, BASE, { stream: 'scan', skew: 1, policy: 'lru' }), ask: 'scan' },
    { id: 'stampede', label: 'Stampede after a flush', hint: 'The cache is emptied at 5 s; without coalescing every concurrent miss reads the database', set: Object.assign({}, BASE, { stream: 'zipf', skew: 1.1, policy: 'lru', rate: 2000, requests: 20000, flushAt: [5000] }), ask: 'stampede' },
  ];
  const PRESET_KEYS = ['stream', 'skew', 'policy', 'hotShare', 'ttlMs', 'jitter', 'coalesce', 'rate', 'requests', 'flushAt', 'capacity', 'keys', 'dbMs'];

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const c = C();
    const ms = (x) => (x == null ? '–' : c.fmtDuration(x));
    const pc = K.withPreset(PRESETS, config, 'cache-sim');
    const parsed = K.config(M().params, pc.config, 'cache-sim', ['compare']);
    parsed.warnings.push(...pc.warnings);
    const id = K.uid('cs');
    let cfg = parsed.config;
    let compare = parsed.own.compare == null ? true : !['false', '0', 'no', 'off'].includes(String(parsed.own.compare).toLowerCase());
    let sims = {};
    let marks = [];
    let finished = false;
    let lastDraw = 0;
    let predictedFor = null;
    let lastFlush = null;     // the newest flush event of the main policy (kept visible in the log while playing)
    const offs = [];

    const presetOf = (conf) => { const p = PRESETS.find((x) => PRESET_KEYS.every((k) => JSON.stringify(conf[k]) === JSON.stringify(x.set[k]))); return p ? p.id : ''; };
    let presetId = presetOf(cfg);
    const askKind = () => { const p = PRESETS.find((x) => x.id === presetId); return p ? p.ask : cfg.stream === 'scan' ? 'scan' : cfg.flushAt.length || (cfg.stream === 'hot' && cfg.ttlMs > 0) ? 'stampede' : 'ratio'; };
    const policies = () => (compare ? [cfg.policy, ...M().policies.filter((p) => p !== cfg.policy)] : [cfg.policy]);
    const main = () => sims[cfg.policy];
    function fresh() {
      sims = {};
      for (const p of policies()) sims[p] = M().create(Object.assign({}, cfg, { policy: p }));
      marks = cfg.flushAt.map((t) => ({ x: t / 1000, label: 'flush', tone: 'hot' }));
      finished = false;
      lastFlush = null;
    }
    fresh();
    const endMs = () => cfg.requests / cfg.rate * 1000;

    // ---------------------------------------------------------------- markup
    const settingsHtml = () => html`<div class="wk-form cs-settings">
        ${SD.ui.segmented({ name: `${id}-policy`, label: 'Eviction policy', options: M().policies.map((p) => ({ value: p, label: POLICY_LABEL[p] })), value: cfg.policy, size: 'sm', hideLabel: false, cls: 'cs-seg' })}
        ${SD.ui.field({ id: `${id}-stream`, label: 'Key stream', type: 'select', value: cfg.stream, options: ['uniform', 'zipf', 'hot', 'scan'].map((s) => ({ value: s, label: STREAM_LABEL[s] })), attrs: { 'data-sel': 'stream' }, cls: 'wk-field' })}
        ${cfg.stream === 'zipf' || cfg.stream === 'scan' ? range('skew', 'Zipf skew (s)', 0, 3, 0.05, (v) => c.fmtNum(v, 3), 'higher = a few keys get most requests') : ''}
        ${cfg.stream === 'hot' ? range('hotShare', 'Hot key share', 0, 1, 0.05, (v) => c.fmtPct(v, 2), 'share of requests for item:1') : ''}
        <div class="wk-form-grid">
          ${K.numField({ id: `${id}-capacity`, label: 'Cache size', unit: 'items', value: cfg.capacity, attrs: { 'data-num': 'capacity' } })}
          ${K.numField({ id: `${id}-keys`, label: 'Distinct keys', unit: 'keys', value: cfg.keys, attrs: { 'data-num': 'keys' } })}
          ${K.numField({ id: `${id}-ttlMs`, label: 'TTL', unit: 'ms', value: cfg.ttlMs, hint: '0 = no expiry', attrs: { 'data-num': 'ttlMs' } })}
          ${K.numField({ id: `${id}-dbMs`, label: 'Database read', unit: 'ms', value: cfg.dbMs, attrs: { 'data-num': 'dbMs' } })}
        </div>
        ${cfg.ttlMs > 0 ? range('jitter', 'TTL jitter', 0, 1, 0.05, (v) => `+0–${c.fmtPct(v, 2)}`, 'spreads expiries so hot keys do not expire together') : ''}
        <div class="wk-toggles">
          ${SD.ui.switchField({ id: `${id}-coalesce`, label: 'Request coalescing', checked: cfg.coalesce, hint: 'one database read per key at a time' })}
          ${SD.ui.switchField({ id: `${id}-compare`, label: 'Compare all three policies', checked: compare, hint: 'same stream, same seed' })}
          ${cfg.policy === 'wtinylfu' || compare ? SD.ui.switchField({ id: `${id}-doorkeeper`, label: 'W-TinyLFU doorkeeper', checked: cfg.doorkeeper, hint: 'a Bloom filter in front of the sketch' }) : ''}
        </div>
        <details class="cs-more"><summary>Traffic</summary><div class="wk-form-grid">
          ${K.numField({ id: `${id}-requests`, label: 'Requests', unit: 'requests', value: cfg.requests, attrs: { 'data-num': 'requests' } })}
          ${K.numField({ id: `${id}-rate`, label: 'Rate', unit: 'per s', value: cfg.rate, attrs: { 'data-num': 'rate' } })}
        </div></details>
      </div>`;
    function range(key, label, min, max, step, fmt, hint) {
      return html`<div class="field wk-field wk-range cs-range"><label class="field-label" for="${id}-${key}">${label}</label><div class="wk-range-row"><input type="range" id="${id}-${key}" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}" aria-describedby="${id}-${key}-out ${id}-${key}-h"><output id="${id}-${key}-out" class="wk-range-out" for="${id}-${key}">${fmt(cfg[key])}</output></div><p class="field-hint" id="${id}-${key}-h">${hint}</p></div>`;
    }
    const flushBtn = SD.ui.button({ label: 'Flush the cache', kind: 'danger', size: 'sm', icon: 'flame', attrs: { 'data-act': 'flush' }, cls: 'cs-flush' });
    el.innerHTML = String(html`<div class="wk cs" data-testid="widget-cache-sim">
      <div class="wk-top">${K.presets({ label: 'Scenarios', items: PRESETS, value: presetId })}${K.honest(el, { label: 'Real algorithms on seeded streams', model: 'SDModels.cache: the real LRU, LFU and W-TinyLFU algorithms behind a cache-aside service, on a seeded key stream (MODELS.md §5).', assumptions: [
        'Cache-aside: a miss reads the database for a fixed time, then stores the key; with a TTL, an entry lives TTL × (1 + jitter × u), u uniform in [0, 1).',
        'Without coalescing every concurrent miss for a key reads the database (the stampede is the largest number in flight for one key); with coalescing later misses wait for the first read.',
        'LFU counts uses from insertion and forgets them on eviction (ties go to the least recently used). W-TinyLFU: a 1% window LRU, a Count-Min Sketch of 4-bit counters halved every 10 × capacity requests, and a segmented LRU main area (20% probation, 80% protected).',
        'Simplified from Caffeine: a fixed 1% window (no hill climber) and no random admission of warm candidates. Requests arrive as a Poisson stream; keys are item:1 … item:N, scan keys scan:1 ….',
      ] })}</div>
      ${K.devNote(parsed.warnings)}
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint cs-left"><p class="wk-section-title">Cache and stream</p><form data-settings novalidate aria-label="Cache settings">${settingsHtml()}</form></div>
        <div class="cs-main">
          <section data-predict aria-label="Your prediction"></section>
          <div data-transport></div>
          <div data-stats></div>
          <div class="cs-charts">
            <div class="wk-panel"><p class="wk-section-title">Hit ratio over time</p><div class="wk-chart-box" data-chart="hit"></div></div>
            <div class="wk-panel"><p class="wk-section-title" data-db-title>Database reads and evictions</p><div class="wk-chart-box" data-chart="db"></div></div>
          </div>
          <div class="wk-panel cs-contents-panel"><p class="wk-section-title" data-contents-title>In the cache now</p><div data-contents></div></div>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const settingsBox = el.querySelector('[data-settings]');
    const log = K.log(el.querySelector('[data-log]'), { label: 'Each request, explained', limit: 6, empty: 'Press Play to send the stream, or Step to follow it one request at a time.' });

    // ---------------------------------------------------------------- the prediction depends on the scenario
    function hotRate() {
      if (cfg.stream === 'hot') return { key: 'item:1', rate: cfg.rate * cfg.hotShare };
      if (cfg.stream === 'uniform') return { key: 'any key', rate: cfg.rate / cfg.keys };
      return { key: 'item:1', rate: cfg.rate * c.zipfProb(cfg.keys, cfg.skew, 1) };
    }
    function predictSpec() {
      const k = askKind();
      if (k === 'scan') {
        return { question: `${c.fmtNum(cfg.scanLength)} scan keys arrive from request ${c.fmtNum(cfg.scanAt)}, mixed into Zipf traffic over ${c.fmtNum(cfg.keys)} keys, with ${c.fmtNum(cfg.capacity)} items in the cache. Which policy keeps the highest hit ratio over the run?`,
          fields: [{ key: 'best', label: 'Best policy', kind: 'choice', options: M().policies.map((p) => ({ value: p, label: POLICY_LABEL[p] })) }] };
      }
      if (k === 'stampede') {
        const what = cfg.flushAt.length ? `right after the flush at ${ms(cfg.flushAt[0])}` : `when its ${ms(cfg.ttlMs)} TTL runs out`;
        return { question: `${c.fmtNum(cfg.rate)} requests a second; a database read takes ${ms(cfg.dbMs)}; coalescing is ${cfg.coalesce ? 'on' : 'off'}. ${what[0].toUpperCase()}${what.slice(1)}, how many database reads will run at the same time for one key?`,
          fields: [{ key: 'stampede', label: 'Reads in flight for one key', kind: 'number', unit: 'reads', min: 0, placeholder: 'for example 5' }] };
      }
      return { question: `${c.fmtNum(cfg.requests)} requests over ${c.fmtNum(cfg.keys)} keys (${STREAM_LABEL[cfg.stream].toLowerCase()}${cfg.stream === 'zipf' || cfg.stream === 'scan' ? `, s = ${c.fmtNum(cfg.skew, 3)}` : ''}) and ${c.fmtNum(cfg.capacity)} items in the cache. What hit ratio will ${POLICY_LABEL[cfg.policy]} reach over the whole run?`,
        fields: [{ key: 'ratio', label: `${POLICY_LABEL[cfg.policy]} hit ratio`, kind: 'range', min: 0, max: 100, step: 1, value: 50, unit: '%', fmt: (v) => c.fmtNum(v) }] };
    }
    const predict = K.predict(el.querySelector('[data-predict]'), Object.assign({
      ctx,
      onCommit() { predictedFor = JSON.stringify([cfg, compare]); tr.play(); },
      onAgain() { reset(); },
    }, predictSpec()));
    const tr = K.transport(el.querySelector('[data-transport]'), {
      ctx,
      label: 'Simulation controls',
      speeds: [0.5, 1, 2, 4, 8],
      speed: 2,
      extra: flushBtn,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Run without predicting.'); },
      onTick(dt, speed) {
        const until = main().t + dt * speed;
        for (const p of Object.keys(sims)) { const evs = M().run(sims[p], until); if (p === cfg.policy) noteFlush(evs); }
        const now = performance.now();
        if (now - lastDraw > 90 || allDone()) { lastDraw = now; log.set(liveEntries()); draw(); }
        if (allDone()) { finish(); return false; }
        return true;
      },
      onSkip() {
        const t0 = performance.now();
        while (!allDone() && performance.now() - t0 < 10) { const until = main().t + 500; for (const p of Object.keys(sims)) M().run(sims[p], until); }
        tr.progress(Math.min(1, main().t / endMs()));
        tr.status(`Computing… ${ms(main().t)} of about ${ms(endMs())}`);
        if (allDone()) { draw(); finish(); return false; }
        return true;
      },
      onStep() {
        const ev = M().step(main());
        noteFlush([ev]);
        for (const p of Object.keys(sims)) if (p !== cfg.policy) M().run(sims[p], main().t);
        if (ev) log.push(toEntry(ev));
        draw();
        if (!ev || allDone()) { if (!ev) for (const p of Object.keys(sims)) M().run(sims[p]); finish(); return false; }
        return true;
      },
      onReset: () => reset(),
      onChange(playing) {
        log.busy(playing);
        if (!playing && !allDone() && main().t > 0) {
          const s = M().snapshot(main());
          log.push(`Paused at ${ms(s.t)}: ${c.fmtNum(s.totals.requests)} requests, hit ratio ${c.fmtPct(s.hitRatio, 3)}, ${c.fmtNum(s.totals.dbReads)} database reads.`, 'info');
        }
      },
    });
    const allDone = () => Object.values(sims).every((s) => s.done);
    function toEntry(ev) { return { text: ev.text, kind: ev.kind === 'flush' ? 'warn' : ev.kind === 'hit' ? 'ok' : ev.kind === 'miss' && ev.dbReads > 1 ? 'error' : '' }; }
    /** The newest sentences while the stream plays; a flush of the last 2 simulated seconds stays at the bottom of the
        list (among thousands of request sentences it would scroll out within a frame). */
    function liveEntries() {
      const recent = main().log.slice(-6);
      const out = recent.slice().reverse().map(toEntry);
      if (lastFlush && !recent.includes(lastFlush) && main().t - lastFlush.t <= 2000) { out.length = Math.min(out.length, 5); out.push(toEntry(lastFlush)); }
      return out;
    }
    const noteFlush = (evs) => { for (const e of evs || []) if (e && e.kind === 'flush') lastFlush = e; };
    function finish() {
      if (finished) return;
      finished = true;
      tr.done(true);
      log.busy(false);
      const s = M().snapshot(main());
      log.push(`Finished: ${c.fmtNum(s.totals.requests)} requests, ${POLICY_LABEL[cfg.policy]} hit ratio ${c.fmtPct(s.hitRatio, 3)}, ${c.fmtNum(s.totals.dbReads)} database reads, ${c.fmtNum(s.totals.evictions)} evictions, the largest stampede ${s.stampede.max} reads of ${s.stampede.key || '–'}.`, 'ok');
      draw();
      reveal();
    }
    function snaps() { const o = {}; for (const p of Object.keys(sims)) o[p] = M().snapshot(sims[p], { contents: 16 }); return o; }
    /** The stampede the prediction asks about: right after the first scheduled flush, or after the first TTL expiry;
        otherwise the largest of the run. A cold cache at the start has a stampede of its own, which this leaves out. */
    function askedStampede(s) {
      const B = s.buckets || [];
      const bm = cfg.bucketMs;
      if (cfg.flushAt.length) {
        const f = cfg.flushAt[0];
        const win = B.filter((b) => b.t > f && b.t - bm < f + 4 * Math.max(1, cfg.dbMs) + bm);
        if (win.length) return { max: Math.max(...win.map((b) => b.stampede)), when: `right after the flush at ${ms(f)}` };
      }
      if (cfg.ttlMs > 0) {
        const win = B.filter((b) => b.t - bm >= cfg.ttlMs);
        if (win.length) return { max: Math.max(...win.map((b) => b.stampede)), when: `once TTLs started to run out (after ${ms(cfg.ttlMs)})` };
      }
      return { max: s.stampede.max, when: 'over the run' };
    }
    function why(all) {
      const s = all[cfg.policy];
      const out = [];
      const ideal = cfg.stream === 'uniform' ? Math.min(1, cfg.capacity / cfg.keys) : cfg.stream === 'hot' ? cfg.hotShare + (1 - cfg.hotShare) * Math.min(1, (cfg.capacity - 1) / Math.max(1, cfg.keys - 1)) : c.zipfTable(cfg.keys, cfg.skew)[Math.min(cfg.keys, cfg.capacity) - 1];
      out.push(`The ${c.fmtNum(cfg.capacity)} most popular keys draw about ${c.fmtPct(ideal, 3)} of the requests: the best hit ratio a cache of this size can reach once it is warm${cfg.stream === 'scan' ? ' (before the scan)' : ''}.`);
      if (Object.keys(all).length > 1) out.push(`Over the run: ${Object.keys(all).map((p) => `${POLICY_LABEL[p]} ${c.fmtPct(all[p].hitRatio, 3)}`).join(', ')}.`);
      if (cfg.stream === 'scan') out.push('The scan touches each scan key once. LRU puts every scan key at the front and pushes out popular keys; LFU and W-TinyLFU keep keys that were used often, and W-TinyLFU’s sketch refuses to admit keys seen only once.');
      if (s.stampede.max > 1) {
        const h = hotRate();
        const at = s.stampede.at;
        const flushBefore = marks.filter((m) => m.label === 'flush' && m.x * 1000 <= at + 1e-6).map((m) => m.x * 1000);
        const cause = flushBefore.length && at - flushBefore[flushBefore.length - 1] < 4 * Math.max(1, cfg.dbMs) ? 'right after the flush'
          : at < 4 * Math.max(1, cfg.dbMs) ? 'at the start, while the cache was still cold' : cfg.ttlMs > 0 ? 'when its TTL ran out' : 'after it had been evicted';
        out.push(`The largest stampede was ${s.stampede.max} concurrent database reads of ${s.stampede.key} at ${ms(at)}, ${cause}. ${h.key === 'any key' ? '' : `${h.key} gets about ${c.fmtNum(h.rate, 3)} requests a second and a read takes ${ms(cfg.dbMs)}, so about ${c.fmtNum(h.rate, 3)} × ${c.fmtNum(cfg.dbMs / 1000, 3)} s ≈ ${c.fmtNum(h.rate * cfg.dbMs / 1000, 3)} misses arrive before the first read returns. `}Request coalescing would make it one read per key${cfg.ttlMs > 0 && !(cfg.jitter > 0) ? ', and TTL jitter would stop keys cached at the same moment from expiring together' : ''}.`);
      } else if (cfg.coalesce && (cfg.flushAt.length || cfg.ttlMs > 0)) out.push(`Coalescing kept every key to one database read at a time; ${c.fmtNum(s.totals.coalesced)} requests waited for a read already in flight instead.`);
      if (s.totals.rejected) out.push(`W-TinyLFU refused ${c.fmtNum(s.totals.rejected)} candidates whose estimated frequency lost against the key they would have evicted.`);
      return out;
    }
    function reveal() {
      const st = predict.state();
      if (st === 'open') return;
      const all = snaps();
      const s = all[cfg.policy];
      const lines = why(all);
      if (st !== 'skipped' && predictedFor !== JSON.stringify([cfg, compare])) {
        predict.reveal({ ok: null, title: 'What happened with the new settings', html: String(html`<ul>${lines.map((x) => html`<li>${x}</li>`)}</ul><p>Your prediction was for the earlier settings: choose Predict again to test yourself on these.</p>`) });
        return;
      }
      const v = predict.values() || {};
      const k = askKind();
      let ok = null;
      let first = '';
      if (st !== 'skipped') {
        if (k === 'scan') {
          const best = Object.keys(all).sort((a, b) => all[b].hitRatio - all[a].hitRatio)[0];
          ok = v.best === best;
          first = `${POLICY_LABEL[best]} kept the highest hit ratio (${c.fmtPct(all[best].hitRatio, 3)}); you chose ${POLICY_LABEL[v.best]}.`;
        } else if (k === 'stampede') {
          const a = askedStampede(s);
          const real = a.max;
          ok = real <= 1 ? v.stampede <= 1.5 : v.stampede >= real / 2 && v.stampede <= real * 2;
          first = `${a.when[0].toUpperCase()}${a.when.slice(1)}, up to ${real} database read${real === 1 ? '' : 's'} for one key ran at the same time; you said ${c.fmtNum(v.stampede)}${ok ? ' (within a factor of two)' : ''}.`;
        } else {
          const real = (s.hitRatio || 0) * 100;
          ok = Math.abs(v.ratio - real) <= 10;
          first = `${POLICY_LABEL[cfg.policy]} reached ${c.fmtNum(real, 3)}%; you said ${c.fmtNum(v.ratio)}% (${ok ? 'within 10 points' : `${c.fmtNum(Math.abs(v.ratio - real), 2)} points away`}).`;
        }
      }
      predict.reveal({ ok, title: ok === null ? 'What happened' : ok ? 'Your prediction holds' : 'Not quite', html: String(html`${first ? html`<p>${first}</p>` : ''}<ul>${lines.map((x) => html`<li>${x}</li>`)}</ul>`) });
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
    function draw() {
      const all = snaps();
      const s = all[cfg.policy];
      const t = s.totals;
      el.querySelector('[data-stats]').innerHTML = String(K.stats([
        { id: 'hit', label: `${POLICY_LABEL[cfg.policy]} hit ratio`, value: s.hitRatio == null ? '–' : c.fmtPct(s.hitRatio, 3), sub: s.recent && s.recent.hitRatio != null ? `last ${ms(cfg.bucketMs)}: ${c.fmtPct(s.recent.hitRatio, 3)}` : `${c.fmtNum(t.requests)} requests`, icon: 'check-circle', tone: 'blue' },
        { id: 'db', label: 'Database reads', value: c.fmtNum(t.dbReads), sub: s.recent ? `now ${c.fmtNum(s.recent.dbQps, 3)} a second` : 'misses that read the store', icon: 'database' },
        { id: 'evictions', label: 'Evictions', value: c.fmtNum(t.evictions), sub: `${c.fmtNum(t.expired)} expired${t.rejected ? ` · ${c.fmtNum(t.rejected)} refused` : ''}`, icon: 'arrow-right' },
        { id: 'stampede', label: 'Largest stampede', value: s.stampede.max ? `${s.stampede.max} read${s.stampede.max === 1 ? '' : 's'}` : '–', sub: s.stampede.key ? `${s.stampede.key} at ${ms(s.stampede.at)}${t.coalesced ? ` · ${c.fmtNum(t.coalesced)} coalesced` : ''}` : 'concurrent reads of one key', icon: 'flame', tone: s.stampede.max > 3 ? 'danger' : '' },
      ]));
      drawCharts(all);
      const seg = s.segments;
      const segText = s.policy === 'wtinylfu' ? ` (window ${seg.window}, probation ${seg.probation}, protected ${seg.protected})` : '';
      el.querySelector('[data-contents-title]').textContent = `In the ${POLICY_LABEL[cfg.policy]} cache now: ${c.fmtNum(s.size)} of ${c.fmtNum(s.capacity)} items${segText}`;
      const SEG = { window: 'W', probation: 'P', protected: 'Pr' };
      el.querySelector('[data-contents]').innerHTML = s.contents.length
        ? String(html`<ol class="cs-keys" aria-label="Most valuable keys first">${s.contents.map((k) => html`<li class="cs-key${/^scan:/.test(k.key) ? ' is-scan' : ''}"><span>${k.key}</span>${s.policy === 'wtinylfu' ? html`<abbr class="cs-seg-tag" title="${k.segment}">${SEG[k.segment] || ''}</abbr>` : s.policy === 'lfu' ? html`<span class="cs-freq" title="uses">×${k.frequency}</span>` : ''}</li>`)}${s.size > s.contents.length ? html`<li class="cs-key cs-more-keys">+${c.fmtNum(s.size - s.contents.length)} more</li>` : ''}</ol>${s.policy === 'wtinylfu' ? html`<p class="wk-small wk-muted">W = window, P = probation, Pr = protected. Scan keys are outlined.</p>` : s.contents.some((k) => /^scan:/.test(k.key)) ? html`<p class="wk-small wk-muted">Scan keys are outlined.</p>` : ''}`)
        : String(html`<p class="wk-small wk-muted">Empty${t.flushes ? ' (just flushed)' : ''}: every request misses until the database answers.</p>`);
      tr.progress(Math.min(1, s.t / endMs()));
      tr.status(allDone() ? `Done: ${c.fmtNum(t.requests)} requests` : `${ms(s.t)} · ${c.fmtNum(t.requests)} of ${c.fmtNum(cfg.requests)} requests`);
    }
    function drawCharts(all) {
      all = all || snaps();
      const s = all[cfg.policy];
      const xmax = Math.max(1, endMs() / 1000);
      const xs = { label: 'Simulated time (s)', min: 0, max: xmax, fmt: (v) => `${c.fmtNum(v, 3)} s` };
      const hb = el.querySelector('[data-chart="hit"]');
      const db = el.querySelector('[data-chart="db"]');
      const series = Object.keys(all).map((p) => ({ name: POLICY_LABEL[p], tone: POLICY_STYLE[p][0], dash: POLICY_STYLE[p][1], marker: POLICY_STYLE[p][2], width: p === cfg.policy ? 2.6 : 1.8, points: all[p].buckets.map((b) => [b.t / 1000, b.hitRatio == null ? null : b.hitRatio * 100]) }));
      if (hb.clientWidth) hb.innerHTML = K.lineChart({ width: hb.clientWidth, height: 200, title: 'Hit ratio over time', desc: `Share of requests answered from the cache in each ${ms(cfg.bucketMs)}: ${Object.keys(all).map((p) => `${POLICY_LABEL[p]} ${c.fmtPct(all[p].hitRatio, 3)} overall`).join(', ')}.`, x: xs, y: { label: 'Hit ratio (%)', min: 0, max: 100, fmt: (v) => `${c.fmtNum(v)}%` }, series, marks, legend: true, empty: 'Press Play to start' });
      const sec = cfg.bucketMs / 1000;
      el.querySelector('[data-db-title]').textContent = `Database reads and evictions (${POLICY_LABEL[cfg.policy]})`;
      if (db.clientWidth) db.innerHTML = K.lineChart({ width: db.clientWidth, height: 200, title: `Database reads and evictions, ${POLICY_LABEL[cfg.policy]}`, desc: `Database reads a second and evictions a second in each ${ms(cfg.bucketMs)}; ${c.fmtNum(s.totals.dbReads)} reads and ${c.fmtNum(s.totals.evictions)} evictions so far; the largest stampede ${s.stampede.max}.`, x: xs, y: { label: 'Per second', min: 0, fmt: (v) => c.fmtCompact(v) }, series: [
        { name: 'Database reads a second', tone: 'hot', marker: 'diamond', points: s.buckets.map((b) => [b.t / 1000, b.dbQps]) },
        { name: 'Evictions a second', tone: 'muted', dash: '6 3', marker: 'square', points: s.buckets.map((b) => [b.t / 1000, b.evictions / sec]) },
      ], marks, legend: true, empty: 'Press Play to start' });
    }

    // ---------------------------------------------------------------- settings
    function applyConfig(next, opts) {
      opts = opts || {};
      tr.pause();
      cfg = K.config(M().params, next, 'cache-sim').config;
      if (opts.compare != null) compare = opts.compare;
      if (opts.preset !== undefined) presetId = opts.preset;
      else presetId = presetOf(cfg);
      fresh();
      settingsBox.innerHTML = String(settingsHtml());
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === presetId ? 'true' : 'false'));
      tr.done(false);
      log.busy(false);
      log.clear();
      if (opts.repredict || predict.state() === 'open') predict.reset(predictSpec());
      draw();
      if (opts.focus) { const f = el.querySelector(opts.focus); if (f) f.focus(); }
    }
    const current = () => JSON.parse(JSON.stringify(cfg));
    offs.push(
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const p = PRESETS.find((x) => x.id === b.dataset.preset);
        if (!p) return;
        applyConfig(Object.assign(current(), p.set), { preset: p.id, compare: true, repredict: true });
        SD.ui.announce(`Scenario: ${p.label}. Predict, then press Play.`);
      }),
      U.on(el, 'change', '.cs-seg input[type="radio"]', (e, inp) => { const n = current(); n.policy = inp.value; applyConfig(n, { focus: `input[name="${id}-policy"][value="${inp.value}"]` }); }),
      U.on(el, 'change', '[data-sel]', (e, s) => { const n = current(); n[s.dataset.sel] = s.value; applyConfig(n, { focus: `#${s.id}` }); }),
      U.on(el, 'input', '[data-range]', (e, inp) => {
        const out = el.querySelector(`#${inp.id}-out`);
        const v = Number(inp.value);
        if (out) out.textContent = inp.dataset.range === 'skew' ? c.fmtNum(v, 3) : inp.dataset.range === 'jitter' ? `+0–${c.fmtPct(v, 2)}` : c.fmtPct(v, 2);
      }),
      U.on(el, 'change', '[data-range]', (e, inp) => { const n = current(); n[inp.dataset.range] = Number(inp.value); applyConfig(n, { focus: `#${inp.id}` }); }),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const key = inp.dataset.num;
        const p = M().params.find((x) => x.key === key);
        const n = U.parseNumber(inp.value, key.endsWith('Ms') ? 'ms' : null);
        const max = p.max != null ? p.max : key === 'ttlMs' ? 600000 : Infinity;
        if (!Number.isFinite(n) || n < (p.min || 0) || n > max) {
          inp.setAttribute('aria-invalid', 'true');
          SD.ui.announce(`${inp.closest('.field').querySelector('label').textContent} must be between ${c.fmtNum(p.min || 0)} and ${c.fmtNum(max)}.`);
          return;
        }
        const next = current();
        next[key] = p.type === 'int' ? Math.round(n) : n;
        applyConfig(next, { focus: `#${inp.id}` });
      }),
      U.on(el, 'change', '.cs-settings input[type="checkbox"]', (e, inp) => {
        const key = inp.id.slice(id.length + 1);
        const n = current();
        if (key === 'compare') applyConfig(n, { compare: inp.checked, focus: `#${inp.id}` });
        else { n[key] = inp.checked; applyConfig(n, { focus: `#${inp.id}` }); }
      }),
      U.on(el, 'submit', '[data-settings]', (e) => e.preventDefault()),
      U.on(el, 'click', '[data-act="flush"]', () => {
        if (finished) { SD.ui.announce('The run has finished: press Replay, then flush while it runs.'); return; }
        if (!predict.ready()) { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Run without predicting.'); return; }
        const t = main().t;
        for (const p of Object.keys(sims)) { M().flush(sims[p], t); const evs = M().run(sims[p], t); if (p === cfg.policy) noteFlush(evs); }
        marks.push({ x: t / 1000, label: 'flush', tone: 'hot' });
        const ev = main().log[main().log.length - 1];
        if (ev && ev.kind === 'flush') log.push(toEntry(ev));
        draw();
      }),
    );
    obs.push(K.observeWidth(el.querySelector('[data-chart="hit"]'), () => drawCharts()));
    obs.push(K.observeWidth(el.querySelector('[data-chart="db"]'), () => drawCharts()));
    draw();
    return {
      destroy() { tr.destroy(); predict.destroy(); offs.forEach((f) => f()); obs.forEach((o) => o.stop()); },
      _state: () => ({ cfg, compare, done: allDone(), snapshots: snaps() }),
    };
  }

  SD.widgets.register('cache-sim', { title: 'Cache simulator', label: 'Real algorithms on seeded streams', mount });
})(typeof window !== 'undefined' ? window : globalThis);

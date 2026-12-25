/* Widget "shards": shard hot spots (BRIEF A8 #7; SDModels.shards, docs/MODELS.md §8 and §11). Simulated.
   Built on SD.wkit (59-w-kit.js). A partitioning scheme (range, hash, compound key, write sharding with suffixes)
   under a traffic pattern (uniform, a celebrity user, a flash-sale train, time-ordered keys). The learner predicts
   the hottest shard's share, routes the seeded requests, then picks a fix (split, rebalance, another scheme), predicts
   its effect and sees the new distribution with the rows and traffic it moves. Embed keys: the model's (scheme,
   pattern, shards, requests, users, celebrity, celebrityShare, trains, hotShare, merchants, suffixes, seed, logLimit)
   plus preset=<id> for one of the scenarios below. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;

  const RUN_SECONDS = 6;           // the whole sample routes in about 6 s at 1×
  const SCHEME_LABEL = { range: 'Range (key order)', hash: 'Hash of the key', compound: 'Compound key', 'write-sharding': 'Write sharding' };
  const SCHEME_PHRASE = { range: 'range partitioning', hash: 'hash partitioning', compound: 'a compound key', 'write-sharding': 'write sharding' };
  const PATTERN_LABEL = { uniform: 'Uniform users', celebrity: 'A celebrity user', 'flash-train': 'A flash-sale train', 'time-ordered': 'Time-ordered keys' };
  const PRESETS = [
    { id: 'celebrity', label: 'A celebrity on hash shards', about: 'SangamFeed shards timelines by a hash of the user id over 8 shards. One celebrity account, user:4242, draws 30% of all requests.', config: { scheme: 'hash', pattern: 'celebrity', shards: 8 } },
    { id: 'train', label: 'Tatkal train on range shards', about: 'At 10:00 the Tatkal window opens for 200 trains. Bookings are range-partitioned by train and class, and 40% of the requests want 3A on one train.', config: { scheme: 'range', pattern: 'flash-train', shards: 8 } },
    { id: 'orders', label: 'Time-ordered order ids', about: 'SangamPay keys orders by their timestamp and range-partitions them: every new order sorts after all the stored ones.', config: { scheme: 'range', pattern: 'time-ordered', shards: 8 } },
    { id: 'uniform', label: 'Uniform users (baseline)', about: '100,000 users with similar traffic, range-partitioned by user id over 8 shards: what an even spread looks like.', config: { scheme: 'range', pattern: 'uniform', shards: 8 } },
  ];
  const FIXES = [
    { id: 'split', label: 'Split the hottest shard', hint: 'cut its range in two; the upper half becomes a new shard' },
    { id: 'rebalance', label: 'Rebalance the ranges', hint: 'move every cut so each shard gets the same traffic' },
    { id: 'hash', label: 'Hash the whole key', hint: 'positions from a hash instead of the key order' },
    { id: 'compound', label: 'Compound key', hint: 'hash the first part (user, train, merchant), order by the rest' },
    { id: 'write-sharding', label: 'Write sharding', hint: 'add a suffix 0 … N−1 to each write; reads ask every suffix' },
  ];
  const ASSUMPTIONS = [
    'Every scheme maps a key to a position on a line split into contiguous ranges, one per shard: range uses the key’s own order; hash uses mix32(FNV-1a(key)) ÷ 2^32; a compound key hashes its first part (the user, the train, the merchant) and keeps rows in order inside the shard; write sharding hashes key#suffix with a random suffix per write.',
    'The sample is seeded: the celebrity pattern sends a share of all requests to user:4242, the flash train sends a share to 3A on one train, time-ordered writes order:<timestamp> keys 5 ms apart; everything else is uniform.',
    'A split cuts one range in two (at its traffic median for key order, at the midpoint for hashes) and gives the upper half a new shard; a rebalance moves every cut to a traffic quantile. One key always lands on one side of a cut, so it can never be split.',
    'Load counts requests; rows count the distinct keys a shard stores. A move counts the rows and the share of traffic whose shard changes; a new scheme re-partitions the whole table.',
    'Left out: request costs (every request weighs the same), replicas, caches in front of the shards, and hardware differences.',
  ];

  function mount(el, config, ctx) {
    const K = SD.wkit;
    const S = root.SDModels && root.SDModels.shards;
    if (!K || !S || !root.SDModels.core) throw new Error('This build has no shards model (SDModels.shards) or widget toolkit (SD.wkit).');
    const c = root.SDModels.core;
    const id = K.uid('wsh');
    const pct = (x, d) => c.fmtPct(x, d == null ? 3 : d);

    // Embed keys: preset=<id> picks a scenario; every other key is a model key (MODELS.md §11).
    const given = Object.assign({}, config || {});
    delete given.id;
    const presetKey = given.preset != null ? String(given.preset) : null;
    delete given.preset;
    const notes = [];
    let base = PRESETS.find((p) => p.id === presetKey) || null;
    if (presetKey && !base) notes.push(`shards: preset "${presetKey}" is not one of ${PRESETS.map((p) => p.id).join(', ')} (ignored)`);
    const scenarios = PRESETS.slice();
    if (Object.keys(given).length) {
      scenarios.unshift({ id: 'lesson', label: 'This lesson’s shards', about: base ? base.about : '', config: Object.assign({}, base ? base.config : {}, given) });
      base = scenarios[0];
    }
    let scn = base || scenarios[0];

    // ---------------------------------------------------------------- state
    let raw0 = null;
    let cfg = null;
    let warnings = [];
    let st = null;            // the scenario's model state (routed step by step)
    let routed = 0;
    let total = 0;
    let finished = false;
    let orig = null;          // the full snapshot after every request is routed
    let fix = null;           // { id, label, snap, moved: { moved, rows, movedShare, trafficMoved } | null, text, guess, ok }
    let acc = 0;
    let lastDraw = 0;
    let phase = 'run';        // 'run': predict and route; 'fix': pick and predict a fix

    el.innerHTML = String(html`<div class="wk wsh" data-testid="widget-shards">
      <div class="wk-top"><div data-presets></div>${K.honest(el, { label: 'Simulated', model: 'SDModels.shards: seeded requests routed by a partitioning scheme onto contiguous ranges (MODELS.md §8).', assumptions: ASSUMPTIONS })}</div>
      <div data-devnote></div>
      <p class="wk-intro" data-about></p>
      <div class="wk-cols">
        <div class="wk-panel wk-panel-tint wsh-left"><p class="wk-section-title">Scheme and traffic</p><form data-settings novalidate aria-label="Partitioning settings"></form></div>
        <div class="wsh-main">
          <section data-predict aria-label="Your prediction"></section>
          <section data-fix aria-label="Pick a fix" hidden></section>
          <div data-transport></div>
          <div data-stats></div>
          <div class="wk-panel wsh-chart-panel"><div class="wsh-chart-head"><p class="wk-section-title" data-chart-title>Share of requests per shard</p><ul class="wk-legend" data-chart-legend></ul></div><div class="wk-chart-box" data-chart></div></div>
          <div class="wk-panel wsh-strip-panel"><p class="wk-section-title">The key space, cut into ranges</p><div class="wk-chart-box" data-strip></div><p class="wk-small wk-muted" data-strip-note></p></div>
          <div data-log></div>
        </div>
      </div>
    </div>`);
    const $ = (s) => el.querySelector(s);
    const box = {
      presets: $('[data-presets]'), devnote: $('[data-devnote]'), about: $('[data-about]'), settings: $('[data-settings]'), predict: $('[data-predict]'), fix: $('[data-fix]'),
      transport: $('[data-transport]'), stats: $('[data-stats]'), chart: $('[data-chart]'), chartTitle: $('[data-chart-title]'), chartLegend: $('[data-chart-legend]'),
      strip: $('[data-strip]'), stripNote: $('[data-strip-note]'), log: $('[data-log]'),
    };
    const log = K.log(box.log, { label: 'What happened, step by step', limit: 6, empty: 'Press Step to route one request and read why it lands where it does, or Play to route them all.' });

    function build(settings) {
      raw0 = settings;
      const r = K.config(S.params, settings, 'shards');
      warnings = r.warnings.concat(notes);
      st = S.create(r.config);
      cfg = st.config;
      routed = 0;
      total = st.reqs ? st.reqs.length : cfg.requests;
      finished = false;
      orig = null;
      fix = null;
      acc = 0;
      phase = 'run';
    }

    build(Object.assign({}, scn.config));

    // ---------------------------------------------------------------- predictions
    const even = () => 1 / cfg.shards;
    const runQuestion = () => `${c.fmtNum(cfg.requests)} requests (${PATTERN_LABEL[cfg.pattern].toLowerCase()}) go to ${cfg.shards} shards under ${SCHEME_PHRASE[cfg.scheme]}. An even split gives each shard ${pct(even())}. What share of the requests will the hottest shard take?`;
    const shareField = (label, v) => ({ key: 'share', label, kind: 'range', min: 0, max: 100, step: 1, value: v == null ? Math.round(even() * 100) : v, fmt: (x) => `${x}%`, hint: 'Use the slider or the arrow keys.' });
    const predict = K.predict(box.predict, {
      ctx, question: runQuestion(), fields: [shareField('Hottest shard’s share')], commitLabel: 'Commit and route', skipLabel: 'Route without predicting',
      onCommit() { tr.play(); },
      onAgain() { restart(); },
    });
    const fixOptions = () => FIXES.filter((f) => f.id !== cfg.scheme || f.id === 'split' || f.id === 'rebalance').map((f) => ({ value: f.id, label: f.label }));
    let fixCard = null;
    function openFix() {
      phase = 'fix';
      box.fix.hidden = false;
      const s = orig;
      const calm = s.imbalance != null && s.imbalance < 1.25;
      const q = calm
        ? `The load is already close to even (shard ${s.hottest.shard} takes ${pct(s.hottest.share)}). Pick a change anyway to see what it moves, and predict the hottest shard’s share after it.`
        : `Shard ${s.hottest.shard} takes ${pct(s.hottest.share)} of the requests. Pick a fix, then predict the hottest shard’s share after it.`;
      const fields = [
        { key: 'fix', label: 'Fix', kind: 'choice', options: fixOptions(), value: fix ? fix.id : null, hint: 'Split and rebalance move the cuts between ranges; the others change how a key maps to a position.' },
        shareField('Hottest share after the fix', fix && fix.guess != null ? fix.guess : null),
      ];
      if (!fixCard) {
        fixCard = K.predict(box.fix, {
          ctx, title: 'Now fix the hot spot', question: q, fields, commitLabel: 'Apply the fix', skipLabel: '',
          onCommit(values) { applyFix(values.fix, Number(values.share)); },
          onAgain() { tryAnother(); },
        });
      } else fixCard.reset({ question: q, fields });
    }

    const tr = K.transport(box.transport, {
      ctx, label: 'Routing controls', speeds: [0.5, 1, 2, 4, 8], speed: 1,
      gate: () => predict.ready(),
      onGate: () => { predict.focus(); SD.ui.announce('Commit a prediction first, or choose Route without predicting.'); },
      onTick(dt, speed) {
        acc += (dt * speed * total) / (RUN_SECONDS * 1000);
        let n = Math.floor(acc);
        acc -= n;
        let ev = null;
        while (n-- > 0 && routed < total) { ev = S.step(st); routed++; }
        if (ev) log.push(ev.text);
        if (routed >= total) { finish(); return false; }
        const now = performance.now();
        if (now - lastDraw > 90) { lastDraw = now; draw(); }
        return true;
      },
      onSkip() { S.run(st); routed = total; finish(); return false; },
      onStep() {
        const ev = S.step(st);
        if (ev) { routed++; log.push(ev.text); }
        if (!ev || routed >= total) { finish(); return false; }
        draw();
        return true;
      },
      onReset() { restart(); },
      onChange(playing) { log.busy(playing); if (!playing && !finished && routed) { draw(); log.push(`Paused after ${c.fmtNum(routed)} of ${c.fmtNum(total)} requests.`, 'info'); } },
    });

    function finish() {
      if (finished) { draw(); return; }
      if (!st.done) { S.run(st); }
      routed = total;
      finished = true;
      orig = S.snapshot(st);
      tr.done(true);
      log.busy(false);
      const s = orig;
      log.push(`All ${c.fmtNum(total)} requests routed: shard ${s.hottest.shard} is the hottest with ${pct(s.hottest.share)} (an even split is ${pct(even())}); imbalance ${c.fmtNum(s.imbalance, 3)}.`, s.imbalance > 1.5 ? 'warn' : 'ok');
      revealRun();
      if (predict.state() !== 'open') openFix();
      draw();
    }
    function why(s) {
      const top = s.hottest.topKeys[0];
      const single = top && top.share > 0.5 * s.hottest.share && s.hottest.share > 1.5 * even();
      const out = [];
      if (cfg.pattern === 'time-ordered' && cfg.scheme === 'range') out.push('Every new order id is larger than every stored one, so under key order they all sort into the last range: one shard takes every write, whatever the number of shards.');
      else if (single) out.push(`${top.key} alone draws ${pct(top.share)} of all requests. Under ${SCHEME_PHRASE[cfg.scheme]} a key lives on exactly one shard, so that shard gets the key’s share plus its part of everything else.`);
      else if (s.imbalance < 1.2) out.push(`No key stands out, so ${cfg.scheme === 'range' ? 'equal ranges of the key space' : 'the hash'} gives every shard close to ${pct(even())}; the small differences are sampling noise.`);
      else out.push(`Traffic is uneven across the key space: shard ${s.hottest.shard}’s range holds more of the popular keys.`);
      if (cfg.scheme === 'write-sharding') out.push(`Write sharding spreads one key over up to ${cfg.suffixes} shards (key#0 … key#${cfg.suffixes - 1}), but every read of that key must ask all ${cfg.suffixes}.`);
      if (cfg.scheme === 'compound' && cfg.pattern === 'flash-train') out.push('The compound key hashes the train only, so all four classes of the hot train stay together on one shard.');
      return out;
    }
    function verdict(guess, actual) {
      const tol = Math.max(5, Math.round(actual * 100 * 0.25));
      return { ok: guess == null ? null : Math.abs(guess - actual * 100) <= tol, tol };
    }
    function revealRun() {
      const stt = predict.state();
      if (stt === 'open') return;
      const s = orig;
      const v = predict.values() || {};
      const r = verdict(stt === 'skipped' ? null : Number(v.share), s.hottest.share);
      const title = r.ok == null ? `Shard ${s.hottest.shard} takes ${pct(s.hottest.share)}` : r.ok ? `Close: shard ${s.hottest.shard} takes ${pct(s.hottest.share)}` : `Not quite: shard ${s.hottest.shard} takes ${pct(s.hottest.share)}`;
      const mine = r.ok == null ? '' : html`<p>You said <strong>${v.share}%</strong>; a prediction counts as right within ${r.tol} percentage points.</p>`;
      predict.reveal({ ok: r.ok, title, html: String(html`${mine}${why(s).map((x) => html`<p>${x}</p>`)}`) });
    }

    // ---------------------------------------------------------------- fixes
    function applyFix(fixId, guess) {
      const f = FIXES.find((x) => x.id === fixId) || FIXES[0];
      let next;
      let snap;
      let moved = null;
      let text = '';
      if (f.id === 'split' || f.id === 'rebalance') {
        next = S.create(cfg);
        S.run(next);
        const ev = f.id === 'split' ? S.split(next) : S.rebalance(next);
        snap = S.snapshot(next);
        moved = snap.last ? { moved: snap.last.moved, rows: snap.last.rows, movedShare: snap.last.movedShare, trafficMoved: snap.last.trafficMoved } : null;
        text = ev.text;
      } else {
        next = S.create(Object.assign({}, cfg, { scheme: f.id }));
        S.run(next);
        snap = S.snapshot(next);
        moved = movedBetween(st, next);
        text = moved ? `${SCHEME_LABEL[f.id]}: the whole table is re-partitioned; ${c.fmtNum(moved.moved)} of ${c.fmtNum(moved.rows)} rows (${pct(moved.movedShare)}) land on another shard.` : `${SCHEME_LABEL[f.id]}: every row gets a new key (key#suffix), so the whole table is rewritten.`;
      }
      const r = verdict(guess, snap.hottest.share);
      fix = { id: f.id, label: f.label, snap, moved, text, guess, ok: r.ok, tol: r.tol };
      log.push(text, r.ok === false ? 'warn' : 'ok');
      const title = r.ok == null ? `After “${f.label}”: the hottest shard takes ${pct(snap.hottest.share)}` : r.ok ? `Close: the hottest shard now takes ${pct(snap.hottest.share)}` : `Not quite: the hottest shard now takes ${pct(snap.hottest.share)}`;
      fixCard.reveal({ ok: r.ok, title, html: String(fixHtml(f, snap, r)) });
      SD.ui.announce(`${title}.`);
      draw();
    }
    /** Rows whose shard changes when the scheme changes (same seeded sample), or null when the rows themselves change. */
    function movedBetween(a, b) {
      if (!a.reqs || !b.reqs || a.reqs.length !== b.reqs.length) return null;
      for (let i = 0; i < a.reqs.length; i += 97) if (a.reqs[i].key !== b.reqs[i].key) return null;
      if (a.config.scheme === 'write-sharding' || b.config.scheme === 'write-sharding') return null;
      const shardOf = (s, p) => { let lo = 0, hi = s.cuts.length; while (lo < hi) { const m = (lo + hi) >>> 1; if (s.cuts[m] <= p) lo = m + 1; else hi = m; } return s.ids[lo]; };
      const seen = new Map();
      let traffic = 0;
      for (let i = 0; i < a.reqs.length; i++) {
        const x = shardOf(a, a.reqs[i].pos), y = shardOf(b, b.reqs[i].pos);
        if (x !== y) traffic++;
        if (!seen.has(a.reqs[i].key)) seen.set(a.reqs[i].key, x !== y);
      }
      let moved = 0;
      for (const v of seen.values()) if (v) moved++;
      return { moved, rows: seen.size, movedShare: seen.size ? moved / seen.size : 0, trafficMoved: traffic / a.reqs.length };
    }
    function fixHtml(f, snap, r) {
      const out = [];
      if (r.ok != null) out.push(html`<p>You said <strong>${fix.guess}%</strong> (right within ${r.tol} points). Before the fix shard ${orig.hottest.shard} took ${pct(orig.hottest.share)}.</p>`);
      const moved = fix.moved;
      if (moved) out.push(html`<p><strong>What it moves:</strong> ${c.fmtNum(moved.moved)} of ${c.fmtNum(moved.rows)} rows (${pct(moved.movedShare)}), carrying ${pct(moved.trafficMoved)} of the traffic.${f.id === 'split' ? ' A split copies only part of one shard.' : f.id === 'rebalance' ? ' Moving every cut copies data between many pairs of shards.' : ' A new scheme is a full migration.'}</p>`);
      else out.push(html`<p><strong>What it moves:</strong> every row, because each key gets a suffix (key#0 … key#${cfg.suffixes - 1}) and a new position.</p>`);
      const top = snap.hottest.topKeys[0];
      const single = top && top.share > 0.5 * snap.hottest.share && snap.hottest.share > 1.5 / snap.shards;
      if (f.id === 'write-sharding') out.push(html`<p>The hot key is spread over up to ${cfg.suffixes} shards, so no shard carries all of it, but each read of it now asks ${cfg.suffixes} shards and merges the answers: cheap for a counter or a like count, costly for a timeline.</p>`);
      else if (single) out.push(html`<p>${top.key} alone is ${pct(top.share)} of all requests and one key cannot be split: ${f.id === 'split' || f.id === 'rebalance' ? 'moving cuts only changes which shard carries it.' : 'it still lands on one shard.'} Write sharding or a cache in front of that key would help.</p>`);
      else if (cfg.pattern === 'time-ordered' && f.id === 'split' && cfg.scheme === 'range') out.push(html`<p>New orders keep arriving above the last cut, so the new last shard becomes the hot one as time passes: splits only chase the hot spot.</p>`);
      else if (cfg.pattern === 'time-ordered' && f.id === 'rebalance' && cfg.scheme === 'range') out.push(html`<p>The cuts now spread today’s orders, but tomorrow’s orders all sort after the last cut again: rebalancing a time-ordered key has to repeat for ever.</p>`);
      else if (f.id === 'hash' && cfg.pattern === 'time-ordered') out.push(html`<p>Consecutive order ids now land on random shards, so writes spread evenly; the price is that a query for “orders between 10:00 and 10:05” asks every shard.</p>`);
      else if (f.id === 'compound' && cfg.pattern === 'time-ordered') out.push(html`<p>Orders of one merchant stay together and sorted by time inside one shard, so “this merchant’s orders today” is one range scan, while different merchants spread over all shards.</p>`);
      else if (snap.imbalance < 1.3) out.push(html`<p>The load is now close to even (imbalance ${c.fmtNum(snap.imbalance, 3)}).</p>`);
      out.push(html`<p class="wk-small wk-muted">${fix.text}</p>`);
      return html`${out}`;
    }
    function tryAnother() {
      fix = null;
      openFix();
      draw();
    }

    // ---------------------------------------------------------------- drawing
    function loadChart(width, now, before) {
      const W = Math.max(260, Math.floor(width));
      const narrow = W < 460;
      // "Hottest" only means something when one shard stands out (an even spread has no hot spot to mark).
      const marked = now.requests > 0 && (now.imbalance || 0) > 1.1;
      const bars = now.ids.map((sid, i) => ({ sid, share: now.shares[i] || 0, rows: now.rows[i] || 0, hot: marked && i === now.hottest.index }));
      const beforeBy = new Map();
      if (before) before.ids.forEach((sid, i) => beforeBy.set(sid, before.shares[i] || 0));
      const evenNow = 1 / Math.max(1, now.ids.length);
      const maxV = Math.max(evenNow, ...bars.map((b) => b.share), ...(before ? before.shares : [0]));
      const ya = K.niceAxis(0, Math.min(1, maxV * 1.08), narrow ? 3 : 4, false);
      const fy = (v) => `${c.fmtNum(v * 100)}%`;
      const ml = 40;
      const mt = 22;
      const mb = 34;
      const H = narrow ? 210 : 230;
      const pw = W - ml - 8;
      const ph = H - mt - mb;
      const Y = (v) => mt + ph - (Math.min(v, ya.hi) / ya.hi) * ph;
      const band = pw / Math.max(1, bars.length);
      const bw = Math.min(54, band * 0.64);
      const pid = K.uid('wshb');
      const desc = `${bars.map((b) => `shard ${b.sid} ${pct(b.share)}${b.hot ? ' (hottest)' : ''}${before && beforeBy.has(b.sid) ? `, was ${pct(beforeBy.get(b.sid))}` : before ? ', new shard' : ''}`).join('; ')}. An even split is ${pct(evenNow)} each.`;
      const out = [`<svg class="wk-chart wsh-bars" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-labelledby="${pid}-t ${pid}-d" focusable="false"><title id="${pid}-t">Share of requests per shard</title><desc id="${pid}-d">${esc(desc)}</desc>`];
      out.push(`<defs><pattern id="${pid}-hot" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" class="wsh-hot-bg"/><circle cx="3" cy="3" r="1.7" class="wsh-hot-dot"/></pattern></defs>`);
      out.push(`<text class="wk-ch-axis-label" x="2" y="12">Share of requests</text>`);
      for (const t of ya.ticks) {
        const y = Y(t).toFixed(1);
        out.push(`<line class="wk-ch-grid" x1="${ml}" x2="${ml + pw}" y1="${y}" y2="${y}"/><text class="wk-ch-tick" x="${ml - 6}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end">${esc(fy(t))}</text>`);
      }
      bars.forEach((b, i) => {
        const cx = ml + band * (i + 0.5);
        const y = Y(b.share);
        const h = Math.max(b.share > 0 ? 1.5 : 0, mt + ph - y);
        if (before && beforeBy.has(b.sid)) {
          const yb = Y(beforeBy.get(b.sid));
          out.push(`<rect class="wsh-ghost" x="${(cx - bw / 2 - 3).toFixed(1)}" y="${yb.toFixed(1)}" width="${(bw + 6).toFixed(1)}" height="${Math.max(0.5, mt + ph - yb).toFixed(1)}" rx="3"/>`);
        }
        out.push(`<rect class="wsh-bar${b.hot ? ' is-hot' : ''}" x="${(cx - bw / 2).toFixed(1)}" y="${(mt + ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3"${b.hot ? ` style="fill:url(#${pid}-hot)"` : ''}/>`);
        if (band >= 36 || b.hot) out.push(`<text class="wk-ch-value${b.hot ? ' wsh-hot-text' : ''}" x="${cx.toFixed(1)}" y="${(mt + ph - h - 5).toFixed(1)}" text-anchor="middle">${esc(`${c.fmtNum(b.share * 100, 2)}%`)}</text>`);
        out.push(`<text class="wk-ch-cat" x="${cx.toFixed(1)}" y="${mt + ph + 15}" text-anchor="middle">${esc(band < 26 ? String(b.sid) : `S${b.sid}`)}</text>`);
        if (b.hot) out.push(`<text class="wk-ch-tick wsh-hot-text" x="${cx.toFixed(1)}" y="${mt + ph + 29}" text-anchor="middle">hottest</text>`);
      });
      const ye = Y(evenNow).toFixed(1);
      out.push(`<line class="wsh-even" x1="${ml}" x2="${ml + pw}" y1="${ye}" y2="${ye}"/><text class="wk-ch-note wsh-even-text" x="${ml + pw - 2}" y="${(Number(ye) - 5).toFixed(1)}" text-anchor="end">even ${esc(pct(evenNow))}</text>`);
      out.push(`<line class="wk-ch-axis" x1="${ml}" x2="${ml + pw}" y1="${mt + ph}" y2="${mt + ph}"/></svg>`);
      return out.join('');
    }
    const spanOf = (snap) => (snap.scheme === 'range' && snap.pattern === 'time-ordered' ? 2 : 1);
    function stripRow(W, snap, y, label, pid) {
      const out = [];
      const x0 = label ? 58 : 0;
      const pw = W - x0 - 2;
      const D = spanOf(snap);
      const X = (p) => x0 + (Math.min(D, Math.max(0, p)) / D) * pw;
      const maxShare = Math.max(1e-9, ...snap.shares);
      if (label) out.push(`<text class="wsh-strip-label" x="0" y="${(y + 17).toFixed(1)}">${esc(label)}</text>`);
      snap.ids.forEach((sid, i) => {
        const a = i === 0 ? 0 : snap.cuts[i - 1];
        const b = i === snap.cuts.length ? D : snap.cuts[i];
        const xa = X(a), xb = X(b);
        const hot = i === snap.hottest.index && snap.requests > 0 && (snap.imbalance || 0) > 1.1;
        const op = snap.requests ? 0.1 + 0.8 * (snap.shares[i] / maxShare) : 0.08;
        out.push(`<rect class="wsh-seg" x="${xa.toFixed(1)}" y="${y}" width="${Math.max(0.6, xb - xa).toFixed(1)}" height="26" style="fill-opacity:${op.toFixed(2)}"/>`);
        if (hot) out.push(`<rect x="${xa.toFixed(1)}" y="${y}" width="${Math.max(0.6, xb - xa).toFixed(1)}" height="26" style="fill:url(#${pid}-hot)"/>`);
        if (i) out.push(`<line class="wsh-cut" x1="${xa.toFixed(1)}" x2="${xa.toFixed(1)}" y1="${y - 3}" y2="${y + 29}"/>`);
        const w = xb - xa;
        const lab = w > 50 ? `S${sid} ${c.fmtNum(snap.shares[i] * 100, 2)}%` : w > 20 ? `S${sid}` : '';
        if (lab) out.push(`<text class="wsh-seg-text wsh-halo${hot ? ' is-hot' : ''}" x="${((xa + xb) / 2).toFixed(1)}" y="${(y + 17).toFixed(1)}" text-anchor="middle">${esc(lab)}</text>`);
      });
      out.push(`<rect class="wsh-strip-frame" x="${x0}" y="${y}" width="${pw}" height="26" rx="2"/>`);
      const ends = keyEnds(snap);
      out.push(`<text class="wk-ch-tick" x="${x0}" y="${y + 42}">${esc(ends[0])}</text><text class="wk-ch-tick" x="${x0 + pw}" y="${y + 42}" text-anchor="end">${esc(ends[1])}</text>`);
      if (D === 2) {
        const xm = X(1);
        out.push(`<line class="wsh-now" x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="${y - 4}" y2="${y + 30}"/><text class="wk-ch-tick" x="${xm.toFixed(1)}" y="${y + 42}" text-anchor="middle">now</text>`);
      }
      return out.join('');
    }
    function stripSvg(width, now, before) {
      const W = Math.max(260, Math.floor(width));
      const rows = before ? [[before, 'Before'], [now, 'After']] : [[now, '']];
      const H = rows.length * 52 + 2;
      const pid = K.uid('wshs');
      const what = (s) => `${s.ids.length} ranges of ${s.scheme === 'range' ? 'the key order' : 'the hash space'}`;
      const out = [`<svg class="wk-chart wsh-strip" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(`The key space from left to right${before ? `: before the fix ${what(before)}, after it ${what(now)}` : `, cut into ${what(now)}`}. Darker ranges carry more requests; the dotted range is the hottest.`)}" focusable="false">`];
      out.push(`<defs><pattern id="${pid}-hot" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.6" class="wsh-hot-dot"/></pattern></defs>`);
      rows.forEach(([snap, label], k) => out.push(stripRow(W, snap, 4 + k * 52, label, pid)));
      out.push('</svg>');
      return out.join('');
    }
    function keyEnds(snap) {
      const sch = snap.scheme;
      if (sch === 'range') {
        if (cfg.pattern === 'flash-train') return ['train 12001 SL', `train ${12000 + cfg.trains} 1A`];
        if (cfg.pattern === 'time-ordered') return ['stored orders', 'new orders'];
        return ['user:1', `user:${c.fmtNum(cfg.users)}`];
      }
      if (sch === 'compound') return ['hash of the first part: 0', '2³²'];
      if (sch === 'write-sharding') return ['hash of key#suffix: 0', '2³²'];
      return ['hash of the key: 0', '2³²'];
    }
    function drawStats(s) {
      const top = s.hottest.topKeys[0];
      const done = s.requests > 0;
      const hot = done && s.hottest.share > 1.5 * (1 / s.shards);
      box.stats.innerHTML = String(K.stats([
        { id: 'hottest', label: 'Hottest shard', value: done ? `S${s.hottest.shard}: ${pct(s.hottest.share)}` : '–', sub: `of ${c.fmtNum(s.requests)} requests; even ${pct(1 / s.shards)}`, icon: hot ? 'flame' : 'server', tone: hot ? 'danger' : done ? 'ok' : '' },
        { id: 'imbalance', label: 'Imbalance', value: done && s.imbalance ? c.fmtNum(s.imbalance, 3) : '–', sub: 'hottest ÷ mean load', icon: 'bolt', tone: done && s.imbalance > 1.5 ? 'warn' : '' },
        { id: 'topkey', label: 'Hottest key', value: done && top ? top.key : '–', sub: done && top ? `${pct(top.share)} of all requests` : 'in the hottest shard', icon: 'star' },
        { id: 'fanout', label: 'Shards per read', value: c.fmtNum(s.readFanout), sub: s.readFanout > 1 ? 'a read asks every suffix' : 'a read asks one shard', icon: 'arrow-right' },
      ]));
    }
    function draw() {
      const now = fix ? fix.snap : finished ? orig : S.snapshot(st);
      const before = fix ? orig : null;
      drawStats(now);
      const w = box.chart.clientWidth || 600;
      box.chart.innerHTML = loadChart(w, now, before);
      box.chartTitle.textContent = fix ? `Share of requests per shard after “${fix.label}”` : 'Share of requests per shard';
      box.chartLegend.innerHTML = String(html`<li><svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true" focusable="false"><rect class="wsh-bar" x="1" y="1" width="12" height="10" rx="2"/></svg>share</li><li><svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true" focusable="false"><rect class="wsh-bar is-hot" x="1" y="1" width="12" height="10" rx="2" style="fill:var(--d-fill-2)"/><circle cx="7" cy="6" r="1.8" class="wsh-hot-dot"/></svg>hottest (dotted)</li>${before ? html`<li><svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true" focusable="false"><rect class="wsh-ghost" x="1" y="1" width="12" height="10" rx="2"/></svg>before the fix</li>` : ''}<li><svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true" focusable="false"><line class="wsh-even" x1="1" x2="17" y1="6" y2="6"/></svg>even split</li>`);
      box.strip.innerHTML = stripSvg(box.strip.clientWidth || 600, now, before);
      box.stripNote.textContent = fix && fix.moved ? `${c.fmtNum(fix.moved.moved)} of ${c.fmtNum(fix.moved.rows)} rows move (${pct(fix.moved.movedShare)}); ${pct(fix.moved.trafficMoved)} of the traffic changes shard.` : fix ? 'Every row is rewritten under a new key with a suffix.' : `Each shard owns one contiguous range of ${cfg.scheme === 'range' ? 'the key order' : 'the hash space'}; darker ranges carry more requests.`;
      tr.progress(total ? routed / total : 0);
      tr.status(finished ? `All ${c.fmtNum(total)} requests routed${fix ? `; showing “${fix.label}”` : ''}` : routed ? `${c.fmtNum(routed)} of ${c.fmtNum(total)} requests routed` : `${c.fmtNum(total)} requests to route`);
    }

    // ---------------------------------------------------------------- settings
    function settingsHtml() {
      const sel = (k, label, options, value, hint) => html`<div class="field wk-field"><label class="field-label" for="${id}-${k}">${label}</label><select class="select wsh-select" id="${id}-${k}" data-k="${k}"${raw(hint ? ` aria-describedby="${id}-${k}-hint"` : '')}>${options.map((o) => html`<option value="${o.value}"${raw(String(o.value) === String(value) ? ' selected' : '')}>${o.label}</option>`)}</select>${hint ? html`<p class="field-hint" id="${id}-${k}-hint">${hint}</p>` : ''}</div>`;
      const range = (k, label, min, max, step, fmt, hint) => html`<div class="field wk-field wk-range"><label class="field-label" for="${id}-${k}">${label}</label><div class="wk-range-row"><input type="range" id="${id}-${k}" data-range="${k}" min="${min}" max="${max}" step="${step}" value="${cfg[k]}" aria-describedby="${id}-${k}-out ${id}-${k}-h"><output id="${id}-${k}-out" class="wk-range-out" for="${id}-${k}">${fmt(cfg[k])}</output></div><p class="field-hint" id="${id}-${k}-h">${hint}</p></div>`;
      const SHARD_OPTS = [...new Set([2, 4, 6, 8, 12, 16, 24, 32, cfg.shards])].sort((a, b) => a - b).map((n) => ({ value: n, label: String(n) }));
      return html`<div class="wk-form wsh-settings">
        ${sel('scheme', 'Partitioning scheme', S.schemes.map((x) => ({ value: x, label: SCHEME_LABEL[x] })), cfg.scheme)}
        ${sel('pattern', 'Traffic pattern', S.patterns.map((x) => ({ value: x, label: PATTERN_LABEL[x] })), cfg.pattern)}
        ${sel('shards', 'Shards', SHARD_OPTS, cfg.shards)}
        ${cfg.pattern === 'celebrity' ? range('celebrityShare', 'Celebrity’s share', 0, 1, 0.05, (v) => pct(v, 2), `requests for user:${cfg.celebrity}`) : ''}
        ${cfg.pattern === 'flash-train' ? range('hotShare', 'Hot train’s share', 0, 1, 0.05, (v) => pct(v, 2), 'requests for 3A on one train') : ''}
        ${cfg.scheme === 'write-sharding' ? sel('suffixes', 'Suffixes per key', [2, 4, 8, 16, 32].map((n) => ({ value: n, label: String(n) })), cfg.suffixes, 'reads ask every suffix') : ''}
        <details class="wsh-more"><summary>Sample size and seed</summary><div class="wk-form-grid">
          ${K.numField({ id: `${id}-requests`, label: 'Requests', value: cfg.requests, hint: '100 – 500,000', attrs: { 'data-num': 'requests' } })}
          ${K.numField({ id: `${id}-seed`, label: 'Seed', value: cfg.seed, attrs: { 'data-num': 'seed' } })}
        </div></details>
      </div>`;
    }
    function restart() {
      build(raw0);
      tr.done(false);
      log.busy(false);
      log.clear();
      box.fix.hidden = true;
      if (fixCard) fixCard.reset();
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
    function chrome() {
      box.devnote.innerHTML = String(K.devNote(warnings));
      box.about.textContent = scn.about || `Your settings: ${SCHEME_PHRASE[cfg.scheme]} over ${cfg.shards} shards, ${PATTERN_LABEL[cfg.pattern].toLowerCase()}.`;
      box.settings.innerHTML = String(settingsHtml());
      tr.done(false);
      log.busy(false);
      log.clear();
      box.fix.hidden = true;
      if (fixCard) fixCard.reset();
      predict.reset({ question: runQuestion(), fields: [shareField('Hottest shard’s share')] });
      draw();
    }
    function change(patch, focusSel) {
      tr.pause();
      build(Object.assign({}, raw0, patch));
      U.$$('[data-preset]', el).forEach((b) => b.setAttribute('aria-pressed', 'false'));
      chrome();
      if (focusSel) { const f = el.querySelector(focusSel); if (f) f.focus(); }
    }
    const offs = [
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const s = scenarios.find((x) => x.id === b.dataset.preset);
        if (!s) return;
        load(s, `[data-preset="${CSS.escape(s.id)}"]`);
        SD.ui.announce(`Scenario: ${s.label}. Predict the hottest shard, then route the requests.`);
      }),
      U.on(el, 'submit', '[data-settings]', (e) => e.preventDefault()),
      U.on(el, 'change', 'select[data-k]', (e, s) => { const k = s.dataset.k; change({ [k]: k === 'shards' || k === 'suffixes' ? Number(s.value) : s.value }, `#${s.id}`); }),
      U.on(el, 'input', '[data-range]', (e, inp) => { const out = el.querySelector(`#${inp.id}-out`); if (out) out.textContent = pct(Number(inp.value), 2); }),
      U.on(el, 'change', '[data-range]', (e, inp) => change({ [inp.dataset.range]: Number(inp.value) }, `#${inp.id}`)),
      U.on(el, 'change', '[data-num]', (e, inp) => {
        const k = inp.dataset.num;
        const p = S.params.find((x) => x.key === k);
        const n = U.parseNumber(inp.value);
        if (!Number.isFinite(n) || (p.min != null && n < p.min) || (p.max != null && n > p.max)) {
          inp.setAttribute('aria-invalid', 'true');
          SD.ui.announce(`${inp.closest('.field').querySelector('label').textContent} must be ${p.min != null && p.max != null ? `between ${c.fmtNum(p.min)} and ${c.fmtNum(p.max)}` : 'a whole number'}.`);
          return;
        }
        change({ [k]: Math.round(n) }, `#${inp.id}`);
      }),
    ];
    const widthObs = K.observeWidth(box.chart, () => { if (st) draw(); });

    load(scn);
    return {
      destroy() { tr.destroy(); predict.destroy(); if (fixCard) fixCard.destroy(); widthObs.stop(); offs.forEach((f) => f()); },
      _state: () => ({ routed, total, done: finished, phase, fix: fix ? { id: fix.id, hottest: fix.snap.hottest.share, moved: fix.moved } : null, hottest: (finished ? orig : S.snapshot(st)).hottest }),
    };
  }

  SD.widgets.register('shards', { title: 'Shard hot-spot visualiser', label: 'Simulated', mount });
})(typeof window !== 'undefined' ? window : globalThis);

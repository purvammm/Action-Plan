/* Widget "ring": consistent hashing with virtual nodes (BRIEF A8 #5; SDModels.ring, docs/MODELS.md §6 and §11).
   Built on SD.wkit (59-w-kit.js). The learner predicts the share of keys that moves before a node joins or leaves,
   then sees the ownership arcs, the moved keys, the load imbalance and the same keys under modulo and rendezvous
   hashing. Embed keys: the model's (nodes, vnodes, replication, keys, keySeed, add, remove, logLimit) plus
   preset=<id> for one of the scenarios below. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw, esc } = U;

  const SPACE = 4294967296;
  const DRAW_MAX = 1000;          // keys drawn on the ring (every key counts in the numbers)
  const RATE = 40;                // keys placed per second at 1×
  // Each node gets a theme colour and a texture, so arcs, bars and legend entries never rely on colour alone.
  const TONES = ['accent', 'ok', 'warn', 'hot', 'muted', 'violet', 'teal', 'pink', 'brown', 'ink'];
  const TEX = ['solid', 'hatch', 'dots', 'cross', 'vline', 'rhatch', 'hline', 'grid', 'dash', 'ring'];
  const TEX_NAME = { solid: 'solid', hatch: 'hatched', dots: 'dotted', cross: 'cross-hatched', vline: 'vertical lines', rhatch: 'back-hatched', hline: 'horizontal lines', grid: 'grid', dash: 'dashes', ring: 'circles' };

  const PRESETS = [
    { id: 'add-node', label: 'A fifth node joins', about: 'Four nodes with eight virtual nodes each hold 1,000 seeded keys. Node E is about to join: how much data has to move?', config: { nodes: 'A,B,C,D', vnodes: 8, add: 'E' } },
    { id: 'one-point', label: 'One point per node', about: 'Each node puts a single point on the ring, so the arcs are as uneven as the hash makes them. Look at the imbalance, then add E.', config: { nodes: 'A,B,C,D', vnodes: 1, add: 'E' } },
    { id: 'many-points', label: '100 points per node', about: 'A hundred virtual nodes per node even out the arcs. Compare the imbalance with the one-point ring, then add E.', config: { nodes: 'A,B,C,D', vnodes: 100, add: 'E' } },
    { id: 'node-fails', label: 'Node C fails', about: 'C leaves the ring (a crash or a scale-in). Only the keys C owned should move; modulo hashing reshuffles almost everything.', config: { nodes: 'A,B,C,D', vnodes: 8, remove: 'C' } },
  ];
  const ASSUMPTIONS = [
    'Each node puts v points on a ring of 2^32 positions at mix32(FNV-1a("A#0")), mix32(FNV-1a("A#1")) and so on; a key sits at mix32(FNV-1a(key)).',
    'A key belongs to the first point clockwise (wrapping past the top); its copies go to the next distinct nodes clockwise.',
    'Modulo hashing sends a key to node number FNV-1a(key) % n; rendezvous hashing picks the node with the highest FNV-1a("node:key").',
    'Keys are seeded user ids (user:<number>) and all weigh the same: no hot keys and no key sizes.',
    'Cross-checked against the M4 lab’s Java code: node tools/compare-models.mjs runs both on the same seeded keys and compares owners and moved keys.',
  ];

  // ------------------------------------------------------------------ SVG helpers
  const r2 = (n) => Math.round(n * 100) / 100;
  const measure = (t, px, w) => (root.SDDiagram && typeof root.SDDiagram.measure === 'function' ? root.SDDiagram.measure(String(t), px, w) : String(t).length * px * 0.58);
  function tile(tex, tone) {
    const f = `class="wr-f-${tone}"`;
    const s = `class="wr-s-${tone}" fill="none"`;
    const bg = `<rect width="8" height="8" ${f} fill-opacity="0.26"/>`;
    switch (tex) {
      case 'solid': return `<rect width="8" height="8" ${f} fill-opacity="0.88"/>`;
      case 'hatch': return `${bg}<path d="M-1 1l2-2M0 8l8-8M7 9l2-2" ${s} stroke-width="1.9"/>`;
      case 'rhatch': return `${bg}<path d="M-1 7l2 2M0 0l8 8M7-1l2 2" ${s} stroke-width="1.9"/>`;
      case 'dots': return `${bg}<circle cx="4" cy="4" r="2" ${f}/>`;
      case 'cross': return `${bg}<path d="M0 0l8 8M8 0l-8 8" ${s} stroke-width="1.4"/>`;
      case 'vline': return `${bg}<path d="M4 0v8" ${s} stroke-width="2.2"/>`;
      case 'hline': return `${bg}<path d="M0 4h8" ${s} stroke-width="2.2"/>`;
      case 'grid': return `${bg}<path d="M4 0v8M0 4h8" ${s} stroke-width="1.4"/>`;
      case 'dash': return `${bg}<path d="M.5 2h3.5M4 6h3.5" ${s} stroke-width="1.9"/>`;
      default: return `${bg}<circle cx="4" cy="4" r="2.1" ${s} stroke-width="1.4"/>`;
    }
  }
  /** <pattern> elements for [{ key, tone, tex }]; ids are `${prefix}-${key}`. */
  const patterns = (prefix, list) => list.map((p) => `<pattern id="${prefix}-${p.key}" width="8" height="8" patternUnits="userSpaceOnUse">${tile(p.tex, p.tone)}</pattern>`).join('');

  /**
   * Horizontal bars: a label column, the bar, a value column, and vertical reference marks (a mean, the theory, the
   * learner's guess). rows: [{ label, value, text, tone, tex }]; marks: [{ value, label, kind: 'dash' | 'solid' }].
   * Labels go above the bars when the columns would leave the bars too little room.
   */
  function hbars(o) {
    const W = Math.max(200, Math.floor(o.width));
    const rows = o.rows;
    const fs = 12;
    const labelW = Math.ceil(Math.max(...rows.map((r) => measure(r.label, fs, 650)))) + 10;
    const valW = Math.ceil(Math.max(...rows.map((r) => measure(r.text, fs, 600)))) + 8;
    const stacked = labelW + valW + 90 > W;
    const marks = (o.marks || []).filter((m) => m && Number.isFinite(m.value));
    const markRows = Math.min(2, marks.length);
    const top = markRows ? 6 + markRows * 15 : 4;
    const rowH = stacked ? 40 : 30;
    const barH = 14;
    const x0 = stacked ? 0 : labelW;
    const x1 = Math.max(x0 + 40, stacked ? W : W - valW);
    const H = top + rows.length * rowH + 2;
    const max = o.max || Math.max(1e-9, ...rows.map((r) => r.value), ...marks.map((m) => m.value));
    const X = (v) => x0 + (x1 - x0) * Math.min(1, Math.max(0, v / max));
    const pid = SD.wkit.uid('wrb');
    const used = [];
    rows.forEach((r) => { if (!used.some((u) => u.key === `${r.tone}-${r.tex}`)) used.push({ key: `${r.tone}-${r.tex}`, tone: r.tone, tex: r.tex }); });
    const out = [`<svg class="wr-svg wr-bars" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}" focusable="false"><defs>${patterns(pid, used)}</defs>`];
    rows.forEach((r, i) => {
      const y = top + i * rowH + (stacked ? 18 : (rowH - barH) / 2);
      const ty = stacked ? top + i * rowH + 12 : y + barH / 2 + 4;
      out.push(`<text class="wr-t wr-t-strong" x="0" y="${r2(ty)}">${esc(r.label)}</text>`);
      out.push(`<rect class="wr-track" x="${x0}" y="${r2(y)}" width="${r2(x1 - x0)}" height="${barH}" rx="3"/>`);
      const w = X(r.value) - x0;
      if (w > 0.2) out.push(`<rect x="${x0}" y="${r2(y)}" width="${r2(Math.max(1.5, w))}" height="${barH}" rx="3" fill="url(#${pid}-${r.tone}-${r.tex})" class="wr-s-${r.tone}" stroke-width="1.2"/>`);
      out.push(`<text class="wr-t" x="${r2(stacked ? W : x1 + 6)}" y="${r2(ty)}"${stacked ? ' text-anchor="end"' : ''}>${esc(r.text)}</text>`);
    });
    let prevEnd = -1e9;
    marks.forEach((m, k) => {
      const x = r2(X(m.value));
      const tw = measure(m.label, 11, 650);
      const anchor = x + tw / 2 > W ? 'end' : x - tw / 2 < 0 ? 'start' : 'middle';
      const left = anchor === 'end' ? x - tw : anchor === 'start' ? x : x - tw / 2;
      const lane = markRows > 1 && left < prevEnd + 6 ? 1 : 0;
      if (!lane) prevEnd = left + tw;
      const ly = 11 + lane * 15;
      out.push(`<line x1="${x}" x2="${x}" y1="${ly + 3}" y2="${H}" class="wr-mark${m.kind === 'solid' ? ' is-solid' : ''}"/>`);
      out.push(`<text class="wr-t wr-t-mark${m.kind === 'solid' ? ' is-solid' : ''}" x="${x}" y="${ly}" text-anchor="${anchor}">${esc(m.label)}</text>`);
    });
    out.push('</svg>');
    return out.join('');
  }

  // ------------------------------------------------------------------ the widget
  function mount(el, config, ctx) {
    const K = SD.wkit;
    const RM = root.SDModels && root.SDModels.ring;
    if (!K || !RM || !root.SDModels.core) throw new Error('This build has no ring model (SDModels.ring) or widget toolkit (SD.wkit).');
    const c = root.SDModels.core;
    const id = K.uid('wr');
    const pre = `${id}-p`;

    // Embed keys: preset=<id> picks a scenario; every other key is a model key (MODELS.md §11).
    const given = Object.assign({}, config || {});
    delete given.id;
    const presetKey = given.preset != null ? String(given.preset) : null;
    delete given.preset;
    const notes = [];
    let base = PRESETS.find((p) => p.id === presetKey) || null;
    if (presetKey && !base) notes.push(`ring: preset "${presetKey}" is not one of ${PRESETS.map((p) => p.id).join(', ')} (ignored)`);
    const scenarios = PRESETS.slice();
    if (Object.keys(given).length) {
      scenarios.unshift({ id: 'lesson', label: 'This lesson’s ring', about: base ? base.about : '', config: Object.assign({}, base ? base.config : {}, given) });
      base = scenarios[0];
    }
    let scn = base || scenarios[0];

    // State: the model state plus what the widget measured.
    let cfg = null;
    let warnings = [];
    let st = null;
    let snap = null;            // the latest snapshot (keys up to DRAW_MAX)
    let placed = 0;
    let total = 0;
    let pending = null;         // { kind: 'add' | 'remove', node }
    let result = null;          // the last change, measured
    let movedKeys = new Set();  // drawn keys that moved in the last change
    let latest = null;          // the last key placed with Step or Play (a model event)
    let acc = 0;
    let lastPanels = 0;
    let busyRaf = 0;
    let drawn = 0;
    const toneIndex = new Map();
    function toneOf(n) {
      if (!toneIndex.has(n)) {
        const used = new Set(toneIndex.values());
        const letter = /^[A-Z]$/.test(n) ? n.charCodeAt(0) - 65 : -1;
        let i = letter >= 0 && letter < 10 && !used.has(letter) ? letter : 0;
        while (used.has(i) && i < 500) i++;
        toneIndex.set(n, i);
      }
      return toneIndex.get(n);
    }
    const toneName = (n) => TONES[toneOf(n) % 10];
    const texName = (n) => TEX[toneOf(n) % 10];

    el.innerHTML = String(html`<div class="wk wr" data-testid="widget-ring">
      <div class="wk-top"><div data-presets></div>${K.honest(el, { label: 'Real algorithm on seeded input', model: 'SDModels.ring: consistent hashing with virtual nodes on seeded keys (MODELS.md §6).', assumptions: ASSUMPTIONS })}</div>
      <div data-devnote></div>
      <p class="wk-intro" data-about></p>
      <div class="wk-cols wr-cols">
        <div class="wr-side">
          <section class="wr-predict" data-predict aria-label="Your prediction"></section>
          <div class="wk-panel wk-panel-tint wr-settings" role="group" aria-label="Ring settings" data-settings></div>
        </div>
        <div class="wr-main">
          <div data-transport></div>
          <div class="wr-stage">
            <figure class="wr-figure"><div class="wr-ring" data-ring></div><figcaption class="wr-legend" data-legend></figcaption></figure>
            <div class="wr-panels">
              <div data-stats></div>
              <section class="wk-panel" data-loads aria-label="Keys per node"></section>
              <section class="wk-panel" data-compare aria-label="Keys that moved"></section>
            </div>
          </div>
          <p class="wk-small wk-muted wr-check">${SD.ui.icon('check-circle', { size: 15 })}<span>The same algorithm as the M4 lab’s Java code (labs/m04-shard-it-yourself): <code>node tools/compare-models.mjs</code> places the same seeded keys in both and compares every owner and moved key.</span></p>
        </div>
      </div>
      <div data-log></div>
    </div>`);
    const $ = (s) => el.querySelector(s);
    const box = {
      presets: $('[data-presets]'), devnote: $('[data-devnote]'), about: $('[data-about]'), settings: $('[data-settings]'),
      predict: $('[data-predict]'), transport: $('[data-transport]'), ring: $('[data-ring]'), legend: $('[data-legend]'),
      stats: $('[data-stats]'), loads: $('[data-loads]'), compare: $('[data-compare]'), log: $('[data-log]'),
    };

    const log = K.log(box.log, { label: 'What happened, step by step', limit: 6, empty: 'Press Step to place one key and read where it goes, or Play to place them all.' });
    const tr = K.transport(box.transport, {
      ctx, label: 'Key placement controls', speeds: [0.5, 1, 2, 5, 20], speed: 1,
      onTick(dt, speed) {
        acc += (dt * speed * RATE) / 1000;
        let n = Math.floor(acc);
        acc -= n;
        let ev = null;
        while (n-- > 0 && placed < total) { ev = place(); }
        if (ev) log.push(ev.text);
        drawLive(false);
        return placed < total;
      },
      onSkip() {
        const t0 = performance.now();
        while (placed < total && performance.now() - t0 < 10) place();
        if (placed < total) return true;
        if (latest) log.push(latest.text);
        drawAll();
        return false;
      },
      onStep() {
        const ev = place();
        if (ev) log.push(ev.text);
        drawLive(true);
        return placed < total;
      },
      onReset() { load(scn); },
      onChange(playing) {
        log.busy(playing);
        if (!playing) {
          drawLive(true);
          if (latest && placed && !result) log.push(`${c.fmtNum(placed)} of ${c.fmtNum(total)} keys placed; the last one, ${latest.key}, belongs to ${latest.node}.`);
        }
      },
    });
    let predict = null;

    // ---------------------------------------------------------------- model state
    const nodesNow = () => (snap ? snap.nodes : []);
    function nextId() {
      const nodes = nodesNow();
      for (let i = 0; i < 26; i++) { const n = String.fromCharCode(65 + i); if (!nodes.includes(n)) return n; }
      let k = nodes.length + 1;
      while (nodes.includes(`N${k}`)) k++;
      return `N${k}`;
    }
    /** Places the next key; draws it when it is among the first DRAW_MAX. */
    function place() {
      const ev = RM.step(st);
      if (!ev) { placed = total; return null; }
      placed++;
      latest = ev;
      if (placed <= DRAW_MAX && drawn === placed - 1) appendDot(ev.key, ev.h, ev.node);
      return ev;
    }
    function refresh() { snap = RM.snapshot(st, { keyLimit: DRAW_MAX }); placed = snap.placed; total = snap.total; return snap; }
    function create(nodes, upto) {
      st = RM.create({ nodes, vnodes: cfg.vnodes, replication: cfg.replication, keys: cfg.keys, keySeed: cfg.keySeed, logLimit: cfg.logLimit });
      for (let i = 0; i < upto && RM.step(st); i++) { /* place the same keys again */ }
      refresh();
      snap.nodes.forEach(toneOf);
    }
    function load(s) {
      scn = s;
      const r = K.config(RM.params, s.config, 'ring');
      cfg = r.config;
      warnings = r.warnings.concat(notes);
      toneIndex.clear();
      create(cfg.nodes, 0);
      if (!snap.nodes.length) { warnings.push('ring: no nodes given; using A, B, C, D'); cfg.nodes = ['A', 'B', 'C', 'D']; create(cfg.nodes, 0); }
      pending = null;
      if (cfg.add) {
        if (snap.nodes.includes(cfg.add)) warnings.push(`ring: add=${cfg.add} is already on the ring (ignored)`);
        else pending = { kind: 'add', node: cfg.add };
      }
      if (cfg.remove) {
        if (!snap.nodes.includes(cfg.remove)) warnings.push(`ring: remove=${cfg.remove} is not on the ring (ignored)`);
        else if (snap.nodes.length < 2) warnings.push('ring: the only node cannot be removed (ignored)');
        else if (!pending) pending = { kind: 'remove', node: cfg.remove };
      }
      if (!pending) pending = { kind: 'add', node: nextId() };
      result = null;
      movedKeys = new Set();
      latest = null;
      acc = 0;
      cancelAnimationFrame(busyRaf);
      busyRaf = 0;
      box.presets.innerHTML = String(K.presets({ label: 'Scenarios', items: scenarios.map((p) => ({ id: p.id, label: p.label, hint: p.about })), value: scn.id }));
      box.devnote.innerHTML = String(K.devNote(warnings));
      box.about.textContent = scn.about || `Your settings: ${snap.nodes.length} nodes, ${cfg.vnodes} virtual node${cfg.vnodes === 1 ? '' : 's'} each and ${c.fmtNum(cfg.keys)} keys.`;
      tr.done(false);
      log.clear();
      drawSettings();
      drawPredict();
      drawAll();
    }
    function rebuild(what) {
      const keep = placed;
      create(snap.nodes.slice(), keep);
      result = null;
      movedKeys = new Set();
      latest = null;
      if (pending.kind === 'remove' && !snap.nodes.includes(pending.node)) pending = { kind: 'add', node: nextId() };
      tr.done(placed >= total);
      log.push(`${what}: the ring was rebuilt${keep ? ` and the same ${c.fmtNum(placed)} keys placed again` : ''}.`, 'info');
      rearm(predict.state() === 'open');
      drawAll();
    }

    // ---------------------------------------------------------------- the change: predict first, then measure
    function question() {
      const n = nodesNow().length;
      const verb = pending.kind === 'add' ? 'join' : 'leave';
      return `Node ${pending.node} is about to ${verb} this ${n}-node ring. What share of the ${c.fmtNum(total)} keys will move to a different node?`;
    }
    const fields = (v) => [{ key: 'share', label: 'Keys that move', kind: 'range', min: 0, max: 100, step: 1, value: v == null ? 50 : v, fmt: (x) => `${x}%`, hint: 'Use the slider or the arrow keys. The change happens when you commit.' }];
    const commitLabel = () => `Commit and ${pending.kind === 'add' ? 'add' : 'remove'} ${pending.node}`;
    function drawPredict() {
      if (!predict) {
        predict = K.predict(box.predict, {
          ctx, question: question(), fields: fields(), commitLabel: commitLabel(), skipLabel: 'Change without predicting',
          onCommit(values, how) { applyChange(how.skipped ? null : Number(values.share)); },
          onAgain() { rearm(false); },
        });
      }
      rearm(false);
    }
    /** Opens the card for the pending change (keeping the slider where the learner left it when asked). */
    function rearm(keep) {
      const cur = box.predict.querySelector('input[type="range"]');
      const v = keep && cur ? Number(cur.value) : null;
      predict.reset({ question: question(), fields: fields(v) });
      const b = box.predict.querySelector('button[type="submit"] .btn-label');
      if (b) b.textContent = commitLabel();
    }

    function applyChange(guess) {
      tr.pause();
      const ch = Object.assign({}, pending);
      const finish = () => {
        busyRaf = 0;
        refresh();
        const before = new Map(snap.keys.map((k) => [k.key, k.node]));
        const nBefore = snap.nodes.length;
        const ev = ch.kind === 'add' ? RM.addNode(st, ch.node) : RM.removeNode(st, ch.node);
        refresh();
        toneOf(ch.node);
        movedKeys = new Set(snap.keys.filter((k) => before.get(k.key) !== k.node).map((k) => k.key));
        const nAfter = snap.nodes.length;
        const actual = total ? ev.moved / total : 0;
        const theory = ch.kind === 'add' ? 1 / nAfter : 1 / nBefore;
        const tol = Math.max(5, Math.round(actual * 100 * 0.25));
        const ok = guess == null ? null : Math.abs(guess - actual * 100) <= tol;
        result = { kind: ch.kind, node: ch.node, moved: ev.moved, modulo: ev.modulo, rendezvous: ev.rendezvous, keys: total, actual, theory, guess, ok, tol, nBefore, nAfter, vnodes: cfg.vnodes };
        latest = null;
        log.push(ev.text, ok === false ? 'warn' : 'ok');
        tr.done(true);
        predict.reveal({ ok, title: verdictTitle(result), html: String(verdictHtml(result)) });
        SD.ui.announce(`${verdictTitle(result)}.`);
        pending = { kind: 'add', node: nextId() };
        drawSettings();
        drawAll();
      };
      if (placed >= total) { finish(); return; }
      const left = total - placed;
      tr.status(`Placing the remaining ${c.fmtNum(left)} keys…`);
      const chunk = () => {
        const t0 = performance.now();
        while (placed < total && performance.now() - t0 < 10) place();
        if (placed < total) { tr.progress(placed / total); busyRaf = requestAnimationFrame(chunk); return; }
        log.push(`Placed the remaining ${c.fmtNum(left)} keys at once, so the change is measured on all ${c.fmtNum(total)}.`, 'info');
        finish();
      };
      chunk();
    }
    function verdictTitle(r) {
      const moved = `${c.fmtPct(r.actual)} of the keys moved`;
      if (r.ok == null) return `${moved} (${c.fmtNum(r.moved)} of ${c.fmtNum(r.keys)})`;
      return r.ok ? `Close: ${moved}` : `Not quite: ${moved}`;
    }
    function verdictHtml(r) {
      const pct = (n) => c.fmtPct(r.keys ? n / r.keys : 0);
      const n = r.kind === 'add' ? r.nAfter : r.nBefore;
      const mine = r.guess == null ? '' : html`<p>You said <strong>${r.guess}%</strong>; ${c.fmtNum(r.moved)} of ${c.fmtNum(r.keys)} keys moved, all of them ${r.kind === 'add' ? `to ${r.node}` : `away from ${r.node}`}. A prediction counts as right within ${r.tol} percentage points.</p>`;
      const why = r.kind === 'add'
        ? html`<p>Consistent hashing moves only the keys in the arcs that ${r.node}’s ${r.vnodes === 1 ? 'point takes' : `${r.vnodes} points take`} over: about 1/${n} = ${c.fmtPct(r.theory)} of the keys on average. Rendezvous hashing moved ${pct(r.rendezvous)}, again only the keys ${r.node} now wins. Modulo hashing would move ${pct(r.modulo)}, because <code>hash % ${r.nBefore}</code> and <code>hash % ${r.nAfter}</code> disagree for most keys.</p>`
        : html`<p>Removing ${r.node} moves exactly the keys it owned to the next points clockwise; no other key changes node. Here that is ${c.fmtPct(r.actual)}; the average for one node of ${r.nBefore} is 1/${n} = ${c.fmtPct(r.theory)}. Rendezvous hashing moved ${pct(r.rendezvous)}; modulo hashing would move ${pct(r.modulo)}.</p>`;
      const lumpy = r.vnodes <= 2 ? html`<p>With ${r.vnodes === 1 ? 'one point' : 'two points'} per node, a node’s share is one or two random arcs, so the moved share can land far from 1/${n}. More virtual nodes bring it close to the average.</p>` : '';
      return html`${mine}${why}${lumpy}`;
    }

    // ---------------------------------------------------------------- drawing: settings
    function drawSettings() {
      const vs = [...new Set([1, 2, 4, 8, 16, 32, 64, 100, 200, cfg.vnodes])].sort((a, b) => a - b);
      const ks = [...new Set([200, 1000, 5000, 10000, cfg.keys])].sort((a, b) => a - b);
      const nodes = nodesNow();
      const add = pending.kind === 'add' ? pending.node : nextId();
      const changes = [];
      if (nodes.length < 16) changes.push({ value: `add:${add}`, label: `Add node ${add}` });
      if (nodes.length > 1) nodes.forEach((n) => changes.push({ value: `remove:${n}`, label: `Remove node ${n}` }));
      const sel = (o) => html`<div class="field wk-field"><label class="field-label" for="${id}-${o.k}">${o.label}</label><select class="select wr-select" id="${id}-${o.k}" data-k="${o.k}">${o.options.map((op) => html`<option value="${op.value}"${raw(String(op.value) === String(o.value) ? ' selected' : '')}>${op.label}</option>`)}</select>${o.hint ? html`<p class="field-hint">${o.hint}</p>` : ''}</div>`;
      box.settings.innerHTML = String(html`<p class="wk-section-title">The ring</p>
        <div class="wr-fields">
          ${sel({ k: 'change', label: 'Next change (you predict it first)', value: `${pending.kind}:${pending.node}`, options: changes })}
          ${sel({ k: 'vnodes', label: 'Virtual nodes', value: cfg.vnodes, options: vs.map((x) => ({ value: x, label: `${c.fmtNum(x)} per node` })) })}
          ${sel({ k: 'replication', label: 'Copies per key', value: cfg.replication, options: [1, 2, 3, 4, 5].map((x) => ({ value: x, label: x === 1 ? '1 (owner only)' : String(x) })) })}
          ${sel({ k: 'keys', label: 'Keys', value: cfg.keys, options: ks.map((x) => ({ value: x, label: c.fmtNum(x) })) })}
        </div>
        <p class="wk-small wr-nodes"><span class="wk-muted">Nodes on the ring:</span> <strong>${nodes.join(', ')}</strong></p>`);
    }

    // ---------------------------------------------------------------- drawing: the ring
    function ringSize() {
      const w = box.ring.clientWidth || el.clientWidth || 480;
      return Math.max(240, Math.min(460, Math.floor(w)));
    }
    function geometry(S) {
      const pad = S < 300 ? 22 : 28;
      const rOut = S / 2 - pad;
      const band = S < 300 ? 11 : 14;
      const rIn = rOut - band;
      return { S, cx: S / 2, cy: S / 2, rOut, rIn, kOut: rIn - 5, kIn: rIn - Math.max(16, Math.round(S * 0.1)) };
    }
    const polar = (g, deg, r) => [g.cx + r * Math.sin((deg * Math.PI) / 180), g.cy - r * Math.cos((deg * Math.PI) / 180)];
    function sector(g, r0, r1, a0, a1) {
      if (a1 - a0 >= 359.999) return sector(g, r0, r1, a0, a0 + 180) + sector(g, r0, r1, a0 + 180, a0 + 360);
      const large = a1 - a0 > 180 ? 1 : 0;
      const [x0, y0] = polar(g, a0, r1);
      const [x1, y1] = polar(g, a1, r1);
      const [x2, y2] = polar(g, a1, r0);
      const [x3, y3] = polar(g, a0, r0);
      return `M${r2(x0)} ${r2(y0)}A${r2(r1)} ${r2(r1)} 0 ${large} 1 ${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}A${r2(r0)} ${r2(r0)} 0 ${large} 0 ${r2(x3)} ${r2(y3)}Z`;
    }
    /** Ownership arcs merged by node: [{ a0, a1, node }] in degrees clockwise from the top (a point owns the arc up to it). */
    function arcs(points) {
      if (!points.length) return [];
      if (new Set(points.map((p) => p.node)).size === 1) return [{ a0: 0, a1: 360, node: points[0].node }];
      let list = points;
      if (points.length > 2000) {   // very dense rings are drawn at half-degree resolution
        list = [];
        let j = 0;
        for (let b = 0; b < 720; b++) {
          const at = (b + 0.5) / 2;
          while (j < points.length && points[j].deg < at) j++;
          list.push({ deg: (b + 1) / 2, node: points[j < points.length ? j : 0].node });
        }
      }
      const segs = [];
      for (let i = 0; i < list.length; i++) {
        const a0 = i === 0 ? list[list.length - 1].deg - 360 : list[i - 1].deg;
        const last = segs[segs.length - 1];
        if (last && last.node === list[i].node) last.a1 = list[i].deg;
        else segs.push({ a0, a1: list[i].deg, node: list[i].node });
      }
      if (segs.length > 1 && segs[0].node === segs[segs.length - 1].node) { segs[0].a0 = segs[segs.length - 1].a0; segs.pop(); }
      return segs;
    }
    function ringSvg(S) {
      const g = geometry(S);
      const nodes = snap.nodes;
      const segs = arcs(snap.points);
      const label = `Hash ring with ${nodes.length} node${nodes.length === 1 ? '' : 's'} and ${snap.vnodes} virtual node${snap.vnodes === 1 ? '' : 's'} each. Share of the ring: ${nodes.map((n) => `${n} ${c.fmtPct(snap.shares[n])}`).join(', ')}. ${c.fmtNum(snap.placed)} of ${c.fmtNum(snap.total)} keys placed${movedKeys.size ? '; hollow dots are keys that moved in the last change' : ''}.`;
      const out = [`<svg class="wr-svg wr-ring-svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" role="img" aria-label="${esc(label)}" focusable="false">`];
      out.push(`<defs>${patterns(pre, nodes.map((n) => ({ key: `n${toneOf(n)}`, tone: toneName(n), tex: texName(n) })))}<marker id="${id}-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" class="wr-arrowhead"/></marker></defs>`);
      out.push(`<circle cx="${g.cx}" cy="${g.cy}" r="${r2((g.kIn + g.kOut) / 2)}" class="wr-guide"/>`);
      for (const n of nodes) {
        const d = segs.filter((s) => s.node === n).map((s) => sector(g, g.rIn, g.rOut, s.a0, s.a1)).join('');
        if (d) out.push(`<path d="${d}" fill="url(#${pre}-n${toneOf(n)})" class="wr-arc"/>`);
      }
      if (segs.length > 1 && segs.length <= 600) {
        out.push(`<path class="wr-cut" d="${segs.map((s) => { const [a, b] = polar(g, s.a0, g.rIn); const [x, y] = polar(g, s.a0, g.rOut); return `M${r2(a)} ${r2(b)}L${r2(x)} ${r2(y)}`; }).join('')}"/>`);
      }
      out.push(`<circle cx="${g.cx}" cy="${g.cy}" r="${r2(g.rOut)}" class="wr-edge"/><circle cx="${g.cx}" cy="${g.cy}" r="${r2(g.rIn)}" class="wr-edge"/>`);
      if (snap.points.length <= 400) {
        out.push(`<path class="wr-tick" d="${snap.points.map((p) => { const [a, b] = polar(g, p.deg, g.rOut); const [x, y] = polar(g, p.deg, g.rOut + 5); return `M${r2(a)} ${r2(b)}L${r2(x)} ${r2(y)}`; }).join('')}"/>`);
      }
      if (snap.points.length <= 48) {
        const rl = g.rOut + 14;
        const minGap = ((S < 300 ? 17 : 19) / rl) * (180 / Math.PI);
        let lastDeg = -999;
        let firstDeg = null;
        for (const p of snap.points) {
          if (p.deg - lastDeg < minGap) continue;
          if (firstDeg != null && p.deg + minGap > firstDeg + 360) continue;
          const [x, y] = polar(g, p.deg, rl);
          out.push(`<text class="wr-t wr-t-point" x="${r2(x)}" y="${r2(y + 4)}" text-anchor="middle">${esc(snap.vnodes > 1 ? `${p.node}${p.v}` : p.node)}</text>`);
          lastDeg = p.deg;
          if (firstDeg == null) firstDeg = p.deg;
        }
      }
      out.push(`<path class="wr-zero" d="M${g.cx} ${r2(g.cy - g.rIn + 1)}v${r2(g.rIn - g.kOut + 2)}"/>`);
      out.push('<g data-keys></g><g data-latest></g><g data-centre></g></svg>');
      return out.join('');
    }
    let geo = null;
    function dot(key, h, node) {
      const deg = (h / SPACE) * 360;
      const jitter = c.mix32(h ^ 0x9e3779b9) / SPACE;
      const [x, y] = polar(geo, deg, geo.kIn + (geo.kOut - geo.kIn) * jitter);
      if (movedKeys.has(key)) return `<circle cx="${r2(x)}" cy="${r2(y)}" r="3.1" class="wr-key is-moved wr-s-${toneName(node)}"/>`;
      return `<circle cx="${r2(x)}" cy="${r2(y)}" r="1.9" class="wr-key wr-f-${toneName(node)}"/>`;
    }
    function appendDot(key, h, node) {
      const gk = box.ring.querySelector('[data-keys]');
      if (!gk || !geo) return;
      gk.insertAdjacentHTML('beforeend', dot(key, h, node));
      drawn++;
    }
    function drawRing() {
      const S = ringSize();
      geo = geometry(S);
      box.ring.innerHTML = ringSvg(S);
      const gk = box.ring.querySelector('[data-keys]');
      gk.innerHTML = snap.keys.map((k) => dot(k.key, k.h, k.node)).join('');
      drawn = snap.keys.length;
      drawCentre();
      drawLatest();
      drawLegend();
    }
    function drawCentre() {
      const g = box.ring.querySelector('[data-centre]');
      if (!g || !geo) return;
      const big = geo.S < 300 ? 18 : 22;
      let l1;
      let l2;
      let l3 = '';
      if (result) {
        l1 = `${c.fmtPct(result.actual)} moved`;
        l2 = `${c.fmtNum(result.moved)} of ${c.fmtNum(result.keys)} keys`;
        l3 = result.kind === 'add' ? `after ${result.node} joined` : `after ${result.node} left`;
      } else {
        l1 = `${c.fmtNum(placed)} keys`;
        l2 = placed < total ? `of ${c.fmtNum(total)} placed` : 'all placed';
        if (latest) l3 = `${latest.key} → ${latest.node}`;
      }
      g.innerHTML = `<text class="wr-t wr-t-big" x="${geo.cx}" y="${r2(geo.cy - 4)}" text-anchor="middle" style="font-size:${big}px">${esc(l1)}</text>` +
        `<text class="wr-t wr-t-sub" x="${geo.cx}" y="${r2(geo.cy + 15)}" text-anchor="middle">${esc(l2)}</text>` +
        (l3 ? `<text class="wr-t wr-t-sub" x="${geo.cx}" y="${r2(geo.cy + 31)}" text-anchor="middle">${esc(l3)}</text>` : '');
    }
    function drawLatest() {
      const gEl = box.ring.querySelector('[data-latest]');
      if (!gEl || !geo) return;
      if (!latest || result || !snap.points.length) { gEl.innerHTML = ''; return; }
      const pts = snap.points;
      let lo = 0;
      let hi = pts.length;
      while (lo < hi) { const m = (lo + hi) >>> 1; if (pts[m].h >= latest.h) hi = m; else lo = m + 1; }
      const p = pts[lo === pts.length ? 0 : lo];
      const kd = (latest.h / SPACE) * 360;
      let pd = p.deg;
      if (pd < kd) pd += 360;
      const r = geo.kOut + 1;
      const [x0, y0] = polar(geo, kd, r);
      const [x1, y1] = polar(geo, pd, r);
      const walk = pd - kd > 0.6 ? `<path d="M${r2(x0)} ${r2(y0)}A${r2(r)} ${r2(r)} 0 ${pd - kd > 180 ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}" class="wr-walk" marker-end="url(#${id}-arrow)"/>` : '';
      const [px, py] = polar(geo, pd, geo.rOut + 2.5);
      gEl.innerHTML = `${walk}<circle cx="${r2(x0)}" cy="${r2(y0)}" r="4.8" class="wr-latest wr-f-${toneName(latest.node)}"/><circle cx="${r2(px)}" cy="${r2(py)}" r="3.8" class="wr-owner"/>`;
    }
    function drawLegend() {
      const items = snap.nodes.map((n) => html`<li><svg class="wr-swatch" width="18" height="14" viewBox="0 0 18 14" aria-hidden="true" focusable="false"><rect x=".5" y=".5" width="17" height="13" rx="3" fill="url(#${pre}-n${toneOf(n)})" class="wr-s-${toneName(n)}"/></svg><span><strong>${n}</strong> owns ${c.fmtPct(snap.shares[n])} of the ring<span class="visually-hidden"> (drawn ${TEX_NAME[texName(n)]})</span></span></li>`);
      box.legend.innerHTML = String(html`<ul class="wk-legend wr-legend-list">${items}</ul>
        <ul class="wk-legend wr-legend-keys"><li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><circle cx="6" cy="6" r="2.4" class="wr-f-ink"/></svg>a key${total > DRAW_MAX ? ` (the first ${c.fmtNum(DRAW_MAX)} are drawn)` : ''}</li>${movedKeys.size ? html`<li><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><circle cx="6" cy="6" r="3.6" class="wr-key is-moved wr-s-ink"/></svg>moved in the last change</li>` : html`<li><svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true" focusable="false"><path d="M2 9Q8 1 14 9" class="wr-walk"/></svg>the last key walks clockwise to its owner</li>`}</ul>`);
    }

    // ---------------------------------------------------------------- drawing: numbers
    function drawStats() {
      const hot = snap.placed && snap.imbalance > 1.5;
      const items = [
        { id: 'placed', label: 'Keys placed', value: `${c.fmtNum(placed)} / ${c.fmtNum(total)}`, sub: placed >= total ? 'all of them' : 'Play or Step places more' },
        { id: 'imbalance', label: 'Imbalance', value: snap.placed && snap.imbalance ? snap.imbalance.toFixed(2) : '–', sub: hot ? 'largest ÷ mean: uneven' : 'largest load ÷ mean load', tone: hot ? 'warn' : null, icon: hot ? 'alert' : null },
      ];
      box.stats.innerHTML = String(K.stats(items));
    }
    const panelWidth = (p) => Math.max(200, Math.floor((p.clientWidth || 320) - 34));
    function drawLoads() {
      const head = html`<p class="wk-section-title">Keys per node</p>`;
      if (!snap.placed) { box.loads.innerHTML = String(html`${head}<p class="wk-small wk-muted">No keys yet. Press Step to place one key, or Play to place all ${c.fmtNum(total)}.</p>`); return; }
      const mean = snap.placed / snap.nodes.length;
      const rows = snap.nodes.map((n) => ({ label: n, value: snap.loads[n] || 0, text: `${c.fmtNum(snap.loads[n] || 0)} · ${c.fmtPct((snap.loads[n] || 0) / snap.placed)}`, tone: toneName(n), tex: texName(n) }));
      const copies = Math.min(cfg.replication, snap.nodes.length);
      const rep = latest && latest.replicas && latest.replicas.length > 1 && !result
        ? html`<p class="wk-small wr-rep"><span class="wk-muted">Copies of ${latest.key}:</span> <strong>${latest.replicas.join(', ')}</strong> (the owner, then the next distinct nodes clockwise)</p>`
        : html`<p class="wk-small wk-muted wr-rep">Bars count owners. Each key is stored ${copies === 1 ? 'on its owner only' : `${copies} times: on its owner and the next ${copies - 1} distinct node${copies === 2 ? '' : 's'} clockwise`}.</p>`;
      box.loads.innerHTML = String(html`${head}<div class="wk-chart-box">${raw(hbars({ width: panelWidth(box.loads), rows, marks: [{ value: mean, label: `mean ${c.fmtNum(mean)}`, kind: 'dash' }], label: `Keys per node: ${rows.map((r) => `${r.label} ${r.text}`).join('; ')}; mean ${c.fmtNum(mean)}.` }))}</div>${rep}`);
    }
    function drawCompare() {
      const head = html`<p class="wk-section-title">Keys that move</p>`;
      if (!result) { box.compare.innerHTML = String(html`${head}<p class="wk-small wk-muted">Commit a prediction to ${pending.kind === 'add' ? 'add' : 'remove'} ${pending.node}. The share of keys that moves under consistent, rendezvous and modulo hashing appears here.</p>`); return; }
      const k = result.keys || 1;
      const rows = [
        { label: 'Consistent hashing', value: result.moved / k, text: `${c.fmtPct(result.moved / k)} (${c.fmtNum(result.moved)})`, tone: 'accent', tex: 'solid' },
        { label: 'Rendezvous hashing', value: result.rendezvous / k, text: `${c.fmtPct(result.rendezvous / k)} (${c.fmtNum(result.rendezvous)})`, tone: 'ok', tex: 'hatch' },
        { label: 'Modulo: hash % n', value: result.modulo / k, text: `${c.fmtPct(result.modulo / k)} (${c.fmtNum(result.modulo)})`, tone: 'hot', tex: 'cross' },
      ];
      const n = result.kind === 'add' ? result.nAfter : result.nBefore;
      const marks = [{ value: result.theory, label: `1/${n} = ${c.fmtPct(result.theory)}`, kind: 'dash' }];
      if (result.guess != null) marks.push({ value: result.guess / 100, label: `you: ${result.guess}%`, kind: 'solid' });
      box.compare.innerHTML = String(html`${head}<div class="wk-chart-box">${raw(hbars({ width: panelWidth(box.compare), rows, max: 1, marks, label: `Keys moved when ${result.node} ${result.kind === 'add' ? 'joined' : 'left'}: ${rows.map((r) => `${r.label} ${r.text}`).join('; ')}. The average for consistent hashing is 1/${n}${result.guess != null ? `; your prediction was ${result.guess}%` : ''}.` }))}</div>
        <p class="wk-small wk-muted wr-note">Dashed line: the average share for consistent hashing (1/${n}).${result.guess != null ? ' Solid line: your prediction.' : ''}</p>`);
    }
    function status() {
      if (result) return `${result.node} ${result.kind === 'add' ? 'joined' : 'left'} the ring. Predict another change, or press Replay to start the scenario again.`;
      if (placed >= total) return `All ${c.fmtNum(total)} keys placed.`;
      return `${c.fmtNum(placed)} of ${c.fmtNum(total)} keys placed.`;
    }
    function drawAll() {
      refresh();
      drawRing();
      drawStats();
      drawLoads();
      drawCompare();
      tr.progress(total ? placed / total : 0);
      tr.status(status());
    }
    function drawLive(full) {
      drawCentre();
      tr.progress(total ? placed / total : 0);
      const now = performance.now();
      if (full || now - lastPanels > 160 || placed >= total) {
        lastPanels = now;
        refresh();
        drawLatest();
        drawStats();
        drawLoads();
        tr.status(status());
      } else drawLatest();
    }

    // ---------------------------------------------------------------- events
    const offs = [
      U.on(el, 'click', '[data-preset]', (e, b) => {
        const s = scenarios.find((x) => x.id === b.dataset.preset);
        if (!s) return;
        tr.pause();
        load(s);
        const again = el.querySelector(`[data-preset="${CSS.escape(s.id)}"]`);
        if (again) again.focus();
      }),
      U.on(el, 'change', 'select[data-k]', (e, s) => {
        const k = s.dataset.k;
        if (k === 'change') {
          const i = s.value.indexOf(':');
          pending = { kind: s.value.slice(0, i), node: s.value.slice(i + 1) };
          rearm(predict.state() === 'open');
          if (!result) drawCompare();
          s.focus();
          return;
        }
        tr.pause();
        const v = Number(s.value);
        if (k === 'vnodes') cfg.vnodes = v;
        if (k === 'replication') cfg.replication = v;
        if (k === 'keys') cfg.keys = v;
        rebuild(k === 'vnodes' ? `${c.fmtNum(v)} virtual node${v === 1 ? '' : 's'} per node` : k === 'keys' ? `${c.fmtNum(v)} keys` : `${v} cop${v === 1 ? 'y' : 'ies'} per key`);
        drawSettings();
        const again = box.settings.querySelector(`[data-k="${k}"]`);
        if (again) again.focus();
      }),
    ];
    const widthObs = K.observeWidth(box.ring, () => { if (snap) { drawRing(); drawLoads(); drawCompare(); } });

    load(scn);
    return {
      destroy() {
        tr.destroy();
        if (predict) predict.destroy();
        widthObs.stop();
        cancelAnimationFrame(busyRaf);
        offs.forEach((f) => f());
      },
      _state: () => ({ placed, total, nodes: nodesNow().slice(), pending: Object.assign({}, pending), result: result && Object.assign({}, result) }),
    };
  }

  SD.widgets.register('ring', { title: 'Consistent-hashing ring', label: 'Real algorithm on seeded input', mount });
})(typeof window !== 'undefined' ? window : globalThis);

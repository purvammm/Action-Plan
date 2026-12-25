// SDModels.quorum: leaderless quorum replication, "Simulated" (docs/MODELS.md §7 and §11), mirrored exactly by
// example.sangam.shard.QuorumSimulator in labs/m04-shard-it-yourself/solution (tools/compare-models.mjs replays
// the same seeded schedules in both and compares every read classification and lost write).
//
// The model (integer milliseconds, one key):
// - Home replicas A, B, C, … (n of them) and optional spares S1, S2, … for sloppy quorums. Every node hangs off a
//   backbone with its own one-way latency; a message from x to y takes lat[x] + lat[y] + jitter (jitter is a
//   seeded integer 0…jitter drawn when the message is sent; a node's messages to itself take 0 ms and draw nothing).
// - A message is delivered if its destination is up when it arrives and no partition separates the two nodes when
//   it is sent or when it arrives. Crashed nodes keep their data. Coordinators are home replicas.
// - Write via coordinator x at time t: last-writer-wins stamps it with x's clock (t + skew[x]); version vectors
//   take the merged vector of x's own copy and add one to x's entry. The write goes to every home replica (with
//   sloppy: a home replica that x cannot reach at t is replaced by the next reachable spare, which keeps a hint);
//   it succeeds when W nodes acknowledge within timeoutMs, otherwise it fails (nodes that applied it keep it).
// - Read via x: sent to every home replica; it completes with the first R responses: the newest version under
//   last-writer-wins, or the merged siblings under version vectors. It fails if fewer than R respond within
//   timeoutMs. With readRepair, x keeps collecting responses until every home replica has answered or timeoutMs
//   has passed, then sends the newest version among all of them to every responder whose copy differs.
// - Hinted handoff: every handoffMs each spare sends its hints to their home replicas when it can reach them
//   (resending a hint after timeoutMs without an acknowledgement); the hint is deleted when acknowledged.
// - A read is fresh if it returns the latest write that was acknowledged before the read started, or a later
//   write; stale if it returns something older; failed if it gets fewer than R responses. Under last-writer-wins
//   an acknowledged write is lost when an earlier-issued write (applied somewhere) carries a later timestamp.
(function (root) {
  'use strict';

  const HOME = 'ABCDEFG'.split('');
  const PARAMS = [
    { key: 'n', type: 'int', default: 3, min: 1, max: 7, help: 'home replicas (A, B, C, …)' },
    { key: 'r', type: 'int', default: 2, min: 1, max: 7, help: 'responses a read waits for' },
    { key: 'w', type: 'int', default: 2, min: 1, max: 7, help: 'acknowledgements a write waits for' },
    { key: 'latency', type: 'numbers', default: [5, 10, 40], help: 'one-way latency of each home replica to the backbone (ms); missing entries are 10' },
    { key: 'jitter', type: 'int', default: 5, min: 0, max: 1000, help: 'extra random delay per message, 0 … jitter ms' },
    { key: 'skew', type: 'numbers', default: [], help: 'clock offset of each home replica (ms), for example 0,0,-80' },
    { key: 'mode', type: 'enum', default: 'lww', options: ['lww', 'vv'], help: 'conflict handling: last-writer-wins timestamps or version vectors (siblings)' },
    { key: 'sloppy', type: 'bool', default: false, help: 'sloppy quorum: writes go to spares when a home replica is unreachable (hinted handoff)' },
    { key: 'spares', type: 'int', default: 1, min: 0, max: 3, help: 'spare nodes for sloppy quorums (S1, S2, S3)' },
    { key: 'spareLatency', type: 'int', default: 5, min: 0, max: 1000, help: 'one-way latency of each spare (ms)' },
    { key: 'readRepair', type: 'bool', default: false, help: 'after a read, send the newest version to responders that returned an older one' },
    { key: 'timeoutMs', type: 'int', default: 200, min: 1, max: 60000, help: 'how long a coordinator waits for W acknowledgements or R responses' },
    { key: 'handoffMs', type: 'int', default: 100, min: 10, max: 60000, help: 'how often spares try to hand hints back' },
    { key: 'crash', type: 'list', default: [], help: 'crashes: "C@1000-3000" (node C is down from 1 s to 3 s); spares are S1, S2, S3' },
    { key: 'partition', type: 'list', default: [], help: 'partitions: "C@2000-4000" or "B+C@2000-4000" cuts those nodes off from the rest' },
    { key: 'ops', type: 'list', default: [], help: 'an explicit schedule: "w:A@0, r:B@40" (write via A at 0 ms, read via B at 40 ms); empty = seeded' },
    { key: 'count', type: 'int', default: 12, min: 1, max: 10000, help: 'operations in the seeded schedule' },
    { key: 'writeShare', type: 'number', default: 0.5, min: 0, max: 1, help: 'share of writes in the seeded schedule' },
    { key: 'gapMs', type: 'int', default: 60, min: 1, max: 60000, help: 'mean gap between seeded operations (ms)' },
    { key: 'settleMs', type: 'int', default: 1000, min: 0, max: 600000, help: 'time after the last operation for hints and repairs to finish' },
    { key: 'key', type: 'string', default: 'cart:u_kavya', help: 'the key (shown in the log only)' },
    { key: 'seed', type: 'int', default: 5, help: 'random seed (schedule, then message jitter)' },
    { key: 'logLimit', type: 'int', default: 400, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];

  function core() { return root.SDModels.core; }

  // ---------------------------------------------------------------- schedule
  /**
   * The seeded schedule (identical in Java): t starts at 0; for each op, t += 1 + floor(rand() × 2 × gapMs), then
   * type = rand() < writeShare ? write : read, then via = floor(rand() × n). Ids are 1, 2, 3, … in time order.
   */
  function schedule(seed, { n = 3, count = 12, writeShare = 0.5, gapMs = 60 } = {}, rand) {
    const r = rand || core().rng(seed);
    const ops = [];
    let t = 0;
    for (let i = 0; i < count; i++) {
      t += 1 + Math.floor(r() * 2 * gapMs);
      const type = r() < writeShare ? 'write' : 'read';
      const via = Math.floor(r() * n);
      ops.push({ id: i + 1, t, type, via });
    }
    return ops;
  }

  function parseOps(list, names, warnings) {
    const ops = [];
    for (const raw of list) {
      const m = /^\s*(w|r|write|read)\s*:\s*([A-G])\s*@\s*(\d+)\s*$/i.exec(String(raw));
      if (!m) { warnings.push(`quorum: operation "${raw}" is not in the form w:A@0 or r:B@40 (ignored)`); continue; }
      const via = names.indexOf(m[2].toUpperCase());
      if (via < 0) { warnings.push(`quorum: operation "${raw}" names ${m[2]}, which is not a home replica (ignored)`); continue; }
      ops.push({ t: Number(m[3]), type: m[1].toLowerCase().startsWith('w') ? 'write' : 'read', via });
    }
    ops.sort((a, b) => a.t - b.t);   // stable: equal times keep their written order
    return ops.map((o, i) => ({ id: i + 1, ...o }));
  }

  function parseWindows(list, names, kind, warnings) {
    const out = [];
    for (const raw of list) {
      const m = /^\s*([A-GS1-3+\s]+?)\s*@\s*(\d+)\s*-\s*(\d+)\s*$/i.exec(String(raw));
      if (!m) { warnings.push(`quorum: ${kind} "${raw}" is not in the form C@1000-3000 (ignored)`); continue; }
      const nodes = m[1].split('+').map((x) => x.trim().toUpperCase()).map((x) => names.indexOf(x));
      if (nodes.some((i) => i < 0)) { warnings.push(`quorum: ${kind} "${raw}" names an unknown node (ignored)`); continue; }
      out.push({ nodes, from: Number(m[2]), to: Number(m[3]) });
    }
    return out;
  }

  // ---------------------------------------------------------------- versions
  const lwwNewer = (a, b) => (b == null ? a != null : a != null && (a.ts > b.ts || (a.ts === b.ts && a.writeId > b.writeId)));

  /** Version-vector comparison: 'equal', 'before' (a happened before b), 'after' or 'concurrent'. */
  function vvCompare(a, b) {
    let less = false, more = false;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const x = a[k] || 0, y = b[k] || 0;
      if (x < y) less = true;
      if (x > y) more = true;
    }
    if (less && more) return 'concurrent';
    if (less) return 'before';
    if (more) return 'after';
    return 'equal';
  }
  const vvMerge = (list) => { const out = {}; for (const v of list) for (const k of Object.keys(v.vv)) out[k] = Math.max(out[k] || 0, v.vv[k]); return out; };
  const vvText = (vv) => `{${Object.keys(vv).sort().map((k) => `${k}:${vv[k]}`).join(' ')}}`;
  const copy = (v) => (v.vv ? { writeId: v.writeId, vv: { ...v.vv } } : { writeId: v.writeId, ts: v.ts });

  /** Adds incoming sibling versions to a sibling list; returns true when the list changed. */
  function vvApply(list, incoming) {
    let changed = false;
    for (const v of incoming) {
      if (list.some((s) => s.writeId === v.writeId)) continue;
      if (list.some((s) => vvCompare(s.vv, v.vv) === 'after' || vvCompare(s.vv, v.vv) === 'equal')) continue;
      for (let i = list.length - 1; i >= 0; i--) if (vvCompare(v.vv, list[i].vv) === 'after') list.splice(i, 1);
      list.push({ writeId: v.writeId, vv: { ...v.vv } });
      changed = true;
    }
    return changed;
  }

  // ---------------------------------------------------------------- state
  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'quorum');
    if (cfg.r > cfg.n) { warnings.push(`quorum: r ${cfg.r} is more than n ${cfg.n}; using ${cfg.n}`); cfg.r = cfg.n; }
    if (cfg.w > cfg.n) { warnings.push(`quorum: w ${cfg.w} is more than n ${cfg.n}; using ${cfg.n}`); cfg.w = cfg.n; }
    const spares = cfg.sloppy ? cfg.spares : 0;
    const names = [...HOME.slice(0, cfg.n), ...Array.from({ length: spares }, (_, i) => `S${i + 1}`)];
    const lat = names.map((_, i) => (i < cfg.n ? Math.round(cfg.latency[i] != null ? cfg.latency[i] : 10) : cfg.spareLatency));
    const skew = names.map((_, i) => (i < cfg.n && cfg.skew[i] != null ? Math.round(cfg.skew[i]) : 0));
    const rand = c.rng(cfg.seed);
    const ops = cfg.ops.length ? parseOps(cfg.ops, names, warnings) : schedule(cfg.seed, cfg, rand);
    const state = {
      model: 'quorum', config: cfg, warnings, names, lat, skew, rand, n: cfg.n, spares,
      crashes: parseWindows(cfg.crash, names, 'crash', warnings),
      partitions: parseWindows(cfg.partition, names, 'partition', warnings),
      nodes: names.map((name, i) => ({ i, name, spare: i >= cfg.n, lww: null, vv: [], hints: [] })),
      ops: ops.map((o) => ({ ...o, status: 'pending', acks: [], responses: [], doneAt: null })),
      q: c.queue(), t: 0, done: false, log: [], logCount: 0, hintSeq: 0,
      endMs: (ops.length ? ops[ops.length - 1].t : 0) + cfg.timeoutMs + cfg.settleMs,
    };
    for (const op of state.ops) state.q.push(op.t, { type: 'op', op: op.id });
    if (spares > 0) state.q.push(cfg.handoffMs, { type: 'handoff' });
    return state;
  }

  const up = (state, node, t) => !state.crashes.some((w) => w.nodes.includes(node) && w.from <= t && t < w.to);
  function connected(state, a, b, t) {
    for (const p of state.partitions) if (p.from <= t && t < p.to && p.nodes.includes(a) !== p.nodes.includes(b)) return false;
    return true;
  }
  const reachable = (state, from, to, t) => up(state, to, t) && connected(state, from, to, t);

  function send(state, t, from, to, msg) {
    if (!up(state, from, t)) return;
    let d = 0;
    if (from !== to) d = state.lat[from] + state.lat[to] + Math.floor(state.rand() * (state.config.jitter + 1));
    state.q.push(t + d, { type: 'msg', from, to, sentAt: t, ...msg });
  }

  function say(state, t, kind, text, extra) {
    const ev = Object.assign({ t, kind, text }, extra || {});
    state.log.push(ev);
    state.logCount++;
    const lim = state.config.logLimit;
    if (state.log.length > lim * 2) state.log.splice(0, state.log.length - lim);
    return ev;
  }
  const opOf = (state, id) => state.ops[id - 1];
  const N = (state, i) => state.names[i];

  // A node's current versions, as the list a response or repair carries.
  function versionsOf(state, node) {
    const x = state.nodes[node];
    return state.config.mode === 'lww' ? (x.lww ? [copy(x.lww)] : []) : x.vv.map(copy);
  }
  function apply(state, node, versions) {
    const x = state.nodes[node];
    if (state.config.mode === 'lww') {
      let changed = false;
      for (const v of versions) if (lwwNewer(v, x.lww)) { x.lww = copy(v); changed = true; }
      return changed;
    }
    return vvApply(x.vv, versions);
  }
  const ids = (versions) => versions.map((v) => v.writeId).sort((a, b) => a - b);
  const describe = (state, versions) => (versions.length ? versions.map((v) => (state.config.mode === 'lww' ? `w${v.writeId} (ts ${v.ts})` : `w${v.writeId} ${vvText(v.vv)}`)).join(' and ') : 'nothing');

  // ---------------------------------------------------------------- events
  function startOp(state, op, t) {
    const cfg = state.config;
    const x = op.via;
    if (!up(state, x, t)) {
      op.status = 'failed'; op.doneAt = t; op.reason = 'coordinator down';
      if (op.type === 'read') op.class = 'failed';
      return say(state, t, 'op', `${label(op)} via ${N(state, x)} failed at once: ${N(state, x)} is down.`, { op: op.id });
    }
    if (op.type === 'write') {
      let version;
      if (cfg.mode === 'lww') { op.ts = t + state.skew[x]; version = { writeId: op.id, ts: op.ts }; }
      else {
        const vv = vvMerge(state.nodes[x].vv);
        vv[N(state, x)] = (vv[N(state, x)] || 0) + 1;
        op.vv = vv;
        version = { writeId: op.id, vv };
      }
      op.version = version;
      op.applied = 0;
      const targets = [];
      const usedSpares = [];
      for (let h = 0; h < state.n; h++) {
        if (!cfg.sloppy || reachable(state, x, h, t)) { targets.push({ to: h, hintFor: null }); continue; }
        let spare = -1;
        for (let s = state.n; s < state.names.length; s++) if (!usedSpares.includes(s) && reachable(state, x, s, t)) { spare = s; break; }
        if (spare >= 0) { usedSpares.push(spare); targets.push({ to: spare, hintFor: h }); }
      }
      for (const tg of targets) send(state, t, x, tg.to, { kind: 'write', op: op.id, hintFor: tg.hintFor, versions: [version] });
      state.q.push(t + cfg.timeoutMs, { type: 'timeout', op: op.id });
      const stamp = cfg.mode === 'lww' ? `timestamp ${op.ts}${state.skew[x] ? ` (${N(state, x)}'s clock is ${state.skew[x] > 0 ? '+' : ''}${state.skew[x]} ms off)` : ''}` : `version vector ${vvText(op.vv)}`;
      const hinted = targets.filter((tg) => tg.hintFor != null);
      return say(state, t, 'op', `${label(op)} via ${N(state, x)} at ${t} ms with ${stamp}: sent to ${targets.map((tg) => N(state, tg.to)).join(', ') || 'no node'}${hinted.length ? ` (${hinted.map((tg) => `${N(state, tg.to)} holds a hint for ${N(state, tg.hintFor)}`).join('; ')})` : ''}; it needs ${cfg.w} acknowledgement${cfg.w === 1 ? '' : 's'}.`, { op: op.id });
    }
    for (let h = 0; h < state.n; h++) send(state, t, x, h, { kind: 'read', op: op.id });
    state.q.push(t + cfg.timeoutMs, { type: 'timeout', op: op.id });
    return say(state, t, 'op', `${label(op)} via ${N(state, x)} at ${t} ms: asks ${state.names.slice(0, state.n).join(', ')} and waits for ${cfg.r} response${cfg.r === 1 ? '' : 's'}.`, { op: op.id });
  }
  const label = (op) => `${op.type === 'write' ? 'Write' : 'Read'} ${op.id}`;

  function expectedFor(state, read) {
    let best = 0;
    for (const o of state.ops) if (o.type === 'write' && o.status === 'ok' && o.doneAt <= read.t && o.id > best) best = o.id;
    return best;
  }

  function completeRead(state, op, t) {
    const cfg = state.config;
    const resp = op.responses.slice(0, cfg.r);
    let result = [];
    if (cfg.mode === 'lww') {
      let best = null;
      for (const r of resp) for (const v of r.versions) if (lwwNewer(v, best)) best = v;
      result = best ? [copy(best)] : [];
    } else {
      for (const r of resp) vvApply(result, r.versions);
    }
    op.status = 'ok'; op.doneAt = t; op.latency = t - op.t;
    op.result = ids(result);
    op.expected = expectedFor(state, op);
    const newest = op.result.length ? Math.max(...op.result) : 0;
    op.class = newest >= op.expected ? 'fresh' : 'stale';
    op.conflict = op.result.length > 1;
    op.repaired = [];
    const who = resp.map((r) => `${N(state, r.from)}: ${describe(state, r.versions)}`).join('; ');
    const expect = op.expected ? `the latest acknowledged write before it started was w${op.expected}` : 'no write had been acknowledged before it started';
    const verdict = op.class === 'fresh' ? 'fresh' : 'STALE';
    const ev = say(state, t, 'read', `${label(op)} completed at ${t} ms (${op.latency} ms) with ${who}; it returns ${op.result.length ? op.result.map((i) => `w${i}`).join(' and ') : 'nothing'}${op.conflict ? ' (siblings the client must merge)' : ''}: ${verdict}, because ${expect}.`, { op: op.id, class: op.class });
    if (cfg.readRepair && op.responses.length === state.n) repairRead(state, op, t);
    return ev;
  }

  // Read repair: the newest version among every response collected, sent to each responder whose copy differs.
  function repairRead(state, op, t) {
    op.repairDone = true;
    let merged = [];
    if (state.config.mode === 'lww') {
      let best = null;
      for (const r of op.responses) for (const v of r.versions) if (lwwNewer(v, best)) best = v;
      merged = best ? [copy(best)] : [];
    } else for (const r of op.responses) vvApply(merged, r.versions);
    const want = ids(merged).join(',');
    for (const r of op.responses) {
      if (ids(r.versions).join(',') === want) continue;
      op.repaired.push(r.from);
      send(state, t, op.via, r.from, { kind: 'repair', op: op.id, versions: merged.map(copy) });
    }
    if (!op.repaired.length) return null;
    // The coordinator may itself have answered with the older copy: it repairs that copy rather than "sending" to itself.
    const via = N(state, op.via);
    const what = merged.map((v) => `w${v.writeId}`).join(' and ');
    const others = op.repaired.filter((i) => i !== op.via).map((i) => N(state, i));
    const parts = [];
    if (op.repaired.includes(op.via)) parts.push(`${via} repairs its own copy to ${what}`);
    if (others.length) parts.push(`${parts.length ? 'and sends' : `${via} sends`} ${what} to ${others.join(', ')}`);
    return say(state, t, 'repair', `Read repair for read ${op.id}: ${op.responses.length} response${op.responses.length === 1 ? '' : 's'} collected; ${parts.join(' ')}.`, { op: op.id });
  }

  function handle(state, ev) {
    const cfg = state.config;
    const t = ev.t;
    const it = ev.item;
    state.t = t;
    if (it.type === 'op') return startOp(state, opOf(state, it.op), t);
    if (it.type === 'timeout') {
      const op = opOf(state, it.op);
      if (op.status === 'ok' && op.type === 'read' && cfg.readRepair && !op.repairDone) return repairRead(state, op, t);
      if (op.status !== 'pending') return null;
      op.status = 'failed'; op.doneAt = t; op.reason = 'time-out';
      if (op.type === 'read') op.class = 'failed';
      const got = op.type === 'write' ? `${op.acks.length} of ${cfg.w} acknowledgements` : `${op.responses.length} of ${cfg.r} responses`;
      return say(state, t, 'op', `${label(op)} failed at ${t} ms: only ${got} within ${cfg.timeoutMs} ms${op.type === 'write' && op.applied ? `, but ${op.applied} node${op.applied === 1 ? '' : 's'} already applied it and keep it` : ''}.`, { op: op.id });
    }
    if (it.type === 'handoff') {
      const sent = [];
      for (let s = state.n; s < state.names.length; s++) {
        if (!up(state, s, t)) continue;
        for (const h of state.nodes[s].hints) {
          if (h.sentAt != null && t - h.sentAt < cfg.timeoutMs) continue;
          if (!reachable(state, s, h.for, t)) continue;
          h.sentAt = t;
          send(state, t, s, h.for, { kind: 'hint', hint: h.id, versions: [copy(h.version)] });
          sent.push(`${N(state, s)} → ${N(state, h.for)} (w${h.version.writeId})`);
        }
      }
      if (t + cfg.handoffMs <= state.endMs) state.q.push(t + cfg.handoffMs, { type: 'handoff' });
      return sent.length ? say(state, t, 'handoff', `Hinted handoff at ${t} ms: ${sent.join(', ')}.`) : null;
    }
    // Messages
    const deliverable = up(state, it.to, t) && connected(state, it.from, it.to, it.sentAt) && connected(state, it.from, it.to, t);
    if (!deliverable) {
      if (it.kind === 'write' || it.kind === 'read') return say(state, t, 'drop', `${it.kind === 'write' ? 'Write' : 'Read'} ${it.op}: the message from ${N(state, it.from)} to ${N(state, it.to)} was lost (${up(state, it.to, t) ? 'partition' : `${N(state, it.to)} is down`}).`, { op: it.op });
      return null;
    }
    const node = state.nodes[it.to];
    switch (it.kind) {
      case 'write': {
        const op = opOf(state, it.op);
        if (it.hintFor != null) {
          node.hints.push({ id: ++state.hintSeq, for: it.hintFor, version: copy(it.versions[0]), sentAt: null });
        } else apply(state, it.to, it.versions);
        op.applied++;
        send(state, t, it.to, it.from, { kind: 'ack', op: it.op });
        return null;
      }
      case 'ack': {
        const op = opOf(state, it.op);
        if (op.status !== 'pending' || op.acks.includes(it.from)) return null;
        op.acks.push(it.from);
        if (op.acks.length < cfg.w) return null;
        op.status = 'ok'; op.doneAt = t; op.latency = t - op.t;
        return say(state, t, 'write', `${label(op)} acknowledged at ${t} ms (${op.latency} ms) by ${op.acks.map((i) => N(state, i)).join(', ')}.`, { op: op.id });
      }
      case 'read': {
        send(state, t, it.to, it.from, { kind: 'resp', op: it.op, versions: versionsOf(state, it.to) });
        return null;
      }
      case 'resp': {
        const op = opOf(state, it.op);
        if (op.status === 'failed' || op.repairDone) return null;
        if (op.status === 'ok') {
          if (!cfg.readRepair) return null;
          op.responses.push({ from: it.from, versions: it.versions });
          return op.responses.length === state.n ? repairRead(state, op, t) : null;
        }
        op.responses.push({ from: it.from, versions: it.versions });
        if (op.responses.length < cfg.r) return null;
        return completeRead(state, op, t);
      }
      case 'repair': {
        return apply(state, it.to, it.versions) ? say(state, t, 'repair', `Read repair: ${N(state, it.to)} now holds ${describe(state, versionsOf(state, it.to))}.`) : null;
      }
      case 'hint': {
        const changed = apply(state, it.to, it.versions);
        send(state, t, it.to, it.from, { kind: 'hintAck', hint: it.hint });
        return say(state, t, 'handoff', `${N(state, it.to)} received the hinted write w${it.versions[0].writeId} from ${N(state, it.from)}${changed ? '' : ' (it already had something newer)'}.`);
      }
      case 'hintAck': {
        const i = node.hints.findIndex((h) => h.id === it.hint);
        if (i >= 0) node.hints.splice(i, 1);
        return null;
      }
      default: return null;
    }
  }

  // Lost updates under last-writer-wins: acknowledged writes beaten by an earlier-issued write with a later timestamp.
  function findLost(state) {
    if (state.config.mode !== 'lww') return [];
    const writes = state.ops.filter((o) => o.type === 'write' && o.ts != null);
    const lost = [];
    for (const w of writes) {
      if (w.status !== 'ok') continue;
      const beater = writes.find((x) => x.id < w.id && x.applied > 0 && x.ts > w.ts);
      if (beater) { w.lost = true; w.lostTo = beater.id; lost.push(w.id); }
    }
    return lost;
  }

  function finish(state) {
    if (state.done) return null;
    state.done = true;
    const lost = findLost(state);
    state.lost = lost;
    if (!lost.length) return null;
    const parts = lost.map((id) => { const w = opOf(state, id); const b = opOf(state, w.lostTo); return `write ${id} (timestamp ${w.ts}) loses to the earlier write ${b.id} (timestamp ${b.ts})`; });
    return say(state, state.t, 'lost', `Lost update${lost.length === 1 ? '' : 's'} under last-writer-wins: ${parts.join('; ')}. The clients were told these writes succeeded.`);
  }

  /** Processes events until one produces a sentence; returns that event (null at the end). */
  function step(state) {
    for (;;) {
      if (state.done) return null;
      const next = state.q.pop();
      if (!next) return finish(state);
      const ev = handle(state, next);
      if (ev) return ev;
    }
  }

  function run(state, untilMs) {
    const out = [];
    while (!state.done) {
      const next = state.q.peek();
      if (!next) { const f = finish(state); if (f) out.push(f); break; }
      if (untilMs != null && next.t > untilMs) { state.t = Math.max(state.t, untilMs); break; }
      const ev = handle(state, state.q.pop());
      if (ev) out.push(ev);
    }
    return out;
  }

  function snapshot(state) {
    const cfg = state.config;
    const reads = state.ops.filter((o) => o.type === 'read');
    const writes = state.ops.filter((o) => o.type === 'write');
    return {
      model: 'quorum', t: state.t, done: state.done, mode: cfg.mode, n: cfg.n, r: cfg.r, w: cfg.w, overlap: cfg.r + cfg.w > cfg.n,
      nodes: state.nodes.map((x) => ({
        name: x.name, spare: x.spare, up: up(state, x.i, state.t), latency: state.lat[x.i], skew: state.skew[x.i],
        versions: ids(versionsOf(state, x.i)), ts: x.lww ? x.lww.ts : null, hints: x.hints.map((h) => ({ for: state.names[h.for], write: h.version.writeId })),
      })),
      ops: state.ops.map((o) => ({
        id: o.id, t: o.t, type: o.type, via: state.names[o.via], status: o.status, latency: o.latency == null ? null : o.latency,
        ts: o.ts == null ? null : o.ts, vv: o.vv ? vvText(o.vv) : null, acks: o.acks.map((i) => state.names[i]),
        result: o.result || null, expected: o.expected == null ? null : o.expected, class: o.class || null,
        conflict: !!o.conflict, repaired: (o.repaired || []).map((i) => state.names[i]), lost: !!o.lost,
      })),
      reads: { total: reads.length, fresh: reads.filter((o) => o.class === 'fresh').length, stale: reads.filter((o) => o.class === 'stale').length,
        failed: reads.filter((o) => o.class === 'failed').length, conflicts: reads.filter((o) => o.conflict).length },
      writes: { total: writes.length, ok: writes.filter((o) => o.status === 'ok').length, failed: writes.filter((o) => o.status === 'failed').length,
        lost: writes.filter((o) => o.lost).length },
      log: state.log.slice(-60).map((e) => e.text),
    };
  }

  /** Runs a whole config: { reads: { [id]: class }, lost: [ids], writes: { [id]: status } } plus the snapshot. */
  function simulate(config) {
    const s = create(config);
    run(s);
    const snap = snapshot(s);
    const reads = {}, writes = {};
    for (const o of snap.ops) { if (o.type === 'read') reads[o.id] = o.class; else writes[o.id] = o.status; }
    return { reads, writes, lost: snap.ops.filter((o) => o.lost).map((o) => o.id), snapshot: snap, warnings: s.warnings };
  }

  /** What the settings guarantee, in words (for the learner's prediction). */
  function analyse(config) {
    const { config: cfg } = core().config(PARAMS, config, 'quorum');
    const notes = [];
    const overlap = cfg.r + cfg.w > cfg.n;
    notes.push(overlap
      ? `R + W = ${cfg.r + cfg.w} > N = ${cfg.n}: every read quorum overlaps every write quorum, so a read that starts after a write is acknowledged reaches at least one replica that has it.`
      : `R + W = ${cfg.r + cfg.w} ≤ N = ${cfg.n}: a read quorum can miss every replica that has the latest write, so reads can be stale.`);
    if (cfg.sloppy) notes.push('Sloppy quorum: during failures a write can be acknowledged by spares that reads do not ask, so even R + W > N can return stale data until hinted handoff finishes.');
    const skews = (cfg.skew || []).slice(0, cfg.n).map((x) => Number(x) || 0);
    const spread = skews.length ? Math.max(0, ...skews) - Math.min(0, ...skews) : 0;
    if (cfg.mode === 'lww' && spread > 0) notes.push(`Last-writer-wins with clocks up to ${spread} ms apart: a write made within ${spread} ms after another, through a coordinator whose clock is behind, gets an older timestamp and is lost.`);
    if (cfg.mode === 'vv') notes.push('Version vectors keep concurrent writes as siblings, so nothing is lost silently, but readers may get two values to merge.');
    if (cfg.w < cfg.n && !cfg.readRepair) notes.push(`W = ${cfg.w} < N = ${cfg.n} and no read repair: slow or missed replicas stay behind until a later write reaches them.`);
    notes.push('Even with R + W > N, this is not linearizability: a read concurrent with a write can see it while a later read does not, and sloppy quorums or failed partial writes break the overlap.');
    return { overlap, canBeStale: !overlap || cfg.sloppy || (cfg.mode === 'lww' && spread > 0) || (cfg.crash || []).length > 0 || (cfg.partition || []).length > 0, notes };
  }

  const api = { version: 1, params: PARAMS, schedule, vvCompare, create, step, run, snapshot, simulate, analyse };
  root.SDModels = Object.assign(root.SDModels || {}, { quorum: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

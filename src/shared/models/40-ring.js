// SDModels.ring: consistent hashing with virtual nodes, "Real algorithm" (docs/MODELS.md §6 and §11),
// mirrored exactly by example.sangam.shard.ConsistentHashRing, ModuloRouter and RendezvousRouter in
// labs/m04-shard-it-yourself/solution (tools/compare-models.mjs checks them on the same seeded keys).
//
// The algorithm: every node puts `vnodes` points on a ring of 2^32 positions at position(nodeId + "#" + i). A key
// sits at position(key) and belongs to the first point clockwise (the first point whose position is ≥ the key's;
// past the top it wraps to the lowest point). Replicas are the next distinct nodes clockwise. If two points
// land on the same position, the node whose id sorts first keeps it (both implementations do the same).
// position(s) = mix32(hash32(s)): FNV-1a followed by the MurmurHash3 finaliser. Raw FNV-1a puts "A#0" … "A#7"
// within a few degrees of each other (strings that differ only in the last character hash close together), so
// virtual nodes would not even out the load; the finaliser spreads them (measured: 4 nodes × 50 vnodes give an
// imbalance of 1.5 with raw FNV-1a and 1.07 with the finaliser on 20,000 keys).
(function (root) {
  'use strict';

  const SPACE = 4294967296;   // 2^32 positions
  const PARAMS = [
    { key: 'nodes', type: 'list', default: ['A', 'B', 'C', 'D'], help: 'node ids, comma-separated' },
    { key: 'vnodes', type: 'int', default: 8, min: 1, max: 1000, help: 'virtual nodes (points) per node' },
    { key: 'replication', type: 'int', default: 3, min: 1, max: 9, help: 'replicas per key (the owner plus the next distinct nodes clockwise)' },
    { key: 'keys', type: 'int', default: 1000, min: 1, max: 200000, help: 'number of keys placed on the ring' },
    { key: 'keySeed', type: 'int', default: 42, help: 'seed of the generated keys (user:<number>)' },
    { key: 'add', type: 'string', default: '', help: 'a node to add when the widget first runs (shows moved keys)' },
    { key: 'remove', type: 'string', default: '', help: 'a node to remove when the widget first runs' },
    { key: 'logLimit', type: 'int', default: 300, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];

  function core() { return root.SDModels.core; }

  /** Ring position of a node point or a key: mix32(hash32(s)), an unsigned 32-bit integer. */
  function position(s) { const c = core(); return c.mix32(c.hash32(s)); }

  // ---------------------------------------------------------------- the ring
  /** build(nodes, vnodes) → { nodes, vnodes, points: [{ h, node, v }] sorted by position, collisions resolved }. */
  function build(nodes, vnodes) {
    const ids = [...new Set((nodes || []).map(String))];
    const byPos = new Map();
    for (const node of ids) {
      for (let v = 0; v < vnodes; v++) {
        const h = position(`${node}#${v}`);
        const prev = byPos.get(h);
        if (!prev || node < prev.node) byPos.set(h, { h, node, v });
      }
    }
    const points = [...byPos.values()].sort((a, b) => a.h - b.h);
    return { nodes: ids, vnodes, points };
  }

  /** Index of the point that owns hash position h: the first point with position ≥ h, wrapping to 0. */
  function pointIndex(ring, h) {
    const pts = ring.points;
    let lo = 0, hi = pts.length;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (pts[mid].h >= h) hi = mid; else lo = mid + 1; }
    return lo === pts.length ? 0 : lo;
  }

  /** The node that owns a key (null on an empty ring). */
  function owner(ring, key) {
    if (!ring.points.length) return null;
    return ring.points[pointIndex(ring, position(key))].node;
  }

  /** The owner and the next distinct nodes clockwise: n nodes, or all nodes when there are fewer. */
  function replicas(ring, key, n) {
    const pts = ring.points;
    if (!pts.length) return [];
    const want = Math.min(n, ring.nodes.length);
    const out = [];
    const start = pointIndex(ring, position(key));
    for (let k = 0; k < pts.length && out.length < want; k++) {
      const node = pts[(start + k) % pts.length].node;
      if (!out.includes(node)) out.push(node);
    }
    return out;
  }

  /** Hash space owned by each node, in positions (integers that add up to 2^32). */
  function arcs(ring) {
    const out = {};
    for (const node of ring.nodes) out[node] = 0;
    const pts = ring.points;
    for (let i = 0; i < pts.length; i++) {
      const len = i === 0 ? pts[0].h + SPACE - pts[pts.length - 1].h : pts[i].h - pts[i - 1].h;
      out[pts[i].node] += len;
    }
    return out;
  }

  /** Share of the hash space per node (0–1). */
  function shares(ring) {
    const a = arcs(ring);
    const out = {};
    for (const k of Object.keys(a)) out[k] = a[k] / SPACE;
    return out;
  }

  // ---------------------------------------------------------------- the alternatives
  /** Modulo hashing: nodes[hash32(key) % n]. */
  function modulo(nodes, key) { return nodes.length ? nodes[core().hash32(key) % nodes.length] : null; }

  /** Rendezvous (highest random weight) hashing: the node with the highest hash32(nodeId + ":" + key); ties go to the smaller id. */
  function rendezvous(nodes, key) {
    const c = core();
    let best = null, bestScore = -1;
    for (const node of nodes) {
      const score = c.hash32(`${node}:${key}`);
      if (score > bestScore || (score === bestScore && node < best)) { best = node; bestScore = score; }
    }
    return best;
  }

  // ---------------------------------------------------------------- measuring
  /** The seeded keys the widget and the Java ModelDump use: user:<floor(rand() × 10,000,000)>. */
  function keys(seed, count) {
    const r = core().rng(seed);
    const out = [];
    for (let i = 0; i < count; i++) out.push(`user:${Math.floor(r() * 10000000)}`);
    return out;
  }

  /** Keys per node for a router function (key → node). */
  function loads(nodes, keyList, route) {
    const out = {};
    for (const n of nodes) out[n] = 0;
    for (const k of keyList) { const n = route(k); if (n != null) out[n] = (out[n] || 0) + 1; }
    return out;
  }

  /** Imbalance: the largest load ÷ the mean load (1 = perfectly even). */
  function imbalance(load) {
    const v = Object.values(load);
    if (!v.length) return null;
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return mean ? Math.max(...v) / mean : null;
  }

  /** Keys whose node differs between two routers: [{ key, from, to }]. */
  function moved(keyList, before, after) {
    const out = [];
    for (const k of keyList) { const a = before(k), b = after(k); if (a !== b) out.push({ key: k, from: a, to: b }); }
    return out;
  }

  /**
   * compare({ nodes, vnodes, keys | keySeed + count, add?, remove? }) → for ring, modulo and rendezvous:
   * { loads, imbalance, moved (count), movedShare } before and after the change. The ring also gives arcs and shares.
   */
  function compare(opts) {
    const nodes = (opts.nodes || []).map(String);
    const keyList = opts.keys || keys(opts.keySeed == null ? 42 : opts.keySeed, opts.count || 1000);
    let next = nodes.slice();
    if (opts.add) next = [...next, String(opts.add)];
    if (opts.remove) next = next.filter((n) => n !== String(opts.remove));
    const r1 = build(nodes, opts.vnodes || 1), r2 = build(next, opts.vnodes || 1);
    const routers = {
      ring: [(k) => owner(r1, k), (k) => owner(r2, k)],
      modulo: [(k) => modulo(nodes, k), (k) => modulo(next, k)],
      rendezvous: [(k) => rendezvous(nodes, k), (k) => rendezvous(next, k)],
    };
    const out = { nodes, next, keys: keyList.length };
    for (const [name, [a, b]] of Object.entries(routers)) {
      const la = loads(nodes, keyList, a), lb = loads(next, keyList, b);
      const mv = moved(keyList, a, b).length;
      out[name] = { before: la, after: lb, imbalanceBefore: imbalance(la), imbalanceAfter: imbalance(lb), moved: mv, movedShare: keyList.length ? mv / keyList.length : 0 };
    }
    out.ring.arcsBefore = arcs(r1);
    out.ring.arcsAfter = arcs(r2);
    // The theory: adding one node to n moves about 1/(n + 1) of the keys with consistent or rendezvous hashing,
    // and about n/(n + 1) with modulo hashing.
    out.expectedShare = opts.add && !opts.remove ? 1 / next.length : opts.remove && !opts.add ? 1 / nodes.length : null;
    return out;
  }

  // ---------------------------------------------------------------- step-wise API
  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'ring');
    const state = {
      model: 'ring', config: cfg, warnings, ring: build(cfg.nodes, cfg.vnodes),
      keys: keys(cfg.keySeed, cfg.keys), placed: 0, owners: [], lastChange: null, log: [], logCount: 0, done: false,
    };
    if (!state.ring.points.length) warnings.push('ring: no nodes');
    return state;
  }

  const deg = (h) => (h / SPACE) * 360;
  function say(state, kind, text, extra) {
    const ev = Object.assign({ kind, text }, extra || {});
    state.log.push(ev);
    state.logCount++;
    const lim = state.config.logLimit;
    if (state.log.length > lim * 2) state.log.splice(0, state.log.length - lim);
    return ev;
  }

  /** Places the next key and explains where it went. */
  function step(state) {
    if (state.placed >= state.keys.length) { state.done = true; return null; }
    const key = state.keys[state.placed++];
    const h = position(key);
    const ring = state.ring;
    if (!ring.points.length) return say(state, 'key', `${key} has nowhere to go: the ring has no nodes.`, { key });
    const p = ring.points[pointIndex(ring, h)];
    const reps = replicas(ring, key, state.config.replication);
    state.owners.push(p.node);
    if (state.placed >= state.keys.length) state.done = true;
    return say(state, 'key', `${key} hashes to ${h} (${deg(h).toFixed(1)}°); the first point clockwise is ${p.node}#${p.v} at ${deg(p.h).toFixed(1)}°${p.h < h ? ' (wrapping past the top)' : ''}, so ${p.node} owns it${reps.length > 1 ? `; replicas: ${reps.join(', ')}` : ''}.`, { key, h, node: p.node, replicas: reps });
  }

  function run(state) { const out = []; let e; while ((e = step(state))) out.push(e); return out; }

  function change(state, kind, node) {
    const id = String(node);
    const before = state.ring;
    const nodes = kind === 'add' ? [...before.nodes, id] : before.nodes.filter((n) => n !== id);
    if (kind === 'add' && before.nodes.includes(id)) throw new Error(`ring: ${id} is already on the ring`);
    if (kind === 'remove' && !before.nodes.includes(id)) throw new Error(`ring: ${id} is not on the ring`);
    const after = build(nodes, state.config.vnodes);
    const placed = state.keys.slice(0, state.placed);
    const mv = moved(placed, (k) => owner(before, k), (k) => owner(after, k));
    const mod = moved(placed, (k) => modulo(before.nodes, k), (k) => modulo(nodes, k)).length;
    const ren = moved(placed, (k) => rendezvous(before.nodes, k), (k) => rendezvous(nodes, k)).length;
    state.ring = after;
    state.owners = placed.map((k) => owner(after, k));
    const share = placed.length ? mv.length / placed.length : 0;
    state.lastChange = { kind, node: id, moved: mv, movedShare: share, modulo: mod, rendezvous: ren, keys: placed.length };
    const c = core();
    const theory = kind === 'add' ? `1/${nodes.length} = ${c.fmtPct(1 / nodes.length)}` : `1/${before.nodes.length} = ${c.fmtPct(1 / before.nodes.length)}`;
    return say(state, kind, `${kind === 'add' ? 'Added' : 'Removed'} ${id}: ${mv.length} of ${placed.length} keys moved (${c.fmtPct(share)}; the theory says about ${theory})${kind === 'add' ? `, all of them to ${id}` : `, all of them from ${id}`}. Modulo hashing would move ${mod} and rendezvous hashing ${ren}.`, { node: id, moved: mv.length, modulo: mod, rendezvous: ren });
  }
  const addNode = (state, node) => change(state, 'add', node);
  const removeNode = (state, node) => change(state, 'remove', node);

  function snapshot(state, { keyLimit = 200 } = {}) {
    const ring = state.ring;
    const placed = state.keys.slice(0, state.placed);
    const load = loads(ring.nodes, placed, (k) => owner(ring, k));
    return {
      model: 'ring', done: state.done, nodes: ring.nodes.slice(), vnodes: ring.vnodes,
      points: ring.points.map((p) => ({ node: p.node, v: p.v, h: p.h, deg: deg(p.h) })),
      keys: placed.slice(0, keyLimit).map((k, i) => { const h = position(k); return { key: k, h, deg: deg(h), node: state.owners[i] }; }),
      placed: placed.length, total: state.keys.length,
      shares: shares(ring), loads: load, imbalance: imbalance(load),
      lastChange: state.lastChange ? { ...state.lastChange, moved: state.lastChange.moved.length } : null,
      log: state.log.slice(-50).map((e) => e.text),
    };
  }

  /** A DIAGRAMS.md `ring` spec for the current state (points as nodes, the first `keys` placed keys). */
  function spec(state, { keys: n = 8, id = 'ring-state', title } = {}) {
    const snap = snapshot(state, { keyLimit: n });
    return {
      id, kind: 'ring', title: title || `Hash ring: ${snap.nodes.length} nodes × ${snap.vnodes} virtual nodes`,
      alt: `A hash ring with ${snap.nodes.length} nodes (${snap.nodes.join(', ')}) and ${snap.vnodes} virtual node${snap.vnodes === 1 ? '' : 's'} each; ownership shares ${snap.nodes.map((x) => `${x} ${core().fmtPct(snap.shares[x])}`).join(', ')}.`,
      nodes: snap.points.map((p) => ({ id: `${p.node}-${p.v}`, label: snap.vnodes > 1 ? `${p.node}${p.v}` : p.node, at: Math.round(p.deg * 10) / 10, group: p.node })),
      keys: snap.keys.map((k) => ({ label: k.key, at: Math.round(k.deg * 10) / 10 })),
      arcs: true,
    };
  }
  const api = {
    version: 1,
    params: PARAMS, SPACE, position, build, owner, replicas, arcs, shares, modulo, rendezvous, keys, loads, imbalance, moved, compare,
    create, step, run, addNode, removeNode, snapshot, spec,
  };
  root.SDModels = Object.assign(root.SDModels || {}, { ring: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

// SDModels.shards: shard hot spots, "Simulated" (docs/MODELS.md §8 and §11).
// Every scheme maps a key to a position on an ordered line and splits that line into contiguous ranges, one per
// shard (as range-partitioned and hash-range-partitioned databases do):
// - range: the key's natural order (user id, train and class, order timestamp);
// - hash: h(key) / 2^32;
// - compound: h(first part of the key) / 2^32: rows with the same first part (one user, one train, one
//   merchant) stay together on one shard, ordered by the second part inside it;
// - write-sharding: h(key + "#" + suffix) / 2^32 with a random suffix 0 … suffixes − 1 per write, so one hot
//   key spreads over up to `suffixes` shards (and a read must ask all of them).
// h(s) = mix32(hash32(s)), the ring's position function (FNV-1a alone keeps "user:42#0" … "user:42#7" together).
// split() cuts the hottest shard's range in two (the upper half becomes a new shard); rebalance() moves the cuts
// so every shard gets the same traffic. Both report the rows that change shard. A single hot key can never be
// split: it lands wholly on one side of any cut.
(function (root) {
  'use strict';

  const SCHEMES = ['range', 'hash', 'compound', 'write-sharding'];
  const PATTERNS = ['uniform', 'celebrity', 'flash-train', 'time-ordered'];
  const CLASSES = ['SL', '3A', '2A', '1A'];
  const MAX_SHARDS = 64;
  const PARAMS = [
    { key: 'scheme', type: 'enum', default: 'hash', options: SCHEMES, help: 'partitioning scheme' },
    { key: 'pattern', type: 'enum', default: 'celebrity', options: PATTERNS, help: 'traffic pattern' },
    { key: 'shards', type: 'int', default: 8, min: 2, max: 32, help: 'number of shards at the start' },
    { key: 'requests', type: 'int', default: 20000, min: 100, max: 500000, help: 'requests in the seeded sample' },
    { key: 'users', type: 'int', default: 100000, min: 10, max: 100000000, help: 'users in the key space (uniform and celebrity)' },
    { key: 'celebrity', type: 'int', default: 4242, min: 1, help: 'the celebrity\'s user id' },
    { key: 'celebrityShare', type: 'number', default: 0.3, min: 0, max: 1, help: 'share of all requests that go to the celebrity' },
    { key: 'trains', type: 'int', default: 200, min: 2, max: 20000, help: 'trains open for booking in the 10:00 window (flash-train)' },
    { key: 'hotShare', type: 'number', default: 0.4, min: 0, max: 1, help: 'share of flash-train requests for the one hot train and class' },
    { key: 'merchants', type: 'int', default: 1000, min: 1, max: 10000000, help: 'merchants that own the time-ordered orders (the compound key\'s first part)' },
    { key: 'suffixes', type: 'int', default: 8, min: 2, max: 64, help: 'write-sharding: suffixes per key (reads fan out to all of them)' },
    { key: 'seed', type: 'int', default: 9, help: 'random seed of the sample' },
    { key: 'logLimit', type: 'int', default: 300, min: 10, max: 100000, help: 'log sentences kept in the state (the newest)' },
  ];
  const BASE_TS = 1798774200000;   // 2027-01-01 10:00 IST in ms, the start of the time-ordered window

  function core() { return root.SDModels.core; }
  const unit = (h) => h / 4294967296;
  const h = (s) => core().mix32(core().hash32(s));

  // ---------------------------------------------------------------- the sample
  function sample(cfg, rand) {
    const out = [];
    const hotTrain = 12001 + Math.floor(cfg.trains / 2);
    for (let i = 0; i < cfg.requests; i++) {
      let key, first, natural, note = '';
      if (cfg.pattern === 'uniform' || cfg.pattern === 'celebrity') {
        const celeb = cfg.pattern === 'celebrity' && rand() < cfg.celebrityShare;
        const id = celeb ? cfg.celebrity : 1 + rand.int(cfg.users);
        key = `user:${id}`; first = key; natural = (id - 1) / cfg.users;
        if (id === cfg.celebrity && cfg.pattern === 'celebrity') note = 'the celebrity';
      } else if (cfg.pattern === 'flash-train') {
        const hot = rand() < cfg.hotShare;
        const train = hot ? hotTrain : 12001 + rand.int(cfg.trains);
        const cls = hot ? 1 : rand.int(CLASSES.length);
        key = `train:${train}:${CLASSES[cls]}`; first = `train:${train}`;
        natural = ((train - 12001) * CLASSES.length + cls) / (cfg.trains * CLASSES.length);
        if (train === hotTrain && cls === 1) note = 'the hot train and class';
      } else {
        const ts = BASE_TS + i * 5;
        const merchant = 1 + rand.int(cfg.merchants);
        key = `order:${ts}`; first = `merchant:${merchant}`;
        natural = 1 + i / cfg.requests;   // above every existing key: the data so far covers [0, 1)
      }
      const suffix = cfg.scheme === 'write-sharding' ? rand.int(cfg.suffixes) : null;
      out.push({ i: i + 1, key, first, natural, suffix, note });
    }
    return out;
  }

  function position(cfg, r) {
    switch (cfg.scheme) {
      case 'range': return r.natural;
      case 'hash': return unit(h(r.key));
      case 'compound': return unit(h(r.first));
      default: return unit(h(`${r.key}#${r.suffix}`));
    }
  }
  /** Row identity: the key a shard stores (with its suffix under write sharding). */
  const rowKey = (r) => (r.suffix == null ? r.key : `${r.key}#${r.suffix}`);

  const shardOf = (cuts, p) => { let lo = 0, hi = cuts.length; while (lo < hi) { const m = (lo + hi) >>> 1; if (cuts[m] <= p) lo = m + 1; else hi = m; } return lo; };

  // ---------------------------------------------------------------- state
  function create(config) {
    const c = core();
    const { config: cfg, warnings } = c.config(PARAMS, config, 'shards');
    const rand = c.rng(cfg.seed);
    const reqs = sample(cfg, rand);
    for (const r of reqs) r.pos = position(cfg, r);
    const cuts = Array.from({ length: cfg.shards - 1 }, (_, k) => (k + 1) / cfg.shards);
    // ids[i] names the shard that owns range i; a split gives its upper half a new id.
    const ids = Array.from({ length: cfg.shards }, (_, k) => k);
    return { model: 'shards', config: cfg, warnings, reqs, cuts, ids, routed: 0, log: [], logCount: 0, done: false, last: null };
  }

  function say(state, kind, text, extra) {
    const ev = Object.assign({ kind, text }, extra || {});
    state.log.push(ev);
    state.logCount++;
    const lim = state.config.logLimit;
    if (state.log.length > lim * 2) state.log.splice(0, state.log.length - lim);
    return ev;
  }

  function why(state, r, idx) {
    const c = core();
    const cfg = state.config;
    const shard = state.ids[idx];
    const lo = idx === 0 ? 0 : state.cuts[idx - 1];
    const hi = idx === state.cuts.length ? null : state.cuts[idx];
    const span = `[${c.fmtPct(lo)}, ${hi == null ? 'end' : c.fmtPct(hi)})`;
    switch (cfg.scheme) {
      case 'range':
        if (cfg.pattern === 'time-ordered') return `${r.key} is newer than every stored key, so it sorts after them all and lands in the last range`;
        return `${r.key} sorts at ${c.fmtPct(r.natural)} of the key space, inside shard ${shard}'s range ${span}`;
      case 'hash': return `"${r.key}" hashes to ${c.fmtPct(r.pos)} of the hash space, inside shard ${shard}'s range ${span}`;
      case 'compound': return `the first part ${r.first} hashes to ${c.fmtPct(r.pos)}, inside shard ${shard}'s range ${span}; the rest of the key orders rows inside the shard`;
      default: return `with suffix #${r.suffix}, "${rowKey(r)}" hashes to ${c.fmtPct(r.pos)}, inside shard ${shard}'s range ${span}`;
    }
  }

  /** Routes the next request of the sample and explains it. */
  function step(state) {
    if (state.routed >= state.reqs.length) { state.done = true; return null; }
    const r = state.reqs[state.routed++];
    const idx = shardOf(state.cuts, r.pos);
    if (state.routed >= state.reqs.length) state.done = true;
    return say(state, 'route', `Request ${r.i} for ${r.key}${r.note ? ` (${r.note})` : ''} went to shard ${state.ids[idx]}: ${why(state, r, idx)}.`, { i: r.i, key: r.key, shard: state.ids[idx] });
  }
  function run(state) { const out = []; let e; while ((e = step(state))) out.push(e); return out; }

  function loads(state, cuts, upto) {
    const n = cuts.length + 1;
    const load = new Array(n).fill(0);
    const rows = Array.from({ length: n }, () => new Set());
    const keyCount = Array.from({ length: n }, () => new Map());
    const list = state.reqs.slice(0, upto == null ? state.routed : upto);
    for (const r of list) {
      const s = shardOf(cuts, r.pos);
      load[s]++;
      rows[s].add(rowKey(r));
      keyCount[s].set(r.key, (keyCount[s].get(r.key) || 0) + 1);
    }
    return { load, rows: rows.map((x) => x.size), keyCount, total: list.length };
  }

  // Loads are listed in range order (index 0 = the lowest range); `ids` names the shard of each range.
  function summary(state, cuts, ids, upto) {
    const L = loads(state, cuts, upto);
    const total = L.total || 1;
    let hot = 0;
    for (let s = 1; s < L.load.length; s++) if (L.load[s] > L.load[hot]) hot = s;
    const mean = L.total / L.load.length;
    const top = [...L.keyCount[hot].entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([key, n]) => ({ key, share: n / total }));
    return { ids: ids.slice(), loads: L.load, shares: L.load.map((x) => x / total), rows: L.rows,
      hottest: { index: hot, shard: ids[hot], share: L.load[hot] / total, topKeys: top },
      imbalance: mean ? L.load[hot] / mean : null, requests: L.total };
  }

  function movedBetween(state, before, beforeIds, after, afterIds) {
    const seen = new Map();
    let traffic = 0;
    for (const r of state.reqs) {
      const a = beforeIds[shardOf(before, r.pos)], b = afterIds[shardOf(after, r.pos)];
      if (a !== b) traffic++;
      const k = rowKey(r);
      if (!seen.has(k)) seen.set(k, a !== b);
    }
    let moved = 0;
    for (const v of seen.values()) if (v) moved++;
    return { moved, rows: seen.size, movedShare: seen.size ? moved / seen.size : 0, trafficMoved: state.reqs.length ? traffic / state.reqs.length : 0 };
  }

  function change(state, kind, cuts, ids, extraNote) {
    const c = core();
    const before = summary(state, state.cuts, state.ids, state.reqs.length);
    const mv = movedBetween(state, state.cuts, state.ids, cuts, ids);
    state.cuts = cuts;
    state.ids = ids;
    const after = summary(state, cuts, ids, state.reqs.length);
    state.last = { kind, ...mv, before, after };
    const single = after.hottest.topKeys[0] && after.hottest.topKeys[0].share > 0.9 * after.hottest.share && after.hottest.share > 2 / (cuts.length + 1);
    const text = `${kind === 'split' ? `Split shard ${extraNote.shard}` : 'Rebalanced the cuts'}: ${c.fmtNum(mv.moved)} of ${c.fmtNum(mv.rows)} rows moved (${c.fmtPct(mv.movedShare)}, ${c.fmtPct(mv.trafficMoved)} of the traffic); the hottest shard now takes ${c.fmtPct(after.hottest.share)} (was ${c.fmtPct(before.hottest.share)}).${single ? ` ${after.hottest.topKeys[0].key} alone is ${c.fmtPct(after.hottest.topKeys[0].share)} of all traffic and one key cannot be split; it needs write sharding or its own cache.` : ''}${extraNote.note ? ` ${extraNote.note}` : ''}`;
    return say(state, kind, text, { moved: mv.moved, hottest: after.hottest.share });
  }

  /** Splits a shard's range in two (default: the hottest): at the traffic median for range, at the midpoint otherwise. */
  function split(state, shard) {
    if (state.cuts.length + 1 >= MAX_SHARDS) throw new Error(`shards: at most ${MAX_SHARDS} shards`);
    const cur = summary(state, state.cuts, state.ids, state.reqs.length);
    const s = shard == null ? cur.hottest.index : state.ids.indexOf(shard);
    if (s < 0) throw new Error(`shards: no shard ${shard}`);
    const lo = s === 0 ? 0 : state.cuts[s - 1];
    const hi = s === state.cuts.length ? null : state.cuts[s];
    const inShard = state.reqs.filter((r) => shardOf(state.cuts, r.pos) === s).map((r) => r.pos).sort((a, b) => a - b);
    let cut;
    if (state.config.scheme === 'range') {
      cut = inShard.length ? inShard[Math.floor(inShard.length / 2)] : (hi == null ? lo + 0.5 : (lo + hi) / 2);
      if (cut <= lo) cut = inShard.find((p) => p > lo) ?? (hi == null ? lo + 0.5 : (lo + hi) / 2);
    } else cut = hi == null ? (lo + 1) / 2 : (lo + hi) / 2;
    const cuts = [...state.cuts.slice(0, s), cut, ...state.cuts.slice(s)];
    const ids = [...state.ids.slice(0, s + 1), Math.max(...state.ids) + 1, ...state.ids.slice(s + 1)];
    const note = state.config.scheme === 'range' && state.config.pattern === 'time-ordered' ? 'New keys keep arriving above the last cut, so the new last shard becomes the hot one as time passes.' : '';
    return change(state, 'split', cuts, ids, { shard: state.ids[s], note });
  }

  /** Moves the cuts to traffic quantiles so each shard gets about the same number of requests (same shard count). */
  function rebalance(state) {
    const pos = state.reqs.map((r) => r.pos).sort((a, b) => a - b);
    const n = state.cuts.length + 1;
    const cuts = [];
    for (let k = 1; k < n; k++) {
      let p = pos[Math.min(pos.length - 1, Math.floor((k * pos.length) / n))];
      if (cuts.length && p <= cuts[cuts.length - 1]) p = cuts[cuts.length - 1] + 1e-12;
      cuts.push(p);
    }
    return change(state, 'rebalance', cuts, state.ids.slice(), {});
  }

  function snapshot(state) {
    const cfg = state.config;
    const s = summary(state, state.cuts, state.ids, state.routed);
    return {
      model: 'shards', done: state.done, scheme: cfg.scheme, pattern: cfg.pattern, shards: state.cuts.length + 1, cuts: state.cuts.slice(),
      routed: state.routed, total: state.reqs.length, ...s,
      readFanout: cfg.scheme === 'write-sharding' ? cfg.suffixes : 1,
      last: state.last ? { kind: state.last.kind, moved: state.last.moved, rows: state.last.rows, movedShare: state.last.movedShare, trafficMoved: state.last.trafficMoved } : null,
      log: state.log.slice(-50).map((e) => e.text),
    };
  }

  /** Routes the whole sample and returns the snapshot. */
  function simulate(config) { const s = create(config); run(s); return snapshot(s); }

  const api = { version: 1, params: PARAMS, schemes: SCHEMES, patterns: PATTERNS, create, step, run, split, rebalance, snapshot, simulate };
  root.SDModels = Object.assign(root.SDModels || {}, { shards: api });
})(typeof globalThis !== 'undefined' ? globalThis : window);

# Models: estimator and simulator engines

Pure, deterministic JavaScript in `src/shared/` (no DOM), loaded by the page and by Node tests. Widgets (`src/app/6x-w-*.js`) draw these models; content quotes their numbers; tests recompute them. Seeded randomness only (no `Math.random()` inside a model).

Status: this file is the contract. The models developer fills in the exact function signatures in §9 and keeps them accurate.

## 1. Shared helpers (`src/shared/models/00-core.js` → `SDModels.core`)

- `rng(seed)` → a function returning floats in [0, 1): **mulberry32** on a 32-bit unsigned seed (the Java mirrors use the identical algorithm with `int` arithmetic).
- `hash32(string)` → unsigned 32-bit **FNV-1a** over the UTF-8 bytes (identical in Java).
- `zipf(n, s, rng)` → a sampler of ranks 1..n with exponent `s` (inverse-CDF over a precomputed table).
- Formatting: `fmtNum`, `fmtBytes` (decimal units: KB = 1,000 bytes, as interviewers estimate), `fmtQps`, `fmtInr` (₹ with lakh and crore: ₹4.2 lakh, ₹1.3 crore), `fmtDuration`.

## 2. Estimator (`src/shared/estimator.js` → `SDEstimator`) — "Real arithmetic"

`SDEstimator.compute(inputs)` → outputs, each with its formula and value. Inputs (all optional except `dau` or the per-day overrides; defaults in brackets):

| Input | Meaning |
|---|---|
| `dau` | daily active users |
| `writesPerUser` [0] / `readsPerUser` [0] | actions per user per day |
| `writesPerDay` / `readsPerDay` | override the per-user maths when the prompt gives daily totals |
| `peakFactor` [3] | peak ÷ average (evening, festival sale, match start) |
| `writeSize` [1000] | bytes stored per write (payload plus row or object metadata) |
| `readSize` [writeSize] | bytes sent per read response |
| `indexOverhead` [0.3] | extra fraction for indexes and metadata (0.3 = +30%) |
| `replication` [3] | stored copies |
| `retentionYears` [5] | years kept (storage is cumulative) |
| `growthPerYear` [0] | yearly growth of writes (0.2 = +20% a year) |
| `cacheRule` ["pareto"] | `pareto`: cache `cacheFraction` of one day's distinct read bytes; `items`: `cacheItems × readSize`; `none` |
| `cacheFraction` [0.2] / `cacheItems` | as above |
| `cacheOverhead` [1.5] | memory overhead of keys and data structures |
| `perServerQps` [1000] | sustainable requests a second per application server |
| `targetUtilisation` [0.6] | plan servers to run at this share of capacity at peak |
| `minServers` [2] | never fewer (availability) |
| `prices` | `{ serverMonth, storageGbMonth, egressGb, cacheGbMonth }` in ₹; defaults are the dated rough prices in `src/content/presets.yaml` (`prices-2026-12`) |

Outputs (names are stable; content `expect:` blocks use them):

`writeQps`, `readQps`, `totalQps` (averages over 86,400 s), `peakWriteQps`, `peakReadQps`, `peakQps`, `readWriteRatio`, `storageYear1`, `storageByYear` (array, cumulative bytes at the end of each year), `storageTotal` (cumulative at `retentionYears`), `ingressBps`, `egressBps`, `peakEgressBps` (bytes a second), `egressGbMonth`, `cacheBytes`, `servers`, `costMonthlyInr` and `costBreakdown` `{ servers, storage, egress, cache }`, `formulas` (array of `{ name, formula, value }`), `driver` (the input whose doubling changes `costMonthlyInr` the most, with the factor).

Formulas (simplified on purpose, as in an interview):
- `writeQps = writesPerDay / 86,400`, with `writesPerDay = dau × writesPerUser` unless given; the same for reads; `peak* = average × peakFactor`.
- Storage for year `y` (1-based) = `writesPerDay × 365 × (1 + growthPerYear)^(y−1) × writeSize × (1 + indexOverhead) × replication`; `storageByYear` is the running sum.
- `egressBps = readQps × readSize`; `ingressBps = writeQps × writeSize`; `egressGbMonth = egressBps × 86,400 × 30 / 10⁹`.
- `cacheBytes` (pareto) = `readsPerDay × readSize × cacheFraction × cacheOverhead`.
- `servers = max(minServers, ceil(peakQps / (perServerQps × targetUtilisation)))`.
- `costMonthlyInr = servers × serverMonth + (storageYear1 / 10⁹) × storageGbMonth + egressGbMonth × egressGb + (cacheBytes / 10⁹) × cacheGbMonth`.

The learner commits an estimate first; the widget then shows the factor-of-two band (`value / 2 … value × 2`), whether the commitment falls inside it, every formula with its numbers, and the input that moved the result most.

Presets live in `src/content/presets.yaml` (and in `presets:` of any page file): `{ id, title, source?, url?, checked?, inputs }`. Indian-scale presets cite dated public sources from `facts.yaml` (UPI volume, rail booking capacity, streaming peak).

## 3. Latency waterfall (`SDModels.latency`) — "Simulated"

Hops: DNS, TCP, TLS, load balancer, service, cache, database. Toggles: HTTP version (1.1, 2, 3), connection reuse, 0-RTT, DNS cached, cache hit, client region (same city, Mumbai↔Hyderabad, Mumbai↔Frankfurt). Per-hop p50 and p99 from the latency table in `facts.yaml` (round trips, server times) with documented tail multipliers. Output: rows for the `timeline` diagram, total p50/p99, and the dominant hop.

## 4. Load-balancer simulation (`SDModels.lb`) — "Simulated"

Discrete-event simulation: Poisson arrivals at a chosen rate; 3–8 servers with service times exponential around per-server means (speeds differ); algorithms `round-robin`, `weighted`, `least-connections`, `p2c` (power of two choices), `consistent-hash` (by request key); active health checks (interval, failures to mark down); events `kill(server, t)`, `slow(server, factor, t)`. Outputs per time step: queue depth per server, completed, errors (sent to a dead server before the health check notices, or time-outs), p50/p99 latency. Documented queueing assumptions (M/M/1 per server, FIFO).

## 5. Cache simulation (`SDModels.cache`) — "Real algorithms on seeded streams"

Streams: `uniform`, `zipf` (skew `s`), `hot` (one hot key share), `scan` (a one-off sequential scan mixed in). Policies: `lru`, `lfu`, `wtinylfu` (1% window LRU, Count-Min Sketch with 4-bit counters and periodic halving, segmented LRU main 20/80). TTLs with jitter; `flush()` empties the cache to provoke a stampede, with or without request coalescing (single-flight per key). Outputs: hit ratio over time, database QPS, evictions, and stampede size (concurrent database reads for one key).

## 6. Consistent-hashing ring (`SDModels.ring`) — "Real algorithm", mirrored in Java

Nodes with `vnodes` virtual nodes each at `hash32(nodeId + "#" + i)`; key position `hash32(key)`; owner = first virtual node clockwise; replicas = the next distinct physical nodes clockwise (`replication`). Operations: add or remove a node; outputs: ownership share per node, moved keys, imbalance (max ÷ mean load), and the same keys under modulo (`hash32(key) % n`) and rendezvous hashing (highest `hash32(nodeId + ":" + key)`). The Java mirror is in the M4 lab solution (`labs/m04-shard-it-yourself/solution`).

## 7. Quorum replication (`SDModels.quorum`) — "Simulated", mirrored in Java

N replicas, R and W, per-replica latency, crashed replicas, a partition, clock skew per replica; last-writer-wins by timestamp (with skew) or version vectors; sloppy quorum with hinted handoff; read repair. A seeded schedule of writes and reads is replayed; each read is classified `fresh` or `stale`; lost updates under LWW are flagged. The learner predicts whether each read can be stale before it runs. Java mirror in the M4 lab solution.

## 8. Shard hot spots (`SDModels.shards`) — "Simulated"

Schemes: `range` (by key order), `hash`, `compound` (hash of the first part, range on the second), `write-sharding` (key plus a suffix 0..N−1). Traffic patterns: `celebrity` (one user draws a share of all traffic), `flash-train` (one train and class during the 10:00 window), `time-ordered` (monotonic keys such as timestamps or auto-increment ids), `uniform`. Outputs: load per shard, hottest shard's share, and what a split or rebalance moves.

## 9. Rate limiters (`SDModels.limiter`) — "Real algorithms", mirrored in Java

`token-bucket` (capacity, refill per second), `leaky-bucket` (queue size, leak rate; as a meter), `fixed-window` (limit per window), `sliding-log` (exact), `sliding-window-counter` (previous window weighted by overlap). The same request trace (timestamps in ms, seeded) runs through each; outputs: allowed or rejected per request, burst behaviour at window edges, memory per key (bytes, documented assumptions) and the error of the approximation against the sliding log. The Java mirror is the lesson 9.8 solution (`labs/mc/02-rate-limiter/solution`); the LRU mirror is the lesson 9.7 solution (`labs/mc/01-lru-cache/solution`).

## 10. Cross-checks (A13)

`node tools/compare-models.mjs` runs each Java mirror's `ModelDump` main on fixed seeds (JSON on stdout) and the JS model on the same seeds, and fails on any difference (ring ownership and moved keys; quorum read classifications; LRU eviction order; limiter decisions). Unit tests in `tests/unit/models.test.mjs` cover the JS models; `tests/unit/estimates.test.mjs` recomputes every `expect` block in the content.

## 11. API reference

(Filled in by the models developer: every exported function with its parameters, return shape and an example; and each widget's embed config keys, which are the model parameters.)

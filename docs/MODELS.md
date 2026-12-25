# Models: estimator and simulator engines

Pure, deterministic JavaScript in `src/shared/` (no DOM), loaded by the page and by Node tests. Widgets (`src/app/6x-w-*.js`) draw these models; content quotes their numbers; tests recompute them. Seeded randomness only (no `Math.random()` inside a model).

Status: this file is the contract. The models developer keeps the precise details (the "Details" paragraphs in §1–§10) and the API reference (§11) accurate; content and widget developers can rely on every name and default written here.

## 1. Shared helpers (`src/shared/models/00-core.js` → `SDModels.core`)

- `rng(seed)` → a function returning floats in [0, 1): **mulberry32** on a 32-bit unsigned seed (the Java mirrors use the identical algorithm with `int` arithmetic).
- `hash32(string)` → unsigned 32-bit **FNV-1a** over the UTF-8 bytes (identical in Java).
- `zipf(n, s, rng)` → a sampler of ranks 1..n with exponent `s` (inverse-CDF over a precomputed table).
- Formatting: `fmtNum`, `fmtBytes` (decimal units: KB = 1,000 bytes, as interviewers estimate), `fmtQps`, `fmtInr` (₹ with lakh and crore: ₹4.2 lakh, ₹1.3 crore), `fmtDuration`.


Details (as built):
- `rng(seed)`: a number seed is used as `seed >>> 0`; a string seed is hashed with `hash32` (as `SD.util.rng` does); no seed gives 42. The function also has `uint32()` (the raw 32 bits), `int(n)` (= `floor(rand() × n)`), `range(lo, hi)` (inclusive integers), `pick(array)`, `chance(p)`, `exp(mean)` (exponential sample) and `state()`.
- `hash32` encodes UTF-16 to UTF-8 itself (no allocation); a lone surrogate counts as U+FFFD, as `TextEncoder` does (Java's `getBytes(UTF_8)` writes `?` instead, so keys must be well-formed strings). `mix32(x)` is the MurmurHash3 32-bit finaliser, used where similar strings must land far apart (ring positions, sketch rows).
- `zipf(n, s, rand)` caches up to 16 cumulative tables; `zipfTable(n, s)` and `zipfProb(n, s, k)` expose them.
- `queue()` is the min-heap every discrete-event model uses: `push(t, item)`, `pop()` → `{ t, seq, item }`, `peek()`, `size`; equal times come out in insertion order, which keeps runs deterministic.
- `config(params, given, name)` turns widget embed values (strings such as `"5,20,80"` or `"true"`) into typed settings, clamps numbers to `min`/`max`, falls back to the default for unknown enum values and returns `{ config, warnings }`; unknown keys are warnings, never errors.
- Formatting: `fmtNum(n, sig = 3)` (integers with thousands separators from 100; `sig` significant digits below), `fmtCompact` (11.6K, 3.33M, 24.7B), `fmtCount` (24.7 billion), `fmtIndian` (1.5 lakh, 2,472 crore), `fmtInr` (₹2.25, ₹49,000, ₹2.43 lakh, ₹1,500 crore), `fmtBytes` (decimal: 500 B, 1.5 KB, 2.37 TB), `fmtBytesPerSec` (1.93 MB/s), `fmtBitsPerSec` (15.4 Mbit/s: "bit" is spelt out so it cannot be read as bytes), `fmtQps` (11.6K QPS), `fmtPct` (12.5%), `fmtDuration` (20 µs, 120 ms, 1.5 s, 30 days); all of them are also on `core.fmt` (`fmt.num`, `fmt.bytes`, `fmt.inr`, …).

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

Presets live in `src/content/presets.yaml` (and in `presets:` of any page file): `{ id, title, source?, url?, checked?, fact?, inputs }`. `source` names the public source only (it is shown to learners); `fact` holds the id of the dated figure in `facts-*.yaml` (UPI volume, rail booking capacity, streaming peak), which the validator checks.


Details (as built):
- Additional inputs: `writesPerMonth` (a monthly total; `writesPerDay = writesPerMonth ÷ 30`), `readsPerWrite` (`readsPerDay = writesPerDay × readsPerWrite`) and `cacheItemSize` (bytes per cached item for the `items` rule; default `readSize`). Precedence: `writesPerDay`, then `writesPerMonth`, then `dau × writesPerUser`; `readsPerDay`, then `readsPerWrite`, then `dau × readsPerUser`. At least one of `dau`, `writesPerDay`, `writesPerMonth` or `readsPerDay` is required.
- `cacheOverhead` applies to both rules: `items` gives `cacheItems × cacheItemSize × cacheOverhead`.
- `retentionYears` may be fractional: the last year counts only its share (0.25 keeps three months; 2.5 gives three entries in `storageByYear`, the last at the end of the retention). `storageYear1` is then the data held at the end of the first year (for 0.25: three months of writes), and the cost uses it.
- `servers` subtracts 10⁻⁹ before `ceil`, so 600 QPS on servers planned at 600 QPS is one server, not two.
- Additional outputs: `writesPerDay`, `readsPerDay`, `peakIngressBps`, `sensitivity` (every input in effect, doubled one at a time: `{ input, from, to, costMonthlyInr, factor }`, sorted by how far the factor is from 1 on a log scale), `summary` (one line), `resolved` (the inputs after defaults), `prices`, `pricesSource` and `warnings` (unknown input names). `readWriteRatio` is `null` when there are no writes.
- `driver` is `{ input, factor, from, to, costMonthlyInr, text }`: the first entry of `sensitivity` whose factor differs from 1 (doubling `perServerQps` gives a factor near 0.5, which counts as a large change). Content can expect `driver.factor`.
- Every `formulas` entry is `{ name, label, formula, value, unit, display }`; `name` is the output (or `costBreakdown.servers` and so on), `formula` shows the arithmetic with the real numbers, for example `3,333,333 writes a day ÷ 86,400 s = 38.58 writes/s`.
- Default prices: `COURSE.presets["prices-2026-12"].inputs.prices` when `SD.C.presets` exists (the page, and the validator's Node context), otherwise the built-in copy `SDEstimator.builtinPrices`, which `tests/unit/estimator.test.mjs` keeps equal to `src/content/presets.yaml`. A partial `prices` input overrides only the keys it gives.
- Bad inputs throw an `Error` whose message names the input (`estimator input "peakFactor" must be at least 1 (got 0.5)`); numeric strings are accepted.
- Presets in `src/content/presets.yaml` (December 2026): `prices-2026-12`; products `sangamlink`, `sangampaste`, `chat-messages`, `photo-uploads`, `ride-locations`, `food-orders`, `ad-clicks`, `notifications`; calibration `upi-2026-11`, `tatkal-10am`, `live-final-stream` (with the public `source`, `url`, `checked` and the `fact` id); and the M1 lab sprint `sprint-01` … `sprint-10`, each with `prompt` (one paragraph of plain text) and `ask` (the outputs the learner estimates). Presets may carry a `note` (plain text) with the assumptions.

## 3. Latency waterfall (`SDModels.latency`) — "Simulated"

Hops: DNS, TCP, TLS, load balancer, service, cache, database. Toggles: HTTP version (1.1, 2, 3), connection reuse, 0-RTT, DNS cached, cache hit, client region (same city, Mumbai↔Hyderabad, Mumbai↔Frankfurt). Per-hop p50 and p99 from the latency table in `facts.yaml` (round trips, server times) with documented tail multipliers. Output: rows for the `timeline` diagram, total p50/p99, and the dominant hop.


Details (as built): the table `SDModels.latency.table` (milliseconds; provisional, mirroring the `lat-*` facts): same-zone round trip 0.5, metro round trip 2, Mumbai ↔ Hyderabad 20, Mumbai ↔ Frankfurt 120, recursive DNS lookup 20, load balancer 0.3, service 5, Valkey GET 0.2, PostgreSQL primary-key read 2.5. The client's round trip is the access network (`lastMileMs`, default 15) plus the region's round trip (or the metro round trip to a CDN edge with `edge`). Handshakes: TCP 1 round trip and TLS 1.3 1 (0 with `zeroRtt`) for HTTP/1.1 and 2; QUIC 1 (0 with `zeroRtt`) for HTTP/3; none with `reuse`. Tail multipliers (p99 ÷ p50): client round trips 1.5, Frankfurt 1.3 between edge and origin, DNS 4, load balancer 3, service 6, cache 4, database 8. Totals are percentiles of a seeded Monte Carlo run (default 10,000 requests) in which every hop is log-normal with its p50 and p99, so the total p99 is less than the sum of the hops' p99s. With `requests` > 1, HTTP/1.1 uses at most 6 connections (rounds of 6) and the page waits for the slowest request of each round; HTTP/2 and 3 send them all at once. The dominant hop is the group (DNS, connection set-up, network travel, load balancer, service, cache, database, extra rounds) with the largest share of the p50 path. Left out: bandwidth, packet loss, slow start and queueing under load.

## 4. Load-balancer simulation (`SDModels.lb`) — "Simulated"

Discrete-event simulation: Poisson arrivals at a chosen rate; 3–8 servers with service times exponential around per-server means (speeds differ); algorithms `round-robin`, `weighted`, `least-connections`, `p2c` (power of two choices), `consistent-hash` (by request key); active health checks (interval, failures to mark down); events `kill(server, t)`, `slow(server, factor, t)`. Outputs per time step: queue depth per server, completed, errors (sent to a dead server before the health check notices, or time-outs), p50/p99 latency. Documented queueing assumptions (M/M/1 per server, FIFO).


Details (as built): servers are named A–H; mean service time `serviceMs ÷ speed` (× the slow-down factor), one request in service per server (M/M/1, FIFO), at most `queueLimit` waiting. Error kinds: `dead` (sent to, or queued on, a server that crashed before the health checks marked it down), `timeout` (finished after `timeoutMs`; the server still did the work), `rejected` (queue full, 503), `noServer` (every server marked down). Health checks run per server every `hcIntervalMs`, staggered across servers; `hcFails` failures in a row mark a server down and `hcRises` passes mark it up; checks pass whenever the server is alive (a slow server stays up). `weighted` is nginx's smooth weighted round robin (weights default to the speeds); `least-connections` counts queued plus in-service requests and breaks ties in rotation; `p2c` draws two different servers and keeps the less busy (ties to the first drawn); `consistent-hash` uses a ring of `vnodes` points per server at `mix32(hash32(name + "#" + i))` over the servers marked up. `theory(config, split)` gives the M/M/1 numbers (utilisation, mean and p99 = ln(100) ÷ (μ − λ)) for an even or a speed-proportional split.

## 5. Cache simulation (`SDModels.cache`) — "Real algorithms on seeded streams"

Streams: `uniform`, `zipf` (skew `s`), `hot` (one hot key share), `scan` (a one-off sequential scan mixed in). Policies: `lru`, `lfu`, `wtinylfu` (1% window LRU, Count-Min Sketch with 4-bit counters and periodic halving, segmented LRU main 20/80). TTLs with jitter; `flush()` empties the cache to provoke a stampede, with or without request coalescing (single-flight per key). Outputs: hit ratio over time, database QPS, evictions, and stampede size (concurrent database reads for one key).


Details (as built): `lfu` is in-cache LFU (counts start at 1 on insert and are forgotten on eviction; ties go to the least recently used). `wtinylfu`: window = max(1, round(1% of capacity)), main = the rest, protected = floor(80% of main), probation = the rest of main. The sketch has 4 rows of 4-bit counters (saturating at 15), width = the next power of two ≥ max(16, capacity), row indexes `mix32(hash32(key) + seed_row)`, and halves every counter after 10 × capacity increments; the optional doorkeeper is a Bloom filter of the next power of two ≥ max(64, 8 × capacity) bits (3 probes), cleared at each halving, and an estimate adds 1 when the doorkeeper has seen the key. Every request increments the sketch (hits and misses); a window overflow sends the window's oldest key to probation if main has room, otherwise it must beat probation's oldest key (strictly higher estimate) to be admitted. Simplifications: a fixed 1% window (Caffeine adapts it with a hill climber) and no random admission of warm candidates. The simulation is cache-aside: a miss reads the database for `dbMs` and then stores the key (`ttlMs × (1 + jitter × u)` when TTLs are on); without coalescing every concurrent miss for a key reads the database (the stampede size is the largest number in flight for one key); with coalescing the later misses wait for the first read. Keys are `item:1` … `item:N` and `scan:1` … for the scan.

## 6. Consistent-hashing ring (`SDModels.ring`) — "Real algorithm", mirrored in Java

Nodes with `vnodes` virtual nodes each at `hash32(nodeId + "#" + i)`; key position `hash32(key)`; owner = first virtual node clockwise; replicas = the next distinct physical nodes clockwise (`replication`). Operations: add or remove a node; outputs: ownership share per node, moved keys, imbalance (max ÷ mean load), and the same keys under modulo (`hash32(key) % n`) and rendezvous hashing (highest `hash32(nodeId + ":" + key)`). The Java mirror is in the M4 lab solution (`labs/m04-shard-it-yourself/solution`).


Details (as built):
- Ring positions are `position(s) = mix32(hash32(s))` for points (`nodeId + "#" + i`) and keys alike, as unsigned 32-bit numbers. This refines the formula above: with raw FNV-1a the points of one node ("A#0" … "A#7") land within a few degrees of each other, because strings that differ only in their last byte hash close together, so virtual nodes would not even out the load (measured on 20,000 keys with 4 nodes: imbalance 2.56 with 8 raw points per node and 1.15 with the finaliser; 1.52 and 1.07 with 50). Modulo and rendezvous use raw `hash32` as written above.
- The owner is the first point whose position is ≥ the key's (wrapping to the lowest point). If two points share a position the node whose id sorts first keeps it, whatever order the nodes were added in. Replicas walk clockwise from the owner's point collecting distinct nodes, up to the number of nodes. Rendezvous ties go to the smaller node id.
- Ownership is reported as integer arcs (positions owned, adding up to 2^32) and as shares. Seeded keys are `user:<floor(rand() × 10,000,000)>` from `rng(keySeed)`.

## 7. Quorum replication (`SDModels.quorum`) — "Simulated", mirrored in Java

N replicas, R and W, per-replica latency, crashed replicas, a partition, clock skew per replica; last-writer-wins by timestamp (with skew) or version vectors; sloppy quorum with hinted handoff; read repair. A seeded schedule of writes and reads is replayed; each read is classified `fresh` or `stale`; lost updates under LWW are flagged. The learner predicts whether each read can be stale before it runs. Java mirror in the M4 lab solution.


Details (as built), integer milliseconds and one key:
- Nodes: home replicas A, B, C, … (`n`) and, with `sloppy`, spares S1, S2, S3. A message from x to y takes `lat[x] + lat[y] + jitter`, with the jitter a seeded integer 0 … `jitter` drawn when the message is sent; a node's messages to itself take 0 ms and draw nothing. A message is delivered if its destination is up when it arrives and no partition separates the two nodes when it is sent or when it arrives; crashed nodes keep their data. Coordinators are home replicas.
- Write via x at t: last-writer-wins stamps `t + skew[x]`; version vectors merge x's own copy and add one to x's counter. It goes to every home replica; with `sloppy`, each home replica that x cannot reach at t is replaced by the next reachable spare, which keeps a hint. It succeeds with W acknowledgements within `timeoutMs`; otherwise it fails, and the nodes that applied it keep it. Equal timestamps go to the higher write id.
- Read via x: sent to every home replica (spares are not read); it completes with the first R responses (the newest version, or the merged siblings) and fails if fewer arrive within `timeoutMs`. With `readRepair`, x keeps collecting until every home replica answered or the time-out, then sends the newest version among all responses to each responder whose copy differs.
- Hinted handoff: every `handoffMs` each spare sends its hints to their home replicas when it can reach them (again after `timeoutMs` without an acknowledgement) and deletes a hint when acknowledged; the run continues `settleMs` after the last operation's time-out.
- Classification: a read is `fresh` if it returns the latest write acknowledged before the read started (or a later one), `stale` if it returns something older, `failed` with fewer than R responses or a crashed coordinator; `conflict` marks reads that return siblings (version vectors). An acknowledged write is lost under last-writer-wins when an earlier-issued write that reached at least one node carries a later timestamp.
- Schedules: seeded (`t += 1 + floor(rand() × 2 × gapMs)`, then write if `rand() < writeShare`, then the coordinator `floor(rand() × n)`; the message jitter continues on the same generator) or explicit (`ops="w:A@0, r:B@40"`). Crashes are `"C@1000-3000"`; partitions `"B+C@2000-4000"` (those nodes on one side, everyone else on the other).

## 8. Shard hot spots (`SDModels.shards`) — "Simulated"

Schemes: `range` (by key order), `hash`, `compound` (hash of the first part, range on the second), `write-sharding` (key plus a suffix 0..N−1). Traffic patterns: `celebrity` (one user draws a share of all traffic), `flash-train` (one train and class during the 10:00 window), `time-ordered` (monotonic keys such as timestamps or auto-increment ids), `uniform`. Outputs: load per shard, hottest shard's share, and what a split or rebalance moves.


Details (as built): each scheme maps a request to a position on a line split into contiguous ranges, one per shard: `range` uses the key's natural order (user id; train and class; order time, where new orders sort after every stored key and so land in the last range), `hash` uses `mix32(hash32(key)) / 2^32`, `compound` the same over the key's first part (the user, the train, the merchant), `write-sharding` the same over `key + "#" + suffix` with a random suffix per write (reads fan out to `suffixes` shards). The sample is seeded: `celebrity` sends `celebrityShare` of requests to `user:<celebrity>`, `flash-train` sends `hotShare` to one train in class 3A, `time-ordered` writes `order:<timestamp>` 5 ms apart from 2027-01-01 10:00 IST for random merchants. `split(state, shard?)` cuts the hottest range in two (at its traffic median for `range`, at the midpoint otherwise) and gives the upper half a new shard id; `rebalance(state)` moves the cuts to traffic quantiles. Both report the rows (distinct stored keys) and the share of traffic that change shard, and say so when one key alone keeps a shard hot.

## 9. Rate limiters (`SDModels.limiter`) — "Real algorithms", mirrored in Java

`token-bucket` (capacity, refill per second), `leaky-bucket` (queue size, leak rate; as a meter), `fixed-window` (limit per window), `sliding-log` (exact), `sliding-window-counter` (previous window weighted by overlap). The same request trace (timestamps in ms, seeded) runs through each; outputs: allowed or rejected per request, burst behaviour at window edges, memory per key (bytes, documented assumptions) and the error of the approximation against the sliding log. The Java mirror is the lesson 9.8 solution (`labs/mc/02-rate-limiter/solution`); the LRU mirror is the lesson 9.7 solution (`labs/mc/01-lru-cache/solution`).


Details (as built): integer millisecond timestamps from 0; one limiter per key. Token bucket: starts full; `tokens = min(capacity, tokens + elapsed × refill ÷ 1000)` before each request; allowed if `tokens ≥ 1`. Leaky bucket (meter): `level = max(0, level − elapsed × refill ÷ 1000)`; allowed if `level + 1 ≤ capacity` (the same decisions as the token bucket with the same numbers). Fixed window: windows `[k × windowMs, (k + 1) × windowMs)`. Sliding log: allowed requests in `(now − windowMs, now]`. Sliding window counter: allowed if `previous × (windowMs − elapsed) + current × windowMs < limit × windowMs` (integers; a window older than the previous one counts 0). Rejected requests never count. The buckets compare with a tolerance of 10⁻⁹ so that floating-point drift does not reject a token that is due. Memory per key (state only; key strings and map entries come on top): token and leaky bucket 16 bytes, fixed window 12, sliding window counter 16, sliding log 8 bytes per logged timestamp (the peak). Traces: `steady` (`t += 1 + floor(rand() × 2 × 1000 ÷ rate)`), `bursty` (bursts of `burstSize` with gaps `1 + floor(rand() × 2 × burstGapMs)`, then `quietMs + floor(rand() × quietMs)`), `edge` (each burst centred on an odd window edge); the key draw `key-<1 + floor(rand() × keys)>` follows the time draw.

## 10. Cross-checks (A13)

`node tools/compare-models.mjs` runs each Java mirror's `ModelDump` main on fixed seeds (JSON on stdout) and the JS model on the same seeds, and fails on any difference (ring ownership and moved keys; quorum read classifications; LRU eviction order; limiter decisions). Unit tests in `tests/unit/models.test.mjs` cover the JS models; `tests/unit/estimates.test.mjs` recomputes every `expect` block in the content.


Details (as built): the dumps are `example.sangam.shard.ModelDump` (5 ring cases: 4, 5 and 8 nodes with 1–64 virtual nodes, adding or removing a node; 13 quorum cases over N, R, W, latency, skew, both conflict modes, crashes, partitions, sloppy quorums and read repair), `example.sangam.lru.LruModelDump` (5 seeded streams) and `example.sangam.ratelimit.LimiterModelDump` (5 traces, every algorithm). Each case prints its parameters in the JS models' terms, and `tools/compare-models.mjs` replays them with `src/shared/models`. It builds each solution with `./mvnw -q -B -DskipTests package` in a copy under `/projects/sandbox/.work/compare-models/` (or `$SD_COMPARE_DIR`), reuses the build while the solution's files are unchanged (`--rebuild` forces one), runs the dump with `java -cp target/classes`, and accepts `--only ring,quorum,lru,limiter` and `--json`. `tests/unit/estimates.test.mjs` uses `loadContent()` and the validator's `outputValue` and 2% tolerance, gives the estimator `COURSE.presets` as the page does, and also checks that every estimate question and sprint `ask` computes to a number.

## 11. API reference

Every model is a classic script in `src/shared/models/` that attaches to `globalThis.SDModels.<name>`; the estimator attaches `globalThis.SDEstimator`. In Node, import `00-core.js` first, then the models you need (and `estimator.js`): `await import('./src/shared/models/00-core.js')`. The estimator resolves `SDModels.core` when it is called, so the build may load it first. All results are plain JSON-safe data unless noted.

### Common shape of the simulators

| Function | Returns |
|---|---|
| `params` | the settings: `[{ key, type, default, min?, max?, options?, help }]`; these keys are the widget's embed keys |
| `create(config)` | a state object (keep it; it holds the random generator and queues, so it is not JSON) with `config` (normalised) and `warnings` |
| `step(state)` | the next event with a sentence, `{ text, kind, t?, … }`, or `null` at the end; events without news are skipped |
| `run(state, untilMs?)` | the list of events up to `untilMs` (simulated ms; default: to the end) |
| `snapshot(state)` | plain data for drawing, including `log` (the newest sentences, at most 60) and `done` |
| `simulate(config)` | `create` + `run` + `snapshot` (cache, quorum, shards, limiter) |

Every snapshot also carries `model` (the model's name) and `done`, and every module has `version` (1). States keep the newest `logLimit` sentences (`state.log`, `state.logCount`). The widget calls `run(state, t + Δ)` per animation frame and draws `snapshot(state)`; `step` drives the "Step" button and the `aria-live` log.

### `SDModels.core`

`rng(seed) → rand()` with `rand.uint32/int/range/pick/chance/exp/state`; `seedOf(seed)`; `hash32(str) → uint32`; `mix32(x) → uint32`; `zipf(n, s, rand) → () → rank`; `zipfTable(n, s) → Float64Array`; `zipfProb(n, s, k)`; `queue()`; `percentile(values, p)`; `sum`, `mean`, `clamp`, `round(x, dp)`; `config(params, given, name) → { config, warnings }`; `fmt` and `fmtNum`, `fmtCompact`, `fmtCount`, `fmtIndian`, `fmtInr`, `fmtBytes`, `fmtBytesPerSec`, `fmtBitsPerSec`, `fmtQps`, `fmtPct`, `fmtDuration` (§1).

```js
const r = SDModels.core.rng(42);   r();            // 0.6011037519201636
SDModels.core.hash32('foobar');                    // 3214735720 (0xbf9cf968)
SDModels.core.fmtInr(243220);                      // "₹2.43 lakh"
```

### `SDEstimator`

| Member | Meaning |
|---|---|
| `compute(inputs)` | every §2 output plus `writesPerDay`, `readsPerDay`, `peakIngressBps`, `sensitivity`, `summary`, `resolved`, `prices`, `pricesSource`, `warnings`; throws on bad inputs |
| `fromPreset(id, overrides?)` | `compute` on `COURSE.presets[id].inputs` merged with overrides (needs `SD.C.presets`) |
| `preset(id)` | the preset from `SD.C.presets`, or `null` |
| `check(guess, value)` | the factor-of-two check: `{ ok, ratio, low, high }` |
| `value(result, name)` | an output by path: `"costBreakdown.servers"`, `"storageByYear[4]"` |
| `format(name, value)` | display text by output unit: `"11.6K QPS"`, `"11.9 TB"`, `"1.93 MB/s (15.4 Mbit/s)"`, `"₹2.43 lakh"` |
| `inputs`, `outputs`, `defaults` | descriptors `{ name, label, kind, default, min?, max?, options?, help }` and `{ name, label, unit }` for building the form |
| `prices()`, `builtinPrices`, `pricePreset` | the default prices `{ prices, source }`, the built-in copy and the preset id `prices-2026-12` |
| `fmt` | `SDModels.core.fmt` |

```js
const r = SDEstimator.compute({ writesPerMonth: 100e6, readsPerWrite: 100, writeSize: 500 });
r.peakReadQps;      // 11574.07…
r.formulas[2];      // { name: "writeQps", formula: "3,333,333 writes a day ÷ 86,400 s = 38.58 writes/s", value: 38.58…, … }
r.driver.text;      // "doubling writesPerMonth (100,000,000 → 200,000,000) multiplies the monthly cost by 1.97 (…)"
```

### `SDModels.latency`

`compute(config)` → `{ config, warnings, rows: [{ id, hop, label, start, end, p50, p99, skipped, text }], totals: { p50, p99, p999, mean, sumP50, sumP99 }, dominant: { hop, label, p50, share }, dominantTail: { hop, label, excess }, roundTrips, rounds, rtt: { client, origin }, spec, log, assumptions }`; `spec` is a DIAGRAMS.md `timeline` spec (`id`, `title`, `alt`, `unit`, `rows`, `marks`). `create/step/run/snapshot` reveal one hop per step. Also `table` and `regions`.

### `SDModels.lb`

`create/step/run/snapshot` as above; `snapshot` → `{ t, done, algorithm, servers: [{ name, speed, weight, slow, alive, up, queue, busy, connections, served, errors, utilisation }], totals: { arrivals, completed, errors: { dead, timeout, rejected, noServer, total }, errorRate, p50, p99, p999, throughput }, buckets: [{ t, arrivals, completed, errors, p50, p99, queues: [per server], up: [per server] }], log }`. Faults from buttons: `kill(state, server, t?)`, `slow(state, server, factor, t?)`, `revive(state, server, t?)` (t defaults to now). `theory(config, 'even' | 'proportional')`. `algorithms` lists the five names. Example sentence: "Request 41 for user:42 went to server C (least connections: A 2, B 3, C 1, D 3)."

### `SDModels.cache`

`policies` lists `lru`, `lfu` and `wtinylfu`; `createPolicy(name, capacity, { doorkeeper })` → `{ get(key) → hit, put(key) → { evicted, admitted, dropped?, why }, has, remove, size, keys (most valuable first), position, clear, segments }` for `lru`, `lfu`, `wtinylfu` (the W-TinyLFU policy also has `segmentOf`, `sketch`, `windowCap`, `mainCap`, `protectedCap`; LFU has `frequency`). `sketch(capacity, opts)`; `replay(name, capacity, ops)` → `{ hits, evictions, size, order }`; `ops(seed, { count, keys, getShare, skewed })` (the stream `LruModelDump` replays). Simulation: `create/step/run/snapshot/simulate`, `flush(state, t?)`; `snapshot` → `{ t, done, policy, capacity, size, hitRatio, recent: { hitRatio, dbQps, stampede }, totals: { requests, hits, misses, coalesced, dbReads, evictions, rejected, expired, flushes }, stampede: { max, key, at }, dbInflight, segments, contents: [{ key, segment, frequency }], buckets: [{ t, requests, hits, hitRatio, dbReads, dbQps, evictions, stampede, size }], log }`.

### `SDModels.ring`

`position(s)`, `build(nodes, vnodes)` → `{ nodes, vnodes, points: [{ h, node, v }] }`, `owner(ring, key)`, `replicas(ring, key, n)`, `arcs(ring)` (integers adding up to 2^32), `shares(ring)`, `modulo(nodes, key)`, `rendezvous(nodes, key)`, `keys(seed, count)`, `loads(nodes, keys, route)`, `imbalance(loads)`, `moved(keys, before, after)` → `[{ key, from, to }]`, `compare({ nodes, vnodes, keys | keySeed + count, add?, remove? })` → `{ ring, modulo, rendezvous: { before, after, imbalanceBefore, imbalanceAfter, moved, movedShare }, expectedShare, … }`. Step-wise: `create`, `step` (places the next key), `run`, `addNode(state, id)`, `removeNode(state, id)` (both return the event with moved counts for all three schemes), `snapshot(state)` → `{ nodes, vnodes, points: [{ node, v, h, deg }], keys: [{ key, h, deg, node }], placed, total, shares, loads, imbalance, lastChange, log }`, `spec(state, { keys, id, title })` → a DIAGRAMS.md `ring` spec. `SPACE` is 2^32.

### `SDModels.quorum`

`create/step/run/snapshot/simulate`; `simulate(config)` → `{ reads: { [id]: 'fresh' | 'stale' | 'failed' }, writes: { [id]: 'ok' | 'failed' }, lost: [ids], snapshot, warnings }`; `snapshot` → `{ t, done, mode, n, r, w, overlap, nodes: [{ name, spare, up, latency, skew, versions, ts, hints: [{ for, write }] }], ops: [{ id, t, type, via, status, latency, ts, vv, acks, result, expected, class, conflict, repaired, lost }], reads: { total, fresh, stale, failed, conflicts }, writes: { total, ok, failed, lost }, log }`. `analyse(config)` → `{ overlap, canBeStale, notes }` (sentences for the learner's prediction, including why R + W > N is not linearizability). `schedule(seed, { n, count, writeShare, gapMs })`, `vvCompare(a, b)`.

### `SDModels.shards`

`create/step/run/snapshot/simulate`, `split(state, shard?)`, `rebalance(state)`; `snapshot` → `{ done, scheme, pattern, shards, cuts, routed, total, ids, loads, shares, rows, hottest: { index, shard, share, topKeys: [{ key, share }] }, imbalance, requests, readFanout, last: { kind, moved, rows, movedShare, trafficMoved }, log }`. `schemes` and `patterns` list the names.

### `SDModels.limiter`

`trace(seed, opts)` → `[{ i, t, key }]`; `limiter(algorithm, { limit, windowMs, capacity, refill })` → `{ tryAcquire(now) → { allowed, info }, memoryBytes(), state() }`; `decide(algorithm, params, trace)` → booleans; `maxInWindow(trace, decisions, windowMs)` → `{ max, at }`; `checkPolicy(trace, decisions, { limit, windowMs })` → `{ ok, max, at }`. Step-wise: `create/step/run/snapshot/simulate`; `snapshot` → `{ done, processed, total, policy, trace, results: { [algorithm]: { name, allowed, rejected, decisions (0/1), maxInWindow, maxAt, exceedsLimit, falseAllows, falseRejects, error, memoryBytes, memoryPerKey } }, memoryNote, log }` (the sliding log always runs, as the exact reference). `algorithms` and `names` list them.

### Widget embed keys

These are the `params` of each model (`{{widget:cache-sim stream=zipf skew=1.1 policy=lru}}`). Lists are comma-separated (`speeds="1,1,0.5"`, `kill="C@5000"`), booleans are `true`/`false`. The `estimator` widget takes `preset=<id>` plus any estimator input; the `canvas` and `mock` widgets have no model.

#### Scenario presets (`preset=<id>`)

Every simulator also takes `preset=<id>`: one of the scenarios offered as chips above the widget. The preset's settings go under the embed keys and keys given explicitly win, so `{{widget:quorum preset=fast readRepair=true}}` starts the "fast" scenario with read repair on. An unknown id is ignored (development builds list it in a note above the widget). The `estimator` takes the ids of `COURSE.presets` instead (`src/content/presets.yaml` and the pages' `presets:`).

| Widget | `preset=` | Scenario (chip label) | Settings it applies |
|---|---|---|---|
| `latency` | `cold` | First request, same city | `http=2 reuse=false zeroRtt=false dnsCached=false region=same-city edge=false requests=1` |
| | `warm` | Warm connection | as `cold` with `reuse=true dnsCached=true` |
| | `fra` | Frankfurt, no CDN | as `cold` with `region=mumbai-frankfurt` |
| | `edge` | Frankfurt via a CDN edge | `http=3 region=mumbai-frankfurt edge=true` (no reuse, no 0-RTT, DNS not cached, one request) |
| `lb-sim` | `uneven` | Uneven servers, round robin | `algorithm=round-robin speeds=1,1,0.75,0.5 rate=120`, no faults |
| | `kill` | Kill a server, least connections | `algorithm=least-connections speeds=1,1,1,1 rate=120 kill=C@5000 revive=C@14000` |
| | `slow` | A slow server, power of two choices | `algorithm=p2c speeds=1,1,1,1 slow=B*5@6000 rate=140` |
| | `hash` | Hot keys on a hash ring | `algorithm=consistent-hash speeds=1,1,1,1 rate=150 skew=1.2` |
| `cache-sim` | `zipf` | Zipf 1.1, LRU | `stream=zipf skew=1.1 policy=lru` |
| | `hot` | One hot key | `stream=hot hotShare=0.3 ttlMs=2000 policy=lru` |
| | `scan` | Scan pollution | `stream=scan skew=1 policy=lru` (the scan at request 3,000 touches 2,000 keys) |
| | `stampede` | Stampede after a flush | `stream=zipf skew=1.1 policy=lru rate=2000 requests=20000 flushAt=5000` |
| `ring` | `add-node` | A fifth node joins | `nodes=A,B,C,D vnodes=8 add=E` |
| | `one-point` | One point per node | `nodes=A,B,C,D vnodes=1 add=E` |
| | `many-points` | 100 points per node | `nodes=A,B,C,D vnodes=100 add=E` |
| | `node-fails` | Node C fails | `nodes=A,B,C,D vnodes=8 remove=C` |
| `quorum` | `overlap` | R + W > N | `n=3 r=2 w=2` |
| | `fast` | R = 1, W = 1 and a missed write | `n=3 r=1 w=1 crash=C@95-180 ops="w:A@0, r:C@20, w:A@100, r:B@140, r:C@250, r:C@350"` |
| | `skew` | Clock skew loses an update | `n=3 r=2 w=2 skew=0,0,-80 ops="w:A@0, w:C@40, r:B@200, r:A@300"` |
| | `sloppy` | Partition and hinted handoff | `n=3 r=2 w=2 sloppy=true spares=1 partition=B+C@0-400 ops="w:A@20, r:B@120, r:A@200, r:C@600"` |
| `shards` | `celebrity` | A celebrity on hash shards | `scheme=hash pattern=celebrity shards=8` |
| | `train` | Tatkal train on range shards | `scheme=range pattern=flash-train shards=8` |
| | `orders` | Time-ordered order ids | `scheme=range pattern=time-ordered shards=8` |
| | `uniform` | Uniform users (baseline) | `scheme=range pattern=uniform shards=8` |
| `rate-limiter` | `edge` | Bursts at window edges | `trace=edge count=120 burstSize=16 burstGapMs=10` |
| | `steady` | 15 a second against 10 | `trace=steady count=150 rate=15` |
| | `bursty` | Bursts after quiet spells | `trace=bursty count=128 burstSize=16 burstGapMs=10 quietMs=1500` |
| | `keys` | Memory for 50 keys | `trace=steady count=2000 rate=200 keys=50` |

Every `lb-sim` preset sets `servers=4 serviceMs=20` (skew 0.8 unless its row says otherwise) and clears the kills, slow-downs and restarts it does not schedule; every `cache-sim` preset starts from `keys=10000 capacity=100 requests=10000 rate=1000 dbMs=50 ttlMs=0 jitter=0 coalesce=false doorkeeper=false` and changes what its row shows; every `rate-limiter` preset also sets the policy `limit=10 windowMs=1000 capacity=10 refill=10`. The `ring`, `quorum`, `shards` and `rate-limiter` widgets open on their first scenario when the embed gives no keys; when it gives keys, they add a first chip ("This lesson's …") with the preset's settings (if any) under those keys. The `latency`, `lb-sim` and `cache-sim` widgets apply the preset's settings, then the keys, over the model defaults, and mark the chip whose settings match.

#### `latency` (`SDModels.latency`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `http` | enum (1.1 \| 2 \| 3) | `2` | HTTP version: 1.1 and 2 run over TCP + TLS 1.3; 3 runs over QUIC |
| `reuse` | bool | `false` | an open connection is reused: no DNS, TCP or TLS |
| `zeroRtt` | bool | `false` | TLS 1.3 / QUIC 0-RTT resumption: the request goes with the first flight |
| `dnsCached` | bool | `false` | the phone already has the DNS answer |
| `cacheHit` | bool | `true` | the service finds the value in Valkey; false adds a database read |
| `region` | enum (same-city \| mumbai-hyderabad \| mumbai-frankfurt) | `same-city` | where the client is relative to the Mumbai servers |
| `edge` | bool | `false` | TLS ends at a CDN edge in the client's city, which keeps warm connections to the origin |
| `lastMileMs` | number (0–200) | `15` | round trip of the access network (phone to the operator), added to every client round trip |
| `requests` | int (1–24) | `1` | requests sent in parallel to the same origin (HTTP/1.1 uses up to 6 connections) |
| `samples` | int (500–50000) | `10000` | Monte Carlo samples for the totals |
| `seed` | int | `7` | random seed for the samples |

#### `lb-sim` (`SDModels.lb`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `algorithm` | enum (round-robin \| weighted \| least-connections \| p2c \| consistent-hash) | `round-robin` | how the balancer picks a server |
| `servers` | int (3–8) | `4` | number of servers (named A, B, C, …) |
| `speeds` | numbers | `1,1,0.75,0.5` | relative speed per server (1 = serviceMs on average; 0.5 = twice as slow); missing entries are 1 |
| `weights` | numbers | `(empty)` | weights for the weighted algorithm; empty = proportional to speeds |
| `serviceMs` | number (1–2000) | `20` | mean service time of a speed-1 server (ms) |
| `rate` | number (1–5000) | `120` | arrivals per second (Poisson) |
| `keys` | int (1–100000) | `1000` | distinct request keys (user:1 … user:N), used by consistent-hash |
| `skew` | number (0–3) | `0.8` | Zipf exponent of the key popularity (0 = uniform) |
| `vnodes` | int (1–500) | `50` | virtual nodes per server on the consistent-hash ring |
| `hcIntervalMs` | number (50–30000) | `1000` | active health-check interval per server (ms) |
| `hcFails` | int (1–10) | `3` | consecutive failed checks before a server is marked down |
| `hcRises` | int (1–10) | `2` | consecutive passed checks before a server is marked up again |
| `timeoutMs` | number (10–60000) | `1000` | client time-out: a response after this counts as an error |
| `queueLimit` | int (1–10000) | `100` | requests that may wait per server; beyond it the server rejects (503) |
| `durationMs` | number (1000–600000) | `20000` | simulated time for run(state) without a limit |
| `bucketMs` | number (50–10000) | `500` | width of one time-series bucket (ms) |
| `kill` | list | `(empty)` | scheduled kills: "C@5000" kills server C at 5 s (comma-separated) |
| `slow` | list | `(empty)` | scheduled slow-downs: "B*4@8000" makes B four times slower at 8 s |
| `revive` | list | `(empty)` | scheduled restarts: "C@12000" |
| `seed` | int | `11` | random seed (arrivals, service times, keys, p2c picks) |
| `logLimit` | int (10–100000) | `300` | log sentences kept in the state (the newest) |

#### `cache-sim` (`SDModels.cache`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `policy` | enum (lru \| lfu \| wtinylfu) | `lru` | eviction policy |
| `capacity` | int (1–100000) | `100` | items the cache holds |
| `keys` | int (1–1000000) | `10000` | distinct keys in the stream (item:1 … item:N) |
| `stream` | enum (uniform \| zipf \| hot \| scan) | `zipf` | key stream: uniform, zipf (skew), hot (one key takes hotShare), scan (zipf plus a one-off sequential scan) |
| `skew` | number (0–3) | `1` | Zipf exponent for zipf and scan streams |
| `hotShare` | number (0–1) | `0.3` | share of requests for item:1 in the hot stream |
| `scanAt` | int (0–…) | `3000` | request number where the scan starts (scan stream) |
| `scanLength` | int (1–…) | `2000` | distinct keys the scan touches once each |
| `scanShare` | number (0–1) | `0.5` | share of requests during the scan that belong to it |
| `requests` | int (1–2000000) | `10000` | requests to simulate |
| `rate` | number (1–1000000) | `1000` | requests per second (Poisson arrivals) |
| `ttlMs` | number (0–…) | `0` | time to live of a cached item (0 = no expiry) |
| `jitter` | number (0–1) | `0` | TTL jitter: each TTL is ttlMs × (1 + jitter × u), u uniform in [0, 1) |
| `dbMs` | number (0–10000) | `50` | time one database read takes (fixed) |
| `coalesce` | bool | `false` | request coalescing (single-flight): concurrent misses for one key share one database read |
| `doorkeeper` | bool | `false` | W-TinyLFU only: put a doorkeeper Bloom filter in front of the sketch |
| `flushAt` | numbers | `(empty)` | times (ms) at which the cache is emptied, for example 5000 |
| `bucketMs` | number (10–…) | `250` | width of one time-series bucket (ms) |
| `seed` | int | `3` | random seed of the stream and arrival times |
| `logLimit` | int (10–100000) | `300` | log sentences kept in the state (the newest) |

#### `ring` (`SDModels.ring`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `nodes` | list | `A,B,C,D` | node ids, comma-separated |
| `vnodes` | int (1–1000) | `8` | virtual nodes (points) per node |
| `replication` | int (1–9) | `3` | replicas per key (the owner plus the next distinct nodes clockwise) |
| `keys` | int (1–200000) | `1000` | number of keys placed on the ring |
| `keySeed` | int | `42` | seed of the generated keys (user:<number>) |
| `add` | string | `(empty)` | a node to add when the widget first runs (shows moved keys) |
| `remove` | string | `(empty)` | a node to remove when the widget first runs |
| `logLimit` | int (10–100000) | `300` | log sentences kept in the state (the newest) |

#### `quorum` (`SDModels.quorum`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `n` | int (1–7) | `3` | home replicas (A, B, C, …) |
| `r` | int (1–7) | `2` | responses a read waits for |
| `w` | int (1–7) | `2` | acknowledgements a write waits for |
| `latency` | numbers | `5,10,40` | one-way latency of each home replica to the backbone (ms); missing entries are 10 |
| `jitter` | int (0–1000) | `5` | extra random delay per message, 0 … jitter ms |
| `skew` | numbers | `(empty)` | clock offset of each home replica (ms), for example 0,0,-80 |
| `mode` | enum (lww \| vv) | `lww` | conflict handling: last-writer-wins timestamps or version vectors (siblings) |
| `sloppy` | bool | `false` | sloppy quorum: writes go to spares when a home replica is unreachable (hinted handoff) |
| `spares` | int (0–3) | `1` | spare nodes for sloppy quorums (S1, S2, S3) |
| `spareLatency` | int (0–1000) | `5` | one-way latency of each spare (ms) |
| `readRepair` | bool | `false` | after a read, send the newest version to responders that returned an older one |
| `timeoutMs` | int (1–60000) | `200` | how long a coordinator waits for W acknowledgements or R responses |
| `handoffMs` | int (10–60000) | `100` | how often spares try to hand hints back |
| `crash` | list | `(empty)` | crashes: "C@1000-3000" (node C is down from 1 s to 3 s); spares are S1, S2, S3 |
| `partition` | list | `(empty)` | partitions: "C@2000-4000" or "B+C@2000-4000" cuts those nodes off from the rest |
| `ops` | list | `(empty)` | an explicit schedule: "w:A@0, r:B@40" (write via A at 0 ms, read via B at 40 ms); empty = seeded |
| `count` | int (1–10000) | `12` | operations in the seeded schedule |
| `writeShare` | number (0–1) | `0.5` | share of writes in the seeded schedule |
| `gapMs` | int (1–60000) | `60` | mean gap between seeded operations (ms) |
| `settleMs` | int (0–600000) | `1000` | time after the last operation for hints and repairs to finish |
| `key` | string | `cart:u_kavya` | the key (shown in the log only) |
| `seed` | int | `5` | random seed (schedule, then message jitter) |
| `logLimit` | int (10–100000) | `400` | log sentences kept in the state (the newest) |

#### `shards` (`SDModels.shards`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `scheme` | enum (range \| hash \| compound \| write-sharding) | `hash` | partitioning scheme |
| `pattern` | enum (uniform \| celebrity \| flash-train \| time-ordered) | `celebrity` | traffic pattern |
| `shards` | int (2–32) | `8` | number of shards at the start |
| `requests` | int (100–500000) | `20000` | requests in the seeded sample |
| `users` | int (10–100000000) | `100000` | users in the key space (uniform and celebrity) |
| `celebrity` | int (1–…) | `4242` | the celebrity's user id |
| `celebrityShare` | number (0–1) | `0.3` | share of all requests that go to the celebrity |
| `trains` | int (2–20000) | `200` | trains open for booking in the 10:00 window (flash-train) |
| `hotShare` | number (0–1) | `0.4` | share of flash-train requests for the one hot train and class |
| `merchants` | int (1–10000000) | `1000` | merchants that own the time-ordered orders (the compound key's first part) |
| `suffixes` | int (2–64) | `8` | write-sharding: suffixes per key (reads fan out to all of them) |
| `seed` | int | `9` | random seed of the sample |
| `logLimit` | int (10–100000) | `300` | log sentences kept in the state (the newest) |

#### `rate-limiter` (`SDModels.limiter`)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `algorithms` | list | `token-bucket,leaky-bucket,fixed-window,sliding-log,sliding-window-counter` | limiters to run side by side on the same trace |
| `limit` | int (1–1000000) | `10` | requests allowed per window (window algorithms) |
| `windowMs` | int (1–86400000) | `1000` | window length (ms) |
| `capacity` | number (1–1000000) | `10` | token bucket size and leaky bucket queue size |
| `refill` | number (0–1000000) | `10` | token bucket refill and leaky bucket leak rate (per second) |
| `trace` | enum (steady \| bursty \| edge) | `edge` | request trace: steady (Poisson-like), bursty (bursts then quiet), edge (bursts across window edges) |
| `count` | int (1–1000000) | `120` | requests in the trace |
| `rate` | number (0.001–100000) | `15` | average requests per second (steady trace) |
| `burstSize` | int (1–100000) | `16` | requests per burst (bursty and edge traces) |
| `burstGapMs` | int (1–60000) | `10` | gap inside a burst (ms) |
| `quietMs` | int (0–3600000) | `1500` | quiet time between bursts (bursty trace; plus a random part of the same size) |
| `keys` | int (1–100000) | `1` | API keys in the trace (each key has its own limiters) |
| `seed` | int | `21` | random seed of the trace |
| `logLimit` | int (10–100000) | `300` | log sentences kept in the state (the newest) |

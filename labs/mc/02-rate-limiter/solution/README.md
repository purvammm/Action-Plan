# Rate limiter: model solution (lesson 9.8)

Five rate limiters behind one interface, an injected `java.time.Clock`, and per-key limiters with idle eviction, in
plain Java 25 (Maven wrapper, JUnit 6, AssertJ).

## Run it

```bash
./mvnw -q -B verify     # compile and run the tests
./mvnw -q exec:java     # a short demo: one API key sends a burst across a window edge
./mvnw -q exec:java -Dexec.mainClass=example.sangam.ratelimit.LimiterModelDump   # JSON for the cross-check
```

On Windows, use `mvnw.cmd` instead of `./mvnw`.

## What is here (`src/main/java/example/sangam/ratelimit`)

| Class | What it does |
|---|---|
| `RateLimiter` | the interface: `boolean tryAcquire()` |
| `TokenBucket` | bursts up to the capacity, refills at a steady rate |
| `LeakyBucket` | the leaky bucket used as a meter (the same decisions as a token bucket with the same numbers) |
| `FixedWindow` | one counter per window; lets twice the limit through around a window edge |
| `SlidingLog` | exact: the timestamps of the last window's requests |
| `SlidingWindowCounter` | two counters, with the previous window weighted by its overlap |
| `KeyedRateLimiter` | one limiter per key in a `ConcurrentHashMap`, with `evictIdle()` |
| `ManualClock` | a clock that moves only when told to, for tests and replays |
| `Trace`, `LimiterModelDump` | seeded request traces and every limiter's decisions, as JSON |
| `Main` | the demo |

Every limiter reads the time from its `Clock`, so the tests set the time instead of sleeping. Each limiter is
thread-safe (`synchronized`); the concurrency tests check that eight threads never get more than the limit.

## Cross-check with the course widget

From the repository root, `node tools/compare-models.mjs` builds a copy of this folder, runs `LimiterModelDump` and
replays the same traces through the rate-limiter widget's model (`src/shared/models/70-limiter.js`); it fails if any
decision differs.

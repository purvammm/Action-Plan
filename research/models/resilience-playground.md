# Model: resilience playground (`resilience-playground`, lesson 11.4)

The simulator in `src/widgets/resilience-playground.js` is a seeded discrete-event simulation of one
checkout path, client → gateway → order-service → payment-service → PaySetu, over 120 simulated seconds
with an incident at PaySetu from 30 s to 90 s. It is a model, not a recording: the policies follow lesson
11.4, its recorded runs and `labs/m11-saga`; PaySetu's behaviour is an assumption, stated below. Written on
29 December 2026.

## 1. Traffic and PaySetu

| Parameter | Value | Why |
|---|---|---|
| Checkouts | a Poisson stream of 10, 15 or 20 (default) a second | the learner's choice; a Poisson stream has realistic bursts. Capped at 20 because the worst setting (every layer retrying against a slow PaySetu, about 128,000 events) took 73 to 89 ms in Node 24 on the shared build machine at 20 a second, and 180 to 230 ms at 40. Re-measured on 29 December 2026 after the numbers below were added: 67 to 107 ms for that setting, and 95 to 102 ms for the most expensive numbers (a 200 ms read timeout with every layer retrying, about 196,000 events). The machine is shared with other builds, so these timings are noisy |
| PaySetu, healthy | answer time log-normal with median 150 ms and σ 0.4, no errors | gives a p99 of about 380 ms, matching lesson 11.4's "PaySetu p99 is 400 ms" |
| PaySetu, during the incident | median answer time 100 to 3,000 ms and a share of calls (0 to 100 %) that fail fast with 503 after 50 ms | the learner's sliders; the presets are 1.5 s with no errors, 70 % errors at 200 ms, and every call 503 |
| PaySetu under load | serves 60 calls at once; with more in flight, each new call is slower by the ratio in flight / 60, at most 4 times | an assumption, so that retries and abandoned calls cost PaySetu something, as in the double-charge incident ("the extra load kept it slow"). PaySetu keeps working on calls whose caller has given up. |
| Hops between our services | 5 ms each way | small next to PaySetu |

## 2. Policies

| Setting | Value in the model | Source |
|---|---|---|
| Timeouts | gateway → order-service 1.8 s, order-service → payment-service 1.5 s, payment-service → PaySetu 1 s; off means no timeouts at all, Boot's default for HTTP clients | lesson 11.4 ("the gateway allows 1.8 s ... payment 1 s", "Boot sets no HTTP client timeouts by default"), its model answer ("order-service waits at most 1.5 s for payment-service"), `paysetu.read-timeout=1s` in the lab |
| Retries | two per layer (3 attempts), on 503 and timeouts only; "payment-service only" or "every layer" | lesson 11.4's recorded storm: three layers each retrying twice |
| Back-off | 200 ms, then 400 ms (multiplier 2) | the lab's Resilience4j retry (`wait-duration=200ms`, `exponential-backoff-multiplier=2`) |
| Jitter | each wait moved uniformly by up to ±50 % | the lab's `randomized-wait-factor=0.5` |
| Retry budget | per layer, a token bucket: each call adds 0.1 token, a retry spends 1, at most 10 tokens saved | lesson 11.4: "retries may add at most, say, 10 % to a dependency's normal traffic" |
| Circuit breaker | around payment-service's PaySetu calls: count-based window of 10, at least 5 calls, opens at 50 % failures (503s and timeouts), open for 2 s, then half-open with 2 trial calls, which close it if fewer than half fail; no automatic transition, so the first call after 2 s moves it to half-open; open or half-open with its trials taken, calls fail at once (`CallNotPermittedException`) | the recorded `paysetu` breaker of lesson 11.4 and `payment-service.properties` in the lab |
| Bulkhead | at most 20 PaySetu calls in flight from payment-service; the next is rejected at once | lesson 11.4's table ("20 concurrent PaySetu calls"), `@ConcurrencyLimit(limit = 20, policy = REJECT)` in its model answer |
| Fallback | a call failed fast by the breaker or the bulkhead makes payment-service answer `PENDING`; upstream layers do not retry it | lesson 11.4: "Here it returns `PENDING`, never a fake success"; the lab ignores `CallNotPermittedException` in its retry |
| Error propagation | when payment-service's attempts all fail, it answers 503; a timed-out call is a failure for the caller, while the work below it carries on (an orphan) | as in the recorded storm, where each layer saw the failure and retried |

### The learner's numbers

Lesson 11.4's exercise asks for numbers, so the panel *Your numbers* sizes the defences that the switches
turn on. Each value is rounded to its step and moved into its range; every ready-made setting puts all of
them back to the defaults.

| Number | Range | Default | Notes |
|---|---|---|---|
| Read timeout, payment-service → PaySetu | 200 to 3,000 ms, step 50 | 1,000 ms | the outer timeouts stay 1.8 s and 1.5 s; from 1.5 s up, order-service gives up first and the summary says so |
| payment-service: retries of a PaySetu call | 1 to 3 | 2 | used when only payment-service retries; with every layer retrying, each layer retries twice, as in the recorded storm, which also keeps the run's cost bounded |
| Breaker: sliding window | 2 to 100 calls | 10 | count-based |
| Breaker: minimum number of calls | 1 to 100 | 5 | as in Resilience4j 2.4.0's `CircuitBreakerMetrics`, a count-based window uses the smaller of the minimum and the window size |
| Breaker: failure-rate threshold | 1 to 100 % | 50 % | opens when the rate is equal to or above it |
| Breaker: wait in the open state | 500 to 30,000 ms, step 500 | 2,000 ms | |
| Breaker: trial calls when half-open | 1 to 10 | 2 | |
| Bulkhead: PaySetu calls in flight | 1 to 200 | 20 | |

The seed leaves these numbers out, so a change to a number alone keeps the customers' arrival times, which
are drawn first, and two runs differ by the policy. Lesson 11.4's model answer uses a time-based window
(30 s, at least 20 calls), a slow-call threshold and a 10 s wait; the model has only a count-based window
and no slow-call counting (section 6), so the defaults follow the lab's breaker instead.

## 3. What the charts show

- **Success rate**: per second of arrival, the share of checkouts that ended with PaySetu's capture. A fast
  `PENDING` is not a success; the text summary reports it separately.
- **Latency, p95**: per second of arrival, the 95th percentile of the time from the gateway receiving the
  checkout to the gateway answering.
- **Retry amplification**: per second of arrival, PaySetu calls per checkout, counting every call the
  checkout caused, orphaned retries included. The "at most" figure is the largest number of calls a single
  checkout caused.
- **Circuit-breaker state**: the breaker's state over time.

Every chart has a text summary for the three phases, and each step of the stepper explains ten seconds in
words: outcomes, p95, calls, timeouts, 503s, retries, budget refusals, breaker changes, rejections and
PaySetu's load.

## 4. Determinism

The random numbers come from `U.rng` (mulberry32), seeded with `U.hash` (FNV-1a) of the settings
(traffic, latency, errors and the six switches). The same settings always draw the same charts; the
browser test compares two runs.

## 5. Cross-checks against the recorded runs

- PaySetu down, every layer retrying twice, timeouts on: one checkout causes at most **27** PaySetu calls,
  the 3 × 3 × 3 of lesson 11.4's recorded storm ("one customer request -> 27 calls to PaySetu").
- The same with retries in payment-service only: at most **3** ("retries in one layer only -> 3 calls").
- The breaker opens only once at least 5 outcomes are recorded and half of them failed, the rule that
  opened the recorded breaker "at 3 of 6 recorded calls".

`tests/widgets/resilience-playground.spec.mjs` asserts the first two numbers, that the breaker opens for a
failing PaySetu and never without one configured, and the determinism. It also checks the learner's
numbers: the defaults written out change nothing; 3 retries in payment-service mean at most 4 calls while
every layer keeps 27; out-of-range values are moved into range; a 2 s read timeout lets more checkouts
through a 1.5 s PaySetu than 1 s does; a bulkhead of 5 rejects more than one of 20; a minimum above the
window size still opens the breaker; and a 10 s wait in the open state means fewer openings than 2 s.

## 6. Limitations

PaySetu's latency distribution, its capacity of 60 calls and the 4-times slowdown are assumptions chosen to
make retry storms visible, not measurements of a real provider. Load shedding at the gateway, rate limits,
slow-call counting in the breaker and Framework 7's `@ConcurrencyLimit` with `BLOCK` are not modelled.

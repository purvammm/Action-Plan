# Lab report: images, observability and load

Fill in the blanks with your own measurements; `verify.sh` checks that none is left. Your numbers
will differ from the course's, because they depend on your machine: what matters is before against after.

Machine: the course build machine, shared with other builds (Linux x86_64, 8 cores, 30 GB RAM, JDK 25.0.5)
Date: 2026-12-29

## 1. p95 before and after each fix

From `results/*.txt`, written by the k6 scripts (open model, 10 s warm-up, then the measured 30 s).

| Bug | Found with | Load | p95 before | p95 after |
|---|---|---|---|---|
| search hot spot | JFR | 60 searches a second for 30 s | 73.1 ms | 4.9 ms |
| checkout lock | thread dump | 40 orders a second for 30 s | 21,551.7 ms | 59.9 ms |

## 2. Evidence

- JFR, before the fix: the innermost `in.rasoirush` method in most samples was `SearchText.normalise`, in 51.6% of them (2,921 samples; `SearchText.terms` was on the stack in 66.0%).
- Thread dump, before the fix: 199 request threads were BLOCKED, waiting for the monitor of `in.rasoirush.order.PaySetuClient` (127, 198 and 199 in three dumps 8 s apart); k6 could not even send 657 of the 1,200 orders.
- The fix for the search hot spot, in one sentence: compute every product's search terms once, when `CatalogueSnapshot` loads the catalogue, so a search normalises only the query.
- The fix for the checkout lock, in one sentence: remove `synchronized` from `collect()` and give every call its own `Mac`, so the 50 ms PaySetu call no longer runs inside a lock and collects run side by side (up to 4 at once in the run).

## 3. Start-up times of catalogue-service

From `results/startup.txt`: the median of 5 starts to the first HTTP 200 on `/actuator/health/readiness`.

| Start | Time to first 200 on readiness | RSS |
|---|---|---|
| plain JVM (uber jar) | 4.30 s | 295 MB |
| JDK 25 AOT cache | 2.10 s | 299 MB |
| AOT cache + Spring AOT | 1.96 s | 266 MB |

## 4. What you would change before the IPL final

Ship the AOT cache with Spring AOT in the image (built by a training run in CI, checked with `-XX:AOTMode=on`), because new pods are ready in half the time during a scale-out. Keep a load test with a p95 threshold for search and checkout in CI, at the expected match-night arrival rate, so a regression like either bug fails the build. Add a client read timeout and a concurrency limit for PaySetu calls, so a slow provider cannot hold every Tomcat thread (the readiness review lab).

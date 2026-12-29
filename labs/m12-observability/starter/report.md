# Lab report: images, observability and load

Fill in the blanks with your own measurements; `verify.sh` checks that none is left. Your numbers
will differ from the course's, because they depend on your machine: what matters is before against after.

Machine: ___ (CPU, cores, RAM, operating system)
Date: ___

## 1. p95 before and after each fix

From `results/*.txt`, written by the k6 scripts (open model, 10 s warm-up, then the measured 30 s).

| Bug | Found with | Load | p95 before | p95 after |
|---|---|---|---|---|
| search hot spot | JFR | 60 searches a second for 30 s | ___ ms | ___ ms |
| checkout lock | thread dump | 40 orders a second for 30 s | ___ ms | ___ ms |

## 2. Evidence

- JFR, before the fix: the innermost `in.rasoirush` method in most samples was ___, in ___% of them.
- Thread dump, before the fix: ___ request threads were BLOCKED, waiting for the monitor of ___.
- The fix for the search hot spot, in one sentence: ___
- The fix for the checkout lock, in one sentence: ___

## 3. Start-up times of catalogue-service

From `results/startup.txt`: the median of 5 starts to the first HTTP 200 on `/actuator/health/readiness`.

| Start | Time to first 200 on readiness | RSS |
|---|---|---|
| plain JVM (uber jar) | ___ s | ___ MB |
| JDK 25 AOT cache | ___ s | ___ MB |
| AOT cache + Spring AOT | ___ s | ___ MB |

## 4. What you would change before the IPL final

___

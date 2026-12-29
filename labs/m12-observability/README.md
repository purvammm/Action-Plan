# Lab: Images, observability and load

Module 12 lab, after lesson 12.6 (Start-up time). About 60 minutes. Portfolio project P4. The course app shows the same page under Practice, Labs.

## Goal

A week before the IPL final, Rasoi Rush rehearsed match night: k6 sent the innings-break traffic to the release that went out on Friday. Catalogue search slowed down as soon as the load started, and checkouts stalled for many seconds while the order-service CPU stayed nearly idle. Two bugs came in with that release. Nobody knows where they are yet.

In this lab you run `catalogue-service` and `order-service` (Spring Boot 4.2.1 on Java 25, PostgreSQL 19) the way the platform team runs them on match night, and you find both bugs with evidence instead of guesses:

- **Metrics:** histogram buckets for `http.server.requests` and a `rasoi.checkout` timer that also times failures, scraped by Prometheus and drawn as RED panels in Grafana ([lesson 12.1](#/learn/m12/l12-1)).
- **Images:** a non-root OCI image of each service with JVM memory flags, built by Jib without a Docker daemon ([lessons 12.2](#/learn/m12/l12-2) and [12.3](#/learn/m12/l12-3)).
- **Traces:** OTLP from both services through the OpenTelemetry Collector to Tempo ([lesson 11.7](#/learn/m11/l11-7)).
- **Load and diagnosis:** k6 with an open model ([lesson 12.5](#/learn/m12/l12-5)), a JFR recording for the search hot spot and thread dumps for the checkout stall ([lesson 12.4](#/learn/m12/l12-4)), each fix proved by p95 before and after.
- **Start-up:** three start-up times of catalogue-service: the plain JVM, the JDK 25 AOT cache, and the AOT cache with Spring AOT ([lesson 12.6](#/learn/m12/l12-6)).

You write about 40 lines: two properties per service, a timer, four lines of Jib configuration and the two fixes. The rest of the hour goes on measuring, reading the evidence and recording it in `starter/report.md`.

**Done when:** `./verify.sh` ends with `PASS`, and `report.md` shows the p95 before and after each fix and three start-up times.

## Setup

You need JDK 25 (`java -version` prints 25; `jcmd` and `jfr` come with it), Docker, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) 2.4.0 and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under `~/rasoi-rush`), with Docker Desktop's WSL integration switched on. On macOS and Linux, use a normal terminal.

```console
$ cd labs/m12-observability
$ java -version
$ k6 version
$ docker compose version
```

| Path | What it is |
|---|---|
| `starter/` | your project: `catalogue-service` and `order-service` with one `./mvnw`, and `report.md`, which you complete |
| `solution/` | the reference solution, with its filled report and `results/` |
| `load/` | the k6 scripts: `search.js` and `checkout.js`, an open model with a 10 s warm-up |
| `paysetu-stub/PaySetuStub.java` | the PaySetu UPI sandbox: checks each request's HMAC signature, answers after 50 ms |
| `tools/` | `JfrHotspots.java` (a flame graph in numbers), `Startup.java` (start-up times), `OtlpSink.java` (used by `verify.sh`) |
| `compose.yaml` | profiles `db` (PostgreSQL 19), `obs` (Prometheus, Tempo, Collector, Grafana, configured from `../infra/obs`) and `apps` (the two images and the stub) |
| `verify.sh`, `verify.ps1` | the checks; `./verify.sh` checks `starter/` and takes about five minutes |

The system has three processes on your machine and four containers:

| Process | Port | What it does |
|---|---|---|
| catalogue-service | 8081 | keeps the 9,007 products in memory; `GET /products/{sku}`, `GET /products?sku=...`, `GET /products/search?q=...` |
| order-service | 8083 | `POST /orders`: prices the basket at catalogue-service, stores the order, sends a signed UPI collect request to PaySetu |
| PaySetu stub | 8089 | `POST /v1/collect` in 50 ms; `GET /stats` |
| Prometheus, Grafana, Tempo, Collector | 9090, 3000, 3200, 4317 and 4318 | scrape, draw, store traces, receive OTLP |

The `.java` files in `paysetu-stub/` and `tools/` need no build: JDK 25 runs a source file directly, as in `java tools/JfrHotspots.java`. Run every command from `starter/` unless a step says otherwise.

## Steps

### Step 1. Watch the starter fail its checks

Run the checks against the untouched starter. The first run downloads Maven, the dependencies and the `postgres:19` and `eclipse-temurin:25-jre` images, so it takes longer; later runs take about five minutes, most of it load tests and start-up measurements.

```console
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 54267
[FAIL] ./mvnw verify: 15 tests, 4 failed (20 s); first problems:
        CatalogueApiTest.prometheusScrapeHasHistogramBuckets:68 [http.server.requests histogram buckets for /products/search (step 2)] Expecting actual: "# HELP application_ready_time_seconds Time taken for t
        CheckoutApiTest.checkoutTimerHasBucketsAndAnOutcomeForFailuresToo:94 [rasoi.checkout bucket at the 100 ms SLO for a placed order (step 2)] Expecting actual: "# HELP application_ready_time_seconds Time
        PaySetuClientTest.signaturesStayCorrectWhenManyThreadsSign:92 [wrong signatures out of 80,000] Expecting AtomicInteger(4481) to have value: 0 but did not.
[PASS] layered jars: both list dependencies, spring-boot-loader, snapshot-dependencies, application
[FAIL] images: catalogue-service runs as root (no <user>); catalogue-service has no -XX:MaxRAMPercentage; order-service runs as root (no <user>); order-service has no -XX:MaxRAMPercentage; see step 3
[PASS] services: catalogue-service and order-service ready 4.5 s after launch; PaySetu stub and OTLP sink running
[FAIL] traces: no spans arrived in 15 s: set management.opentelemetry.otlp.endpoint=${OTLP_ENDPOINT:http://localhost:4318} (step 4)
[FAIL] metrics: http.server.requests buckets: catalogue 0, order 0 lines; rasoi.checkout bucket outcomes: '' (step 2)
[FAIL] search (bug 1): 60/s for 20 s, p95 13.8 ms, 0.0% failed; JFR: names normalised per request in 71.4% of 1,764 samples (step 5)
[FAIL] checkout (bug 2): 40/s for 20 s, p95 11840.2 ms, 0.0% failed, 261 never sent; collects in flight at PaySetu: at most 1; thread dump: 199 threads BLOCKED on in.rasoirush.order.PaySetuClient (step 6)
[PASS] start-up of catalogue-service (median of 3): plain JVM 3.60 s, AOT cache 1.83 s, AOT cache + Spring AOT 1.36 s
[FAIL] report.md: 19 values still blank (___); fill them in steps 5 to 7
[SKIP] observability stack and images in Docker: no Docker here (RR_EXTERNAL_SERVICES=true); with Docker this check loads both images, starts compose.yaml with profiles db, obs and apps, and asks Prometheus, Tempo and Grafana
FAIL
```

Each failing line names the step that fixes it. Four tests fail: neither scrape has histogram buckets, the checkout timer does not time rejected orders, and both tests of `PaySetuClientTest` fail. That class forces the checkout bug instead of hoping for it: its stub PaySetu answers in 200 ms, so twenty collects that wait for each other need four seconds (the recorded starter run printed `>> 20 collects at 200 ms each took 4131 ms, at most 1 at PaySetu at once`), and its second test signs 80,000 bodies from 16 threads at once. The two `bug` lines are the load tests, and their evidence is already in the output: 71.4% of the JFR samples were spent normalising product names, and 199 Tomcat threads waited for the monitor of `PaySetuClient`. Do not open those classes yet: steps 5 and 6 find the bugs the way you would in production. The start-up line passes already, because it only measures; its numbers move with the load on your machine.

### Step 2. Histograms for the RED panels

A p95 across pods needs histogram buckets, not client-side percentiles ([lesson 12.1](#/learn/m12/l12-1)). In both `application.properties` files, find `# STEP 2` and publish buckets for Boot's own timer, within the range you expect and with exact edges at your thresholds (50 ms and 300 ms for catalogue-service, 100 ms and 300 ms for order-service):

```properties title="catalogue-service/src/main/resources/application.properties"
management.metrics.distribution.percentiles-histogram.http.server.requests=true
management.metrics.distribution.minimum-expected-value.http.server.requests=1ms
management.metrics.distribution.maximum-expected-value.http.server.requests=10s
management.metrics.distribution.slo.http.server.requests=50ms,300ms
```

Then open `order-service/src/main/java/in/rasoirush/order/CheckoutService.java` and find `// STEP 2`. The timer is stopped only when an order succeeds, which is the blind spot of lesson 12.1. Start the sample before the `try`, keep a bounded `outcome` (`error`, then `rejected` for unknown SKUs, `payment_failed` before the PaySetu call, `placed` at the end), and stop it in `finally`:

```java title="CheckoutService.java (the end of place())"
        } finally {
            sample.stop(Timer.builder("rasoi.checkout")
                    .tag("store", order.storeCode())
                    .tag("outcome", outcome)
                    .publishPercentileHistogram()
                    .serviceLevelObjectives(Duration.ofMillis(100), Duration.ofMillis(300))
                    .minimumExpectedValue(Duration.ofMillis(5))
                    .maximumExpectedValue(Duration.ofSeconds(10))
                    .register(registry));
        }
```

The `store` tag is bounded because `PlaceOrder` accepts only the four dark stores. Run the two tests that check the scrape:

```console
$ ./mvnw -q test -Dtest='CatalogueApiTest,CheckoutApiTest' -Dsurefire.failIfNoSpecifiedTests=false
```

With Docker running, the tests start `postgres:19` with Testcontainers. To reuse the Compose database instead, start it with `docker compose -f ../compose.yaml --profile db up -d --wait` and `export RR_EXTERNAL_SERVICES=true` first.

### Step 3. Non-root images with memory flags, without Docker

Both `pom.xml` files configure Jib from `eclipse-temurin:25-jre`, pinned by digest. Find `<!-- STEP 3` in each and complete the `<container>` element: a numeric non-root user, and the memory flags that lesson 12.3 derives for a 768 MiB limit (60% for the heap leaves about 300 MB for threads, metaspace, the code cache and buffers):

```xml title="pom.xml (catalogue-service; order-service is the same with port 8083)"
          <container>
            <user>10001:10001</user>
            <ports><port>8081</port></ports>
            <jvmFlags>
              <jvmFlag>-XX:MaxRAMPercentage=60</jvmFlag>
              <jvmFlag>-XX:+ExitOnOutOfMemoryError</jvmFlag>
            </jvmFlags>
          </container>
```

Build both images as tar files and look inside, recorded in the course build sandbox:

```console
$ ./mvnw -q compile jib:buildTar
$ tar -xOf catalogue-service/target/jib-image.tar config.json | grep -oE '"(User|Entrypoint)":("[^"]*"|\[[^]]*\])'
"Entrypoint":["java","-XX:MaxRAMPercentage=60","-XX:+ExitOnOutOfMemoryError","-cp","@/app/jib-classpath-file","in.rasoirush.catalogue.CatalogueApplication"]
"User":"10001:10001"
$ java -Djarmode=tools -jar catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar list-layers
dependencies
spring-boot-loader
snapshot-dependencies
application
```

Jib needs no daemon, which is why it runs in CI and in the build sandbox. The entrypoint is an exec-form `java` command, so the JVM is PID 1 and receives `SIGTERM`. Two builds of the same input produced the same digest. To run the images, load them into Docker with `docker load -i catalogue-service/target/jib-image.tar` and `docker load -i order-service/target/jib-image.tar`; the `apps` profile of `compose.yaml` starts them, as the last check of `verify.sh` does. On Apple silicon, add `-Djib.arch=arm64`.

### Step 4. Traces, Prometheus and Grafana

Find `# STEP 4` in both `application.properties` files and send traces to the Collector, keeping metrics on Prometheus:

```properties
management.opentelemetry.otlp.endpoint=${OTLP_ENDPOINT:http://localhost:4318}
management.tracing.sampling.probability=1.0
management.otlp.metrics.export.enabled=false
```

Boot appends `/v1/traces` to the endpoint. Sampling every request suits a lab; production keeps the default of 0.1 or samples in the Collector. Now start the database and the observability stack, build, and start the stub and both services, each in its own terminal (from `starter/`):

```console
$ docker compose -f ../compose.yaml --profile db --profile obs up -d --wait
$ ./mvnw -q -DskipTests package
$ java ../paysetu-stub/PaySetuStub.java
$ java -jar catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar
$ java -jar order-service/target/order-service-0.1.0-SNAPSHOT.jar
```

Ananya orders two packs of toned milk and a paneer:

```console
$ curl -s -H 'Content-Type: application/json' -d '{"customer":"ananya","storeCode":"PNQ-BANER","upiId":"ananya@paysetu","lines":[{"sku":"RR-SKU-0042","quantity":2},{"sku":"RR-SKU-0107","quantity":1}]}' localhost:8083/orders; echo
{"orderRef":"RR-PNQ-2026-000001","totalPaise":15500,"status":"PAYMENT_REQUESTED","collectRef":"PSC-0000001"}
$ curl -s "localhost:8081/products/search?q=dahi&limit=2"; echo
{"query":"dahi","total":201,"items":[{"sku":"RR-SKU-0311","name":"Curd 400 g","category":"dairy","pricePaise":4500},{"sku":"RR-SKU-5987","name":"Indu Gold Curd 400 g","category":"dairy","pricePaise":6100}]}
```

Open three pages:

- Prometheus at `localhost:9090/targets`: the `rasoi-services` job shows 8081 and 8083 up, and the ports of services this lab does not run down. The Rules page lists the recording rules and alerts of lesson 12.1, loaded from `labs/infra/obs/rules`.
- Grafana at `localhost:3000`: Dashboards, Rasoi Rush, **Rasoi Rush: RED per service**. Rate, errors and p95 and p99 per URI, then the saturation row (threads by state, CPU, HikariCP, heap) and the checkout and search meters.
- Grafana, Explore, Tempo, with the TraceQL query `{ resource.service.name = "order-service" }`: Ananya's trace has the `http post /orders` span of order-service, its client spans to catalogue-service and PaySetu, and the `http get /products` server span of catalogue-service.

The course build sandbox has no Docker, so the same configuration files were run there as Prometheus 3.17.0, Tempo 3.1.2, Collector 0.167.0 and Grafana 13.4.1 binaries. The trace of one order, read back from Tempo's API, held these spans:

```console
$ curl -s localhost:3200/api/v2/traces/1657d1da3b3653962b12db50d6cac61b | jq -r '[.trace.resourceSpans[] | (.resource.attributes[] | select(.key=="service.name") | .value.stringValue) as $s | .scopeSpans[].spans[] | "\($s): \(.name)"] | unique | .[]'
catalogue-service: http get /products
order-service: http get
order-service: http post
order-service: http post /orders
```

### Step 5. Bug 1: the search hot spot, found with JFR

Record catalogue-service while k6 sends 60 searches a second, then read the recording. Find the process ID with `jcmd`:

```console
$ jcmd | grep catalogue
<pid> catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar
$ jcmd <pid> JFR.start name=search settings=profile duration=40s filename=$PWD/search.jfr
$ k6 run -q -e LABEL=search-before ../load/search.js
search-before: 1801 requests at 60/s for 30s, median 19.6 ms, p95 73.1 ms, p99 122.2 ms, failed 0.0%, never sent 0
```

`search.js` is an open model: `constant-arrival-rate` keeps sending 60 searches a second however slow the answers become, so the p95 includes the queueing that a closed test would hide. The numbers also went to `results/search-before.txt`; copy the p95 into the report. Then ask JFR where the CPU went:

```console
$ jfr view --width 110 hot-methods search.jfr | head -10

                                      Java Methods that Execute the Most

Method                                                                                        Samples Percent
--------------------------------------------------------------------------------------------- ------- -------
java.lang.AbstractStringBuilder.append(char)                                                      537  18.38%
in.rasoirush.catalogue.SearchText.normalise(String)                                               429  14.69%
in.rasoirush.catalogue.SearchText.terms(Product)                                                  302  10.34%
java.util.Arrays.copyOf(Object[], int)                                                            223   7.63%
jdk.internal.icu.impl.NormalizerImpl.decompose(...)                                               190   6.50%
$ java ../tools/JfrHotspots.java search.jfr
search.jfr: 2,921 execution samples (jdk.ExecutionSample)

Samples with the method anywhere on the stack (in.rasoirush):
   89.0%  in.rasoirush.catalogue.CatalogueController.search
   89.0%  in.rasoirush.catalogue.ProductSearch.search
   72.3%  in.rasoirush.catalogue.ProductSearch.lambda$search$0
   72.3%  in.rasoirush.catalogue.ProductSearch$$Lambda.0x00000000827168a8.test
   66.0%  in.rasoirush.catalogue.SearchText.terms
   51.6%  in.rasoirush.catalogue.SearchText.normalise
   14.7%  in.rasoirush.catalogue.ProductSearch$$Lambda.0x0000000082719310.apply
   14.7%  in.rasoirush.catalogue.ProductSearch.lambda$search$1

Samples by the innermost in.rasoirush method, the one closest to the CPU:
   51.6%  in.rasoirush.catalogue.SearchText.normalise
   28.4%  in.rasoirush.catalogue.SearchText.terms
    5.3%  in.rasoirush.catalogue.SearchText.matches
    2.1%  in.rasoirush.catalogue.ProductSearch.search
    1.0%  in.rasoirush.catalogue.ProductSearch.lambda$search$0
```

A third section, cut here, lists what was running inside the hottest method: `StringBuilder.append`, the method itself and the ICU decomposition.

`hot-methods` counts only the method that was running, so it shows a `StringBuilder` and the JDK's Unicode normaliser. `JfrHotspots` counts every frame on the stack, as a flame graph's widths do, and names the caller: two thirds of the samples were inside `SearchText.terms`, called from the `filter` lambda of `ProductSearch.search`. Open `ProductSearch.java`: for every search it rebuilds the search terms of all 9,007 products, decomposing each name, dropping accents and looking up Hinglish synonyms, so that "cafe" finds "Café Pahadi" and "dahi" finds curd. The terms of a product never change between two searches.

The fix: compute them once, when the snapshot loads. In `CatalogueSnapshot`, keep a `record IndexedProduct(Product product, List<String> terms)` per product, built with `SearchText.terms(p)` in the constructor, and let `ProductSearch` filter on `p.terms()`; sort on `p.terms().getFirst()`, the normalised name. Rebuild, restart catalogue-service, and measure again:

```console
$ k6 run -q -e LABEL=search-after ../load/search.js
search-after: 1801 requests at 60/s for 30s, median 3.4 ms, p95 4.9 ms, p99 8.1 ms, failed 0.0%, never sent 0
```

The p95 fell from 73.1 to 4.9 ms in the recorded runs. A JFR recording of the fixed service put 44.6% of its far fewer samples (704 instead of 2,921) in `SearchText.matches`, comparing strings, which is the work a search has to do.

### Step 6. Bug 2: the checkout stall, found with thread dumps

Start the checkout load in one terminal and take three thread dumps of order-service, eight seconds apart, in another:

```console
$ k6 run -q -e LABEL=checkout-before ../load/checkout.js
checkout-before: 300 requests at 40/s for 30s, median 16177.4 ms, p95 21551.7 ms, p99 21956.4 ms, failed 0.0%, never sent 657
```

```console
$ for n in 1 2 3; do sleep 8; jcmd <order-service pid> Thread.print > threads-$n.txt; done
$ grep -c 'java.lang.Thread.State: BLOCKED' threads-1.txt threads-2.txt threads-3.txt
threads-1.txt:127
threads-2.txt:198
threads-3.txt:199
$ grep -A2 'State: BLOCKED' threads-3.txt | grep -o 'waiting to lock <0x[0-9a-f]*> (a [^)]*)' | sort | uniq -c
    199 waiting to lock <0x00000006140c8238> (a in.rasoirush.order.PaySetuClient)
```

Only 300 orders were answered in 30 s, after up to 22 s each, and k6 could not even send 657 more because all its virtual users were waiting. Meanwhile Grafana's *JVM threads by state* panel showed BLOCKED threads climbing towards Tomcat's limit of 200 while CPU stayed low: requests stuck with idle CPU is the thread-dump case of lesson 12.4. Find the one thread that holds the monitor (`- locked <0x00000006140c8238>`) and one waiter. An excerpt of the recorded `threads-3.txt`, where `...` marks frames left out:

```text
"http-nio-51437-exec-109" #269 [1273] daemon prio=5 os_prio=0 cpu=10.55ms elapsed=20.93s tid=0x00007f2c7c07bce0 nid=1273 waiting on condition  [0x00007f2c4a8fb000]
   java.lang.Thread.State: WAITING (parking)
	...
	at java.util.concurrent.CompletableFuture.get(java.base@25.0.5.1/CompletableFuture.java:2093)
	at org.springframework.http.client.JdkClientHttpRequest.executeInternal(JdkClientHttpRequest.java:115)
	...
	at in.rasoirush.order.$Proxy95.collect(Unknown Source)
	at in.rasoirush.order.PaySetuClient.collect(PaySetuClient.java:37)
	- locked <0x00000006140c8238> (a in.rasoirush.order.PaySetuClient)
	at in.rasoirush.order.CheckoutService.place(CheckoutService.java:43)
	...

"http-nio-51437-exec-1" #50 [845] daemon prio=5 os_prio=0 cpu=164.77ms elapsed=74.11s tid=0x00007f2d754c8af0 nid=845 waiting for monitor entry  [0x00007f2d39e02000]
   java.lang.Thread.State: BLOCKED (on object monitor)
	at in.rasoirush.order.PaySetuClient.collect(PaySetuClient.java:36)
	- waiting to lock <0x00000006140c8238> (a in.rasoirush.order.PaySetuClient)
	at in.rasoirush.order.CheckoutService.place(CheckoutService.java:43)
	...
```

The holder waits for PaySetu's HTTP answer while it holds the lock of `PaySetuClient`, because `collect()` is `synchronized`. Every other checkout queues behind that one call: 50 ms each means at most 20 orders a second, and k6 sends 40. The comment says why the lock is there: one `javax.crypto.Mac` instance is shared, and `Mac` is not thread-safe. The lock is too wide, not unnecessary.

The fix keeps the signatures correct and takes the network call out of any lock. Remove `synchronized` from `collect()`, and give each call its own `Mac` in `sign()` (`Mac.getInstance("HmacSHA256")` and `init(key)` cost a few microseconds), or guard only the `Mac` with a lock of its own. Deleting `synchronized` alone is not enough: then sixteen threads share one `Mac`, and `PaySetuClientTest.signaturesStayCorrectWhenManyThreadsSign` finds hundreds to thousands of wrong signatures (911 to 4,481 of 80,000 in six recorded starter runs), which PaySetu would reject. Run the test, rebuild, restart order-service and measure (`...` stands for Flyway's log line before the test lines):

```console
$ ./mvnw -q test -pl order-service -Dtest=PaySetuClientTest
...
>> 20 collects at 200 ms each took 385 ms, at most 20 at PaySetu at once
>> 80000 signatures from 16 threads at once: 0 wrong
$ k6 run -q -e LABEL=checkout-after ../load/checkout.js
checkout-after: 1200 requests at 40/s for 30s, median 57.4 ms, p95 59.9 ms, p99 61.9 ms, failed 0.0%, never sent 0
```

All 1,200 orders were answered, with a p95 of 59.9 ms: PaySetu's 50 ms plus the catalogue call and two short transactions. The three thread dumps of the fixed service held 0 BLOCKED threads, and the stub served up to 4 collects at once.

### Step 7. Three start-up times

Build catalogue-service with the `native` profile of the starter parent, which runs Spring AOT (`process-aot`) and puts the generated bean definitions into the jar, then measure. Keep PostgreSQL running: the service migrates and loads its catalogue as it starts, as in production.

```console
$ ./mvnw -q -pl catalogue-service -Pnative -DskipTests package
$ java ../tools/Startup.java catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar
catalogue-service-0.1.0-SNAPSHOT.jar, median of 5 starts to the first 200 on /actuator/health/readiness
  plain JVM (uber jar)          4.30 s   RSS 295 MB
  JDK 25 AOT cache              2.10 s   RSS 299 MB
  AOT cache + Spring AOT        1.96 s   RSS 266 MB
Wrote results/startup.txt
```

`Startup.java` does what lesson 12.6's runs did. It extracts the jar with `-Djarmode=tools`, runs a training run with `-XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh`, and starts each variant five times, with `-XX:AOTMode=on` so that a cache that does not match would fail instead of being ignored. The AOT cache halved the time to the first 200; Spring AOT took off a little more. This service starts more slowly than the lesson's because it runs Flyway and reads 9,007 products before it is ready. The numbers were recorded on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026 while other builds ran; record your own in the report.

Stretch (optional): with GraalVM Community 25 installed, `./mvnw -pl catalogue-service -Pnative native:compile` builds a native executable, and `java ../tools/Startup.java catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar 5 catalogue-service/target/catalogue-service` adds a fourth row. Lesson 12.6 shows what the closed world costs; this lab's native build was not run in the course build sandbox.

### Step 8. Verify

Fill in `report.md`: every blank, from `results/*.txt`, the JFR and thread-dump findings and your machine. Stop the services and the stub (Ctrl+C), then run the checks from the lab folder:

```console
$ cd ..
$ ./verify.sh
```

Every line must be `[PASS]`, and the last line `PASS`. With Docker, the last check loads both images and starts the whole stack in containers; the services you started yourself must be stopped first, because the containers publish the same ports.

## Expected output

`./verify.sh solution`, recorded in the course build sandbox with PostgreSQL 19.0 provided from outside, so the Docker check is skipped there. On your laptop the first line reads `PostgreSQL 19 started with Docker Compose on port 5432`, the last check runs, and the times differ.

```console
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 47293
[PASS] ./mvnw verify: 15 tests in 2 services, 0 failed (19 s)
[PASS] layered jars: both list dependencies, spring-boot-loader, snapshot-dependencies, application
[PASS] images: 2 OCI tarballs from Jib, no Docker daemon (catalogue-service 141 MB, order-service 143 MB); user 10001:10001, -XX:MaxRAMPercentage set
[PASS] services: catalogue-service and order-service ready 6.2 s after launch; PaySetu stub and OTLP sink running
[PASS] traces: the order's trace 4bf92f35... has 4 spans from order-service and catalogue-service (OTLP/HTTP)
[PASS] metrics: http.server.requests buckets on both services (126 and 189 lines), rasoi.checkout buckets for outcomes: placed rejected
[PASS] search (bug 1): 60/s for 20 s, p95 4.1 ms, 0% failed; JFR: names normalised per request in 0.0% of 585 samples
[PASS] checkout (bug 2): 40/s for 20 s, p95 63.0 ms, 0% failed; collects in flight at PaySetu: up to 4; thread dump: 0 request threads BLOCKED
[PASS] start-up of catalogue-service (median of 3): plain JVM 3.52 s, AOT cache 1.74 s, AOT cache + Spring AOT 1.36 s
[PASS] report.md: p95 search 73.1 -> 4.9 ms, checkout 21551.7 -> 59.9 ms; start-up 4.30 s, 2.10 s, 1.96 s
[SKIP] observability stack and images in Docker: no Docker here (RR_EXTERNAL_SERVICES=true); with Docker this check loads both images, starts compose.yaml with profiles db, obs and apps, and asks Prometheus, Tempo and Grafana
PASS
```

The same output is in `expected-output.txt`.

## Verify

`./verify.sh` checks `starter/` and `./verify.sh solution` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with `pwsh ./verify.ps1` or `pwsh ./verify.ps1 solution`; in the recorded run it printed the same lines as `verify.sh`.

| Line | What it checks |
|---|---|
| `./mvnw verify` | the build and all 15 tests of both services, including `PaySetuClientTest` |
| `layered jars`, `images` | both jars list the four Boot layers; `jib:buildTar` builds both images, as user `10001:10001` with `-XX:MaxRAMPercentage` |
| `services`, `traces` | both services start with your configuration; one order sent with a known `traceparent` reaches `OtlpSink`, a stand-in for the Collector, from both services |
| `metrics` | histogram buckets for `http.server.requests` on both services, and `rasoi.checkout` buckets for placed and rejected orders |
| `search (bug 1)` | 60 searches a second for 20 s under JFR: no failures, p95 below 100 ms, and under 5% of the samples in per-request normalising (`SearchText.terms` or `Normalizer.normalize` on the stack) |
| `checkout (bug 2)` | 40 orders a second for 20 s: no failures, p95 below 1 s, PaySetu serving 2 or more collects at once, and at most 2 request threads BLOCKED in a thread dump |
| `start-up` | the three start-up times, measured again with `tools/Startup.java` (median of 3) |
| `report.md` | no blank left, and p95 after each fix lower than before |
| `observability stack` | with Docker only: both images run in Compose, Prometheus scrapes both, Tempo holds the order's trace from both services, Grafana has the RED dashboard |

The p95 limits are generous on purpose, so a busy laptop does not fail a correct fix. The deciding evidence is the same as in steps 5 and 6: where the JFR samples are, how many collects PaySetu serves at once, and what the thread dump shows. If your laptop cannot sustain the default rates, lower `SEARCH_RATE` and `CHECKOUT_RATE` in `.env`.

## If it fails

### `signaturesStayCorrectWhenManyThreadsSign ... [wrong signatures out of 80,000]`

You removed the lock but kept the one `Mac` that every request shares. `Mac.doFinal` updates internal buffers, so two threads that sign at once corrupt each other's result; six recorded starter runs had 911 to 4,481 wrong signatures out of 80,000, and PaySetu answers such requests with 401. Create the `Mac` inside `sign()`, or keep a lock around the `Mac` only, never around the HTTP call.

### `traces: no spans arrived in 15 s`

The services do not export spans to the address `verify.sh` gives them. Check that both `application.properties` files say `management.opentelemetry.otlp.endpoint=${OTLP_ENDPOINT:http://localhost:4318}`: a fixed URL ignores the `OTLP_ENDPOINT` variable, and the Boot 3 property `management.otlp.tracing.endpoint` no longer exists in Boot 4.2. If Tempo shows no traces when you run the stack yourself, check that the Collector is up (`docker compose -f ../compose.yaml ps`) and that nothing else uses port 4318.

### Prometheus shows `host.docker.internal:8081` down although the service runs

Prometheus runs in a container and reaches your services through `host.docker.internal`. On Linux with Docker Engine, `extra_hosts: host-gateway` provides that name; a host firewall can still block the bridge network. With Docker Desktop and services started inside WSL 2, the containers may not reach ports opened in WSL: switch WSL to mirrored networking (`networkingMode=mirrored` under `[wsl2]` in `.wslconfig`, then `wsl --shutdown`), or run the services as containers with `docker compose -f ../compose.yaml --profile db --profile obs --profile apps up -d --wait`, which publishes 8081 and 8083 on the host.

### `search (bug 1)` still fails after your fix, with `names normalised per request` above 5%

Something still normalises product names for every request. A common half-fix moves `SearchText.terms(p)` into the sort or into a cache keyed by the query: the first search for each word still pays for all 9,007 products, and the sort calls it again for every comparison. Compute the terms once per product when `CatalogueSnapshot` loads, and run `java ../tools/JfrHotspots.java search.jfr` again to see what is left on the stack.

### `k6 ... could not open 'results/search-before.txt'` or many iterations `never sent`

k6 writes its summary to `results/` relative to the directory you run it from and does not create the folder: run the scripts from `starter/`. Many iterations never sent on the fixed service means k6 ran out of virtual users because answers came slowly; on a slow laptop lower the rate, for example `k6 run -q -e RATE=30 ...`, and use the same rate before and after a fix.

## Clean up

Stop the services and the stub with Ctrl+C, then stop and delete the containers and their data, and see what Docker keeps on disk:

```console
$ docker compose -f ../compose.yaml --profile "*" down -v
$ docker system df
```

`verify.sh` already ends with `docker compose down -v`. The service images stay in Docker after the last check; remove them with `docker image rm rasoirush/catalogue-service:0.1.0-SNAPSHOT rasoirush/order-service:0.1.0-SNAPSHOT`, and the observability images (about 1 GB together) with `docker image rm` when you need the space. `./mvnw clean` deletes the jars, the image tar files and the extracted start-up layouts. Delete `search.jfr` and the `threads-*.txt` files, which contain stack traces of your machine. Nothing here runs in the cloud, so there is no bill to stop.

## Reflection

PaySetu answers in 50 ms. With the old lock, how many orders a second could one order-service pod place, whatever its CPU, and how many Tomcat threads were busy at 40 a second after the fix? If PaySetu slowed to 2 s during the innings break, what would protect order-service now that nothing serialises the calls: a read timeout, a concurrency limit, or both (lessons 11.4 and 12.5)?

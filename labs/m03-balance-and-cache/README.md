<!-- Generated from src/content/m03/lab.yaml by tools/gen-lab-docs.mjs; edit the YAML -->

# Lab: balance and cache

Module 3, *Load balancing, CDNs and caching* · 60 minutes · Memory: About 1.5 GB

## Goal

It is the evening of the T20 final, and SangamEats' menu catalogue must survive the innings break. You run three instances of a Java 25 catalogue service behind HAProxy 3.4, with PostgreSQL 19 as the source of truth and Valkey 9.2 as the cache, and you measure every change with the lab's Java load generator:

1. **Balance.** With one instance in slow mode, compare round robin and least connections (lesson lesson 3.1, *Load balancers*).
2. **Survive a crash.** Add active health checks, kill an instance in the middle of a run, and show that no request fails once HAProxy has marked it down.
3. **Cache.** Write cache-aside with a TTL and delete-on-write (lesson lesson 3.4, *Caching patterns, invalidation and eviction*), then request coalescing, so that a replayed stampede on `menu:42` reaches PostgreSQL once (lesson lesson 3.5, *Cache failure modes*).

The recorder writes every scenario to `results/results.csv` and `results/results.md`: p50, p95, p99 and errors per scenario, the slow instance's share, the moment HAProxy noticed the crash, and the database calls of the stampede. `verify.sh` reads those files. Each number answers an interview follow-up: "what happens when one server is slow?", "how many requests fail when a pod dies?", "what does your cache save at p95?", "what stops a stampede?".

## Set-up

You need the course set-up: Windows 11 with WSL 2 and Ubuntu 26.04, JDK 25 inside WSL, and Docker Desktop with the WSL 2 back end (or Docker Engine inside WSL). Work in the Linux file system (`~/sangam`), not under `/mnt/c`.

```bash
java -version                 # 25.0.5.1 or later
docker compose version        # Compose v2 or later
```

- **Memory: about 1.5 GB.** Six containers: PostgreSQL 19.0, Valkey 9.2.2, HAProxy 3.4.10 and the catalogue three times (one `eclipse-temurin:25.0.5.1_2-jre` image started three times). Their limits in `compose.yaml` add up to 1.7 GB; on the course's build machine the three JVMs peaked at 200 to 250 MB each, HAProxy at 34 MB, and the recorder, which runs on your machine, at 470 MB.
- **Downloads: about 380 MB once.** The four images, plus Maven 3.9.16, JUnit, AssertJ, the PostgreSQL JDBC driver and Jedis 8.1.0 from Maven Central on the first build. Pull the images before the session: `docker compose pull`.
- **Ports.** Everything is published on 127.0.0.1 only: 8080 (HAProxy), 8404 (its statistics page) and 8091 to 8093 (the three instances). Stop anything else that uses them first; a Spring Boot app on 8080 is the usual suspect.
- **Nothing leaves your machine.** The load generator sends its requests only to these containers.

Download the lab files with **Download lab files** at the top of this page (`m03-balance-and-cache.zip`), or take `labs/m03-balance-and-cache` from the course repository, and unpack them in your Linux home folder:

```bash
mkdir -p ~/sangam/labs && cd ~/sangam/labs
explorer.exe .     # opens this folder in Windows: drag the downloaded zip into it
unzip -o m03-balance-and-cache.zip && cd m03-balance-and-cache/starter
```

The steps run from `starter/`; `docker compose` finds `compose.yaml` in the folder above. On macOS or Linux the commands are the same. From PowerShell 7 on Windows the `java` and `docker compose` commands are the same too; three things change. Where a step builds with `(cd catalogue && sh mvnw -q -B package -DskipTests)`, run `Push-Location catalogue; .\mvnw.cmd -q -B package -DskipTests; Pop-Location`. Verify with `pwsh ./verify.ps1` instead of `bash verify.sh`. And to run the model solution, set `$env:LAB_SIDE = 'solution'` before `docker compose up -d` instead of writing `LAB_SIDE=solution` in front of it.

## Steps

### 1. Build the catalogue and start the containers

The starter is a complete service with the interesting parts left out. `catalogue/` is one Maven project with two programs in one jar: the service (`serve`), and the load generator and recorder (`record`).

```bash
(cd catalogue && sh mvnw -q -B package -DskipTests)    # target/catalogue.jar and its libraries in target/lib
docker compose up -d
docker compose ps                                     # postgres, valkey, app1, app2, app3, haproxy: running
docker compose logs app1 | tail -2
```

```text
app1 listening on 0.0.0.0:8080: menus from PostgreSQL postgres:5432/catalogue (10 connections, 20 ms a query), cache Valkey valkey:6379 (PONG), slow mode off, admin endpoints on, Java 25.0.5.1+2-LTS
```

Use `sh mvnw` rather than `./mvnw`: the zip from the course page does not keep the executable bit. The three app containers mount `catalogue/target` and run the same jar, so after every rebuild `docker compose restart app1 app2 app3` puts the new code live. The first instance to start creates the tables and loads 2,000 restaurants with 12 dishes each, prices in paise.

What one instance serves, and what each part is for:

| Endpoint | What it does |
|---|---|
| `GET /menus/{id}` | the menu through `MenuCache`; `?cache=off` reads PostgreSQL directly |
| `PUT /menus/{id}/items/{item}/price` | commits the new price, then calls `MenuCache.invalidate` |
| `GET /health` | `ok`: shallow, it never asks PostgreSQL or Valkey (lesson lesson 3.1, *Load balancers*) |
| `GET /stats` | counters, including `menuLoads`: the database calls the recorder counts |
| `POST /admin/slow?ms=500`, `POST /admin/crash` | slow mode, and a crash that halts the JVM like `kill -9`; only with `ADMIN_ENABLED=true`, never in production |

Every menu read costs a fixed 20 ms in PostgreSQL (`SELECT pg_sleep(0.020)` before the query): a stand-in for the joins, price rules and stock checks of a real menu on a busy database (simplified). It holds a pooled connection for those 20 ms, so the pool of 10 connections per instance matters in step 7.

Open `http://localhost:8404/stats` in the browser: HAProxy's statistics page, which the recorder also reads, as CSV.

### 2. Record the baseline with one slow instance

```bash
java -jar catalogue/target/catalogue.jar record lb
```

The recorder puts app3 in slow mode (every menu request waits 500 ms first), then sends 200 requests a second for 10 seconds through each backend: `be_rr` (the `/rr/` prefix) and `be_catalogue`, both with `?cache=off`, so that every request does the same database work and only the balancing differs. It is an **open loop**: requests leave on schedule whatever the earlier ones are doing, and latency counts from the moment each request was due, so a slow server cannot hide its queue (no coordinated omission). Restaurant ids follow Zipf popularity, seeded, so every run asks for the same menus.

In the starter both backends use round robin, so both rows look the same. The course's run:

```text
lb-roundrobin  be_rr         roundrobin  2,000 requests, 0 errors, p50 22.9 ms, p95 523.3 ms, p99 523.9 ms; app3 answered 33.4%
lb-leastconn   be_catalogue  roundrobin  2,000 requests, 0 errors, p50 22.5 ms, p95 522.9 ms, p99 523.4 ms; app3 answered 33.4%
```

Round robin gives app3 every third request whatever it is doing, so a third of all requests take 500 ms longer and the p95 is app3's latency. The median hides it completely.

> [!TIP]
> If you know k6, `k6 run k6/lb.js` runs the same comparison (k6 2.4.0, or the `grafana/k6:2.4.0` image; the file's first lines show both). The course's results always come from the Java recorder.

### 3. Switch be_catalogue to least connections

In `haproxy/haproxy.cfg`, change the `balance` line of `be_catalogue` (it says "Lab step 3"), then restart HAProxy and record again:

```bash
docker compose restart haproxy
java -jar catalogue/target/catalogue.jar record lb
```

The course's run:

```text
lb-roundrobin  be_rr         roundrobin  2,000 requests, 0 errors, p50 23.1 ms, p95 523.3 ms, p99 524.0 ms; app3 answered 33.4%
lb-leastconn   be_catalogue  leastconn   2,000 requests, 0 errors, p50 22.2 ms, p95 23.4 ms, p99 522.8 ms; app3 answered 2.9%
```

Least connections sends each request to the server with the fewest requests in progress. app3 holds every request it gets for half a second, so it nearly always has more open than the others and receives one request in 35. The p95 falls from 523 ms to 23 ms with no change to any server. The p99 still shows app3: it passes its health checks (they never reach the slow code), so nothing removes it. That is lesson lesson 3.1, *Load balancers*'s "a slow server is harder than a dead one", measured.

If HAProxy does not come back, the configuration has a mistake: `docker compose logs haproxy` shows the line number (see the failures below).

### 4. Kill an instance in the middle of a run

```bash
java -jar catalogue/target/catalogue.jar record kill
docker compose up -d app2                              # the kill leaves app2 stopped
```

The recorder sends 200 requests a second through `be_catalogue` for 20 seconds, calls `POST /admin/crash` on app2 five seconds in (the JVM halts at once, as with `kill -9`), and polls HAProxy's statistics every 100 ms to see when HAProxy marks app2 DOWN. Each request is then counted by the moment it was sent: before the kill, between the kill and the DOWN, or after the DOWN. Without health checks there is no DOWN: in the course's run 20 of the 2,999 requests sent after the kill failed, and they kept failing until the run ended. Each failure takes about 1.5 seconds, because HAProxy retries a failed connection 3 times on the same server, 500 ms apart, before it answers 503. Only 20, because each failing request keeps app2 busy for those 1.5 seconds, so least connections rarely picks it. Round robin, in the starter's own verify run, lost one request in three after the kill (995 of 2,999), and its p95 was 1,504.8 ms.

Now add the health checks to `be_catalogue`, as the "Lab step 4" comment describes: `option httpchk`, an `http-check send` of `GET /health`, `http-check expect status 200`, then `inter 1s fall 2 rise 2` on the `default-server` line and `check` on each `server` line. HAProxy's configuration manual documents each keyword ([HAProxy 3.4 manual](https://docs.haproxy.org/3.4/configuration.html)). Then:

```bash
docker compose restart haproxy
java -jar catalogue/target/catalogue.jar record kill
docker compose up -d app2
```

With checks every second and two failures in a row, detection takes about 1 to 2 seconds. A run with these checks but no retries to other servers:

```text
app2 killed at 5.0 s; HAProxy reported it DOWN at 7.0 s (2.0 s later)
errors: 0 before the kill, 3 between the kill and DOWN, 0 of 2,591 requests after DOWN
```

In Docker a stopped container does not refuse connections, its address simply stops answering, so your requests in the window wait for `timeout connect` (500 ms) and the window can hold more failures than the course's run. The done-when condition is about what comes after the window: zero.

### 5. Optional: close the window with retries on another server

Add two lines to the `defaults` section, as its "Lab step 5" comment describes: `retries 2` and `option redispatch 1`. A request whose connection fails is then retried on another server, which is safe because the dead server never saw it. Restart HAProxy and record `kill` again (then `docker compose up -d app2`). The model solution has these lines; its run had no errors at all:

```text
app2 killed at 5.0 s; HAProxy reported it DOWN at 6.6 s (1.6 s later)
errors: 0 before the kill, 0 between the kill and DOWN, 0 of 2,672 requests after DOWN
```

Only connection failures are retried this way. Retrying requests that a server may have started (`retry-on` with response errors) needs idempotent requests, the subject of lesson lesson 1.5, *APIs, core entities and data models*.

### 6. Add cache-aside with a TTL and delete-on-write

Open `catalogue/src/main/java/example/sangam/catalogue/MenuCache.java`. In the starter, `get` goes to PostgreSQL every time and `invalidate` does nothing. Write lab step 6 as the Javadoc describes:

- `get`: look up `key(restaurantId)` (`menu:42`) in the store and return a hit; on a miss, load the menu, store it with `store.set(key, menu, ttlSeconds())` when it exists, and return it. The TTL is 300 s plus up to 10% jitter, so menus cached together do not expire together.
- `invalidate`: delete the key. The write path calls it only after the price change has committed in PostgreSQL, the order lesson lesson 3.4, *Caching patterns, invalidation and eviction* explains.

The store is `ValkeyStore`, which treats a Valkey error as a miss, so reads keep working, only slower, when the cache is down. Run the tests: before step 6 five fail, after it two remain, both about step 7.

```bash
(cd catalogue && sh mvnw -q -B test)       # MenuCacheTest names the step each failure belongs to
(cd catalogue && sh mvnw -q -B package -DskipTests) && docker compose restart app1 app2 app3
java -jar catalogue/target/catalogue.jar record cache
```

The recorder reads through `be_catalogue` for 10 seconds with `?cache=off`, then loads every menu once (warming the cache, as you would before the innings break) and reads for 10 seconds through the cache. The course's run:

```text
nocache   2,000 requests, 0 errors, p50 21.8 ms, p95 23.2 ms, p99 23.6 ms, 2,000 database calls
cached    2,000 requests, 0 errors, p50 1.4 ms, p95 2.2 ms, p99 2.7 ms, 0 database calls (hit ratio 100.0%)
p95 without the cache ÷ p95 with it = 23.2 ÷ 2.2 = 10.5
```

The warm-up loads all 2,000 menus because they fit easily: 2,000 menus of about 700 bytes are about 1.4 MB. With a real hit ratio below 100%, the p95 follows whichever path the slowest 5% of requests take, so a cache that misses more than 5% of reads barely moves the p95 (lesson lesson 3.4, *Caching patterns, invalidation and eviction*).

### 7. Replay a stampede, then add request coalescing

```bash
java -jar catalogue/target/catalogue.jar record stampede
```

The recorder opens 1,000 connections to app1, changes the price of dish 1 of `menu:42` (so the write path deletes the key), and then sends 1,000 reads of `menu:42` at the same moment. It counts app1's database calls and checks that every response shows the new price. With cache-aside alone, every request that misses before the first load has refilled the key goes to PostgreSQL, and they queue for the 10 pooled connections. The course's runs, without a cache and with cache-aside only:

```text
no cache:          1,000 requests, p95 1995.4 ms, max 2099.9 ms; 1000 database calls
cache-aside only:  1,000 requests, p95 310.5 ms, max 414.7 ms; 139 database calls
```

The second number moves from run to run with timing (276 calls in another run), but it is never one.

The first line is lesson lesson 3.5, *Cache failure modes*'s arithmetic: 1,000 reads through 10 connections at 20 ms each take 1,000 ÷ 10 × 20 ms = 2 s.

Now write lab step 7 in `MenuCache.get`, as its Javadoc describes: one `CompletableFuture` per restaurant in a `ConcurrentHashMap`, `putIfAbsent` to decide who loads, the loader completing the future (or failing it) and removing it in a `finally` block, the others calling `join()`, and a second cache read before loading. Then:

```bash
(cd catalogue && sh mvnw -q -B test)       # no output: all 23 tests pass
(cd catalogue && sh mvnw -q -B package -DskipTests) && docker compose restart app1 app2 app3
java -jar catalogue/target/catalogue.jar record stampede
```

```text
[stampede] 1,000 open connections to app1; menu:42 changes price; all 1,000 read it at the same moment
  1,000 requests, 0 errors, p50 81.0 ms, p95 131.6 ms, p99 132.2 ms, max 132.3 ms; 1 database call, 0 stale menus
[stampede-lb] the same replay through HAProxy, which spreads the 1,000 reads over the three instances
  1,000 requests, 0 errors, p50 69.8 ms, p95 125.4 ms, p99 126.2 ms, max 126.4 ms; 3 database calls, 0 stale menus
```

One database call for 1,000 requests. What remains of the 132 ms p95 is one instance accepting and answering 1,000 simultaneous requests; the database part is one 20 ms query. Through HAProxy the same replay costs three calls, one per instance, because coalescing lives inside each process: with 40 pods it would be up to 40 (lesson lesson 3.5, *Cache failure modes*).

### 8. Verify

From the lab folder, with the containers running or not:

```bash
cd ~/sangam/labs/m03-balance-and-cache
bash verify.sh | tail -8
```

In PowerShell 7:

```powershell
pwsh ./verify.ps1 | Select-Object -Last 8
```

It records every scenario again, from your current code and configuration, in about two minutes (85 seconds on the course's build machine once the libraries were downloaded). The last line must be `PASS`. Paste it into the box under **Verify** on this page, where the course records it as self-checked.

## Expected output

A passing run builds and tests the catalogue, starts the containers, records all seven scenarios and checks the four conditions. Your numbers differ from the course's run, which used local processes in place of the containers (the "Services" line); the shape stays the same:

```text
Build and tests: solution/catalogue (sh mvnw -q -B clean verify)
  Tests run: 23, Failures: 0, Errors: 0, Skipped: 0
...
Done when, from solution/results/results.csv
  ok    round robin p95 523.3 ms against least connections p95 23.4 ms with app3 slow
  ok    no request failed after app2 went DOWN: killed at 5.0 s, DOWN at 6.6 s, 0 errors in the 2672 requests after (0 in between)
  ok    cached p95 2.2 ms against 23.2 ms without the cache: 10.5 times lower
  ok    the replayed stampede made 1 database call for 1000 requests (through HAProxy: 3, one per instance)

PASS
```

The full expected output is in [`expected-output.txt`](expected-output.txt).

## Verify

Run `bash verify.sh` (or `pwsh ./verify.ps1`) in the lab folder. It needs Java 25 and Docker. It runs `sh mvnw -q -B clean verify` in `starter/catalogue`, starts the containers with your `starter/haproxy/haproxy.cfg` and the jar it has just built (`docker compose up -d`, recreating the apps and HAProxy), runs `java -jar catalogue.jar record all` from `starter/`, and reads `starter/results/results.csv`. It stops what it started: `docker compose down -v` if nothing was running before, otherwise only `docker compose up -d app2`, because the kill scenario stops app2.

**PASS** means: all 23 tests pass; both balancing scenarios are recorded, with `be_catalogue` on `leastconn`; HAProxy marked the killed app2 DOWN and none of the 1,000 or more requests sent after that failed; the cached p95 is at least 5 times lower than the p95 without the cache, with no errors in either run; and the replayed stampede on one instance made exactly one database call, with no errors and no stale menus. `bash verify.sh --solution` checks the model solution in `solution/` by the same rules.

## Done when

Done when no request fails after the health-check interval (HAProxy marks the killed instance DOWN and none of the requests sent after that fails), the cached p95 is at least 5 times lower than the p95 without the cache, and a replayed stampede makes one database call, all recorded in `results/results.csv` next to the round-robin and least-connections comparison, and `verify.sh` prints `PASS`.

## If something goes wrong

### `docker compose up` stops with `Bind for 127.0.0.1:8080 failed: port is already allocated`

**Cause:** Another program listens on 8080, 8404 or 8091 to 8093: usually a Spring Boot or Tomcat application, Jenkins, or an earlier lab's container

**Fix:** Find it with `sudo ss -ltnp | grep -E ':(8080|8404|809[1-3]) '` in WSL (in PowerShell: `Get-NetTCPConnection -LocalPort 8080 -State Listen`), and stop it, or stop the old containers with `docker ps` and `docker stop <name>`. Then `docker compose up -d` again. If you would rather move the lab, change the left-hand port in `compose.yaml` and pass the new address to the recorder, for example `--lb http://127.0.0.1:18080`.

### `FAIL: app2 does not answer at http://127.0.0.1:8092/health`, or `HAProxy's stats do not answer at http://127.0.0.1:8404/stats;csv`

**Cause:** A container is not running: app2 after the kill scenario, an app that found no jar to run, or HAProxy after a mistake in haproxy.cfg

**Fix:** `docker compose ps -a` shows which container exited and `docker compose logs <name>` says why. After a kill, `docker compose up -d app2`. `Unable to access jarfile /app/catalogue.jar` means the jar was not built: run `(cd catalogue && sh mvnw -q -B package -DskipTests)`, then `docker compose up -d`. For HAProxy, the log names the line, for example `[ALERT] (8) : config : [/usr/local/etc/haproxy/haproxy.cfg:52] : unknown keyword 'chek'; did you mean 'check' maybe ?`; `docker compose run --rm --no-deps haproxy haproxy -c -f /usr/local/etc/haproxy/haproxy.cfg` checks the file without starting anything. Fix it and `docker compose restart haproxy`.

### The tests pass, but the recorder still shows 1000 database calls for the stampede, or a hit ratio of 0.0%

**Cause:** The containers still run the old jar: they load it when they start, so a new build is not live until they restart

**Fix:** Rebuild and restart the three instances: `(cd catalogue && sh mvnw -q -B package -DskipTests) && docker compose restart app1 app2 app3`. `docker compose logs app1 | tail -1` shows the new start time. If the numbers still do not move, check that `get` uses `key(restaurantId)` and `ttlSeconds()`, and that a load stores its menu in the cache before it wakes the requests waiting for it.

## Clean-up

Stop the containers, then remove the build output and the recorded results if you do not want to keep them:

```bash
cd ~/sangam/labs/m03-balance-and-cache
docker compose down -v
(cd starter/catalogue && sh mvnw -q clean)      # deletes target/
docker image rm eclipse-temurin:25.0.5.1_2-jre postgres:19.0 valkey/valkey:9.2.2 haproxy:3.4.10   # optional: about 1 GB on disk
```

Keep `starter/results/results.md`. The module review's counting-day mini-round asks for exactly these numbers on a bigger system: what a cache saves at p95, how long a failed server keeps receiving traffic, and what one expired hot key costs the database. Remove the images only if nothing else on your machine uses them.

## Reflection

Through HAProxy the replayed stampede cost three database calls, one per instance; with 40 pods on the night of the final it would be up to 40 for every expiry of a hot menu. What would you add to make it one for the whole tier, and what does that cost when Valkey itself is slow or down?

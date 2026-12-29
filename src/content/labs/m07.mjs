// Lab page for module 7 (portfolio project P1). The lab folder's README.md carries the same
// content; both are generated from one source so they cannot drift apart.
export default {
  labs: [
    {
      id: 'lab-m07-caching',
      title: 'Caching the catalogue: product pages, evictions, a stampede shield and idempotency keys',
      after: 'l7-4',
      minutes: 60,
      dir: 'labs/m07-caching',
      project: 'P1',
      goal: `The Diwali sale continues, and toned milk (\`RR-SKU-0042\`) is on the home screen. Every view of its product page costs \`catalogue-service\` three PostgreSQL queries: the product row, an aggregate over its reviews, and "bought together", an aggregate over the last 30 days of order lines. In a busy month that last query reads the lines of about 30,000 orders, so each page view costs tens of milliseconds of database work, and the same page is built again for every customer. The pricing job has a problem of its own: when its connection drops after it has sent "toned milk -10 %", it sends the same request again, and nothing stops the second cut from taking the price from ₹27.00 to ₹24.30.

In this lab you finish \`catalogue-service\` (Spring Boot 4.2.1 on Java 25, Spring Data Redis 4.2.1 with Lettuce, Valkey 9.2.2 and PostgreSQL 19) so that:

- product pages are read through a Redis cache, stored as JSON of one type with a TTL per entry and jitter, and an unknown SKU is remembered for 30 seconds ([lessons 7.2](#/learn/m07/l7-2) and [7.3](#/learn/m07/l7-3));
- every write removes the page it changed, after the commit ([lessons 7.1](#/learn/m07/l7-1) and [7.3](#/learn/m07/l7-3));
- a hundred cold reads of toned milk at the same moment make one database load, through a per-key \`SET NX PX\` lock, where \`@Cacheable(sync = true)\` on Redis makes a hundred ([lesson 7.3](#/learn/m07/l7-3));
- a price adjustment needs an \`Idempotency-Key\`: \`SET NX PX\` claims it, \`SET XX KEEPTTL\` stores the answer for a retry, and a unique key in PostgreSQL catches the retry that Redis has forgotten ([lesson 7.4](#/learn/m07/l7-4));
- a k6 run at the same arrival rate, before and after the cache, records the p95 latency and the hit ratio.

The starter has the three queries, the controller with ETags and \`If-Match\` from lab 4, the error catalogue with the three idempotency problems, counters for page reads and database loads, a benchmark data profile, and 23 tests. \`verify.sh\` runs the tests, starts the real jar twice for the k6 comparison, and checks eviction and idempotency on the running service.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) 2.4.0 (\`brew install k6\` on macOS; the page lists the Debian and Ubuntu packages) and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal.

\`\`\`terminal
$ cd labs/m07-caching
$ java -version
$ docker compose version
$ k6 version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project, with its own \`./mvnw\`; the gaps are marked \`STEP 2\` to \`STEP 5\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`bench/product-pages.js\` | the k6 script of step 6 |
| \`compose.yaml\` | PostgreSQL 19 with a \`catalogue\` database (profile \`db\`) and Valkey 9.2.2 as a pure cache (profile \`cache\`) |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

Inside \`starter/src/main/java/in/rasoirush/catalogue/\`:

- \`ProductController\` serves \`GET /products/{sku}\` with a strong \`ETag\` and \`304\`, \`PUT /products/{sku}\` under \`If-Match\`, and \`POST /products/{sku}/price-adjustments\` with an \`Idempotency-Key\`. \`ProblemType\` and \`ApiErrors\` are the error catalogue of lab 4, with \`idempotency-key-missing\` (\`400\`), \`idempotency-key-reused\` (\`422\`) and \`request-in-progress\` (\`409\`) added.
- \`ProductPageQuery\` builds a \`ProductPage\` from the three queries. \`ProductPages\` is the service in front of it: it counts every page read and every load from PostgreSQL (\`catalogue.product.page.reads\` and \`.loads\`), and holds the two writes, \`update\` and \`adjustPrice\`. \`ProductRepository\` holds the SQL of the writes.
- \`CacheConfig\` customises Boot's Redis cache manager (step 2 and 3), \`HotKeyGuard\` coalesces loads per key (step 4), and \`IdempotencyKeys\` keeps the keys in Redis (step 5).
- \`CatalogueProperties\` binds \`rasoi.catalogue.page-cache\`: \`false\` sends every read to PostgreSQL, which is how step 6 measures "before" with the same jar.

\`V3__product_page_data.sql\` adds the \`review\` and \`order_line\` tables and generates 3,000 orders and their reviews with SQL and a fixed seed. It also creates \`price_adjustment\`, where \`idempotency_key\` is unique. \`db/benchmark/V100__benchmark_order_history.sql\` runs only with the \`benchmark\` profile and adds 60,000 orders and about 50,000 reviews, a busy month, so that an uncached page costs what it would cost in production. In the test code, \`CountingPageQuery\` counts loads and can hold each one for a while, and \`TestSupport.reset\` returns the two products the tests change to their launch prices and empties Redis with \`FLUSHDB\` before every test, so never point the tests at a Redis you care about.

\`./mvnw test\` starts \`postgres:19\` and \`valkey/valkey:9.2.2\` with Testcontainers, so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the images. \`./verify.sh\` instead starts \`compose.yaml\` and runs the tests against it with \`RR_EXTERNAL_SERVICES=true\`, which makes \`TestcontainersConfiguration\` back off. The same switch saves two container starts on every test run you make yourself, and the steps below use it:

\`\`\`terminal
$ docker compose --profile db --profile cache up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/catalogue
$ vcli() { docker compose -f ../compose.yaml --profile cache exec -T valkey valkey-cli "$@"; }
\`\`\`

The last line defines \`vcli\`, which runs \`valkey-cli\` inside the Valkey container; call it from \`starter/\`. Without a terminal (\`-T\`), \`valkey-cli\` prints raw values, as in the outputs below, instead of \`(integer) 614\` and quoted strings. The service connects to Valkey on \`localhost:6379\`, or to \`SPRING_DATA_REDIS_HOST\` and \`SPRING_DATA_REDIS_PORT\` when you set them.`,
      steps: [
        {
          title: 'Watch the starter fail, and read what each check covers',
          body: `Run the checks against the untouched starter. The first run takes a few minutes while Maven, the images and the dependencies download; later runs take about three minutes, most of it the two k6 runs.

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL and Redis provided from outside (RR_EXTERNAL_SERVICES=true) on ports 49079 and 49915
[FAIL] ./mvnw verify: 9 of 23 tests passed (23 s); failing: EvictionTest 3 of 4, IdempotencyTest 4 of 8, PageCacheTest 4 of 4, ProductPageApiTest 1 of 4, StampedeTest 2 of 3; first problems:
        EvictionTest.aRejectedUpdateKeepsTheCachedPage:70 Expecting value to be true but was false
        EvictionTest.anUpdateRemovesThePageSoTheNextReadIsFresh:45 [loads: before and after the update] expected: 2 but was: 3
        EvictionTest.theEvictionWaitsForTheCommit:78->lambda$theEvictionWaitsForTheCommit$0:81 [cached until the commit] Expecting value to be true but was false
[FAIL] stampede: 100 cold reads, 100 loads from PostgreSQL with the per-key lock; 1 load expected
[PASS] k6 v2.4.0, before (page cache off): 1601 requests at 40/s for 40 s, p95 82.8 ms, failed 0.0%; hit ratio 0.0% (2401 loads for 2401 reads, warm-up included)
[FAIL] k6 v2.4.0, after (page cache on): 1583 requests at 40/s for 40 s, p95 1047.7 ms, failed 0.1%; hit ratio 0.0% (2384 loads for 2384 reads, warm-up included); 90% or more and no failed requests needed
[FAIL] p95: cached reads only 0.1 times faster (82.8 ms before, 1047.7 ms after); 5 times or more needed
[FAIL] eviction: a second read of RR-SKU-0230 loaded it from PostgreSQL again: the page is not cached, so there is nothing to evict
[FAIL] idempotency: the same adjustment sent twice answered 201 and 422; expected 201 twice
FAIL
\`\`\`

This run was recorded on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026, with PostgreSQL and Valkey provided from outside; on your laptop the first line reads \`PostgreSQL 19 and Valkey 9.2.2 started with Docker Compose on ports 5432 and 6379\`, and your numbers will differ. Each failing test class belongs to one step: \`PageCacheTest\` and the counter test in \`ProductPageApiTest\` to step 2, \`EvictionTest\` to step 3, \`StampedeTest\` to step 4 and \`IdempotencyTest\` to step 5.

Look at the two k6 lines before you change anything. The starter has no cache yet, so "before" and "after" ran the same uncached code against the same data: both have a hit ratio of 0.0 %, as they should. Their p95 values, 82.8 ms and 1,047.7 ms, still differ by more than ten times, because other jobs on the shared machine took CPU from PostgreSQL during the second run. A latency number means little until you know what else the machine was doing; step 6 comes back to this. The idempotency line shows a protection that already exists: the retry was refused with \`422\`, because the unique \`idempotency_key\` in PostgreSQL rejected the second row. The price is safe, but a client that retries after a timeout gets an error for a request that succeeded, and step 5 turns that into a replay of the first answer.`,
        },
        {
          title: 'Cache product pages as JSON with a TTL per entry',
          body: `Open \`ProductPages.java\` and find \`// STEP 2\`. \`page()\` counts the read and then always calls \`load(sku)\`, which counts a load and runs the three queries. Read through the cache instead:

\`\`\`java
return Optional.ofNullable(this.guard.get(this.pages, sku, () -> load(sku).orElse(null)));
\`\`\`

\`this.pages\` is the \`product-pages\` cache from the \`CacheManager\`, and \`HotKeyGuard.get\` is cache-aside for now: it returns the cached value, or calls the loader and puts what it returns, \`null\` included. Spring stores a \`null\` as a "not found" marker, so repeated requests for an unknown SKU cost one query every 30 seconds, not one each.

Run the tests of this step and they fail with \`Cannot serialize value of type in.rasoirush.catalogue.ProductPage without a serializer\`. Boot's cache defaults use JDK serialisation for values, which accepts only \`Serializable\` types and ties the stored bytes to the class layout ([lesson 7.2](#/learn/m07/l7-2)). Open \`CacheConfig.java\` and fill in the two \`// STEP 2\` gaps:

1. In \`pages()\`, start from \`defaults\` and set \`serializeValuesWith(SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(json, ProductPage.class)))\` and \`entryTtl(new PageTtl())\`. A serialiser for one type writes plain JSON without \`@class\`, so a value cannot name a class to instantiate, and any service or \`valkey-cli\` can read it.
2. In \`PageTtl.getTimeToLive\`, return 30 seconds when \`value\` is \`null\`, and otherwise \`Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextLong(121))\`. Pages cached in the same second, after a deploy or at the start of a sale, then expire across two minutes instead of all at once ([lesson 7.3](#/learn/m07/l7-3)).

\`productPageCache\` registers \`pages()\` for \`product-pages\` through a \`RedisCacheManagerBuilderCustomizer\`, which starts from Boot's \`spring.cache.redis.*\` defaults and changes only what you set. It also builds the cache writer with \`immediateWrites()\`, so that a put or an eviction has reached Redis when the call returns, and with \`BatchStrategies.scan(1000)\`, so that clearing the cache walks the keys with \`SCAN\` instead of a blocking \`KEYS\`.

\`\`\`terminal
$ ./mvnw test -Dtest=PageCacheTest,ProductPageApiTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 4.871 s -- in in.rasoirush.catalogue.ProductPageApiTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.122 s -- in in.rasoirush.catalogue.PageCacheTest
[INFO] Tests run: 8, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

Now look at what Redis holds. Package the service, start it in one terminal, and use a second one:

\`\`\`terminal
$ ./mvnw -q package -DskipTests
$ java -jar target/catalogue-service-0.1.0-SNAPSHOT.jar
\`\`\`

\`\`\`terminal
$ curl -s localhost:8081/products/RR-SKU-0042
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","category":"dairy","price":30.00,"packSize":"500 ml","mrp":32.00,"version":1,"rating":{"reviews":200,"average":3.8},"boughtTogether":["RR-SKU-0230","RR-SKU-0311","RR-SKU-0107"]}
$ vcli --scan --pattern 'product-pages::*'
product-pages::RR-SKU-0042
$ vcli GET product-pages::RR-SKU-0042
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","category":"dairy","price":30.00,"packSize":"500 ml","mrp":32.00,"version":1,"rating":{"reviews":200,"average":3.8},"boughtTogether":["RR-SKU-0230","RR-SKU-0311","RR-SKU-0107"]}
$ vcli TTL product-pages::RR-SKU-0042
614
$ curl -s -o /dev/null -w '%{http_code}\\n' localhost:8081/products/RR-SKU-9999
404
$ vcli TTL product-pages::RR-SKU-9999
30
\`\`\`

The key is the cache name, \`::\` and the SKU. The value is the same JSON the API sends, and 614 seconds are what was left of 10 minutes plus the jitter when the TTL was read; yours will differ. The unknown SKU has a 30-second entry too. \`vcli GET product-pages::RR-SKU-9999\` prints a few bytes of Java serialisation around the name \`org.springframework.cache.support.NullValue\`: Spring's fixed marker for a cached \`null\`, which \`RedisCache\` recognises by comparing bytes, without deserialising anything. These outputs were recorded with the solution on 29 December 2026; at this step yours print the same, apart from the TTL. Stop the service with Ctrl+C.`,
        },
        {
          title: 'Evict on every write, after the commit',
          body: `A cached page is a copy, and every write makes it wrong. Run the eviction tests:

\`\`\`terminal
$ ./mvnw test -Dtest=EvictionTest | grep -E "Tests run:|BUILD"
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 4.747 s <<< FAILURE! -- in in.rasoirush.catalogue.EvictionTest
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0
[ERROR] BUILD FAILURE
\`\`\`

\`anUpdateRemovesThePageSoTheNextReadIsFresh\` updates toned milk to ₹32.00 under \`If-Match: "v1"\`, and the next read still shows ₹30.00 and \`"v1"\` from the cache. \`aPriceAdjustmentRemovesThePage\` sees the same for a price adjustment. In \`ProductPages.java\`, put \`@CacheEvict(cacheNames = CacheConfig.PAGES, key = "#sku")\` on \`update\` and on \`adjustPrice\`, where the two \`// STEP 3\` comments are. Both methods are \`@Transactional\`, and the order matters: an eviction inside the transaction removes the page before the new price is committed, so a reader on another pod can load the old price from PostgreSQL in that gap and cache it for ten minutes ([lesson 7.3](#/learn/m07/l7-3)). \`theEvictionWaitsForTheCommit\` checks for this: inside a transaction the page must still be in Redis, and after the commit it must be gone. In \`CacheConfig.java\`, add \`.transactionAware()\` to the builder at the third \`// STEP 3\`; it wraps every cache in a \`TransactionAwareCacheDecorator\`, which holds puts and evictions until the transaction commits.

\`\`\`terminal
$ ./mvnw test -Dtest=EvictionTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 6.132 s -- in in.rasoirush.catalogue.EvictionTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

\`aRejectedUpdateKeepsTheCachedPage\` passed before and after: a \`PUT\` with a stale \`If-Match\` gets \`412\` from the controller before \`update\` runs, so nothing is evicted. The page is the only cache that holds product data here. If you later cache search results or category lists that embed prices, every write must evict those too ([lesson 7.1](#/learn/m07/l7-1)).`,
        },
        {
          title: 'Shield the hot product from a stampede',
          body: `\`StampedeTest\` empties the cache and sends 100 reads of toned milk at the same moment, on virtual threads. \`CountingPageQuery\` holds each load for 300 ms, and the test checks that every reader started before the first load finished, so each run is the same race. A second test sends the same 100 reads through \`@Cacheable(sync = true)\` on a Redis cache, as a control:

\`\`\`terminal
$ ./mvnw test -Dtest=StampedeTest | grep -E ">>|Tests run:|BUILD"
>> stampede, @Cacheable(sync = true): 100 cold reads, 100 loads from PostgreSQL
>> stampede, per-key lock: 100 cold reads, 100 loads from PostgreSQL
[ERROR] Tests run: 3, Failures: 1, Errors: 0, Skipped: 0, Time elapsed: 10.63 s <<< FAILURE! -- in in.rasoirush.catalogue.StampedeTest
[ERROR] Tests run: 3, Failures: 1, Errors: 0, Skipped: 0
[ERROR] BUILD FAILURE
\`\`\`

Every reader missed, and every one of them ran the three queries. \`sync = true\` does not help on Redis: since Spring Data Redis 3.4, \`RedisCache\` hands the load to its cache writer, and the default writer does not lock, as the 100 loads of [lesson 7.3](#/learn/m07/l7-3) showed. The locking writer coalesces, but with one lock for the whole cache. Open \`HotKeyGuard.java\` and replace the body of \`get\` at \`// STEP 4\` with a loop that coalesces per key, across pods:

1. Return the cached value if there is one.
2. Otherwise try to take the lock \`"lock:" + cache.getName() + "::" + key\` with \`this.redis.opsForValue().setIfAbsent(lock, token, LEASE)\`, where \`token\` is a fresh UUID. That is one \`SET ... NX PX 2000\` command, so the lock can never exist without its expiry.
3. If you got it, read the cache once more (a holder may have finished between your miss and your \`SET\`), load, put the value, and in a \`finally\` block release the lock with \`this.redis.execute(RELEASE, List.of(lock), token)\`. \`RELEASE\` deletes the key only if it still holds your token, so you never delete the lock of the next holder after yours expired ([lesson 7.4](#/learn/m07/l7-4)).
4. If you did not get it, \`sleep()\` for \`POLL_MILLIS\` and go round again. After \`2 * LEASE\` without a value, call the loader yourself: the holder has died or stalls, and a slow answer from PostgreSQL is better than none.

Put the value before you release the lock, so that the waiters find it on their next poll instead of racing for the lock.

\`\`\`terminal
$ ./mvnw test -Dtest=StampedeTest | grep -E ">>|Tests run:|BUILD"
>> stampede, @Cacheable(sync = true): 100 cold reads, 100 loads from PostgreSQL
>> stampede, per-key lock: 100 cold reads, 1 load from PostgreSQL
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 5.805 s -- in in.rasoirush.catalogue.StampedeTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

One load for 100 reads, and \`theLockIsGoneOnceThePageIsCached\` confirms that the lock key is released and the page stays. The lock guards efficiency, not correctness: if a lease expires under a stalled holder, a second reader loads the same page, and the result is still right. That is why a 2-second lease without fencing tokens is enough here, while the price write of step 5 relies on PostgreSQL's row lock.`,
        },
        {
          title: 'Store idempotency keys with SET NX PX',
          body: `The pricing job sends \`POST /products/RR-SKU-0042/price-adjustments\` with \`{"percent": -10, "reason": "Diwali sale"}\` and an \`Idempotency-Key\` header holding a new UUID, and on a timeout it sends the same request with the same key. The controller already rejects a request without a key (\`400\`) and computes a fingerprint of the request, the SHA-256 of SKU, percent and reason. What is missing is the memory of keys:

\`\`\`terminal
$ ./mvnw test -Dtest=IdempotencyTest | grep -E "Tests run:|BUILD"
[ERROR] Tests run: 8, Failures: 3, Errors: 1, Skipped: 0, Time elapsed: 6.176 s <<< FAILURE! -- in in.rasoirush.catalogue.IdempotencyTest
[ERROR] Tests run: 8, Failures: 3, Errors: 1, Skipped: 0
[ERROR] BUILD FAILURE
\`\`\`

Open \`IdempotencyKeys.java\` and fill in the two \`// STEP 5\` gaps ([lesson 7.4](#/learn/m07/l7-4)):

1. \`claim\` sets \`idem:price-adjustments:<key>\` to \`IN_PROGRESS <fingerprint>\` with \`setIfAbsent(redisKey, value, KEEP)\`, one \`SET ... NX PX 86400000\`. If that answers \`true\`, return \`Claimed\`: this request owns the key and does the work. Otherwise read the stored value and split it at spaces: a different fingerprint is a \`Mismatch\` (\`422\`), \`IN_PROGRESS\` is \`InProgress\` (\`409\` with \`Retry-After: 1\`), and \`DONE <fingerprint> <status> <body>\` is a \`Replay\` of the first answer. If the key expired between the two commands, claim again.
2. \`complete\` replaces the marker with \`DONE <fingerprint> 201 <body>\` through \`setIfPresent(redisKey, value, Expiration.keepTtl())\`, which is \`SET ... XX KEEPTTL\`: only if the key still exists, and without resetting its 24-hour expiry.

Redis is the fast guard, and it can forget. The Valkey of this lab is a pure cache with \`allkeys-lru\` and no persistence, so a full instance evicts keys and a restart loses them all. In production, [lesson 7.2](#/learn/m07/l7-2) puts idempotency keys on a separate instance with \`noeviction\`; here one instance serves both, and the record that cannot be forgotten is the unique \`idempotency_key\` column of \`price_adjustment\`. Fill in the \`// STEP 5\` gap in \`ProductPages.adjustPrice\`: after \`current(sku)\` has locked the product row, look the key up with \`this.products.adjustment(idempotencyKey)\` and, if a row exists, return it without changing anything. The row lock makes two adjustments of the same product take turns, so the check and the insert cannot interleave; for different products, the unique constraint decides, and the controller turns the \`DuplicateKeyException\` into \`422\`. The controller also compares the returned row with the request, because a key that PostgreSQL remembers for another adjustment must still be refused.

\`\`\`terminal
$ ./mvnw test -Dtest=IdempotencyTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 8, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 8.466 s -- in in.rasoirush.catalogue.IdempotencyTest
[INFO] Tests run: 8, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

Watch it on the running service. Package and start it as in step 2, then send the adjustment twice, the same key with another body, and the first request again after deleting its key, as an eviction would:

\`\`\`terminal
$ adjust() { curl -s -i -X POST localhost:8081/products/RR-SKU-0042/price-adjustments -H "Idempotency-Key: \\"$1\\"" -H 'Content-Type: application/json' -d "{\\"percent\\": $2, \\"reason\\": \\"Diwali sale\\"}" | grep -E '^(HTTP|Location|\\{)'; }
$ adjust 8e03978e-40d5-43e8-bc93-6894a57f9324 -10
HTTP/1.1 201
Location: /products/RR-SKU-0042/price-adjustments/1
{"adjustmentId":1,"sku":"RR-SKU-0042","percent":-10,"oldPrice":30.00,"newPrice":27.00,"version":2}
$ adjust 8e03978e-40d5-43e8-bc93-6894a57f9324 -10
HTTP/1.1 201
Location: /products/RR-SKU-0042/price-adjustments/1
{"adjustmentId":1,"sku":"RR-SKU-0042","percent":-10,"oldPrice":30.00,"newPrice":27.00,"version":2}
$ vcli GET idem:price-adjustments:8e03978e-40d5-43e8-bc93-6894a57f9324
DONE b559d0ce42591935b4e80e532450e7b16e6e4dad9964795b3799d9d17aca52e8 201 {"adjustmentId":1,"sku":"RR-SKU-0042","percent":-10,"oldPrice":30.00,"newPrice":27.00,"version":2}
$ vcli PTTL idem:price-adjustments:8e03978e-40d5-43e8-bc93-6894a57f9324
86399091
$ adjust 8e03978e-40d5-43e8-bc93-6894a57f9324 -20
HTTP/1.1 422
{"detail":"This Idempotency-Key was used for a different adjustment","status":422,"title":"Idempotency-Key reused","type":"https://api.rasoirush.in/problems/idempotency-key-reused"}
$ vcli DEL idem:price-adjustments:8e03978e-40d5-43e8-bc93-6894a57f9324
1
$ adjust 8e03978e-40d5-43e8-bc93-6894a57f9324 -10
HTTP/1.1 201
Location: /products/RR-SKU-0042/price-adjustments/1
{"adjustmentId":1,"sku":"RR-SKU-0042","percent":-10,"oldPrice":30.00,"newPrice":27.00,"version":2}
$ docker compose -f ../compose.yaml --profile db exec postgres psql -U rasoi -d catalogue -c "select id, idempotency_key, sku, percent, old_price, new_price, version from price_adjustment"
 id |           idempotency_key            |     sku     | percent | old_price | new_price | version
----+--------------------------------------+-------------+---------+-----------+-----------+---------
  1 | 8e03978e-40d5-43e8-bc93-6894a57f9324 | RR-SKU-0042 |     -10 |     30.00 |     27.00 |       2
(1 row)
\`\`\`

Four requests, one adjustment, and the price fell once, from ₹30.00 to ₹27.00. The retry got the first answer byte for byte from Redis; after the key was deleted, PostgreSQL answered and the answer went back into Redis. These outputs were recorded with the solution on 29 December 2026. Stop the service with Ctrl+C.`,
        },
        {
          title: 'Measure before and after with k6',
          body: `The tests prove that the cache works; a load test shows what it buys. \`bench/product-pages.js\` sends a fixed 40 page views a second, three in five for toned milk and the rest spread over all 39 products, in the same order on every run. It is an open model: k6 starts a new request every 25 ms whether or not the earlier ones have finished, so a slow service builds a queue instead of slowing the test down. The first 20 seconds are a warm-up, while the JIT compiles the hot code, and only the next 40 seconds count for latency. Before any load, \`setup()\` empties the page cache through \`DELETE /actuator/caches/product-pages\` and reads the two counters through \`/actuator/metrics\`; \`teardown()\` reads them again after the last response. The hit ratio is the share of page reads that did not touch PostgreSQL, \`(reads - loads) / reads\`, over the whole run, the cold start of every page included.

The same jar runs twice with the \`benchmark\` profile, which adds a busy month of orders on its first start: first with \`--rasoi.catalogue.page-cache=false\`, so every read builds the page, then with the cache on. Everything else stays the same: code, data, machine and load. In the first terminal:

\`\`\`terminal
$ ./mvnw -q package -DskipTests
$ java -jar target/catalogue-service-0.1.0-SNAPSHOT.jar --spring.profiles.active=benchmark --rasoi.catalogue.page-cache=false
\`\`\`

Wait for \`Started CatalogueApplication\`; the first start also logs \`Migrating schema "public" to version "100 - benchmark order history"\`, which took 3.2 s on the build machine. In the second terminal, from \`starter/\`:

\`\`\`terminal
$ k6 run -q -e LABEL=before ../bench/product-pages.js
before: 1601 requests at 40/s for 40 s, median 38.3 ms, p95 135.4 ms, p99 247.6 ms, max 398.5 ms, failed 0.0%, never sent 0; hit ratio 0.0% over the whole run (2401 loads from PostgreSQL for 2401 page reads)
\`\`\`

Stop the service with Ctrl+C, start it again with \`--rasoi.catalogue.page-cache=true\`, and run the same script:

\`\`\`terminal
$ k6 run -q -e LABEL=after ../bench/product-pages.js
after: 1601 requests at 40/s for 40 s, median 1.9 ms, p95 2.9 ms, p99 4.9 ms, max 16.9 ms, failed 0.0%, never sent 0; hit ratio 98.4% over the whole run (39 loads from PostgreSQL for 2402 page reads)
\`\`\`

Recorded on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026, with the solution. The p95 fell from 135.4 ms to 2.9 ms, 47 times lower, and 39 loads served 2,402 reads: one load per product, at its first read, and none after, because no page expires within a minute. Without the cache, the p95 is the cost of a toned-milk page, about 50 ms of PostgreSQL work for "bought together", plus the wait for one of the ten pooled connections when page views overlap. With it, a page view is one \`GET\` to Valkey and two JSON conversions.

Write down your own two lines, with the date and your machine: k6 also wrote them as \`before.txt\` and \`after.txt\` in \`starter/\`. Do not compare them with these. On the shared build machine, nine runs of the uncached service on the same day gave p95 values from 56.6 ms to 2,553.7 ms, depending on what else was running, and five runs with the cache gave 2.9 ms to 8.1 ms. The uncached service is the one that suffers from a busy machine, because it needs CPU for every page. Close other heavy programs and run both measurements one after the other, and if a number surprises you, run again before you believe it.

The p95 is the latency that 95 % of requests beat, so it shows what a customer meets on a bad page view, which an average hides. In this run the 39 cold loads fell in the warm-up, so the measured phase timed cache hits, while the hit ratio still counts the loads. With a thousand products, or a TTL shorter than the run, misses would fall into the measured phase too and push the p95 up, and the hit ratio would show why.`,
        },
        {
          title: 'Verify',
          body: `Run the checks once more:

\`\`\`terminal
$ ./verify.sh
\`\`\`

\`verify.sh\` runs the tests, reads the stampede counts, starts the jar with the \`benchmark\` profile twice for the two k6 runs, and then, on the jar with the cache on, updates \`RR-SKU-0230\` under \`If-Match\` and sends one price adjustment of \`RR-SKU-0518\` twice. Every line must be \`[PASS]\` and the last line must be \`PASS\`; the numbers in the k6 lines are yours and will differ from the expected output below.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026, with PostgreSQL 19.0 and Valkey 9.2.2 provided from outside. On your laptop the first line reads \`PostgreSQL 19 and Valkey 9.2.2 started with Docker Compose on ports 5432 and 6379\`, and the build time and the k6 numbers differ.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL and Redis provided from outside (RR_EXTERNAL_SERVICES=true) on ports 59955 and 44157
[PASS] ./mvnw verify: 23 tests, 0 failed (20 s); 20 or more needed
[PASS] stampede: 100 cold reads, 1 load from PostgreSQL with the per-key lock (@Cacheable(sync = true) on Redis: 100 loads)
[PASS] k6 v2.4.0, before (page cache off): 1601 requests at 40/s for 40 s, p95 56.6 ms, failed 0.0%; hit ratio 0.0% (2401 loads for 2401 reads, warm-up included)
[PASS] k6 v2.4.0, after (page cache on): 1601 requests at 40/s for 40 s, p95 3.0 ms, failed 0.0%; hit ratio 98.4% (39 loads for 2401 reads, warm-up included); 90% or more needed
[PASS] p95: cached reads 18.9 times faster (56.6 ms before, 3.0 ms after); 5 times or more needed
[PASS] eviction: PUT /products/RR-SKU-0230 under If-Match "v1" answered 204 "v2"; the next read loaded "v2" from PostgreSQL (56.00)
[PASS] idempotency: one adjustment sent twice answered 201 twice with the same body, and RR-SKU-0518 fell once (285.00 to 256.50); the key with another body 422, no key 400
PASS
\`\`\`

The same output is in \`expected-output.txt\`. The run took 2 minutes 39 seconds.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded runs it printed the same lines as \`verify.sh\`, with its own measurements.

The script starts \`compose.yaml\` with both profiles (or uses \`RR_EXTERNAL_SERVICES=true\` with \`RR_PG_PORT\` and \`RR_REDIS_PORT\`), runs \`./mvnw -B -q clean verify\` with every test allowed to run, starts the jar on a free port for each k6 run, and always ends with \`docker compose down -v\`. It needs \`k6\` and \`curl\` on the \`PATH\`.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | the build passes and 20 or more tests ran without a failure; when some fail, which classes and how many |
| \`stampede\` | the counts \`StampedeTest\` printed: 1 load for 100 cold reads with the per-key lock, and the \`sync = true\` control for comparison |
| \`k6 ..., before\` | the uncached run produced results; its p95 is the baseline |
| \`k6 ..., after\` | the cached run failed no request and had a hit ratio of 90 % or more |
| \`p95\` | the p95 before divided by the p95 after is 5 or more |
| \`eviction\` | on the running jar, a second read of a page loads nothing, and after a \`PUT\` the next read loads the new version |
| \`idempotency\` | on the running jar, the same adjustment sent twice gives \`201\` twice with one body and one price change; the key with another body gives \`422\`, and no key \`400\` |`,
      failures: [
        {
          symptom: '`Cannot serialize value of type in.rasoirush.catalogue.ProductPage without a serializer`',
          fix: `\`ProductPages\` reads through the cache, but \`CacheConfig.pages()\` still returns Boot's defaults, whose JDK serialiser accepts only \`Serializable\` types. Set the \`JacksonJsonRedisSerializer\` for \`ProductPage\` in \`pages()\` (step 2). If you added \`implements Serializable\` to \`ProductPage\` instead, the tests about JSON fail: the value would be Java bytes that only this class, in this layout, can read.`,
        },
        {
          symptom: '`RedisConnectionFailureException: Unable to connect to Redis`',
          fix: `Nothing answers on the Redis port. Check \`docker compose --profile db --profile cache ps\`: both containers must be running and healthy, and \`REDIS_PORT\` in \`.env\` must match what the service uses (\`SPRING_DATA_REDIS_PORT\`, default 6379). When the cause reads \`Connection initialization timed out after 500 millisecond(s)\`, Valkey answered too slowly for the handshake of a new connection, which Lettuce times with \`spring.data.redis.timeout\`. On the build machine a cold JVM under heavy load failed this with 250 ms, which is why the lab uses 500 ms.`,
        },
        {
          symptom: '`[cached until the commit] Expecting value to be true but was false`',
          fix: `\`@CacheEvict\` is in place, but the eviction runs inside the transaction, before the commit. Add \`.transactionAware()\` to the builder in \`CacheConfig.productPageCache\` (step 3). If instead \`[cached after the commit]\` fails, \`@CacheEvict\` is missing or its \`key\` does not match the cache key: it must be \`#sku\`, the same key \`ProductPages.page\` reads with.`,
        },
        {
          symptom: '`[loads from PostgreSQL for 100 cold reads] expected: 1 but was: ...` in `StampedeTest`',
          fix: `More than one reader loaded. Check that every reader builds the same lock key, \`"lock:" + cache.getName() + "::" + key\`, that a reader without the lock polls the cache instead of loading, and that the holder puts the value before it releases the lock. With the release before the put, a waiter can take the lock while the cache is still empty and load the page a second time.`,
        },
        {
          symptom: 'The `after` or the `p95` line fails although the tests pass',
          fix: `Read both k6 lines. A hit ratio of 0.0 % in \`after\` means the jar did not use the cache: it was started with \`--rasoi.catalogue.page-cache=false\`, or it is an old jar from before your changes, so run \`./mvnw -q package -DskipTests\` again. The hit ratio comes from the service's own counters, so it is 0.0 % whenever every read reached \`load()\`. If the hit ratio is fine but \`before\` was fast and \`after\` slow, something else took the CPU during the second run: close other heavy programs, such as a second IDE or a video call, and run \`./verify.sh\` again. If \`after\` has failed requests, look for Redis timeouts in the service log. Do not lower the bar or the rate to pass: the comparison only means something at the same load. When \`k6\` is missing, install it from the [k6 installation page](https://grafana.com/docs/k6/latest/set-up/install-k6/) and check with \`k6 version\` in a new terminal.`,
        },
      ],
      cleanup: `Stop and delete the lab database and cache, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db --profile cache down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`, and Testcontainers removes its own containers when the test JVM exits. The orders that \`V3\` and \`V100\` generate are dated within the last 29 days of the moment they were created, so "bought together" empties once a database is a month old: remove it with \`down -v\` rather than keeping it for the next module. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`, and keep \`before.txt\` and \`after.txt\` from step 6 if you want your record. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `Your run served 39 products from 39 loads. The full catalogue will have 20,000 products, and a price change now removes a page that thousands of customers are reading. Which numbers from a k6 run would tell you that the cache still pays for itself, and what would you change first if the hit ratio fell to 60 %?`,
      done: `\`./verify.sh\` ends with \`PASS\`: 20 or more tests pass (23 in the solution), 100 cold reads make 1 load, the k6 run with the cache has a hit ratio of 90 % or more and a p95 at least 5 times lower than the run without it, and an update and a repeated price adjustment behave correctly on the running jar.`,
    },
  ],
};

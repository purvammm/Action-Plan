// M7 · Caching with Redis
// Each lesson lives in its own file (m07-l7-1.mjs ... m07-l7-4.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l7_1 from './m07-l7-1.mjs';
import l7_2 from './m07-l7-2.mjs';
import l7_3 from './m07-l7-3.mjs';
import l7_4 from './m07-l7-4.mjs';

const quiz = [
  {
    id: 'm07-q01',
    type: 'single',
    prompt: 'A Boot 4.2 service has `@EnableCaching`, `spring-boot-starter-data-redis` and Caffeine on the classpath, and no `spring.cache.type`. Which cache manager does Boot create?',
    options: [
      { text: '`RedisCacheManager`', correct: true, why: 'Boot tries providers in a fixed order (Generic, JCache, Hazelcast, Infinispan, Couchbase, Redis, Caffeine, Cache2k, Simple) and Redis comes before Caffeine. Set `spring.cache.type=caffeine` to choose Caffeine.' },
      { text: '`CaffeineCacheManager`', correct: false, why: 'Caffeine is detected only after Redis, so it loses when both are present.' },
      { text: 'A `CompositeCacheManager` that layers Caffeine over Redis', correct: false, why: 'Boot never builds a layered cache, and `CompositeCacheManager` only asks managers in turn for a cache name; it does not layer them.' },
      { text: 'None: Boot fails because two providers are present', correct: false, why: 'Two providers are not an error for the cache auto-configuration; the detection order decides.' },
    ],
  },
  {
    id: 'm07-q02',
    type: 'match',
    prompt: 'Match each cache annotation or attribute to its behaviour.',
    pairs: [
      { left: '`@Cacheable`', right: 'Skips the method on a hit; stores the result after a miss' },
      { left: '`@CachePut`', right: 'Always runs the method and replaces the entry with its result' },
      { left: '`@CacheEvict(allEntries = true)`', right: 'Clears the whole cache after the method succeeds' },
      { left: '`condition`', right: 'Evaluated before the call; when false the cache is not consulted' },
      { left: '`unless`', right: 'Evaluated after the call; vetoes storing the result' },
    ],
    why: 'The recorded statistics show the last two apart: `search("mi")`, blocked by `condition`, never touched the cache, while `search("ghee")`, vetoed by `unless`, counted two misses. Knowing when each runs tells you which calls reach the database.',
  },
  {
    id: 'm07-q03',
    type: 'multi',
    prompt: 'Which of these belong in a shared, 10-minute product cache in `catalogue-service`? Select all that apply.',
    options: [
      { text: 'The product page data for `RR-SKU-0042` (name, pack size, display price)', correct: true, why: 'Read-mostly, the same for every customer, and a bounded staleness on a display price is acceptable when checkout reprices.' },
      { text: 'Store opening hours for `PNQ-BANER`', correct: true, why: 'Rarely changes and is read on every visit, so the hit ratio is high.' },
      { text: 'The price used to charge Ananya at checkout', correct: false, why: 'A decision that moves money must read the source of truth inside the order transaction, not a copy that may be stale.' },
      { text: 'Rohan\'s basket, under the key `basket::BLR-HSR`', correct: false, why: 'Personal data under a key without the customer would be served to every customer of that store: a data leak, not a cache.' },
      { text: 'A not-found result for a mistyped SKU, for 30 seconds', correct: true, why: 'Short negative caching protects PostgreSQL from repeated lookups of SKUs that do not exist, as the 30-second `TtlFunction` in lesson 7.2 does.' },
    ],
  },
  {
    id: 'm07-q04',
    type: 'single',
    prompt: 'Which statement about Redis and Valkey licensing is correct?',
    options: [
      { text: 'Redis 8 is available under AGPLv3, RSALv2 or SSPLv1, and Valkey, forked from Redis 7.2.4, is BSD 3-Clause.', correct: true, why: 'That is what the Redis licences page and Valkey\'s `COPYING` file state; Redis 7.2 and earlier were BSD 3-Clause.' },
      { text: 'Both are BSD 3-Clause; only Redis Enterprise is commercial.', correct: false, why: 'Redis Open Source moved to source-available licences with 7.4, and Redis 8 added AGPLv3 as a third option.' },
      { text: 'Valkey is a different protocol, so Lettuce needs a Valkey driver.', correct: false, why: 'Valkey speaks the same RESP protocol and commands; the recorded runs used Lettuce 7.8.0 unchanged.' },
      { text: 'Redis 8 is AGPLv3 only.', correct: false, why: 'AGPLv3 was added as an option alongside RSALv2 and SSPLv1; the user chooses one of the three.' },
    ],
  },
  {
    id: 'm07-q05',
    type: 'short',
    prompt: 'In Spring Data Redis 4 (Boot 4.2), which serialiser class writes values of one fixed type as JSON with Jackson 3, without a `@class` property?',
    accept: ['JacksonJsonRedisSerializer', 'org.springframework.data.redis.serializer.JacksonJsonRedisSerializer', '/^(org\\.springframework\\.data\\.redis\\.serializer\\.)?jacksonjsonredisserializer(<.*>)?$/i'],
    answer: '`JacksonJsonRedisSerializer<T>`, for example `new JacksonJsonRedisSerializer<>(Product.class)`.',
    why: 'Its sibling `GenericJacksonJsonRedisSerializer` stores the class name for polymorphic values and needs a type validator; the Jackson 2 classes (`Jackson2JsonRedisSerializer`, `GenericJackson2JsonRedisSerializer`) are deprecated for removal since 4.0.',
  },
  {
    id: 'm07-q06',
    type: 'single',
    prompt: 'A key was written with `SET products::RR-SKU-0042 ... EX 600`. A batch job later runs `SET products::RR-SKU-0042 \'{"price":"25.00"}\'`. What does `TTL products::RR-SKU-0042` return now?',
    options: [
      { text: '`-1`: the key no longer expires', correct: true, why: 'A plain `SET` replaces the value and removes the TTL, as the recorded session showed. Pass `EX` again or use `KEEPTTL`.' },
      { text: 'The remaining seconds of the original 600', correct: false, why: 'That needs `KEEPTTL`; without it the old expiry is discarded.' },
      { text: '`600` again', correct: false, why: 'Only a write that carries `EX 600` sets a new TTL.' },
      { text: '`-2`', correct: false, why: '`-2` means the key does not exist; it does, without an expiry.' },
    ],
  },
  {
    id: 'm07-q07',
    type: 'match',
    prompt: 'Match each `maxmemory-policy` to what it does when memory is full.',
    pairs: [
      { left: '`noeviction`', right: 'Rejects writes with an OOM error' },
      { left: '`allkeys-lru`', right: 'Evicts any key, least recently used first' },
      { left: '`allkeys-lfu`', right: 'Evicts any key, least frequently used first' },
      { left: '`volatile-lru`', right: 'Evicts only keys that have a TTL' },
      { left: '`volatile-ttl`', right: 'Evicts the keys with the nearest expiry' },
    ],
    why: 'The recorded eviction run showed the trap in this list: `volatile-lru` on keys without TTLs rejected exactly as many writes as `noeviction` (3,322 of 10,000), because nothing was eligible. A pure cache wants an `allkeys` policy.',
  },
  {
    id: 'm07-q08',
    type: 'order',
    prompt: 'Put the events of the recorded cache-aside race in the order they happened.',
    items: [
      'The reader misses the cache and reads 30.00 (version 1) from PostgreSQL',
      'The writer commits the price 25.00 (version 2)',
      'The writer deletes `products::RR-SKU-0042`',
      'The delayed reader stores 30.00 (version 1) in Redis',
      'Redis serves 30.00 until the 600-second TTL ends',
    ],
    why: 'Delete-after-commit is correct for every interleaving except a reader that loaded before the commit and writes after the delete. A version stored with the entry, compared on the server before writing, turns step 4 into a rejected put, as the second recorded run showed.',
  },
  {
    id: 'm07-q09',
    type: 'single',
    prompt: 'In the stampede run (Spring Data Redis 4.2.1, default cache writer), 100 concurrent requests hit a cold Redis cache through `@Cacheable(cacheNames = "sync", sync = true)`. How many database loads were recorded?',
    options: [
      { text: '100', correct: true, why: 'Since Spring Data Redis 3.4, `RedisCache` delegates `sync` loads to its cache writer, and the default non-locking writer does not lock, so every caller loaded.' },
      { text: '1', correct: false, why: 'One load needed the locking writer (slow: one lock per cache) or a per-key `SET NX PX` lock.' },
      { text: '10', correct: false, why: 'Ten is the HikariCP pool size, which limited how many loads ran at once, not how many ran in total.' },
      { text: '0', correct: false, why: 'The cache was cold; at least one caller had to load.' },
    ],
  },
  {
    id: 'm07-q10',
    type: 'multi',
    prompt: 'pod-a changes the price of `RR-SKU-0042`, but pod-b keeps showing the old price from its Caffeine L1. Which changes fix or bound this? Select all that apply.',
    options: [
      { text: 'Publish the key on a Redis channel after evicting L2, and let every pod evict it from L1', correct: true, why: 'The recorded ON run: pod-b received the message and then read ₹25.00 from Redis.' },
      { text: 'Keep the L1 TTL short, in seconds', correct: true, why: 'Pub/sub delivers at most once; the L1 TTL is the worst-case staleness when a message is missed.' },
      { text: 'Use `evictIfPresent` on L2 before broadcasting', correct: true, why: 'It waits for Redis, so a pod that reloads after the message cannot refill its L1 from the old entry.' },
      { text: 'Give L1 the same 10-minute TTL as Redis', correct: false, why: 'That lengthens the stale window on every pod that misses an invalidation.' },
    ],
  },
  {
    id: 'm07-q11',
    type: 'single',
    prompt: 'Why did the stampede run add 0 to 120 seconds of random jitter to a 10-minute TTL?',
    options: [
      { text: 'So that entries cached in the same moment do not all expire, and reload, in the same second', correct: true, why: 'Recorded: with a fixed TTL, 200 entries expired in one second; with jitter they spread over 97 seconds and at most 5 expired together.' },
      { text: 'To make entries live longer on average', correct: false, why: 'The average rises by a minute, but that is a side effect; the aim is to spread expiries.' },
      { text: 'Because Redis rounds TTLs to whole minutes', correct: false, why: 'Redis keeps TTLs in milliseconds.' },
      { text: 'To defeat cache poisoning by attackers', correct: false, why: 'Jitter does nothing against poisoning; key design and validation do.' },
    ],
  },
  {
    id: 'm07-q12',
    type: 'single',
    prompt: 'A price-sync worker holds a Redis lock with fencing token 33 and stalls in a GC pause. Where must token 33 be checked so that its late write cannot overwrite a newer one?',
    options: [
      { text: 'In the store being written, for example `update ... where fencing_token < :token`', correct: true, why: 'Only the store sees both writes, so only it can reject the older token, as the recorded `0 rows, rejected` shows.' },
      { text: 'In the worker, by checking that the lock key still exists before writing', correct: false, why: 'The check and the write are two steps; the lease can expire between them, and the paused worker still writes.' },
      { text: 'In Redis, by making the lease longer than any GC pause', correct: false, why: 'No lease is longer than every possible pause, and a long lease blocks others when a holder dies.' },
      { text: 'In the lock release script', correct: false, why: 'The release only protects the next holder\'s lock; the damaging write happened before it.' },
    ],
  },
  {
    id: 'm07-q13',
    type: 'short',
    prompt: 'Which Valkey 9.0 command deletes a key only if its value equals a given string, the safe way to release a lock?',
    accept: ['DELIFEQ', 'DELIFEQ key value', '/^delifeq(\\s+\\S+\\s+\\S+)?$/i'],
    answer: '`DELIFEQ lock:price-sync:RR-SKU-0042 worker-a:7f3c`',
    why: 'It returns 1 only for the owner, 0 otherwise, as the recorded session shows. Redis 8.4 and Valkey 9.2 offer `DELEX key IFEQ value`, and a Lua compare-and-delete works on every version.',
  },
  {
    id: 'm07-q14',
    type: 'multi',
    prompt: 'Which statements about the recorded token-bucket limiter (capacity 5, refill 1 per second) are true? Select all that apply.',
    options: [
      { text: 'It reads the time with `redis.call(\'TIME\')`, so all pods share one clock.', correct: true, why: 'Pods with skewed clocks would otherwise add tokens at different rates.' },
      { text: 'A burst of 7 requests got five `200`s and two `429`s with `Retry-After: 1`.', correct: true, why: 'That is the recorded output for `scraper-01`.' },
      { text: '`ananya-app` was refused too, because the bucket is per endpoint.', correct: false, why: 'Buckets are keyed per client (`rate:catalogue:<client>`); `ananya-app` started with a full bucket and got `200`.' },
      { text: 'Reading and updating the bucket in one Lua script prevents two pods from spending the same token.', correct: true, why: 'The script runs atomically on the server; a read in Java followed by a write would race.' },
    ],
  },
  {
    id: 'm07-q15',
    type: 'single',
    prompt: 'With Spring Session on Redis and the default save mode, an endpoint gets the `basket` list from the session and calls `basket.add("RR-SKU-0311")` without `setAttribute`. What does the next request on another pod see?',
    options: [
      { text: 'The basket without `RR-SKU-0311`', correct: true, why: 'With `on-set-attribute`, only attributes passed to `setAttribute` are saved; the recorded pod-b answered `[RR-SKU-0042, RR-SKU-0107]`.' },
      { text: 'The basket with `RR-SKU-0311`, because sessions are shared through Redis', correct: false, why: 'Sharing works only for what was saved; an in-place change is invisible to Spring Session.' },
      { text: 'An empty basket, because the session was invalidated', correct: false, why: 'The session is intact; only the in-place change is missing.' },
      { text: 'A `ConcurrentModificationException`', correct: false, why: 'No exception occurs; the change is lost silently, which is why it is a classic bug.' },
    ],
  },
];

export default {
  id: 'm07',
  num: 7,
  phase: 3,
  title: 'Caching with Redis',
  intro:
    'A cache trades correctness for speed, so this module treats caching as a correctness problem first. The Diwali sale continues: toned milk at ₹25.00 sits on the home screen, the catalogue receives thousands of reads a second for one product, and after a price change one pod keeps showing the old price. You will see why with recorded runs on Boot 4.2.1, Caffeine 3.3.1 and Valkey 9.2.2 (the BSD-licensed fork of Redis): what the cache annotations do, how Redis stores, expires, evicts and persists data, how stale entries and stampedes happen and how to stop them, and what else Redis does well, from rate limits to fencing tokens. The lab *Caching the catalogue* then caches product reads, evicts on update, shields a hot product from a stampede and stores idempotency keys, with a k6 run before and after.',
  objectives: [
    'Cache reads with `@Cacheable`, `@CachePut` and `@CacheEvict`, choose keys and conditions, and avoid the proxy, key-collision and mutability traps.',
    'Run Redis or Valkey as a bounded cache: data types, TTLs, eviction policies, persistence, Lettuce timeouts, per-cache TTLs and Jackson 3 JSON values.',
    'Prevent stale entries by evicting after commit, writing versioned entries and broadcasting invalidations to per-pod caches.',
    'Measure and stop stampedes and hot keys with per-key coalescing, TTL jitter and local caches.',
    'Use Redis for rate limits, idempotency keys, locks with fencing tokens, sessions and streams, and say where each stops being safe.',
  ],
  lessons: [l7_1, l7_2, l7_3, l7_4],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m07',
    title: 'Review: Caching with Redis',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m05', 'm06', 'm07'],
        count: 12,
        body: 'Twelve questions mixed from PostgreSQL, JPA and this module. Commit to each answer before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M7 lesson with your lowest score and rebuild it from its recorded output. For 7.1, cover the `SQL x1` and `cache` column of the annotations run and predict each line. For 7.2, predict the eviction table row by row, then the three crash-test results. For 7.3, explain each row of the stampede table aloud, including why `sync = true` on Redis made 100 loads, and draw the race timeline from memory. For 7.4, retell the fencing run step by step and say which line of SQL stopped the stale write. Finish with that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'During the Diwali sale, customers complain that the app still shows ₹30.00 for toned milk ten minutes after the ₹25.00 sale price went live, and the catalogue database CPU jumps every ten minutes. Walk me through how you investigate and what you change.',
      points: [
        'Start from evidence: the price in PostgreSQL, the entry and TTL in Redis, and what each pod returns, to find the stale layer.',
        'Name the stale-price causes: a per-pod L1 without invalidation, an eviction before commit, or a late reader putting an old version back after the delete.',
        'Fix them: evict after commit, versioned writes compared on the server, a pub/sub broadcast for L1, and short L1 TTLs as the bound.',
        'Read the ten-minute spikes as synchronised expiry of a hot key: a stampede, which `sync = true` on a Redis cache does not stop with Spring Data Redis 4.',
        'Fix those with per-key coalescing (`SET NX PX` or Caffeine `sync`), an L1 for the hot key, TTL jitter, and no `FLUSHALL` at peak.',
        'Keep money safe: checkout prices from the database, and agree a staleness budget per cache with monitoring of hit ratio and database load.',
      ],
      model:
        'First I would establish where the old price lives. PostgreSQL says ₹25.00; I check `GET` and `TTL` on `products::RR-SKU-0042` in Redis, and I call each pod. If Redis is right and only some pods are wrong, it is their local Caffeine copies: the eviction happened on one pod and nobody told the others, so I add a pub/sub invalidation and cut the L1 TTL to seconds. If Redis itself is stale, either the eviction ran before the commit and a reader reloaded the old row, or a slow reader put version 1 back after the delete; I move eviction after the commit and write entries with a version, compared in a Lua script. The CPU jumps every ten minutes are the hot key expiring: all requests miss together. With Spring Data Redis 4, `sync = true` does not coalesce on Redis, so I add a per-key `SET NX PX` refresh lock, a short L1 for the hot product and TTL jitter. Checkout always prices from the database, and I would add a staleness probe and hit-ratio alerts.',
    },
  },
  summary: `Caching is a correctness decision with a speed benefit. Every entry is a copy, and every copy needs an owner, a lifetime and a way to be corrected.

- **Spring's abstraction (7.1):** a proxy builds a key from the arguments; \`@Cacheable\` skips the method on a hit, \`@CachePut\` always runs it, \`@CacheEvict\` removes after success. Nothing works without \`@EnableCaching\`, and self-invocation bypasses it. Caffeine is the bounded local cache; it hands out references, so cache immutable values.
- **Redis and Valkey (7.2):** the same protocol; Redis 8 is AGPLv3, RSALv2 or SSPLv1, Valkey is BSD 3-Clause. Set \`maxmemory\` and an \`allkeys\` policy for a cache, write the TTL with every \`SET\`, choose RDB, AOF or no persistence on purpose, set the Lettuce timeout, and use Jackson 3 serialisers with a type validator.
- **Failure modes (7.3):** evict after commit, version entries against late readers, broadcast L1 evictions, coalesce misses per key, jitter TTLs, shield hot keys with L1.
- **Beyond caching (7.4):** Lua token buckets, \`SET NX PX\` for idempotency keys and leases, compare-and-delete to release, fencing tokens where the data lives, Spring Session on a \`noeviction\` instance, streams for internal queues only.

| Need | Choose |
|---|---|
| Fast reads inside one pod | Caffeine with \`maximumSize\` and \`expireAfterWrite\` |
| Shared cache for all pods | Redis or Valkey, \`allkeys-lru\`, per-cache TTLs, JSON values |
| Hot key at peak | Caffeine L1 (seconds) over Redis L2 with invalidation messages |
| Stampede protection | \`sync = true\` on Caffeine, or a per-key \`SET NX PX\` lock on Redis |
| Price or stock for a decision | PostgreSQL, inside the transaction, never the cache |
| Mutual exclusion that protects data | fencing tokens or database locks; a Redis lease avoids duplicate work |

#### Top traps

1. \`@Cacheable(sync = true)\` on a Redis cache does not coalesce with the default writer: 100 misses, 100 loads.
2. A plain \`SET\` removes a key's TTL.
3. \`volatile-*\` eviction with keys that have no TTL behaves like \`noeviction\`.
4. Your own \`RedisCacheConfiguration\` bean silently drops \`spring.cache.redis.*\`.
5. Delete-after-write still caches an old value when a slow reader writes last.
6. Releasing a lock with \`DEL\` deletes the next holder's lock.`,
  cheatsheets: [
    {
      id: 'cs-redis-caching',
      title: 'Redis and caching',
      intro: 'Spring cache annotations and properties, Redis cache configuration for Boot 4.2.1 (Spring Data Redis 4.2.1, Lettuce 7.8.0, Jackson 3), the `valkey-cli` commands used in this module, the failure-mode defences with their recorded numbers, and Redis beyond caching. Valkey 9.2.2 and Redis 8.12.2 accept the same commands unless noted.',
      sections: [
        {
          title: 'Spring cache annotations',
          md: `| Use | Write |
|---|---|
| read, cache on miss | \`@Cacheable(cacheNames = "products", key = "#sku")\` |
| cache only some calls | \`condition = "#text.length() >= 3"\` (before), \`unless = "#result.isEmpty()"\` (after) |
| update and replace | \`@CachePut(cacheNames = "products", key = "#result.sku()")\` |
| remove | \`@CacheEvict(cacheNames = "products", key = "#sku")\`, \`allEntries = true\`, \`beforeInvocation = true\` |
| several at once | \`@Caching(put = ..., evict = ...)\` |
| compute once per key | \`sync = true\` (Caffeine: per JVM; Redis default writer: no effect) |

- Needs \`@EnableCaching\`; self-invocation and \`private\` methods bypass the proxy.
- Default key: the single argument, or \`SimpleKey(args)\`; the method name is not part of it.
- Provider order: Generic, JCache, Hazelcast, Infinispan, Couchbase, Redis, Caffeine, Cache2k, Simple; force one with \`spring.cache.type\`.
- \`TransactionAwareCacheDecorator\` or \`transactionAware()\`: puts and evictions after commit.`,
        },
        {
          title: 'Boot properties',
          md: `\`\`\`properties
spring.cache.cache-names=products,search
spring.cache.caffeine.spec=maximumSize=10000,expireAfterWrite=10m,recordStats
spring.cache.redis.time-to-live=10m        # none by default
spring.cache.redis.cache-null-values=true  # default
spring.cache.redis.use-key-prefix=true     # default: products::RR-SKU-0042
spring.cache.redis.enable-statistics=true  # default false; needed for cache metrics
spring.data.redis.host=localhost
spring.data.redis.port=6379
spring.data.redis.timeout=250ms            # Lettuce default: 60 s
spring.data.redis.connect-timeout=2s
spring.data.redis.client-name=catalogue-service
\`\`\`

Metrics: \`cache.gets{result=hit|miss}\`, \`cache.puts\`, \`cache.evictions\` for caches created at start-up; \`GET\` and \`DELETE /actuator/caches\`.`,
        },
        {
          title: 'Redis cache configuration (Spring Data Redis 4)',
          md: `\`\`\`java
@Bean
RedisCacheManagerBuilderCustomizer catalogueCaches() {
    var json = GenericJacksonJsonRedisSerializer.builder()
            .enableSpringCacheNullValueSupport()
            .enableDefaultTyping(BasicPolymorphicTypeValidator.builder()
                    .allowIfSubType("in.rasoirush.").allowIfSubType("java.math.").build())
            .build();
    return builder -> {
        var defaults = builder.cacheDefaults()        // keeps spring.cache.redis.*
                .serializeValuesWith(SerializationPair.fromSerializer(json));
        builder.cacheDefaults(defaults)
               .withCacheConfiguration("products", defaults.entryTtl(Duration.ofMinutes(10)))
               .withCacheConfiguration("stock", defaults.entryTtl(Duration.ofSeconds(15)));
    };
}
\`\`\`

- Jackson 3 serialisers: \`GenericJacksonJsonRedisSerializer\`, \`JacksonJsonRedisSerializer<T>\`; the \`Jackson2\` ones are deprecated for removal. Add \`spring-boot-starter-jackson\`.
- Per-entry TTL: \`entryTtl(RedisCacheWriter.TtlFunction)\`, for jitter or a short "not found".
- Writes are asynchronous with Lettuce; \`RedisCacheWriter.create(factory, c -> c.immediateWrites())\` waits.
- \`BatchStrategies.scan(1000)\` instead of the default \`KEYS\` for \`clear\`.
- A \`RedisCacheConfiguration\` bean of your own replaces the property-based defaults.`,
        },
        {
          title: 'valkey-cli essentials',
          md: `\`\`\`terminal
$ valkey-cli SET products::RR-SKU-0042 '{"price":"30.00"}' EX 600
$ valkey-cli TTL products::RR-SKU-0042
$ valkey-cli SET products::RR-SKU-0042 '{"price":"25.00"}' KEEPTTL
$ valkey-cli HEXPIRE product:RR-SKU-0042 21600 FIELDS 1 sale_price
$ valkey-cli --scan --pattern 'products::*'
$ valkey-cli CONFIG SET maxmemory-policy allkeys-lru
$ valkey-cli INFO keyspace
$ valkey-cli INFO stats | grep -E 'evicted_keys|keyspace_(hits|misses)'
$ valkey-cli OBJECT FREQ products::RR-SKU-0042
$ valkey-cli --hotkeys
$ valkey-cli SLOWLOG GET 10
\`\`\`

| Setting | Default (Valkey 9.2.2) | For a cache |
|---|---|---|
| \`maxmemory\` | \`0\` (no limit) | below the container limit |
| \`maxmemory-policy\` | \`noeviction\` | \`allkeys-lru\` or \`allkeys-lfu\` |
| \`save\` | \`3600 1 300 100 60 10000\` | \`""\` |
| \`appendonly\` / \`appendfsync\` | \`no\` / \`everysec\` | \`no\`; \`yes\` for sessions and keys |`,
        },
        {
          title: 'Failure modes and defences',
          md: `| Problem | Defence | Recorded evidence |
|---|---|---|
| eviction before commit | evict after commit | \`TransactionAwareCacheDecorator\` |
| late reader after delete | versioned put-if-newer in Lua | late put of version 1 rejected |
| stale pod L1 | pub/sub invalidation, short L1 TTL | pod-b 30.00, then 25.00 |
| stampede | per-key \`SET NX PX\` lock or Caffeine \`sync\` | 100 loads down to 1, 0.2 s |
| synchronised expiry | TTL jitter with \`TtlFunction\` | 1 second down to 97 seconds |
| hot key | L1 per pod, small values, key copies | \`HOTKEYS GET\` about 129,000 reads/s |
| missing SKUs | short negative caching, input validation | "not found" cached 30 s |`,
        },
        {
          title: 'Beyond caching',
          md: `\`\`\`terminal
$ valkey-cli SET idem:payments:8e03978e-40d5-43e8-bc93-6894a57f9324 IN_PROGRESS NX PX 86400000
$ valkey-cli SET idem:payments:8e03978e-40d5-43e8-bc93-6894a57f9324 '201 {"paymentId":"pay-000001"}' XX KEEPTTL
$ valkey-cli SET lock:price-sync:RR-SKU-0042 worker-a:7f3c NX PX 3000
$ valkey-cli DELIFEQ lock:price-sync:RR-SKU-0042 worker-a:7f3c
$ valkey-cli INCR fence:price-sync:RR-SKU-0042
$ valkey-cli XREADGROUP GROUP notifications c1 COUNT 10 STREAMS order-events ">"
$ valkey-cli XAUTOCLAIM order-events notifications c2 60000 0 COUNT 10
\`\`\`

- Token bucket: one Lua script, \`redis.call('TIME')\`, key per client, \`429\` with \`Retry-After\`.
- Release a lock with compare-and-delete: Lua, \`DELIFEQ\` (Valkey 9.0+), \`DELEX ... IFEQ\` (Redis 8.4+, Valkey 9.2+).
- Fence writes: \`update ... where fencing_token < :token\`.
- Spring Session: \`spring-boot-starter-session-data-redis\`, \`spring.session.timeout\`, call \`setAttribute\` after every change.
- Streams for internal queues; Kafka for business events.`,
        },
      ],
    },
  ],
  refs: [
    { title: 'Spring Framework reference: cache abstraction', url: 'https://docs.spring.io/spring-framework/reference/integration/cache.html' },
    { title: 'Spring Data Redis reference documentation', url: 'https://docs.spring.io/spring-data/redis/reference/' },
    { title: 'Spring Boot reference: caching', url: 'https://docs.spring.io/spring-boot/reference/io/caching.html' },
    { title: 'Valkey documentation topics', url: 'https://valkey.io/topics/' },
    { title: 'Redis licences', url: 'https://redis.io/legal/licenses/' },
  ],
};

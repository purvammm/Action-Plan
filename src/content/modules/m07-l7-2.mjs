// Lesson 7.2 · Redis for back-end engineers
export default {
  id: 'l7-2',
  num: '7.2',
  title: 'Redis for back-end engineers',
  minutes: 60,
  label: 'Core',
  prereqs: ['l7-1'],
  simple:
    'Redis is a separate server that keeps data in memory and answers in well under a millisecond, so every pod of a service can share one cache. It stores more than strings: hashes, sorted sets and streams, each with commands that change them in one step. Because memory is limited, you decide how long keys live, what the server throws away when it is full, and whether anything is written to disk.',
  analogy: {
    text:
      'Picture the big whiteboard in the dispatch room of the Baner dark store. Every picker can read it at a glance instead of walking to the office files, entries written in red expire at the end of the shift, and when the board is full the supervisor wipes the entries nobody has looked at for longest. A photo of the board every hour, or a logbook of every change, lets the morning shift rebuild it after a power cut.',
    limit:
      'A real whiteboard can be read by everyone at once, but Redis runs commands one at a time on one main thread, so a single slow command such as `KEYS *` over millions of keys makes every other client wait.',
  },
  how: `#### Redis and Valkey: one protocol, two licences

Redis is an in-memory data structure server that clients reach over TCP with the RESP protocol. In March 2024 Redis Ltd moved new versions to source-available licences, and the Linux Foundation formed **Valkey**, a fork that continued from Redis 7.2.4 under the BSD 3-Clause licence. Valkey is Redis-compatible: the same protocol and command set, so Spring Data Redis, Lettuce and \`redis-cli\` work against it unchanged. This course runs Valkey 9.2.2 locally; Redis 8.12.2 can replace it in the labs, and the few Valkey-only commands are marked where they appear.

| | Redis 8.12.2 (Redis Open Source) | Valkey 9.2.2 |
|---|---|---|
| Licence | your choice of AGPLv3, RSALv2 or SSPLv1 (7.2 and earlier: BSD 3-Clause) | BSD 3-Clause |
| Governance | Redis Ltd | Linux Foundation project |
| Newer features | \`DELEX ... IFEQ\` (8.4); JSON, search and time series built in | \`DELIFEQ\` (9.0), \`DELEX\` and \`HOTKEYS\` (9.2); modules in \`valkey/valkey-bundle\` |
| Image | \`redis:8.12.2\` | \`valkey/valkey:9.2.2\` |

A service that only connects to the server can use either. The licences differ for teams that modify, redistribute or sell the server as a service, which is a question for your legal team, not for this lesson.

#### The data types a back end uses

Every key holds one type, and every command on it runs atomically, because the server executes commands one after another on a single main thread.

| Type | Rasoi Rush use | Commands |
|---|---|---|
| String | a cached product as JSON, a counter, a lock | \`SET ... EX\`, \`GET\`, \`INCRBY\`, \`SET ... NX PX\` |
| Hash | product fields, stock per store | \`HSET\`, \`HINCRBY\`, \`HEXPIRE\` for one field |
| Sorted set | best sellers at Baner today | \`ZINCRBY\`, \`ZREVRANGE ... WITHSCORES\` |
| Set | SKUs in the Diwali sale | \`SADD\`, \`SISMEMBER\` |
| Stream | an event log read by consumer groups | \`XADD\`, \`XREADGROUP\` (lesson 7.4) |

Small hashes and sorted sets use the compact \`listpack\` encoding, and integers are stored as \`int\`; the session shows both with \`OBJECT ENCODING\`. Commands that walk a whole key or keyspace are O(N) and block everyone: use \`SCAN\` (\`valkey-cli --scan\`) instead of \`KEYS\`, and keep values small.

#### TTLs, and the overwrite trap

\`SET key value EX 600\` stores a value for 600 seconds; \`TTL\` answers \`-1\` for a key without expiry and \`-2\` for a missing key. A plain \`SET\` on an existing key **removes its TTL**: the recorded session went from \`600\` to \`-1\`, and a price written that way never expires. Write the TTL on every \`SET\`, or use \`KEEPTTL\`. Since Valkey 9.0 (Redis 7.4), \`HEXPIRE\` gives one hash field its own TTL, here a sale price for six hours. Expired keys are removed when touched and by a background sampling cycle, so memory is freed gradually.

#### When memory is full: maxmemory and eviction

The defaults are \`maxmemory 0\` (no limit) and \`maxmemory-policy noeviction\`: a cache that keeps growing fills the machine. Set a limit and a policy. The \`allkeys-*\` policies may evict any key; the \`volatile-*\` policies (\`-lru\`, \`-lfu\`, \`-random\`, \`-ttl\`) only keys that have a TTL. LRU is approximated by sampling 5 keys (\`maxmemory-samples\`), and LFU uses a logarithmic counter per key that decays every minute.

The eviction run capped Valkey at 8 MB and wrote 10,000 product pages of 1 KB. With \`noeviction\`, 3,322 writes failed with \`OOM command not allowed\`. With \`allkeys-lru\` every write succeeded and about 3,385 keys were evicted. \`volatile-lru\` without TTLs behaved exactly like \`noeviction\`; with TTLs on half the keys, it evicted only those and kept all 5,000 keys without a TTL.

{{diagram:l7-2-stack}}

#### Persistence: none, RDB or AOF

**RDB** writes point-in-time snapshots (\`dump.rdb\`) from a forked child, on \`BGSAVE\` or at the \`save\` points, by default \`3600 1 300 100 60 10000\`. **AOF** appends every write to a log, a base file plus incremental files and a manifest in \`appendonlydir/\`, flushed to disk every second by default (\`appendfsync everysec\`). The crash test killed the server with \`kill -9\` after three writes: no persistence kept 0 keys, RDB kept the 2 written before its snapshot, and AOF kept all 3. A pure cache can run without persistence, as \`labs/infra\` does, at the price of a cold cache after a restart. Sessions and idempotency keys need AOF and a replica, or PostgreSQL.

#### Lettuce, and Spring's Redis cache

\`spring-boot-starter-data-redis\` brings Spring Data Redis 4.2.1 and Lettuce 7.8.0, a thread-safe client on Netty: one connection carries commands from every thread. The JSON run made 200 concurrent reads on virtual threads, and the server listed only 2 connections from the service. Lettuce's default command timeout is 60 seconds (\`RedisURI.DEFAULT_TIMEOUT\`), so always set \`spring.data.redis.timeout\` (250 ms in the run).

Boot's \`RedisCacheManager\` reads \`spring.cache.redis.*\`: \`time-to-live\` (none by default), \`key-prefix\`, \`use-key-prefix\` (\`true\`, giving keys like \`products::RR-SKU-0042\`), \`cache-null-values\` (\`true\`) and \`enable-statistics\` (\`false\`). Values default to \`JdkSerializationRedisSerializer\`, which refused the \`Product\` record: \`Cannot serialize value of type in.rasoirush.catalogue.Product without a serializer\`. For JSON with Jackson 3, Spring Data Redis 4 provides \`GenericJacksonJsonRedisSerializer\` (stores the class in \`@class\`) and \`JacksonJsonRedisSerializer<T>\` (one fixed type). The Jackson 2 classes \`GenericJackson2JsonRedisSerializer\` and \`Jackson2JsonRedisSerializer\` are deprecated for removal since 4.0. Add \`spring-boot-starter-jackson\`, because the Redis starter does not bring Jackson.

A \`RedisCacheManagerBuilderCustomizer\` sets per-cache configuration with \`withCacheConfiguration(name, config)\`, and a \`RedisCacheWriter.TtlFunction\` computes a TTL per entry: 600 s for products, 30 s for a cached "not found", 15 s for stock. Start from \`builder.cacheDefaults()\`, because a \`RedisCacheConfiguration\` bean of your own replaces Boot's defaults and silently drops the \`spring.cache.redis.*\` properties. Two details from the run: a cached \`null\` is stored as JDK-serialised \`NullValue\` bytes whatever serialiser you choose, and with Lettuce the cache writes \`put\`, \`evict\` and \`clear\` **asynchronously**, so the call returns before Redis has applied it. Use \`RedisCacheWriter.create(factory, c -> c.immediateWrites())\` when the next read must see the change.`,
  diagrams: [
    {
      id: 'l7-2-stack',
      type: 'layers',
      title: 'From @Cacheable to Valkey memory and disk',
      desc:
        'A vertical stack of six layers. At the top, catalogue-service calls a @Cacheable method and the proxy computes the key RR-SKU-0042. Below it, RedisCache adds the products:: prefix, the TTL of 600 seconds and the JSON serialiser. The RedisCacheWriter sends GET and SET with PX, asynchronously for puts and evictions when Lettuce is used. Lettuce carries every thread\'s commands over one shared connection with a command timeout. Valkey runs commands on a single main thread, keeps keys with their TTLs in memory and evicts by maxmemory-policy when full. At the bottom, optional persistence writes RDB snapshots or an append-only file to disk.',
      layers: [
        { label: 'catalogue-service: @Cacheable("products")', sub: 'proxy and CacheInterceptor, key RR-SKU-0042', kind: 'box' },
        { label: 'RedisCacheManager and RedisCache', sub: 'products:: prefix, TTL 600 s, JSON serialiser', kind: 'accent' },
        { label: 'RedisCacheWriter', sub: 'GET, SET PX; asynchronous put and evict on Lettuce', kind: 'box' },
        { label: 'Lettuce 7.8.0', sub: 'one shared connection for all threads, command timeout', kind: 'box' },
        { label: 'Valkey 9.2.2, one main thread', sub: 'keys with TTLs in memory; maxmemory-policy evicts when full', kind: 'accent' },
        { label: 'Disk, optional', sub: 'dump.rdb snapshots, appendonlydir log', kind: 'muted' },
      ],
      caption: 'Each layer has a setting to own: TTL, timeout, eviction, disk.',
    },
  ],
  example: {
    intro:
      'Four recorded runs against Valkey 9.2.2. A `valkey-cli` session works through the data types and the TTL trap; an eviction run fills a server capped at 8 MB under five policies; a crash test kills `valkey-server` with three persistence settings; and `catalogue-service` on Boot 4.2.1 caches products in Redis, first with Boot\'s default serialiser and then with Jackson 3 JSON and per-cache TTLs, after which `valkey-cli` inspects what was stored.',
    tabs: [
      { label: 'Data types and TTLs', example: 'm07/l7-2/data-types' },
      { label: 'Eviction under maxmemory', example: 'm07/l7-2/eviction' },
      { label: 'RDB and AOF after kill -9', example: 'm07/l7-2/persistence' },
      { label: 'Spring cache on Redis: TTLs and JSON', example: 'm07/l7-2/redis-cache-json' },
      {
        label: 'Valkey or Redis 8 in Docker',
        illustrative: true,
        code: {
          lang: 'bash',
          title: 'start a local cache',
          code: `# Valkey 9.2.2 as a pure cache: no persistence, 128 MB, LRU eviction (as in labs/infra/compose.yaml)
docker run -d --name rr-valkey -p 6379:6379 valkey/valkey:9.2.2 \\
  valkey-server --save "" --appendonly no --maxmemory 128mb --maxmemory-policy allkeys-lru
docker exec -it rr-valkey valkey-cli INFO keyspace

# Redis 8.12.2 instead (AGPLv3, RSALv2 or SSPLv1): the same flags, the same Spring configuration
docker run -d --name rr-redis -p 6379:6379 redis:8.12.2 \\
  redis-server --save "" --appendonly no --maxmemory 128mb --maxmemory-policy allkeys-lru`,
        },
        why: 'Containers cannot start in the build environment, so these commands were not run; the recorded tabs used a local valkey-server 9.2.2 binary with the same settings.',
      },
    ],
    after:
      'Three numbers deserve a second look. The TTL of `products::RR-SKU-0042` fell to `-1` after an ordinary `SET`, which is how stale prices become permanent. In the eviction table, `volatile-lru` without TTLs rejected exactly as many writes as `noeviction`, because it found nothing it was allowed to evict. In the Spring run, the JSON value carries `"@class":"in.rasoirush.catalogue.Product"` and writes the price as `["java.math.BigDecimal",30.00]`, the form default typing uses for a non-final scalar; renaming the class or its package makes existing entries unreadable, so flush the cache or change the key prefix when you refactor. The run pauses 50 ms after each call because cache writes are asynchronous: in test runs without the pause, the second read of the same SKU sometimes missed and loaded it again.',
  },
  tryIt: [
    {
      id: 'l7-2-t1',
      type: 'command',
      prompt:
        'Write the `valkey-cli` command that caches the JSON `{"sku":"RR-SKU-0107","price":"95.00"}` under the key `products::RR-SKU-0107` for 10 minutes, in one command.',
      accept: [
        '/^(valkey-cli\\s+|redis-cli\\s+)?set\\s+products::rr-sku-0107\\s+.+\\s+(ex\\s+600|px\\s+600000)\\s*$/i',
      ],
      answer: '`valkey-cli SET products::RR-SKU-0107 \'{"sku":"RR-SKU-0107","price":"95.00"}\' EX 600`',
      why: 'The expiry belongs in the same command as the value. A `SET` followed by a separate `EXPIRE` leaves a window in which the key has no TTL, and any later `SET` without `EX` or `KEEPTTL` removes the TTL again, as the recorded session shows.',
    },
    {
      id: 'l7-2-t2',
      type: 'predict',
      prompt:
        'A Valkey used by `catalogue-service` has `maxmemory 2gb` and `maxmemory-policy volatile-lru`. The service writes every cache entry with a plain `SET`, without a TTL. What happens on the evening the data reaches 2 GB?',
      options: [
        { text: 'Writes fail with `OOM command not allowed`, and reads still work.', correct: true, why: 'Right. `volatile-lru` may evict only keys with a TTL, and there are none, so the server behaves like `noeviction`. In the recorded run it rejected 3,322 of 10,000 writes, the same as `noeviction`.' },
        { text: 'The least recently used keys are evicted and every write succeeds.', correct: false, why: 'That is `allkeys-lru`. The `volatile-*` policies never touch keys without an expiry.' },
        { text: 'Valkey starts writing cold keys to disk.', correct: false, why: 'Eviction deletes keys; there is no swapping to disk. RDB and AOF are for persistence, not for extra memory.' },
        { text: 'The server crashes and restarts empty.', correct: false, why: 'Valkey enforces `maxmemory` by refusing writes or evicting; it does not crash at the limit. The operating system may still kill it if `maxmemory` is set higher than the container allows.' },
      ],
    },
    {
      id: 'l7-2-t3',
      type: 'fixbug',
      prompt:
        '`application.properties` contains `spring.cache.redis.time-to-live=10m`, yet `TTL products::RR-SKU-0042` answers `-1` after this configuration was added. Click the line that explains it.',
      code: `@Configuration(proxyBeanMethods = false)
class CacheConfig {
    @Bean
    RedisCacheConfiguration cacheConfiguration() {
        return RedisCacheConfiguration.defaultCacheConfig()
                .serializeValuesWith(SerializationPair.fromSerializer(
                        new JacksonJsonRedisSerializer<>(Product.class)));
    }
}`,
      bugLines: [5],
      fix: 'Your own `RedisCacheConfiguration` bean replaces the one Boot builds from `spring.cache.redis.*`, and `defaultCacheConfig()` has no TTL. Either add `.entryTtl(Duration.ofMinutes(10))` here, or delete the bean and use a `RedisCacheManagerBuilderCustomizer` that starts from `builder.cacheDefaults()` and changes only the serialiser, as the recorded `JsonCacheConfig` does.',
      why: 'Boot calls `redisCacheConfiguration.getIfAvailable(...)` and builds its property-based configuration only when no such bean exists. `RedisCacheConfiguration.defaultCacheConfig()` means: no expiry, null values allowed, key prefix on, JDK value serialiser.',
    },
  ],
  mistakes: [
    {
      mistake: 'Overwriting a cached value with a plain `SET` (or `opsForValue().set(key, value)` without a duration) and losing its TTL.',
      fix: 'Pass the TTL on every write (`SET ... EX 600`, `set(key, value, Duration.ofMinutes(10))`) or use `KEEPTTL`. Alert on keys without expiry in a cache instance (`INFO keyspace` shows `keys` and `expires`).',
    },
    {
      mistake: 'Running a cache with the defaults `maxmemory 0` and `noeviction`, or with a `volatile-*` policy while keys have no TTL.',
      fix: 'Set `maxmemory` below the container limit and `allkeys-lru` or `allkeys-lfu` for a pure cache. Keep sessions, rate limits and idempotency keys in a separate instance with `noeviction`.',
    },
    {
      mistake: 'Using `KEYS` in scripts or relying on `@CacheEvict(allEntries = true)` with the default `KEYS` batch strategy on a large keyspace.',
      fix: 'Use `SCAN` (`valkey-cli --scan --pattern`) and build the cache writer with `BatchStrategies.scan(1000)`, for example `RedisCacheWriter.nonLockingRedisCacheWriter(factory, BatchStrategies.scan(1000))`.',
    },
    {
      mistake: 'Keeping the JDK serialiser (binary, tied to class layout), or switching to `RedisSerializer.json()` with unrestricted default typing.',
      fix: 'Use `JacksonJsonRedisSerializer<T>` per cache, or `GenericJacksonJsonRedisSerializer` with a `BasicPolymorphicTypeValidator` that allows only your own packages, so a forged `@class` cannot instantiate arbitrary types.',
    },
    {
      mistake: 'Leaving Lettuce at its 60-second default command timeout.',
      fix: 'Set `spring.data.redis.timeout` (for example 250 ms) and `spring.data.redis.connect-timeout`, and treat a slow cache as a miss with a logging `CacheErrorHandler` rather than letting request threads queue for a minute.',
    },
  ],
  production:
    'Managed offerings such as Amazon ElastiCache and Google Memorystore support Valkey, so the choice between Redis and Valkey is often made by the platform team on licence and price. Whatever runs it, memory is the cost: size `maxmemory` at about 70 to 80 per cent of the container or node memory, because `BGSAVE` and AOF rewrites fork the process and copy-on-write pages need headroom (Valkey 9.2 adds an opt-in forkless save that needs far less). For availability, run a replica with Sentinel, or a cluster when one node cannot hold the data; a cluster spreads keys over 16,384 hash slots, and multi-key commands or Lua scripts must keep their keys in one slot with a hash tag such as `{RR-SKU-0042}`. Lock it down: TLS, one ACL user per service with only the commands and key patterns it needs (`ACL SETUSER catalogue on ~products::* +get +set +del`, with its password from the secret store), and no public port. Watch `used_memory`, `evicted_keys`, `keyspace_hits` and `keyspace_misses` in `INFO`, `SLOWLOG GET` for slow commands, and client-side timeouts in Micrometer. Treat the cache as optional: with a short Lettuce timeout and a logging `CacheErrorHandler`, an outage of Redis makes the catalogue slower, not unavailable, provided PostgreSQL can absorb the extra reads for a while.',
  deeper:
    'Lettuce speaks RESP3 when the server supports it, which enables server-assisted client-side caching: after `CLIENT TRACKING ON`, the server remembers which keys a connection has read and pushes an invalidation message when another client changes one, so an in-process copy can be dropped without a pub/sub channel of your own. `spring.data.redis.lettuce.read-from=replicaPreferred` spreads reads over replicas, but replication is asynchronous, so a read can return a value the primary has already replaced. With `io-threads`, reading sockets and writing replies can move to extra threads on large nodes, while commands still execute on the main thread, which preserves atomicity. Pipelining sends many commands without waiting for each reply (the eviction run used `valkey-cli --pipe`), while `MULTI`/`EXEC` and Lua scripts guarantee that a group of commands runs without interleaving. For deletes of large keys, `UNLINK` frees memory in the background; in Valkey 9.2.2, `lazyfree-lazy-user-del` defaults to `yes`, so `DEL` does the same.',
  interview: {
    answer:
      'I treat Redis as a shared, bounded, in-memory store. For a cache I set `maxmemory` and `allkeys-lru` or `allkeys-lfu`, because the defaults are no limit and `noeviction`, and `volatile` policies only evict keys with a TTL. Every write carries its TTL, since a plain `SET` removes it. Persistence depends on the data: a pure cache can run without it, while sessions or idempotency keys need AOF with `everysec` and a replica, or belong in PostgreSQL. In Spring Boot I use Lettuce with a short command timeout instead of the 60-second default, per-cache TTLs through a builder customiser, and Jackson 3 JSON values with a type validator. Valkey is the BSD-licensed fork of Redis 7.2.4 and speaks the same protocol, so the client code does not change.',
    followUps: [
      {
        q: 'RDB or AOF?',
        a: 'RDB is a compact point-in-time snapshot, good for backups and fast restarts, but you lose everything since the last snapshot. AOF logs every write and with `everysec` loses at most about a second. Production data stores often run both; a pure cache often runs neither.',
      },
      {
        q: 'Why is one Lettuce connection enough for hundreds of threads?',
        a: 'Lettuce is asynchronous and thread-safe: it pipelines commands from all threads over one Netty connection and matches replies in order, while the server executes commands one at a time anyway. You need a pool only for blocking commands or `MULTI` transactions that must own a connection.',
      },
    ],
  },
  recall: {
    line: 'Redis/Valkey: one thread, atomic commands; plain SET drops the TTL; maxmemory 0 + noeviction by default, volatile-* evicts only TTL keys; RDB snapshot vs AOF everysec; Lettuce 60 s timeout by default; Jackson 3 serialisers are GenericJacksonJsonRedisSerializer and JacksonJsonRedisSerializer.',
    cards: [
      { front: 'What does a plain `SET` do to a key that had a TTL?', back: 'It removes the TTL, so the key never expires (`TTL` returns -1). Pass `EX`/`PX` again or use `KEEPTTL`.' },
      { front: 'Which licences apply to Redis 8 and to Valkey 9?', back: 'Redis 8 (Redis Open Source) is available under AGPLv3, RSALv2 or SSPLv1, at the user\'s choice. Valkey, forked from Redis 7.2.4 under the Linux Foundation, is BSD 3-Clause.' },
      { front: 'Name the Spring Data Redis 4 JSON serialisers for Jackson 3.', back: '`GenericJacksonJsonRedisSerializer` (writes the class in `@class`, use a type validator) and `JacksonJsonRedisSerializer<T>` (one fixed type). The Jackson 2 variants are deprecated for removal since 4.0.' },
      { front: 'What did the `kill -9` crash test keep with RDB and with AOF everysec?', back: 'RDB kept the 2 keys written before the `BGSAVE` and lost the third; AOF with `appendfsync everysec` kept all 3, because more than a second had passed.' },
    ],
  },
  quick: [
    {
      id: 'l7-2-q1',
      type: 'single',
      prompt: 'Which eviction policy fits a Valkey instance that holds only cache entries, some of them without a TTL?',
      options: [
        { text: '`allkeys-lru` (or `allkeys-lfu`)', correct: true, why: 'Any key may be evicted, so writes keep succeeding when memory is full.' },
        { text: '`volatile-lru`', correct: false, why: 'Keys without a TTL can never be evicted, so the server rejects writes once those fill memory.' },
        { text: '`noeviction`', correct: false, why: 'That is the default and right for data that must not disappear, not for a cache.' },
        { text: '`volatile-ttl`', correct: false, why: 'It evicts the keys closest to expiry, and again only keys that have a TTL.' },
      ],
    },
    {
      id: 'l7-2-q2',
      type: 'multi',
      prompt: 'Which statements about Boot 4.2\'s auto-configured `RedisCacheManager` are true? Select all that apply.',
      options: [
        { text: 'Values are serialised with `JdkSerializationRedisSerializer` unless you change it.', correct: true, why: 'Recorded: the non-`Serializable` record failed with "Cannot serialize value ... without a serializer".' },
        { text: 'Entries never expire unless `spring.cache.redis.time-to-live` or a per-cache TTL is set.', correct: true, why: 'The default configuration is eternal.' },
        { text: 'Keys are prefixed with the cache name and `::`.', correct: true, why: '`use-key-prefix` is `true`, giving `products::RR-SKU-0042`.' },
        { text: 'A `RedisCacheConfiguration` bean of your own is merged with the `spring.cache.redis.*` properties.', correct: false, why: 'It replaces them; Boot builds its property-based configuration only when no such bean exists.' },
      ],
    },
    {
      id: 'l7-2-q3',
      type: 'short',
      prompt: 'Which Boot property sets the Lettuce command timeout? Give the property name.',
      accept: ['spring.data.redis.timeout', '/^spring\\.data\\.redis\\.timeout(\\s*[=:].*)?$/i'],
      answer: '`spring.data.redis.timeout`, for example `spring.data.redis.timeout=250ms`.',
      why: 'Without it Lettuce waits up to 60 seconds for a reply, so a slow Redis ties up request threads for a minute.',
    },
  ],
  refs: [
    { title: 'Spring Data Redis reference: Redis cache', url: 'https://docs.spring.io/spring-data/redis/reference/redis/redis-cache.html' },
    { title: 'Valkey documentation: key eviction and persistence', url: 'https://valkey.io/topics/lru-cache/' },
    { title: 'Redis licences (Redis 8: AGPLv3, RSALv2 or SSPLv1)', url: 'https://redis.io/legal/licenses/' },
  ],
};

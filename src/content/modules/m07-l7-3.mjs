// Lesson 7.3 · Cache patterns and failure modes
export default {
  id: 'l7-3',
  num: '7.3',
  title: 'Cache patterns and failure modes',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l7-1', 'l7-2'],
  simple:
    'Most caches sit beside the database: the code reads the cache, falls back to the database on a miss, and fills the cache on the way back. Things go wrong at the edges: many requests miss at the same moment and flood the database, one product takes most of the traffic, or an update and a slow read cross so that an old price stays cached. Each failure has a known defence, and you can prove each one with a run.',
  analogy: {
    text:
      'A chai stall at Pune station pours from a big flask and brews a fresh pot when the flask runs dry. If the flask empties at the moment the Deccan Queen arrives, fifty passengers ask at once, and a stall that brews fifty pots instead of one has had a stampede. If the owner changes the recipe while a helper is still pouring the old pot into the flask, passengers drink the old recipe until the flask is next emptied: a stale cache.',
    limit:
      'The stall owner can see the queue and the helper; pods of a service cannot see each other, so they only coordinate a single refill or an invalidation through something shared, such as a Redis key or channel.',
  },
  how: `#### Four ways to place a cache

| Pattern | Who reads the database | On a write | In Spring |
|---|---|---|---|
| Cache-aside | the application, on a miss | update the database, then evict (or replace) the entry | \`@Cacheable\` plus \`@CacheEvict\` |
| Read-through | the cache, through a loader | as cache-aside | Caffeine \`LoadingCache\`, \`sync = true\` with Caffeine |
| Write-through | the application, through the cache layer | write the database and the cache in the same call | \`@CachePut\` on the update |
| Write-behind | the cache, later, in batches | acknowledged before the database has it | not for prices or orders: a crash loses writes |

Cache-aside is the default for Spring services: PostgreSQL stays the source of truth and every cache entry is a disposable copy. The rest of this lesson is about the ways those copies go wrong.

#### Invalidation: the race that keeps an old price

On a price change you can update the entry or delete it. Deleting is the usual choice: it is idempotent and cheap, and the next reader loads the fresh row. It still has a race, recorded in the first stale-price run:

{{diagram:l7-3-race}}

A reader on another pod missed, read ₹30.00 (version 1) from PostgreSQL and then stalled. The writer committed ₹25.00 (version 2) and deleted the key. The reader resumed and stored version 1, which stayed cached for 600 seconds while the database said ₹25.00. Shorter TTLs only shrink the damage, and deleting a second time after a delay only shrinks the window. To close it, store a version (or \`updated_at\`) with the entry and write only if it is newer. In the second run the writer stored version 2 itself, and the late put of version 1 was rejected by a ten-line Lua script, because only the server can compare and write in one step. Annotations cannot express this; it is \`StringRedisTemplate\` code.

Order matters around the transaction too. An eviction that runs *before* the commit lets a reader reload the old row and cache it again. \`TransactionAwareCacheDecorator\` (Redis: \`RedisCacheManagerBuilder.transactionAware()\`) defers puts and evictions until after the commit, whatever order the cache and transaction advisors run in. Remember that Spring Data Redis writes asynchronously with Lettuce: \`evictIfPresent\` waits for Redis, \`evict\` does not.

#### Two levels, and the pod that did not hear

With a Caffeine L1 in each pod (lesson 7.1), an eviction on pod-a leaves pod-b's copy untouched. In the run, pod-a changed the price to ₹25.00 and pod-b kept answering ₹30.00 from its own L1 for up to 60 seconds. The fix is a broadcast: after evicting L2, pod-a publishes the key on a Redis pub/sub channel, every other pod's \`RedisMessageListenerContainer\` evicts it from L1, and pod-b then read ₹25.00 from Redis. Pub/sub delivers at most once and keeps nothing: a pod that is reconnecting misses the message. Keep the L1 TTL short, seconds rather than minutes, because it is the upper bound on staleness when a message is lost.

{{diagram:l7-3-two-level}}

#### Stampedes and request coalescing

When a hot entry expires, or the cache is empty after a deploy or a flush, every concurrent request misses and goes to the database. The stampede run sent 100 concurrent requests for \`RR-SKU-0042\` to a cold cache in front of a 200 ms query:

| Approach | Database loads | Time | Scope |
|---|---|---|---|
| \`@Cacheable\`, Redis | 100 | 2.4 s (10 pooled connections) | none |
| \`@Cacheable(sync = true)\`, Redis | 100 | 2.0 s | none: the default writer does not lock |
| \`sync = true\`, Redis locking writer | 1 | 3.8 s | one lock for the whole cache, polled every 50 ms |
| \`sync = true\`, Caffeine | 1 | 0.2 s | per key, inside one JVM |
| per-key lock with \`SET NX PX\` | 1 | 0.2 s | per key, across pods |

The second row surprises most people. Up to Spring Data Redis 3.3, \`RedisCache\` serialised \`sync\` loads inside one JVM; since 3.4 it hands the load to its cache writer, and the default non-locking writer does not lock at all. The locking writer coalesces, but through one lock key per cache (\`sync-locking~lock\`), so callers for every key queue behind it, and its lock has no TTL unless you configure \`lockTimeout\`. The working recipe is per key: \`sync = true\` on a local cache, or a short \`SET lock:products:RR-SKU-0042 <token> NX PX 2000\` with a random owner token, whose winner loads, while the others poll the cache and re-check it after taking the lock. Serving the stale value while one caller refreshes (Caffeine's \`refreshAfterWrite\`) avoids the wait altogether.

#### TTL jitter

Entries written together expire together. In the run, 200 products cached in the same moment with a fixed 10-minute TTL all expired in the same second; with a \`TtlFunction\` adding 0 to 120 seconds, they spread over 97 different seconds, and no second held more than 5 expiries.

#### Hot keys and negative caching

During the sale the home screen sends most reads to one key. The hot-key run measured it three ways: the LFU counter (\`OBJECT FREQ\` 71 for toned milk after 20,000 reads, 0 for an untouched product; the counter is logarithmic and probabilistic, so it varies a little between runs), \`valkey-cli --hotkeys\`, and Valkey 9.2's server-side \`HOTKEYS GET\` (enable it with \`hotkeys-top-k\`), which reported about 129,000 reads a second. In a cluster a hot key loads one shard. Serve it from L1 in each pod with a short TTL, keep its value small, or spread copies (\`products::RR-SKU-0042#1\` to \`#4\`) and read a random one. Finally, lookups for SKUs that do not exist hit the database every time: cache "not found" briefly (30 seconds in lesson 7.2), and reject malformed SKUs before any lookup.`,
  diagrams: [
    {
      id: 'l7-3-race',
      type: 'timeline',
      title: 'Delete-after-write still caches the old price when a reader is slow',
      desc:
        'Three lanes over five steps. Step 1: a reader misses the cache and reads 30.00, version 1, from PostgreSQL. Step 2: a writer commits the price 25.00, version 2. Step 3: the writer deletes the cache key. Step 4: the reader, delayed, stores 30.00 version 1 in Redis. Step 5: Redis serves 30.00 until the 10-minute TTL ends, while the database holds 25.00. With versioned entries, the writer stores version 2 in step 3 and the reader\'s put of version 1 in step 4 is rejected.',
      lanes: [
        { id: 'r', label: 'Reader (pod-b)' },
        { id: 'w', label: 'Writer (pod-a)' },
        { id: 'c', label: 'Redis' },
      ],
      events: [
        { lane: 'r', at: 0, label: 'miss; read 30.00 v1', kind: 'ok' },
        { lane: 'r', at: 1, label: 'stalls (GC pause)', kind: 'wait' },
        { lane: 'w', at: 1, label: 'commit 25.00 v2', kind: 'commit' },
        { lane: 'w', at: 2, label: 'DEL the key', kind: 'ok' },
        { lane: 'r', at: 3, label: 'SET 30.00 v1', kind: 'bad' },
        { lane: 'c', at: 4, label: '30.00 for 600 s', kind: 'bad' },
      ],
    },
    {
      id: 'l7-3-two-level',
      type: 'sequence',
      title: 'Two-level cache: evict L2, then tell the other pods to evict L1',
      desc:
        'pod-b holds 30.00 for RR-SKU-0042 in its Caffeine L1. pod-a updates the price to 25.00 in PostgreSQL and commits, deletes the key from Redis and waits for the reply, then publishes the key on the channel catalogue:cache-invalidations. Redis delivers the message to pod-b, which evicts the key from its L1. On its next request pod-b misses L1, reads Redis and gets 25.00, which pod-a had already loaded again.',
      actors: [
        { id: 'a', label: 'pod-a', kind: 'service' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
        { id: 'r', label: 'Redis', kind: 'store' },
        { id: 'b', label: 'pod-b', kind: 'service' },
      ],
      steps: [
        { note: 'L1 holds 30.00', over: ['b'] },
        { from: 'a', to: 'pg', label: 'UPDATE 25.00, commit' },
        { from: 'a', to: 'r', label: 'evict key, wait for reply' },
        { from: 'a', to: 'r', label: 'PUBLISH invalidation', style: 'event' },
        { from: 'r', to: 'b', label: 'message: RR-SKU-0042', style: 'event' },
        { note: 'evicts the key from L1', over: ['b'] },
        { divider: 'next request on pod-b' },
        { from: 'b', to: 'r', label: 'GET (L1 miss)' },
        { from: 'r', to: 'b', label: '25.00', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs on Boot 4.2.1, PostgreSQL 19 and Valkey 9.2.2, all around toned milk during the Diwali sale. The stampede run fires 100 virtual threads at a cold cache five ways and then compares fixed and jittered TTLs. The stale-price run replays the cache-aside race with latches, so the interleaving is the same every time, then starts two pods in one JVM with a Caffeine L1 over a Redis L2, without and with invalidation messages. The hot-key run generates sale traffic with `valkey-benchmark` and finds the hot key.',
    tabs: [
      { label: 'Stampede: five ways to miss', example: 'm07/l7-3/stampede' },
      { label: 'Stale price: race and two pods', example: 'm07/l7-3/stale-price' },
      { label: 'Finding the hot key', example: 'm07/l7-3/hot-keys' },
    ],
    after:
      'In the stampede table, notice that every variant returned the right price; the difference is only the load on PostgreSQL and the waiting time, which at the evening peak becomes an exhausted connection pool. The two lock-based rows both made one database call, but the cache-wide lock made 99 callers queue one after another, while the per-key lock let them read the value the moment it landed. In the stale-price run, the line `result: cache 30.00 (version 1) for another 600 s, database 25.00 (version 2)` is the whole incident in one line, and the versioned run turns the same interleaving into `rejected`. The two-pod runs differ in one message: `pod-b: message from pod-a on catalogue:cache-invalidations`.',
  },
  tryIt: [
    {
      id: 'l7-3-t1',
      type: 'predict',
      prompt:
        'Three pods of `catalogue-service` each use Caffeine with `@Cacheable(cacheNames = "products", sync = true)` and no Redis. The entry for `RR-SKU-0042` expired a moment ago, and each pod receives 100 concurrent requests for it. How many database loads happen?',
      options: [
        { text: '3', correct: true, why: 'Right. Caffeine computes a missing key once per cache, and each pod has its own cache, so each pod loads once. Coalescing across pods needs something shared, such as a per-key lock in Redis.' },
        { text: '1', correct: false, why: 'That needs coordination between pods; three JVMs with local caches do not know about each other.' },
        { text: '300', correct: false, why: 'That is what plain `@Cacheable` without `sync` would cost; `sync = true` with Caffeine makes the other 99 callers in each pod wait for the first.' },
        { text: '100', correct: false, why: 'That was the Redis result in the recorded run, where the default cache writer does not lock. Caffeine does lock per key.' },
      ],
    },
    {
      id: 'l7-3-t2',
      type: 'order',
      prompt: 'Put the steps of a price change in `catalogue-service` in a safe order, for a two-level cache with versioned Redis entries.',
      items: [
        'Begin the transaction and update the price with `version = version + 1`',
        'Commit the transaction',
        'Write the new entry to Redis only if its version is newer than the cached one',
        'Evict the key from this pod\'s Caffeine L1',
        'Publish the key on `catalogue:cache-invalidations`',
        'Every other pod evicts the key from its L1',
      ],
      why: 'Cache work happens after the commit, so no reader can reload the old row and cache it. The versioned write makes a late reader\'s older put harmless. The local eviction and the broadcast come last, so that a pod that reloads after hearing the message finds the new value in Redis.',
    },
    {
      id: 'l7-3-t3',
      type: 'design',
      prompt:
        'At 18:00 the sale puts toned milk on the home screen. Redis CPU on one shard reaches 90 per cent and `HOTKEYS GET` shows `products::RR-SKU-0042` at about 129,000 reads a second. Which change do you make first?',
      options: [
        { text: 'Serve that key from a per-pod Caffeine L1 with a 5-second TTL, keeping Redis as L2 with a per-key refresh lock.', correct: true, why: 'Right. Each pod then asks Redis about once every 5 seconds instead of thousands of times a second, and a price change is visible within 5 seconds, or at once with an invalidation message.' },
        { text: 'Move to a larger Redis node.', correct: false, why: 'A hot key lives on one shard and one main thread; more memory or more shards do not split the traffic for a single key.' },
        { text: 'Remove the TTL from the hot key so it never expires.', correct: false, why: 'That avoids expiry stampedes but not the read load, and a price change then depends entirely on a perfect eviction.' },
        { text: 'Stop caching the hot product so that PostgreSQL serves it.', correct: false, why: 'PostgreSQL would take about 129,000 queries a second for one row; that is the outage the cache prevents.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Evicting or updating the cache inside the transaction, before the commit.',
      fix: 'Evict after the commit: wrap caches in `TransactionAwareCacheDecorator` (or use `transactionAware()` on the Redis cache manager), or evict in an `@TransactionalEventListener(phase = AFTER_COMMIT)`.',
    },
    {
      mistake: 'Assuming `@Cacheable(sync = true)` protects a Redis cache from stampedes.',
      fix: 'With Spring Data Redis 3.4 and later and the default writer it does not, as the recorded 100 loads show. Use a per-key lock (`SET ... NX PX`) or a Caffeine L1 with `sync = true`, and measure loads under concurrency.',
    },
    {
      mistake: 'Turning on `RedisCacheWriter.lockingRedisCacheWriter(...)` as a stampede fix without thinking about its scope.',
      fix: 'It locks a whole cache name and its lock key has no TTL by default, so a crashed holder blocks every writer of that cache. If you use it, configure `lockTimeout`, and prefer per-key coalescing for hot read paths.',
    },
    {
      mistake: 'Writing many entries with the same TTL at once, after a deploy, a flush or a nightly warm-up.',
      fix: 'Add jitter with a `TtlFunction` (for example 10 minutes plus 0 to 2 minutes), and warm caches gradually rather than in one burst.',
    },
    {
      mistake: 'Giving the per-pod L1 the same long TTL as Redis, so one missed invalidation leaves a pod stale for minutes.',
      fix: 'Keep L1 TTLs short (seconds), broadcast invalidations, and treat the L1 TTL as the documented worst-case staleness.',
    },
    {
      mistake: 'Running `FLUSHALL` on the cache during an incident at peak traffic.',
      fix: 'Delete the specific keys (`DEL products::RR-SKU-0042`, then publish the invalidation) or clear one cache through `/actuator/caches`. A full flush turns a stale-price incident into a stampede.',
    },
  ],
  production:
    '"Stale cached prices" is a standard on-call drill, and the runbook follows the layers. Confirm the source of truth first: what does PostgreSQL say for `RR-SKU-0042`? Then find the stale layer: one pod or all (L1), or Redis (L2: `GET`, `TTL`, the stored version). Repair narrowly by deleting the key and publishing the invalidation, never with a flush at peak. Afterwards ask which path wrote the old value: a missed eviction, an eviction before commit, or a late reader, and add the version check or the after-commit hook. Monitor the cache as a system: hit ratio per cache, database queries per second (spikes at TTL boundaries mean synchronised expiry), `evicted_keys`, Redis CPU per shard, and hot keys during campaigns. Some teams run a staleness probe that compares a sample of cached entries with the database every minute and alerts on drift. Business rules matter more than any of this: the checkout prices the basket from PostgreSQL inside the order transaction, and a stale page price is then a display problem with a bounded duration, not a financial one.',
  deeper:
    'Probabilistic early refresh avoids stampedes without locks: each reader recomputes an entry *before* it expires with a probability that grows as expiry approaches, so one request usually refreshes it while the others keep reading the old value. The published form, sometimes called XFetch, recomputes when `now - delta * beta * ln(random()) >= expiry`, where `delta` is how long the recomputation takes and `beta` (1 by default) tunes how early. Caffeine\'s `refreshAfterWrite` is the local equivalent: after the refresh interval, the next read triggers an asynchronous reload and still returns the current value. For invalidation in commit order, change data capture reads PostgreSQL\'s write-ahead log (for example with Debezium) and evicts keys in the order transactions committed, which removes the dependency on every code path remembering to evict. A lease generalises the versioned write: the first reader to miss receives a token, the cache accepts a put only with a valid token, and a delete invalidates outstanding tokens, which also tells other readers to wait briefly instead of loading.',
  interview: {
    answer:
      'I use cache-aside with the database as the source of truth, and I treat staleness as a correctness problem. On writes I evict after the commit, because evicting inside the transaction lets a reader cache the old row again. Even then a slow reader can put an old value back after the delete, so for prices I store a version with the entry and write it with a Lua script only if it is newer. With a local L1 per pod, I broadcast invalidations over pub/sub and keep the L1 TTL short. For stampedes I coalesce per key, with `sync = true` on Caffeine or a short `SET NX PX` lock in Redis, I add TTL jitter, and I never let checkout use a cached price.',
    followUps: [
      {
        q: 'Why delete the entry on a write instead of updating it?',
        a: 'A delete is idempotent and cheap, and two concurrent writers cannot leave their values in the wrong order. An update needs a version check to be safe. Delete-then-lazy-load still has the late-reader race, which a version or lease closes.',
      },
      {
        q: 'Does `@Cacheable(sync = true)` stop stampedes on Redis?',
        a: 'Not with Spring Data Redis 3.4 or later and the default writer: in our run 100 concurrent misses made 100 database loads. The locking writer coalesces but locks the whole cache; a per-key `SET NX PX` lock gave one load and the same 0.2-second latency as a local cache.',
      },
    ],
  },
  recall: {
    line: 'Cache-aside by default; evict after commit; delete-after-write still loses to a late reader, so version the entry; broadcast L1 evictions; coalesce misses per key (Caffeine sync, SET NX PX), not with sync=true on Redis; jitter TTLs; shield hot keys with L1.',
    cards: [
      { front: 'How can a cache keep an old price although the writer deleted the key after its commit?', back: 'A reader that loaded the old row before the commit stores it after the delete. Only a version check on the write (or a lease) rejects that late put.' },
      { front: 'What did 100 concurrent misses on a Redis cache with `sync = true` cost in Spring Data Redis 4.2.1?', back: '100 database loads: since 3.4, `RedisCache` delegates `sync` loads to the cache writer, and the default writer does not lock.' },
      { front: 'What is the scope of the lock in `RedisCacheWriter.lockingRedisCacheWriter`?', back: 'The whole cache name, through one key such as `products~lock`, polled every 50 ms by default and without a TTL unless `lockTimeout` is configured.' },
      { front: 'How do you find a hot key on Valkey 9.2?', back: 'Server side with `HOTKEYS GET` after setting `hotkeys-top-k`, or with an LFU policy through `OBJECT FREQ` and `valkey-cli --hotkeys`.' },
    ],
  },
  quick: [
    {
      id: 'l7-3-q1',
      type: 'single',
      prompt: 'Which pattern describes `@Cacheable` on a read method plus `@CacheEvict` on the update method?',
      options: [
        { text: 'Cache-aside', correct: true, why: 'The application reads the cache, loads from the database on a miss, and invalidates on writes.' },
        { text: 'Write-behind', correct: false, why: 'Write-behind acknowledges writes before the database has them.' },
        { text: 'Write-through', correct: false, why: 'Write-through writes the new value into the cache as part of the write path; eviction does not.' },
        { text: 'Read replica', correct: false, why: 'That is a database feature, not a cache pattern.' },
      ],
    },
    {
      id: 'l7-3-q2',
      type: 'multi',
      prompt: 'Which measures reduce a stampede when a hot key expires? Select all that apply.',
      options: [
        { text: 'A per-key lock with `SET ... NX PX`, the winner loads, the others wait for the value', correct: true, why: 'One database load across all pods in the recorded run, at 0.2 s.' },
        { text: 'Random jitter on TTLs', correct: true, why: 'It stops entries written together from expiring together.' },
        { text: 'Serving the old value while one caller refreshes it', correct: true, why: 'Caffeine\'s `refreshAfterWrite` and probabilistic early refresh do this, so nobody waits.' },
        { text: 'Running `FLUSHALL` to make all pods reload consistent data', correct: false, why: 'That empties every key at once: the largest stampede you can cause.' },
      ],
    },
    {
      id: 'l7-3-q3',
      type: 'short',
      prompt: 'Which Spring class wraps a `Cache` so that its puts and evictions run only after the surrounding transaction commits?',
      accept: ['TransactionAwareCacheDecorator', 'org.springframework.cache.transaction.TransactionAwareCacheDecorator', '/^(org\\.springframework\\.cache\\.transaction\\.)?transactionawarecachedecorator$/i'],
      answer: '`TransactionAwareCacheDecorator`; `RedisCacheManagerBuilder.transactionAware()` applies it to Redis caches.',
      why: 'An eviction that runs before the commit lets a concurrent reader reload the old row and cache it again; deferring it to after the commit removes that window.',
    },
  ],
  refs: [
    { title: 'Spring Data Redis reference: Redis cache (locking, asynchronous writes, TTL functions)', url: 'https://docs.spring.io/spring-data/redis/reference/redis/redis-cache.html' },
    { title: 'Spring Framework reference: declarative caching and the sync attribute', url: 'https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html' },
    { title: 'Valkey documentation: pub/sub', url: 'https://valkey.io/topics/pubsub/' },
  ],
};

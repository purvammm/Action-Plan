// Lesson 7.4 · Redis beyond caching
export default {
  id: 'l7-4',
  num: '7.4',
  title: 'Redis beyond caching',
  minutes: 60,
  label: 'Core',
  prereqs: ['l7-2', 'l4-5'],
  simple:
    'Redis is also a fast home for small pieces of state that every pod must agree on: how many requests a client has left, whether a payment request was already seen, who is running a job, and a queue of events. Each use works because one command, or one short script, reads and changes the state in a single step on the server. Each also has a limit: a lock in Redis can expire while its holder is still working, so the data itself must reject a late writer.',
  analogy: {
    text:
      'The stock-room key at the Baner dark store hangs on a hook with a sign-out sheet. A picker who takes it writes her name, and the supervisor takes it back after ten minutes so that a lost key cannot block the room for the whole shift. Every new holder also gets the next number from a ticket roll, and the shelf clerk refuses any change slip with a smaller number than the last one he accepted, so a picker who was delayed cannot undo a newer change.',
    limit:
      'In the store the supervisor can see whether the first picker is still inside; Redis cannot tell a slow client from a dead one, which is why the lease expires on a timer and the number check has to live with the data.',
  },
  how: `#### Why Redis suits shared state

The server executes one command at a time, so every command is atomic, and a Lua script runs as one unit: no other client's command interleaves with it. Spring Data Redis wraps scripts in \`RedisScript\`, sends \`EVALSHA\` with the script's SHA-1 and falls back to \`EVAL\` when the server answers \`NOSCRIPT\`. Pass every key a script touches in \`KEYS\`, so a cluster can route it to one slot, and keep scripts short and O(1): while one runs, everything else waits.

#### Rate limits with a Lua token bucket

A token bucket holds up to *capacity* tokens and refills at *rate* tokens per second; a request takes one token or is refused. The script stores \`tokens\` and \`updated\` in a hash, adds \`elapsed × rate\` tokens (capped at capacity), takes one if it can, and reads the time with \`redis.call('TIME')\`, so every pod uses the server's clock instead of its own. In the recorded run, capacity 5 and 1 token per second: \`scraper-01\` sent 7 requests at once and got five \`200\`s, then two \`429 Too Many Requests\` with \`Retry-After: 1\` (RFC 6585 and RFC 9110); \`ananya-app\` had its own full bucket; 1.1 seconds later \`scraper-01\` got one more \`200\`.

| Algorithm | Redis shape | Behaviour | Cost |
|---|---|---|---|
| Fixed window | \`INCR\` plus \`EXPIRE\` per window | up to twice the limit across a window boundary | one counter |
| Sliding log | sorted set of timestamps | exact | one entry per request |
| Token bucket | hash with tokens and time, Lua | bursts up to capacity, steady average | one small hash |

Key the bucket by API key or customer, not by IP address: behind a gateway or a mobile carrier's NAT, thousands of customers share one address. Decide per endpoint what happens when Redis is down: a product page can fail open, an OTP endpoint should fail closed.

#### Idempotency keys with SET NX PX

Lesson 4.5 kept idempotency keys in PostgreSQL. With Redis, where \`<key>\` is the client's \`Idempotency-Key\` header, \`SET idem:payments:<key> IN_PROGRESS NX PX 86400000\` answers \`OK\` to the first request, which now owns it, and \`(nil)\` to every retry, which then reads the key: \`IN_PROGRESS\` means \`409\`, a stored response means "replay it". When the payment finishes, \`SET ... XX KEEPTTL\` replaces the marker with the response and keeps the 24-hour expiry. \`NX\` (only if absent) and \`PX\` (expiry in milliseconds) must be in the same command: \`SETNX\` followed by \`EXPIRE\` leaves a key without expiry if the client dies in between. A key that Redis loses in a failover means a retry can charge twice, so the authoritative record of a payment still belongs in the payments database with a unique constraint, and Redis is the fast guard in front of it.

#### Locks, leases and fencing tokens

A lock is \`SET lock:price-sync:RR-SKU-0042 <owner-token> NX PX 3000\`, where the owner token is a random value only this holder knows: one owner, and a lease that ends by itself if the owner dies. Release it only if you still own it, with a compare-and-delete: the Lua script in the session, \`DELIFEQ key token\` on Valkey 9.0 and later, or \`DELEX key IFEQ token\` on Redis 8.4 and Valkey 9.2. A plain \`DEL\` can delete the next holder's lock. In the session, worker-b's \`DELIFEQ\` with the wrong token returned \`0\`.

The lease is also the weakness. A holder that pauses longer than the lease, through a stop-the-world GC, a slow network or a suspended VM, loses the lock without knowing it, and two workers then believe they hold it. In the session, a 200 ms lease ran out during a 300 ms pause and worker-b took the lock. The defence is a **fencing token**: every acquisition takes a number from \`INCR fence:price-sync:RR-SKU-0042\`, every write carries it, and the store accepts a write only with a larger token than any it has seen:

\`\`\`sql
update store_price set price = :price, fencing_token = :token
 where store = 'PNQ-BANER' and sku = :sku and fencing_token < :token
\`\`\`

{{diagram:l7-4-fencing}}

In the recorded run the Diwali sale had ended: worker-b wrote ₹30.00 with token 2, then the stalled worker-a woke and wrote the sale price ₹25.00 with token 1. Without fencing its write succeeded and the store showed ₹25.00 after the sale; with fencing it affected 0 rows. Use Redis locks to avoid duplicate *work*; protect *data* with fencing or with the database's own locks and constraints.

#### Spring Session in Redis

\`spring-boot-starter-session-data-redis\` replaces the servlet container's \`HttpSession\` with one stored in Redis, so any pod can serve any request. The \`SESSION\` cookie (recorded: \`Path=/; HttpOnly; SameSite=Lax\`) holds the base64-encoded session ID, and the session is a hash, \`rasoi:session:sessions:<id>\` in the run (\`spring.session.data.redis.namespace\`, default \`spring:session\`), with \`creationTime\`, \`lastAccessedTime\`, \`maxInactiveInterval\` and one \`sessionAttr:\` field per attribute, expiring after \`spring.session.timeout\`. With the default save mode \`on-set-attribute\`, only \`setAttribute\` marks a change: pod-a changed the basket list in place, and pod-b never saw \`RR-SKU-0311\`. Sessions must never be evicted, so they need a \`noeviction\` instance, not the cache.

#### Redis Streams or Kafka?

A stream is an append-only log in one key. \`XADD\` appends, a consumer group shares entries between consumers with \`XREADGROUP\`, and each delivered entry stays in the group's pending list until \`XACK\`. In the run, consumer c1 took two \`OrderPlaced\` events and "crashed" before acknowledging one; \`XPENDING\` showed it, \`XAUTOCLAIM\` handed it to c2 after 100 ms idle, and the delivery count rose to 2, which is how you spot a poison message.

| | Redis Streams | Kafka (module 10) |
|---|---|---|
| Storage | memory (saved by RDB or AOF like any key), trimmed with \`MAXLEN\` or \`MINID\` | disk, retained for days, replicated |
| Scale | one key on one node | partitions spread over brokers |
| Replay | by entry ID while entries remain | from any offset within retention |
| Fits | short-lived work queues inside one team | business events such as \`OrderPlaced\` that other teams consume and audit |`,
  diagrams: [
    {
      id: 'l7-4-fencing',
      type: 'sequence',
      title: 'A lease expires under a paused holder; the fencing token rejects its late write',
      desc:
        'worker-a sets the lock key with NX and a 1000 ms lease and takes fencing token 1 from INCR. It then stalls longer than the lease, for example in a garbage-collection pause. The lease expires, worker-b sets the lock, takes token 2 and updates the store price to 30.00 with token 2, which PostgreSQL accepts. worker-a resumes and sends its update of 25.00 with token 1; the condition fencing_token less than 1 is false, so PostgreSQL updates 0 rows.',
      actors: [
        { id: 'a', label: 'worker-a', kind: 'service' },
        { id: 'v', label: 'Valkey', kind: 'store' },
        { id: 'b', label: 'worker-b', kind: 'service' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'a', to: 'v', label: 'SET NX PX 1000 + INCR' },
        { from: 'v', to: 'a', label: 'OK, token 1', style: 'reply' },
        { note: 'worker-a stalls longer than the lease', over: ['a'] },
        { from: 'b', to: 'v', label: 'SET NX PX 1000 + INCR' },
        { from: 'v', to: 'b', label: 'OK, token 2', style: 'reply' },
        { from: 'b', to: 'pg', label: 'UPDATE 30.00, token 2' },
        { from: 'pg', to: 'b', label: '1 row', style: 'reply' },
        { from: 'a', to: 'pg', label: 'UPDATE 25.00, token 1', style: 'bad' },
        { from: 'pg', to: 'a', label: '0 rows: token 1 < 2', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Five recorded runs against Valkey 9.2.2. A Boot 4.2.1 servlet filter rate-limits `GET /products/{sku}` with a Lua token bucket on a real Tomcat port. A `valkey-cli` session claims an idempotency key and a lock with `SET ... NX PX`. Two price-sync workers on PostgreSQL 19 show a lease expiring under a stalled holder, without and with fencing tokens. Two pods of a basket service share a Spring Session. A consumer group reads `order-events` from a stream, loses a consumer and reclaims its entry.',
    tabs: [
      { label: 'Token bucket in a filter', example: 'm07/l7-4/token-bucket' },
      { label: 'SET NX PX: idempotency keys and locks', example: 'm07/l7-4/set-nx-px' },
      { label: 'Fencing tokens', example: 'm07/l7-4/fencing' },
      { label: 'Spring Session across two pods', example: 'm07/l7-4/spring-session' },
      { label: 'A stream consumer group', example: 'm07/l7-4/streams' },
    ],
    after:
      'In the fencing run, look at the two lines worker-a prints after it resumes. In both runs it believed it held the lock, and in both runs its release found that the lock was `not its lock any more`; only the token check in the `UPDATE` changed the outcome, from `1 row` to `0 rows, rejected`. In the token-bucket run, `remaining` counts down 4, 3, 2, 1, 0, and the two refused requests are told to wait one second, which matches a refill of one token per second. The session run shows the classic Spring Session surprise in its last two lines: pod-a answered with three items, but only two had been saved.',
  },
  tryIt: [
    {
      id: 'l7-4-t1',
      type: 'predict',
      prompt:
        'A client\'s bucket has capacity 5 and refills 1 token per second, and it starts full. The client sends 3 requests at t = 0 s and then 4 requests at t = 2 s, each burst within a few milliseconds. How many of the 7 requests get `429`?',
      options: [
        { text: '0', correct: true, why: 'Right. After the first burst 2 tokens are left; two seconds add 2 more, so the bucket holds 4 when the second burst arrives, exactly enough.' },
        { text: '1', correct: false, why: 'That forgets one second of refill: 2 + 2 = 4 tokens are available at t = 2 s.' },
        { text: '2', correct: false, why: 'That would be a fixed window of 5 requests per minute, which counts both bursts against one limit.' },
        { text: '4', correct: false, why: 'Tokens refill continuously; the second burst does not start from an empty bucket.' },
      ],
    },
    {
      id: 'l7-4-t2',
      type: 'fixbug',
      prompt:
        'The nightly price-sync job sometimes runs twice at once although it takes a Redis lock. Click the line that lets a second worker in.',
      code: `String owner = "worker-a:" + UUID.randomUUID();
Boolean mine = redis.opsForValue().setIfAbsent("lock:price-sync", owner, Duration.ofSeconds(30));
if (!Boolean.TRUE.equals(mine)) return;
try {
    syncAllPrices();                 // sometimes takes 40 seconds
} finally {
    redis.delete("lock:price-sync");
}`,
      bugLines: [7],
      fix: 'Release with a compare-and-delete on the owner token, `redis.execute(RELEASE, List.of("lock:price-sync"), owner)` with the Lua script from the session (or `DELIFEQ` on Valkey 9). Also renew or lengthen the lease for a 40-second job, and fence the writes it makes.',
      why: 'After 30 seconds the lease expires and worker-b takes the lock. When worker-a finishes it deletes the key unconditionally, which removes worker-b\'s lock, so a third worker can start while worker-b is still running.',
    },
    {
      id: 'l7-4-t3',
      type: 'design',
      prompt:
        'PaySetu callbacks and app retries can both repeat `POST /payments` for Ananya\'s order `RR-PNQ-2027-000123`. Where do the idempotency keys live?',
      options: [
        { text: 'A unique constraint on the key in the payments database as the record, with `SET ... NX PX` in Redis as a fast in-flight guard.', correct: true, why: 'Right. Redis turns away concurrent duplicates cheaply, and the database row commits with the payment, so even a key lost in a Redis failover cannot cause a second charge.' },
        { text: 'Only in Redis, on the shared cache instance with `allkeys-lru`.', correct: false, why: 'Eviction or a failover without persistence deletes keys, and a retry after that charges again.' },
        { text: 'In a `ConcurrentHashMap` in each pod.', correct: false, why: 'A retry routed to another pod sees an empty map; the guard must be shared.' },
        { text: 'Nowhere: PaySetu deduplicates payments.', correct: false, why: 'The provider can only deduplicate what it is told is the same request; the service must send and store a stable key itself.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Releasing a lock with a plain `DEL`.',
      fix: 'Store an owner token as the value and release with a compare-and-delete: a Lua script, `DELIFEQ` (Valkey 9.0+) or `DELEX ... IFEQ` (Redis 8.4+, Valkey 9.2+).',
    },
    {
      mistake: 'Trusting a Redis lock to protect data from concurrent writers.',
      fix: 'A lease can expire under a paused holder. Pass a fencing token from `INCR` with every write and reject smaller tokens where the data lives, or use the database\'s row locks and constraints.',
    },
    {
      mistake: 'Taking a lock or an idempotency key with `SETNX` and then `EXPIRE` in a second command.',
      fix: 'Use one command, `SET key value NX PX <ms>`, so the key can never exist without its expiry.',
    },
    {
      mistake: 'Rate limiting by client IP behind the gateway, so every customer shares the gateway\'s address and one bucket.',
      fix: 'Key buckets by API key, customer or phone number, and take the client address from a trusted forwarding header only at the edge.',
    },
    {
      mistake: 'Storing sessions or idempotency keys in the cache instance, where `allkeys-lru` can evict them.',
      fix: 'Run state that must not disappear on a separate instance with `noeviction`, AOF and a replica, and size it for the expiry you promise.',
    },
    {
      mistake: 'Changing a session attribute object in place and expecting Spring Session to save it.',
      fix: 'Call `session.setAttribute(...)` again after a change, as the recorded `add` endpoint does, or set `spring.session.data.redis.save-mode=always` and accept the extra writes.',
    },
  ],
  production:
    'At Rasoi Rush the gateway (lesson 11.3) applies coarse limits per client, and services add limits where an action costs money: OTP sends per phone number, payment attempts per order, price-change APIs per merchandiser. Expose `Retry-After` so well-behaved clients slow down, log refusals with the client key, and alert on a sudden rise, which is often a scraper or a broken retry loop in an app release. Keep limiter scripts O(1) and short; one Lua call per request is cheap, a script that scans a sorted set of a million timestamps is not. For idempotency keys, size memory for a day of keys and keep the authoritative record in the payments database. Use Redis locks for efficiency, for example so that only one pod runs the nightly price sync, and make the job safe to run twice anyway; correctness comes from fencing tokens, unique constraints or `SELECT ... FOR UPDATE` (lesson 5.4). Sessions belong on a `noeviction` instance with AOF, and their attributes should stay small, because each request may read the whole hash. If you use streams, trim them (`XADD ... MAXLEN ~ 100000`) and watch the consumer group\'s `lag` and pending count in `XINFO GROUPS`, and move anything other teams depend on to Kafka.',
  deeper:
    'The Redlock algorithm acquires the same lock on a majority of independent Redis masters to survive the loss of one. Martin Kleppmann\'s analysis of it, and his book *Designing Data-Intensive Applications*, argue that no lease-based lock can be safe against process pauses and clock jumps without fencing tokens, which is why this lesson fences writes instead of trusting the lock. Spring Integration\'s `RedisLockRegistry` offers a Java `Lock` on Redis with the same lease semantics. Valkey 9.2 adds commands that replace several small scripts: `INCREX` increments a counter and sets its expiry in one call, which is a fixed-window limiter in one command; `DELEX` and `SET ... IFEQ` cover compare-and-delete and compare-and-set. Scripts sent with `EVAL` live in a cache that is lost on restart, which `RedisScript` handles by resending; Valkey and Redis also offer functions (`FUNCTION LOAD`), named libraries that persist with the dataset and replicate like data. For streams, `XADD ... MAXLEN ~ n` trims approximately, which is much cheaper than an exact trim, and Valkey 9.2\'s `XACKDEL` acknowledges and deletes an entry in one call when no other group needs it.',
  interview: {
    answer:
      'I use Redis for shared state that must be atomic across pods. For rate limits I run a token bucket in a Lua script, keyed by API key, using the Redis server time, and return 429 with `Retry-After`. For idempotency keys and locks I use one `SET` with `NX` and `PX`, an owner token as the value, and a compare-and-delete to release. But a lease can expire while the holder is stuck in a GC pause, so a lock alone never protects data: each acquisition takes a fencing token from `INCR`, and the database rejects writes with an older token. In our run that stopped a stalled worker from writing the expired sale price. The authoritative idempotency record still lives in PostgreSQL with a unique constraint.',
    followUps: [
      {
        q: 'Why not `SETNX` followed by `EXPIRE`?',
        a: 'They are two commands. If the client crashes between them, the key exists without an expiry and the lock is held for ever. `SET key token NX PX 30000` claims and sets the lease atomically.',
      },
      {
        q: 'Would you publish `OrderPlaced` to a Redis stream?',
        a: 'Not for a business event other teams consume. Streams live in memory on one node and are trimmed, while Kafka keeps a replicated, partitioned log for days with replay from any offset. A stream suits a short-lived internal work queue where Redis already runs.',
      },
    ],
  },
  recall: {
    line: 'Atomic commands and Lua make Redis a home for shared state: token bucket in Lua with server TIME; SET NX PX for idempotency keys and locks; release by compare-and-delete; leases expire under pauses, so fence writes with INCR tokens; sessions and streams need noeviction.',
    cards: [
      { front: 'Why must `NX` and `PX` be in the same `SET` command for a lock?', back: 'Two commands (`SETNX`, then `EXPIRE`) leave a window: if the client dies between them, the key never expires and the lock is held for ever.' },
      { front: 'What is a fencing token?', back: 'A number that increases with every lock acquisition (for example from `INCR`). Each write carries it, and the store rejects any write whose token is not larger than the last one it accepted.' },
      { front: 'What did the stalled worker-a\'s write do with and without fencing in the recorded run?', back: 'Without fencing it overwrote worker-b\'s ₹30.00 with the expired sale price ₹25.00; with fencing its `UPDATE ... where fencing_token < 1` affected 0 rows.' },
      { front: 'Why did pod-b not see `RR-SKU-0311` in the Spring Session run?', back: 'pod-a changed the basket list in place without calling `setAttribute`, and with the default save mode `on-set-attribute` Spring Session only saves attributes that were set.' },
    ],
  },
  quick: [
    {
      id: 'l7-4-q1',
      type: 'single',
      prompt: 'Which command claims `lock:price-sync` for worker-a with a 30-second lease, only if nobody holds it?',
      options: [
        { text: '`SET lock:price-sync worker-a:7f3c NX PX 30000`', correct: true, why: 'One atomic command: set only if absent, expire after 30,000 ms, with an owner token as the value.' },
        { text: '`SET lock:price-sync worker-a:7f3c XX PX 30000`', correct: false, why: '`XX` sets only if the key already exists, the opposite of a lock.' },
        { text: '`SETNX lock:price-sync worker-a:7f3c` then `EXPIRE lock:price-sync 30`', correct: false, why: 'Two commands: a crash between them leaves a lock without expiry.' },
        { text: '`INCR lock:price-sync`', correct: false, why: '`INCR` gives a fencing number, not exclusive ownership.' },
      ],
    },
    {
      id: 'l7-4-q2',
      type: 'multi',
      prompt: 'Which statements about Redis-based locks are true? Select all that apply.',
      options: [
        { text: 'A holder paused longer than the lease can still believe it holds the lock.', correct: true, why: 'The recorded session lost a 200 ms lease during a 300 ms pause, and worker-b took it.' },
        { text: 'Releasing with a compare-and-delete on the owner token prevents deleting another holder\'s lock.', correct: true, why: 'worker-b\'s `DELIFEQ` with the wrong token returned 0.' },
        { text: 'Fencing tokens must be checked by the system that stores the data.', correct: true, why: 'Only the store sees both writes and can reject the older token.' },
        { text: 'A longer lease removes the need for fencing.', correct: false, why: 'It makes expiry under a pause rarer, not impossible, and a dead holder then blocks others for longer.' },
      ],
    },
    {
      id: 'l7-4-q3',
      type: 'short',
      prompt: 'Which response header tells a client that received `429 Too Many Requests` how long to wait?',
      accept: ['Retry-After', '/^retry-after(:.*)?$/i'],
      answer: '`Retry-After`, in seconds or as an HTTP date; the recorded filter sent `Retry-After: 1`.',
      why: 'RFC 6585 defines 429 and allows `Retry-After`, which RFC 9110 specifies; a client that honours it stops hammering the limiter.',
    },
  ],
  refs: [
    { title: 'Valkey documentation: distributed locks with SET NX PX', url: 'https://valkey.io/topics/distlock/' },
    { title: 'Spring Session reference: Redis configuration', url: 'https://docs.spring.io/spring-session/reference/configuration/redis.html' },
    { title: 'Valkey documentation: introduction to streams', url: 'https://valkey.io/topics/streams-intro/' },
  ],
};

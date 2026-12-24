// Lesson 6.6 · Locking and performance
export default {
  id: 'l6-6',
  num: '6.6',
  title: 'Locking and performance',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l6-5', 'l5-4'],
  simple:
    'When two people change the same order at the same time, one change can silently overwrite the other. Optimistic locking lets both work and rejects the second save if the row changed in between, which the API reports as 409 Conflict; pessimistic locking makes the second person wait until the first has finished. The same lesson measures the other big levers: sending inserts in batches, counting statements in tests, logging slow queries, and caching.',
  analogy: {
    text:
      'Two packers at the Baner dark store work on the same order slip. With optimistic locking each packer notes the slip\'s revision number, and the supervisor accepts a change only if the number has not moved since; the slower packer must reread the slip and decide again. With pessimistic locking the first packer takes the only slip to his station, and the second waits at the counter until it comes back. Batching is carrying 50 slips to the office in one trip instead of 50 trips.',
    limit:
      'The analogy breaks at the waiting: a packer at the counter can see who holds the slip and give up, while a PostgreSQL row lock waits silently, by default for ever, unless you set a lock timeout or `NOWAIT`.',
  },
  how: `#### Optimistic locking with \`@Version\`

A \`@Version\` column turns every update into \`update orders set ..., version=? where id=? and version=?\`. If another transaction has committed a change since this one read the row, the \`where\` clause matches nothing, Hibernate sees 0 updated rows and throws; Spring translates that into \`ObjectOptimisticLockingFailureException\`, a subclass of \`OptimisticLockingFailureException\` in its \`DataAccessException\` hierarchy. No lock is held while the user thinks, which is why this is the default for edits.

{{diagram:l6-6-version}}

The recorded run shows the two situations you must handle. **Across requests**, a packer's screen loaded version 0 minutes ago. Hibernate cannot know that, so the client must send the version back (a \`"version": 0\` field, or \`If-Match\`), and the service compares it before applying the change: packer 2 got 409 with no \`UPDATE\` sent. **Overlapping transactions** both read version 0 and both pass that check; the first commit moves the row to version 1, and the second request's \`UPDATE ... where version=0\` matches nothing: the second \`UPDATE\` line in the output, followed by 409. An \`@ExceptionHandler\` maps both to an RFC 9457 problem detail with status 409 Conflict (lesson 4.4); the client reloads and shows the packer what changed. If the client sends the version in \`If-Match\`, a mismatch found before any work is 412 Precondition Failed (lesson 4.7).

Retry a conflict automatically only when the operation recomputes from fresh state, such as decrementing a counter. Spring Framework 7's \`@Retryable(includes = OptimisticLockingFailureException.class, maxRetries = 3)\` on a \`@Transactional\` method gives every attempt a new transaction, because the retry advice sits outside the transaction advice. Never retry a person's edit blindly: that is a lost update with extra steps. When only a child changes, for example a line added to an order, \`LockModeType.OPTIMISTIC_FORCE_INCREMENT\` bumps the root's version so that concurrent edits of the order still conflict.

#### Pessimistic locking

\`@Lock(LockModeType.PESSIMISTIC_WRITE)\` on a repository method makes Hibernate 7.4 append \`for no key update of s1_0\` on PostgreSQL. That row lock blocks other writers and lockers but, unlike \`FOR UPDATE\`, still lets other transactions insert rows that reference this one through a foreign key. In the run, buyer-B's identical \`SELECT\` queued behind buyer-A (\`pg_stat_activity\` showed one session waiting with \`wait_event_type = Lock\`), received the row after A committed, saw quantity 0, and nothing was oversold. The hint \`jakarta.persistence.lock.timeout = 0\` adds \`nowait\`: B failed at once with \`CannotAcquireLockException: ERROR: could not obtain lock on row in relation "stock"\` (SQLState 55P03). \`PESSIMISTIC_READ\` maps to \`for share\`.

| | Optimistic (\`@Version\`) | Pessimistic (\`@Lock\`) |
|---|---|---|
| Conflict handling | detect at write, reject the loser | prevent: the second transaction waits |
| Resources held | none between read and write | a row lock and a connection until commit |
| Best when | conflicts are rare, edits are slow (people) | conflicts are frequent and short (a flash sale on one SKU) |
| Failure mode | 409 and a reload, or a retry storm under heavy contention | waits, lock timeouts, deadlocks (\`40P01\`) |

Lock rows in a consistent order (sort ids first) so two transactions cannot wait for each other, keep locked sections free of remote calls, and give every lock a timeout.

#### JDBC batching

\`hibernate.jdbc.batch_size=50\` lets Hibernate send up to 50 inserts or updates for the same table in one \`executeBatch()\`, and \`hibernate.order_inserts=true\` (with \`order_updates\`) sorts statements so batches are not broken up by interleaved tables. The recorded import of 100 rows shows the dependency on 6.1: \`IDENTITY\` keys still cost **100 round trips**, while pooled sequence keys cost 3 \`nextval\` calls and **2 batches of 50**. Batching works for versioned entities as well, and the PostgreSQL driver option \`reWriteBatchedInserts=true\` can further rewrite a batch into multi-row inserts.

#### Counting statements in tests

datasource-proxy 1.11.2 wraps the \`DataSource\` (\`ProxyDataSourceBuilder.create(ds).countQuery().build()\`) and counts every execution in \`QueryCountHolder\`. The recorded \`@DataJpaTest\` runs against real PostgreSQL (\`@AutoConfigureTestDatabase(replace = Replace.NONE)\`), seeds 10 orders, then calls \`flush()\` and \`clear()\` so nothing is answered from the persistence context. The lazy history page fails with \`Expecting actual: 14L to be less than or equal to: 3L\`, and the entity-graph version passes with 1. This is the guard behind the acceptance rules of the next lab, *order-service persistence*: listing 50 orders takes 3 or fewer statements, and a race test on conflicting updates has exactly one winner.

#### Slow-query logs

\`hibernate.log_slow_query=100\` logs every statement slower than 100 ms through the \`org.hibernate.SQL_SLOW\` logger at INFO, with the SQL: \`Slow query took 151 milliseconds [select pg_sleep(0.15)]\`. On the database side, \`log_min_duration_statement\` and \`pg_stat_statements\` (lesson 5.1) see every client, not only this service.

#### The second-level cache

Hibernate's second-level cache keeps entity state across transactions in a provider such as a JCache implementation (\`hibernate-jcache\`) or Infinispan, enabled per entity with \`@Cache(usage = CacheConcurrencyStrategy.READ_WRITE)\` and \`jakarta.persistence.sharedCache.mode=ENABLE_SELECTIVE\`. It pays off for small, read-mostly data such as store configuration. It is a poor fit for orders: they change constantly, each service instance holds its own copy unless the provider is clustered, queries bypass it unless the query cache is on, and native SQL or \`JdbcClient\` writes make it stale. Most teams cache at the service boundary with Redis instead (module 7), where expiry and invalidation are explicit.

#### Hibernate 8 on the horizon

Hibernate ORM 8.0 is at 8.0.0.CR3, not final, and Boot 4.2 stays on 7.4. It implements Jakarta Persistence 4.0 (an \`EntityAgent\` that standardises the stateless session, separate \`Statement\` and query types) and Jakarta Data 1.1, makes graph-based flush ordering the default (\`hibernate.flush.queue.type=legacy\` restores the old strategy), and extends subselect fetching to to-one associations. Read its migration guide when the Boot line moves; do not upgrade one service ahead of Boot.`,
  diagrams: [
    {
      id: 'l6-6-version',
      type: 'timeline',
      title: 'Two overlapping requests on one versioned order',
      desc:
        'Two lanes, request A and request B, both changing order RR-PNQ-2027-000123. At step 1 both read the order at version 0 and both pass the version check. At step 2 request A sends update where id and version 0, which matches one row, and commits; the row is now version 1. At step 3 request B sends the same update with version 0, which matches no row. At step 4 request B gets an optimistic-lock exception that the API returns as 409 Conflict.',
      lanes: [
        { id: 'a', label: 'A (PACKED)' },
        { id: 'b', label: 'B (CANCELLED)' },
      ],
      events: [
        { lane: 'a', at: 0, label: 'read version 0', kind: 'ok' },
        { lane: 'b', at: 0, label: 'read version 0', kind: 'ok' },
        { lane: 'a', at: 1, label: 'update where version=0: 1 row, commit', kind: 'commit' },
        { lane: 'b', at: 1, label: 'waits for A', kind: 'wait' },
        { lane: 'b', at: 2, label: 'update where version=0: 0 rows', kind: 'bad' },
        { lane: 'b', at: 3, label: '409 Conflict', kind: 'rollback' },
      ],
    },
  ],
  example: {
    intro:
      'Four recorded runs on PostgreSQL 19. Two packers change Ananya\'s order over real HTTP; two buyers compete for the last toned milk at Baner under a row lock; a bulk import measures JDBC batching and triggers the slow-query log; and a `@DataJpaTest` fails a planted N+1 with a query-count assertion.',
    tabs: [
      { label: '@Version and 409', example: 'm06/l6-6/optimistic-409' },
      { label: 'Pessimistic lock', example: 'm06/l6-6/pessimistic-lock' },
      { label: 'Batching', example: 'm06/l6-6/batching' },
      { label: 'Query-count test', example: 'm06/l6-6/query-count-test' },
    ],
    after:
      'In the 409 run, scenario 1 never reached the database for packer 2: the stale version was caught by the explicit comparison. In scenario 2 both requests passed that check, and the second `UPDATE` line is the one that matched no row. In the lock run, buyer-B\'s `SELECT` appears before buyer-A commits, but its result line comes after it: the database made B wait. Note `for no key update of s1_0` and the `nowait` suffix. The batching run is the key-strategy decision of lesson 6.1 in numbers: 100 round trips against 5. The test run shows how a query-count assertion reads in a CI log: the planted N+1 fails with 14 statements, the fixed query passes with 1.',
  },
  tryIt: [
    {
      id: 'l6-6-t1',
      type: 'predict',
      prompt:
        'Two requests load order `RR-PNQ-2027-000123` at version 3, and both pass the service\'s version check. Request A flushes and commits first. What happens when request B flushes?',
      options: [
        { text: 'B\'s `UPDATE ... where id=? and version=3` matches no row; Spring throws `ObjectOptimisticLockingFailureException`, which the handler turns into 409.', correct: true, why: 'Right. A moved the row to version 4, so B\'s `where` clause finds nothing, exactly as the second `UPDATE` of scenario 2 in the recorded run.' },
        { text: 'B waits until A commits, then overwrites A\'s change.', correct: false, why: 'Without a pessimistic lock nobody waits, and with `@Version` the overwrite is rejected.' },
        { text: 'B succeeds and the row moves to version 5.', correct: false, why: 'The version only matches once; the second writer of version 3 always loses.' },
        { text: 'PostgreSQL raises a serialisation failure.', correct: false, why: 'At `READ COMMITTED` the update matches zero rows; detecting that is Hibernate\'s job.' },
      ],
    },
    {
      id: 'l6-6-t2',
      type: 'design',
      prompt:
        'At 8 p.m. during the Diwali flash sale, 500 buyers try to reserve the last 20 packs of `RR-SKU-0042` at `PNQ-BANER`. Each reservation reads the stock row, checks the customer\'s per-SKU limit, writes a reservation row and decrements the quantity. Which approach do you choose for the stock row?',
      options: [
        { text: 'Optimistic `@Version` on `Stock` with `@Retryable` on conflicts', correct: false, why: 'Under this contention almost every attempt conflicts, so retries multiply the load into a retry storm and latency soars.' },
        { text: '`@Lock(PESSIMISTIC_WRITE)` on the stock lookup, a short transaction, and a lock timeout', correct: true, why: 'Right. Buyers queue on the row for a few milliseconds each, every one sees the true quantity, and the timeout keeps a stuck transaction from blocking the queue. The recorded run sold the last unit exactly once.' },
        { text: 'No locking: read, check and save, because the sale lasts only minutes', correct: false, why: 'That is the lost-update oversell of lesson 5.4.' },
        { text: '`SERIALIZABLE` isolation for every request', correct: false, why: 'It is correct, but most transactions would fail with serialisation errors and need retries, the same storm in another form.' },
      ],
    },
    {
      id: 'l6-6-t3',
      type: 'command',
      prompt: 'Write the `application.properties` line that makes Hibernate log every SQL statement slower than 200 ms.',
      accept: ['spring.jpa.properties.hibernate.log_slow_query=200', '/^spring\\.jpa\\.properties\\.hibernate\\.log_slow_query\\s*[=:]\\s*200$/i'],
      answer: '`spring.jpa.properties.hibernate.log_slow_query=200` (and keep `org.hibernate.SQL_SLOW` at INFO).',
      why: 'The value is a threshold in milliseconds; 0, the default, disables the log. The recorded run used 100.',
    },
  ],
  mistakes: [
    {
      mistake: 'Adding `@Version` but never sending the version to the client and back.',
      fix: 'Hibernate only detects overlapping transactions. For edits that span requests, return the version (or an ETag) and compare it before applying the change.',
    },
    {
      mistake: 'Letting `ObjectOptimisticLockingFailureException` become a 500.',
      fix: 'Map it to 409 Conflict with a problem detail that tells the client to reload, and count conflicts in a metric.',
    },
    {
      mistake: 'Retrying every optimistic-lock failure automatically.',
      fix: 'Retry only operations that recompute from fresh state; return user edits to the user as conflicts.',
    },
    {
      mistake: 'Taking pessimistic locks without a timeout, or holding them across a PaySetu call.',
      fix: 'Set `jakarta.persistence.lock.timeout` (or PostgreSQL `lock_timeout`), keep the locked section to database work, and lock rows in a consistent order.',
    },
    {
      mistake: 'Setting `hibernate.jdbc.batch_size` and assuming inserts are batched.',
      fix: 'Check with datasource-proxy or statistics. `IDENTITY` keys disable insert batching, and interleaved tables break batches unless `order_inserts` is on.',
    },
    {
      mistake: 'Enabling the second-level cache for orders to "make Hibernate faster".',
      fix: 'Cache small read-mostly data only, measure the hit rate, and cache API responses in Redis (module 7) where invalidation is explicit.',
    },
  ],
  production:
    'Choose the concurrency control per aggregate, write it down, and test it. Orders edited by packers use `@Version` with the version in the API and 409s that the packing app handles by reloading; stock rows contended in flash sales use short pessimistic locks with a `lock_timeout`; queues use `FOR UPDATE SKIP LOCKED` (lesson 5.4). Expose the rates: optimistic conflicts per minute, lock waits from `pg_stat_activity`, and deadlocks from the PostgreSQL log (`40P01`, detected after `deadlock_timeout`, one second by default). For throughput, the cheapest wins are structural: sequence keys plus `batch_size` and `order_inserts` for imports, projections for read pages, and a query-count test for every page that lists data, so an N+1 fails in CI rather than on Diwali night. Keep `hibernate.log_slow_query` at a threshold tied to your latency budget (for example 100 ms when the order-flow p95 target is 300 ms) and ship its output with the trace ID (lesson 11.7). Treat the second-level cache as a specialist tool, and plan Hibernate 8 adoption with the Boot release that adopts it, not before.',
  deeper:
    'Hibernate also supports versionless optimistic locking with `@OptimisticLocking(type = OptimisticLockType.DIRTY)`, which compares the changed columns in the `where` clause instead of a version; it needs `@DynamicUpdate` and only protects the columns that changed. `PESSIMISTIC_FORCE_INCREMENT` takes a row lock and bumps the version, so optimistic readers elsewhere also see the change. A timestamp `@Version` (`Instant`) is allowed in Jakarta Persistence 3.2, but two updates within the clock\'s resolution can collide, so numeric versions are safer. For bulk work, Hibernate\'s `StatelessSession` skips the persistence context entirely: no snapshots, no dirty checking, explicit `insert` and `update` calls, and batching still applies. `hibernate.generate_statistics=true` with the `hibernate-micrometer` module exposes statement, flush and cache counters as Micrometer metrics, which is useful on a staging dashboard but adds overhead in production. Jakarta Persistence 3.2 lets you pass `Timeout` and `LockModeType` as options to `EntityManager.find`, so a single lookup can lock with a timeout without a query hint.',
  interview: {
    answer:
      'Optimistic locking assumes conflicts are rare. A `@Version` column makes Hibernate write the next version number and add `and version = ?` to the `where` clause of every update; if another transaction committed first, no row matches and Spring throws `ObjectOptimisticLockingFailureException`, which I return as 409 so the client reloads. Because Hibernate only sees overlapping transactions, the API also carries the version, in the body or `If-Match`, for edits that span requests. Pessimistic locking prevents the conflict instead: `@Lock(PESSIMISTIC_WRITE)` becomes `for no key update` on PostgreSQL and the second transaction waits. I use it for short, highly contended rows, such as the last units of stock in a flash sale, always with a lock timeout, and optimistic locking for everything people edit.',
    followUps: [
      {
        q: 'Which HTTP status do you return for a version conflict?',
        a: '409 Conflict with a problem detail when the conflict is found while applying the change. If the client sent `If-Match` and the precondition fails before any work, 412 Precondition Failed is the precise answer.',
      },
      {
        q: 'Why not retry optimistic conflicts automatically?',
        a: 'For a user\'s edit, a blind retry silently overwrites the other change, which is the lost update you were preventing. Retry only operations that recompute from fresh state, with a small bound, and each attempt in a new transaction.',
      },
    ],
  },
  recall: {
    line: '@Version = "where version=?" and 409 on 0 rows; carry the version across requests; PESSIMISTIC_WRITE = FOR NO KEY UPDATE, always with a timeout; batch with sequences; assert statement counts in tests.',
    cards: [
      { front: 'How does Hibernate detect an optimistic-lock conflict?', back: 'Its `UPDATE` includes `where id=? and version=?`. Zero updated rows means someone committed first, and Spring throws `ObjectOptimisticLockingFailureException`.' },
      { front: 'What SQL does `@Lock(LockModeType.PESSIMISTIC_WRITE)` produce on PostgreSQL with Hibernate 7.4?', back: '`select ... for no key update of <alias>`, plus `nowait` when the lock timeout hint is 0.' },
      { front: 'In the recorded import, what did 100 inserts cost with IDENTITY keys and with pooled sequence keys?', back: '100 round trips with IDENTITY; 3 `nextval` calls and 2 batches of 50 with the sequence.' },
      { front: 'What must a query-count test do after seeding data and before measuring?', back: 'Flush and clear the persistence context, otherwise lazy associations are already in memory and the N+1 never shows.' },
    ],
  },
  quick: [
    {
      id: 'l6-6-q1',
      type: 'single',
      prompt: 'Which Spring exception reaches your `@ExceptionHandler` when a versioned `UPDATE` matches no row?',
      options: [
        { text: '`ObjectOptimisticLockingFailureException`', correct: true, why: 'Spring\'s translation of Hibernate\'s optimistic-lock failure; it extends `OptimisticLockingFailureException`.' },
        { text: '`CannotAcquireLockException`', correct: false, why: 'That comes from a pessimistic lock that could not be obtained (SQLState 55P03).' },
        { text: '`UnexpectedRollbackException`', correct: false, why: 'That reports a rollback-only transaction that someone tried to commit (lesson 6.5).' },
      ],
    },
    {
      id: 'l6-6-q2',
      type: 'multi',
      prompt: 'Which settings or choices are needed for Hibernate to batch 1,000 inserts into a few round trips? Select all that apply.',
      options: [
        { text: 'A positive `hibernate.jdbc.batch_size`', correct: true, why: 'Batching is off until you set a size.' },
        { text: 'Keys that are known before the insert, such as a pooled sequence', correct: true, why: '`IDENTITY` disables insert batching.' },
        { text: '`hibernate.order_inserts=true` when several tables are inserted together', correct: true, why: 'It groups statements by table so batches are not broken up.' },
        { text: '`@Transactional(readOnly = true)`', correct: false, why: 'A read-only transaction does not flush, so nothing would be inserted at all.' },
      ],
    },
    {
      id: 'l6-6-q3',
      type: 'short',
      prompt: 'Which HTTP status code does the recorded API return when a packer saves an order with a stale version?',
      accept: ['409', '409 Conflict', '/^409( conflict)?$/i'],
      answer: '409 Conflict, with an RFC 9457 problem detail.',
      why: 'The request is valid but conflicts with the current state of the resource; the client should reload and decide again.',
    },
  ],
  refs: [
    { title: 'Hibernate ORM 7.4 User Guide: locking, batching and statistics', url: 'https://docs.hibernate.org/orm/7.4/userguide/html_single/' },
    { title: 'PostgreSQL documentation: explicit locking (row-level lock modes)', url: 'https://www.postgresql.org/docs/current/explicit-locking.html' },
    { title: 'What\'s New in Hibernate ORM 8.0', url: 'https://docs.hibernate.org/orm/8.0/whats-new/whats-new.html' },
  ],
};

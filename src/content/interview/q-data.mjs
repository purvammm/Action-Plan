// Interview bank: SQL, JPA, transactions and caching (category data)
// Shape and rules: src/content/README.md and tools/lib/schema.mjs (checkInterview).
export default [
  {
    id: 'iq-data-01',
    cat: 'data',
    q: 'What does ACID mean in practice, and how does PostgreSQL provide each property?',
    answer: `ACID is four promises a transaction makes, and each has a concrete mechanism in PostgreSQL.

*Atomicity*: all statements commit or none do. If reserving stock succeeds and inserting the order fails, the rollback undoes the reservation. PostgreSQL even makes DDL transactional, which is why a failed Flyway script leaves nothing half-applied behind.

*Consistency*: every commit leaves the data valid by the rules you declared: \`NOT NULL\`, \`check (reserved between 0 and on_hand)\`, unique keys and foreign keys. The database only enforces the rules you write down; rules that live only in Java are your responsibility.

*Isolation*: concurrent transactions do not see each other's half-done work. PostgreSQL uses MVCC snapshots, and the level you choose decides which anomalies remain: the default \`READ COMMITTED\` still allows lost updates and write skew.

*Durability*: once \`COMMIT\` returns, the change survives a crash, because PostgreSQL writes it to the write-ahead log and flushes the log to disk before it acknowledges, with \`synchronous_commit = on\` by default. Switching that off trades a small window of lost commits for speed.

The letter interviewers probe is the I: full isolation is expensive, so every database ships a weaker default, and knowing which anomalies your default allows is the real answer.`,
    why: `The interviewer checks that you can go past the acronym to mechanisms. A 3 defines the four words; a 4 ties each one to PostgreSQL, rollback, constraints, MVCC with isolation levels and the log flush at commit, and notes that the default isolation level still allows anomalies. Trap: "consistency means the data is correct", which hides who enforces the rules.`,
    followUps: [
      {
        q: 'Is a single `UPDATE` statement atomic without an explicit transaction?',
        a: `Yes. With auto-commit, each statement is its own transaction, so \`update stock set reserved = reserved + 1 where ...\` changes every matching row or none. Two statements are only atomic together inside an explicit transaction, which in Spring is a \`@Transactional\` service method.`,
      },
      {
        q: 'What does a replica do to durability?',
        a: `With asynchronous replication, a commit the primary acknowledged can be lost if the primary fails before the replica receives it. Synchronous replication, configured with \`synchronous_standby_names\`, makes the commit wait for a standby, trading latency for keeping acknowledged transactions through a failover.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A standard opener in database screens; it heads the transaction question banks reviewed',
    modules: ['m05'],
  },
  {
    id: 'iq-data-02',
    cat: 'data',
    q: 'How does a `PreparedStatement` prevent SQL injection, and what can it not protect?',
    answer: `A \`PreparedStatement\` sends the SQL text and the values separately. With pgjdbc that uses PostgreSQL's extended protocol: the server parses \`select ... where customer_id = $1\` first and binds the value afterwards, so an input like \`x' or '1'='1\` is only ever a string compared with a column. String concatenation lets the input become SQL, and a \`union select\` can then read a staff password table.

What it cannot protect is identifiers. Placeholders bind values only, never table names, column names or \`asc\` and \`desc\`. \`order by ?\` bound to \`"total"\` sorts every row by the same constant string, silently. When the client chooses the sort, I map a short allow-list of keys to fixed SQL fragments and reject anything else with 400:

\`\`\`java
private static final Map<String, String> SORTS = Map.of(
    "placed", "placed_at desc, id desc",
    "total", "total desc, id desc");

String orderBy = Optional.ofNullable(SORTS.get(sort))
    .orElseThrow(() -> new InvalidSortException(sort));
\`\`\`

The same rule applies one level up: JPQL and native \`@Query\` strings use bound parameters, never concatenated request values, and \`JdbcClient\` named parameters become placeholders too. Beyond SQL, the service still connects as a least-privilege role, so a bug elsewhere cannot drop tables, and validated input still needs encoding wherever it is displayed.`,
    why: `The interviewer checks that you know the mechanism, not the slogan. A 3 says "parameters are escaped"; a 4 explains that values never pass through the SQL parser, then shows the identifier gap and closes it with an allow-list. Trap: escaping quotes by hand, or binding a sort column and believing the query is now both safe and correct.`,
    followUps: [
      {
        q: 'Does using JPA or Hibernate make you immune to SQL injection?',
        a: `No. JPQL and native queries built by concatenation are injectable exactly like JDBC. Bound parameters such as \`:sku\`, the Criteria API, Spring Data derived queries and \`Specification\`s are safe because the values are bound, never parsed as query text.`,
      },
      {
        q: 'Why is a `PreparedStatement` also a performance tool?',
        a: `pgjdbc switches to a named server-side statement after five executions on the same connection (\`prepareThreshold=5\`), so PostgreSQL parses the SQL once and can reuse a plan. Behind a pooler in transaction mode, check that it supports protocol-level prepared statements, or set the threshold to 0.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'SQL injection and prepared statements are standard in JDBC screens; Hibernate question banks ask whether an ORM prevents it',
    modules: ['m05', 'm06'],
  },
  {
    id: 'iq-data-03',
    cat: 'data',
    q: 'How do you design composite, partial and covering indexes in PostgreSQL, and how do you choose the column order?',
    answer: `I design an index from a query, not from a table. A B-tree keeps its keys sorted, so it serves equality, ranges and \`ORDER BY\` in either direction. The rule for a composite index is equality columns first, then the range or sort column. For "Ananya's newest 20 orders", \`where customer_id = ? order by placed_at desc limit 20\`, the index \`(customer_id, placed_at desc)\` gives one descent of the tree and 20 entries, with no sort step. In the reverse order, \`(placed_at, customer_id)\`, the same query reads far more of the index.

A *partial* index covers only the rows a hot query targets: \`(store_code, placed_at) where status = 'PLACED'\` serves the packing screen and stays tiny, because few orders are open at any moment. It only helps queries whose \`WHERE\` clause implies its condition. A *covering* index adds payload columns with \`INCLUDE\`: \`(store_code, placed_at, id) include (total)\` lets a sales report run as an \`Index Only Scan\` without visiting the table, as long as vacuum keeps the visibility map current.

Every index has a write cost: each insert writes to every index whose condition the row meets, and so does each update of an indexed column. So I check new indexes with \`EXPLAIN (ANALYZE, BUFFERS)\` on production-sized data and compare pages touched, build them on live tables with \`CREATE INDEX CONCURRENTLY\`, and drop the ones that \`pg_stat_user_indexes.idx_scan\` shows nobody uses.`,
    why: `The interviewer checks that you reason from the query and the B-tree's sort order. A 3 says "index the columns in the \`WHERE\` clause"; a 4 explains column order with a concrete query, knows when partial and covering indexes pay, and mentions write cost and measuring with buffers. Trap: one index per column, hoping the planner combines them well.`,
    followUps: [
      {
        q: 'Can the index `(customer_id, placed_at)` serve a query that filters only on `placed_at`?',
        a: `Not efficiently. The tree is sorted by \`customer_id\` first, so the rows for one date are spread across the whole index, and the planner usually prefers another plan. Lead with the column that queries filter on by equality, and add a separate index if the other access path really matters.`,
      },
      {
        q: 'Why might PostgreSQL ignore a new index?',
        a: `Because it estimates that many rows match, so a sequential or bitmap scan is cheaper; because statistics are stale, which \`ANALYZE\` fixes; or because the query wraps the column in a function, such as \`lower(email)\`, which needs an expression index on \`lower(email)\` instead.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Very often',
    freqNote: 'Indexing, including column order in composite indexes, recurs in SQL question banks; SDE-2 interview reports mention it next to isolation levels',
    modules: ['m05'],
  },
  {
    id: 'iq-data-04',
    cat: 'data',
    q: 'A query on the orders table is slow. How do you read its `EXPLAIN (ANALYZE, BUFFERS)` output?',
    answer: `I run it on production-sized data, because a plan over 300 test rows tells me nothing, and I wrap any \`UPDATE\` or \`DELETE\` in \`begin; ... rollback;\`, since \`ANALYZE\` really executes the statement.

Then I read the tree from the innermost node outwards. Each node shows the planner's estimate, \`cost=startup..total rows width\`, and with \`ANALYZE\` what really happened: \`actual time\`, \`rows\` and \`loops\`. Three things tell me the most:

1. **Estimated against actual rows.** If the planner expected 10 rows and got 200,000, its statistics are wrong and every choice above that node is suspect. I run \`ANALYZE\`, raise the statistics target for that column, or add extended statistics for correlated columns.
2. **Rows removed by a filter.** A \`Seq Scan\` with \`Rows Removed by Filter: 199900\` means an index that matches the \`WHERE\` clause is missing or unusable.
3. **Buffers.** \`Buffers: shared hit=23 read=3\` counts 8 kB pages found in memory and read from disk. I compare pages, not milliseconds: timings swing with a warm cache, pages measure the work.

Other signals: a \`Sort\` with \`external merge\` spilled to disk because it outgrew \`work_mem\`; a \`Nested Loop\` with \`loops=10000\` multiplies the cost of its inner node; \`Heap Fetches\` on an \`Index Only Scan\` means vacuum has not marked the pages all-visible. On the Rasoi Rush history page, the fix showed up as 2,598 pages for a sequential scan against 26 with a composite index, and both plans went into the pull request.`,
    why: `The interviewer checks that you diagnose with evidence instead of guessing at indexes. A 3 spots a \`Seq Scan\`; a 4 compares estimated and actual rows, reads buffers rather than times, recognises disk spills and loop multipliers, and runs the analysis safely on realistic data. Trap: running \`EXPLAIN ANALYZE\` on a \`DELETE\` in production without a rollback.`,
    followUps: [
      {
        q: 'How do you find which queries are worth looking at in the first place?',
        a: `With \`pg_stat_statements\`, sorted by \`total_exec_time\`. It groups statements by shape and keeps calls, rows, time and blocks for the whole server. The statement that costs the most overall is often a fast one called a million times, not the slowest single call.`,
      },
      {
        q: 'The plan is fine in staging but slow in production. Why?',
        a: `Different data distribution and statistics, a different \`work_mem\`, a cold cache, or parameter values that make a generic plan of a prepared statement bad for one large store. Capture the production plan itself, for example with the \`auto_explain\` module, rather than reasoning from staging.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Reading query plans is a common follow-up in SQL tuning discussions, and Java backend postings list SQL tuning',
    modules: ['m05'],
  },
  {
    id: 'iq-data-05',
    cat: 'data',
    q: 'How do you paginate a 50-million-row table?',
    answer: `With keyset pagination, so that page 100,000 costs the same as page 1. \`OFFSET\` makes PostgreSQL produce and discard every earlier row, and a Spring Data \`Page\` adds a \`count(*)\` over all matching rows on every request.

The recipe has four parts. A total order: \`order by placed_at desc, id desc\`, where the primary key breaks ties. An index that matches the filter and the sort: \`(store_code, placed_at desc, id desc)\`. A seek condition: \`where store_code = :store and (placed_at, id) < (:lastPlacedAt, :lastId) limit 50\`, which PostgreSQL uses as an \`Index Cond\`, so each request touches a handful of pages at any depth. And an opaque cursor for the client, with no exact total, or an estimate from \`pg_class.reltuples\`.

Spring Data can generate the same seek: a query method that takes a \`ScrollPosition\`, starting from \`ScrollPosition.keyset()\`, returns a \`Window<OrderSummary>\` and appends the primary key to the sort.

The details that bite at this size: keyset columns must be \`NOT NULL\`, because comparisons with \`null\` silently drop rows; mixed directions such as \`price asc, id desc\` need the expanded condition \`price > :p or (price = :p and id < :id)\` and an index declared with the same directions; and every sort the API offers needs its own index, so I keep that list short. When the business insists on "page 500 of N", I offer filters by date range or store instead, and allow offsets only for the first few pages.`,
    why: `The interviewer checks whether you know why offset degrades and can make keyset correct as well as fast. A 3 says "use the last id"; a 4 adds the unique tie-breaker, the matching composite index, the row-comparison seek, totals without \`count(*)\`, the null and mixed-direction pitfalls and the framework support. Trap: keyset on a non-unique column such as \`placed_at\` alone, which skips or repeats rows with equal timestamps.`,
    followUps: [
      {
        q: 'Would partitioning the table by month help pagination?',
        a: `It helps when queries filter by time, because the planner prunes partitions and each index stays smaller, and it makes dropping old data cheap. It does not replace keyset: an offset over a partitioned table still reads and discards rows. Partition for retention and pruning, paginate by keyset.`,
      },
      {
        q: 'How do you export all 50 million rows to a file?',
        a: `Not with offsets and not with one query held open in a long transaction. I walk the table by keyset in batches of a few thousand rows, each in a short read-only transaction, write each batch out and record the last key so the job can resume; for a database-side dump, \`COPY\` is faster still.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Deep pagination on large tables is a frequent SQL and API design question in product-company interviews and 2026 question banks',
    modules: ['m05', 'm06', 'm04'],
    mustInclude: 14,
  },
  {
    id: 'iq-data-06',
    cat: 'data',
    q: 'How does MVCC work in PostgreSQL, and what does it cost?',
    answer: `PostgreSQL never updates a row in place. An \`UPDATE\` writes a new row version and marks the old one as ended. Every version carries \`xmin\`, the transaction that created it, and \`xmax\`, the transaction that deleted or replaced it. A statement reads through a *snapshot*, the set of transactions whose work it may see, and those two numbers decide which versions it sees.

The headline consequence: readers never block writers and writers never block readers. A stock report sees one consistent snapshot while buyers keep reserving packs. Only two writers of the same row wait for each other.

The costs are real:

- **Dead versions.** Old versions stay in the table until \`VACUUM\` removes them, once no snapshot can still see them. Autovacuum does this in the background; a hot table such as \`stock\` needs it tuned.
- **Long transactions hold everything back.** One session left \`idle in transaction\` for an hour pins the oldest snapshot, so vacuum cannot clean anything newer and tables bloat. \`idle_in_transaction_session_timeout\` limits the damage.
- **Write amplification.** A new version usually needs new index entries too, unless it is a HOT update: no indexed column changed and the new version fits on the same page.
- **Transaction ID wraparound.** IDs are 32-bit, so vacuum must freeze old rows, and \`autovacuum_freeze_max_age\`, 200 million by default, forces it.

Isolation levels are snapshot rules on top of this: \`READ COMMITTED\` takes a new snapshot per statement, \`REPEATABLE READ\` one per transaction.`,
    why: `The interviewer checks that you understand versions and snapshots and their operational price. A 3 says "readers don't block writers"; a 4 explains \`xmin\` and \`xmax\`, vacuum, why one long transaction bloats a busy database, HOT updates and wraparound. Trap: describing MVCC as "no locking at all", when writers of the same row still queue behind each other.`,
    followUps: [
      {
        q: 'How do you find the session that stops vacuum from cleaning up?',
        a: `Look in \`pg_stat_activity\` for old \`xact_start\` or \`backend_xmin\` values, often in state \`idle in transaction\`, and check replication slots and prepared transactions, which hold the horizon back too. Then end the session and fix the code path that left the transaction open.`,
      },
      {
        q: 'Why does a `REPEATABLE READ` transaction fail with 40001 where `READ COMMITTED` would wait and carry on?',
        a: `At \`READ COMMITTED\`, a blocked update re-reads the newest committed version and re-checks its \`WHERE\` clause. At \`REPEATABLE READ\` the transaction must keep its snapshot, so it cannot update a row changed after that snapshot, and PostgreSQL fails it with "could not serialize access due to concurrent update".`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'MVCC internals come up in senior database rounds and PostgreSQL-specific interviews, less often in general screens',
    modules: ['m05'],
  },
  {
    id: 'iq-data-07',
    cat: 'data',
    q: 'Name the isolation levels and the anomalies they allow. What is write skew?',
    answer: `The SQL standard defines four levels by the anomalies they forbid. In PostgreSQL they behave like this:

| Level | Prevents | Still allows |
|---|---|---|
| \`READ COMMITTED\`, the default (\`READ UNCOMMITTED\` maps to it) | dirty reads | non-repeatable reads, phantoms, lost updates, write skew |
| \`REPEATABLE READ\`, snapshot isolation | also non-repeatable reads, phantoms and lost updates (40001) | write skew |
| \`SERIALIZABLE\`, serializable snapshot isolation | everything, failing one transaction with 40001 | nothing |

Write skew: two transactions read the same set of rows, each decides from what it read, and each writes something different, so no row is written twice and nothing conflicts. Take the Diwali coupon \`DIWALI100\`, limited to 100 redemptions. Two checkouts each count 99 redemptions and each insert its own redemption row. At \`REPEATABLE READ\` both commit: 101 redemptions, no error. Locking the counted rows with \`FOR UPDATE\` does not help: the conflicting row is a new insert that nobody could lock.

Two fixes. Run it at \`SERIALIZABLE\` and retry on 40001, with \`@Retryable\` around the \`@Transactional\` method so each attempt gets a fresh transaction. Or turn the rule into a conflict on one row: lock the coupon row \`FOR UPDATE\` before counting, or keep a counter and run \`update coupon set redeemed = redeemed + 1 where code = ? and redeemed < 100\`.

Names do not travel between databases: MySQL's InnoDB defaults to \`REPEATABLE READ\` with different locking reads, and Oracle's \`SERIALIZABLE\` is snapshot isolation, so it allows write skew.`,
    why: `The interviewer checks whether you know the anomalies beyond the textbook three and which levels stop them in your database. A 3 recites dirty, non-repeatable and phantom reads; a 4 explains write skew with an example, why row locks miss it when the conflict is an insert, and fixes it with \`SERIALIZABLE\` and retries or a single conflict row. Trap: assuming \`REPEATABLE READ\` makes rules across rows safe.`,
    followUps: [
      {
        q: 'How do you retry a serialisation failure correctly?',
        a: `Retry the whole transaction, never only the failed statement, because after an error the transaction is aborted. Put the retry outside the transactional proxy, bound it to a few attempts with jittered back-off, and keep side effects such as HTTP calls out of the transaction body, since it may run more than once.`,
      },
      {
        q: 'Why does `SERIALIZABLE` fail more often without good indexes?',
        a: `PostgreSQL's serializable snapshot isolation tracks reads with predicate locks on index pages, or on the whole table after a sequential scan. Coarse locks make unrelated transactions look dependent, so false-positive 40001 failures rise. Indexes that match the queries keep the tracked ranges small.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Isolation levels appear in SDE-2 interview reports and in transaction question banks; write skew is the usual senior follow-up',
    modules: ['m05', 'm06'],
    mustInclude: 13,
  },
  {
    id: 'iq-data-08',
    cat: 'data',
    q: 'How do you build a job queue in PostgreSQL that several workers can share safely?',
    answer: `With \`SELECT ... FOR UPDATE SKIP LOCKED\`, which lets each worker claim rows that nobody else holds, without waiting:

\`\`\`sql
with next as (
  select id from pick_task
   where store_code = 'PNQ-BANER' and status = 'PENDING'
   order by created_at
   limit 10
   for update skip locked)
update pick_task t set status = 'CLAIMED', claimed_by = :worker, claimed_at = now()
  from next where t.id = next.id
returning t.id;
\`\`\`

With plain \`FOR UPDATE\`, the second worker would wait for the first worker's whole transaction; \`SKIP LOCKED\` passes over the locked rows, so two workers get different batches at the same moment.

The decisions around the clause matter more than the clause. I claim in a short transaction and commit, instead of holding the row lock while the work runs, so a slow job does not hold a connection. A crashed worker then leaves a \`CLAIMED\` row behind, so a sweeper puts claims older than a lease, say five minutes, back to \`PENDING\`. Because a task can therefore run twice, the work must be idempotent. A partial index on \`(store_code, created_at) where status = 'PENDING'\` keeps the claim query cheap as finished rows pile up, and finished rows are archived or deleted in batches. The outbox relay has the same shape.

The limits: \`SKIP LOCKED\` is for handing out work, never for queries that must see every row; a stock report with it silently leaves out busy rows. And for very high rates, or events other teams consume, a broker such as Kafka fits better than a table.`,
    why: `The interviewer checks that you know the database can be a correct queue, and where that stops. A 3 mentions \`FOR UPDATE\`; a 4 uses \`SKIP LOCKED\`, chooses between claim-with-lease and lock-for-the-job, makes the work idempotent, and covers the partial index and clean-up. Trap: a plain \`SELECT\` followed by an \`UPDATE\`, so two workers take the same task.`,
    followUps: [
      {
        q: 'Why not keep the row locked for the whole job instead of using a lease?',
        a: `That is simpler, and a crash releases the lock automatically. But every running job then holds a connection and an open transaction, which caps concurrency at the pool size and holds back vacuum during long jobs. It suits jobs of a few seconds; leases suit longer ones.`,
      },
      {
        q: 'How does a worker avoid hammering the table when the queue is empty?',
        a: `It backs off between empty polls, or the inserting transaction sends \`NOTIFY\` and idle workers \`LISTEN\` for it, with a slow poll kept as a safety net, because notifications are not stored for a worker that is disconnected at that moment.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'SKIP LOCKED queues come up in database and outbox discussions, more in senior and PostgreSQL-heavy interviews',
    modules: ['m05', 'm11'],
  },
  {
    id: 'iq-data-09',
    cat: 'data',
    q: 'What causes a deadlock in PostgreSQL, how is it detected, and how do you prevent it?',
    answer: `A deadlock needs two transactions that take the same locks in opposite orders. During a Diwali checkout, transaction A locks the stock row of \`RR-SKU-0042\` and then wants \`RR-SKU-0107\`, while transaction B locked \`RR-SKU-0107\` first and now wants \`RR-SKU-0042\`. Each waits for the other, for ever.

PostgreSQL resolves it. A transaction that has waited for \`deadlock_timeout\`, one second by default, runs the deadlock check, finds the cycle and fails one participant with SQLSTATE 40P01, "deadlock detected"; the other carries on. The log records both processes and their statements, and \`pg_stat_database.deadlocks\` counts them, which I graph.

Prevention, in order of value:

1. **Lock in a consistent order.** Sort the SKUs before reserving them; then B waits for A and finishes.
2. **Keep transactions short** and free of remote calls, so locks are held for milliseconds, not for a PaySetu round trip.
3. **Lock less.** One conditional \`UPDATE\` per row instead of read-then-write, and \`FOR NO KEY UPDATE\` where it is enough, which does not block inserts that only reference the row through a foreign key.
4. **Bound every wait** with \`lock_timeout\`, so a pile-up fails fast.

A deadlock victim is rolled back, so I treat 40P01 like a serialisation failure: Spring translates it into a \`PessimisticLockingFailureException\`, and I retry the whole transaction a bounded number of times with jitter, outside the transactional proxy. A rising deadlock rate after a release usually means a new code path locks rows in a different order.`,
    why: `The interviewer checks that you see deadlocks as an ordering problem and know that the database breaks them for you. A 3 describes the cycle; a 4 explains \`deadlock_timeout\` and 40P01, prevents it with a consistent lock order and short transactions, and retries the victim. Trap: "raise the timeouts", which only makes each deadlock cost more time.`,
    followUps: [
      {
        q: 'Can a deadlock happen with only `UPDATE` statements and no explicit locks?',
        a: `Yes. Each \`UPDATE\` takes a row lock, so two transactions updating the same two rows in opposite orders deadlock exactly like explicit \`FOR UPDATE\`. Batch updates that touch many rows should run in a fixed order, for example by primary key.`,
      },
      {
        q: 'How do you find the code paths that deadlock?',
        a: `Read the PostgreSQL log entry, which lists both processes, their statements and the locks they waited for. Setting \`ApplicationName\` in each service's JDBC URL makes sessions identifiable, and the trace IDs around that time lead to the two endpoints involved.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Deadlocks are a common concurrency and database question in Java interview reports, usually paired with locking',
    modules: ['m05', 'm06'],
  },
  {
    id: 'iq-data-10',
    cat: 'data',
    q: 'How do you size a HikariCP connection pool for a service that runs six pods?',
    answer: `I size the pool from the work, then check it against the database.

Little's law gives the demand: busy connections = requests per second × seconds each request holds a connection. If one pod serves 400 stock lookups a second and each holds a connection for 20 ms, 8 connections are busy on average, so the default \`maximum-pool-size\` of 10 leaves little room for bursts; I would try 12 and confirm it in a load test.

The database bounds the total. Six pods × 12 = 72 connections, plus migrations, admin sessions and other services on that server, must stay under \`max_connections\`, which is 100 by default with 3 reserved for superusers. And more active connections than the database can run in parallel only adds contention: the HikariCP wiki's starting point is about twice the database's CPU cores plus its effective disk spindles. With many pods, PgBouncer lets them share fewer real connections.

Three details change the number. Code that holds two connections per request, such as \`REQUIRES_NEW\` inside a transaction, can deadlock a pool that is too small; the wiki's minimum is threads × (connections per thread − 1) + 1. Virtual threads remove Tomcat's 200-thread cap, so the pool becomes the queue; a short \`connection-timeout\` and a concurrency limit bound it. And separate pools for checkout and reports act as bulkheads.

Before any of that, I fix hold time: one slow query or a remote call inside a transaction makes every pool too small.`,
    why: `The interviewer checks that you reason with numbers and know that bigger pools are often slower. A 3 says "measure and tune"; a 4 applies Little's law, sums the pools of all pods against \`max_connections\`, knows the database's real parallelism, and covers two-connection code paths, virtual threads and bulkheads. Trap: answering "200, to be safe".`,
    followUps: [
      {
        q: 'Should `minimum-idle` be lower than the maximum to save connections?',
        a: `HikariCP recommends a fixed-size pool, which is the default, because opening connections during a sudden burst adds latency exactly when you need capacity. Lower it only when many mostly idle services share a small database, and accept slower first requests after a quiet period.`,
      },
      {
        q: 'What does `max-lifetime` protect against?',
        a: `Load balancers, NAT gateways, PgBouncer and the database itself dropping long-lived connections without telling the client. HikariCP retires each connection after at most 30 minutes by default; set the value a little below any idle timeout in that path, so the pool closes connections before something else breaks them.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Connection-pool sizing is a frequent performance question for Spring Boot services, often asked next to pool-exhaustion incidents',
    modules: ['m05', 'm12'],
  },
  {
    id: 'iq-data-11',
    cat: 'data',
    q: 'How do you rename a column on the busy `orders` table without downtime?',
    answer: `Never in one step. During a rolling deploy the old and new versions of \`order-service\` run side by side, and the old one still selects \`pin\`. \`ALTER TABLE ... RENAME COLUMN\` is instant for PostgreSQL, but it breaks every old instance at that moment. So I spread the change over releases, each one safe to roll back:

1. **Expand**, \`V41__add_delivery_pin_code.sql\`: add the nullable column \`delivery_pin_code\`. That is a catalogue change, so it is instant; the script still starts with \`set lock_timeout = '2s'\`.
2. **Dual write**: release N writes both columns and still reads \`pin\`.
3. **Backfill**: copy old rows in batches of tens of thousands by primary key, committing each batch, so row locks stay short and the job can resume. Then reach \`NOT NULL\` without a long lock: add \`check (delivery_pin_code is not null) not valid\`, run \`validate constraint\`, which allows reads and writes meanwhile, then \`set not null\`, which uses the validated check instead of scanning.
4. **Switch reads**: release N+1 reads \`delivery_pin_code\` and stops writing \`pin\`.
5. **Contract**, \`V44__drop_pin.sql\`, one release later, once no running version uses \`pin\`.

Each script is reviewed for the lock it takes and runs in CI against an empty database and a copy of the production schema. I never edit a script that has run anywhere: Flyway's checksum check would stop every start-up, so fixes go into a new version.`,
    why: `The interviewer checks that you plan schema changes around the rolling deploy and PostgreSQL's locks. A 3 says "add the new column, migrate, drop the old one"; a 4 sequences the releases, explains dual writes and batched backfills, avoids the long \`NOT NULL\` scan, sets a lock timeout and never edits applied scripts. Trap: renaming or retyping a column in the same release as the code change.`,
    followUps: [
      {
        q: 'Why can an `ALTER TABLE` that takes milliseconds still cause an outage?',
        a: `It needs an \`ACCESS EXCLUSIVE\` lock and waits behind any open transaction on the table, and while it waits, every new query queues behind it, plain \`SELECT\`s included. One forgotten \`idle in transaction\` session turns a millisecond change into minutes of blocked checkouts, which \`lock_timeout\` plus a retry prevents.`,
      },
      {
        q: 'How do you add an index to that table during the day?',
        a: `With \`CREATE INDEX CONCURRENTLY\` in a migration of its own, which Flyway runs outside a transaction, plus \`spring.flyway.postgresql.transactional-lock=false\`, and with \`drop index concurrently if exists\` first, because a cancelled build leaves an \`INVALID\` index behind.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Zero-downtime migrations come up in senior backend rounds and production-readiness discussions, less often in junior screens',
    modules: ['m05'],
  },
  {
    id: 'iq-data-12',
    cat: 'data',
    q: 'When do you use `JdbcClient` instead of JPA in a Spring Boot service?',
    answer: `I use JPA for aggregates that I load, change and save, and \`JdbcClient\` when the SQL itself is the specification.

JPA earns its keep on an \`Order\` with lines: dirty checking writes what changed, \`@Version\` protects concurrent edits, cascades keep the aggregate consistent, and the mapping is validated at start-up. \`JdbcClient\`, which Boot auto-configures on the same \`DataSource\`, fits elsewhere:

- reports and aggregates over many rows, such as sales per dark store per hour, where entities would only add snapshots;
- PostgreSQL features: \`insert ... on conflict do update\`, window functions, \`jsonb\` operators, \`for update skip locked\`;
- set-based maintenance jobs and bulk loads, with the fluent \`.batch()\` API added in Framework 7.1;
- read models mapped straight to records: \`jdbc.sql("select ... where sku = :sku").param("sku", sku).query(StockLine.class).single()\`.

Both share the transaction. \`JpaTransactionManager\` exposes its JDBC connection, so a \`JdbcClient\` call inside a \`@Transactional\` method joins it and sees what Hibernate has already flushed. The trap runs the other way: Hibernate knows nothing about rows that \`JdbcClient\` changed, so a managed entity loaded earlier stays stale and can overwrite the change at flush. I keep such writes in methods of their own, clear or re-read afterwards, and increment the version column in the SQL whenever versioned entities might be in memory.`,
    why: `The interviewer checks whether you choose by use case rather than habit, and whether you know how the two interact. A 3 says "JDBC for performance"; a 4 lists concrete cases, knows they share the connection and transaction, and names the stale-entity trap in both directions. Trap: forcing reports through entities, or mixing both on the same rows without clearing the persistence context.`,
    followUps: [
      {
        q: 'Why does a `JdbcClient` query not see a change you made to an entity a moment earlier?',
        a: `The change is still only in the persistence context. Hibernate flushes before its own queries that the change could affect, but it does not know about \`JdbcClient\` queries, so nothing is flushed. Call \`entityManager.flush()\` before the JDBC read when the order matters.`,
      },
      {
        q: 'Would you consider Spring Data JDBC instead?',
        a: `It is a good middle ground for simple aggregates: no persistence context, no lazy loading and no dirty checking, and each \`save\` writes the whole aggregate explicitly. I would pick it for a new service with small aggregates; it fits poorly where a team relies on lazy associations or other JPA features.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'JDBC versus ORM trade-offs appear in Hibernate question banks; JdbcClient itself is not yet covered by the banks reviewed',
    modules: ['m05', 'm06'],
  },
  {
    id: 'iq-data-13',
    cat: 'data',
    q: '`IDENTITY`, `SEQUENCE` or UUID: how do you choose a primary-key strategy for a JPA entity on PostgreSQL?',
    answer: `I default to a pooled \`SEQUENCE\` on PostgreSQL and choose UUID version 7 when keys are created outside the database.

\`IDENTITY\` lets the database assign the key during the \`INSERT\`, so Hibernate must send each insert the moment you call \`persist\`, to learn the key. That silently disables JDBC insert batching: importing 100 orders costs 100 round trips, even with \`hibernate.jdbc.batch_size=50\`.

A pooled sequence fixes that. With \`allocationSize = 50\` and a sequence created \`increment by 50\`, one \`nextval\` gives Hibernate a block of 50 keys, the inserts wait for the flush, and the same import becomes a few \`nextval\` calls and two batches. The sequence and the mapping must agree, or Hibernate refuses to start, which is better than duplicate keys. Gaps after restarts are normal, so the key is never a customer-facing number.

UUID version 7, from Hibernate's \`@UuidGenerator(style = VERSION_7)\` or PostgreSQL's \`uuidv7()\`, needs no database round trip and starts with a millisecond timestamp, so new keys land at the right-hand edge of the B-tree like sequence values instead of splitting random pages as version 4 UUIDs do. It suits carts created offline in the app, or rows written by several services. The cost is 16 bytes in every index and foreign key instead of 8.

Whatever the key, public URLs use business identifiers such as \`RR-PNQ-2027-000123\`, so internal keys never invite enumeration.`,
    why: `The interviewer checks that you connect the key strategy to the SQL it causes. A 3 lists the strategies; a 4 explains why \`IDENTITY\` defeats batching, how the pooled optimiser hands out blocks and must match the sequence, why random UUIDs hurt indexes while version 7 does not, and keeps keys out of URLs. Trap: \`GenerationType.AUTO\` without knowing what it picks.`,
    followUps: [
      {
        q: 'What does `GenerationType.AUTO` give you in Hibernate 7?',
        a: `For numeric keys, a sequence named after the table, such as \`orders_seq\`, with an increment of 50; for \`UUID\` keys, random UUIDs. I write the strategy explicitly anyway, so the Flyway script that creates the sequence and the mapping cannot drift apart unnoticed.`,
      },
      {
        q: 'Your table uses `IDENTITY` and imports are slow. How do you migrate?',
        a: `Create a sequence that starts above the current maximum key with \`increment by 50\`, make it the column default so other writers keep working, switch the mapping to the pooled sequence and deploy. Then prove batching is back with a statement-count test on the import.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'ID generation strategies are a common Hibernate question, often followed by a question on batch insert performance',
    modules: ['m06', 'm05'],
  },
  {
    id: 'iq-data-14',
    cat: 'data',
    q: 'What is the persistence context, and how does dirty checking decide what to write?',
    answer: `The persistence context is the \`EntityManager\`'s map from entity type and primary key to exactly one Java object. In Spring it lives as long as the transaction, and the injected \`EntityManager\` is a proxy that routes each call to the current one.

Two behaviours follow. It acts as the first-level cache: two calls to \`find(Order.class, id)\` cost one \`SELECT\`. And a JPQL query always runs its SQL, but when a returned row is already in the map, Hibernate hands back the existing object with its in-memory state, even if the row changed in the database meanwhile.

Dirty checking works from snapshots. When Hibernate loads an entity, it keeps a copy of the column values. At flush it compares every managed entity with its snapshot and sends an \`UPDATE\` for each one that changed, which is why \`order.markDispatched()\` inside a transaction is saved without any \`save()\` call. With the default \`FlushModeType.AUTO\`, flush happens before commit, before a query whose result could depend on pending changes, and when you call \`flush()\`. Flushing sends SQL; it does not commit.

The production consequences: snapshots cost memory and flush time, so a batch job that loads 200,000 rows must \`flush()\` and \`clear()\` every few hundred, or use a \`StatelessSession\`. Read paths use \`@Transactional(readOnly = true)\`, which skips snapshots altogether. And an unexpected \`UPDATE\` in the log usually means a setter was called on a managed entity, for example by a mapper preparing a response.`,
    why: `The interviewer checks that you know managed state is tracked and written automatically, and what that costs. A 3 says "first-level cache"; a 4 explains the snapshot comparison, the three flush triggers, the stale object that queries return, and the memory cost for batch work. Trap: believing changes are lost without \`save()\`, or that \`flush()\` commits.`,
    followUps: [
      {
        q: 'Why did a query return an order with an old status although the database had the new one?',
        a: `The order was already managed in this persistence context, and Hibernate returns the managed instance without overwriting its state. Call \`entityManager.refresh(order)\`, clear the context after bulk updates, or keep transactions short so stale state has no time to build up.`,
      },
      {
        q: 'What does `@DynamicUpdate` change?',
        a: `By default Hibernate updates every updatable column, so one prepared statement per entity can be reused. \`@DynamicUpdate\` lists only the changed columns, which cuts write volume on wide tables and narrows what a concurrent writer can lose, but gives up that statement reuse.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Persistence context, first-level cache and dirty checking are core topics in Hibernate question banks and senior JPA rounds',
    modules: ['m06'],
  },
  {
    id: 'iq-data-15',
    cat: 'data',
    q: 'What is the difference between `persist` and `merge`, and what does Spring Data\'s `save` call?',
    answer: `\`persist\` takes a new, transient object and makes that same object managed; Hibernate writes the \`INSERT\` at flush, or at once for \`IDENTITY\` keys. Called with a detached object, it fails with \`EntityExistsException\`. \`merge\` takes a transient or detached object, copies its state onto a managed instance, loading the row first if it is not in the persistence context, and returns that managed instance. The argument stays detached, so code that keeps changing it changes nothing; \`order = em.merge(order)\` is the correct form.

Spring Data's \`save\` decides with \`isNew()\`: \`persist\` when the entity looks new, \`merge\` otherwise. New means a \`null\` id, or a \`null\` version of a wrapper type. Two consequences matter in production. An entity with an assigned key, such as \`Product\` keyed by \`RR-SKU-0042\`, never looks new, so saving a new product runs a \`SELECT\` before the \`INSERT\`; implementing \`Persistable<String>\` with your own \`isNew()\` removes that round trip. And \`merge\` copies stale state without complaint: a detached order that still says \`PLACED\` overwrites a row that has moved on to \`DISPATCHED\`, silently, unless a \`@Version\` column turns it into an optimistic-lock failure.

So for API updates I avoid merging client data at all. I load the entity inside the transaction, check the version the client sent, apply only the fields the request may change, and let dirty checking write them. To set a foreign key without loading the parent, \`getReferenceById\` returns a proxy without any SQL.`,
    why: `The interviewer checks that you know the entity states and what each call does with the object you pass. A 3 says "persist inserts, merge updates"; a 4 explains the returned managed copy, the \`isNew()\` rule behind \`save\` and its extra \`SELECT\` for assigned keys, and the stale overwrite that \`merge\` allows. Trap: binding request JSON to an entity and calling \`save\`.`,
    followUps: [
      {
        q: 'You get "detached entity passed to persist". What happened?',
        a: `\`persist\` received an object that represents an existing row, often one built with \`new\` and a manually set id, or a new parent cascaded \`PERSIST\` to a detached child. Load the existing entity or take a reference with \`getReferenceById\`, and remove cascades that point towards shared entities.`,
      },
      {
        q: 'Is calling `save` on an entity you loaded and changed in the same transaction harmful?',
        a: `It is redundant rather than harmful: the entity is managed, so dirty checking writes the change at flush, and \`merge\` on a managed instance changes nothing. It does suggest the author does not trust the persistence context, so I remove it in review and explain why.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'persist versus merge and entity states are frequent Hibernate questions; the behaviour of Spring Data\'s save is a common follow-up',
    modules: ['m06'],
  },
  {
    id: 'iq-data-16',
    cat: 'data',
    q: 'How does Flyway decide which migrations to run, and what happens when someone edits a script that has already run?',
    answer: `Flyway keeps a history table, \`flyway_schema_history\`, with one row per applied script: version, description, script name, a CRC32 checksum, who ran it, when, and whether it succeeded. With \`spring-boot-starter-flyway\`, Boot runs \`migrate()\` during start-up, before the JPA \`EntityManagerFactory\` exists, so \`ddl-auto=validate\` checks the migrated schema.

\`migrate()\` compares the files in \`classpath:db/migration\` with that table. Versioned scripts such as \`V3__add_store_code.sql\` run once, in version order, each in its own transaction by default. Repeatable scripts such as \`R__available_stock_view.sql\` run again whenever their checksum changes, after the versioned ones, which suits views and functions written with \`create or replace\`.

Before running anything, \`validate-on-migrate\`, true by default, recomputes the checksums of applied scripts. If someone edited \`V1\` after it ran, start-up stops with "Migration checksum mismatch for migration version 1". That is deliberate: other environments ran the old content, and Flyway cannot know what the edit would have done there. The fix is to revert the file and put the change into a new version. \`flyway repair\` realigns the stored checksums, but only after a person has confirmed that every environment really has the schema the files describe; it is not a way to silence the error. A script with a lower version than one already applied is refused too, unless \`out-of-order\` is switched on deliberately.

Because PostgreSQL DDL is transactional, a script that fails is rolled back completely, and the service refuses to start until the script is corrected.`,
    why: `The interviewer checks that you treat migrations as an append-only history. A 3 knows versioned scripts run once; a 4 explains the history table and checksums, repeatable scripts, why an edited script stops start-up, and why \`repair\` is not the fix. Trap: editing an applied migration "because it is only a small fix", or letting Hibernate manage the schema instead.`,
    followUps: [
      {
        q: 'Should migrations run when the application starts?',
        a: `For small services, yes: Flyway's lock lets one instance migrate while the others wait. Larger teams run migrations as a separate pipeline step or Kubernetes job before the rollout, so start-up stays fast and a failed migration is a failed deploy rather than a crash loop. Either way, the migration user owns the schema and the service user does not.`,
      },
      {
        q: 'Why not let Hibernate\'s `ddl-auto=update` manage the schema?',
        a: `It cannot rename or retype columns safely, never drops anything, takes locks nobody reviewed, and leaves no history of what changed. Use Flyway for every change and \`ddl-auto=validate\`, so a mapping that does not match the tables stops the deploy instead of altering a live table.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Schema migration tooling comes up in Spring Boot question banks and production-readiness discussions; Flyway versus Liquibase is the usual follow-up',
    modules: ['m05'],
  },
  {
    id: 'iq-data-17',
    cat: 'data',
    q: 'What causes `LazyInitializationException`, and why disable open-in-view?',
    answer: `A lazy association is a placeholder: a Hibernate proxy for a \`@ManyToOne\`, a \`PersistentBag\` for a \`List\`. It loads on first use, through the persistence context that created it, and in Spring that context closes when the transaction ends. Touch \`order.getLines()\` afterwards, in a controller, in Jackson's serialiser, in an \`@Async\` task or on an entity you put in a cache, and Hibernate throws \`LazyInitializationException\` with "Cannot lazily initialize collection of role 'in.rasoirush.order.Order.lines' ... (no session)".

Boot's default \`spring.jpa.open-in-view=true\` hides the web case: \`OpenEntityManagerInViewInterceptor\` keeps the \`EntityManager\` open until the response is written, and Boot logs a warning about it at start-up. I switch it off for three reasons. Each request holds a pooled connection from its first query until the last byte is written, so a slow mobile client during the evening rush occupies one of the 10 default connections. The lazy loads during serialisation run outside the service's transaction, each in auto-commit. And N+1 queries move into the JSON layer, where nobody reviews them.

With it off, the fix is per use case, inside the transaction: a fetch join or \`@EntityGraph\` when the endpoint needs the entity with its lines, a DTO projection when it only displays data, and \`Hibernate.initialize(...)\` when the need is conditional. The anti-fixes are \`FetchType.EAGER\`, which loads the association everywhere, and \`hibernate.enable_lazy_load_no_trans\`, which opens a new session for every lazy load.`,
    why: `The interviewer checks that you understand the session boundary and the real cost of open-in-view. A 3 says "the session is closed, use EAGER or a fetch join"; a 4 explains proxies and the transaction-scoped context, names the connection-holding and hidden N+1 costs, and fixes it per use case with DTOs or fetch plans. Trap: "fixing" it with EAGER or \`enable_lazy_load_no_trans\`.`,
    followUps: [
      {
        q: 'Why does the exception appear in production but not in a `@DataJpaTest`?',
        a: `The test method runs inside one transaction, so the persistence context stays open and every lazy load succeeds. Call \`flush()\` and \`clear()\` and read through the service, or test the endpoint with open-in-view off, so the test crosses the same boundary that production does.`,
      },
      {
        q: 'How do you switch open-in-view off in a service that has relied on it for years?',
        a: `Set \`spring.jpa.open-in-view=false\` in a branch, run every endpoint test and a staging smoke test, and fix each \`LazyInitializationException\` with a fetch plan or a DTO built in the service. Statement-count tests then keep the repaired endpoints from regressing.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Appears in every JPA question bank reviewed, often framed as a debugging scenario',
    modules: ['m06'],
    mustInclude: 11,
  },
  {
    id: 'iq-data-18',
    cat: 'data',
    q: 'What is the N+1 problem, how do you detect it, and what are three fixes?',
    answer: `N+1 is one query for a list plus one more per row when code touches a lazy association. On the order-history page: one query for Ananya's orders, one per order for \`order.getLines()\`, and one per distinct product for \`line.getProduct().getName()\`. Ten orders cost 14 statements. Each is fast, so nothing looks slow until a loyal customer with hundreds of orders opens the page on Diwali night.

I detect it by counting statements, not by reading code, because the loop often hides in a mapper, a \`toString\` or Jackson. In tests, datasource-proxy counts executions:

\`\`\`java
QueryCountHolder.clear();
history.forCustomer("ananya", 50);
assertThat(QueryCountHolder.getGrandTotal().getSelect()).isLessThanOrEqualTo(3);
\`\`\`

In production, \`pg_stat_statements\` shows a statement whose \`calls\` explode after a release, and a trace shows dozens of identical database spans under one request.

Three fixes, chosen per use case:

1. **Fetch join or entity graph**: \`join fetch o.lines l join fetch l.product\`, or \`@EntityGraph(attributePaths = {"lines", "lines.product"})\`. One statement, but one row per line, and inner joins drop orders without lines.
2. **Batch fetching**: \`hibernate.default_batch_fetch_size=16\` keeps loading lazy but fetches 16 collections per statement with \`= any (?)\`. The page drops to 3 statements, and it is a good global safety net.
3. **DTO projection**: \`select new OrderLineRow(o.orderNumber, p.name, l.quantity) ...\` loads only the displayed columns, with no entities or snapshots; best for read-only screens.

Making every \`@ManyToOne\` lazy, since it is eager by default, removes a whole class of N+1 at the source.`,
    why: `The interviewer checks that you find N+1 with evidence and choose a fix knowingly. A 3 defines it and says "use \`JOIN FETCH\`"; a 4 detects it by counting statements in tests and in production, compares three fixes with their costs, and locks the result in with a query-count assertion. Trap: switching associations to EAGER, which moves the extra queries rather than removing them.`,
    followUps: [
      {
        q: 'Why not join-fetch everything the page might need?',
        a: `Each collection in the join multiplies rows: 10 orders × 3 lines × 2 payments is 60 rows to build 10 orders, and two \`List\` collections fail outright with \`MultipleBagFetchException\`. Fetch one collection per query, batch-fetch the rest, and load only what the endpoint shows.`,
      },
      {
        q: 'Is batch fetching enough on its own?',
        a: `It turns hundreds of statements into a few, which makes it the right global default. But the page still runs several statements and loads full entities with snapshots. For a hot read-only endpoint a projection is cheaper; batch fetching is the safety net for code paths nobody has optimised yet.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Very often',
    freqNote: 'Appears in every Spring Boot and JPA question bank reviewed (2026), usually with a follow-up on how to detect it',
    modules: ['m06'],
    mustInclude: 10,
  },
  {
    id: 'iq-data-19',
    cat: 'data',
    q: 'Why is paginating a query that join-fetches a collection dangerous, and how do fetch types make it worse?',
    answer: `The fetch types first, because their defaults surprise people: to-many associations are \`LAZY\`, but \`@ManyToOne\` and \`@OneToOne\` are \`EAGER\` unless you say otherwise. So I write \`@ManyToOne(fetch = FetchType.LAZY, optional = false)\` everywhere and decide the fetching per query.

The trap: \`select o from Order o join fetch o.lines where o.customerId = :c order by o.placedAt desc\` returns one SQL row per line, not per order. A page of 20 orders is not 20 rows, so a SQL \`LIMIT\` cannot express it. Hibernate 6, and 7 up to 7.3, therefore read every matching row, built all the orders and cut the page in memory, logging \`HHH90003004: firstResult/maxResults specified with collection fetch; applying in memory\`. For a customer with 2,000 orders that is thousands of rows per page request, and it looks fine in tests with three orders.

Hibernate 7.4, which Boot 4.2 uses, pages the root entity in a derived table instead: \`from (select ... order by placed_at desc offset ? rows fetch first ? rows only) o left join order_line ...\`. On older versions, or for keyset pagination, I use two queries: page over the ids, then fetch those orders with their lines. There, \`hibernate.query.fail_on_pagination_over_collection_fetch=true\` turns the silent fallback into an exception.

The related trap is two collections. Join-fetching \`lines\` and \`payments\`, both \`List\`s, fails with \`MultipleBagFetchException\`; switching them to \`Set\` makes it legal but multiplies rows, 10 × 3 × 2 = 60. Fetch one collection per query and batch-fetch the other.`,
    why: `The interviewer checks that you understand row multiplication in joins and know what your Hibernate version does. A 3 knows \`JOIN FETCH\` fixes N+1; a 4 explains why limits and collection fetches conflict, the in-memory fallback and its warning, the 7.4 behaviour, the two-query pattern and the bag problem. Trap: "fixing" \`MultipleBagFetchException\` by switching to \`Set\`.`,
    followUps: [
      {
        q: 'Do you still need `distinct` in a fetch-join JPQL query?',
        a: `Not to remove duplicate parents. Since Hibernate 6, entity results of a fetch join are de-duplicated automatically, so ten orders come back as ten objects although SQL returned thirty rows. Leaving \`distinct\` out keeps the generated SQL simpler.`,
      },
      {
        q: 'When would you use subselect fetching instead of batch fetching?',
        a: `When code always walks the collection of every owner in a result. \`@Fetch(FetchMode.SUBSELECT)\` loads all those collections in one statement by re-running the original query as a subquery. It needs no batch size, but it re-executes the root query, which hurts when that query is expensive.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'The fetch-join pagination trap and MultipleBagFetchException come up in senior Hibernate rounds, rarely in junior screens',
    modules: ['m06'],
  },
  {
    id: 'iq-data-20',
    cat: 'data',
    q: 'Your import of 10,000 products through JPA is slow. How do you make Hibernate batch the inserts?',
    answer: `First I check whether batching happens at all, by counting statements with datasource-proxy or Hibernate statistics, because the settings fail silently.

Four things must line up:

1. **\`hibernate.jdbc.batch_size=50\`**, set as \`spring.jpa.properties.hibernate.jdbc.batch_size\`, so Hibernate groups up to 50 inserts into the same table in one \`executeBatch()\`.
2. **Keys that do not need an immediate insert.** With \`IDENTITY\`, Hibernate must insert each row at \`persist\` to learn its key, which disables insert batching. A pooled sequence with \`allocationSize = 50\`, or UUID version 7 keys, lets inserts wait for the flush; in my test run, 100 rows went from 100 round trips to two batches of 50 plus three \`nextval\` calls.
3. **\`hibernate.order_inserts=true\`**, and \`order_updates\`, so interleaved inserts into \`product\` and \`product_price\` are sorted into batches instead of breaking them up.
4. **A bounded persistence context.** I flush and \`clear()\` every 50 entities; otherwise the context holds 10,000 objects with their snapshots, and every flush compares all of them.

On PostgreSQL, the driver option \`reWriteBatchedInserts=true\` can also rewrite a batch into multi-row inserts. When the import needs no entity behaviour at all, I skip the persistence context: Hibernate's \`StatelessSession\`, \`JdbcClient\` with its fluent batch API, or \`COPY\` for very large loads. And I commit in chunks of a few thousand rows, so a failure at row 9,000 does not undo everything and locks stay short.`,
    why: `The interviewer checks that you know batching depends on the key strategy and the persistence context, and that you verify it. A 3 sets \`batch_size\`; a 4 explains why \`IDENTITY\` defeats it, orders inserts, clears the context, proves the result by counting statements and knows when to bypass entities. Trap: setting the property and assuming it worked.`,
    followUps: [
      {
        q: 'Does batching work for updates of versioned entities?',
        a: `Yes. Hibernate batches versioned updates by default (\`hibernate.jdbc.batch_versioned_data\`) and checks the row count of each statement in the batch, so a stale version inside a batch still fails with an optimistic-lock exception instead of being lost.`,
      },
      {
        q: 'When is `StatelessSession` the right tool?',
        a: `For bulk work with no entity behaviour: no persistence context, no dirty checking, no cascades or lazy loading, and explicit \`insert\` and \`update\` calls that still batch. Memory stays flat for a million-row import, but you give up everything the persistence context would have done for you.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'JDBC batching and bulk import performance are common Hibernate performance questions in senior question banks',
    modules: ['m06', 'm05'],
  },
  {
    id: 'iq-data-21',
    cat: 'data',
    q: '`REQUIRED` vs `REQUIRES_NEW`: which exceptions roll back by default?',
    answer: `By default Spring rolls back for \`RuntimeException\` and \`Error\` and commits for checked exceptions, a rule inherited from EJB. \`rollbackFor\` and \`noRollbackFor\` change it per method, and since Spring 6.2 \`@EnableTransactionManagement(rollbackOn = RollbackOn.ALL_EXCEPTIONS)\` changes it for the whole application, which I prefer.

Propagation decides how far a rollback reaches. \`REQUIRED\` joins the caller's physical transaction; \`REQUIRES_NEW\` suspends it and starts an independent one on a second connection. The cases interviewers probe:

| Inner method | Caller | Result |
|---|---|---|
| \`REQUIRED\`, throws unchecked | lets it propagate | everything rolls back |
| \`REQUIRED\`, throws unchecked | catches it | transaction marked rollback-only; the commit throws \`UnexpectedRollbackException\` |
| \`REQUIRED\`, throws checked | catches it | no mark, everything commits |
| \`REQUIRES_NEW\`, throws unchecked | catches it | only the inner work rolls back; the caller commits |
| \`REQUIRES_NEW\`, returns normally | fails later | the inner work stays committed |
| \`REQUIRES_NEW\`, throws checked | catches it | the inner transaction commits its partial work |

The last row surprises people: a \`PaymentDeclinedException\` thrown from a \`REQUIRES_NEW\` audit method commits whatever that method wrote before throwing, unless a rollback rule covers it.

Two practical points. The rules apply only through the proxy, so the inner method must live on another bean; a self-invoked \`REQUIRES_NEW\` silently runs in the outer transaction. And \`REQUIRES_NEW\` holds two connections per request, so with 10 connections and 10 busy threads every thread can wait for its second connection for ever; the pool needs at least one more connection than there are such threads.`,
    why: `The interviewer checks that you know both the default rule and how far a rollback travels. A 3 says "runtime exceptions roll back, checked ones do not"; a 4 walks through the caught-exception cases, explains \`UnexpectedRollbackException\`, the independence of \`REQUIRES_NEW\` and its pool cost, and the proxy requirement. Trap: believing that catching an exception inside the transaction saves the outer work.`,
    followUps: [
      {
        q: 'When is `REQUIRES_NEW` the right choice?',
        a: `For work that must survive the caller's rollback, such as an audit row that records a failed payment attempt. It is wrong for anything that must not outlive the order, like a stock reservation, and it is no general fix for \`UnexpectedRollbackException\`, which usually means a failure was swallowed.`,
      },
      {
        q: 'How do you test that a failure really leaves no partial order behind?',
        a: `Call the service against real PostgreSQL from a test that is not itself \`@Transactional\`, because a test transaction rolls everything back and hides the outcome. Trigger a real failure, such as a constraint violation in the inner step, then assert the rows left in the tables, not only the exception.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Rollback rules and propagation feature in the @Transactional sections of all the 2026 Spring Boot question banks reviewed',
    modules: ['m06', 'm02'],
    mustInclude: 9,
  },
  {
    id: 'iq-data-22',
    cat: 'data',
    q: 'What does `@Transactional(readOnly = true)` actually do with JPA and PostgreSQL?',
    answer: `More than a hint. With \`JpaTransactionManager\` it does three things.

Hibernate's session switches to \`FlushMode.MANUAL\` and read-only loading, so entities are loaded without snapshots and never dirty-checked: less memory and no flush work on a page that loads 500 products. The JDBC connection is marked read-only, so PostgreSQL runs the transaction as \`READ ONLY\` and rejects any write with "cannot execute UPDATE in a read-only transaction". And the flag is visible to infrastructure: a routing \`DataSource\` can send read-only transactions to a replica.

So I put it on query service methods, often as \`@Transactional(readOnly = true)\` on the class with plain \`@Transactional\` on the few write methods. Spring Data's \`SimpleJpaRepository\` already does this for its own read methods.

Three caveats. A read-only method called from inside a read-write transaction joins that transaction and inherits its settings, so the flag only takes effect where the transaction starts. A changed entity in a read-only transaction is silently not saved, which surprises anyone who calls a setter and expects a write. And reading from a replica means reading data that may lag behind the primary, so a "read your own write" flow, such as showing the order placed a moment ago, must stay on the primary.`,
    why: `The interviewer checks whether you know the concrete effects rather than "it is an optimisation hint". A 3 says it improves performance; a 4 names manual flushing and skipped snapshots, the \`READ ONLY\` transaction in PostgreSQL, replica routing and the propagation caveat. Trap: expecting the flag to apply inside an existing read-write transaction.`,
    followUps: [
      {
        q: 'Does `readOnly = true` make the SQL itself faster in PostgreSQL?',
        a: `Not the plan: the same query runs the same way. The savings are on the Java side, no snapshots and no dirty checking, plus the safety net that a stray write fails loudly. On a replica the gain is spreading the load, not a faster query.`,
      },
      {
        q: 'Is there a cost to opening a read-only transaction around a single query?',
        a: `A \`BEGIN\` and \`COMMIT\` round trip and a connection held for the whole method. Boot 4.2's \`spring.datasource.connection-fetch=lazy\` borrows the connection only at the first statement, which helps methods that often return early, for example from a cache.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'readOnly appears in the @Transactional sections of 2026 question banks, usually as a short follow-up',
    modules: ['m06'],
  },
  {
    id: 'iq-data-23',
    cat: 'data',
    q: 'Optimistic vs pessimistic locking: how does `@Version` work?',
    answer: `Both stop lost updates; they differ in when they deal with the conflict.

Optimistic locking detects it at write time. A \`@Version long version\` field turns every update into \`update orders set status = ?, version = 4 where id = ? and version = 3\`. If another transaction committed first, the \`WHERE\` clause matches no row, and Spring raises \`ObjectOptimisticLockingFailureException\`. Nothing is locked between read and write, so it suits edits by people, which rarely collide. Hibernate only compares versions within overlapping transactions, so for an edit that spans requests the client sends the version back, in the body or in \`If-Match\`. And when only a child changes, \`LockModeType.OPTIMISTIC_FORCE_INCREMENT\` bumps the root's version, so adding a line still conflicts with an edit of the order.

Pessimistic locking prevents the conflict. \`@Lock(LockModeType.PESSIMISTIC_WRITE)\` makes Hibernate 7.4 append \`for no key update\` on PostgreSQL, and a second buyer waits for the first to commit, then reads the new quantity. It suits short, highly contended rows, such as the last packs of \`RR-SKU-0042\` in a flash sale, where optimistic retries would storm. It always gets a timeout (\`jakarta.persistence.lock.timeout\`; 0 means \`NOWAIT\`), a consistent lock order and no remote call inside.

Often a single conditional \`UPDATE\` beats both: \`set reserved = reserved + :q where ... and on_hand - reserved >= :q\`. A conflict becomes a 409 problem detail, and I retry automatically only operations that recompute from fresh state, never a person's edit.`,
    why: `The interviewer checks that you can show the SQL behind \`@Version\` and choose a strategy by contention and duration. A 3 explains both; a 4 adds the version travelling through the API, force-increment for child changes, timeouts on pessimistic locks, the conditional-update alternative and when a retry is safe. Trap: automatically retrying a user's conflicting edit, which recreates the lost update.`,
    followUps: [
      {
        q: 'Does a `@Modifying` bulk update respect `@Version`?',
        a: `No. A JPQL bulk \`UPDATE\` does not increment the version unless the statement does it, and entities already in the persistence context stay stale. Add \`o.version = o.version + 1\` to the statement and \`clearAutomatically = true\`, so stale copies fail their check instead of overwriting the bulk change.`,
      },
      {
        q: 'What does `PESSIMISTIC_READ` give you on PostgreSQL?',
        a: `\`FOR SHARE\`: other transactions can still read the row and take shared locks too, but nobody can update or delete it until you commit. Use it when a row must not change while you decide something from it, without blocking readers that need the same guarantee.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Covered by every JPA question bank reviewed; interview guides for fintech roles report it together with isolation levels and idempotency',
    modules: ['m06', 'm05'],
    mustInclude: 12,
  },
  {
    id: 'iq-data-24',
    cat: 'data',
    q: 'When does Hibernate\'s second-level cache help, and when would you cache in Redis instead?',
    answer: `The first-level cache is the persistence context: one per transaction, always on. The second-level cache keeps entity state across transactions in a provider such as a JCache implementation or Infinispan. You enable it per entity with \`@Cache(usage = CacheConcurrencyStrategy.READ_WRITE)\` and \`jakarta.persistence.sharedCache.mode=ENABLE_SELECTIVE\`, and then a \`find\` by id can skip the database.

It helps for small, read-mostly reference data loaded by id: the configuration of \`PNQ-BANER\`, delivery-fee rules, tax categories. \`READ_ONLY\` suits data that never changes; \`READ_WRITE\` uses soft locks, so a concurrent reader does not cache a value that is being updated.

It fits most other data poorly, for reasons that bite in production:

- It caches entities by id, not query results; queries skip it unless you also enable the query cache, which is invalidated whenever any row of the queried tables changes.
- Writes that bypass Hibernate, such as \`JdbcClient\`, native SQL, another service or a migration, leave it stale.
- A local provider gives every pod its own copy, so a change made on one pod stays invisible on the others unless the provider is clustered.
- Hot, frequently changing data such as orders and stock churns it, and the hit rate stays low.

So for API-level caching I use Spring's cache abstraction over Redis at the service boundary: I cache the record a product page needs, with explicit keys, TTLs and evictions after commit, shared by every pod. Either way I measure the hit ratio.`,
    why: `The interviewer checks that you know what the second-level cache stores and where it goes stale. A 3 contrasts the first- and second-level caches; a 4 names good candidates, the concurrency strategies, query-cache invalidation, writes that bypass Hibernate and per-pod copies, and explains why a service-level Redis cache usually fits better. Trap: enabling it for orders to "make Hibernate faster".`,
    followUps: [
      {
        q: 'Why does the query cache often hurt more than it helps?',
        a: `It stores the ids a query returned and is invalidated whenever any row in the tables that query read changes. On tables with frequent writes, entries die almost at once, while every write pays the invalidation cost. It only pays off for queries over data that rarely changes.`,
      },
      {
        q: 'Why not put JPA entities into a Spring `@Cacheable` cache?',
        a: `A cached entity is detached the moment the method returns: its lazy associations throw \`LazyInitializationException\` later, a Caffeine cache hands every caller the same mutable object, and serialising it to Redis drags Hibernate proxies along. Cache an immutable record built inside the transaction instead.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'First- versus second-level cache is a standard Hibernate question-bank item; the trade-off against service-level caching is a senior follow-up',
    modules: ['m06', 'm07'],
  },
  {
    id: 'iq-data-25',
    cat: 'data',
    q: 'Why is Redis fast with a single thread, and what does that mean for the commands you send?',
    answer: `Redis keeps its data in memory and executes commands one at a time on a main thread, driven by an event loop over non-blocking sockets. There are no locks around data structures and no context switches between commands, so a \`GET\` or an \`INCR\` takes microseconds on the server and the network round trip usually dominates. Optional I/O threads can read sockets and write replies on large nodes, but command execution stays on that one thread, in Redis and in Valkey alike.

Two consequences shape how I use it. Every single command is atomic, which is why \`INCR\` makes a safe counter, \`SET key value NX PX 2000\` a safe lock acquisition, and a Lua script runs as one unit with nothing interleaved. And one slow command blocks every client: \`KEYS *\` over millions of keys, \`HGETALL\` on a huge hash, deleting a large set or a long script stalls the whole instance. So I use \`SCAN\` instead of \`KEYS\` and \`UNLINK\` for big deletes, keep values and scripts small, and check \`SLOWLOG GET\` when latency jumps.

On the client side, Lettuce, the default in Spring Data Redis, multiplexes commands from every thread over one connection, so 200 concurrent requests do not need 200 connections. Pipelining sends many commands without waiting for each reply, which saves round trips in bulk work. A pure cache is light on CPU, so one node goes far; when it does not, a cluster spreads the keys over 16,384 hash slots.`,
    why: `The interviewer checks that you understand the execution model and its operational consequences. A 3 says "it is in memory"; a 4 explains the single command thread, why it makes each command atomic, why one slow command hurts every client, and how pipelining and Lettuce's multiplexing fit in. Trap: running \`KEYS\` in production, or treating a pipeline as a transaction.`,
    followUps: [
      {
        q: 'Is a pipeline atomic?',
        a: `No. Pipelining only batches network round trips, and other clients' commands can run between yours. When a group of commands must run without interleaving, use \`MULTI\`/\`EXEC\` or a Lua script, and keep the script short, because every other client waits while it runs.`,
      },
      {
        q: 'Why does `UNLINK` exist next to `DEL`?',
        a: `\`DEL\` frees the memory of a large value on the main thread, which can block every client for a noticeable moment. \`UNLINK\` removes the key at once and frees the memory in a background thread. In Valkey 9.2, \`lazyfree-lazy-user-del\` defaults to \`yes\`, so \`DEL\` behaves the same way there.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A standard question in 2026 Redis and caching question banks, usually followed by questions on blocking commands',
    modules: ['m07'],
  },
  {
    id: 'iq-data-26',
    cat: 'data',
    q: 'How do you keep a Redis cache of product prices consistent with PostgreSQL?',
    answer: `First I agree a staleness budget with the product owner, because "consistent" has to mean a number: a product page may show a price up to five minutes old, checkout never uses the cache. That number becomes the TTL.

Then cache-aside: reads try Redis and, on a miss, load from PostgreSQL and store the entry with its TTL. Writes go to PostgreSQL, and after the commit I delete the key rather than update it: a delete is idempotent, and two concurrent writers cannot leave their values in the wrong order. "After the commit" matters, because an eviction inside the transaction lets a reader reload the old row and cache it again; \`transactionAware()\` on the Redis cache manager defers evictions until the commit.

Three gaps remain. A price also lives in search results and the home-screen offers, so the update evicts all of those caches together with \`@Caching\`, or the derived caches get short TTLs. A slow reader can still put an old value back after the delete, so for prices I store the row version with the entry and write it through a small Lua script only if it is newer. And writers that forget to evict, such as a bulk import, are covered by change data capture with Debezium, which evicts in commit order, or at worst by the TTL.

For a reported stale price, I check PostgreSQL first, then the key's value, TTL and version in Redis, and delete that one key, never \`FLUSHALL\` at peak.`,
    why: `The interviewer checks that you treat caching as a correctness problem with explicit bounds. A 3 describes cache-aside with an eviction on update; a 4 defines the staleness budget, evicts after commit, handles derived caches, the late-reader race and writers that bypass the code, and repairs narrowly. Trap: updating the cache inside the transaction, or curing staleness with \`FLUSHALL\`.`,
    followUps: [
      {
        q: 'Why not write-through, updating the cache in the same call as the database?',
        a: `The two writes are not atomic: if the cache write succeeds and the transaction then rolls back, the cache holds a price that never existed, and concurrent writers can reach the cache in a different order than the database. Write-through needs versioned writes to be safe, which is why delete-after-commit is my default.`,
      },
      {
        q: 'How does a two-level cache change the answer?',
        a: `Every pod's Caffeine L1 must drop the key too. After evicting Redis, the writer publishes the key on a pub/sub channel and each pod evicts its L1 copy. Pub/sub keeps nothing for a pod that is reconnecting, so the L1 TTL stays short, seconds, as the worst-case staleness.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Very often',
    freqNote: 'Cache-aside and invalidation open the caching sections of the 2026 backend and system design guides reviewed',
    modules: ['m07'],
  },
  {
    id: 'iq-data-27',
    cat: 'data',
    q: 'A hot product\'s cache entry expires during the IPL-final spike and the database falls over. What happened, and how do you prevent it?',
    answer: `That is a cache stampede: when a hot entry expires, every concurrent request misses at the same moment and runs the same expensive load. A 200 ms query that normally runs once every ten minutes suddenly runs hundreds of times in parallel, the connection pool drains and unrelated endpoints time out. A cold cache after a flush does the same across many keys.

Prevention works in layers:

1. **Coalesce misses per key.** One caller loads, the others wait for its result. Inside one JVM, \`@Cacheable(sync = true)\` on a Caffeine cache does this. Across pods, a short lock in Redis, \`SET lock:products:RR-SKU-0042 <token> NX PX 2000\`: the winner loads and writes the entry, the others poll the cache briefly and re-check it.
2. **Refresh before expiry.** Caffeine's \`refreshAfterWrite\` serves the current value while one thread reloads it in the background; probabilistic early refresh does the same across pods without locks.
3. **Spread expiry.** Jitter the TTL, for example 10 minutes plus 0 to 120 seconds, so entries written together do not expire together.
4. **Shield the hottest keys** with a per-pod L1 that lives a few seconds.

The trap I would point out: from Spring Data Redis 3.4, \`@Cacheable(sync = true)\` with the default cache writer does not coalesce at all, and the locking writer locks the whole cache name with one key. So I measure database loads with a test that sends 100 parallel requests to a cold key, rather than trusting the annotation.`,
    why: `The interviewer checks that you recognise the failure and know which mitigations work on your stack. A 3 names the stampede and suggests a lock; a 4 layers per-key coalescing, early refresh, jitter and L1 shielding, and knows that \`sync = true\` does not coalesce on Redis by default. Trap: a lock without a lease or an owner token, so one crashed pod blocks the key.`,
    followUps: [
      {
        q: 'What should waiting requests do if the lock holder crashes?',
        a: `The lock's \`PX\` lease expires by itself, after two seconds here, and the next caller takes over. Waiters poll with a bounded deadline, then load themselves or serve a stale copy, so a crashed holder costs a short delay rather than a hang. Release uses a compare-and-delete on the owner token.`,
      },
      {
        q: 'How do you warm the cache after a deploy without causing the stampede yourself?',
        a: `Warm only the hottest keys, gradually and with jittered TTLs, from a job with its own rate limit. Often no warm-up is needed at all, because Redis survives a rolling deploy of the pods. Never load the whole catalogue in one burst at peak.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Often',
    freqNote: 'Cache stampede, also called thundering herd, is a frequent caching and system design question in 2026 interview guides',
    modules: ['m07'],
  },
  {
    id: 'iq-data-28',
    cat: 'data',
    q: 'How do you choose a TTL for a cached entry, and why add jitter?',
    answer: `The TTL is a business decision first: it is the longest time a reader may see stale data on the day an eviction is missed. So I agree it per cache with the product owner. Product names and images can be an hour old, a product page price ten minutes, stock levels shown to customers fifteen seconds, and the price charged at checkout is never cached at all. A cached "not found" gets a short TTL, such as 30 seconds, so a newly listed product appears quickly while repeated lookups of a missing SKU still spare the database.

Then the technical checks. An entry must be reused often within its TTL, or the cache only adds a hop: if the hit ratio stays low, the TTL is too short or the data is not worth caching. In Redis, every write must carry its TTL, because a plain \`SET\` on an existing key removes it and the value then never expires. In Spring I set per-cache TTLs through a \`RedisCacheManagerBuilderCustomizer\`.

Jitter fixes synchronised expiry. Entries written together, after a deploy, a flush or a nightly warm-up, also expire together, and the database takes all those misses in the same second. Adding a random 0 to 120 seconds to a 10-minute TTL spreads the expiries over two minutes. Spring Data Redis's \`RedisCacheWriter.TtlFunction\` computes a TTL per entry, so the jitter is a few lines of code.`,
    why: `The interviewer checks that you tie TTLs to tolerated staleness and know the operational side. A 3 says "it depends on how often the data changes"; a 4 sets TTLs per cache from a staleness budget, gives "not found" a short TTL, watches the hit ratio, knows the \`SET\` trap and spreads expiry with jitter. Trap: one global TTL for every cache.`,
    followUps: [
      {
        q: 'Is a longer TTL always better for the hit ratio?',
        a: `Only up to the point where the data changes. Beyond the staleness budget, a long TTL serves wrong data until something evicts it, and it keeps rarely used entries in memory that hot ones could use. The eviction policy and the memory size matter as much as the TTL.`,
      },
      {
        q: 'How do you notice keys without a TTL in a cache instance?',
        a: `\`INFO keyspace\` shows \`keys\` and \`expires\` for each database, and in a pure cache the two numbers should match. Alert on the difference, then find the writer that forgot the TTL by sampling keys with \`SCAN\` and \`TTL\`, never with \`KEYS\`.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'TTL choice comes up in most caching discussions; jitter and synchronised expiry are a common follow-up in system design rounds',
    modules: ['m07'],
  },
  {
    id: 'iq-data-29',
    cat: 'data',
    q: 'Which Redis eviction policy and persistence mode do you choose for a cache, and which for sessions or idempotency keys?',
    answer: `I run two instances, because the two kinds of data want opposite settings.

The cache instance holds disposable copies, so it must never refuse a write and may lose everything. I set \`maxmemory\` to about 70 to 80 per cent of the container's memory, leaving headroom for forks and replication buffers, and an \`allkeys\` policy. The defaults, \`maxmemory 0\` and \`noeviction\`, end on a growing cache with \`OOM command not allowed\` errors. \`allkeys-lru\` is the sensible default; \`allkeys-lfu\` protects a stable hot set better, such as the products on the Diwali home screen, because one scan over cold keys does not push them out. The \`volatile-*\` policies evict only keys with a TTL, so with TTL-less keys they behave like \`noeviction\`. Redis 8.6 added least-recently-modified policies; Valkey 9.2 offers the classic eight. Persistence can stay off: a restart means a cold cache, which the stampede protection must survive.

The state instance holds sessions, rate-limit buckets and idempotency keys, which must not vanish. It runs \`noeviction\`, so a full instance fails loudly instead of silently dropping a session, with AOF and \`appendfsync everysec\`, which loses at most about a second of writes, plus a replica. Replication is asynchronous, though, so a failover can still lose the latest writes; that is why the authoritative idempotency record stays in PostgreSQL and Redis is the fast guard in front of it.

Either way I watch \`used_memory\`, \`evicted_keys\` and the hit ratio from \`keyspace_hits\` and \`keyspace_misses\`.`,
    why: `The interviewer checks that you choose settings from the data's value rather than one default for everything. A 3 lists the policies and RDB against AOF; a 4 separates disposable from authoritative data, explains why \`volatile-*\` without TTLs equals \`noeviction\`, leaves fork headroom, and knows what a failover can lose. Trap: sessions on an \`allkeys-lru\` cache instance.`,
    followUps: [
      {
        q: 'RDB or AOF?',
        a: `RDB writes compact point-in-time snapshots from a forked child, good for backups and fast restarts, but loses everything since the last snapshot. AOF logs every write and, with \`everysec\`, loses about a second at most. A store that must keep data often runs both; a pure cache often runs neither.`,
      },
      {
        q: 'Why does `maxmemory` need headroom below the container limit?',
        a: `\`BGSAVE\` and AOF rewrites fork the process, and pages changed during the fork are copied, so memory can briefly grow well beyond the dataset. Replication and AOF buffers are not counted against \`maxmemory\` either. Without headroom, the kernel's OOM killer ends the server instead of Redis evicting keys.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Eviction policies and RDB versus AOF are standard Redis interview questions in 2026 question banks',
    modules: ['m07'],
  },
  {
    id: 'iq-data-30',
    cat: 'data',
    q: 'How do you build a distributed lock with Redis, and why does it need fencing tokens?',
    answer: `Acquiring is one command: \`SET lock:price-sync:RR-SKU-0042 <owner-token> NX PX 3000\`. \`NX\` gives one owner, \`PX\` a lease that ends by itself if the owner dies, and the random owner token proves who holds it. It must be one command; \`SETNX\` followed by \`EXPIRE\` leaves a lock without expiry if the client dies in between. Release is a compare-and-delete, a short Lua script, \`DELIFEQ\` on Valkey 9.0 or later, or \`DELEX ... IFEQ\` on Redis 8.4, because a plain \`DEL\` can delete the next holder's lock.

The lease is also the weakness. A holder that pauses longer than the lease, through a stop-the-world GC, a slow network or a suspended VM, loses the lock without knowing it, and two workers then both believe they hold it. Redlock, which takes the lock on a majority of independent masters, survives a node failure but not that pause, as Martin Kleppmann's analysis shows.

So the lock protects efficiency, and fencing protects data. Every acquisition also takes a number from \`INCR fence:price-sync:RR-SKU-0042\`, every write carries it, and the store rejects anything older than what it has seen:

\`\`\`sql
update store_price set price = :price, fencing_token = :token
 where store = 'PNQ-BANER' and sku = :sku and fencing_token < :token
\`\`\`

A worker that wakes up after its lease expired and tries to write the expired Diwali price with token 1, after another worker wrote with token 2, changes 0 rows. Where the data lives in PostgreSQL, a row lock or a unique constraint often removes the need for a Redis lock altogether.`,
    why: `The interviewer checks whether you know what a lease-based lock can and cannot guarantee. A 3 uses \`SET NX\` with an expiry; a 4 makes acquisition atomic, releases with compare-and-delete, explains the paused-holder problem, and fences writes where the data lives. Trap: trusting a Redis lock alone to protect money or stock from concurrent writers.`,
    followUps: [
      {
        q: 'When is a Redis lock without fencing acceptable?',
        a: `When a duplicate run only wastes work, for example making sure only one pod runs the nightly price sync, and the job is safe to run twice anyway. As soon as two holders could write conflicting data, the write itself needs a fencing token, a version check or a database lock.`,
      },
      {
        q: 'How long should the lease be?',
        a: `Longer than the work normally takes, with a margin for GC pauses, but short enough that a crashed holder does not stall others for long. For long jobs, renew the lease periodically with a compare-and-set on the owner token, and stop working when a renewal fails.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Redis locks and their failure modes come up in senior backend and system design rounds; 2026 Redis question banks stress that one SET NX is not enough',
    modules: ['m07', 'm05'],
  },
];

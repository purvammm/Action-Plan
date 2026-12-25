// M5 · Relational data: PostgreSQL, JDBC and migrations
// Each lesson lives in its own file (m05-l5-1.mjs ... m05-l5-4.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l5_1 from './m05-l5-1.mjs';
import l5_2 from './m05-l5-2.mjs';
import l5_3 from './m05-l5-3.mjs';
import l5_4 from './m05-l5-4.mjs';

const quiz = [
  {
    id: 'm05-q01',
    type: 'single',
    prompt: 'Of 200,000 orders, only 200 are `PLACED`. The Baner packing screen runs `where store_code = \'PNQ-BANER\' and status = \'PLACED\' order by placed_at limit 10` all evening. Which index fits best?',
    options: [
      { text: '`create index on customer_order (store_code, placed_at) where status = \'PLACED\'`', correct: true, why: 'A partial index holds only the open orders: 16 kB in the lesson 5.1 run, and the query read 3 pages with no sort.' },
      { text: '`create index on customer_order (status)`', correct: false, why: 'It finds the open orders, but the plan still has to filter by store and sort by time, and the index covers all 200,000 rows.' },
      { text: '`create index on customer_order (placed_at, store_code, status)`', correct: false, why: 'Leading with the range and sort column means PostgreSQL walks the whole time range and filters as it goes; equality columns belong first.' },
      { text: 'No index: 200,000 rows is a small table.', correct: false, why: 'The sequential scan in lesson 5.1 read 2,598 pages for a 20-row answer; at the Diwali peak that runs thousands of times a minute.' },
    ],
  },
  {
    id: 'm05-q02',
    type: 'multi',
    prompt: 'Which results did the lesson 5.1 `types.sql` run on PostgreSQL 19 record? Select all that apply.',
    options: [
      { text: '`2.355::numeric(12,2)` was stored as 2.36.', correct: true, why: 'PostgreSQL rounds half away from zero. Java\'s `HALF_EVEN` also gives 2.36 here, but 2.34 for 2.345, where PostgreSQL stored 2.35, so round in Java before writing.' },
      { text: 'The same `timestamptz` value printed as 20:00 in IST and 14:30 in UTC.', correct: true, why: 'One instant, displayed in the session\'s `TimeZone`.' },
      { text: 'Casting `\'2027-10-25 20:00:00+05:30\'` to `timestamp` kept the offset.', correct: false, why: 'The offset was silently dropped: `timestamp` has no zone, which is why instants belong in `timestamptz`.' },
      { text: 'In `jsonb`, the last of two duplicate keys won.', correct: true, why: '`jsonb` stores parsed JSON, so `{"pack_ml": 500, ..., "pack_ml": 1000}` kept 1000 and lost the key order.' },
      { text: 'Random version 4 UUID keys produced a smaller primary-key index than `uuidv7()` keys.', correct: false, why: 'The other way round: about 4,472 kB for random keys against 3,104 kB for time-ordered keys, which append to the rightmost page.' },
    ],
  },
  {
    id: 'm05-q03',
    type: 'short',
    prompt: 'Since which PostgreSQL major version does `EXPLAIN ANALYZE` report buffer counts without asking for `BUFFERS`? Type the version number.',
    accept: ['18', 'PostgreSQL 18', '/^(postgres(ql)?\\s*)?18$/i'],
    answer: 'PostgreSQL 18; the same release prints average row counts such as `rows=20.00` and reports `Index Searches`.',
    why: 'Buffer counts are the stable measure of work, so making them the default nudges everyone to compare pages rather than milliseconds. Writing `BUFFERS` explicitly still works and keeps commands portable to older servers.',
  },
  {
    id: 'm05-q04',
    type: 'single',
    prompt: 'In the lesson 5.1 run, why did page 2,001 of the Baner order list take 32 ms with `OFFSET 40000 LIMIT 20` but 0.06 ms with a keyset condition?',
    options: [
      { text: 'The offset query had to read and sort all 50,000 Baner orders and throw away the first 40,000; the keyset query sought straight past the bookmark in the index and read 20.', correct: true, why: 'The plan shows a bitmap scan of 50,000 rows and an external merge sort spilling 2,456 kB, against `Index Scan Backward` with `ROW(placed_at, id) < ROW(...)` and 5 pages.' },
      { text: 'The keyset query was served from the query cache.', correct: false, why: 'PostgreSQL has no result cache for queries; both ran in full.' },
      { text: 'OFFSET disables all indexes.', correct: false, why: 'OFFSET can use an index; it still has to walk every skipped entry, which is the cost.' },
      { text: 'The keyset query returned different, fewer rows.', correct: false, why: 'The last query of the run proves both returned the same 20 orders.' },
    ],
  },
  {
    id: 'm05-q05',
    type: 'single',
    prompt: 'With pgjdbc 42.7.15 defaults, the same `PreparedStatement` runs six times on one connection. When does PostgreSQL first hold a named server-side prepared statement for it?',
    options: [
      { text: 'From the 5th execution, because `prepareThreshold` defaults to 5', correct: true, why: 'The lesson 5.2 run shows `no named statement` for executions 1 to 4 and `S_1` from execution 5.' },
      { text: 'From the 1st execution', correct: false, why: 'Until the threshold the driver uses unnamed statements, which are parsed each time.' },
      { text: 'Never: JDBC always sends the full SQL text', correct: false, why: 'pgjdbc uses the extended protocol and switches to named statements once a statement is reused.' },
      { text: 'Only if the application calls `prepare` in SQL', correct: false, why: 'SQL-level `PREPARE` also exists, but the driver does this at the protocol level by itself.' },
    ],
  },
  {
    id: 'm05-q06',
    type: 'match',
    prompt: 'Match each setting to the message it produced in the recorded runs.',
    pairs: [
      { left: '`spring.datasource.hikari.connection-timeout`', right: 'Connection is not available, request timed out after 1000ms' },
      { left: '`spring.datasource.hikari.leak-detection-threshold`', right: 'Connection leak detection triggered ..., stack trace follows' },
      { left: '`JdbcClient ... withQueryTimeout(1)`', right: 'ERROR: canceling statement due to user request' },
      { left: '`set local statement_timeout = \'500ms\'`', right: 'ERROR: canceling statement due to statement timeout' },
      { left: '`lock_timeout = 1s` on a migration', right: 'ERROR: canceling statement due to lock timeout' },
    ],
    why: 'Each limit protects a different resource: pool slots, a borrowed connection, one statement from the client side, one statement on the server, and the wait for a lock. Recognising the message tells you which limit fired and where to look.',
  },
  {
    id: 'm05-q07',
    type: 'multi',
    prompt: 'Which statements about `@JdbcTest` and `@Sql` in Boot 4.2 are true? Select all that apply.',
    options: [
      { text: 'Each test runs in a transaction that is rolled back, together with the `@Sql` fixture.', correct: true, why: 'The recorded log shows "Began transaction", "Executing SQL script" and "Rolled back transaction" for every test.' },
      { text: '`@AutoConfigureTestDatabase` defaults to `replace = NON_TEST`, which keeps a Testcontainers `@ServiceConnection` database.', correct: true, why: 'With an externally configured database, as in CI, you set `replace = NONE` instead.' },
      { text: 'A method-level `@Sql` adds to the class-level script by default.', correct: false, why: 'It replaces it unless the class has `@SqlMergeMode(MergeMode.MERGE)`, as the recorded test does.' },
      { text: 'H2 in PostgreSQL mode is an equivalent test database.', correct: false, why: 'Constraints, `jsonb`, locking behaviour and SQLSTATEs differ; test against PostgreSQL 19.' },
    ],
  },
  {
    id: 'm05-q08',
    type: 'order',
    prompt: 'Put the steps of one `catalogue-service` start-up with Flyway in the order they happen.',
    items: [
      'Flyway warns that PostgreSQL 19.0 is newer than the latest version it has verified',
      'Validate the checksums of applied migrations against the files',
      'Apply pending versioned migrations, lowest version first',
      'Re-apply repeatable migrations whose checksum changed',
      'Finish starting the application context',
    ],
    why: 'The recorded logs show the database warning, then `DbValidate`, then `DbMigrate` for versions before the repeatable `available stock`. Flyway runs inside the `flywayInitializer` bean, so a failure at any step stops the start-up before the service takes traffic.',
  },
  {
    id: 'm05-q09',
    type: 'single',
    prompt: 'In release 3 of the Flyway run, V3 applied and then the repeatable view failed with "cannot change name of view column". What state was the database in afterwards?',
    options: [
      { text: 'At version 3 with the old view; the failed script left no trace, and the service did not start.', correct: true, why: 'Each migration is its own transaction, and PostgreSQL DDL is transactional, so only V3 stayed. The corrected repeatable applied on the next start.' },
      { text: 'At version 2: Flyway rolled back the whole release.', correct: false, why: 'That needs `spring.flyway.group=true`; by default each script commits on its own.' },
      { text: 'At version 3 with a half-created view.', correct: false, why: 'The view statement failed inside its transaction and was rolled back completely.' },
      { text: 'Locked until someone runs `flyway repair`.', correct: false, why: 'Repair is for failed non-transactional migrations and checksum realignment; this failure recorded nothing.' },
    ],
  },
  {
    id: 'm05-q10',
    type: 'single',
    prompt: 'In the lock-queue run, the checkout\'s one-row price lookup waited 6 seconds, although no transaction had locked that row. Why?',
    options: [
      { text: 'It queued behind the migration\'s pending `ACCESS EXCLUSIVE` request, which was waiting for an analyst\'s idle transaction.', correct: true, why: 'Lock requests on a table are granted in order; `pg_blocking_pids` showed checkout blocked by the migration, and the migration blocked by the analyst.' },
      { text: 'The analyst\'s `SELECT` held a row lock on `RR-SKU-0042`.', correct: false, why: 'A plain `SELECT` takes only `ACCESS SHARE` on the table and no row locks; it does not block other readers.' },
      { text: 'PostgreSQL blocks all reads while any `ALTER TABLE` is running.', correct: false, why: 'The `ALTER` had not even started; it was waiting. With `lock_timeout = 1s` it gave up after a second, and the checkout waited 1.0 s.' },
      { text: 'The connection pool was exhausted.', correct: false, why: 'The checkout session was connected and running; `pg_stat_activity` showed it waiting on a `Lock`.' },
    ],
  },
  {
    id: 'm05-q11',
    type: 'match',
    prompt: 'Match each recorded two-session scenario to its outcome.',
    pairs: [
      { left: 'READ COMMITTED, read in Java, write the computed value', right: 'Two reservations confirmed for one pack' },
      { left: 'REPEATABLE READ, the same steps', right: 'B fails with 40001, due to concurrent update' },
      { left: 'READ COMMITTED, one conditional UPDATE', right: 'B waits, then updates 0 rows' },
      { left: 'REPEATABLE READ, both riders go on break', right: 'Both commit and no rider is left on shift' },
      { left: 'SERIALIZABLE, both riders go on break', right: 'B fails at commit with 40001 and its retry refuses' },
    ],
    why: 'A lost update involves one row, so a row conflict, a conditional update or repeatable read catches it. Write skew involves different rows, so only serializable isolation or a lock on a shared row catches it, and serializable needs a retry.',
  },
  {
    id: 'm05-q12',
    type: 'single',
    prompt: 'A `@Transactional(isolation = Isolation.SERIALIZABLE)` method using `JdbcClient` fails at commit with SQLSTATE 40001 on Boot 4.2.1. Which exception did the recorded run receive?',
    options: [
      { text: '`CannotAcquireLockException`, a `PessimisticLockingFailureException`', correct: true, why: 'Spring\'s default SQLSTATE translation maps 40001 to it, with the message "JDBC commit; ERROR: could not serialize access ...". Retry on `PessimisticLockingFailureException`.' },
      { text: '`CannotSerializeTransactionException`', correct: false, why: 'With Spring JDBC, that deprecated class appears only if you add your own `sql-error-codes.xml` to the root of the classpath, which switches on the older error-code translator.' },
      { text: '`OptimisticLockingFailureException`', correct: false, why: 'That comes from a versioned update that matched no row (lesson 6.6), not from the database\'s serialisation check.' },
      { text: '`UnexpectedRollbackException`', correct: false, why: 'That reports a commit attempt on a transaction already marked rollback-only (lesson 6.5).' },
    ],
  },
  {
    id: 'm05-q13',
    type: 'multi',
    prompt: 'Two packers claim pick tasks from the same table. Which statements match the recorded run? Select all that apply.',
    options: [
      { text: 'With `for update skip locked`, they got tasks `[1, 2]` and `[3, 4]` without waiting.', correct: true, why: 'Each skipped the rows the other had locked.' },
      { text: 'With plain `for update`, the second packer waited for the first packer\'s whole transaction.', correct: true, why: '`pg_stat_activity` showed `Lock:transactionid` until the first packer committed.' },
      { text: 'With `for update nowait`, the second packer got SQLSTATE 55P03 at once.', correct: true, why: '"could not obtain lock on row in relation pick_task"; with plain Spring JDBC this surfaces as an uncategorised exception, so handle it explicitly.' },
      { text: '`skip locked` is a good choice for the daily stock report.', correct: false, why: 'A report must see every row; skipping locked rows silently leaves out busy ones.' },
    ],
  },
  {
    id: 'm05-q14',
    type: 'short',
    prompt: 'Two orders lock `RR-SKU-0042` and `RR-SKU-0107` in opposite orders. Which SQLSTATE does PostgreSQL return to the transaction it chooses as the victim?',
    accept: ['40P01', '/^(sqlstate\\s*)?40p01$/i'],
    answer: '40P01, `deadlock_detected`, after `deadlock_timeout` (1 s by default).',
    why: 'The victim is rolled back so the other transaction can finish. Lock rows in a consistent order, such as sorted SKUs, to avoid the cycle, and treat 40P01 as retryable.',
  },
];

export default {
  id: 'm05',
  num: 5,
  phase: 3,
  title: 'Relational data: PostgreSQL, JDBC and migrations',
  intro:
    'Every Rasoi Rush service keeps its truth in PostgreSQL, and the Diwali sale showed how much rests on it: at 8 p.m. the last packs of toned milk at Baner were promised to two buyers at once. This module grounds data access in the SQL you already know, so that JPA in module 6 reads as generated SQL. On PostgreSQL 19 you will choose column types and indexes and read `EXPLAIN`, use JDBC and `JdbcClient` safely behind a pool sized from evidence, change live tables with Flyway without downtime, and reproduce lost updates, write skew and deadlocks with two real sessions before fixing them. The lab *inventory-service under row locks* then proves that 200 concurrent reservations never oversell.',
  objectives: [
    'Choose PostgreSQL types, constraints and indexes for Java values, and prove an index works with `EXPLAIN (ANALYZE, BUFFERS)`.',
    'Paginate large tables with keyset queries and find the costliest statements with `pg_stat_statements`.',
    'Write injection-safe JDBC and `JdbcClient` code with records and batches, tested with `@JdbcTest` and `@Sql`.',
    'Size and time out a HikariCP pool from Little\'s law, and read its leak and timeout messages.',
    'Evolve a live schema with Flyway: versioned and repeatable scripts, expand and contract, batched backfills and lock timeouts.',
    'Explain MVCC and the isolation levels, and fix lost updates, write skew and deadlocks with conditional updates, row locks or `SERIALIZABLE` with retries.',
  ],
  lessons: [l5_1, l5_2, l5_3, l5_4],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m05',
    title: 'Review: PostgreSQL, JDBC and migrations',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m03', 'm04', 'm05'],
        count: 12,
        body: 'Twelve questions mixed from Boot internals, REST APIs and this module. Commit to each answer before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M5 lesson with your lowest score and repair it from its recorded output, not from memory. For 5.1, cover the plans in the EXPLAIN run and predict each node and its buffer count, then check. For 5.2, read the three HikariCP messages aloud and say which setting produced each and what you would change. For 5.3, explain why the checkout waited six seconds in the lock-queue run and write the two lines that prevent it. For 5.4, replay the lost update and write skew in the isolation simulator at every level and say the outcome before each run. Finish by redoing that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'During the Diwali sale, `inventory-service` confirmed 23 reservations for the last 20 packs of `RR-SKU-0042` at Baner, and HikariCP logged "Connection is not available" at the 8 p.m. peak. Explain what went wrong in the database and in the pool, how you fix both, and how you prove the fixes.',
      points: [
        'Name the anomaly: a read-modify-write at `READ COMMITTED` is a lost update; both buyers read the same stock and wrote a computed value.',
        'Give two fixes with trade-offs: one conditional `UPDATE ... where on_hand - reserved >= :qty`, or `SELECT ... FOR UPDATE` in a short transaction with a lock timeout; mention `SERIALIZABLE` with retries for rules across rows.',
        'Keep the database as the last guard: a `check (reserved between 0 and on_hand)` constraint turns an oversell into an error.',
        'Explain the pool message from its numbers: every connection active, threads waiting; find the hold time (slow SQL, a remote call inside the transaction, leaks) before resizing.',
        'Size with requests per second × hold time and keep instances × pool size under `max_connections`; add statement, lock and idle-in-transaction timeouts.',
        'Prove it: a concurrency test with 200 virtual threads that never oversells across ten runs and fails without the fix, plus pool metrics and lock waits watched at the next peak.',
      ],
      model:
        'Twenty-three confirmations for twenty packs is a lost update. The reservation code read the stock row, checked availability in Java and wrote back the computed `reserved` value, all at the default `READ COMMITTED` level. Two buyers read the same value, the second one waited for the first one\'s row lock, and then wrote its own stale result. I would make the database decide: a single `update stock set reserved = reserved + :qty where store_code = ? and sku = ? and on_hand - reserved >= :qty`, treating zero rows as sold out. At read committed the waiting buyer re-checks that condition against the committed row, so it cannot oversell. If the decision needs Java logic, I would lock the row with `select ... for update` in a short transaction with a lock timeout, and for rules that span rows I would use `SERIALIZABLE` with a retry around the whole transaction. A check constraint keeping `reserved` between 0 and `on_hand` stays as the last guard. The pool message usually says every connection is active with many threads waiting, so I look at what holds connections: slow statements in `pg_stat_statements`, transactions that call PaySetu or another service, or leaks, which leak detection pins to a line. I fix the hold time first, then size the pool from requests per second times hold time, keeping the total across instances below `max_connections`, with statement and idle-in-transaction timeouts. To prove both, I keep a test that fires 200 concurrent reservations on virtual threads and asserts no oversell across ten runs, and that fails against the old code, and I watch pool pending counts and lock waits at the next sale.',
    },
  },
  summary: `PostgreSQL is where correctness is decided, so let it do the work: exact types, constraints, indexes that match the queries, and short transactions that lock only what they must.

- **Types and indexes (5.1):** \`numeric(12,2)\` or \`bigint\` paise, \`timestamptz\`, \`uuidv7()\`, \`jsonb\` for optional attributes. Order composite indexes equality first, then sort; use partial and covering indexes where they fit. Read \`EXPLAIN (ANALYZE, BUFFERS)\` by pages, and page big tables by keyset.
- **JDBC and pools (5.2):** placeholders bind values, never identifiers; \`JdbcClient\` maps rows to records and batches with \`.batch()\`; HikariCP has 10 connections and a 30-second wait by default, so size it from hold time and \`max_connections\`, with timeouts at every layer.
- **Migrations (5.3):** Flyway applies \`V\` scripts once and \`R\` scripts on change, and refuses edited ones. Expand, backfill in batches, validate a \`NOT VALID\` check, contract later. Every \`ALTER\` gets a \`lock_timeout\`; \`CREATE INDEX CONCURRENTLY\` gets its own script and \`transactional-lock=false\`.
- **Isolation and locks (5.4):** MVCC snapshots; \`READ COMMITTED\` by default allows lost updates and write skew; 40001 and 40P01 mean "retry the whole transaction".

| Situation | Choose |
|---|---|
| Decrement stock if enough is left | one conditional \`UPDATE\` |
| Decide in Java about one row | \`SELECT ... FOR UPDATE\`, short transaction, lock timeout |
| A rule across several rows | \`SERIALIZABLE\` with \`@Retryable\`, or lock a parent row |
| Workers sharing a job table | \`FOR UPDATE SKIP LOCKED\` |
| Deep pages on a big table | keyset condition plus a matching index |
| Make a big column \`NOT NULL\` | \`NOT VALID\` check, \`VALIDATE\`, then \`SET NOT NULL\` |

#### Top traps

1. Read-modify-write in Java at \`READ COMMITTED\` oversells.
2. \`REPEATABLE READ\` stops lost updates but not write skew, and both stricter levels need retries.
3. \`order by ?\` sorts by a constant; identifiers need an allow-list.
4. Raising the pool size instead of shortening the time connections are held.
5. Editing an applied migration, or running \`repair\` to silence the error.
6. An \`ALTER TABLE\` without \`lock_timeout\` queues every query on the table behind it.
7. Flyway's default lock deadlocks with \`CREATE INDEX CONCURRENTLY\`.`,
  cheatsheets: [
    {
      id: 'cs-isolation',
      title: 'Isolation levels and psql',
      intro: 'PostgreSQL 19 isolation levels and their anomalies, the fix for each problem, the locks that common commands take, how Spring Boot 4.2 reports database errors, and the psql commands used throughout module 5.',
      sections: [
        {
          title: 'Isolation levels in PostgreSQL',
          md: `| Level | Snapshot | Can still happen | On a conflict |
|---|---|---|---|
| \`READ UNCOMMITTED\` | same as \`READ COMMITTED\` | as below | as below |
| \`READ COMMITTED\` (default) | one per statement | non-repeatable reads, phantoms, lost updates, write skew | waits, then re-checks \`WHERE\` on the new version |
| \`REPEATABLE READ\` | one per transaction | write skew | 40001 "due to concurrent update" |
| \`SERIALIZABLE\` | one per transaction, plus SSI | none | 40001 "due to read/write dependencies among transactions" |

- SQL: \`begin isolation level repeatable read;\`, \`show transaction_isolation;\`, \`set default_transaction_isolation = 'read committed';\`
- JDBC: \`connection.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE)\`
- Spring: \`@Transactional(isolation = Isolation.SERIALIZABLE)\` with \`@Retryable(includes = PessimisticLockingFailureException.class)\` and \`@EnableResilientMethods\`
- Reports: \`begin isolation level serializable read only deferrable;\` waits for a safe snapshot, then never fails`,
        },
        {
          title: 'Problem and fix',
          md: `| Problem | Example | Fix |
|---|---|---|
| Lost update | two buyers write a computed \`reserved\` | \`update ... set reserved = reserved + :q where ... and on_hand - reserved >= :q\` |
| Decision in Java | check limits, then reserve | \`select ... for update\`, then update, in one short transaction |
| Write skew | both riders go on break | \`SERIALIZABLE\` and retry, or \`select ... from store where code = ? for update\` first |
| Job queue | packers claim pick tasks | \`select ... order by id limit 5 for update skip locked\` |
| Deadlock | rows locked in opposite order | lock in sorted key order; retry 40P01 |
| Edits by people | two packers edit one order | \`@Version\` and 409 (lesson 6.6) |`,
        },
        {
          title: 'Locks taken by common commands',
          md: `| Command | Table lock | Blocks |
|---|---|---|
| \`SELECT\` | \`ACCESS SHARE\` | only \`ACCESS EXCLUSIVE\` |
| \`INSERT\`, \`UPDATE\`, \`DELETE\` | \`ROW EXCLUSIVE\` | \`SHARE\` and stronger, for example \`CREATE INDEX\` |
| \`CREATE INDEX CONCURRENTLY\`, \`VALIDATE CONSTRAINT\`, \`VACUUM\`, \`ANALYZE\` | \`SHARE UPDATE EXCLUSIVE\` | other schema changes, not reads or writes |
| \`CREATE INDEX\` | \`SHARE\` | writes |
| most \`ALTER TABLE\`, \`DROP\`, \`TRUNCATE\`, \`VACUUM FULL\` | \`ACCESS EXCLUSIVE\` | everything, including \`SELECT\` |

Row locks: \`FOR UPDATE\` > \`FOR NO KEY UPDATE\` (taken by \`UPDATE\`) > \`FOR SHARE\` > \`FOR KEY SHARE\` (taken by foreign-key checks). Add \`NOWAIT\` (fail with 55P03) or \`SKIP LOCKED\`. Limit waits with \`set local lock_timeout = '2s';\`.`,
        },
        {
          title: 'SQLSTATE to Spring exception (Boot 4.2, JDBC)',
          md: `| SQLSTATE | Meaning | Spring exception |
|---|---|---|
| 23505 | unique violation | \`DuplicateKeyException\` |
| 23502, 23503, 23514 | not null, foreign key, check | \`DataIntegrityViolationException\` |
| 40001 | serialisation failure | \`CannotAcquireLockException\` (retry the transaction) |
| 40P01 | deadlock detected | \`PessimisticLockingFailureException\` (retry the transaction) |
| 55P03 | lock not available (\`NOWAIT\`, \`lock_timeout\`) | \`UncategorizedSQLException\` with plain JDBC |
| 57014 | statement cancelled or timed out | \`QueryTimeoutException\` |
| 25P02 | statement in an aborted transaction | \`UncategorizedSQLException\`: roll back first |
| none | no pooled connection in time | \`CannotGetJdbcConnectionException\` |`,
        },
        {
          title: 'psql essentials',
          md: `\`\`\`terminal
$ psql -X -q -v ON_ERROR_STOP=1 -f migration.sql
$ docker exec -it rasoi-pg psql -U rasoi -d rasoi
\`\`\`

| Command | Does |
|---|---|
| \`\\conninfo\` | which server, database and user you are on |
| \`\\d+ stock\`, \`\\di+\` | table definition; indexes with sizes |
| \`\\x auto\`, \`\\timing on\` | wide rows vertically; time every statement |
| \`\\watch 2\` | rerun the last query every 2 seconds |
| \`select ... \\gset\` | store result columns in psql variables, used as \`:name\` |
| \`\\echo :LAST_ERROR_SQLSTATE\` | the SQLSTATE of the last error |
| \`explain (analyze, buffers) ...\` | run and show the plan with pages touched |`,
        },
        {
          title: 'Who is blocking whom',
          md: `\`\`\`sql
select a.pid, a.application_name, a.state, a.wait_event_type, a.wait_event,
       pg_blocking_pids(a.pid) as blocked_by, now() - a.xact_start as in_transaction_for,
       left(a.query, 60) as query
from pg_stat_activity a
where a.datname = current_database() and a.pid <> pg_backend_pid()
order by a.xact_start;

select pg_cancel_backend(:pid);     -- cancel the statement, keep the session
select pg_terminate_backend(:pid);  -- end the session and roll back its transaction
\`\`\`

Settings that prevent pile-ups: \`lock_timeout\`, \`statement_timeout\`, \`idle_in_transaction_session_timeout\`; \`log_lock_waits\` (on by default) logs waits longer than \`deadlock_timeout\` (1 s).`,
        },
      ],
    },
  ],
  refs: [
    { title: 'PostgreSQL documentation: concurrency control', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
    { title: 'PostgreSQL documentation: using EXPLAIN', url: 'https://www.postgresql.org/docs/current/using-explain.html' },
    { title: 'Spring Framework reference: data access with JDBC', url: 'https://docs.spring.io/spring-framework/reference/data-access/jdbc.html' },
    { title: 'Spring Boot reference: SQL databases', url: 'https://docs.spring.io/spring-boot/reference/data/sql.html' },
    { title: 'Flyway documentation: migrations', url: 'https://documentation.red-gate.com/flyway/flyway-concepts/migrations' },
  ],
};

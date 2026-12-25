// Lesson 5.4 · Transactions, isolation and locks
export default {
  id: 'l5-4',
  num: '5.4',
  title: 'Transactions, isolation and locks',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l5-2', 'l1-6'],
  widget: 'isolation-lab',
  simple:
    'A transaction groups statements so that they all happen or none do. When two transactions run at the same time, the isolation level decides what each can see of the other, and the default lets two buyers both take the last pack of milk. A single conditional update, a row lock, or the strictest isolation level with a retry prevents that, each at a different cost.',
  analogy: {
    text:
      'Two packers at the Baner dark store read the shelf card for toned milk, both see "1 left", and both promise it to a customer: a lost update. A row lock is a packer turning the card face down while he walks to the shelf, so the next packer waits for him. Serializable isolation is a supervisor who lets everyone work freely, then refuses any shift that could not have happened one packer at a time, and sends one packer back to redo his job. `SKIP LOCKED` is the pick-list board, where each packer takes the next card nobody is holding.',
    limit:
      'A supervisor checks at the end of the shift. PostgreSQL detects the conflict while the transactions run and fails one with SQLSTATE 40001, which helps only if your code retries the whole transaction.',
  },
  how: `#### MVCC: every transaction reads a snapshot

PostgreSQL never overwrites a row in place. An \`UPDATE\` writes a new row version and stamps the old one with \`xmax\`, the updating transaction's id; every version carries \`xmin\`, the transaction that created it. A snapshot is the set of transactions whose work a statement may see. In the recorded \`Snapshots.java\`, transaction A (repeatable read) read \`on_hand=20\` at \`ctid=(0,1)\`; B updated it to 19, which wrote a new version at \`(0,2)\` with \`xmin=B\`; A still read the old version. The table page held both: item 1 ended by B, item 2 created by B. After A committed, \`VACUUM\` turned item 1 into a redirect to item 2. So readers never block writers and writers never block readers; only two writers of the same row wait for each other. The price is dead versions until vacuum removes them, and a long transaction keeps them alive.

#### Isolation levels in PostgreSQL

| Level | Snapshot | Prevents | Allows | On a conflict |
|---|---|---|---|---|
| \`READ COMMITTED\` (default) | new one per statement | dirty reads | non-repeatable reads, phantoms, lost updates, write skew | waits, then re-checks the \`WHERE\` clause on the new version |
| \`REPEATABLE READ\` | one per transaction | also non-repeatable reads and phantoms | write skew | 40001 "could not serialize access due to concurrent update" |
| \`SERIALIZABLE\` | one per transaction, plus dependency tracking | all of them | nothing | 40001 "... due to read/write dependencies among transactions" |

PostgreSQL accepts \`READ UNCOMMITTED\` but runs it as \`READ COMMITTED\`: in the run, a transaction that asked for it still read the committed 19, not B's uncommitted 0. At \`READ COMMITTED\` the same count of open Baner orders returned 3, then 4 after B's insert; at \`REPEATABLE READ\` it returned 4 both times. In Spring you choose the level with \`@Transactional(isolation = Isolation.REPEATABLE_READ)\`; in JDBC with \`setTransactionIsolation\`.

#### The lost update: the Diwali oversell

{{diagram:l5-4-lost-update}}

\`LostUpdate.java\` runs one interleaving four ways with one pack left. At \`READ COMMITTED\`, both buyers read \`reserved = 0\`, A wrote 1 and committed, and B, which had been waiting for A's row lock (\`Lock:transactionid\`), wrote 1 as well: two reservations confirmed for one pack. The fixes, from the run:

- \`REPEATABLE READ\`: B's update failed with 40001, because the row had changed since B's snapshot; B must retry.
- One atomic statement, \`update stock set reserved = reserved + 1 where ... and on_hand - reserved >= 1\`: B waited, PostgreSQL re-checked the \`WHERE\` clause against A's committed version, and B updated 0 rows. This is the cheapest fix and works at the default level.
- \`select ... for update\`, then decide in Java: B waited, then read 0 available. Use it when the decision needs Java logic or several statements.

#### Write skew: each transaction changes a different row

Baner must keep at least one delivery rider on shift. At 21:00 Imran and Kavya both ask for a break: each transaction counts 2 riders on shift, and each sets only its own row off shift. No row is written by both, so there is no row conflict, and at \`REPEATABLE READ\` both committed: 0 riders on shift. That is write skew. At \`SERIALIZABLE\`, PostgreSQL's serializable snapshot isolation (SSI) tracked who read what with predicate locks (\`SIReadLock\`), saw the cycle and failed B's commit with 40001; B's retry counted 1 rider and refused the break. Without serializable isolation, lock a shared row first, here \`select ... from store where code = 'PNQ-BANER' for update\`, so the second check waits for the first: the run shows B waiting, then counting 1.

#### SERIALIZABLE with a retry in Spring

A serialisation failure means "run the whole transaction again", so the retry must sit outside the transaction. Spring Framework 7 does that by default: \`@Retryable\` advice wraps \`@Transactional\`, and every attempt gets a new transaction and snapshot.

\`\`\`java
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 3, delay = 20, jitter = 10)
@Transactional(isolation = Isolation.SERIALIZABLE)
public String requestBreak(String rider) { ... }
\`\`\`

\`@EnableResilientMethods\` switches the annotation on. In the recorded Boot 4.2.1 run, the 40001 at commit arrived as \`CannotAcquireLockException\`, a subclass of \`PessimisticLockingFailureException\`; one retry later, one break was granted and one refused. A deadlock (40P01) arrives as \`PessimisticLockingFailureException\` itself, so the same rule covers both.

#### Row locks, queues and deadlocks

| Clause | Blocks | Typical use |
|---|---|---|
| \`FOR UPDATE\` | other lockers and writers of the row | read, decide, update |
| \`FOR NO KEY UPDATE\` | the same, but not foreign-key checks | what \`UPDATE\` takes; Hibernate's \`PESSIMISTIC_WRITE\` (lesson 6.6) |
| \`FOR SHARE\` | writers | read a row that must not change |
| \`... NOWAIT\` | nothing: fails at once with 55P03 | fail fast instead of queueing |
| \`... SKIP LOCKED\` | nothing: skips locked rows | work queues |

Two packers claiming pick tasks with \`for update skip locked\` got tasks \`[1, 2]\` and \`[3, 4]\` without waiting; with plain \`for update\`, the second packer waited for the first packer's whole transaction. \`SKIP LOCKED\` suits work queues, such as picking or the outbox relay in lesson 11.5, never a query that must see every row. A deadlock needs two transactions taking the same locks in opposite orders: A locked \`RR-SKU-0042\` then wanted \`RR-SKU-0107\` while B did the reverse. After \`deadlock_timeout\` (1 s by default) PostgreSQL found the cycle, failed A with 40P01 \`deadlock detected\`, and B carried on. Locking rows in SKU order removed the deadlock: B waited for A and then finished.

| Situation | Choose |
|---|---|
| decrement a counter if enough is left | one conditional \`UPDATE\` |
| read, decide in Java, write one row | \`SELECT ... FOR UPDATE\`, short transaction, lock timeout |
| a rule across several rows | \`SERIALIZABLE\` with retry, or lock a parent row |
| a queue of jobs | \`FOR UPDATE SKIP LOCKED\` |
| edits by people over minutes | \`@Version\` optimistic locking (lesson 6.6) |`,
  diagrams: [
    {
      id: 'l5-4-lost-update',
      type: 'timeline',
      title: 'The lost update at READ COMMITTED: two reservations for one pack',
      desc:
        'Two lanes, buyer A and buyer B, reserving the last pack of RR-SKU-0042 at Baner. Step 1: both read reserved equals 0. Step 2: A writes reserved equals 1 and holds the row lock; B issues the same write and waits for the lock. Step 3: A commits. Step 4: B gets the row, writes reserved equals 1 over A\'s value and commits, so two reservations are confirmed against one pack.',
      lanes: [
        { id: 'a', label: 'Buyer A' },
        { id: 'b', label: 'Buyer B' },
      ],
      events: [
        { lane: 'a', at: 0, label: 'read reserved = 0', kind: 'ok' },
        { lane: 'b', at: 0, label: 'read reserved = 0', kind: 'ok' },
        { lane: 'a', at: 1, label: 'set reserved = 1', kind: 'ok' },
        { lane: 'b', at: 1, label: 'set reserved = 1: waits for A', kind: 'wait' },
        { lane: 'a', at: 2, label: 'commit', kind: 'commit' },
        { lane: 'b', at: 3, label: 'writes 1 again: oversold', kind: 'bad' },
      ],
    },
    {
      id: 'l5-4-write-skew',
      type: 'timeline',
      title: 'Write skew: the same steps at REPEATABLE READ and at SERIALIZABLE',
      desc:
        'Three lanes: Imran\'s transaction, and Kavya\'s transaction in two alternative runs, one at repeatable read and one at serializable. The Baner store must keep at least one rider on shift. Step 1: each counts 2 riders on shift. Step 2: each sets only its own row off shift, so no row is written twice. Step 3: Imran commits. Step 4: at repeatable read Kavya also commits and no rider is left on shift; at serializable Kavya\'s commit fails with SQLSTATE 40001, and her retry counts one rider and refuses the break.',
      labelW: 160,
      lanes: [
        { id: 'a', label: 'Imran (A)' },
        { id: 'rr', label: 'Kavya, RR' },
        { id: 'ser', label: 'Kavya, SERIALIZABLE' },
      ],
      events: [
        { lane: 'a', at: 0, label: 'count on shift = 2', kind: 'ok' },
        { lane: 'rr', at: 0, label: 'count on shift = 2', kind: 'ok' },
        { lane: 'ser', at: 0, label: 'count on shift = 2', kind: 'ok' },
        { lane: 'a', at: 1, label: 'Imran off shift', kind: 'ok' },
        { lane: 'rr', at: 1, label: 'Kavya off shift', kind: 'ok' },
        { lane: 'ser', at: 1, label: 'Kavya off shift', kind: 'ok' },
        { lane: 'a', at: 2, label: 'commit', kind: 'commit' },
        { lane: 'rr', at: 3, label: 'commit: 0 riders left', kind: 'bad' },
        { lane: 'ser', at: 3, label: '40001; retry refuses', kind: 'rollback' },
      ],
    },
  ],
  example: {
    intro:
      'Five recorded runs on PostgreSQL 19.0. Four are plain Java programs that drive two JDBC connections, A and B, through a fixed interleaving; a third connection watches `pg_stat_activity` to report when one waits for the other, so every line appears in the same order on every run. The fifth is a Boot 4.2.1 service that runs the rider rule at `SERIALIZABLE` with Spring Framework 7\'s `@Retryable`.',
    tabs: [
      { label: 'Snapshots (MVCC)', example: 'm05/l5-4/mvcc-snapshots' },
      { label: 'Lost update', example: 'm05/l5-4/lost-update' },
      { label: 'Write skew', example: 'm05/l5-4/write-skew' },
      { label: 'SERIALIZABLE with @Retryable', example: 'm05/l5-4/serializable-retry' },
      { label: 'Queues and deadlocks', example: 'm05/l5-4/queue-deadlock' },
    ],
    after:
      'In the lost-update run, scenarios 1 and 2 send exactly the same SQL; only the isolation level differs, and only scenario 1 oversells. Scenarios 3 and 4 stay at the default level and are correct because B waits and then sees A\'s committed work. In the write-skew run, note that `REPEATABLE READ` raised no error at all: the rule broke silently. The Spring run shows what your code catches: `CannotAcquireLockException` with SQLSTATE 40001, followed by a successful retry. In the deadlock scenario, both sessions were waiting before PostgreSQL chose A as the victim one second later. Use the simulator below to schedule the steps of two transactions yourself, at each isolation level, and predict lost updates, phantoms, write skew or serialisation failures before you see the outcome.',
  },
  tryIt: [
    {
      id: 'l5-4-t1',
      type: 'predict',
      prompt:
        'Both buyers run at `REPEATABLE READ`. Each reads the Baner milk row (`reserved = 0`). A runs `update stock set reserved = reserved + 1 where ...` and commits. Then B runs the same `UPDATE`. What happens to B?',
      options: [
        { text: 'It fails with SQLSTATE 40001, "could not serialize access due to concurrent update", and must retry.', correct: true, why: 'Right. The row changed after B\'s snapshot was taken, so a repeatable read transaction may not update it, as scenario 2 of the run shows.' },
        { text: 'It waits for A, then sets `reserved` to 2.', correct: false, why: 'That is the `READ COMMITTED` behaviour: a re-check on the new version. Repeatable read refuses instead.' },
        { text: 'It sets `reserved` to 1, overwriting A\'s change.', correct: false, why: 'That lost update happens only when the new value is computed in Java at `READ COMMITTED`.' },
        { text: 'It fails with SQLSTATE 40P01, deadlock detected.', correct: false, why: 'A deadlock needs two transactions waiting for each other; here A has already committed.' },
      ],
    },
    {
      id: 'l5-4-t2',
      type: 'design',
      prompt:
        'For the Diwali sale, `inventory-service` runs 4 instances. `reserve(store, sku, qty)` must never oversell and must stay fast for a hot SKU with 500 buyers per minute. Which implementation do you choose?',
      options: [
        { text: 'One `UPDATE stock SET reserved = reserved + :qty WHERE ... AND on_hand - reserved >= :qty`, and treat 0 rows as sold out', correct: true, why: 'Right. One statement, one short row lock, correct at the default level across every instance; the recorded scenario 3 sold the last pack exactly once.' },
        { text: 'Read the row, check in Java, write the new value, inside `@Transactional`', correct: false, why: 'That is scenario 1 of the run: at `READ COMMITTED` both buyers pass the check, and the sale oversells.' },
        { text: 'A `synchronized` block around the read and write in the service', correct: false, why: 'It serialises buyers inside one JVM only; the other three instances still race, which is why stock is locked in PostgreSQL (lesson 1.6).' },
        { text: 'Make every transaction in the service `SERIALIZABLE`, without retries', correct: false, why: 'Conflicts become 40001 errors that reach the buyer as failures; serializable isolation is correct only together with a retry, and costs more than one conditional update.' },
      ],
    },
    {
      id: 'l5-4-t3',
      type: 'command',
      prompt: 'Write the query a packer\'s worker runs to claim the next five `NEW` rows of `pick_task`, oldest `id` first, without waiting for rows other workers have already locked.',
      accept: [
        "select id from pick_task where status = 'NEW' order by id limit 5 for update skip locked",
        "/^select\\s+(id|\\*|id\\s*,\\s*order_no)\\s+from\\s+pick_task\\s+where\\s+status\\s*=\\s*'NEW'\\s+order\\s+by\\s+id(\\s+asc)?\\s+limit\\s+5\\s+for\\s+update\\s+skip\\s+locked\\s*;?$/i",
      ],
      answer: "`select id from pick_task where status = 'NEW' order by id limit 5 for update skip locked;`, then mark the claimed rows `PICKING` and commit in the same transaction.",
      why: 'The row locks keep other workers from claiming the same tasks, and `SKIP LOCKED` lets them take the next free rows instead of queueing, as packers A and B did in the recorded run.',
    },
  ],
  mistakes: [
    {
      mistake: 'Reading stock, checking it in Java and writing the computed value back at `READ COMMITTED`.',
      fix: 'Put the check in the `UPDATE` (`... and on_hand - reserved >= :qty`) or lock the row first with `select ... for update`. Both were correct in the recorded run; the read-modify-write oversold.',
    },
    {
      mistake: 'Switching to `REPEATABLE READ` or `SERIALIZABLE` without writing retry code.',
      fix: 'Both levels report conflicts as SQLSTATE 40001. Retry the whole transaction a bounded number of times with jitter, for example with `@Retryable` outside `@Transactional`.',
    },
    {
      mistake: 'Retrying only the statement that failed, inside the same transaction.',
      fix: 'After an error the transaction is aborted (25P02 for every further statement). Roll back and rerun the whole unit of work, so it reads a new snapshot.',
    },
    {
      mistake: 'Expecting `REPEATABLE READ` to protect a rule that spans several rows, such as "one rider stays on shift".',
      fix: 'That is write skew, which repeatable read allows silently. Use `SERIALIZABLE` with a retry, or lock a shared parent row with `FOR UPDATE` before checking.',
    },
    {
      mistake: 'Locking the same rows in a different order in different code paths.',
      fix: 'Sort the keys (SKUs, ids) before locking, keep transactions short, and treat 40P01 as retryable.',
    },
    {
      mistake: 'Using `SKIP LOCKED` in a query that must see every row, such as a stock report.',
      fix: 'Use it only to hand out work; a report with `SKIP LOCKED` silently leaves out the rows that are busy.',
    },
  ],
  production:
    'The lab after this lesson, *inventory-service under row locks*, turns the recorded scenarios into a proof: 200 concurrent reservations on virtual threads must never oversell across ten runs, and a version without the lock must fail the same test. Keep that test in CI; concurrency bugs come back with innocent refactors. In production, watch waits as well as errors. `pg_stat_activity` shows sessions with `wait_event_type = Lock`, `pg_blocking_pids()` names the blocker, and `log_lock_waits`, on by default in PostgreSQL 19, logs every wait longer than `deadlock_timeout`. Count serialisation failures and deadlocks (`pg_stat_database.deadlocks`) as metrics, and give retries a budget so a hot spot does not turn into a retry storm. A single hot row, one SKU in a flash sale, serialises every buyer behind its lock: keep that transaction to one statement, set `lock_timeout`, and if it is still the bottleneck, split the stock into several rows per store or queue the reservations. Leave `default_transaction_isolation` at `READ COMMITTED` and raise it only for the transactions that enforce rules across rows. Set `idle_in_transaction_session_timeout`, because a forgotten transaction holds its row locks until it ends.',
  deeper:
    'At `READ COMMITTED`, the re-check that saved scenario 3 is PostgreSQL\'s EvalPlanQual step: when an `UPDATE`, `DELETE` or `SELECT FOR UPDATE` finds its target row changed by a committed transaction, it re-evaluates the conditions on the newest version and acts on that, without taking a new snapshot for the other rows. That is why a complex multi-row statement can see an inconsistent mix at this level, as the PostgreSQL manual explains. A `FOR UPDATE` query with `LIMIT` re-checks locked rows after waiting, so it may return rows out of order or skip rows that no longer match, as scenario 2 of the queue run did when it returned tasks 3 and 4. SSI keeps its predicate locks on index pages or, after a sequential scan, on the whole table, so missing indexes raise the rate of false-positive 40001 errors; `max_pred_locks_per_transaction` controls when locks are coarsened. For reports that need a consistent snapshot without failures, use `SERIALIZABLE READ ONLY DEFERRABLE`, which waits for a safe snapshot and then never fails. For mutual exclusion that is not tied to a row, such as one Diwali price import at a time, use `pg_advisory_xact_lock(key)`.',
  interview: {
    answer:
      'The SQL standard defines four levels by the anomalies they allow: dirty reads, non-repeatable reads, phantoms and serialisation anomalies. PostgreSQL implements three. Read uncommitted behaves as read committed, the default, which takes a new snapshot for every statement. Repeatable read keeps one snapshot per transaction and in PostgreSQL also prevents phantoms. Serializable adds detection of dangerous read-write dependencies. Write skew is the anomaly repeatable read still allows: two transactions read the same rows, each decides from what it read, and each updates a different row, so there is no row conflict. In my demo, two riders both went on break because each saw two on shift. Serializable fails one with 40001, and I retry it, or I lock a shared row with `FOR UPDATE`.',
    followUps: [
      {
        q: 'Why not run every transaction at SERIALIZABLE?',
        a: 'Every transaction then needs retry handling, false-positive failures grow under load and with sequential scans, and retries add latency. I use it where a rule spans rows and keep read committed with explicit locks elsewhere.',
      },
      {
        q: 'How is a lost update different from write skew?',
        a: 'A lost update is two writers of the same row, one overwriting the other; a row lock, a conditional `UPDATE` or repeatable read catches it. Write skew touches different rows, so only serializable or a lock on a shared row catches it.',
      },
    ],
  },
  recall: {
    line: 'MVCC gives each statement or transaction a snapshot; READ COMMITTED (default) allows lost updates and write skew; fix the oversell with a conditional UPDATE or FOR UPDATE, write skew with SERIALIZABLE plus retry; SKIP LOCKED for queues; lock in a fixed order.',
    cards: [
      { front: 'At `READ COMMITTED`, B\'s `UPDATE` waits for A\'s lock on the same row and A commits. What does B do next?', back: 'It re-checks its `WHERE` clause against A\'s new version and updates that version if it still matches, which is why `... and on_hand - reserved >= 1` prevents the oversell.' },
      { front: 'What is write skew?', back: 'Two transactions read overlapping data, each decides from what it read, and each writes a different row, breaking a rule that spans rows. PostgreSQL\'s `REPEATABLE READ` allows it; `SERIALIZABLE` fails one with 40001.' },
      { front: 'Which SQLSTATEs mean "retry the whole transaction", and how does Spring Boot 4.2 report them?', back: '40001 (serialisation failure) as `CannotAcquireLockException`, and 40P01 (deadlock) as `PessimisticLockingFailureException`; both are `PessimisticLockingFailureException`s.' },
      { front: 'What does `FOR UPDATE SKIP LOCKED` do?', back: 'It locks the rows it returns and skips rows other transactions have locked, so several workers can claim different jobs from one table without waiting.' },
    ],
  },
  quick: [
    {
      id: 'l5-4-q1',
      type: 'single',
      prompt: 'What is PostgreSQL\'s default transaction isolation level?',
      options: [
        { text: '`READ COMMITTED`', correct: true, why: 'Each statement sees data committed before it began; `default_transaction_isolation` controls it.' },
        { text: '`REPEATABLE READ`', correct: false, why: 'That is MySQL InnoDB\'s default, not PostgreSQL\'s.' },
        { text: '`SERIALIZABLE`', correct: false, why: 'It is available but must be requested, and it needs retry handling.' },
        { text: '`READ UNCOMMITTED`', correct: false, why: 'PostgreSQL accepts it but behaves as `READ COMMITTED`; it never shows uncommitted data.' },
      ],
    },
    {
      id: 'l5-4-q2',
      type: 'multi',
      prompt: 'Which of these can happen to two transactions at PostgreSQL\'s `READ COMMITTED` level? Select all that apply.',
      options: [
        { text: 'A query run twice in one transaction returns different rows (a phantom).', correct: true, why: 'Each statement takes a new snapshot; the recorded count went from 3 to 4.' },
        { text: 'A transaction reads another transaction\'s uncommitted change (a dirty read).', correct: false, why: 'PostgreSQL never shows uncommitted data at any level.' },
        { text: 'A read-modify-write in Java loses another buyer\'s update.', correct: true, why: 'Scenario 1 of the lost-update run confirmed two reservations for one pack.' },
        { text: 'Write skew breaks a rule that spans several rows.', correct: true, why: 'If repeatable read allows write skew, read committed does too.' },
      ],
    },
    {
      id: 'l5-4-q3',
      type: 'short',
      prompt: 'Which SQLSTATE does PostgreSQL return for a serialisation failure at `REPEATABLE READ` or `SERIALIZABLE`?',
      accept: ['40001', '/^(sqlstate\\s*)?40001$/i'],
      answer: '40001, `serialization_failure`.',
      why: 'It covers both "due to concurrent update" (repeatable read) and "due to read/write dependencies among transactions" (serializable). The fix is always to retry the whole transaction.',
    },
  ],
  refs: [
    { title: 'PostgreSQL documentation: transaction isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
    { title: 'PostgreSQL documentation: explicit locking', url: 'https://www.postgresql.org/docs/current/explicit-locking.html' },
    { title: 'Spring Framework reference: resilience features (@Retryable)', url: 'https://docs.spring.io/spring-framework/reference/core/resilience.html' },
  ],
};

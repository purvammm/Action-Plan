// M6 · JPA, Hibernate and Spring Data
// Each lesson lives in its own file (m06-l6-1.mjs ... m06-l6-6.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l6_1 from './m06-l6-1.mjs';
import l6_2 from './m06-l6-2.mjs';
import l6_3 from './m06-l6-3.mjs';
import l6_4 from './m06-l6-4.mjs';
import l6_5 from './m06-l6-5.mjs';
import l6_6 from './m06-l6-6.mjs';

const quiz = [
  {
    id: 'm06-q01',
    type: 'single',
    prompt: 'A nightly job imports 40,000 order lines with `hibernate.jdbc.batch_size=50`, but the log shows one `INSERT` round trip per line. Which mapping is the most likely cause?',
    options: [
      { text: '`@GeneratedValue(strategy = GenerationType.IDENTITY)` on the id', correct: true, why: 'Hibernate must run each `INSERT` at `persist()` to learn the generated key, so it cannot batch them (lesson 6.1, and 100 round trips in the lesson 6.6 run).' },
      { text: 'A pooled `SEQUENCE` with `allocationSize = 50`', correct: false, why: 'That is the mapping that makes batching possible: 2 batches of 50 per 100 rows in the recorded run.' },
      { text: 'An `@Embeddable` `Money` record', correct: false, why: 'Embeddables are columns of the same table and do not affect batching.' },
      { text: '`@Version` on the entity', correct: false, why: 'Hibernate batches versioned inserts and updates as well.' },
    ],
  },
  {
    id: 'm06-q02',
    type: 'short',
    prompt: 'Which Jakarta Persistence 3.2 annotation, placed on a field of an enum, lets you store a short code such as `\'U\'` for `UPI` instead of the constant\'s name?',
    accept: ['@EnumeratedValue', 'EnumeratedValue', '/^@?(jakarta\\.persistence\\.)?enumeratedvalue$/i'],
    answer: '`@EnumeratedValue`, used together with `@Enumerated(EnumType.STRING)` on the entity field.',
    why: 'It is new in Jakarta Persistence 3.2; the recorded DDL stored `payment_mode` as `varchar(1)` with a check constraint over `C`, `D` and `U`.',
  },
  {
    id: 'm06-q03',
    type: 'single',
    prompt: 'Inside one transaction you set a managed order\'s status to `DISPATCHED`, then run the JPQL query `select count(o) from Order o where o.status = :s` with `DISPATCHED`. What does Hibernate do with the default flush mode?',
    options: [
      { text: 'It flushes the pending `UPDATE` first, so the count includes this order.', correct: true, why: 'With `FlushModeType.AUTO`, Hibernate flushes before a query whose result could depend on pending changes: step 3 of the lesson 6.2 run.' },
      { text: 'It runs the count first and the `UPDATE` at commit, so the count misses the order.', correct: false, why: 'That would happen with `FlushModeType.COMMIT`, not with the default.' },
      { text: 'It commits the transaction before running the query.', correct: false, why: 'Flushing sends SQL inside the transaction; it never commits.' },
      { text: 'It answers the count from the persistence context without SQL.', correct: false, why: 'Queries always run SQL; only `find` and lazy loads use the persistence context.' },
    ],
  },
  {
    id: 'm06-q04',
    type: 'multi',
    prompt: '`GET /orders/{orderNumber}` fails with `LazyInitializationException` after `spring.jpa.open-in-view=false`. Which fixes are sound? Select all that apply.',
    options: [
      { text: 'Load the order with `join fetch o.lines` in the service and return a record DTO', correct: true, why: 'The `/view` endpoint in lesson 6.2 did this with one query and no open session.' },
      { text: 'Put `@EntityGraph(attributePaths = "lines")` on the repository method the service uses', correct: true, why: 'The entity graph fetches the lines in the same query, inside the transaction.' },
      { text: 'Turn open-in-view back on', correct: false, why: 'It hides the problem by holding a connection for the whole request and loading lines outside the transaction.' },
      { text: 'Set `hibernate.enable_lazy_load_no_trans=true`', correct: false, why: 'Each lazy load then opens a temporary session and connection; Hibernate disables it by default for good reason.' },
      { text: 'Use a DTO projection query that selects only the columns the response needs', correct: true, why: 'No entities and no lazy associations at all.' },
    ],
  },
  {
    id: 'm06-q05',
    type: 'match',
    prompt: 'Match each way of loading Ananya\'s history page (10 orders, 3 lines each, 3 products) to what the lesson 6.3 run recorded.',
    pairs: [
      { left: 'Lazy loop over a derived query', right: '14 statements' },
      { left: '`hibernate.default_batch_fetch_size=16`', right: '3 statements using `= any (?)`' },
      { left: '`join fetch o.lines l join fetch l.product`', right: '1 statement with inner joins' },
      { left: '`@EntityGraph(attributePaths = {"lines", "lines.product"})`', right: '1 statement with left joins' },
      { left: '`select new ...OrderLineRow(...)`', right: '1 statement, three columns, no entities' },
    ],
    why: 'Counting statements is how you compare fixes: the lazy loop grows with the data, batch fetching caps it, and joins or projections reduce it to one query. Choose a projection for read-only pages and an entity graph or fetch join when you need entities.',
  },
  {
    id: 'm06-q06',
    type: 'single',
    prompt: 'A Boot 4.2 repository method returns `Page<Order>` and has `@EntityGraph(attributePaths = "lines")`. How does Hibernate 7.4 apply the page?',
    options: [
      { text: 'It pages the orders in a derived table (`offset ? rows fetch first ? rows only`) and joins their lines outside it, plus a count query.', correct: true, why: 'That is the recorded `fetch-page` SQL; Hibernate 7.4 made this safe on PostgreSQL.' },
      { text: 'It reads every matching row and applies the page in memory with warning HHH90003004.', correct: false, why: 'That was Hibernate 6 and 7.0 to 7.3 (Boot 3.x and 4.0), or 7.4 with the `org.hibernate.limitInMemory` hint.' },
      { text: 'It fails with `MultipleBagFetchException`.', correct: false, why: 'That needs two bag collections fetched in one query.' },
      { text: 'It ignores the entity graph and loads lines lazily.', correct: false, why: 'The recorded SQL joins `order_line`.' },
    ],
  },
  {
    id: 'm06-q07',
    type: 'single',
    prompt: 'The order-history screen scrolls through up to 30,000 orders per corporate account. Which Spring Data return type keeps every request equally cheap?',
    options: [
      { text: 'A keyset `Window<T>` with a `ScrollPosition`', correct: true, why: 'Each request seeks from the last row seen; there is no offset to skip and no count.' },
      { text: '`Page<T>`', correct: false, why: 'A count query on every request plus offsets that grow with depth.' },
      { text: '`Slice<T>`', correct: false, why: 'No count, but the offset still grows with every scroll.' },
      { text: '`List<T>` with `findAll()`', correct: false, why: 'Loads everything into memory.' },
    ],
  },
  {
    id: 'm06-q08',
    type: 'multi',
    prompt: 'An auto-cancel job runs `@Modifying @Query("update Order o set o.status = :to where ...")` without extra attributes, in a transaction that already loaded some of those orders. Which statements are true? Select all that apply.',
    options: [
      { text: 'The orders already loaded keep their old status in memory.', correct: true, why: 'Recorded: the repository returned `PLACED` while PostgreSQL said `CANCELLED`.' },
      { text: 'The version column is incremented for every row changed.', correct: false, why: 'Bulk statements do not touch `@Version` unless you write `o.version = o.version + 1`.' },
      { text: 'A later flush of a stale entity can overwrite the bulk change.', correct: true, why: 'Recorded: `PACKED` overwrote `CANCELLED` because the version still matched.' },
      { text: '`flushAutomatically = true, clearAutomatically = true` addresses the stale persistence context.', correct: true, why: 'Pending changes go out first and the context is cleared afterwards.' },
    ],
  },
  {
    id: 'm06-q09',
    type: 'order',
    prompt: 'Put the `JpaTransactionManager` log lines of the `requires-new-outer-fails` run in the order they appeared.',
    items: [
      'Creating new transaction with name [CheckoutService.placeThenPaymentTimesOut]',
      'Suspending current transaction, creating new transaction with name [AuditService.record]',
      'Initiating transaction commit (the audit transaction)',
      'Resuming suspended transaction after completion of inner transaction',
      'Initiating transaction rollback (the order transaction)',
    ],
    why: 'The outer transaction starts, `REQUIRES_NEW` suspends it and commits the audit row on its own connection, the outer transaction resumes, and PaySetu\'s timeout rolls it back. The audit row survives and the order row does not.',
  },
  {
    id: 'm06-q10',
    type: 'single',
    prompt: 'A `@Transactional` method with default settings throws the checked exception `PaymentDeclinedException` after saving an order. What is left in the database?',
    options: [
      { text: 'The order row: checked exceptions commit by default.', correct: true, why: 'The recorded `checked-default` run left `orders=PLACED`; add `rollbackFor` or `rollbackOn = ALL_EXCEPTIONS`.' },
      { text: 'Nothing: every exception rolls back.', correct: false, why: 'Only `RuntimeException` and `Error` roll back by default.' },
      { text: 'Nothing, and the caller sees `UnexpectedRollbackException`.', correct: false, why: 'That needs a rollback-only mark followed by a commit attempt.' },
    ],
  },
  {
    id: 'm06-q11',
    type: 'short',
    prompt: 'An outer `@Transactional` method catches an exception thrown by an inner `@Transactional` (`REQUIRED`) method on another bean and returns normally. Which exception does its caller receive?',
    accept: ['UnexpectedRollbackException', 'org.springframework.transaction.UnexpectedRollbackException', '/^(org\\.springframework\\.transaction\\.)?unexpectedrollbackexception$/i'],
    answer: '`UnexpectedRollbackException`: "Transaction silently rolled back because it has been marked as rollback-only".',
    why: 'The inner interceptor marked the shared transaction rollback-only before the catch ran; Spring reports the rollback so that nobody believes the commit happened.',
  },
  {
    id: 'm06-q12',
    type: 'single',
    prompt: '`CheckoutService.placeWithSelfInvokedAudit` calls its own `@Transactional(propagation = REQUIRES_NEW)` method, which saves an audit row and throws; the caller catches the exception. Why did the audit row commit together with the order?',
    options: [
      { text: 'The call went to `this`, not through the proxy, so no new transaction started and nothing marked the transaction for rollback.', correct: true, why: 'The recorded log has no "Suspending" line for it, and both rows were left.' },
      { text: '`REQUIRES_NEW` always commits, even after an exception.', correct: false, why: 'Through the proxy, the failing inner transaction rolled back (`requires-new-inner-fails`).' },
      { text: 'Hibernate flushed the audit row before the exception.', correct: false, why: 'Flush timing does not matter; there was a single transaction and it committed.' },
    ],
  },
  {
    id: 'm06-q13',
    type: 'match',
    prompt: 'Match each exception to its cause.',
    pairs: [
      { left: '`ObjectOptimisticLockingFailureException`', right: 'A versioned `UPDATE` matched no row' },
      { left: '`CannotAcquireLockException`', right: 'A `NOWAIT` lock found the row already locked (SQLState 55P03)' },
      { left: '`UnexpectedRollbackException`', right: 'Commit of a transaction already marked rollback-only' },
      { left: '`LazyInitializationException`', right: 'A lazy collection touched after its persistence context closed' },
      { left: '`NestedTransactionNotSupportedException`', right: '`Propagation.NESTED` with `JpaTransactionManager`' },
    ],
    why: 'Each appeared in a recorded run of this module. Knowing which layer raises which exception tells you where to look: Hibernate\'s version check, PostgreSQL\'s lock manager, Spring\'s transaction manager, or a closed session.',
  },
  {
    id: 'm06-q14',
    type: 'single',
    prompt: 'Which SQL does Hibernate 7.4 send to PostgreSQL for a repository method annotated `@Lock(LockModeType.PESSIMISTIC_WRITE)`?',
    options: [
      { text: '`select ... for no key update of s1_0`', correct: true, why: 'Recorded in lesson 6.6. It blocks other writers but still allows inserts of rows that reference this row.' },
      { text: '`select ... for share`', correct: false, why: 'That is `PESSIMISTIC_READ`.' },
      { text: '`lock table stock in exclusive mode`', correct: false, why: 'Hibernate locks rows, never whole tables.' },
      { text: '`select ... for update skip locked`', correct: false, why: 'Skipping locked rows needs Hibernate\'s skip-locked timeout value, not the plain lock mode.' },
    ],
  },
];

export default {
  id: 'm06',
  num: 6,
  phase: 3,
  title: 'JPA, Hibernate and Spring Data',
  intro:
    'Interviewers press hardest on the persistence layer because that is where Java services break in production: a page that sends 51 queries, an edit that silently overwrites another, a 500 from a lazy collection, a checked exception that commits half an order. This module shows every behaviour as the SQL that Hibernate ORM 7.4.18 really sends to PostgreSQL 19, recorded from Boot 4.2.1 applications: mapping and key generation, the persistence context, fetching and N+1, Spring Data queries and scrolling, transaction propagation and rollback rules, and locking and batching. The story continues from the Diwali sale: the order-history page has become slow, and you will find out why. The lab *order-service persistence* then fixes three planted N+1 cases and returns 409 on conflicting updates.',
  objectives: [
    'Map entities with pooled sequence keys, an embeddable `Money`, enums stored as strings or codes, `@Version` and audit columns.',
    'Predict the SQL a persistence context sends: first-level cache hits, dirty-checking updates, auto-flush, and `persist` versus `merge`.',
    'Find an N+1 query by counting statements and fix it with a fetch join, an entity graph, batch fetching or a DTO projection.',
    'Choose between derived queries, JPQL, native SQL and specifications, and between `Page`, `Slice` and a keyset `Window`.',
    'Explain `REQUIRED`, `REQUIRES_NEW` and `NESTED`, the default rollback rules and self-invocation from real transaction logs.',
    'Return `@Version` conflicts as 409s, lock hot rows pessimistically with timeouts, batch inserts, and guard pages with query-count tests.',
  ],
  lessons: [l6_1, l6_2, l6_3, l6_4, l6_5, l6_6],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m06',
    title: 'Review: JPA, Hibernate and Spring Data',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m04', 'm05', 'm06'],
        count: 12,
        body: 'Twelve questions mixed from REST APIs, PostgreSQL and this module. Answer each before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M6 lesson with your lowest score and repair it from its recorded output, not from memory. For 6.2, cover the output of the persistence-context run and predict the SQL of each of the six steps, then compare. For 6.3, replay the five strategies in the N+1 simulator and say the statement count before each one. For 6.5, use the transaction simulator to predict the rows left for `REQUIRED` and `REQUIRES_NEW` with inner and outer failures. For 6.6, explain both 409 scenarios aloud, including why the second one needed Hibernate\'s `where version=?`. Finish by redoing that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'During the Diwali sale, the order-history page of `order-service` takes two seconds at peak and HikariCP starts timing out. Walk me through how you find the cause and what you change, up to proving the fix.',
      points: [
        'Measure first: traces or statement counts per request, `pg_stat_statements` calls, pool metrics, not guesses.',
        'Recognise the N+1 pattern (1 + N + distinct products) and explain why it hurts at peak: round trips and connection time.',
        'Name at least three fixes with their trade-offs: fetch join or entity graph, batch fetching, DTO projection.',
        'Check the other suspects: open-in-view holding connections, a `Page` count query or deep offset, a transaction spanning a remote call.',
        'Paginate the root entity (keyset for deep history) and know how Hibernate 7.4 pages a collection fetch.',
        'Prove it: a query-count test (3 or fewer statements for 50 orders) plus before and after latency and pool numbers.',
      ],
      model:
        'I would start from evidence. The trace for one slow request shows dozens of short database spans, and `pg_stat_statements` shows the `order_line` select with calls growing far faster than page views, which is the N+1 signature: one query for the orders, one per order for its lines, one per distinct product. At peak each extra round trip also keeps a connection out of the pool longer, which explains the HikariCP timeouts. I would also check that open-in-view is off, because otherwise those lazy loads run during serialisation while the request holds its connection. The fix depends on the page: it is read-only, so a DTO projection selecting order number, product name and quantity is best; an entity graph on lines and products is the alternative when we need entities; and I would set `default_batch_fetch_size` globally as a safety net. For a customer with years of orders, I would page with a keyset window instead of an offset, and on Boot 4.2 I know Hibernate 7.4 pages the root entity even with a collection fetch. Finally I would add a query-count test that fails above three statements for fifty orders, and compare p95 latency and pool wait time before and after the release.',
    },
  },
  summary: `JPA is a layer that writes SQL for you, so every decision in this module is a decision about which SQL runs, and when.

- **Mapping (6.1):** pooled \`SEQUENCE\` keys with \`allocationSize = 50\` (matching \`increment by 50\`), UUID version 7 when keys are minted outside the database, enums as strings or \`@EnumeratedValue\` codes, \`Money\` as a record embeddable, \`@Version\` and audit columns on every aggregate root.
- **Persistence context (6.2):** one object per row per transaction; dirty checking writes changes at flush; queries flush first and return the managed copy; \`merge\` copies state and can resurrect stale data; switch open-in-view off.
- **Fetching (6.3):** count statements to find N+1, then fetch per use case; page the root entity.
- **Spring Data (6.4):** derived queries and JPQL are checked at start-up; \`Page\` counts, \`Slice\` asks for one extra row, \`Window\` seeks by keyset; \`@Modifying\` needs flush, clear and a version bump.
- **Transactions (6.5):** the proxy does the work; \`REQUIRED\` shares fate, \`REQUIRES_NEW\` needs a second connection, \`NESTED\` does not work with JPA; checked exceptions commit by default.
- **Locking and performance (6.6):** \`@Version\` conflicts become 409s; pessimistic locks for short, hot rows, always with a timeout; batch with sequence keys; assert statement counts in tests.

| Situation | Choose |
|---|---|
| Read-only list or report | DTO projection, or \`JdbcClient\` for heavy aggregates |
| Need entities with one association | \`@EntityGraph\` or \`join fetch\` |
| Many lazy paths, unknown callers | \`hibernate.default_batch_fetch_size\` as a safety net |
| Deep scrolling on a big table | keyset \`Window\` and a matching index |
| Edits by people | \`@Version\`, the version in the API, 409 on conflict |
| Flash-sale stock row | \`PESSIMISTIC_WRITE\`, short transaction, lock timeout |
| Audit row that must survive a failure | \`REQUIRES_NEW\` on another bean, pool sized for it |

#### Top traps

1. \`IDENTITY\` keys silently disable insert batching.
2. Open-in-view hides \`LazyInitializationException\` by holding a connection for the whole request.
3. A query returns the managed copy, so bulk updates and other writers leave it stale.
4. Catching an exception from a \`REQUIRED\` participant still ends in \`UnexpectedRollbackException\`.
5. Checked exceptions commit unless you add a rollback rule.
6. Self-invocation bypasses \`@Transactional\`.
7. \`@Version\` without the version in the API protects only overlapping transactions.`,
  cheatsheets: [
    {
      id: 'cs-jpa-fetching',
      title: 'JPA fetching',
      intro: 'Fetch defaults, the N+1 fixes with their recorded statement counts, pagination rules and the settings that detect and prevent N+1 queries. Hibernate ORM 7.4.18 on PostgreSQL 19, Boot 4.2.1.',
      sections: [
        {
          title: 'Defaults and mappings',
          md: `| Association | Default fetch | Write it as |
|---|---|---|
| \`@ManyToOne\`, \`@OneToOne\` | \`EAGER\` | \`@ManyToOne(fetch = FetchType.LAZY, optional = false)\` |
| \`@OneToMany\`, \`@ManyToMany\` | \`LAZY\` | \`@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)\` |

- The side with the foreign key owns the relationship; \`mappedBy\` marks the inverse side, which Hibernate ignores when writing.
- Keep both sides in step with a helper (\`order.addLine(product, qty)\`).
- Cascade from an aggregate root to its parts only; never toward \`Product\` or \`Customer\`.
- Replace \`@ManyToMany\` with a link entity that has two \`@ManyToOne\`s.`,
        },
        {
          title: 'Fixing N+1 (10 orders, 3 lines, 3 products)',
          md: `| Fix | Code | Statements |
|---|---|---|
| none (lazy loop) | \`findByCustomerIdOrderByPlacedAtDesc(id)\` | 14 |
| fetch join | \`select o from Order o join fetch o.lines l join fetch l.product where ...\` | 1 |
| entity graph | \`@EntityGraph(attributePaths = {"lines", "lines.product"})\` | 1 |
| batch fetching | \`spring.jpa.properties.hibernate.default_batch_fetch_size=16\` or \`@BatchSize(size = 16)\` | 3 |
| DTO projection | \`select new in.rasoirush.order.OrderLineRow(o.orderNumber, p.name, l.quantity) from OrderLine l join l.order o join l.product p\` | 1 |

Fetch-join results are de-duplicated by Hibernate 6 and later; \`distinct\` is not needed for that.`,
        },
        {
          title: 'Pagination and collections',
          md: `- Hibernate 7.4 (Boot 4.1, 4.2): \`setMaxResults\` or a \`Pageable\` with a collection fetch pages the root in a derived table.
- Hibernate 6 and 7.0 to 7.3 (Boot 3.x, 4.0): paged in memory, warning \`HHH90003004\`; make it fail with \`hibernate.query.fail_on_pagination_over_collection_fetch=true\`.
- Hint \`org.hibernate.limitInMemory\` restores in-memory paging (do not use it).
- Portable pattern: page the ids (\`select o.id ...\` with \`Pageable\`), then \`findByIdIn(ids, sort)\` with an entity graph.
- Two \`List\` fetches in one query: \`MultipleBagFetchException\`; two \`Set\` fetches: a cartesian product. Fetch one collection per query.
- Deep scrolling: \`Window<T>\` with \`ScrollPosition.keyset()\` and an index on the sort keys plus the id.`,
        },
        {
          title: 'Detect and guard',
          md: `\`\`\`properties
spring.jpa.open-in-view=false
# Development only: print each statement, and the values bound to it
spring.jpa.show-sql=true
logging.level.org.hibernate.orm.jdbc.bind=TRACE
# Count or record statements (the examples use a StatementInspector)
spring.jpa.properties.hibernate.session_factory.statement_inspector=in.rasoirush.order.SqlRecorder
# Tests and staging: statement, flush and cache counters
spring.jpa.properties.hibernate.generate_statistics=true
# Log statements slower than 100 ms (logger org.hibernate.SQL_SLOW at INFO)
spring.jpa.properties.hibernate.log_slow_query=100
logging.level.org.hibernate.SQL_SLOW=INFO
\`\`\`

- In tests: datasource-proxy \`ProxyDataSourceBuilder.create(ds).countQuery().build()\` and \`QueryCountHolder.getGrandTotal().getTotal()\`; \`flush()\` and \`clear()\` before measuring; assert an upper bound.
- In production: \`pg_stat_statements\` calls per query, traces with many identical database spans, statements per request in staging.`,
        },
      ],
    },
  ],
  refs: [
    { title: 'Hibernate ORM 7.4 User Guide', url: 'https://docs.hibernate.org/orm/7.4/userguide/html_single/' },
    { title: 'Jakarta Persistence 3.2 specification', url: 'https://jakarta.ee/specifications/persistence/3.2/' },
    { title: 'Spring Data JPA reference documentation', url: 'https://docs.spring.io/spring-data/jpa/reference/' },
    { title: 'Spring Framework reference: transaction management', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction.html' },
    { title: 'PostgreSQL documentation: explicit locking', url: 'https://www.postgresql.org/docs/current/explicit-locking.html' },
  ],
};

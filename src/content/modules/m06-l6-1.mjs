// Lesson 6.1 · Entity mapping
export default {
  id: 'l6-1',
  num: '6.1',
  title: 'Entity mapping',
  minutes: 60,
  label: 'Core',
  prereqs: ['l5-2', 'l5-3'],
  simple:
    'An entity is a Java class that Hibernate maps to a table: one object is one row and each field is a column. You describe the mapping with annotations and Hibernate writes the SQL for you. The small choices made here, such as how keys are generated and how money and statuses are stored, decide how many statements every later feature costs.',
  analogy: {
    text:
      'Think of the order register at the Baner dark store: a bound book with printed columns for order number, status, amount and the clerk who wrote the entry. The `@Entity` class is the printed page layout, and Hibernate is the clerk who copies each order onto a page. Key generation is how each page gets its serial number: phone head office for one number at a time (`IDENTITY`), collect a booklet of 50 numbers in one trip (a pooled `SEQUENCE`), or stamp a number made from the clock and a random part at the counter (UUID version 7).',
    limit:
      'The analogy breaks at the version column: a paper register cannot refuse a second clerk who corrects a page from an old photocopy, whereas `@Version` makes the database reject that update.',
  },
  how: `#### From class to table

Jakarta Persistence 3.2 is the specification (package \`jakarta.persistence\`) and Hibernate ORM 7.4.18 is the implementation that \`spring-boot-starter-data-jpa\` brings in with Boot 4.2.1. A class becomes an *entity* with \`@Entity\`; it needs an \`@Id\`, a no-argument constructor (it may be \`protected\`) and must not be \`final\`, because Hibernate creates subclasses for lazy proxies. Put \`@Id\` on a field and Hibernate reads and writes fields directly (*field access*), so getters can contain logic without side effects on loading.

Name the table \`orders\` with \`@Table\`: \`ORDER\` is a reserved word in SQL. Column names come from Boot's naming strategy, which turns \`orderNumber\` into \`order_number\`. In the demos below \`spring.jpa.hibernate.ddl-auto=create\` lets Hibernate print its DDL; in a real service Flyway owns the schema (lesson 5.3) and \`ddl-auto=validate\` makes start-up fail if the mapping and the tables disagree.

#### Generating keys

{{diagram:l6-1-ids}}

| Strategy | Who makes the key | SQL at \`persist()\` | JDBC batching of inserts | Key size |
|---|---|---|---|---|
| \`IDENTITY\` | PostgreSQL, during the \`INSERT\` | the \`INSERT\` runs at once, to learn the key | disabled | 8 bytes (\`bigint\`) |
| \`SEQUENCE\`, pooled, \`allocationSize = 50\` | a PostgreSQL sequence, 50 keys per \`nextval\` | an occasional \`select nextval(...)\`; the \`INSERT\` waits for flush | yes | 8 bytes |
| \`@UuidGenerator(style = VERSION_7)\` | the JVM, from the clock plus random bits | none | yes | 16 bytes (\`uuid\`) |

\`IDENTITY\` looks simplest, but the recorded run shows the cost: each \`persist\` sends its \`INSERT\` immediately, because Hibernate must return the generated key and cannot know it any other way. That also rules out JDBC batching, which lesson 6.6 measures (100 round trips instead of 2).

A pooled \`SEQUENCE\` is the default choice on PostgreSQL. The sequence is created with \`increment by 50\`, and the *pooled optimiser* (Hibernate's class is \`PooledOptimizer\`) treats each value returned by \`nextval\` as the top of a block: a call that returns 51 gives Hibernate the keys 2 to 51 with no further round trips. The very first call, which returns the start value 1, is a special case that yields only key 1. In the run, three \`nextval\` calls covered 53 orders and left \`last_value\` at 101. Unused keys are lost when the service restarts, so gaps are normal; never use the primary key as a customer-facing number such as \`RR-PNQ-2027-000123\`. If a Flyway script creates the sequence with the default increment of 1 while the mapping says 50, Hibernate refuses to start (\`hibernate.id.sequence.increment_size_mismatch_strategy\` defaults to \`EXCEPTION\`).

UUID version 7 keys need no database call and sort by creation time, so new rows land at the right-hand edge of the B-tree index instead of at random pages as random version 4 UUIDs do. They suit IDs that several services or devices create independently. They cost 16 bytes in every index and foreign key, twice a \`bigint\`. If you write \`@GeneratedValue\` with no strategy (\`AUTO\`), Hibernate 7 picks a sequence named after the table (\`orders_seq\`) with an increment of 50 for numeric keys, and random UUIDs for \`UUID\` keys.

#### Value types: an embeddable \`Money\` and enums

Rupees belong in \`BigDecimal\` with \`precision = 12, scale = 2\` (\`numeric(12,2)\`), never in \`double\`. Jakarta Persistence 3.2 allows a **record** as an \`@Embeddable\`, so \`Money(amount, currency)\` is an immutable value object whose columns live in the owning table; \`@AttributeOverride\` renames them to \`total_amount\` and \`total_currency\`. Entities themselves cannot be records: Hibernate needs a no-argument constructor and mutable state.

An enum field without \`@Enumerated\` is stored as its **ordinal** (0, 1, 2), so inserting a constant in the middle silently changes the meaning of every stored row. Always write \`@Enumerated(EnumType.STRING)\`. When the stored value must be a short code, Jakarta Persistence 3.2 adds \`@EnumeratedValue\` on a field of the enum: the recorded DDL stores \`UPI\` as \`'U'\` and Hibernate even generates \`check (payment_mode in ('C','D','U'))\`.

#### \`@Version\` and auditing

A \`@Version\` field (\`int\`, \`long\`, or in 3.2 also \`Instant\` and \`LocalDateTime\`) turns every update into \`update orders set ..., version=? where id=? and version=?\`. The recorded row moved from version 0 to 1 when the order was packed. Lesson 6.6 shows what happens when that \`where\` clause matches nothing.

Spring Data fills audit columns for you: \`@EnableJpaAuditing\` on a configuration class, \`@EntityListeners(AuditingEntityListener.class)\` on the entity, \`@CreatedDate\` and \`@LastModifiedDate\` on \`Instant\` fields (mapped to \`timestamp(6) with time zone\`), and \`@CreatedBy\` with an \`AuditorAware<String>\` bean that names the caller. Mark creation columns \`updatable = false\`: the recorded \`UPDATE\` leaves \`created_at\` and \`created_by\` out. Note also that Hibernate updates every updatable column by default, not only the changed ones, so that one prepared statement per entity can be reused.`,
  diagrams: [
    {
      id: 'l6-1-ids',
      type: 'timeline',
      title: 'Three orders persisted in one transaction, three key strategies',
      desc:
        'Three lanes, one per key strategy, over four steps: persist order 1, persist order 2, persist order 3, and commit. IDENTITY sends an INSERT at each persist and has nothing left to do at commit. The pooled SEQUENCE calls nextval for order 1 and again for order 2, which reserves keys 2 to 51, needs no SQL for order 3, and sends the three INSERTs at commit, where they can be batched. UUID version 7 creates each key in the JVM with no SQL and sends the three INSERTs at commit.',
      lanes: [
        { id: 'identity', label: 'IDENTITY' },
        { id: 'sequence', label: 'SEQUENCE (50)' },
        { id: 'uuid', label: 'UUID v7' },
      ],
      events: [
        { lane: 'identity', at: 0, label: 'INSERT now', kind: 'wait' },
        { lane: 'identity', at: 1, label: 'INSERT now', kind: 'wait' },
        { lane: 'identity', at: 2, label: 'INSERT now', kind: 'wait' },
        { lane: 'identity', at: 3, label: 'commit: nothing queued', kind: 'commit' },
        { lane: 'sequence', at: 0, label: 'nextval: key 1', kind: 'wait' },
        { lane: 'sequence', at: 1, label: 'nextval: keys 2-51', kind: 'wait' },
        { lane: 'sequence', at: 2, label: 'no SQL', kind: 'ok' },
        { lane: 'sequence', at: 3, label: 'flush: 3 INSERTs, batchable', kind: 'commit' },
        { lane: 'uuid', at: 0, label: 'key made in JVM', kind: 'ok' },
        { lane: 'uuid', at: 1, label: 'no SQL', kind: 'ok' },
        { lane: 'uuid', at: 2, label: 'no SQL', kind: 'ok' },
        { lane: 'uuid', at: 3, label: 'flush: 3 INSERTs, batchable', kind: 'commit' },
      ],
    },
  ],
  example: {
    intro:
      'Two Boot 4.2.1 applications against PostgreSQL 19, with `spring.jpa.show-sql=true` so every statement Hibernate sends is printed. The first persists three rows with each key strategy and then 50 more orders. The second maps a real Rasoi Rush order: an embedded `Money`, two enums, `@Version` and audit columns.',
    tabs: [
      { label: 'Three key strategies', example: 'm06/l6-1/id-strategies' },
      { label: 'Mapping an order', example: 'm06/l6-1/order-mapping' },
    ],
    after:
      'In the first run, watch *when* each `INSERT` appears. The `order_event` inserts (IDENTITY) are printed between the `persist` calls; the `orders` and `payment_attempt` inserts appear only after "commit", when Hibernate flushes. Three `nextval` calls served 53 order keys, and the three UUIDs printed in creation order also sort in that order. In the second run, read the generated DDL: `numeric(12,2)` for the rupee amount, a check constraint for both enums, and `timestamp(6) with time zone` for the `Instant` audit fields. The `UPDATE` for packing the order ends with `where id=? and version=?`, and the row afterwards shows `version 1` and `created_by` filled from the `AuditorAware` bean.',
  },
  tryIt: [
    {
      id: 'l6-1-t1',
      type: 'predict',
      prompt:
        'A fresh `orders_seq` was created with `increment by 50`, and the entity uses the pooled optimiser with `allocationSize = 50`. A bulk import persists 120 orders in one transaction. How many `select nextval(\'orders_seq\')` statements does Hibernate send?',
      options: [
        { text: '1', correct: false, why: 'One call covers at most one block. 120 keys need several blocks.' },
        { text: '3', correct: false, why: 'Three calls cover keys 1, 2 to 51 and 52 to 101, as the recorded run shows (`last_value = 101`). Key 102 needs a fourth call.' },
        { text: '4', correct: true, why: 'Right. The first call yields key 1, the second keys 2 to 51, the third 52 to 101 and the fourth 102 to 151. The recorded run needed its third call at key 52.' },
        { text: '120', correct: false, why: 'That is the cost with `allocationSize = 1` (no optimiser). The pooled optimiser exists to avoid it.' },
      ],
    },
    {
      id: 'l6-1-t2',
      type: 'fixbug',
      prompt:
        'Before the Diwali sale a developer adds `CONFIRMED` between `PLACED` and `PACKED`. The next morning, yesterday\'s packed orders show as confirmed and dispatched orders show as packed. Click the line that caused it.',
      code: `public enum Status { PLACED, CONFIRMED, PACKED, DISPATCHED }

@Entity
@Table(name = "orders")
public class Order {
    @Id @GeneratedValue
    private Long id;
    private Status status;
    private String orderNumber;
}`,
      bugLines: [8],
      fix: 'Map the enum by name: `@Enumerated(EnumType.STRING) private Status status;` (or by a stable code with `@EnumeratedValue`). Then migrate the existing ordinal values with a Flyway script before deploying the new constant.',
      why: 'Without `@Enumerated`, Jakarta Persistence stores the ordinal. Inserting `CONFIRMED` at position 1 shifts `PACKED` from 1 to 2, so every stored 1 now reads as `CONFIRMED`.',
    },
    {
      id: 'l6-1-t3',
      type: 'design',
      prompt:
        'The `order_line` table of `order-service` gets 40,000 rows in a nightly import and about 30 rows a second at the evening peak. Keys never leave the service; customers see order numbers such as `RR-PNQ-2027-000123`. Which primary key do you choose?',
      options: [
        { text: '`IDENTITY` (`bigint generated by default as identity`)', correct: false, why: 'It works, but every insert becomes its own round trip and JDBC batching is switched off, which makes the nightly import tens of times slower.' },
        { text: 'A pooled `SEQUENCE` with `allocationSize = 50` and `increment by 50` in the Flyway script', correct: true, why: 'Right. An 8-byte key, one `nextval` per 50 rows, and inserts that batch. Gaps after restarts do not matter because the key is internal.' },
        { text: 'A random UUID (version 4)', correct: false, why: 'No round trip, but 16-byte keys that land on random index pages, which bloats and slows the index as the table grows.' },
        { text: 'UUID version 7 from `@UuidGenerator`', correct: false, why: 'A reasonable choice when keys are created by several services or offline clients. Here nothing needs that, so you pay 16 bytes per key and per foreign key for no gain.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Leaving enums without `@Enumerated`, so they are stored as ordinals.',
      fix: 'Use `@Enumerated(EnumType.STRING)` or `@EnumeratedValue` codes, and add a check constraint in the Flyway script. Never reorder constants of an ordinal-mapped enum.',
    },
    {
      mistake: 'Using `IDENTITY` everywhere, then wondering why batch inserts are slow even with `hibernate.jdbc.batch_size` set.',
      fix: 'Hibernate silently disables insert batching for `IDENTITY`. Use a pooled `SEQUENCE` on PostgreSQL, or UUID version 7 when keys must be created outside the database.',
    },
    {
      mistake: 'Writing `create sequence orders_seq;` in Flyway while the entity says `allocationSize = 50`.',
      fix: 'Keep them equal: `create sequence orders_seq increment by 50;`. With the default mismatch strategy (`EXCEPTION`) Hibernate refuses to start, which is better than duplicate keys, but the fix belongs in the migration.',
    },
    {
      mistake: 'Running `spring.jpa.hibernate.ddl-auto=update` in production.',
      fix: 'Let Flyway own every schema change and set `ddl-auto=validate`, so a mapping that does not match the tables stops the deploy instead of altering a live table.',
    },
    {
      mistake: 'Storing rupees in `double`, or in `BigDecimal` without precision and scale.',
      fix: 'Use `BigDecimal` with `@Column(precision = 12, scale = 2)` or `long` paise, and round with `RoundingMode.HALF_EVEN` as in lesson 1.5.',
    },
    {
      mistake: 'Trying to make an entity a record.',
      fix: 'Records work as `@Embeddable` value objects and as query projections. Entities need a no-argument constructor and mutable fields, so they stay classes.',
    },
  ],
  production:
    'In a real `order-service` the schema lives in Flyway scripts and Hibernate only validates it, so sequences, check constraints and `numeric(12,2)` columns are written by hand and reviewed like code. The key strategy is a performance decision you cannot cheaply reverse: switching a large table from `IDENTITY` to a sequence later means a migration, a new sequence positioned above the current maximum, and a deploy with care. Teams usually choose a pooled sequence for internal tables and UUID version 7 where IDs are minted at the edge (mobile apps creating carts offline, several services writing the same table). Keep surrogate keys internal: expose `RR-PNQ-2027-000123` or a UUID in URLs, because sequential numeric IDs invite enumeration attacks such as the leaked order list in lesson 8.6. Put `@Version` on every aggregate root you update, so concurrent edits fail loudly instead of overwriting each other. Fill `created_by` from the authenticated principal (lesson 8.3), not from a request parameter, and store times as `timestamptz` through `Instant`, which keeps Pune, Bengaluru and Hyderabad dark stores on one clock.',
  deeper:
    'Hibernate offers two pooled optimisers: `pooled` (the default, the sequence value is the top of the block) and `pooled-lo` (the value is the bottom). Switch with `hibernate.id.optimizer.pooled.preferred=pooled-lo` if another system also inserts rows and reads the sequence as "next free key". Since Hibernate 6 an unnamed generator uses one sequence per table (`orders_seq`), not a shared `hibernate_sequence`; the setting `hibernate.id.db_structure_naming_strategy` (`standard` by default) can bring back the older naming when you migrate a Boot 2 schema. Jakarta Persistence 3.2 lets you declare `@SequenceGenerator` at package level and makes its `name` optional. For a business key that must be unique, add Hibernate\'s `@NaturalId` on `orderNumber`: Hibernate can then load an order by that key and cache the key-to-id mapping, which saves a query on hot lookups. PostgreSQL `jsonb` columns map with `@JdbcTypeCode(SqlTypes.JSON)` on a record or `Map` field, which is handy for a delivery-address snapshot but not for anything you filter on often.',
  interview: {
    answer:
      'I map entities with field access, a protected no-argument constructor and a table name like `orders`, and I let Flyway own the schema with `ddl-auto=validate`. For keys on PostgreSQL I use a pooled sequence with an allocation size of 50, because one `nextval` covers 50 rows and inserts stay batchable; `IDENTITY` forces an immediate insert per entity and disables batching. If IDs are created outside the database, I use time-ordered UUID version 7. Money is a record embeddable with `BigDecimal`, enums are stored as strings or stable codes, never ordinals, and every aggregate root gets a `@Version` column plus audit fields filled by Spring Data auditing.',
    followUps: [
      {
        q: 'Why not use the primary key as the order number customers see?',
        a: 'Sequence gaps are normal after restarts and rollbacks, and sequential IDs are easy to enumerate. A separate business key such as `RR-PNQ-2027-000123`, with a unique constraint, can follow its own format and rules.',
      },
      {
        q: 'What exactly does `@Version` change in the SQL?',
        a: 'Hibernate adds the version to the `SET` clause and to the `WHERE` clause: `update orders set ..., version=1 where id=? and version=0`. If no row matches, someone else changed it first and Hibernate throws an optimistic-lock exception.',
      },
    ],
  },
  recall: {
    line: 'Entity = class to table; pooled SEQUENCE (50) over IDENTITY; UUID v7 when keys are minted outside the DB; enums as strings; Money as a record embeddable; @Version on every aggregate.',
    cards: [
      { front: 'Why does `IDENTITY` disable JDBC insert batching in Hibernate?', back: 'Hibernate must return the generated key from `persist()`, and only the database knows it, so each `INSERT` runs at once instead of waiting to be batched at flush.' },
      { front: 'With the pooled optimiser and `allocationSize = 50`, what does a `nextval` result of 51 mean?', back: 'It is the top of a block: Hibernate may hand out keys 2 to 51 without another round trip.' },
      { front: 'How does Jakarta Persistence store an enum field with no `@Enumerated`?', back: 'As its ordinal (0, 1, 2), which breaks stored data as soon as someone reorders or inserts a constant. Use `EnumType.STRING` or `@EnumeratedValue`.' },
      { front: 'What does Jakarta Persistence 3.2 allow for records?', back: 'A record can be an `@Embeddable` value type (for example `Money`) and a query result, but not an entity.' },
    ],
  },
  quick: [
    {
      id: 'l6-1-q1',
      type: 'single',
      prompt: 'Which mapping lets Hibernate batch 1,000 inserts into a few JDBC round trips on PostgreSQL?',
      options: [
        { text: '`@GeneratedValue(strategy = GenerationType.SEQUENCE)` with a pooled sequence', correct: true, why: 'Keys are known before the insert, so inserts wait for flush and batch.' },
        { text: '`@GeneratedValue(strategy = GenerationType.IDENTITY)`', correct: false, why: 'Each insert runs immediately to fetch its key; batching is disabled.' },
        { text: '`@GeneratedValue(strategy = GenerationType.TABLE)`', correct: false, why: 'A table generator needs row locks and extra transactions and performs worst of all.' },
      ],
    },
    {
      id: 'l6-1-q2',
      type: 'multi',
      prompt: 'Which statements about the recorded `order-mapping` run are true? Select all that apply.',
      options: [
        { text: 'The `UPDATE` contains `where id=? and version=?`.', correct: true, why: 'That is how `@Version` detects concurrent changes.' },
        { text: 'The `UPDATE` includes `created_at` and `created_by`.', correct: false, why: 'Both are `updatable = false`, so Hibernate leaves them out.' },
        { text: 'Hibernate generated a check constraint for `payment_mode`.', correct: true, why: '`check ((payment_mode in (\'C\',\'D\',\'U\')))` from the `@EnumeratedValue` codes.' },
        { text: 'The rupee amount column is `numeric(12,2)`.', correct: true, why: 'From `precision = 12, scale = 2` on the embeddable, renamed to `total_amount`.' },
      ],
    },
    {
      id: 'l6-1-q3',
      type: 'short',
      prompt: 'Which `spring.jpa.hibernate.ddl-auto` value should a production service use when Flyway owns the schema?',
      accept: ['validate', '/^(spring\\.jpa\\.hibernate\\.ddl-auto\\s*=\\s*)?validate$/i'],
      answer: '`validate`: Hibernate checks the mapping against the tables at start-up and changes nothing.',
      why: '`update` and `create` alter or drop live tables; `none` skips the check that catches a missing column before traffic arrives.',
    },
  ],
  refs: [
    { title: 'Hibernate ORM 7.4 User Guide: identifier generators and optimisers', url: 'https://docs.hibernate.org/orm/7.4/userguide/html_single/' },
    { title: 'Jakarta Persistence 3.2 specification', url: 'https://jakarta.ee/specifications/persistence/3.2/' },
    { title: 'Spring Data JPA reference: auditing', url: 'https://docs.spring.io/spring-data/jpa/reference/auditing.html' },
  ],
};

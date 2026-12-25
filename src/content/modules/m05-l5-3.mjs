// Lesson 5.3 · Migrations with Flyway
export default {
  id: 'l5-3',
  num: '5.3',
  title: 'Migrations with Flyway',
  minutes: 60,
  label: 'Core',
  prereqs: ['l5-1', 'l3-1'],
  simple:
    'A migration is a numbered SQL script that changes the database, applied once and recorded in a history table, so every environment ends up with the same tables. Flyway runs the scripts when the service starts and refuses to start if an applied script was edited. Changing a busy table without downtime takes several small steps spread over several releases.',
  analogy: {
    text:
      'Flyway\'s history table is the municipal register of approved works for the Baner dark store. Every approved change, V1 the cold room and V2 the racks, gets a numbered page with a seal. The inspector who visits at opening time compares your drawings with the register and refuses to let you open if page 1 has been altered; a correction gets a new page. Renovating while the store stays open happens in stages: build the new cold room beside the old one, move the stock across trolley by trolley, and demolish the old room only when nothing uses it.',
    limit:
      'A register only records work. Flyway also carries it out, inside a transaction on PostgreSQL, so a failed script leaves no trace, except statements that cannot run in a transaction, such as `CREATE INDEX CONCURRENTLY`.',
  },
  how: `#### Versioned and repeatable migrations

A versioned migration is named \`V<version>__<description>.sql\`, with two underscores; an underscore inside the version is a dot, so \`V2_1__add_product_category.sql\` is version 2.1 and sorts between 2 and 3. Boot looks in \`classpath:db/migration\` (\`src/main/resources/db/migration\`) unless you set \`spring.flyway.locations\`. A repeatable migration, \`R__<description>.sql\`, has no version: Flyway re-applies it whenever its checksum changes, after the pending versioned ones. Use repeatables for views, functions and grants, written with \`create or replace\`.

In Boot 4, add \`spring-boot-starter-flyway\` and, for PostgreSQL, \`org.flywaydb:flyway-database-postgresql\` (Flyway 12.11.0 is managed). The \`flywayInitializer\` bean calls \`Flyway.migrate()\` during start-up, and Boot makes the JPA \`EntityManagerFactory\`, \`JdbcTemplate\` and \`NamedParameterJdbcTemplate\` (behind \`JdbcClient\`) depend on it; your own beans get the same ordering with \`@DependsOnDatabaseInitialization\`. So \`spring.jpa.hibernate.ddl-auto=validate\` checks the migrated schema (lesson 6.1). Each start-up logs \`Using PostgreSQL 19.0 which is newer than the version Flyway has been verified with. The latest verified version of PostgreSQL is 18.\` (the recorded run shows it once). Flyway works, but it warns you that this combination is untested, so run your migrations in CI on the exact server version.

#### The history table

\`flyway_schema_history\` gets one row per applied script: \`installed_rank\`, \`version\`, \`description\`, \`type\`, \`script\`, \`checksum\` (a CRC32 of the file), who ran it, when, how long it took and \`success\`. A repeatable gets a new row each time it is re-applied: the recorded table lists \`available stock\` at ranks 3 and 5, with different checksums. On every start-up \`spring.flyway.validate-on-migrate=true\` (the default) compares the checksums of applied migrations with the files in \`spring.flyway.locations\` before anything runs.

#### What Flyway refuses

| Situation | Recorded result | Fix |
|---|---|---|
| An applied script was edited | \`Migration checksum mismatch for migration version 1\` and the service does not start | revert the file; put the change in a new version |
| An older version arrives after a newer one ran | \`Detected resolved migration not applied to database: 2.1\` | renumber it; \`spring.flyway.out-of-order=true\` only as a deliberate exception |
| A script fails | \`... failed! Changes successfully rolled back.\` | fix forward with a new script |

Each migration runs in its own transaction (\`spring.flyway.group=false\` is the default). In release 3 of the recorded run, V3 committed, then the repeatable view failed with \`cannot change name of view column "available" to "name"\` (\`CREATE OR REPLACE VIEW\` may only add columns at the end) and was rolled back. The service refused to start with the schema at version 3 and the old view: a half-applied release. Because PostgreSQL DDL is transactional, the failed script left nothing behind, and the corrected repeatable applied on the next start. Never edit a versioned script once any shared environment has run it: Flyway cannot know what the old version did there, so the checksum check stops you. \`flyway repair\` realigns checksums and removes failed entries; it is a deliberate tool for a person who has checked every environment, not a way to silence the error.

#### Expand and contract

During a rolling deploy, old and new versions of \`order-service\` run side by side, so every intermediate schema must work for both. Moving order totals from rupees to paise therefore takes several releases.

{{diagram:l5-3-expand}}

The recorded \`expand-contract.sql\` shows why each step has its shape. Changing the column type in one statement rewrote all 200,000 rows into a new data file while holding \`AccessExclusiveLock\`, which blocks even \`SELECT\`, until commit. Adding a nullable \`total_paise\` column was a catalogue change: no rewrite, no scan. A trigger filled \`total_paise\` for rows written by the old version. The backfill updated 50,000 rows per transaction, four batches, so row locks were short and progress survived an interruption. Making the column \`NOT NULL\` directly scanned the table under \`AccessExclusiveLock\`; adding \`check (total_paise is not null) not valid\` took no scan, \`validate constraint\` scanned once under \`ShareUpdateExclusiveLock\`, which allows reads and writes, and \`set not null\` then used the validated check instead of scanning. Dropping the old column a release later was again a catalogue change.

#### The lock queue behind an ALTER

Most \`ALTER TABLE\` forms need \`ACCESS EXCLUSIVE\`, which conflicts with every other lock, including the \`ACCESS SHARE\` of a plain \`SELECT\`. An \`ALTER\` that waits also blocks everyone who arrives after it, and by default it waits for ever (\`lock_timeout = 0\`). In the recorded \`lock-queue.sh\`, an analyst's session sat idle in a transaction for 6 seconds after reading \`product\`; the migration waited 6.0 s, and the checkout's one-row price lookup waited 6.0 s behind the migration. With \`lock_timeout = 1s\`, the migration gave up after 1.0 s, so the checkout waited 1.0 s at most, and the retry after the forgotten transaction ended finished at once. Start risky migrations with \`set lock_timeout = '2s';\` and let the deploy retry.

#### CREATE INDEX CONCURRENTLY under Flyway

\`CREATE INDEX CONCURRENTLY\` builds an index without blocking writes, but cannot run inside a transaction; Flyway detects it and runs that script \`[non-transactional]\`. With Flyway's default PostgreSQL lock, a transactional advisory lock held in a separate open transaction, the build waits for that transaction for ever. The recorded sessions show it: Flyway's lock session \`idle in transaction\` holding an \`ExclusiveLock\`, and the index build \`Lock:virtualxid\`, blocked by it. Set \`spring.flyway.postgresql.transactional-lock=false\` (Flyway's documentation recommends it for this statement), keep each concurrent build in a migration of its own, and make it safe to re-run with \`drop index concurrently if exists\`, because a cancelled build leaves an \`INVALID\` index behind. Mixing it with a transactional statement fails: \`Detected both transactional and non-transactional statements within the same migration (even though mixed is false)\`.

#### Flyway or Liquibase

| | Flyway | Liquibase |
|---|---|---|
| Unit of change | a versioned SQL (or Java) file | a changeset (id and author) in a changelog: XML, YAML, JSON or formatted SQL |
| Order | version number | position in the changelog |
| History | \`flyway_schema_history\` | \`DATABASECHANGELOG\` and \`DATABASECHANGELOGLOCK\` |
| Rollback | write a forward fix; Community has no undo | \`rollback\` blocks per changeset |
| Boot 4 | \`spring-boot-starter-flyway\` | \`spring-boot-starter-liquibase\` |
| Licence | Apache 2.0 (Flyway 12.11.0) | FSL-1.1-ALv2 from Liquibase Community 5.0 |`,
  diagrams: [
    {
      id: 'l5-3-expand',
      type: 'timeline',
      title: 'Expand and contract: rupees to paise over four releases',
      desc:
        'Two lanes, the schema and the running versions of order-service, over four releases. Release 1 expands the schema by adding a nullable total_paise column and a trigger, while version 1 still writes rupees and the trigger fills paise. Release 2 backfills old rows in batches of 50,000 while version 2 writes both columns. Release 3 adds a NOT VALID check, validates it and sets NOT NULL, while version 3 reads paise. Release 4 contracts the schema by dropping the rupee column and the trigger, once versions 1 and 2 have stopped running.',
      lanes: [
        { id: 'db', label: 'Schema' },
        { id: 'app', label: 'order-service' },
      ],
      events: [
        { lane: 'db', at: 0, label: 'expand: add total_paise, trigger', kind: 'ok' },
        { lane: 'app', at: 0, label: 'v1 writes rupees', kind: 'wait' },
        { lane: 'db', at: 1, label: 'backfill 4 × 50,000 rows', kind: 'commit' },
        { lane: 'app', at: 1, label: 'v2 writes both', kind: 'ok' },
        { lane: 'db', at: 2, label: 'check not valid, validate, set not null', kind: 'commit' },
        { lane: 'app', at: 2, label: 'v3 reads paise', kind: 'ok' },
        { lane: 'db', at: 3, label: 'contract: drop total, trigger', kind: 'rollback' },
        { lane: 'app', at: 3, label: 'v1 and v2 gone', kind: 'ok' },
      ],
    },
  ],
  example: {
    intro:
      'Four recorded runs on PostgreSQL 19.0. `catalogue-service` starts six times while its migration folder changes as it would across releases. A second service hangs on `CREATE INDEX CONCURRENTLY` until the stuck statement is cancelled. A psql script moves order totals from rupees to paise with evidence of every lock and scan, and three psql sessions show the lock queue that a waiting `ALTER TABLE` creates.',
    tabs: [
      { label: 'Flyway across releases', example: 'm05/l5-3/flyway-history' },
      { label: 'CREATE INDEX CONCURRENTLY', example: 'm05/l5-3/flyway-concurrently' },
      { label: 'Expand and contract', example: 'm05/l5-3/expand-contract' },
      { label: 'The lock queue', example: 'm05/l5-3/lock-queue' },
    ],
    after:
      'In the release run, look at what each start-up did with the history: release 2 changed nothing, release 3 applied V3 and then failed on the view, so the next start applied only the corrected repeatable, and the edited V1 and the late V2_1 were refused before any SQL ran. The out-of-order run applied 2.1 at rank 6, after V3, which is why such a database can differ from a fresh one. In the concurrent-index run, read the session table: the service is waiting for itself. In the expand-and-contract run, compare the lock and the `full_scans` column for the two ways to reach `NOT NULL`. In the lock-queue run, the one-row price lookup waited 6.0 seconds although it never touched the column being added.',
  },
  tryIt: [
    {
      id: 'l5-3-t1',
      type: 'predict',
      prompt:
        '`V1__create_product.sql` has run in development, staging and production. A developer changes `name varchar(100)` to `varchar(200)` in that file and deploys `catalogue-service` to staging. What happens at start-up?',
      options: [
        { text: 'Validation fails with a checksum mismatch for version 1, and the service does not start.', correct: true, why: 'Right. `validate-on-migrate` compares the CRC32 of the file with the stored checksum before migrating, exactly as in the recorded run.' },
        { text: 'Flyway runs V1 again and widens the column.', correct: false, why: 'Versioned migrations run once. Flyway never re-runs an applied version; only repeatables are re-applied when they change.' },
        { text: 'Flyway skips V1 silently because it is already applied.', correct: false, why: 'That would let environments drift apart unnoticed, which the checksum exists to prevent.' },
        { text: 'The service starts, and Hibernate widens the column.', correct: false, why: 'With `ddl-auto=validate` Hibernate only checks the schema, and Flyway fails before Hibernate starts.' },
      ],
    },
    {
      id: 'l5-3-t2',
      type: 'order',
      prompt: 'Put the steps of moving `customer_order.total` (rupees) to a non-null `total_paise` in a safe order for a live service.',
      items: [
        'Add `total_paise bigint` as a nullable column',
        'Deploy code that writes both columns, with a trigger covering old instances',
        'Backfill old rows in batches, committing after each batch',
        'Add `check (total_paise is not null) not valid`, then `validate constraint`',
        'Run `alter column total_paise set not null` and switch reads to paise',
        'In a later release, drop the trigger and the `total` column',
      ],
      why: 'Each step leaves a schema that both the running and the next version can use: expand first, fill the data without long locks, prove the rule cheaply, and contract only when nothing reads the old column. The recorded run measured 0 scans for `set not null` after the validated check.',
    },
    {
      id: 'l5-3-t3',
      type: 'command',
      prompt: 'Write the `application.properties` line that stops Flyway\'s default PostgreSQL lock from blocking a `CREATE INDEX CONCURRENTLY` migration.',
      accept: ['spring.flyway.postgresql.transactional-lock=false', '/^spring\\.flyway\\.postgresql\\.transactional-?lock\\s*[=:]\\s*false$/i'],
      answer: '`spring.flyway.postgresql.transactional-lock=false`, so Flyway uses a session-level advisory lock instead of one held in an open transaction.',
      why: 'The index build waits for every transaction that was open when it started, including Flyway\'s own lock transaction, which waits for the build: the recorded start-up hung until the statement was cancelled.',
    },
  ],
  mistakes: [
    {
      mistake: 'Editing a migration that already ran somewhere, "because it is only a small fix".',
      fix: 'Leave applied scripts unchanged and add a new version. Other environments ran the old content, and the checksum check stops every start-up until someone reverts or repairs.',
    },
    {
      mistake: 'Running `flyway repair` or turning off `validate-on-migrate` to make a red deploy green.',
      fix: 'Find out why validation failed first. Repair only after a person has confirmed that every environment really has the schema the files describe.',
    },
    {
      mistake: 'Backfilling a big table with one `UPDATE` in one transaction.',
      fix: 'Update in batches (50,000 rows in the recorded run), commit after each, make the job resumable, and pause between batches if replicas fall behind.',
    },
    {
      mistake: 'Running `ALTER TABLE` on a hot table without a lock timeout.',
      fix: 'Start the script with `set lock_timeout = \'2s\';`, retry the deploy, run it outside the evening peak, and look for sessions left idle in a transaction first.',
    },
    {
      mistake: 'Putting `CREATE INDEX CONCURRENTLY` in a migration with other statements, or with Flyway\'s default transactional lock.',
      fix: 'One concurrent index per migration, `spring.flyway.postgresql.transactional-lock=false`, and `drop index concurrently if exists` first, because a cancelled build leaves an `INVALID` index.',
    },
    {
      mistake: 'Renaming or dropping a column in the same release that stops using it.',
      fix: 'Old instances still run during the rolling deploy. Expand first, switch the code, and contract in a later release.',
    },
  ],
  production:
    'Give every database one owner: the service whose migrations create it. Small services run Flyway at start-up; when many instances start together, Flyway\'s advisory lock lets one migrate while the others wait (`spring.flyway.lock-retry-count`, 50 by default). Larger teams run migrations as a separate pipeline step or Kubernetes job before the new version rolls out, which keeps start-up fast and makes a failed migration a failed deploy rather than a crash loop. Run migrations with an owner role (`spring.flyway.user` and `spring.flyway.password`) and let the service connect as a role that can only read and write rows. Keep `spring.flyway.clean-disabled=true`, the default, everywhere: `clean` drops every object in the schema. In CI, apply all migrations to an empty PostgreSQL 19 and to a copy of the production schema, and review each script for the lock it takes and how long it holds it. Schedule expand steps before the code that needs them and contract steps after the old version is gone, take a backup or check point-in-time recovery before destructive changes, and track Flyway releases: the PostgreSQL 19 warning disappears only when Flyway verifies that version.',
  deeper:
    'PostgreSQL 11 and later add a column with a constant default without rewriting the table (the default is stored in the catalogue), but a volatile default such as `clock_timestamp()` still rewrites every row. Changing a column type rewrites the table unless the new type is binary-compatible, for example a wider `varchar(n)` or `numeric` with more precision and the same scale. `CREATE INDEX CONCURRENTLY` scans the table twice and waits for older transactions between phases, so it takes longer than a normal build and can be slowed by long-running sessions. Flyway also supports Java migrations (`BaseJavaMigration`), useful for a backfill with logic that SQL expresses badly; callbacks such as `afterMigrate.sql`; `baseline-on-migrate` for adopting an existing database; and `spring.flyway.init-sqls` to run statements, such as a lock timeout, on each Flyway connection. If you need several datasources, `@FlywayDataSource` points Flyway at a specific one. Liquibase\'s formatted SQL (`--changeset purvam:5`) gives you its rollback, labels and contexts while you still write plain PostgreSQL.',
  interview: {
    answer:
      'I use expand and contract, because during a rolling deploy the old and new versions run together, so every intermediate schema must work for both. The first migration only adds, for example a nullable column, which PostgreSQL does as a catalogue change. Then the code writes both shapes, and I backfill old rows in batches, committing each batch so locks stay short. To make the column NOT NULL, I add a NOT VALID check, validate it under a lock that still allows writes, and then set NOT NULL, which skips the scan. A later release drops the old column. Every migration sets a lock timeout and the deploy retries, because an ALTER waiting behind one long transaction blocks every query on that table.',
    followUps: [
      {
        q: 'Someone edited an applied Flyway script and staging will not start. What do you do?',
        a: 'Revert the file to what ran, and put the change into a new version. I would run `repair` only if the edit was harmless and I had checked that every environment matches.',
      },
      {
        q: 'Flyway or Liquibase?',
        a: 'Flyway when the team writes plain PostgreSQL and wants simple version ordering; Liquibase when it needs database-neutral changesets, rollback blocks or contexts. I would also check the licence: Liquibase Community moved to FSL with 5.0.',
      },
    ],
  },
  recall: {
    line: 'V<version>__ runs once, R__ re-runs on change; checksums stop edits; expand, backfill in batches, validate a NOT VALID check, contract later; lock_timeout on every ALTER; CREATE INDEX CONCURRENTLY alone and with transactional-lock=false.',
    cards: [
      { front: 'What does `flyway_schema_history` store, and how does Flyway use it at start-up?', back: 'One row per applied script with version, description, checksum and success. With `validate-on-migrate` it compares stored checksums with the files and refuses to migrate on a mismatch.' },
      { front: 'How do you make a big column `NOT NULL` without a long `ACCESS EXCLUSIVE` scan?', back: 'Add `check (col is not null) not valid`, run `validate constraint` (a `SHARE UPDATE EXCLUSIVE` lock), then `set not null`, which uses the validated check; drop the check afterwards.' },
      { front: 'Why can a waiting `ALTER TABLE` stop simple `SELECT` queries?', back: 'It queues for `ACCESS EXCLUSIVE`, and later lock requests on the table queue behind it. A `lock_timeout` makes it give up instead of blocking everyone.' },
      { front: 'Why did the recorded `CREATE INDEX CONCURRENTLY` migration hang?', back: 'Flyway held its advisory lock in an open transaction, and the concurrent build waits for all open transactions. Fix: `spring.flyway.postgresql.transactional-lock=false`.' },
    ],
  },
  quick: [
    {
      id: 'l5-3-q1',
      type: 'single',
      prompt: 'What does Flyway do with `R__available_stock.sql` when its content changes?',
      options: [
        { text: 'Re-applies it after any pending versioned migrations, and records a new history row', correct: true, why: 'Repeatables have no version; a changed checksum triggers re-application, as rank 5 in the recorded history shows.' },
        { text: 'Refuses to start with a checksum mismatch', correct: false, why: 'That happens to versioned migrations; repeatables are designed to change.' },
        { text: 'Ignores it until you run `flyway repair`', correct: false, why: 'Repair realigns history; it is not needed for repeatables.' },
        { text: 'Applies it before the versioned migrations', correct: false, why: 'Repeatables run after all pending versioned migrations.' },
      ],
    },
    {
      id: 'l5-3-q2',
      type: 'multi',
      prompt: 'Which of these changes to the 200,000-row `customer_order` table avoided both a rewrite and a full scan in the recorded run? Select all that apply.',
      options: [
        { text: '`alter table ... add column total_paise bigint`', correct: true, why: 'A nullable column is a catalogue change: same data file, 0 scans.' },
        { text: '`alter table ... add constraint ... check (...) not valid`', correct: true, why: '`NOT VALID` skips checking existing rows; 0 scans.' },
        { text: '`alter table ... alter column total type bigint using ...`', correct: false, why: 'It rewrote every row into a new data file under `AccessExclusiveLock`.' },
        { text: '`alter table ... alter column total_paise set not null` after the validated check', correct: true, why: 'PostgreSQL used the validated check as proof: 0 scans.' },
        { text: '`alter table ... validate constraint ...`', correct: false, why: 'It scans the table once, but only under `ShareUpdateExclusiveLock`, so reads and writes continue.' },
      ],
    },
    {
      id: 'l5-3-q3',
      type: 'short',
      prompt: 'Which Flyway table records every applied migration?',
      accept: ['flyway_schema_history', '/^"?(public\\.)?"?flyway_schema_history"?$/i'],
      answer: '`flyway_schema_history` (change it with `spring.flyway.table`).',
      why: 'One row per applied script with its checksum; Flyway reads it on every start-up to decide what to run and to validate what already ran.',
    },
  ],
  refs: [
    { title: 'Flyway documentation: migrations', url: 'https://documentation.red-gate.com/flyway/flyway-concepts/migrations' },
    { title: 'Spring Boot how-to: database initialisation with Flyway and Liquibase', url: 'https://docs.spring.io/spring-boot/how-to/data-initialization.html' },
    { title: 'PostgreSQL documentation: ALTER TABLE', url: 'https://www.postgresql.org/docs/current/sql-altertable.html' },
  ],
};

// Lesson 5.1 · PostgreSQL for Java developers
export default {
  id: 'l5-1',
  num: '5.1',
  title: 'PostgreSQL for Java developers',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-5', 'l4-5'],
  simple:
    'PostgreSQL holds every Rasoi Rush order, stock count and payment. Exact types for money and time, plus constraints that reject bad rows, keep the data right even when the Java code has a bug. An index decides whether a query reads twenty rows or two hundred thousand, and `EXPLAIN` shows you which of the two happened.',
  analogy: {
    text:
      'Think of the paper records at the Baner dark store. The table is the day book, written in the order things happen. A composite index is a separate register sorted by customer and then by date, so Ananya\'s last twenty orders sit together on one page instead of being scattered through the day book. A partial index is a register of open orders only. A covering index copies the order total into the register, so the clerk never walks back to the day book. `EXPLAIN (ANALYZE, BUFFERS)` is the clerk\'s note of how many pages were turned to answer the question.',
    limit:
      'A paper register is updated at the end of the day. A PostgreSQL index is updated inside the same transaction as the row, so every extra index makes every insert, and many updates, slower.',
  },
  how: `#### Running PostgreSQL 19 locally

Use the official \`postgres:19\` image; the Docker tab in the worked example has the commands. Two details changed with the PostgreSQL 18 images. The data directory (\`PGDATA\`) is now version-specific, \`/var/lib/postgresql/19/docker\`, and the image declares its volume at \`/var/lib/postgresql\`. Mount your named volume there: the old habit of mounting \`/var/lib/postgresql/data\` leaves the real data in an anonymous volume that vanishes when the container is re-created. The server defaults that matter in this module are \`max_connections = 100\`, \`shared_buffers = 128MB\` and \`work_mem = 4MB\` (per sort or hash step, per query). \`pg_stat_statements\` works only if it is listed in \`shared_preload_libraries\` at start-up.

#### Column types for Java values

| Java | PostgreSQL | Why |
|---|---|---|
| \`BigDecimal\` rupees | \`numeric(12,2)\` | exact decimal arithmetic |
| \`long\` paise | \`bigint\` | exact and compact; format as rupees at the edge |
| \`OffsetDateTime\` | \`timestamptz\` | an instant, stored in UTC, shown in the session's \`TimeZone\` |
| \`UUID\` | \`uuid\` | 16 bytes; \`uuidv7()\` keys are time-ordered |
| JSON as \`String\` | \`jsonb\` | parsed and indexable, for optional attributes |
| \`String\` | \`text\` | \`varchar(n)\` is \`text\` plus a length check, not faster |

The recorded \`types.sql\` run shows why each choice matters. \`0.10::float8 + 0.20::float8 = 0.30\` is false, while the \`numeric\` version is true. Casting 2.345 to \`numeric(12,2)\` gives 2.35 and 2.355 gives 2.36: PostgreSQL rounds half away from zero, but Rasoi Rush rounds \`HALF_EVEN\` in Java (lesson 1.5), so round in Java before you write. Ananya's Diwali order printed as \`2027-10-25 20:00:00+05:30\` in an IST session and \`14:30:00+00\` in a UTC session: one instant, two displays. Cast the same literal to \`timestamp\` and the offset is silently dropped. The JDBC driver (pgjdbc 42.7.15) reads \`timestamptz\` with \`rs.getObject(i, OffsetDateTime.class)\` but refuses \`Instant\` in \`setObject\`, so convert at the boundary.

\`uuidv7()\` (PostgreSQL 18 and later) starts each key with a millisecond timestamp. In the run, 1,000 such keys were always increasing, and a primary key on 100,000 of them took 3,104 kB against about 4,472 kB for random version 4 keys: new keys land on the rightmost leaf page instead of splitting pages all over the index. \`jsonb\` stores parsed JSON, so key order is lost and the last duplicate key wins. Query it with containment, \`attributes @> '{"diet": "veg"}'\`, which a GIN index can serve, and bind it from JDBC with a \`?::jsonb\` cast.

#### Constraints are the last line of defence

\`NOT NULL\`, \`CHECK\`, \`UNIQUE\` and foreign keys run inside the database for every client: the service, a migration, an analyst's script. Each failure carries a SQLSTATE that Spring turns into an exception: 23505 becomes \`DuplicateKeyException\`, and 23502, 23503 and 23514 become \`DataIntegrityViolationException\`. The Diwali constraint \`check (reserved between 0 and on_hand)\` rejected a 21st reservation against 20 packs in the run. It cannot stop two buyers from both seeing the last pack (lesson 5.4), but it turns a silent oversell into a loud error.

#### Indexes that match the query

A B-tree index keeps its keys sorted, so it serves equality, ranges and \`ORDER BY\`, forwards or backwards. Put the equality columns first and the sort or range column next: \`(customer_id, placed_at desc)\` answers "Ananya's newest 20 orders" with one descent of the tree and 20 entries.

{{diagram:l5-1-index}}

| Index | Example | Use it when | Recorded size (200,000 rows) |
|---|---|---|---|
| Composite | \`(customer_id, placed_at desc)\` | filter on the leading columns, sort on the next | 6,184 kB |
| Partial | \`(store_code, placed_at) where status = 'PLACED'\` | queries always target a small subset | 16 kB |
| Covering | \`(store_code, placed_at, id) include (total)\` | the query needs only indexed columns | wider entries |
| GIN | \`using gin (attributes jsonb_path_ops)\` | \`jsonb\` containment | slower writes |

Every insert writes to each index on the table (a partial index only when the row matches its condition), and so does every update that changes an indexed column. Index the queries you run, not every column.

#### Reading EXPLAIN (ANALYZE, BUFFERS)

\`EXPLAIN\` prints the plan as a tree; read it from the innermost node outwards. Each node shows the planner's estimate, \`cost=startup..total rows width\`, and with \`ANALYZE\` the measured \`actual time\`, \`rows\` and \`loops\`. \`ANALYZE\` really runs the statement, so wrap an \`UPDATE\` in \`begin; ... rollback;\`. \`Buffers: shared hit=23 read=3\` counts 8 kB pages found in shared buffers (hit) or fetched from the operating system (read). Since PostgreSQL 18, \`ANALYZE\` reports buffers by default and prints average rows such as \`rows=20.00\`. Compare pages rather than milliseconds: timings swing with the cache, while pages show the work. In the run, Ananya's history first needed a \`Seq Scan\` of 2,598 pages that discarded 199,900 rows (8.3 ms), then an \`Index Scan\` that touched 26 pages (0.06 ms). The covering index produced an \`Index Only Scan\` with \`Heap Fetches: 0\`, which needs \`VACUUM\` to have marked the table's pages all-visible.

#### Keyset pagination for big tables

\`OFFSET 40000 LIMIT 20\` must produce and throw away 40,000 rows. The recorded plan read all 50,000 Baner orders, sorted them in an external merge that spilled 2,456 kB to disk because the sort outgrew \`work_mem\`, passed 40,020 rows up to the \`Limit\`, and took 32 ms. The keyset version keeps the last row shown and seeks past it with a row comparison, \`(placed_at, id) < (:last_placed_at, :last_id)\`, which PostgreSQL uses as an \`Index Cond\`: 5 pages, 0.06 ms, the same 20 rows. The rules are short. Sort on a unique key (\`id\` breaks ties), index the filter and sort columns in that order, keep every sort direction the same so one row comparison works, and give up "jump to page N". On a 50-million-row table every page then costs the same; replace \`count(*)\` with the estimate in \`pg_class.reltuples\`, or drop the total.

#### Finding the queries worth fixing

\`pg_stat_statements\` groups statements by shape (\`customer_id = $1\`) and keeps calls, rows, time and blocks for the whole server. The run replayed 300 history page views: 2,598 blocks and 11 ms per call before the composite index, 23 blocks and 0.021 ms after. Sort by \`total_exec_time\` to find what costs the most overall, not the single slowest call.`,
  diagrams: [
    {
      id: 'l5-1-index',
      type: 'flow',
      title: 'One query, two plans: without and with the composite index',
      desc:
        'The query asks for the newest 20 orders of customer 1001. Top row, without an index: a sequential scan reads all 2,598 pages of the table and throws away 199,900 of its 200,000 rows, a top-N sort keeps the newest 20, and the result takes 8.3 ms. Bottom row, with an index on customer_id and placed_at descending: an index scan descends the tree once and reads 20 entries in order, fetches the matching rows from the table for 26 pages in total, needs no sort, and takes 0.06 ms.',
      cols: 4,
      rows: 2,
      nodes: [
        { id: 'q', label: 'Customer 1001', sub: 'newest 20 orders', kind: 'actor', at: [0, 0] },
        { id: 'seq', label: 'Seq Scan', sub: 'no index: 2,598 pages', kind: 'danger', at: [1, 0] },
        { id: 'sort', label: 'Sort', sub: 'top-N heapsort', kind: 'box', at: [2, 0] },
        { id: 'r1', label: '20 rows', sub: '8.3 ms', kind: 'state', at: [3, 0] },
        { id: 'ix', label: 'Index Scan', sub: '(customer_id, placed_at desc)', kind: 'box', at: [1, 1] },
        { id: 'heap', label: 'Table', sub: '26 pages total', kind: 'store', at: [2, 1] },
        { id: 'r2', label: '20 rows', sub: '0.06 ms, no sort', kind: 'state', at: [3, 1] },
      ],
      edges: [
        { from: 'q', to: 'seq', style: 'call' },
        { from: 'seq', to: 'sort', style: 'call' },
        { from: 'sort', to: 'r1', style: 'call' },
        { from: 'q', to: 'ix', label: 'with the index', style: 'call', fromSide: 'bottom', toSide: 'left' },
        { from: 'ix', to: 'heap', style: 'call' },
        { from: 'heap', to: 'r2', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Four recorded psql runs against PostgreSQL 19.0: the column types and constraints of the catalogue and inventory tables, four plans for the order history on 200,000 Diwali-season orders, offset against keyset paging, and `pg_stat_statements` before and after an index. Every file runs unchanged on your laptop with `psql`, against the container in the Docker tab or the `db` profile of `labs/infra/compose.yaml` (the `pg_stat_statements` run needs the `shared_preload_libraries` setting from the Docker tab); that is the offline way to practise all the SQL in this module.',
    tabs: [
      { label: 'Types and constraints', example: 'm05/l5-1/schema-types' },
      { label: 'EXPLAIN and indexes', example: 'm05/l5-1/explain-indexes' },
      { label: 'Offset vs keyset', example: 'm05/l5-1/keyset' },
      { label: 'pg_stat_statements', example: 'm05/l5-1/top-queries' },
      {
        label: 'PostgreSQL 19 in Docker',
        illustrative: true,
        code: {
          lang: 'bash',
          code: `# WSL 2 (Ubuntu), macOS or Linux: one PostgreSQL 19 container for the course
docker run -d --name rasoi-pg \\
  -e POSTGRES_USER=rasoi -e POSTGRES_PASSWORD=rasoi -e POSTGRES_DB=rasoi \\
  -p 5432:5432 --shm-size=256m \\
  -v rasoi-pgdata:/var/lib/postgresql \\
  postgres:19 -c shared_preload_libraries=pg_stat_statements

# psql inside the container (no local install needed)
docker exec -it rasoi-pg psql -U rasoi -d rasoi -c 'select version()'

# run a lesson's files from the current directory, test data first
cat orders.sql indexes.sql | docker exec -i rasoi-pg psql -U rasoi -d rasoi -X -q

# or the course's shared stack (profile db), and stop it with its data
docker compose -f labs/infra/compose.yaml --profile db up -d --wait
docker compose -f labs/infra/compose.yaml --profile "*" down -v`,
        },
        why: 'Docker cannot start in the build sandbox, so these commands were not run; the recorded examples used a PostgreSQL 19.0 server started from local binaries instead.',
      },
    ],
    after:
      'In the types run, read section 6 first: four bad writes, four SQLSTATEs, and nothing reached the table. In the plans, follow the buffer counts rather than the times: 2,598 pages for the sequential scan, 26 with the composite index, 3 with the partial index, 15 for a whole day of HSR Layout sales from the covering index with `Heap Fetches: 0`. The size list shows what indexes cost: the unique index on `order_no` is the largest at 11 MB, and the partial index is 16 kB because only 200 orders are open. In the keyset run, the offset plan sorted all 50,000 Baner orders and wrote temporary files to return 20 of them; the keyset plan read 5 pages, and the last query proves both returned the same 20 orders.',
  },
  tryIt: [
    {
      id: 'l5-1-t1',
      type: 'predict',
      prompt:
        'Before the index, the plan for `select ... where customer_id = 1001 order by placed_at desc limit 20` was `Limit -> Sort -> Seq Scan`. After `create index ... on customer_order (customer_id, placed_at desc)`, which node besides the `Seq Scan` disappears?',
      options: [
        { text: 'The `Sort` node', correct: true, why: 'Right. The index returns this customer\'s entries already ordered by `placed_at desc`, so the `Limit` reads the first 20 straight from the `Index Scan`, as in the recorded plan.' },
        { text: 'The `Limit` node', correct: false, why: 'The query still asks for 20 rows; `Limit` stays and stops the index scan after 20 entries.' },
        { text: 'Nothing else: the plan becomes `Limit -> Sort -> Index Scan`', correct: false, why: 'With an index on `customer_id` alone a `Sort` would remain. Because `placed_at desc` is the second column of this index, the entries already come out in the order the query asks for.' },
        { text: 'The plan becomes an `Index Only Scan`', correct: false, why: 'The query also selects `order_no` and `total`, which are not in the index, so PostgreSQL must visit the table.' },
      ],
    },
    {
      id: 'l5-1-t2',
      type: 'command',
      prompt: 'Write the command that runs Ananya\'s history query for real and reports the pages each plan node touched. Use `select order_no, total from customer_order where customer_id = 1001 order by placed_at desc limit 20` as the query.',
      accept: [
        "explain (analyze, buffers) select order_no, total from customer_order where customer_id = 1001 order by placed_at desc limit 20",
        '/^explain\\s*\\(\\s*(analyze(\\s+(true|on))?\\s*,\\s*buffers(\\s+(true|on))?|buffers(\\s+(true|on))?\\s*,\\s*analyze(\\s+(true|on))?)\\s*\\)\\s+select\\s.+limit\\s+20\\s*;?$/i',
        '/^explain\\s+analyze\\s+select\\s.+limit\\s+20\\s*;?$/i',
      ],
      answer: '`explain (analyze, buffers) select order_no, total from customer_order where customer_id = 1001 order by placed_at desc limit 20;` (on PostgreSQL 18 and later, `explain analyze` alone also reports buffers).',
      why: '`ANALYZE` executes the statement and adds actual times and rows; `BUFFERS` adds the shared hit and read counts. Since PostgreSQL 18 buffers are included by default with `ANALYZE`, but writing both keeps the command correct on older servers.',
    },
    {
      id: 'l5-1-t3',
      type: 'design',
      prompt:
        'The Rasoi Rush operations console lists 50 million delivered orders, newest first, 50 per page, with "next" and "previous" buttons. The current code runs `count(*)` and `offset (page - 1) * 50` and times out beyond page 5,000. Which design do you choose?',
      options: [
        { text: 'Keyset paging on `(placed_at desc, id desc)` with a matching index, an opaque cursor, and an estimated total', correct: true, why: 'Right. Every page is one index seek however deep the user scrolls, `id` makes the order unique, and the estimate from `pg_class.reltuples` replaces a full count on every request.' },
        { text: 'Keep `OFFSET`, but add an index on `placed_at`', correct: false, why: 'The index removes the sort, but PostgreSQL still walks and discards every row before the offset, so deep pages stay slow, and the `count(*)` still reads the whole table.' },
        { text: 'Keyset paging on `placed_at` alone', correct: false, why: 'Thousands of orders share a second at the Diwali peak, so the cursor is ambiguous: rows with the same timestamp are skipped or repeated across pages.' },
        { text: 'Load all orders into the service once and page in memory', correct: false, why: 'Fifty million rows do not fit in a service heap, go stale immediately, and every instance would hold its own copy.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Storing money as `double precision` (Java `double`), because "it is only display".',
      fix: 'Use `numeric(12,2)` with `BigDecimal`, or `bigint` paise with `long`. The recorded `0.1 + 0.2 = 0.3` check is false for `float8` and true for `numeric`.',
    },
    {
      mistake: 'Using `timestamp` (without time zone) for order and payment times.',
      fix: 'Use `timestamptz` and `OffsetDateTime` in JDBC. A `timestamp` drops the offset, so `20:00+05:30` becomes a wall-clock time nobody can place on the timeline.',
    },
    {
      mistake: 'Mounting the volume at `/var/lib/postgresql/data` with the `postgres:19` image, as old tutorials do.',
      fix: 'Mount it at `/var/lib/postgresql`; since PostgreSQL 18 the image keeps `PGDATA` in `/var/lib/postgresql/19/docker`, so the old mount point loses data when the container is re-created.',
    },
    {
      mistake: 'Creating the composite index as `(placed_at, customer_id)` for a query that filters on `customer_id` and sorts on `placed_at`.',
      fix: 'Equality columns first, then the sort or range column: `(customer_id, placed_at desc)`. Check the plan has no `Sort` node and a small buffer count.',
    },
    {
      mistake: 'Judging a query by plain `EXPLAIN`, or by one timing on a warm cache.',
      fix: 'Use `EXPLAIN (ANALYZE, BUFFERS)` on realistic data, and compare pages touched. Estimates can be wrong, and a second run of anything is fast.',
    },
    {
      mistake: 'Binding JSON with `setString` into a `jsonb` column and getting "column is of type jsonb but expression is of type character varying".',
      fix: 'Cast the placeholder, `?::jsonb` (or `:attributes::jsonb` with `JdbcClient`), or bind with `setObject(i, json, Types.OTHER)`.',
    },
  ],
  production:
    'Most Rasoi Rush teams run PostgreSQL as a managed service in production and the same major version in Docker for development and tests, so behaviour such as `uuidv7()` or default buffer reporting matches. Keep `pg_stat_statements` on everywhere and review the top ten statements by `total_exec_time` every week; a new endpoint that enters that list without an index is a bug, not a tuning task. Put the `EXPLAIN (ANALYZE, BUFFERS)` output of every new query on a big table into the pull request, run on production-sized data. Watch the cost side too: `pg_stat_user_indexes.idx_scan = 0` finds indexes that only slow writes, and every index is extra storage and backup time. Never put `count(*)` over a big table on a hot path, and never let a client choose `ORDER BY` columns that no index supports. On live tables, build indexes with `CREATE INDEX CONCURRENTLY` (lesson 5.3). For security, the service connects as a role that owns nothing and can only read and write its tables; migrations use a separate owner role, and only operators have superuser.',
  deeper:
    'The planner chooses between plans with statistics that `ANALYZE` (and autovacuum) collect: a sample of 300 × `default_statistics_target` rows (100 by default), the most common values, a histogram and the physical correlation of each column. When estimates and actual rows differ by orders of magnitude, raise the target for that column (`alter table ... alter column ... set statistics 1000`) or add extended statistics for correlated columns (`create statistics ... (dependencies) on store_code, status`). A plan switches from an index scan to a `Bitmap Heap Scan` when many rows match, as in the offset run, because reading pages in physical order beats random visits. Keyset paging with mixed directions, such as `price asc, id desc`, cannot use one row comparison; expand it to `price > :p or (price = :p and id < :id)` and index `(price, id desc)`. An `Index Only Scan` still checks the visibility map for each page and fetches the row from the table when the page is not marked all-visible, so its benefit depends on vacuum keeping up.',
  interview: {
    answer:
      'I would not use offset. With `OFFSET`, PostgreSQL reads and throws away every row before the page, so deep pages get slower and new rows shift the pages under the user. I use keyset pagination: sort on a unique key, for orders `placed_at desc, id desc`, back it with a composite index in the same order, and fetch the next page with a row comparison, `where (placed_at, id) < (:lastPlacedAt, :lastId)`, limit 50. Every page is then one index seek. I verify it with `EXPLAIN (ANALYZE, BUFFERS)`: in my run, a deep page went from 32 milliseconds with a disk sort to 0.06 milliseconds and five pages. The client gets an opaque cursor, and the total comes from the planner\'s estimate, not `count(*)`.',
    followUps: [
      {
        q: 'What if the business insists on "jump to page 500"?',
        a: 'Keyset cannot jump. I would offer filters that shrink the set, such as a date range or store, and allow offset only for the first few pages with a hard cap, so nobody can request page 100,000.',
      },
      {
        q: 'How do you show a total without counting 50 million rows?',
        a: 'Use the planner estimate in `pg_class.reltuples`, a counter maintained by the application or a scheduled job, or a label such as "more than 10,000". Exact counts on every request cost a full scan.',
      },
    ],
  },
  recall: {
    line: 'Exact types (numeric or paise, timestamptz, uuidv7), constraints as the last guard, indexes ordered equality-then-sort, EXPLAIN (ANALYZE, BUFFERS) counts pages, keyset instead of OFFSET.',
    cards: [
      { front: 'Why should a Rasoi Rush order time be `timestamptz`, not `timestamp`?', back: '`timestamptz` stores an instant in UTC and displays it in the session time zone. `timestamp` drops the offset, so `20:00+05:30` becomes a wall-clock time with no zone.' },
      { front: 'How do you order the columns of a composite index for `where customer_id = ? order by placed_at desc`?', back: 'Equality column first, then the sort column: `(customer_id, placed_at desc)`. The index then returns rows already sorted, so the plan has no `Sort` node.' },
      { front: 'What does `Buffers: shared hit=23 read=3` mean?', back: 'The node touched 26 pages of 8 kB: 23 were already in shared buffers, 3 were fetched from the operating system. Compare these counts, not milliseconds.' },
      { front: 'Which three things make keyset pagination correct and fast?', back: 'A unique sort key (add `id` as tie-breaker), an index on the filter and sort columns in that order, and a row comparison such as `(placed_at, id) < (?, ?)` with the same direction for every key.' },
    ],
  },
  quick: [
    {
      id: 'l5-1-q1',
      type: 'single',
      prompt: 'Which PostgreSQL type should hold the ₹30.00 price of `RR-SKU-0042` when the Java side uses `BigDecimal`?',
      options: [
        { text: '`numeric(12,2)`', correct: true, why: 'Exact decimal arithmetic with two places, matching `BigDecimal` scale 2.' },
        { text: '`double precision`', correct: false, why: 'Binary floating point cannot represent most decimal fractions; the recorded `0.1 + 0.2 = 0.3` test is false.' },
        { text: '`money`', correct: false, why: 'Its formatting depends on the `lc_monetary` setting and it does not map cleanly to `BigDecimal`; teams use `numeric` or `bigint` paise.' },
        { text: '`real`', correct: false, why: 'Single-precision floating point: even fewer exact digits than `double precision`.' },
      ],
    },
    {
      id: 'l5-1-q2',
      type: 'multi',
      prompt: 'Which statements about the recorded index experiments are true? Select all that apply.',
      options: [
        { text: 'The partial index on open orders was 16 kB because it holds only the 200 `PLACED` orders.', correct: true, why: 'A partial index stores entries only for rows that match its `where` clause.' },
        { text: 'The covering index allowed an `Index Only Scan` with `Heap Fetches: 0`.', correct: true, why: '`include (total)` put the only extra column the query needed into the index, and vacuum had marked the pages all-visible.' },
        { text: 'Indexes speed up inserts because rows can be placed in key order.', correct: false, why: 'Every index adds work to every insert; rows are still appended to the table in whatever page has space.' },
        { text: 'The keyset query used the row comparison `(placed_at, id) < (...)` as an index condition.', correct: true, why: 'The plan shows `Index Cond: ... ROW(placed_at, id) < ROW(...)` and reads 5 pages.' },
      ],
    },
    {
      id: 'l5-1-q3',
      type: 'short',
      prompt: 'An `Index Scan` node reports `Buffers: shared hit=23 read=3`. How many 8 kB pages did it touch in total? Type the number.',
      accept: ['26', '/^26( pages)?$/i'],
      answer: '26 pages: 23 found in shared buffers and 3 read from the operating system.',
      why: '`hit` and `read` together are the pages the node needed; that total, not the split, is the measure of work that stays stable between runs.',
    },
  ],
  refs: [
    { title: 'PostgreSQL documentation: Using EXPLAIN', url: 'https://www.postgresql.org/docs/current/using-explain.html' },
    { title: 'PostgreSQL documentation: Indexes', url: 'https://www.postgresql.org/docs/current/indexes.html' },
    { title: 'PostgreSQL documentation: pg_stat_statements', url: 'https://www.postgresql.org/docs/current/pgstatstatements.html' },
  ],
};

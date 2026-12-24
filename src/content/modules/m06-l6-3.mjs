// Lesson 6.3 · Relationships and fetching
export default {
  id: 'l6-3',
  num: '6.3',
  title: 'Relationships and fetching',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l6-2'],
  widget: 'n-plus-one',
  simple:
    'Orders have lines and each line points at a product; JPA models these links as associations that load only when you touch them. The N+1 problem is a page that loads a list with one query and then sends one more query for every row to fetch what it links to. The cure is to tell Hibernate in advance what the page needs, so the data arrives in one or a few queries.',
  analogy: {
    text:
      'A picker at the Baner dark store gets a printout of Ananya\'s 10 orders. The lazy way is to walk to the shelves once per order to see what it contains, and once more per product to read its label: 14 walks for one printout. A join fetch is a single picklist with every order, line and product already on it. Batch fetching is collecting the lines for up to 16 orders on each walk. A projection is a printout that carries only the three columns the customer will read.',
    limit:
      'The analogy breaks at size: one huge picklist is always better for a picker, but a single query that joins several collections can return far more rows than the page needs, so the biggest join is not automatically the fastest.',
  },
  how: `#### Mapping associations

The owning side of a relationship is the entity that holds the foreign key. \`OrderLine\` holds \`order_id\`, so \`@ManyToOne Order order\` on \`OrderLine\` owns it, and \`@OneToMany(mappedBy = "order")\` on \`Order\` is the *inverse* side that Hibernate never reads when writing. Keep both sides in step with a helper such as \`order.addLine(product, quantity)\`, which creates the line with its \`order\` set and adds it to the list.

Fetch types have awkward defaults. To-many associations are \`LAZY\`, but \`@ManyToOne\` and \`@OneToOne\` are \`EAGER\` unless you say otherwise, so always write \`@ManyToOne(fetch = FetchType.LAZY, optional = false)\`. \`optional = false\` gives a \`not null\` foreign key and lets Hibernate use inner joins.

Cascades flow from an aggregate root to the parts it owns: \`@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)\` saves and deletes lines with their order, and removing a line from the list deletes its row. Never cascade toward shared entities: a \`CascadeType.REMOVE\` from \`OrderLine\` to \`Product\` would delete toned milk from the catalogue when one order is cancelled. Avoid \`@ManyToMany\` as well: a link that later needs a column (a quantity, a price at the time) becomes a migration, and Hibernate rewrites a \`List\`-mapped link table by deleting every row and inserting them again. Map the link table as its own entity with two \`@ManyToOne\`s, as the Hibernate user guide recommends.

#### The N+1 problem on the Diwali history page

During the Diwali sale the order-history page slowed down although each query was fast. The repository method \`findByCustomerIdOrderByPlacedAtDesc\` sends one query for Ananya's 10 orders. Rendering then touches \`order.getLines()\` for each order, 10 more queries, and \`line.getProduct().getName()\`, which loads each distinct product once: 3 queries, because the persistence context remembers products it has already loaded. The recorded total is **14 statements for one page**. A customer with 50 orders of 5 lines costs 51 statements plus one per distinct product, and every statement is a network round trip and a connection held a little longer.

{{diagram:l6-3-nplus1}}

You do not detect N+1 by reading code. You count statements: a Hibernate \`StatementInspector\` (as in the example), datasource-proxy, or \`hibernate.generate_statistics=true\` in tests; repeated identical statements in the SQL log; the \`calls\` column of \`pg_stat_statements\`; or a trace with dozens of short database spans under one request. Lesson 6.6 turns the count into a failing test.

#### Five ways to load the page, measured

| Strategy | How you ask | Statements (recorded) | Trade-off |
|---|---|---|---|
| Lazy loop | plain derived query | 14 | grows with every order and product |
| \`JOIN FETCH\` | \`select o from Order o join fetch o.lines l join fetch l.product\` | 1 | inner joins drop orders without lines; one row per line |
| \`@EntityGraph\` | \`@EntityGraph(attributePaths = {"lines", "lines.product"})\` on a derived query | 1 | left joins; declared on the repository method |
| Batch fetching | \`hibernate.default_batch_fetch_size=16\` or \`@BatchSize(size = 16)\` | 3 | still lazy; one query per association per 16 owners, using \`= any (?)\` |
| DTO projection | \`select new ...OrderLineRow(o.orderNumber, p.name, l.quantity)\` | 1 | only three columns; no entities, no dirty checking, read-only |

The joined query returns 30 rows (one per line), yet the page shows 10 orders: since Hibernate 6, entity results of a fetch join are de-duplicated automatically, so \`distinct\` is no longer needed for that purpose. Batch fetching is the safety net: set it globally and every lazy loop degrades to a few statements instead of hundreds. Projections are the best fit for read-only pages such as the history screen, because they move the least data and create no managed objects.

#### Join fetch traps: two bags, and pagination

Join-fetching two \`List\` collections of the same entity, for example \`lines\` and \`payments\`, fails with \`MultipleBagFetchException\` ("cannot simultaneously fetch multiple bags"). Switching both to \`Set\` makes the query legal but multiplies rows: 10 orders × 3 lines × 2 payments is 60 rows. Fetch one collection per query and batch-fetch the other.

Paginating a collection fetch was the classic trap. Hibernate 6 and 7.0 to 7.3 (the versions behind Boot 3.x and 4.0) could not put \`LIMIT\` on a query that returns one row per line, so they read every matching row, cut the page in memory and logged \`HHH90003004: firstResult/maxResults specified with collection fetch; applying in memory\`. Hibernate 7.4, which Boot 4.1 and 4.2 use, pages the root entity in a derived table instead. The second example shows the real SQL: \`from (select ... order by o1_0.placed_at desc offset ? rows fetch first ? rows only) o1_0 left join order_line ...\`. The query hint \`org.hibernate.limitInMemory\` brings back the old plan, and the recorded SQL then has no limit at all. On older versions, or when you need keyset pagination, use two queries: page over the ids, then fetch those orders with their lines (3 statements in the run). There, \`hibernate.query.fail_on_pagination_over_collection_fetch=true\` turns the silent in-memory fallback into an exception.`,
  diagrams: [
    {
      id: 'l6-3-nplus1',
      type: 'sequence',
      title: 'The order-history page: N+1 queries versus one fetch join',
      desc:
        'The history page asks the repository for Ananya\'s orders and Hibernate sends one SELECT for 10 orders. While rendering, the page touches each order\'s lines, and Hibernate sends one SELECT per order, 10 in total, then one SELECT per distinct product, 3 in total: 14 statements. Below a divider, the same page uses a fetch join or entity graph and Hibernate sends a single SELECT that joins orders, lines and products.',
      actors: [
        { id: 'page', label: 'History page', kind: 'service' },
        { id: 'hib', label: 'Hibernate', kind: 'box' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'page', to: 'hib', label: 'findByCustomerId...()' },
        { from: 'hib', to: 'pg', label: '1 x select orders' },
        { from: 'pg', to: 'hib', label: '10 rows', style: 'reply' },
        { from: 'page', to: 'hib', label: 'order.getLines() x 10' },
        { from: 'hib', to: 'pg', label: '10 x select order_line' },
        { from: 'page', to: 'hib', label: 'line.getProduct().getName()' },
        { from: 'hib', to: 'pg', label: '3 x select product' },
        { note: '14 statements for one page', over: ['hib', 'pg'] },
        { divider: 'with join fetch or @EntityGraph' },
        { from: 'page', to: 'hib', label: 'findWithLines...()' },
        { from: 'hib', to: 'pg', label: '1 x select ... join ... join' },
        { from: 'pg', to: 'hib', label: '30 rows, 10 orders', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Ananya (Baner, 411045) has 10 Diwali-week orders with 3 lines each. Both programs record every SQL string through a Hibernate `StatementInspector` and print each distinct statement with how often it ran. The first renders the history page five ways; the second asks for the first page of 4 orders with their lines.',
    tabs: [
      { label: 'History page, five ways', example: 'm06/l6-3/order-history' },
      { label: 'Paging a collection fetch', example: 'm06/l6-3/pagination-trap' },
    ],
    after:
      'Compare the statement counts: 14 for the lazy loop, 1 for the fetch join, the entity graph and the projection, and 3 for batch fetching, where each lazy load asks for many keys at once with `= any (?)`. All five produce the same first line for the page. In the second run, the Hibernate 7.4 query keeps `offset ? rows fetch first ? rows only` inside a derived table, so PostgreSQL reads only 4 orders before joining their lines. With the `org.hibernate.limitInMemory` hint, the otherwise identical query has no limit at all: for Ananya it returns 30 rows to show 4 orders, and for a customer with 2,000 orders it would read 6,000 rows per page. Use the simulator below to replay each strategy, pick a fix and watch the count change.',
  },
  tryIt: [
    {
      id: 'l6-3-t1',
      type: 'predict',
      prompt:
        'The history page lists 20 orders with 4 lines each, and the lines refer to 12 distinct products. Everything is lazy, there is no batch fetching, and the page touches `order.getLines()` and `line.getProduct().getName()`. How many SQL statements run?',
      options: [
        { text: '21', correct: false, why: 'That counts the orders query and the 20 line queries but forgets the product proxies.' },
        { text: '33', correct: true, why: 'Right: 1 for the orders, 20 for the line collections, and 12 for the distinct products. The persistence context loads each product once, as the recorded run showed with 3 products.' },
        { text: '101', correct: false, why: 'That assumes one product query per line (80). Repeated products come from the persistence context, not the database.' },
        { text: '1', correct: false, why: 'That is the fetch-join result, not the lazy loop.' },
      ],
    },
    {
      id: 'l6-3-t2',
      type: 'fill',
      prompt: 'Complete the repository method so the history page loads orders, their lines and each line\'s product in one query.',
      code: `@EntityGraph(attributePaths = {"___", "___"})
List<Order> findWithLinesByCustomerIdOrderByPlacedAtDesc(Long customerId);`,
      blanks: [['lines'], ['lines.product']],
      why: 'Attribute paths name associations from the root entity: `lines` on `Order`, then `lines.product` for the `product` of each line. Spring Data turns them into a fetch graph with left joins, as in the recorded `entity-graph` run.',
    },
    {
      id: 'l6-3-t3',
      type: 'command',
      prompt: 'Write the line for `application.properties` that makes Hibernate load lazy associations in batches of 16 for every entity in the service.',
      accept: ['spring.jpa.properties.hibernate.default_batch_fetch_size=16', '/^spring\\.jpa\\.properties\\.hibernate\\.default_batch_fetch_size\\s*[=:]\\s*16$/i'],
      answer: '`spring.jpa.properties.hibernate.default_batch_fetch_size=16`',
      why: 'Boot passes everything under `spring.jpa.properties.` to Hibernate with the prefix removed. The recorded `batch` run used this setting and needed 3 statements instead of 14.',
    },
  ],
  mistakes: [
    {
      mistake: 'Leaving `@ManyToOne` with its default `EAGER` fetch.',
      fix: 'Write `@ManyToOne(fetch = FetchType.LAZY, optional = false)` everywhere, and fetch the association in the queries that need it.',
    },
    {
      mistake: 'Putting `cascade = CascadeType.ALL` on `@ManyToOne` links to shared entities such as `Product` or `Customer`.',
      fix: 'Cascade only from an aggregate root to the parts it owns (`Order` to `OrderLine`). Shared entities have their own life cycle and service.',
    },
    {
      mistake: 'Adding a line with `order.getLines().add(line)` and never setting `line.setOrder(order)`.',
      fix: 'Hibernate writes the foreign key from the owning `@ManyToOne` side only. Use a helper method on the root that sets both sides.',
    },
    {
      mistake: 'Join-fetching two `List` collections in one query, then "fixing" the `MultipleBagFetchException` by switching both to `Set`.',
      fix: 'Two collections in one join return the product of their sizes. Fetch one collection per query and batch-fetch the other.',
    },
    {
      mistake: 'Mapping `@OneToMany List<Order> orders` on `Customer` and paging through `customer.getOrders()`.',
      fix: 'A collection that grows without limit should not be mapped at all. Query it with a repository method that takes a `Pageable` or a keyset position.',
    },
  ],
  production:
    'The history page is the archetype of a production N+1: fast in development with three test orders, slow on Diwali night when loyal customers have hundreds. Teams protect themselves in layers. Set `hibernate.default_batch_fetch_size` (16 to 64) globally, so a forgotten lazy loop costs a handful of statements instead of hundreds. Write read pages as projections or entity graphs and give each a query-count test (lesson 6.6). In staging, log statements per request with datasource-proxy or Hibernate statistics, and watch `pg_stat_statements` for queries whose `calls` explode after a release. In traces (lesson 11.7), dozens of identical database spans under one HTTP span are the signature. Joins have costs too: a fetch join across two collections can multiply rows and memory, and loading full entities for a read-only list allocates snapshots you never use. Finally, page the root entity, not the joined rows, and know which Hibernate you run: Boot 4.2 pages a collection fetch in SQL, while a Boot 3 service in the same company still pages it in memory.',
  deeper:
    'Subselect fetching (`@Fetch(FetchMode.SUBSELECT)` or `hibernate.use_subselect_fetch`) loads a lazy collection for all owners at once by re-running the original query as a subquery: `where order_id in (select o.id from orders o where o.customer_id = ?)`. It needs no batch size, but it re-executes the root query. Since Hibernate 6, batch fetching on PostgreSQL binds one array parameter (`= any (?)`), so the same prepared statement serves every batch size instead of padding `in (?, ?, ...)` lists. `@BatchSize` on an entity class affects to-one proxies of that entity; on a collection it affects that collection. Entity graphs come in two flavours: a *fetch graph* (`jakarta.persistence.fetchgraph`, Spring Data\'s default) treats attributes outside the graph as lazy, while a *load graph* keeps the mapping\'s defaults for them. Hibernate 8, still at 8.0.0.CR3, makes subselect fetching available for to-one associations and lets an entity-graph node choose its fetch method through Jakarta Persistence 4 fetch options.',
  interview: {
    answer:
      'N+1 is when code loads a list with one query and then triggers one more query per row for a lazy association. On our Diwali order-history page, ten orders with their lines and products cost fourteen statements. I detect it by counting statements, not by reading code: datasource-proxy or Hibernate statistics in tests, `pg_stat_statements` and traces in production. I use three fixes. A fetch join or entity graph loads orders, lines and products in one joined query. Batch fetching with `default_batch_fetch_size` keeps lazy loading but loads sixteen collections per query, so the page took three statements. And a DTO projection selects only the columns the page shows, which suits read-only screens best. Then a query-count test keeps it fixed.',
    followUps: [
      {
        q: 'Why not join-fetch everything?',
        a: 'Two collections in one join multiply rows, two `List`s even fail with `MultipleBagFetchException`, and you load data that most callers never need. Fetch per use case, one collection per query, with batch fetching as a safety net.',
      },
      {
        q: 'What happens when you paginate a query that join-fetches a collection?',
        a: 'Hibernate 6 and early 7 read all rows and applied the page in memory with warning HHH90003004. Hibernate 7.4 pages the root entity in a derived table. On older versions, page the ids first, then fetch those orders with their lines.',
      },
    ],
  },
  recall: {
    line: 'N+1 = 1 list query + 1 per row; count statements to find it; fix with join fetch or @EntityGraph (1), batch fetching (3), or a DTO projection (1); page the root, not the joined rows.',
    cards: [
      { front: 'Which JPA associations are `EAGER` by default?', back: '`@ManyToOne` and `@OneToOne`. Collections are lazy. Always set `fetch = FetchType.LAZY` on to-one associations.' },
      { front: 'How many statements did the recorded lazy history page need for 10 orders with 3 lines over 3 products?', back: '14: one for the orders, ten for the line collections and three for the distinct products.' },
      { front: 'What does `hibernate.default_batch_fetch_size=16` change?', back: 'Lazy associations still load on first use, but for up to 16 owners per query (`= any (?)` on PostgreSQL), so a lazy loop costs a few statements instead of one per row.' },
      { front: 'How does Hibernate 7.4 paginate a query with a collection fetch?', back: 'It applies the offset and limit to the root entity in a derived table and joins the collection outside it. Hibernate 6 and 7.0 to 7.3 applied the page in memory (HHH90003004).' },
    ],
  },
  quick: [
    {
      id: 'l6-3-q1',
      type: 'single',
      prompt: 'Which side of the `Order` and `OrderLine` relationship does Hibernate read when it writes `order_line.order_id`?',
      options: [
        { text: 'The `@ManyToOne Order order` field on `OrderLine`', correct: true, why: 'The entity holding the foreign key owns the relationship.' },
        { text: 'The `@OneToMany(mappedBy = "order")` list on `Order`', correct: false, why: '`mappedBy` marks the inverse side, which Hibernate ignores when writing.' },
        { text: 'Whichever side was changed last', correct: false, why: 'Hibernate has a fixed owning side; changes to the inverse side alone are not written.' },
      ],
    },
    {
      id: 'l6-3-q2',
      type: 'multi',
      prompt: 'Which of these reduce the recorded 14 statements on the history page? Select all that apply.',
      options: [
        { text: 'A JPQL query with `join fetch o.lines l join fetch l.product`', correct: true, why: 'One statement in the recorded run.' },
        { text: '`@EntityGraph(attributePaths = {"lines", "lines.product"})`', correct: true, why: 'One statement with left joins.' },
        { text: '`hibernate.default_batch_fetch_size=16`', correct: true, why: 'Three statements: orders, lines in one batch, products in one batch.' },
        { text: 'Changing `@OneToMany` to `FetchType.EAGER`', correct: false, why: 'Eager collections on a list of orders still load with extra selects; you lose control without saving queries.' },
      ],
    },
    {
      id: 'l6-3-q3',
      type: 'short',
      prompt: 'Which exception does Hibernate throw when one query join-fetches two `List` collections of the same entity?',
      accept: ['MultipleBagFetchException', 'org.hibernate.loader.MultipleBagFetchException', '/^(org\\.hibernate\\.loader\\.)?multiplebagfetchexception$/i'],
      answer: '`MultipleBagFetchException` ("cannot simultaneously fetch multiple bags").',
      why: 'A `List` without an index column is a bag; two bags in one join would duplicate elements, so Hibernate refuses. Fetch one collection per query.',
    },
  ],
  refs: [
    { title: 'Hibernate ORM 7.4 User Guide: associations and fetching', url: 'https://docs.hibernate.org/orm/7.4/userguide/html_single/' },
    { title: 'What\'s New in Hibernate ORM 7.4: limits and fetch joins', url: 'https://docs.hibernate.org/orm/7.4/whats-new/whats-new.html' },
    { title: 'Spring Data JPA reference: JPA query methods and entity graphs', url: 'https://docs.spring.io/spring-data/jpa/reference/jpa/query-methods.html' },
  ],
};

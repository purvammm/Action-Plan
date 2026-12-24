// Lesson 6.2 · The persistence context
export default {
  id: 'l6-2',
  num: '6.2',
  title: 'The persistence context',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l6-1'],
  simple:
    'Inside a transaction, Hibernate keeps every entity it has loaded in a private working set called the persistence context. Ask for the same order twice and you get the same object back without a second query; change a field and Hibernate writes the change for you before the transaction commits. When the transaction ends the working set is closed, and touching related data that was never loaded throws `LazyInitializationException`.',
  analogy: {
    text:
      'A kirana shop owner starts each day by copying the accounts of the customers he expects onto a scratch sheet. Every question about those customers during the day is answered from the sheet, and corrections are made on the sheet too. At closing time he compares each line with what he copied in the morning and writes only the differences into the main ledger. After closing, the sheet is filed away; a question about a customer whose purchase history he never copied cannot be answered, because the main ledger is locked for the night.',
    limit:
      'The analogy breaks for queries: a careful shop owner would notice a fresh entry in the main ledger, but Hibernate returns its own copy of a row it already holds, even when a query has read a newer version of that row a moment earlier.',
  },
  how: `#### One persistence context per transaction

An \`EntityManager\` (Hibernate's \`Session\`) owns a *persistence context*: a map from (entity class, primary key) to exactly one Java object. In Spring the injected \`EntityManager\` is a shared proxy; each call goes to the persistence context bound to the current transaction, which \`JpaTransactionManager\` opens when the transaction begins and closes when it ends. Two consequences follow, and the recorded run shows both. \`em.find(Order.class, id)\` checks the map first, so two finds cost one \`SELECT\`. A JPQL query always runs its SQL, but when a returned row is already in the map, Hibernate hands back the existing object (\`a == c: true\`) and **keeps its in-memory state**, even if the row in the database has changed.

#### Entity states

{{diagram:l6-2-states}}

| Operation | Accepts | What happens | SQL |
|---|---|---|---|
| \`persist(e)\` | transient \`e\` | \`e\` itself becomes managed | \`INSERT\` at flush (at once for \`IDENTITY\`) |
| \`persist(e)\` | detached \`e\` | throws \`EntityExistsException\` | none |
| \`merge(e)\` | transient or detached \`e\` | copies \`e\`'s state onto a managed instance and returns that instance; \`e\` stays detached | \`SELECT\` if the row is not loaded yet, then \`UPDATE\` or \`INSERT\` at flush |
| \`remove(e)\` | managed \`e\` | \`e\` becomes removed | \`DELETE\` at flush |
| \`detach(e)\`, \`clear()\`, end of transaction | managed | changes are no longer tracked | none |

Spring Data's \`save(entity)\` calls \`persist\` when the entity looks new and \`merge\` otherwise. "New" means a \`null\` id (or a \`null\` wrapper-type \`@Version\`). An entity with an *assigned* key, such as \`Product\` keyed by \`RR-SKU-0042\`, never looks new, so \`save\` runs \`merge\`, which first \`SELECT\`s the row to see whether it exists: step 6 of the run. Implement \`Persistable<String>\` with your own \`isNew()\` to avoid that extra round trip.

#### Dirty checking and flush

When Hibernate loads an entity it also stores a *snapshot*: a copy of the loaded column values. At *flush* it compares each managed entity with its snapshot and sends an \`UPDATE\` for every one that changed. That is why step 2 changed the status, never called \`save()\`, and still produced \`update orders set status=? where id=?\` at commit. Flush happens in three places with the default \`FlushModeType.AUTO\`: before commit, before a query whose result could depend on pending changes (step 3: the \`UPDATE\` was sent before the \`count\` query, so the query counted the order as dispatched), and when you call \`flush()\`. Flushing sends SQL inside the transaction; it does not commit.

Snapshots cost memory: a transaction that loads 100,000 rows keeps 100,000 objects plus their snapshots until it ends. Batch jobs therefore \`flush()\` and \`clear()\` every few hundred rows. \`@Transactional(readOnly = true)\` makes Spring switch Hibernate to \`FlushMode.MANUAL\` and read-only loading, so no snapshots are kept and no dirty checking happens (lesson 6.5 shows the effect).

#### \`merge\` and lost updates

Step 4 is a real bug in miniature. A detached copy loaded earlier still said \`PLACED\`; meanwhile the row had moved to \`DISPATCHED\`. \`merge\` copied the stale state onto the managed instance and the flush wrote \`PLACED\` back: an update was lost without any error. A \`@Version\` column makes the same \`merge\` fail instead (lesson 6.6). The safer pattern for an API is: load the entity inside the transaction, apply only the fields the request may change, and let dirty checking write them.

#### \`LazyInitializationException\` and open-in-view

A lazy \`@OneToMany\` is a Hibernate \`PersistentCollection\` (a \`PersistentBag\` for a \`List\`) and a lazy \`@ManyToOne\` is a proxy subclass. Both load on first use, through the persistence context that created them. Once that context is closed, first use throws \`LazyInitializationException\`; the recorded message is \`Cannot lazily initialize collection of role 'in.rasoirush.order.Order.lines' with key '1' (no session)\`.

For web applications Boot registers \`OpenEntityManagerInViewInterceptor\` by default (\`spring.jpa.open-in-view=true\`) and logs a warning at start-up saying so. The interceptor opens an \`EntityManager\` when the request arrives and closes it after the response is written, so lazy loading works in controllers and during JSON serialisation. The recorded run shows the price: the \`order_line\` query ran *after* the service's transaction had ended, outside any transaction. Each such query runs in auto-commit mode, the request holds a pooled connection from the first query until the response is written, and N+1 queries move into the serialisation layer where nobody looks. Set \`spring.jpa.open-in-view=false\` (the warning disappears because the property is now explicit), and build the response inside the transaction from a query that fetches what the endpoint needs: the \`/view\` endpoint used one \`join fetch\` query.

#### Entity equality

Inside one persistence context, \`==\` is enough: one row, one object. Across contexts, for detached objects in a \`HashSet\` or objects from two requests, you need \`equals\` and \`hashCode\`, and the usual generated versions break. A generated id is \`null\` until \`persist\`, so a \`hashCode\` based on it changes and the object gets lost in its \`HashSet\` bucket (lesson 1.3). Use an immutable business key (the example uses \`orderNumber\`), or compare ids in \`equals\` and return a constant from \`hashCode\`. Use \`instanceof\` rather than \`getClass()\`, because a lazy proxy is a subclass of your entity.`,
  diagrams: [
    {
      id: 'l6-2-states',
      type: 'raw',
      title: 'Entity states and the operations that move between them',
      desc:
        'Four states. A transient object created with new becomes managed through persist. Objects loaded with find or a JPQL query arrive managed. A managed object becomes detached when the transaction commits or the persistence context is cleared. merge copies a detached object\'s state onto a managed instance and returns that instance. remove turns a managed object into a removed one, and the DELETE is sent at flush. Calling persist on a detached object throws EntityExistsException.',
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
<g class="dg-node dg-note"><rect class="dg-shape" x="218" y="12" width="144" height="40" rx="10"/></g>
<text class="dg-small" x="290" y="36" text-anchor="middle">find(), JPQL query</text>
<g class="dg-node dg-state">
<rect class="dg-shape" x="16" y="100" width="120" height="54" rx="27"/>
<rect class="dg-shape" x="220" y="100" width="140" height="54" rx="27"/>
<rect class="dg-shape" x="470" y="100" width="120" height="54" rx="27"/>
<rect class="dg-shape" x="220" y="206" width="140" height="50" rx="25"/></g>
<text class="dg-text dg-strong" x="76" y="122" text-anchor="middle">Transient</text>
<text class="dg-small" x="76" y="141" text-anchor="middle">new Order(...)</text>
<text class="dg-text dg-strong" x="290" y="122" text-anchor="middle">Managed</text>
<text class="dg-small" x="290" y="141" text-anchor="middle">tracked, dirty-checked</text>
<text class="dg-text dg-strong" x="530" y="122" text-anchor="middle">Detached</text>
<text class="dg-small" x="530" y="141" text-anchor="middle">context closed</text>
<text class="dg-text dg-strong" x="290" y="227" text-anchor="middle">Removed</text>
<text class="dg-small" x="290" y="245" text-anchor="middle">DELETE at flush</text>
<path class="dg-edge dg-call" d="M290,52 L290,98" marker-end="url(#ah-l6-2-states)"/>
<path class="dg-edge dg-call" d="M136,127 L218,127" marker-end="url(#ah-l6-2-states)"/>
<text class="dg-small" x="177" y="118" text-anchor="middle">persist()</text>
<path class="dg-edge dg-call" d="M360,116 L468,116" marker-end="url(#ah-l6-2-states)"/>
<text class="dg-small" x="414" y="107" text-anchor="middle">commit, clear()</text>
<path class="dg-edge dg-call" d="M470,140 L362,140" marker-end="url(#ah-l6-2-states)"/>
<text class="dg-small" x="414" y="158" text-anchor="middle">merge(): a copy</text>
<path class="dg-edge dg-call" d="M290,154 L290,204" marker-end="url(#ah-l6-2-states)"/>
<text class="dg-small" x="300" y="183">remove()</text>
<text class="dg-small dg-muted" x="530" y="178" text-anchor="middle">persist() here throws</text>
<text class="dg-small dg-muted" x="530" y="194" text-anchor="middle">EntityExistsException</text>
</svg>`,
    },
  ],
  example: {
    intro:
      'Two Boot 4.2.1 applications on PostgreSQL 19. The first walks Ananya\'s order `RR-PNQ-2027-000123` through the persistence context in six numbered steps, one transaction each, printing every SQL statement. The second is a real web server: it serves the same order over HTTP with open-in-view on (the default), then off, and finally through an endpoint that builds the response inside the transaction.',
    tabs: [
      { label: 'Persistence context', example: 'm06/l6-2/persistence-context' },
      { label: 'Open-in-view', example: 'm06/l6-2/open-in-view' },
    ],
    after:
      'In the first run, step 1 sent one `SELECT` for two `find` calls, and the JPQL query returned the very same object. Step 2 produced an `UPDATE` with no `save()` in sight. In step 3 the `UPDATE` appears before the `count` query: that is auto-flush. Step 4 is the dangerous one: `merge` selected the row, copied the stale `PLACED` over `DISPATCHED`, and the database ended with `PLACED`. In the second run, open-in-view let the controller load `order_line` after the transaction had ended; with it off, the same code failed with `LazyInitializationException` and a 500. The `/view` endpoint needed one joined query and no open session.',
  },
  tryIt: [
    {
      id: 'l6-2-t1',
      type: 'predict',
      prompt:
        'Inside one `@Transactional` method: `Order a = em.find(Order.class, 1L)`, then `Order b = orders.findByOrderNumber("RR-PNQ-2027-000123").orElseThrow()` for the same row, then `b.setStatus(Status.PACKED)`, and the method returns. How many SQL statements does Hibernate send?',
      options: [
        { text: '1', correct: false, why: 'A JPQL or derived query always runs its SQL; only `find` and lazy loads are answered from the persistence context.' },
        { text: '2', correct: false, why: 'Two selects, yes, but the dirty `status` is written at commit, which adds an `UPDATE`.' },
        { text: '3', correct: true, why: 'Right: `SELECT` by id, `SELECT` by order number (which returns the same object, `a == b`), and an `UPDATE` at flush before commit, as in steps 1 and 2 of the recorded run.' },
        { text: '4', correct: false, why: 'There is no second `UPDATE`: one dirty entity, one flush.' },
      ],
    },
    {
      id: 'l6-2-t2',
      type: 'fixbug',
      prompt:
        'With `spring.jpa.open-in-view=false`, `GET /orders/RR-PNQ-2027-000123` returns 500 with `LazyInitializationException`. Click the line that touches the lazy collection outside the transaction.',
      code: `@RestController
class OrderController {
    private final OrderService service;
    OrderController(OrderService service) { this.service = service; }

    @GetMapping("/orders/{orderNumber}")
    OrderView get(@PathVariable String orderNumber) {
        Order order = service.find(orderNumber);   // @Transactional(readOnly = true)
        return OrderView.of(order);                // maps order.getLines()
    }
}`,
      bugLines: [9],
      fix: 'Move the mapping into a transactional service method that loads the lines with the order, for example `@Query("select o from Order o join fetch o.lines where o.orderNumber = :n")`, and return the `OrderView` record from the service. Do not switch open-in-view back on.',
      why: 'The service\'s transaction, and with it the persistence context, ended when `find` returned. `OrderView.of` then touches `order.getLines()`, an uninitialised `PersistentBag`, and Hibernate has no session to load it with.',
    },
    {
      id: 'l6-2-t3',
      type: 'design',
      prompt:
        'A teammate wants to keep `spring.jpa.open-in-view=true` for `order-service` because "it stops `LazyInitializationException`". The history page already makes 40 queries per request at peak. What do you propose?',
      options: [
        { text: 'Keep open-in-view; it is the Boot default for a reason.', correct: false, why: 'Boot keeps it for backward compatibility and warns about it at start-up. It holds a connection for the whole request and hides the 40 queries in serialisation.' },
        { text: 'Set `hibernate.enable_lazy_load_no_trans=true`.', correct: false, why: 'Each lazy load then opens its own temporary session and connection: the same N+1 queries, now without even a shared persistence context. Hibernate disables it by default and does not recommend it.' },
        { text: 'Turn open-in-view off and make each service method load what its endpoint needs (fetch join, entity graph or DTO projection), returning records.', correct: true, why: 'Right. Queries become visible and countable in the service, the connection is released when the transaction ends, and a query-count test (lesson 6.6) can guard the page.' },
        { text: 'Mark the associations `FetchType.EAGER`.', correct: false, why: 'Every load of an order then fetches its lines, even where nobody needs them, and eager collections still load with extra queries for lists of orders.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Calling `repository.save(order)` after changing an entity that was loaded in the same transaction, believing the change is lost otherwise.',
      fix: 'A managed entity is written by dirty checking at flush. `save` on it is a harmless no-op merge; on a detached object it is a `merge` with an extra `SELECT`. Load, change, return.',
    },
    {
      mistake: 'Expecting a query to refresh an entity that is already in the persistence context.',
      fix: 'Hibernate returns its existing instance with its old state. Call `em.refresh(entity)`, run the update through a path that clears the context (lesson 6.4), or keep transactions short.',
    },
    {
      mistake: 'Binding the request JSON to an entity and passing it to `merge` (or `save`).',
      fix: 'Every field the client did not send is merged as `null`, and stale fields overwrite newer data. Bind to a record DTO, load the entity, copy the allowed fields, and protect it with `@Version`.',
    },
    {
      mistake: 'Fixing `LazyInitializationException` with `FetchType.EAGER`, `enable_lazy_load_no_trans` or open-in-view.',
      fix: 'Fix it per use case: fetch the association in the query that serves the endpoint, or project to a DTO. Keep associations lazy by default.',
    },
    {
      mistake: 'Generating `equals`, `hashCode` and `toString` from all fields (for example with Lombok `@Data`) on entities.',
      fix: 'All-field `hashCode` changes as fields change, and `toString` walks lazy collections, triggering queries or a `StackOverflowError` on bidirectional links. Use a business key or the id with a constant `hashCode`, and a `toString` without associations.',
    },
    {
      mistake: 'Processing 200,000 rows in one transaction without clearing the persistence context.',
      fix: 'Flush and `clear()` every few hundred entities (match `hibernate.jdbc.batch_size`), or use a `StatelessSession` or `JdbcClient` for pure bulk work.',
    },
  ],
  production:
    'Switch open-in-view off in every service on day one; the start-up warning is Boot telling you the default is unsafe. With it on, each request keeps a HikariCP connection from its first query until the response is fully written, so a slow client on a mobile network during the evening rush holds one of the 10 default connections the whole time, and pool exhaustion (lesson 12.5) arrives early. Return record DTOs from services instead of entities: serialising entities leaks fields you did not mean to publish, walks lazy associations and ties your API to your schema (lesson 4.2). Use `@Transactional(readOnly = true)` on read paths: Hibernate skips snapshots and dirty checking, and PostgreSQL itself refuses writes inside the transaction. For imports and back-office jobs, size the persistence context deliberately: flush and clear every batch, or use a stateless session, because a context of a million entities makes each flush compare a million snapshots. When you investigate a "Hibernate did an unexpected UPDATE" incident, look first for a managed entity changed by a mapper or a setter called for display purposes.',
  deeper:
    'Hibernate\'s default dirty check compares every property with the snapshot at each flush, which is O(entities × properties). Bytecode enhancement (the `hibernate-maven-plugin` or Gradle plugin with `enableDirtyTracking`) makes entities record their own changes instead, which helps large persistence contexts. `@DynamicUpdate` makes the `UPDATE` list only changed columns, which reduces write amplification on wide tables but defeats the reuse of one prepared statement per entity. `em.getReference(Order.class, id)` returns an uninitialised proxy with no SQL, which is ideal for setting a foreign key (`line.setOrder(em.getReference(...))`). `Hibernate.isInitialized(order.getLines())` and Jakarta Persistence 3.2\'s `PersistenceUnitUtil.isLoaded(...)` tell you whether touching an association will hit the database. Flush modes are `AUTO` (default), `COMMIT` (flush only at commit, so queries may miss pending changes) and Hibernate\'s `MANUAL`. Jakarta Persistence 3.2 also adds `EntityManagerFactory.runInTransaction(em -> ...)` for code that runs without Spring.',
  interview: {
    answer:
      'A lazy association is a proxy or a persistent collection that loads on first use, and it can only load through the persistence context that created it. In Spring that context lives exactly as long as the transaction. So if a service returns an entity and the controller or Jackson then touches `order.getLines()`, Hibernate throws `LazyInitializationException`: no session. Open-in-view hides this by keeping the EntityManager open for the whole web request, which is why Boot enables it by default and logs a warning. I switch it off, because it holds a pooled connection for the entire request, runs extra queries outside the transaction in auto-commit mode, and hides N+1 queries inside serialisation. Instead each service method fetches what its endpoint needs and returns a DTO.',
    followUps: [
      {
        q: 'Is `FetchType.EAGER` a good fix?',
        a: 'No. It loads the association on every load of the entity, even where nobody needs it, and for lists of entities it still causes extra queries or large joins. Keep associations lazy and fetch per use case with `join fetch`, an entity graph or a projection.',
      },
      {
        q: 'What is the difference between `persist` and `merge`?',
        a: '`persist` makes the given transient object managed and fails for a detached one. `merge` copies the object\'s state onto a managed instance, selecting the row first if needed, and returns that instance; the argument stays detached. Spring Data `save` calls `merge` for entities that do not look new.',
      },
    ],
  },
  recall: {
    line: 'Persistence context = one object per row per transaction; dirty checking writes changes at flush; detached means no lazy loading; switch open-in-view off and fetch per use case.',
    cards: [
      { front: 'What does `LazyInitializationException: ... (no session)` mean?', back: 'Code touched an uninitialised lazy proxy or collection after the persistence context that created it was closed, usually after the transaction ended.' },
      { front: 'What does Boot\'s `spring.jpa.open-in-view=true` do?', back: 'It registers `OpenEntityManagerInViewInterceptor`, which keeps an `EntityManager` open for the whole web request, so lazy loads run outside the transaction while the request holds a connection.' },
      { front: 'When does Hibernate flush with `FlushModeType.AUTO`?', back: 'Before commit, before a query that could be affected by pending changes, and on an explicit `flush()`. Flush sends SQL; it does not commit.' },
      { front: 'Why does Spring Data `save()` run a `SELECT` before inserting an entity with an assigned id?', back: 'The entity does not look new (its id is not null), so `save` calls `merge`, which loads the row to decide between insert and update. Implement `Persistable.isNew()` to avoid it.' },
    ],
  },
  quick: [
    {
      id: 'l6-2-q1',
      type: 'single',
      prompt: 'You call `em.persist(order)` on an `Order` that was loaded in an earlier, finished transaction. What happens?',
      options: [
        { text: '`EntityExistsException`, because the object is detached', correct: true, why: 'As in step 5 of the recorded run: `persist` accepts only transient objects.' },
        { text: 'Hibernate inserts a second row with a new key', correct: false, why: 'The object already has an id; Hibernate treats it as detached, not new.' },
        { text: 'Hibernate updates the row', correct: false, why: 'That is what `merge` would do, returning a different, managed instance.' },
      ],
    },
    {
      id: 'l6-2-q2',
      type: 'multi',
      prompt: 'What are real costs of leaving `spring.jpa.open-in-view=true`? Select all that apply.',
      options: [
        { text: 'A pooled connection stays checked out until the response is written.', correct: true, why: 'Slow clients then hold connections and the pool runs dry sooner.' },
        { text: 'Lazy loads in the view run outside the service transaction, in auto-commit mode.', correct: true, why: 'The recorded `order_line` query ran after the transaction had ended.' },
        { text: 'N+1 queries hide in serialisation code.', correct: true, why: 'Jackson walking associations triggers loads nobody sees in the service.' },
        { text: 'It disables dirty checking.', correct: false, why: 'Dirty checking still happens inside transactions; open-in-view only extends the lifetime of the `EntityManager`.' },
      ],
    },
    {
      id: 'l6-2-q3',
      type: 'short',
      prompt: 'Name the Hibernate step that compares managed entities with their snapshots and sends `UPDATE` statements.',
      accept: ['flush', 'flushing', 'dirty checking', 'dirty check', '/^(the )?(flush(ing)?|dirty[- ]check(ing)?)$/i'],
      answer: 'The flush, which performs dirty checking.',
      why: 'At flush Hibernate compares each managed entity with the state it loaded and writes only the entities that changed.',
    },
  ],
  refs: [
    { title: 'Hibernate ORM 7.4: An Introduction to Hibernate 7 (persistence contexts)', url: 'https://docs.hibernate.org/orm/7.4/introduction/html_single/' },
    { title: 'Spring Boot reference: SQL databases, Open EntityManager in View', url: 'https://docs.spring.io/spring-boot/reference/data/sql.html' },
    { title: 'Jakarta Persistence 3.2 specification', url: 'https://jakarta.ee/specifications/persistence/3.2/' },
  ],
};

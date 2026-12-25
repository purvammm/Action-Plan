// Lesson 4.5 · Resource design and pagination
export default {
  id: 'l4-5',
  num: '4.5',
  title: 'Resource design and pagination',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l4-4'],
  simple:
    'Good URLs name things, and the HTTP method says what to do with them. Long lists come in pages, but jumping deep into a list with OFFSET makes the database read and throw away every row before the page, and new rows shift the pages, so big lists continue from the last row seen instead. Operations that must not happen twice, such as a payment, carry an idempotency key, so that a retry returns the first answer instead of charging again.',
  analogy: {
    text:
      'Think of the long dispatch register at the Kothrud dark store. Offset paging is "skip the first 4,000 lines, then read 20": you count from the top every time, and if someone writes a new line at the top while you count, you read one line twice. Keyset paging is a bookmark placed after the last line you read, so you open the register straight at it. An idempotency key is the token number at a bank counter: show the same token again and the cashier tells you what already happened instead of paying out a second time.',
    limit:
      'A paper bookmark stays where you put it. A cursor works only when the sort key is unique and indexed: sort by time alone and two orders placed in the same millisecond make the bookmark ambiguous, so the id has to be part of it.',
  },
  how: `#### Naming resources

Name collections with plural nouns and use the path for ownership: \`/products/RR-SKU-0042\`, \`/stores/PNQ-BANER/products\`, \`/orders/RR-PNQ-2027-000123/lines\`. Turn actions into resources or state changes, so \`POST /orders/RR-PNQ-2027-000123/cancellation\` instead of \`POST /cancelOrder\`, and a refund is \`POST /payments/pay-000001/refunds\`. Use lowercase kebab-case segments (\`/delivery-slots\`), no verbs and no \`.json\` suffixes. Expose stable public identifiers such as order numbers and SKUs, never database sequence values, which reveal volumes and invite guessing (module 8). Filters and sorting are query parameters: \`GET /stores/PNQ-BANER/products?category=dairy&maxPrice=50&sort=price,asc\`, where \`sort=field,direction\` is Spring Data's convention. Accept only sort fields that an index supports, and cap the page size: Boot's \`spring.data.web.pageable.max-page-size\` defaults to 2000, far too many for a public API.

#### Offset pagination and its two problems

\`LIMIT 20 OFFSET 200000\` looks cheap, but the database must produce and discard the first 200,000 rows. The recorded PostgreSQL 19 run used about a million orders, 249,999 of them for the Baner store, with an index on \`(store_code, placed_at DESC, id DESC)\`. Page 10,001 by offset scanned 200,020 index entries to return 20 rows and took 40 ms; the same page by keyset read 4 buffers and took 0.05 ms. The cost of an offset grows with depth, and bots and "export all" scripts go deep. The total for "page 1 of 12,500" costs as much again: the recorded \`count(*)\` read all 249,999 rows, on every request.

The second problem is correctness. Pages are recomputed on each request, so a row inserted at the top pushes every row down: in both the SQL run and the API run, page 2 repeated the last row of page 1 after one new order or product arrived, and a deletion would have skipped a row instead.

Spring Data offers three shapes (lesson 6.4): \`Page<T>\` runs a count query, \`Slice<T>\` fetches one extra row to know whether more exist, and \`Window<T>\` scrolls by keyset with \`ScrollPosition\`. Do not serialise \`PageImpl\` directly, because its JSON is not a stable contract; with \`spring.data.web.pageable.serialization-mode=via-dto\` (Boot's default is \`direct\`) a returned \`Page\` is written as Spring Data's \`PagedModel\`: \`{"content": [...], "page": {"size": 3, "number": 0, "totalElements": 6, "totalPages": 2}}\`, as recorded.

#### Keyset pagination with a stable sort key

Keyset (or *seek*) pagination remembers where the client stopped instead of how many rows it skipped.

1. Sort by a unique, total order: \`ORDER BY placed_at DESC, id DESC\`, where \`id\` breaks ties.
2. Index the filter and the sort columns in the same order: \`(store_code, placed_at DESC, id DESC)\`.
3. Continue after the last row: \`WHERE store_code = :store AND (placed_at, id) < (:lastPlacedAt, :lastId)\`. PostgreSQL uses the row comparison as an index condition (\`Index Cond: ... ROW(placed_at, id) < ROW(...)\` in the recorded plan), so every page costs the same.
4. Return an opaque cursor: the recorded API encodes the last \`(name, sku)\` as Base64url and returns \`{"items": [...], "next": "RWdncyw..."}\`, with \`next\` null on the last page. A \`Link: <...>; rel="next"\` header (RFC 8288) is a common addition.

{{diagram:l4-5-keyset}}

| | Offset (\`?page=10000\`) | Keyset (\`?cursor=...\`) |
|---|---|---|
| Cost of a deep page | grows with the offset | constant, one index seek |
| New or deleted rows | rows repeat or go missing | no repeats or gaps |
| Jump to page N | yes | no: first, next, and previous with a reversed cursor |
| Total count | needs \`count(*)\` | usually omitted or estimated |
| Sorting | any column | fixed per cursor, index-backed |

Treat a cursor as untrusted input: decode it defensively, bind it to the filter and sort it was issued for, and sign it if it carries anything you would not show.

#### Partial updates with JSON Merge Patch

\`PATCH\` with \`Content-Type: application/merge-patch+json\` (RFC 7396) says: members present replace, \`null\` removes, absent members stay, arrays are replaced whole. A record cannot tell "absent" from "null", so the recorded endpoint reads the body as a Jackson \`JsonNode\`, merges it into \`mapper.valueToTree(current)\`, converts back with \`treeToValue\`, validates the result and saves it. \`{"name": "Toned milk 500 ml pouch", "badge": null}\` renamed the product, removed the badge and kept the price; \`{"price": null}\` produced a product without a price, which failed \`@NotNull\` and returned \`422\`. JSON Patch (RFC 6902) is the alternative: a list of operations such as \`replace\` and \`test\`, for edits that merge patch cannot express. Spring supports neither out of the box; Jackson's tree model is enough for merge patch.

#### Long-running work: 202 and a status resource

A price-list import of 40,000 rows should not hold a request thread or a client connection. Answer \`202 Accepted\` with \`Location: /imports/imp-0001\` and \`Retry-After: 1\`, run the job elsewhere (a virtual thread in the recorded run, a queue in production), and let the client poll the status resource: \`RUNNING\`, then \`SUCCEEDED\` with \`"updated": 2\`.

#### Idempotency keys for POST

A \`POST /payments\` whose response is lost leaves Ananya's app unsure whether ₹60.00 was charged. The \`Idempotency-Key\` header, still an IETF Internet-Draft (draft-ietf-httpapi-idempotency-key-header-09, November 2026), lets it retry safely. The client sends a new UUID per payment as a structured-field string, \`Idempotency-Key: "8e03978e-40d5-43e8-bc93-6894a57f9324"\`, and reuses it on every retry. The server stores the key with a fingerprint of the request and, once finished, the response. The draft's error cases are \`400\` when a required key is missing, \`422\` when a key is reused with a different payload, and \`409\` while the first request is still running. In the recorded run, six POSTs produced two PaySetu charges: the replay returned the first \`pay-000001\`, the changed amount got \`422\`, and the request sent 200 ms after its twin got \`409\`, to which the code adds \`Retry-After: 1\`.

{{diagram:l4-5-idempotency}}

The race is the important part. Two requests with the same key can arrive together, so "SELECT, then INSERT if absent" double-charges. The recorded service lets PostgreSQL decide: \`INSERT ... ON CONFLICT DO NOTHING\` on the primary key \`(client_id, key)\` succeeds for exactly one request, which does the work; the others read the row. Scope keys per client (in module 8, from the authenticated principal), publish an expiry such as 24 hours and purge older rows, and delete the row when processing fails before money moved, so that the client can retry. Forward the same key to PaySetu as well: if the service crashes after the charge but before storing the response, PaySetu's own deduplication still prevents a second charge (lesson 11.5).`,
  diagrams: [
    {
      id: 'l4-5-keyset',
      type: 'flow',
      title: 'Offset and keyset reach the same page differently',
      desc:
        'Two paths to page 10,001 of the Baner order list. With OFFSET 200000 LIMIT 20, PostgreSQL walks the index from the newest order, reads 200,020 entries and discards all but the last 20. With a keyset condition, it seeks directly to the position after the cursor, the last placed_at and id seen, and reads 20 entries. Both use the same index on store_code, placed_at descending and id descending.',
      cols: 4,
      rows: 2,
      nodes: [
        { id: 'req1', label: '?page=10000', sub: 'OFFSET 200000', kind: 'actor', at: [0, 0] },
        { id: 'scan', label: 'Walk 200,020 entries', sub: 'discard 200,000', kind: 'danger', at: [1, 0] },
        { id: 'idx', label: 'Index', sub: 'store, placed_at, id', kind: 'store', at: [2, 0] },
        { id: 'p1', label: '20 rows', sub: '40 ms', kind: 'state', at: [3, 0] },
        { id: 'req2', label: '?cursor=...', sub: '(placed_at, id) <', kind: 'actor', at: [0, 1] },
        { id: 'seek', label: 'Seek to the cursor', sub: 'read 20 entries', kind: 'box', at: [1, 1] },
        { id: 'p2', label: '20 rows', sub: '0.05 ms', kind: 'state', at: [3, 1] },
      ],
      edges: [
        { from: 'req1', to: 'scan', style: 'call' },
        { from: 'scan', to: 'idx', style: 'call' },
        { from: 'idx', to: 'p1', style: 'call' },
        { from: 'req2', to: 'seek', style: 'call' },
        { from: 'seek', to: 'idx', label: 'index seek', style: 'call', fromSide: 'top', toSide: 'bottom' },
        { from: 'seek', to: 'p2', style: 'call' },
      ],
    },
    {
      id: 'l4-5-idempotency',
      type: 'sequence',
      title: 'An idempotent POST /payments survives a lost response',
      desc:
        'Ananya\'s app sends POST /payments with Idempotency-Key K1. payment-service inserts K1 into the idempotency_key table, which succeeds because the key is new, charges ₹60.00 through PaySetu, stores the 201 response with the key and replies, but the reply is lost. The app retries with the same key and body. This time the insert affects no row, the stored row says COMPLETED with the same fingerprint, so payment-service returns the stored 201 with payment pay-000001 and PaySetu is not called again.',
      actors: [
        { id: 'app', label: "Ananya's app", kind: 'actor' },
        { id: 'svc', label: 'payment-service', kind: 'service' },
        { id: 'db', label: 'PostgreSQL', kind: 'store' },
        { id: 'ps', label: 'PaySetu', kind: 'external' },
      ],
      steps: [
        { from: 'app', to: 'svc', label: 'POST /payments, key K1' },
        { from: 'svc', to: 'db', label: 'INSERT K1 ON CONFLICT DO NOTHING: 1 row' },
        { from: 'svc', to: 'ps', label: 'charge ₹60.00' },
        { from: 'svc', to: 'db', label: 'store 201 + body for K1' },
        { from: 'svc', to: 'app', label: '201 pay-000001 lost', style: 'bad' },
        { from: 'app', to: 'svc', label: 'retry: same key, same body' },
        { from: 'svc', to: 'db', label: 'INSERT: 0 rows; read K1: COMPLETED' },
        { from: 'svc', to: 'app', label: '201 pay-000001 again', style: 'reply' },
        { note: 'charged once', over: ['ps'] },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs against PostgreSQL 19. The first is plain SQL: offset and keyset plans for page 10,001 of a million-row order table, the cost of the total count, and what happens to page 2 when a new order arrives. The second is `catalogue-service` with `JdbcClient`: an offset page rendered as `PagedModel`, a keyset cursor, a merge patch and a `202` import. The third is `payment-service` with an idempotency-key table, called six times.',
    tabs: [
      { label: 'Offset or keyset (psql)', example: 'm04/l4-5/offset-vs-keyset' },
      { label: 'Cursor API, merge patch, 202', example: 'm04/l4-5/cursor-api' },
      { label: 'Idempotent POST /payments', example: 'm04/l4-5/idempotency-key' },
    ],
    after:
      'In the plans, compare `rows=200020.00` under the offset\'s `Limit` with `rows=20.00` under the keyset, and look at the `Index Cond`: the row comparison is inside the index search, which is why the keyset page cost 4 buffers. The count shows why "page X of Y" is expensive on big tables. In the drift test, `RR-HYD-2027-999991` appears on both offset pages, while the keyset page continues with `999987`. The API run repeats the same effect over HTTP: `RR-SKU-0612` came back on offset page 1, the cursor did not repeat it. In the payment run, count the requests and the charges: six `POST`s, two rows in `paysetu_charge`, and both keys `COMPLETED` with the response they will replay for the next 24 hours.',
  },
  tryIt: [
    {
      id: 'l4-5-t1',
      type: 'predict',
      prompt:
        'The app shows products sorted by name, three per page, with `?page=0&size=3`, then `?page=1&size=3`. Between the two requests, a product named "A2 cow milk 1 l" is added, which sorts first. What is the first product on page 1?',
      options: [
        { text: 'The last product of page 0, shown again', correct: true, why: 'Right. Every row moved down by one, so offset 3 now points at the row that was third. The recorded run returned `RR-SKU-0612` on both pages.' },
        { text: 'The product that would have been fourth before the insert', correct: false, why: 'That is what a keyset cursor returns, because it continues after the last row seen, not after a count of rows.' },
        { text: '"A2 cow milk 1 l"', correct: false, why: 'It sorts first, so it lands on page 0, which the client has already read; the client never sees it in this pass.' },
        { text: 'An error, because the total changed', correct: false, why: 'Offset queries do not notice changes; they quietly return different rows.' },
      ],
    },
    {
      id: 'l4-5-t2',
      type: 'fixbug',
      prompt:
        'The Gachibowli order list sometimes skips orders when the app scrolls. Many orders share the same `placed_at` second. Click the two lines to fix.',
      code: `@GetMapping("/stores/{storeCode}/orders")
List<OrderRow> next(@PathVariable String storeCode, @RequestParam Instant afterPlacedAt) {
    return jdbc.sql("""
            SELECT order_no, placed_at, id FROM orders
            WHERE store_code = :store AND placed_at < :afterPlacedAt
            ORDER BY placed_at DESC
            LIMIT 20""")
            .param("store", storeCode).param("afterPlacedAt", afterPlacedAt)
            .query(OrderRow.class).list();
}`,
      bugLines: [5, 6],
      fix: 'Make the key unique and continue strictly after it: `ORDER BY placed_at DESC, id DESC` and `WHERE store_code = :store AND (placed_at, id) < (:afterPlacedAt, :afterId)`, with the cursor carrying both values and an index on `(store_code, placed_at DESC, id DESC)`.',
      why: 'With `placed_at` alone, orders that share the last timestamp of a page are either skipped (`<`) or repeated (`<=`). The id makes the order total, so the cursor always names exactly one row.',
    },
    {
      id: 'l4-5-t3',
      type: 'order',
      prompt: 'Put the steps of an idempotent `POST /payments` in order, for the first request with a new key.',
      items: [
        'The app generates a UUID and sends it as `Idempotency-Key` with the payment',
        'payment-service fingerprints the body and runs `INSERT ... ON CONFLICT DO NOTHING` for (client, key)',
        'The insert affects one row, so this request owns the key',
        'payment-service charges the customer through PaySetu, forwarding the same key',
        'payment-service stores the response status and body with the key',
        'payment-service returns `201`; a retry with the same key now receives the stored response',
      ],
      why: 'The unique constraint decides ownership before any money moves, the charge happens once, and the stored response is what every later retry receives. Storing the response before replying is what makes the replay identical.',
    },
  ],
  mistakes: [
    {
      mistake: 'Offering `?page=N` over a table that grows into millions of rows, with an exact total on every page.',
      fix: 'Use a keyset cursor and an index that matches the filter and sort. Drop the exact total or replace it with an estimate (`reltuples` in PostgreSQL), and cap the page size.',
    },
    {
      mistake: 'Sorting a cursor by a column that is not unique, such as `placed_at` or `name`.',
      fix: 'Append the primary key to both the `ORDER BY` and the cursor, and compare the pair with a row comparison.',
    },
    {
      mistake: 'Returning Spring Data\'s `Page` straight from a controller in Boot\'s default `direct` mode.',
      fix: 'Set `spring.data.web.pageable.serialization-mode=via-dto` so the JSON is `PagedModel`, or map to your own page record. `PageImpl`\'s JSON is not a stable contract.',
    },
    {
      mistake: 'Implementing idempotency as "look up the key, and insert it if absent".',
      fix: 'Two concurrent retries both see "absent" and both charge. Let a unique constraint decide (`INSERT ... ON CONFLICT DO NOTHING`, or Redis `SET ... NX`), then branch on the result.',
    },
    {
      mistake: 'Binding a merge-patch body to a record or entity.',
      fix: 'Absent and `null` look the same there, so either nothing can be cleared or everything missing is cleared. Read a `JsonNode`, merge, then validate the merged record.',
    },
    {
      mistake: 'Verbs and implementation details in paths: `/getOrdersByCustomer`, `/api/orderTable/list.json`.',
      fix: 'Nouns and hierarchy, `GET /customers/{id}/orders`; filters as query parameters; state changes as `POST` to a sub-resource.',
    },
  ],
  production:
    'Deep pagination is how scrapers and "export everything" scripts load a database during the evening peak, so public lists at Rasoi Rush use keyset cursors with a capped `limit`, and anything larger is an asynchronous export behind `202`. Every sort the API offers needs a matching index; review new sort options like schema changes, with `EXPLAIN (ANALYZE, BUFFERS)` on production-sized data. For the 50-million-row question in interviews, the answer is the recorded one at a larger scale: a composite index on the filter and sort keys, a unique tie-breaker, a seek condition and an opaque cursor, plus no exact count. Idempotency is a money control: `payment-service` rejects `POST /payments` without a key, keeps keys for 24 hours, purges them in small batches, and alerts on the rate of `409`s and `422`s, which reveal buggy clients. The idempotency table sits in the same database as the payments, so the stored response and the payment row can be written in one transaction. Merge patch keeps mobile payloads small, but validate the merged result exactly like a full update, or a client can null out a required field.',
  deeper:
    'A keyset cursor can also go backwards: reverse the comparison and the sort, fetch the page, then reverse the rows before returning them. Spring Data\'s `Window` and `ScrollPosition.keyset()` generate an equivalent seek condition from a derived query (lesson 6.4). When users really need "page X of Y" on a big table, combine an estimated total with a bounded offset, for example at most 100 pages, after which the UI switches to search. A row comparison `(a, b) < (x, y)` applies one operator to every column, so it fits only when all sort columns run in the same direction; for mixed directions, write the condition out as `a < :x OR (a = :x AND b > :y)` and declare the index with the same mixed directions. For idempotency, the fingerprint must be stable: hash the canonical form of the request (sorted keys, fixed number formats) if clients may serialise the same payment differently, and include the path and method. The draft also allows keys to be time-based so that they can be expired by the key alone. Finally, `202` with polling is simple; webhooks or events (module 10) avoid polling but need retries and signatures of their own.',
  interview: {
    answer:
      'For a 50-million-row table I avoid OFFSET: the database reads and discards every row before the page, so deep pages get slower, and inserts make pages repeat rows. I use keyset pagination on a unique sort key, for orders placed_at plus id, with a composite index on the filter and those columns, and seek past the last row with a row comparison. The client gets an opaque cursor, and I drop the exact count or estimate it. For a payment POST I require an Idempotency-Key. The server inserts the key with a fingerprint of the body under a unique constraint, so exactly one request does the work, stores the response, replays it for retries, and answers 422 for a reused key and 409 while the first is still running.',
    followUps: [
      {
        q: 'How do you show "page 1 of N" on that table?',
        a: 'Usually you do not: an exact `count(*)` reads every matching row on every request. Show "more results" with a cursor, use an estimate such as PostgreSQL\'s `reltuples` for a rough total, or limit offset paging to the first pages and send deeper users to search.',
      },
      {
        q: 'Where do you store idempotency keys, and for how long?',
        a: 'In the same PostgreSQL database as the payments, with a primary key on client and key, so the stored response commits with the payment; Redis with `SET NX` and a TTL also works. I publish an expiry, typically 24 hours, purge older keys in batches, and forward the key to PaySetu.',
      },
    ],
  },
  recall: {
    line: 'Nouns and hierarchy; OFFSET reads and discards everything before the page and drifts on inserts; keyset = unique sort key + matching index + row comparison + opaque cursor; PagedModel via-dto; merge patch: null removes, absent stays; 202 + status resource; Idempotency-Key: unique insert decides, replay, 422 different body, 409 in progress.',
    cards: [
      { front: 'Why does `OFFSET 200000 LIMIT 20` get slow?', back: 'The database still produces and discards the first 200,000 rows; the recorded plan scanned 200,020 index entries for 20 rows, while the keyset version read 20.' },
      { front: 'What makes a keyset cursor correct?', back: 'A unique, total sort order (append the id), an index on the filter and sort columns in that order, and a strict row comparison such as `(placed_at, id) < (:lastPlacedAt, :lastId)`.' },
      { front: 'Which status codes does the Idempotency-Key draft use for errors?', back: '400 when a required key is missing, 422 when a key is reused with a different payload, 409 when a retry arrives while the first request is still being processed.' },
      { front: 'In JSON Merge Patch, what do `null` and an absent member mean?', back: '`null` removes the member; an absent member leaves it unchanged. Arrays are replaced as a whole. Media type: `application/merge-patch+json` (RFC 7396).' },
    ],
  },
  quick: [
    {
      id: 'l4-5-q1',
      type: 'single',
      prompt: 'Which Boot property makes a returned `Page<T>` render as Spring Data\'s stable `PagedModel` JSON?',
      options: [
        { text: '`spring.data.web.pageable.serialization-mode=via-dto`', correct: true, why: 'The recorded run used it and got `{"content": [...], "page": {...}}`. Boot\'s default is `direct`.' },
        { text: '`spring.data.web.pageable.max-page-size=via-dto`', correct: false, why: 'That property caps the page size (2000 by default); it takes a number.' },
        { text: '`spring.jackson.serialization.paged-model=true`', correct: false, why: 'No such Jackson feature exists.' },
        { text: '`spring.mvc.pagination=keyset`', correct: false, why: 'No such property; Spring MVC has no pagination switch.' },
      ],
    },
    {
      id: 'l4-5-q2',
      type: 'multi',
      prompt: 'Which statements about keyset pagination are true? Select all that apply.',
      options: [
        { text: 'Each page costs about the same, however deep it is.', correct: true, why: 'The index seek starts at the cursor; the recorded deep page read 4 buffers.' },
        { text: 'Rows inserted between requests do not cause repeats.', correct: true, why: 'The cursor names a row, not a position, as the recorded drift test shows.' },
        { text: 'It lets the client jump straight to page 5,000.', correct: false, why: 'Keyset supports next and previous, not arbitrary jumps.' },
        { text: 'The sort key must be unique, or made unique with a tie-breaker.', correct: true, why: 'Otherwise rows that share the boundary value are skipped or repeated.' },
      ],
    },
    {
      id: 'l4-5-q3',
      type: 'short',
      prompt: 'Which status should `POST /imports` return when it starts a 40,000-row price import that finishes later?',
      accept: ['202', '202 Accepted', '/^202( accepted)?$/i'],
      answer: '`202 Accepted`, with `Location` pointing at a status resource such as `/imports/imp-0001` and, optionally, `Retry-After`.',
      why: 'The client learns that the work was accepted but not done, and where to check on it; the recorded run polled from `RUNNING` to `SUCCEEDED`.',
    },
  ],
  refs: [
    { title: 'IETF draft: The Idempotency-Key HTTP Header Field', url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/' },
    { title: 'RFC 7396: JSON Merge Patch', url: 'https://www.rfc-editor.org/rfc/rfc7396.html' },
    { title: 'Spring Data Commons reference: web support and PagedModel', url: 'https://docs.spring.io/spring-data/commons/reference/repositories/core-extensions.html' },
  ],
};

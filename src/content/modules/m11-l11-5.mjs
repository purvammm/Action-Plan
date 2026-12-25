// Lesson 11.5 · Idempotency and the outbox
export default {
  id: 'l11-5',
  num: '11.5',
  title: 'Idempotency and the outbox',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l11-2', 'l10-4', 'l5-4'],
  simple:
    'A service often has to do two things together: save an order and tell other services about it. Writing to the database and to Kafka separately means a crash between the two leaves them disagreeing, so the outbox pattern stores the message in the same database transaction and a relay sends it afterwards. Because messages and requests can then arrive more than once, every receiver remembers what it has already handled, using an ID or an idempotency key.',
  analogy: {
    text:
      'At a bank branch in Hyderabad, the cashier who accepts a cheque writes it into the ledger and into the dispatch book on the same page, under one stamp. A runner later carries whatever the dispatch book lists to the clearing house. If the runner is not sure a bundle arrived, he takes it again, and the clearing house checks each cheque number against its own register before crediting anything, so a second copy changes nothing.',
    limit:
      'The clearing house\'s check and credit happen at one desk; in software the "seen it" record must commit in the same transaction as the work it guards, or a crash between them brings the problem back.',
  },
  how: `#### The dual-write problem

Placing an order changes two systems: a row in PostgreSQL and an \`OrderPlaced\` record in Kafka. No transaction covers both, so every ordering of the two writes has a failure that leaves them disagreeing:

| Order of writes | Failure | Result |
|---|---|---|
| send inside the transaction, then commit | the transaction rolls back after the send | a *ghost event*: consumers act on an order that does not exist |
| commit, then send | the process dies, or Kafka is unreachable, after the commit | a *lost event*: the order exists, nobody hears about it |
| either, with a retry of the send | the first send succeeded but its ack was lost | a duplicate event |

The recorded run shows the first row: \`RR-PNQ-2027-000123\` had an unknown SKU, its transaction rolled back, and inventory-service had already reserved stock for it. Distributed transactions do not rescue this: Kafka does not take part in XA transactions (its own transactions cover Kafka only), and lesson 11.6 explains why two-phase commit is the wrong tool anyway.

#### The transactional outbox

Write the event into an \`outbox\` table **in the same local transaction** as the business change, and let a separate *relay* publish it later. The recorded table has an identity \`id\` (publication order), a unique \`event_id\` (for consumers to deduplicate), \`aggregate_id\` (the order ID, used as the Kafka key), \`event_type\`, a \`jsonb\` payload, \`created_at\` and \`published_at\`. If the order rolls back, its outbox row rolls back with it, as \`RR-HYD-2027-000125\` showed; if it commits, the event is durable and will be sent.

{{diagram:l11-5-outbox}}

#### The relay: polling or change data capture

A *polling relay* runs every few hundred milliseconds in one transaction: \`select ... where published_at is null order by id limit 100 for update skip locked\`, send each row with its key, **wait for the broker's acknowledgement**, then \`update outbox set published_at = now()\` and commit. Whatever point it crashes at, the worst outcome is a resend, never a loss: in the recorded run the relay died after Kafka acknowledged the record and before its commit, so the row stayed pending and the restarted relay published it again at offset 1. \`skip locked\` lets a second relay take other rows instead of waiting (lesson 5.4), which helps throughput but can publish two events of one order out of sequence; keep per-key order with a single active relay, or by giving each relay a fixed share of aggregate IDs. A partial index on unpublished rows keeps polling cheap, and a clean-up job deletes old published rows.

*Change data capture* (CDC) reads the database's write-ahead log instead of polling. Debezium's PostgreSQL connector streams the outbox table through a logical replication slot, and its outbox event router turns each inserted row into a Kafka record keyed by the aggregate ID. The router expects an insert-only table (it warns on updates and drops deletes), so with CDC you never set \`published_at\`; many teams insert and delete the row in the same transaction. Latency drops to tens of milliseconds and the database sees no polling queries, but you now run Kafka Connect, and a stopped connector makes PostgreSQL keep WAL for its slot until the disk fills, unless \`max_slot_wal_keep_size\` caps it.

| | Polling relay | CDC (Debezium) | Spring Modulith externalisation |
|---|---|---|---|
| Moving parts | a scheduled method | Kafka Connect, a replication slot | the event registry (lesson 11.2) |
| Latency | the polling interval | tens of ms | right after the commit |
| Ordering per key | one active relay | kept per table | not guaranteed under concurrent resubmission |
| Failure handling | resend pending rows | resume from the slot's position | resubmit \`FAILED\` publications |

Spring Modulith's \`@Externalized\` events already behave like an outbox: the registry row commits with the order, and a failed send stays resubmittable. Its reference documentation says the listener-based mode lacks features of a real outbox implementation, and version 2.1 added \`spring.modulith.events.externalization.mode=outbox\` with the Namastack Outbox or JobRunr for teams that need them.

#### Consumers: the inbox

At-least-once delivery from the relay means consumers see duplicates, with new offsets. inventory-service records each event in an *inbox* table keyed by \`(consumer, event_id)\` and inserts into it with \`on conflict do nothing\` **in the same transaction** as the reservation: one row inserted means new, zero means "seen before, skip". The recorded duplicate at offset 1 was skipped, and \`RR-BLR-2027-000124\` has exactly one reservation. The event ID is minted once, by the producer, when the outbox row is written; the Kafka offset changes on every resend and cannot identify an event.

#### End-to-end idempotency keys

HTTP calls need the same protection. The client generates an \`Idempotency-Key\` (a UUID) for each *logical* operation and sends it on every retry. The server claims the key before doing any work (\`insert ... on conflict do nothing\`, committed at once so that a concurrent retry can see it), stores a *fingerprint* of the request, and later the response:

- a retry while the first request is still running gets 409 with \`Retry-After\`;
- a retry after completion gets the stored response, here with \`Idempotent-Replayed: true\`;
- the same key with a different request (another amount) gets 422.

That is exactly what the IETF draft *The Idempotency-Key HTTP Header Field* (draft 09, November 2026, still an Internet-Draft) recommends. Then pass the key on: payment-service sends it to PaySetu as PaySetu's own idempotency key, so even a retry that payment-service itself makes cannot charge twice. Keep keys for at least as long as any client might retry, typically 24 hours.

#### Per-key ordering

Kafka keeps order only inside one partition, so everything about one order must use its order ID as the key: the outbox row's \`aggregate_id\`, the relay's record key, and the consumer's sequential processing of each partition. The Kafka 4.4 producer defaults help: \`enable.idempotence=true\` and \`acks=all\` with at most 5 requests in flight keep a retried batch from overtaking a later one.`,
  diagrams: [
    {
      id: 'l11-5-outbox',
      type: 'raw',
      title: 'Outbox, relay and inbox',
      desc:
        'order-service writes the order row and an outbox row in one local transaction in the orders database. A relay polls unpublished outbox rows with FOR UPDATE SKIP LOCKED, publishes each one to the order-events topic with the order ID as the key, waits for the acknowledgement, then marks the row published. If it crashes in between, it publishes the row again later. inventory-service consumes order-events and, in one transaction in its own database, inserts the event ID into its inbox table and reserves stock; a duplicate event inserts zero inbox rows and is skipped.',
      svg: `<svg viewBox="0 0 640 288" xmlns="http://www.w3.org/2000/svg">
<g class="dg-group"><rect class="dg-group-box" x="4" y="4" width="300" height="276" rx="16"/><text class="dg-group-label" x="16" y="20">order-service</text></g>
<path class="dg-edge dg-call" d="M90,86 L90,118" fill="none" marker-end="url(#ah-l11-5-outbox)"/>
<g class="dg-elabel"><rect x="106.5" y="92" width="111.0" height="19" rx="5"/><text class="dg-small" x="162" y="102" text-anchor="middle" dominant-baseline="middle">one transaction</text></g>
<path class="dg-edge dg-call" d="M90,212 L90,182" fill="none" marker-end="url(#ah-l11-5-outbox)"/>
<g class="dg-elabel"><rect x="101.0" y="187" width="78.0" height="19" rx="5"/><text class="dg-small" x="140" y="197" text-anchor="middle" dominant-baseline="middle">poll, mark</text></g>
<path class="dg-edge dg-event" d="M160,238 L318,238" fill="none" marker-end="url(#ahe-l11-5-outbox)"/>
<g class="dg-elabel"><rect x="201.7" y="214" width="84.6" height="19" rx="5"/><text class="dg-small" x="244" y="224" text-anchor="middle" dominant-baseline="middle">OrderPlaced</text></g>
<path class="dg-edge dg-event" d="M450,238 L559,238 L559,178" fill="none" marker-end="url(#ahe-l11-5-outbox)"/>
<g class="dg-elabel"><rect x="451.1" y="214" width="97.8" height="19" rx="5"/><text class="dg-small" x="500" y="224" text-anchor="middle" dominant-baseline="middle">at least once</text></g>
<path class="dg-edge dg-call" d="M559,120 L559,88" fill="none" marker-end="url(#ah-l11-5-outbox)"/>
<g class="dg-elabel"><rect x="434.5" y="94" width="111.0" height="19" rx="5"/><text class="dg-small" x="490" y="104" text-anchor="middle" dominant-baseline="middle">one transaction</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="20" y="30" width="140" height="56" rx="14"/><text class="dg-text dg-strong" x="90" y="50.0" text-anchor="middle" dominant-baseline="middle">OrderService</text><text class="dg-sub" x="90" y="66.0" text-anchor="middle" dominant-baseline="middle">POST /orders</text></g>
<g class="dg-node dg-store"><path class="dg-shape" d="M20,128 a70,8 0 0 0 140,0 v44 a70,8 0 0 1 -140,0 z"/><ellipse class="dg-shape" cx="90" cy="128" rx="70" ry="8"/><text class="dg-text dg-strong" x="90" y="147.0" text-anchor="middle" dominant-baseline="middle">orders DB</text><text class="dg-sub" x="90" y="163.0" text-anchor="middle" dominant-baseline="middle">orders + outbox</text></g>
<g class="dg-node dg-box"><rect class="dg-shape" x="20" y="212" width="140" height="56" rx="8"/><text class="dg-text dg-strong" x="90" y="232.0" text-anchor="middle" dominant-baseline="middle">Outbox relay</text><text class="dg-sub" x="90" y="248.0" text-anchor="middle" dominant-baseline="middle">skip locked, ack, mark</text></g>
<g class="dg-node dg-topic"><rect class="dg-shape" x="320" y="212" width="130" height="52" rx="6"/><line class="dg-seg" x1="352.5" y1="212" x2="352.5" y2="220"/><line class="dg-seg" x1="385" y1="212" x2="385" y2="220"/><line class="dg-seg" x1="417.5" y1="212" x2="417.5" y2="220"/><text class="dg-text dg-strong" x="385" y="230.0" text-anchor="middle" dominant-baseline="middle">order-events</text><text class="dg-sub" x="385" y="246.0" text-anchor="middle" dominant-baseline="middle">key = order ID</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="484" y="120" width="150" height="56" rx="14"/><text class="dg-text dg-strong" x="559" y="140.0" text-anchor="middle" dominant-baseline="middle">inventory-service</text><text class="dg-sub" x="559" y="156.0" text-anchor="middle" dominant-baseline="middle">listener</text></g>
<g class="dg-node dg-store"><path class="dg-shape" d="M484,34 a75,8 0 0 0 150,0 v46 a75,8 0 0 1 -150,0 z"/><ellipse class="dg-shape" cx="559" cy="34" rx="75" ry="8"/><text class="dg-text dg-strong" x="559" y="54.0" text-anchor="middle" dominant-baseline="middle">inventory DB</text><text class="dg-sub" x="559" y="70.0" text-anchor="middle" dominant-baseline="middle">inbox + reservation</text></g>
</svg>`,
    },
  ],
  example: {
    intro:
      'Two recorded runs. The first replays the double-charge incident on Boot 4.2.1 and PostgreSQL 19: order-service calls payment-service with a 1 s read timeout and retries, while PaySetu\'s UPI switch takes 1.5 s for the first charge. Version 1 of the payment API has no idempotency; version 2 takes an `Idempotency-Key` and passes it on to PaySetu. The second run places orders with a dual write and with an outbox on PostgreSQL 19 and Kafka 4.4.0, crashes the relay after Kafka\'s acknowledgement, and lets inventory-service deduplicate with an inbox table. To inject these failures yourself, and watch consistency with idempotency switched on and off, use the outbox and saga simulator in lesson 11.6.',
    tabs: [
      { label: 'The double charge and the idempotency key', example: 'm11/l11-5/idempotency-key' },
      { label: 'Dual write, outbox, relay crash, inbox', example: 'm11/l11-5/outbox-relay' },
      {
        label: 'A CDC relay with Debezium',
        illustrative: true,
        code: {
          lang: 'json',
          title: 'POST /connectors on Kafka Connect',
          code: `{
  "name": "orders-outbox",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "plugin.name": "pgoutput",
    "database.hostname": "postgres",
    "database.port": "5432",
    "database.user": "orders_cdc",
    "database.password": "\${env:ORDERS_CDC_PASSWORD}",
    "database.dbname": "orders",
    "topic.prefix": "orders",
    "slot.name": "orders_outbox",
    "table.include.list": "public.outbox",
    "transforms": "outbox",
    "transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
    "transforms.outbox.table.field.event.id": "event_id",
    "transforms.outbox.table.field.event.key": "aggregate_id",
    "transforms.outbox.table.field.event.payload": "payload",
    "transforms.outbox.route.by.field": "event_type",
    "transforms.outbox.route.topic.replacement": "order-events"
  }
}`,
        },
        why: 'Needs Kafka Connect with the Debezium plug-in and PostgreSQL logical replication, which the build sandbox does not run; the env: placeholder also needs config.providers=env on the Connect worker.',
      },
    ],
    after:
      'In the first run, step 1 is the incident: order-service gave up after 1 s, retried, and got a 201, so the app showed success, while PaySetu had debited ₹120.00 for a ₹60 order and payment-service held two rows for it. In step 2 the first attempt also timed out, but the key was already claimed, so the retry got 409 and `Retry-After: 1`, and the third attempt received the stored 201 marked `Idempotent-Replayed`. PaySetu charged once. Step 3 shows the fingerprint check: the same key with ₹9.00 got 422. In the second run, the dual write left a reservation for an order that never existed; the outbox kept a failed order\'s event out entirely; the relay crash produced a duplicate at offset 1, which the inbox skipped. Final state: one reservation for each event, and the ghost from the dual write is the only inconsistency left.',
  },
  tryIt: [
    {
      id: 'l11-5-t1',
      type: 'design',
      prompt:
        'order-service must publish `OrderPlaced` whenever an order commits, at about 50 orders a second at peak, with one PostgreSQL primary. The platform team does not run Kafka Connect. Which design do you choose?',
      options: [
        { text: '`kafkaTemplate.send(...)` inside the `@Transactional` method, after the inserts', correct: false, why: 'A rollback after the send leaves a ghost event, as the recorded run showed, and a crash after the commit but before the send loses one.' },
        { text: '`@TransactionalEventListener(phase = AFTER_COMMIT)` that sends to Kafka', correct: false, why: 'It removes ghost events but still loses one whenever the JVM dies or Kafka is unreachable between the commit and the send.' },
        { text: 'An outbox row in the same transaction and one active polling relay (200 ms interval, `for update skip locked`, ack before marking), with consumers deduplicating by `event_id`', correct: true, why: 'No ghost and no loss; duplicates are possible and handled by the inbox; one active relay keeps per-order ordering; 50 rows a second is light work for a polling query on a partial index.' },
        { text: 'Debezium CDC on the orders database', correct: false, why: 'A sound design in general, but it needs Kafka Connect and a replication slot that the team would have to run and monitor; at this volume the polling relay meets the need.' },
      ],
    },
    {
      id: 'l11-5-t2',
      type: 'fixbug',
      prompt:
        'This relay sometimes loses events: after a broker outage, rows are marked published but never reached Kafka. Click the faulty line.',
      code: `@Transactional
public int relayBatch() {
    var batch = pendingRows();                     // select ... for update skip locked
    for (Pending p : batch) {
        kafka.send("order-events", p.aggregateId(), p.payload());
        jdbc.sql("update outbox set published_at = now() where id = ?")
                .param(p.id()).update();
    }
    return batch.size();
}`,
      bugLines: [5],
      fix: 'Wait for the acknowledgement before marking the row: `kafka.send(record).get(10, TimeUnit.SECONDS)`, so a failed send throws and rolls the batch back. Then the rows stay pending and are retried.',
      why: '`send` is asynchronous; without waiting for the future, the transaction commits `published_at` while the record may still fail. Marking before the ack turns at-least-once into at-most-once.',
    },
    {
      id: 'l11-5-t3',
      type: 'self',
      prompt:
        'Design `POST /payments` for payment-service so that the incident cannot repeat: the request, the table, every response for a repeated key, and what goes to PaySetu. Compare with the model.',
      checklist: [
        'The client creates one `Idempotency-Key` per logical payment and reuses it on every retry.',
        'The server claims the key in a committed insert before calling PaySetu.',
        'A fingerprint of the request is stored, and a mismatch returns 422.',
        'A retry during processing returns 409 with `Retry-After`; a retry after completion returns the stored response.',
        'The same key is sent to PaySetu, so the provider deduplicates too.',
        'Failures before PaySetu answers release or mark the key, so the client can retry safely.',
        'Keys expire after a retention period longer than any client\'s retry window.',
      ],
      model:
        'order-service generates `Idempotency-Key: 6f1c2a9e-...` when the customer presses Pay and stores it with the order, so every retry, even after a restart, sends the same key. payment-service has `idempotency_key(key primary key, fingerprint, status, response_status, response_body, created_at)`. It first runs `insert ... on conflict (key) do nothing` in its own committed transaction. If the insert claimed the key, it calls PaySetu with the same key, saves the payment and stores the 201 response with status `COMPLETED`. If not, it compares fingerprints (order ID, VPA, amount): different means 422; `IN_PROGRESS` means 409 with `Retry-After: 1`; `COMPLETED` means the stored status and body with `Idempotent-Replayed: true`. If PaySetu fails with a definite error, it marks the key `FAILED` with that response so the client sees a consistent answer; if PaySetu times out, the key stays `IN_PROGRESS` and a reconciliation job asks PaySetu for the charge status. A nightly job deletes keys older than 24 hours. The recorded run shows the 409, replay and 422 paths and a single PaySetu charge.',
    },
  ],
  mistakes: [
    {
      mistake: 'Publishing to Kafka from inside the `@Transactional` method and calling it "transactional".',
      fix: 'Kafka is not part of the database transaction: a rollback after the send leaves a ghost event. Write an outbox row in the transaction and relay it.',
    },
    {
      mistake: 'Marking outbox rows as published before the broker has acknowledged them.',
      fix: 'Wait for the send future, then mark and commit. Accept duplicates; never accept losses.',
    },
    {
      mistake: 'Deduplicating consumers by Kafka offset or by "same payload".',
      fix: 'A resend gets a new offset, and two legitimate events can have equal payloads. Mint an `event_id` in the outbox row and deduplicate on `(consumer, event_id)`.',
    },
    {
      mistake: 'Generating a new idempotency key for each HTTP attempt.',
      fix: 'The key identifies the logical operation, not the attempt. Create it once (when the customer presses Pay), store it, and reuse it on every retry.',
    },
    {
      mistake: 'Storing the idempotency key in the same transaction as the PaySetu call\'s result only.',
      fix: 'A concurrent retry cannot see an uncommitted key and charges again. Claim the key in a committed insert first, then do the work, then store the response.',
    },
    {
      mistake: 'Running several polling relays with `skip locked` and assuming per-order ordering still holds.',
      fix: 'Two relays can publish one order\'s events out of sequence. Use one active relay, or split the outbox by aggregate ID so each order always goes through the same relay.',
    },
  ],
  production:
    'The outbox turns "maybe lost" into "maybe duplicated", so measure both ends. Alert on the age of the oldest unpublished outbox row (more than a minute at Rasoi Rush means the relay is stuck), and on inbox duplicates as a rate: a sudden rise means a relay or consumer is looping. Keep the outbox small with a clean-up job, partition it by day if volumes are high, and give the relay its own database role with rights on the outbox only. With CDC, monitor replication-slot lag and set `max_slot_wal_keep_size`, because a stopped connector otherwise fills the primary\'s disk. For HTTP idempotency, the key store sits on the hot path of every payment: index it, expire keys after 24 hours, and store responses small (status and IDs, not full documents). Pass keys to every downstream that charges money or sends messages, and reconcile with PaySetu daily anyway, because no design survives every bug. After the double-charge incident, Rasoi Rush added three things: idempotency keys from the app to PaySetu, a refund job for any order with two captures, and an alert on payments per order greater than one.',
  deeper:
    'Why does the polling query use `for update skip locked` rather than plain `for update`? Without `skip locked`, a second relay blocks on the first one\'s locked rows and the two run in lock-step; with it, each takes a different batch. Ordering then needs care, which is why many teams run one relay as a leader (a PostgreSQL advisory lock or Kubernetes leader election) and others as standbys. With CDC, PostgreSQL\'s `pgoutput` plug-in decodes committed transactions in commit order, so outbox rows reach Kafka in the order their transactions committed, which is stronger than ordering by an identity column, whose values are allocated before commit. Kafka transactions plus `isolation.level=read_committed` can make a consume, process and produce step exactly-once inside Kafka, but the moment a database row or a PaySetu charge is involved, idempotent consumers are needed again. The idempotency-key draft defines the header as a Structured Field string, so on the wire the value is quoted (`Idempotency-Key: "8e03978e-..."`); many providers also accept unquoted keys, so be strict in what you send and tolerant in what you accept.',
  interview: {
    answer:
      'The dual-write problem is updating two systems, the database and Kafka, without a shared transaction. Send then roll back gives consumers a ghost event; commit then crash before sending loses the event. The outbox writes the event into a table in the same local transaction as the order. A relay, either a polling job with `for update skip locked` or Debezium reading the WAL, publishes each row with the order ID as key, waits for the ack and only then marks it published. So events are never lost, but can be duplicated, which is why consumers keep an inbox keyed by event ID in the same transaction as their work. For HTTP, the same idea is an idempotency key, passed end to end so PaySetu cannot charge twice.',
    followUps: [
      {
        q: 'Why not use Kafka transactions or XA instead?',
        a: 'Kafka transactions cover writes inside Kafka only, and Kafka does not join XA. Two-phase commit would also couple the services\' availability and hold locks while a coordinator decides, which is what sagas avoid.',
      },
      {
        q: 'Polling relay or CDC?',
        a: 'Polling is a scheduled method and a partial index, fine for tens or hundreds of events a second. CDC gives lower latency and commit-order delivery without polling queries, at the cost of running Kafka Connect and watching replication-slot lag.',
      },
    ],
  },
  recall: {
    line: 'Dual writes lose or invent events; write an outbox row in the same transaction, relay with ack-then-mark (polling with skip locked, or CDC), dedupe consumers by event_id in an inbox, and make HTTP retries safe with an end-to-end Idempotency-Key.',
    cards: [
      { front: 'What is the dual-write problem?', back: 'Writing to two systems (database and Kafka) without a shared transaction: a rollback after the send gives a ghost event, a crash after the commit loses the event, and retries create duplicates.' },
      { front: 'In a polling outbox relay, why must you wait for the broker\'s ack before marking a row published?', back: 'If you mark first and the send fails, the row is never retried: an event is lost. Ack-then-mark means a crash can only cause a duplicate.' },
      { front: 'What does a server return for a repeated `Idempotency-Key`?', back: 'The stored response if the first request completed (with a replay marker); 409 Conflict with `Retry-After` if it is still in progress; 422 if the key is reused with a different request.' },
      { front: 'Why must the outbox be insert-only when Debezium relays it?', back: 'Debezium\'s outbox event router turns inserts into Kafka records, warns on updates and drops deletes, so marking rows `published_at` makes no sense with CDC.' },
    ],
  },
  quick: [
    {
      id: 'l11-5-q1',
      type: 'single',
      prompt: 'In the recorded double-charge replay, why did version 1 debit ₹120.00 for a ₹60 order?',
      options: [
        { text: 'order-service timed out after 1 s and retried, while payment-service and PaySetu finished the first charge; nothing linked the two attempts', correct: true, why: 'A timeout is an unknown outcome. Without an idempotency key, the retry was a new payment.' },
        { text: 'PaySetu charged twice because of a bug in its sandbox', correct: false, why: 'PaySetu received two separate charge requests; with a key it deduplicates, as version 2 shows.' },
        { text: 'The database committed the payment row twice in one transaction', correct: false, why: 'Two separate requests each inserted their own row.' },
      ],
    },
    {
      id: 'l11-5-q2',
      type: 'multi',
      prompt: 'Which statements about the transactional outbox are true? Select all that apply.',
      options: [
        { text: 'If the business transaction rolls back, the outbox row rolls back with it.', correct: true, why: 'They are in one local transaction, as `RR-HYD-2027-000125` showed.' },
        { text: 'Consumers must still be idempotent.', correct: true, why: 'A relay crash between ack and mark resends the row, recorded at offset 1.' },
        { text: 'The relay should use the Kafka offset as the event ID.', correct: false, why: 'Offsets do not exist when the row is written and change on every resend; the producer mints `event_id`.' },
        { text: 'One active relay keeps per-order ordering by publishing in `id` order.', correct: true, why: 'Several relays with `skip locked` can interleave one order\'s events.' },
      ],
    },
    {
      id: 'l11-5-q3',
      type: 'short',
      prompt: 'Which HTTP status does the IETF idempotency-key draft recommend when a retry arrives while the original request is still being processed?',
      accept: ['409', '409 Conflict', '/^409(\\s+conflict)?$/i'],
      answer: '409 Conflict, ideally with `Retry-After`; the recorded payment-service answered `409 request in progress, Retry-After: 1`.',
      why: 'The client needs no correction, only patience; 422 is for a key reused with a different payload.',
    },
  ],
  refs: [
    { title: 'IETF draft: The Idempotency-Key HTTP Header Field', url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/' },
    { title: 'Debezium documentation: outbox event router', url: 'https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html' },
    { title: 'PostgreSQL documentation: SELECT, the locking clause (SKIP LOCKED)', url: 'https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE' },
  ],
};

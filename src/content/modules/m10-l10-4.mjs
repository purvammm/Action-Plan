// Lesson 10.4 · Reliable consumers
export default {
  id: 'l10-4',
  num: '10.4',
  title: 'Reliable consumers',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l10-3', 'l5-4'],
  simple:
    'Kafka delivers every record at least once, so a consumer sometimes sees the same record twice, and some records can never be processed at all. A reliable consumer retries what may succeed later, parks what never will in a dead-letter topic, and makes a second delivery of the same event harmless. With those three habits, notification-service survives crashes, provider outages and bad data without losing or doubling an SMS.',
  analogy: {
    text:
      'At the Baner dark store\'s packing desk, a slip whose item is briefly out of stock goes into a "try again in ten minutes" tray, so the queue keeps moving. A slip with an item code that does not exist goes into the supervisor\'s problem tray instead of blocking the desk all evening. And every packed order is stamped against its slip number in the register, so when the printer jams and prints a slip twice, the packer sees the stamp and sets the duplicate aside.',
    limit:
      'The analogy breaks at the stamp: a packer stamps and packs in one movement, but in software the database write and Kafka\'s offset commit happen in two systems, so the duplicate check must sit in the same database transaction as the work.',
  },
  how: `#### At-least-once, and what a crash redelivers

The listener container commits an offset only after your listener has returned, so a consumer that crashes in between receives the same record again after restarting: *at-least-once* delivery. Committing before processing would give *at-most-once*: nothing is redelivered, and a crash loses the record. Kafka's *exactly-once* (transactions with \`isolation.level=read_committed\`) makes a read-process-write step atomic **inside Kafka** only; it cannot cover a PostgreSQL row or an SMS. For side effects, the working answer is at-least-once delivery plus idempotent processing.

How much is redelivered depends on the *ack mode* (\`spring.kafka.listener.ack-mode\`): \`BATCH\` (the default) commits after all records of a poll, up to \`max.poll.records\` (500); \`RECORD\` after each record; \`COUNT\`, \`TIME\` and \`COUNT_TIME\` after a number of records or an interval; \`MANUAL\` and \`MANUAL_IMMEDIATE\` when you call \`Acknowledgment.acknowledge()\`. In the recorded run, with \`RECORD\`, the JVM was halted after the database commit for offset 2: both groups showed \`current offset 2, log end 3, lag 1\`, and offset 2 came back after the restart. It came back after 38 s, not at once, because the dead consumers kept their partition until the 45 s \`session.timeout.ms\` ran out.

{{diagram:l10-4-redelivery}}

#### Blocking retries with DefaultErrorHandler

When a listener throws, the container calls the \`CommonErrorHandler\`; Boot puts your \`CommonErrorHandler\` bean on its auto-configured container factory. \`DefaultErrorHandler\` commits the offsets of the records that succeeded, seeks the failed record and the rest of the batch back, and the next poll delivers it again. Its default back-off is \`FixedBackOff(0, 9)\`: ten attempts with no back-off between them (each one only waits for the next poll), after which the record is **logged and skipped**. Give it a recoverer instead: \`DeadLetterPublishingRecoverer\` publishes the record to \`<topic>-dlt\` in the same partition (the \`-dlt\` suffix has been the standard since Spring Kafka 3.3; older code used \`.DLT\`), with headers such as \`kafka_dlt-exception-fqcn\`, \`kafka_dlt-exception-cause-fqcn\`, \`kafka_dlt-original-offset\` and a stack trace. Some exceptions are never retried: \`DeserializationException\`, \`MessageConversionException\`, \`ConversionException\`, \`MethodArgumentResolutionException\`, \`NoSuchMethodException\` and \`ClassCastException\`; add yours with \`addNotRetryableExceptions\` (recorded: \`InvalidPhoneNumberException\`, one attempt).

These retries **block the partition**. In the recorded run, Rohan's order \`RR-BLR-2027-000127\` waited 3.7 s behind failures that came before it. The back-off sleeps on the consumer thread, so keep the total well below \`max.poll.interval.ms\` (5 minutes), or switch to \`ContainerPausingBackOffHandler\`. Spring Kafka 4.2 also adds \`setMaxRecoveryFailures\`, so a record whose dead-letter publish keeps failing is eventually skipped instead of retried indefinitely.

#### Poison pills

A *poison pill* is a record that can never be processed, such as truncated JSON from a buggy producer. If the value deserialiser fails, the failure happens inside \`poll()\`, before any listener or error handler sees a record: in the recorded run the consumer stayed at offset 2 and wrote 98,441 \`ERROR\` entries (286 MB of log) in about four seconds, while the dead-letter topic stayed empty. Wrap the real deserialiser in \`ErrorHandlingDeserializer\` (\`spring.deserializer.value.delegate.class\`): it catches the failure and hands the raw bytes to the error handler, which sends them straight to the dead-letter topic. Because those bytes are not an \`OrderPlaced\`, give \`DeadLetterPublishingRecoverer\` a \`byte[]\` template next to the JSON one, as the recorded configuration does.

#### Non-blocking retries with @RetryableTopic

\`@RetryableTopic(attempts = "4", backOff = @BackOff(delay = 1000, multiplier = 2.0), exclude = InvalidPhoneNumberException.class)\` moves a failed record to \`order-events-retry-1000\`, then \`-retry-2000\` and \`-retry-4000\`, and finally to \`order-events-dlt\`, where a \`@DltHandler\` method receives it. Each retry topic's consumer holds the record until it is due, and the main topic keeps flowing: in the recorded run, \`000127\` was processed at 1.6 s while \`000124\` was still being retried at 1.0 s and 3.0 s. The defaults are 3 attempts with a 1 s delay. With an exponential back-off, each retry topic is named after its delay (the recorded topic list), and since Spring Kafka 3.2 the topic of the maximum delay is reused for any further attempts. \`@BackOff\` is Spring Kafka's own annotation since 4.0, replacing Spring Retry's \`@Backoff\`. Records moved this way carry \`kafka_original-*\` and \`kafka_exception-*\` headers, without the \`dlt-\` part. Boot can apply the same idea to every listener with \`spring.kafka.retry.topic.enabled=true\` and \`spring.kafka.retry.topic.attempts\` and \`backoff.*\`.

{{diagram:l10-4-retry-topics}}

| | Blocking (\`DefaultErrorHandler\`) | Non-blocking (\`@RetryableTopic\`) |
|---|---|---|
| order per key | kept | lost for retried records |
| other records while retrying | wait | keep flowing |
| long outages | hold the partition; watch \`max.poll.interval.ms\` | fine: hours of back-off are possible |
| extra topics | \`-dlt\` | one per delay, plus \`-dlt\` |
| suits | short glitches, ordered state changes | slow partners, SMS and e-mail |

#### Idempotent consumers

Duplicates are normal: order-service resends after a timeout (recorded: the same event ID at offsets 0 and 1), a consumer crashes before its commit, or a rebalance moves a partition mid-batch. Give every event an ID that the producer mints once, never the offset, and make the effect safe to repeat. Some effects are naturally idempotent: \`update orders set status = 'PAID' where order_id = ? and status = 'PLACED'\` does nothing the second time. Otherwise, keep a processed-event table keyed by \`(consumer, event_id)\` and insert into it **in the same transaction** as the effect: \`insert ... on conflict do nothing\` returning 0 rows means "seen before, skip". The recorded naive group sent two SMS per order; the idempotent group sent one. When the effect leaves your database, as a PaySetu refund does, pass the event ID on as the provider's idempotency key (lesson 11.5).

#### Share consumers (awareness)

Kafka 4 adds *share groups* (KIP-932, "queues for Kafka"): the consumers of a share group read the same partitions together, each record is locked for one consumer for 30 s by default, and the consumer acknowledges it, releases it for another attempt or rejects it. After 5 delivery attempts (\`group.share.delivery.count.limit\`) the broker stops delivering it. A share group can have more consumers than partitions, but gives no ordering guarantee. Spring for Apache Kafka added share consumers in 4.0 and declared them fully supported in 4.1 on Kafka 4.2 (\`ShareKafkaListenerContainerFactory\`, \`DefaultShareConsumerFactory\`). They suit order-insensitive work such as sending SMS; per-order state changes stay with consumer groups.`,
  diagrams: [
    {
      id: 'l10-4-redelivery',
      type: 'sequence',
      title: 'A crash between the database commit and the offset commit',
      desc:
        'The listener container polls offset 2, the OrderPlaced event for RR-BLR-2027-000124, from order-events. The idempotent listener inserts the event ID into processed_event and the SMS row into sms_log, and PostgreSQL commits both. The JVM then dies before the container commits offset 3, so Kafka still has offset 2 as the group\'s position. After the restart, once the session timeout has expired, the container polls offset 2 again. This time the insert into processed_event hits the primary key and inserts zero rows, so the listener skips the SMS and returns, and the container commits offset 3.',
      actors: [
        { id: 'k', label: 'order-events', kind: 'topic' },
        { id: 'c', label: 'Listener container', kind: 'box' },
        { id: 'l', label: 'SmsService', kind: 'service' },
        { id: 'db', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'k', to: 'c', label: 'poll: offset 2' },
        { from: 'c', to: 'l', label: 'sendOnce(event)' },
        { from: 'l', to: 'db', label: '2 inserts, commit' },
        { note: 'JVM halted here: offset 3 never committed', over: ['c', 'l'] },
        { divider: 'restart: redelivered once the 45 s session timeout ends' },
        { from: 'k', to: 'c', label: 'poll: offset 2 again' },
        { from: 'c', to: 'l', label: 'sendOnce(event)' },
        { from: 'l', to: 'db', label: 'insert: 0 rows' },
        { from: 'l', to: 'c', label: 'skip the SMS', style: 'reply' },
        { from: 'c', to: 'k', label: 'commit offset 3' },
      ],
    },
    {
      id: 'l10-4-retry-topics',
      type: 'raw',
      title: 'Non-blocking retries: the path of a failing record',
      desc:
        'A record that fails on order-events is published to order-events-retry-1000 and consumed again about 1 second later as attempt 2. If it fails again it moves to order-events-retry-2000 for attempt 3 after 2 seconds, then to order-events-retry-4000 for attempt 4 after 4 seconds, and after the fourth failure to order-events-dlt, where the @DltHandler method receives it. A record that fails with an excluded exception, such as InvalidPhoneNumberException, goes from order-events straight to the dead-letter topic. An operator fixes the cause and replays dead-lettered records. Meanwhile, the main topic keeps delivering later records.',
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<g class="dg-node dg-topic"><rect class="dg-shape" x="10" y="30" width="170" height="60" rx="6"/><rect class="dg-shape" x="225" y="30" width="170" height="60" rx="6"/><rect class="dg-shape" x="440" y="30" width="170" height="60" rx="6"/><rect class="dg-shape" x="440" y="160" width="170" height="60" rx="6"/><rect class="dg-shape" x="225" y="160" width="170" height="60" rx="6"/></g>
<text class="dg-text dg-strong" x="95" y="55" text-anchor="middle">attempt 1</text>
<text class="dg-small" x="95" y="75" text-anchor="middle">order-events</text>
<text class="dg-text dg-strong" x="310" y="55" text-anchor="middle">attempt 2, after 1 s</text>
<text class="dg-small" x="310" y="75" text-anchor="middle">order-events-retry-1000</text>
<text class="dg-text dg-strong" x="525" y="55" text-anchor="middle">attempt 3, after 2 s</text>
<text class="dg-small" x="525" y="75" text-anchor="middle">order-events-retry-2000</text>
<text class="dg-text dg-strong" x="525" y="185" text-anchor="middle">attempt 4, after 4 s</text>
<text class="dg-small" x="525" y="205" text-anchor="middle">order-events-retry-4000</text>
<text class="dg-text dg-strong" x="310" y="185" text-anchor="middle">@DltHandler</text>
<text class="dg-small" x="310" y="205" text-anchor="middle">order-events-dlt</text>
<g class="dg-node dg-note"><rect class="dg-shape" x="10" y="160" width="170" height="60" rx="8"/></g>
<text class="dg-small" x="95" y="185" text-anchor="middle">alert, fix the cause,</text>
<text class="dg-small" x="95" y="203" text-anchor="middle">then replay</text>
<path class="dg-edge dg-event" d="M180,60 H223" fill="none" marker-end="url(#ahe-l10-4-retry-topics)"/>
<text class="dg-small" x="202" y="52" text-anchor="middle">fails</text>
<path class="dg-edge dg-event" d="M395,60 H438" fill="none" marker-end="url(#ahe-l10-4-retry-topics)"/>
<text class="dg-small" x="417" y="52" text-anchor="middle">fails</text>
<path class="dg-edge dg-event" d="M525,90 V158" fill="none" marker-end="url(#ahe-l10-4-retry-topics)"/>
<text class="dg-small" x="533" y="128">fails</text>
<path class="dg-edge dg-event" d="M440,190 H397" fill="none" marker-end="url(#ahe-l10-4-retry-topics)"/>
<text class="dg-small" x="418" y="182" text-anchor="middle">fails</text>
<path class="dg-edge dg-event" d="M95,90 V125 H310 V158" fill="none" marker-end="url(#ahe-l10-4-retry-topics)"/>
<text class="dg-small" x="202" y="118" text-anchor="middle">excluded exception</text>
<path class="dg-edge dg-line" d="M225,190 H182" fill="none"/>
<text class="dg-small dg-muted" x="310" y="242" text-anchor="middle">later records on order-events keep flowing meanwhile</text>
</svg>`,
    },
  ],
  example: {
    intro:
      'Four recorded runs of notification-service on Kafka 4.4.0. The first three use the same six records on a one-partition topic: Ananya\'s SMS succeeds, Rohan\'s hits two 503s, one record is truncated JSON, one order hits a long provider outage, Meera\'s phone number is invalid, and a last order comes after all of them. Run 1 uses `DefaultErrorHandler` with a dead-letter topic; run 2 forgets `ErrorHandlingDeserializer`; run 3 uses `@RetryableTopic`. Run 4 adds PostgreSQL: a duplicate publish and a crash between the database commit and the offset commit, seen by a naive and an idempotent consumer group.',
    tabs: [
      { label: 'DefaultErrorHandler and a DLT', example: 'm10/l10-4/blocking-retries' },
      { label: 'A poison pill without ErrorHandlingDeserializer', example: 'm10/l10-4/poison-pill' },
      { label: '@RetryableTopic', example: 'm10/l10-4/retryable-topic' },
      { label: 'Crash and duplicate: idempotent consumer', example: 'm10/l10-4/idempotent-consumer' },
    ],
    after:
      'In run 1, read the offsets, not only the outcomes: offset 2 never reached the listener because `ErrorHandlingDeserializer` routed the truncated JSON straight to the DLT with the original bytes, and offset 5 waited until every earlier failure had been retried or parked. The committed offset ended at 6, so nothing was lost and nothing was retried indefinitely. Run 2 shows the same records without `ErrorHandlingDeserializer`: the consumer never got past offset 2, the DLT stayed empty, and the log grew by hundreds of megabytes in seconds. In run 3, the main topic finished all five records within 1.6 s, while the two failing orders went through the retry topics; Rohan\'s third attempt succeeded at 3.0 s and the long outage reached the DLT at 8.1 s. In run 4, both groups did identical work, but only the idempotent one noticed that offset 1 repeated offset 0\'s event ID and that offset 2 came back after the crash: 1 SMS per order instead of 2.',
  },
  tryIt: [
    {
      id: 'l10-4-t1',
      type: 'design',
      prompt:
        'notification-service sends order SMS through a provider that sometimes returns 503 for up to two minutes at the 8 p.m. peak; some phone numbers are invalid. SMS order per customer does not matter, but no message may be lost. Which error handling do you choose?',
      options: [
        { text: 'Boot\'s defaults: no error handler bean', correct: false, why: 'Then `DefaultErrorHandler` runs with `FixedBackOff(0, 9)`: ten instant attempts during a two-minute outage, then the record is logged and skipped. SMS are silently lost.' },
        { text: '`DefaultErrorHandler` with an exponential back-off of up to 4 minutes and a dead-letter recoverer', correct: false, why: 'Nothing is lost, but every partition with a failing record stops for minutes, and a back-off near `max.poll.interval.ms` (5 minutes) gets the consumer evicted from its group.' },
        { text: '`@RetryableTopic` with exponential back-off over several minutes, `exclude` for `InvalidPhoneNumberException`, and a `@DltHandler` that alerts', correct: true, why: 'Right. Retries wait in retry topics while new orders keep flowing, invalid numbers go straight to the DLT, and order does not matter here. The listener must still be idempotent, because retries and redeliveries can repeat a send.' },
        { text: 'Retry inside the listener with `Thread.sleep` until the provider answers', correct: false, why: 'That blocks the partition indefinitely, risks eviction after 5 minutes, and a poison record never leaves.' },
      ],
    },
    {
      id: 'l10-4-t2',
      type: 'order',
      prompt: 'Put the steps of the recorded crash-and-redelivery run for offset 2 in order, as seen by the idempotent group.',
      items: [
        'The container delivers offset 2 (event `f9bfacdf`) to the listener',
        'The listener inserts into `processed_event` and `sms_log`, and PostgreSQL commits',
        'The JVM is halted before the container commits offset 3',
        'The group still shows `current offset 2, log end 3, lag 1`',
        'After the session timeout, the restarted consumer receives offset 2 again',
        'The insert into `processed_event` affects 0 rows, so the SMS is skipped',
        'The container commits offset 3',
      ],
      why: 'At-least-once delivery means the redelivery in step 5 is expected, not a bug. The duplicate check works only because step 2 wrote the processed-event row in the same transaction as the SMS row; with two separate transactions, a crash between them would either lose the SMS or send it twice.',
    },
    {
      id: 'l10-4-t3',
      type: 'self',
      prompt:
        'order-service consumes `PaymentCaptured` (`eventId`, `orderId`, `amount`) from `payment-events` and must mark the order `PAID` exactly once in effect, then publish `OrderConfirmed`. Sketch the listener, the SQL and the error handling, then compare with the model.',
      checklist: [
        'The state change is conditional (`where status = \'PLACED\'`), so a repeat changes nothing.',
        'The processed-event insert and the order update run in one database transaction.',
        'A duplicate is detected and skipped without an exception and without a second `OrderConfirmed`.',
        'Malformed records reach a DLT through `ErrorHandlingDeserializer`, not an endless loop.',
        'Transient failures are retried with back-off, business mismatches (wrong amount) go to the DLT without retries.',
        '`OrderConfirmed` is not sent from inside the transaction with a plain `KafkaTemplate.send`; the outbox of lesson 11.5 is named as the fix.',
      ],
      model: `\`\`\`java
@KafkaListener(id = "payments", topics = "payment-events", groupId = "order-service")
void onPaymentCaptured(PaymentCaptured event) {
    orders.markPaid(event);                         // @Transactional on OrderPayments
}

@Transactional
public void markPaid(PaymentCaptured event) {
    int fresh = jdbc.sql("""
            insert into processed_event (consumer, event_id) values ('order-service', :id)
            on conflict do nothing""").param("id", event.eventId()).update();
    if (fresh == 0) {
        return;                                     // seen before: skip quietly
    }
    int updated = jdbc.sql("""
            update orders set status = 'PAID', paid_amount = :amount
            where order_id = :orderId and status = 'PLACED' and total = :amount""")
            .param("amount", event.amount()).param("orderId", event.orderId()).update();
    if (updated == 0) {
        throw new PaymentMismatchException(event);  // not retryable: straight to payment-events-dlt
    }
    outbox.add(new OrderConfirmed(event.orderId())); // same transaction; a relay publishes it (lesson 11.5)
}
\`\`\`

Configure \`ErrorHandlingDeserializer\` and a \`DefaultErrorHandler(new DeadLetterPublishingRecoverer(...), new ExponentialBackOff(...))\` with \`addNotRetryableExceptions(PaymentMismatchException.class)\`. The processed-event row makes redelivery harmless, the conditional update makes the state change idempotent even without it, and the outbox avoids the dual write that would publish \`OrderConfirmed\` for a transaction that later rolls back.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Relying on Boot\'s default error handling for a listener whose records must not be lost.',
      fix: 'The default `DefaultErrorHandler` tries ten times without any delay, then logs and skips the record. Declare a `DefaultErrorHandler` bean with a real back-off and a `DeadLetterPublishingRecoverer`.',
    },
    {
      mistake: 'Configuring the JSON deserialiser directly as the consumer\'s value deserialiser.',
      fix: 'A single malformed record then stops the partition and floods the log (98,441 errors in four seconds in the recorded run). Wrap it in `ErrorHandlingDeserializer` and give the recoverer a `byte[]` template.',
    },
    {
      mistake: 'Retrying every exception, including invalid data and business rule failures.',
      fix: 'Retry only what can succeed later (timeouts, 503s). Mark the rest with `addNotRetryableExceptions` or `exclude` so they go to the DLT at once instead of blocking the partition.',
    },
    {
      mistake: 'Deduplicating with an in-memory `Set` of event IDs, or with a check in one transaction and the effect in another.',
      fix: 'Memory is lost on the very crash that causes the redelivery. Store `(consumer, event_id)` in the database, in the same transaction as the effect, and use the producer\'s event ID rather than the offset.',
    },
    {
      mistake: 'A `@DltHandler` that can throw, for example by asking for a header the record does not have.',
      fix: 'With the default `DltStrategy.ALWAYS_RETRY_ON_ERROR`, a failing handler republishes the record to the DLT: while this module\'s retry example was being written, a handler that asked for a missing header put a new copy of the same record into the DLT about every 13 ms. Keep the handler trivial (log, store, alert), read retry headers with their `kafka_exception-*` names, or set `dltStrategy = DltStrategy.FAIL_ON_ERROR`.',
    },
    {
      mistake: 'Treating the dead-letter topic as a bin nobody reads.',
      fix: 'Alert on every new DLT record, keep the DLT\'s retention longer than the main topic\'s, and have a documented replay: fix the cause, then republish the records to the main topic.',
    },
  ],
  production:
    'Design for the IPL-final evening: lag spikes, providers fail, and a deploy may ship a bad serialiser. Every consumer gets the same three guards. `ErrorHandlingDeserializer`, because a poison pill otherwise stops a partition and fills disks with logs. A recoverer to `-dlt` with an alert and a replay runbook, because a DLT that nobody watches is data loss with extra steps. And idempotent processing keyed by event ID, because redelivery is guaranteed after crashes, rebalances and deploys; at Rasoi Rush the processed-event table is cleaned after 14 days, longer than any replay window. Choose blocking retries for short glitches on ordered state changes, and retry topics for slow partners such as the SMS provider and PaySetu, keeping the total retry time inside the business deadline (an SMS 30 minutes late is useless). Watch `max.poll.interval.ms` (5 minutes): a listener that blocks longer is evicted and triggers a rebalance, which redelivers its batch to someone else. Record retries and DLT counts as metrics, and include the event ID in every log line so one order can be traced across attempts. Share groups can replace partition-bound scaling for order-insensitive work, but they do not remove the need for idempotency.',
  deeper:
    'Two details explain the recorded timings. Each record handed on to a recoverer added about half a second in runs 1 and 3: after the error handler\'s seek the consumer had to fetch again, and that fetch could wait up to `fetch.max.wait.ms` (500 ms); a test of run 3 with 50 ms shrank those gaps to about 0.1 s. And the 38 s pause in run 4 was the classic group protocol waiting for the dead members\' 45 s session to expire; `group.min.session.timeout.ms` (6 s on the broker) limits how low you can set it. `DefaultErrorHandler` can also classify by exception for back-off (`setBackOffFunction`), reset its counter when a different exception appears (`setResetStateOnExceptionChange`, on by default), and publish a `KafkaHeaders.DELIVERY_ATTEMPT` header when the container property `deliveryAttemptHeader` is set. Batch listeners need `BatchListenerFailedException` to tell the handler which record failed; otherwise the whole batch is retried. Kafka transactions plus `DefaultAfterRollbackProcessor` give exactly-once for consume-produce flows that stay inside Kafka. For share consumers, `ShareAckMode.EXPLICIT` lets a listener reject a poison record, and Spring Kafka 4.2 can renew acquisition locks for slow records with `setShareAutoRenewLocks(true)`.',
  interview: {
    answer:
      'Kafka gives me at-least-once delivery: the container commits after processing, so a crash or rebalance redelivers records. So every consumer is idempotent. The producer puts a stable event ID in each event, and the consumer inserts it into a processed-event table in the same database transaction as the side effect; a conflict means I have seen it and I skip. For failures, I configure a `DefaultErrorHandler` with a back-off and a `DeadLetterPublishingRecoverer`, and mark validation errors as not retryable. A poison message, like corrupt JSON, needs `ErrorHandlingDeserializer`; without it the consumer is stuck on that offset and floods the logs. When order does not matter and partners are slow, I use `@RetryableTopic` so retries do not block the partition, and I alert on the DLT.',
    followUps: [
      {
        q: 'Why not use Kafka exactly-once semantics instead of idempotency?',
        a: 'Kafka transactions only make reads and writes inside Kafka atomic. My side effects are a database row and an SMS, which Kafka cannot roll back, so I still need idempotent processing; exactly-once suits consume-transform-produce pipelines.',
      },
      {
        q: 'Blocking retries or retry topics?',
        a: 'Blocking retries keep per-key order but stall the partition, so I use them for short glitches on ordered state changes. Retry topics keep the partition moving but reorder the retried records, so I use them for slow partners where order does not matter.',
      },
    ],
  },
  recall: {
    line: 'Commit after processing = at-least-once; DefaultErrorHandler defaults to 10 instant attempts then skip, so add back-off and a DLT recoverer; ErrorHandlingDeserializer for poison pills; @RetryableTopic for non-blocking retries; dedupe by event ID in the same transaction.',
    cards: [
      { front: 'What does `DefaultErrorHandler` do by default when a listener keeps throwing?', back: '`FixedBackOff(0, 9)`: ten delivery attempts with no delay, then the record is logged and skipped. Add a `DeadLetterPublishingRecoverer` and a real back-off.' },
      { front: 'Where does `DeadLetterPublishingRecoverer` send a failed record from `order-events` partition 0?', back: 'To `order-events-dlt`, partition 0, with `kafka_dlt-*` headers (exception class, cause, message, original topic, partition and offset).' },
      { front: 'Why does a poison pill need `ErrorHandlingDeserializer`?', back: 'Without it, deserialisation fails inside `poll()`, before any listener or error handler, so the consumer retries the same offset indefinitely and floods the log. The wrapper hands the raw bytes to the error handler, which can send them to the DLT.' },
      { front: 'How do you make a Kafka consumer idempotent?', back: 'Give each event a stable ID from the producer, and in the same database transaction as the effect insert `(consumer, event_id)` into a processed-event table with `on conflict do nothing`; 0 rows inserted means a duplicate, so skip it.' },
    ],
  },
  quick: [
    {
      id: 'l10-4-q1',
      type: 'single',
      prompt: 'With the default `AckMode.BATCH`, a poll returns 200 records and the JVM is killed while the listener processes record 150. What is redelivered after the restart?',
      options: [
        { text: 'All 200 records of the batch', correct: true, why: 'Nothing of the batch was committed yet, so the group restarts from the batch\'s first offset; records 1 to 149 are processed a second time.' },
        { text: 'Only record 150', correct: false, why: 'That is `AckMode.RECORD`, as in the recorded run.' },
        { text: 'Records 150 to 200', correct: false, why: 'Offsets are committed per batch here, not per record.' },
        { text: 'Nothing: Kafka marks records as consumed when they are delivered', correct: false, why: 'Only a committed offset moves the group forward.' },
      ],
    },
    {
      id: 'l10-4-q2',
      type: 'multi',
      prompt: 'Which exceptions does Spring Kafka 4.2\'s `DefaultErrorHandler` never retry by default? Select all that apply.',
      options: [
        { text: '`DeserializationException`', correct: true, why: 'Retrying cannot fix bytes that do not parse.' },
        { text: '`MessageConversionException`', correct: true, why: 'Converting the same payload again fails the same way.' },
        { text: '`ClassCastException`', correct: true, why: 'A type mismatch in the listener signature is permanent.' },
        { text: '`SocketTimeoutException` from an HTTP call in the listener', correct: false, why: 'It is retried with the configured back-off; timeouts are typically transient.' },
      ],
    },
    {
      id: 'l10-4-q3',
      type: 'short',
      prompt: 'Spring Kafka 4.2 dead-letters a failed record from the topic `order-events`. What is the default name of the dead-letter topic?',
      accept: ['order-events-dlt', '/^order-events-dlt$/i'],
      answer: '`order-events-dlt`, the same partition as the failed record.',
      why: 'The `-dlt` suffix has been the standard since Spring Kafka 3.3 for both `DeadLetterPublishingRecoverer` and `@RetryableTopic`; older code and articles use `.DLT`.',
    },
  ],
  refs: [
    { title: 'Spring for Apache Kafka reference: handling exceptions', url: 'https://docs.spring.io/spring-kafka/reference/kafka/annotation-error-handling.html' },
    { title: 'Spring for Apache Kafka reference: non-blocking retries', url: 'https://docs.spring.io/spring-kafka/reference/retrytopic.html' },
    { title: 'Spring for Apache Kafka reference: Kafka queues (share consumers)', url: 'https://docs.spring.io/spring-kafka/reference/kafka/kafka-queues.html' },
  ],
};

// Lesson 11.2 · Events between modules
export default {
  id: 'l11-2',
  num: '11.2',
  title: 'Events between modules',
  minutes: 60,
  label: 'Core',
  prereqs: ['l11-1', 'l2-2'],
  simple:
    'When one module finishes its work, it announces an event instead of calling the modules that care. Spring Modulith writes each announcement into a table in the same database transaction as the business change, so a crash or a failing listener cannot lose it, and you can resend what failed. Selected events also go out to Kafka for other services, and their shape has to change without breaking old readers.',
  analogy: {
    text:
      'At the Baner dark store, a packer who finishes an order writes one line in the dispatch register before ringing the bell. The rider desk, billing and the loyalty counter each tick their own column once they have handled it. If the loyalty counter was closed for lunch, its column stays blank, and in the afternoon the supervisor reads down the blank column and sends those slips again. A slip that keeps failing, say a phone number that does not exist, gets a red stamp, and nobody resends it any more.',
    limit:
      'A supervisor notices when a slip was already handled; the registry resends without judging, so every listener must cope with receiving the same event twice.',
  },
  how: `#### Events instead of calls

In lesson 11.1 the order module stopped calling payment and published \`OrderPlaced\` instead. How the listener runs decides what a failure costs:

| Listener | Runs | If it fails | If the JVM dies after the commit |
|---|---|---|---|
| \`@EventListener\` | in the publisher's thread and transaction | the order rolls back too | nothing is lost (it already ran or rolled back) |
| \`@TransactionalEventListener\` + \`@Async\` | after the commit, on another thread | the order stays; the side effect is lost | the event is lost |
| \`@ApplicationModuleListener\` + a registry starter | after the commit, on another thread, in its own transaction | the publication stays incomplete and can be resubmitted | the row survives; the event can be resubmitted |

\`@ApplicationModuleListener\` is shorthand for \`@Async\`, \`@Transactional(propagation = REQUIRES_NEW)\` and \`@TransactionalEventListener\`. Its attributes are \`id\`, \`condition\`, \`propagation\` and \`readOnlyTransaction\`. Give every listener an explicit \`id\` (the recorded run uses \`notification.sms\`): the default identifier is derived from the method signature, so renaming the method would orphan its incomplete rows.

#### The event publication registry

Add \`spring-modulith-starter-jdbc\` (or \`-jpa\`, \`-mongodb\`, \`-neo4j\`) and the registry hooks into \`publishEvent\`. For each transactional listener that will receive the event, it inserts one row into \`event_publication\` **inside the publisher's transaction**, with the event serialised as JSON. The 2.2 table has \`id\`, \`listener_id\`, \`event_type\`, \`serialized_event\`, \`publication_date\`, \`completion_date\`, \`status\`, \`completion_attempts\` and \`last_resubmission_date\` (recorded with \`\\d event_publication\`). The rows commit or roll back with the order: Rohan's order failed after \`publishEvent\`, and the registry held zero rows for it.

{{diagram:l11-2-registry}}

#### The publication lifecycle (Modulith 2)

Each publication moves through \`PUBLISHED\`, \`PROCESSING\` and then \`COMPLETED\` or \`FAILED\`; a resubmitted one becomes \`RESUBMITTED\`, and since 2.2 a hopeless one can become \`ABANDONED\`. \`completion_attempts\` counts invocations, and it is incremented on entering \`PROCESSING\`, so a crash mid-listener still leaves a trace. By default (\`spring.modulith.events.completion=in-listener\`) the completion is written right before the listener's own transaction commits, so it is atomic with the listener's work: in the recorded run, the \`sms_log\` rows of the failed attempts rolled back with them, and only one SMS row exists.

#### Failed, stale and abandoned publications

- **Resubmission.** Inject \`FailedEventPublications\` and call \`resubmit(ResubmissionOptions.defaults())\`; tune it with \`withBatchSize\`, \`withMaxInFlight\`, \`withMinAge(Duration.ofMinutes(5))\` and \`withFilter\`. \`IncompleteEventPublications\` resubmits everything unfinished, by predicate, by age or with the same options. Nothing resubmits automatically unless you schedule it.
- **Staleness.** A publication stuck in \`PUBLISHED\`, \`PROCESSING\` or \`RESUBMITTED\` (a crashed instance, a hung listener) is marked \`FAILED\` by the staleness monitor once \`spring.modulith.events.staleness.published\`, \`.processing\` or \`.resubmitted\` is set; all three default to zero, which means off, and it checks every minute.
- **Restart.** \`spring.modulith.events.republish-outstanding-events-on-restart=true\` resubmits on start-up; with several instances, it resends work that another instance is still doing.
- **Abandoning.** \`spring.modulith.events.resubmission.abandon-after-attempts\` (default \`-1\`, never) or your own \`AbandonPolicy\` beans (\`ABANDON\`, \`RETAIN\`, \`DEFAULT\`) decide when a failure is final. The policy runs only at the moment of a failure. In the recorded run, with the value 2, Meera's second failed attempt stayed \`FAILED\` and the third became \`ABANDONED\`, after which resubmission ignored it. \`AbandonedEventPublications\` lists and purges such rows.

Abandoned rows also get a \`completion_date\`, so test \`status\`, not \`completion_date\`, when you mean "succeeded". The completion mode (\`update\`, \`delete\` or \`archive\`) controls whether finished rows stay; with the default \`update\`, purge them with \`CompletedEventPublications.deletePublicationsOlderThan(...)\`.

#### Externalising events to Kafka

With \`spring-modulith-events-kafka\` and \`@Externalized("order-events::#{orderId()}")\` on the event type, Modulith sends the event to the topic \`order-events\` with the order ID as the Kafka key. The externaliser is itself a registry-tracked listener (\`EventExternalizerModuleListener.externalize\` in the recorded table), so a broker outage leaves \`FAILED\` rows to resubmit instead of lost events. Two details from the run matter. The JSON support adds a \`__TypeId__\` header holding the producer's class name, \`in.rasoirush.shop.order.OrderPlaced\`; consumers must not depend on it. And the reference documentation itself warns that this listener-based externalisation lacks features of a real outbox; since 2.1, \`spring.modulith.events.externalization.mode=outbox\` delegates to the Namastack Outbox or JobRunr (lesson 11.5).

#### Notification or state transfer

A *notification event* says that something happened ("order \`RR-PNQ-2027-000123\` placed") and consumers call back for details, which ties them to the producer's availability. An *event-carried state transfer* includes what consumers need (store, lines, total, delivery slot), so they act alone and keep their own copy, at the price of bigger payloads and more data to protect. Rasoi Rush sends state, never secrets: IDs, amounts and slots, no OTPs, card data or Aadhaar numbers.

#### Versioning payloads

Events outlive the code that wrote them, so change them additively: new optional fields only, and readers that ignore what they do not know. Jackson 3 is tolerant by default: the recorded delivery-service mapper reported \`FAIL_ON_UNKNOWN_PROPERTIES = false\` and read version 2 into its version 1 record. Carry a \`version\` field or header. A breaking change (a rename, a removed field, rupees to paise) becomes a new event type or topic, published alongside the old one until every consumer has moved. Larger estates add a schema registry that rejects incompatible schemas before they ship.`,
  diagrams: [
    {
      id: 'l11-2-registry',
      type: 'sequence',
      title: 'An event through the publication registry',
      desc:
        'OrderService inserts the order and publishes OrderPlaced; in the same transaction the registry inserts one event_publication row for each of the two listeners, loyalty.points and notification.sms, and everything commits together. After the commit, each listener runs asynchronously in its own transaction. PointsAwarder succeeds and its row becomes COMPLETED. SmsSender throws because the SMS gateway is down, so its row becomes FAILED with one completion attempt. Later, when the gateway is back, FailedEventPublications.resubmit marks the row RESUBMITTED and runs the listener again; it succeeds, and the row becomes COMPLETED with two attempts.',
      actors: [
        { id: 'o', label: 'OrderService', kind: 'service' },
        { id: 'r', label: 'event_publication', kind: 'store' },
        { id: 'p', label: 'PointsAwarder', kind: 'service' },
        { id: 's', label: 'SmsSender', kind: 'service' },
      ],
      steps: [
        { from: 'o', to: 'r', label: 'order + 2 rows' },
        { note: 'one transaction commits: both rows PUBLISHED', over: ['o', 'r'] },
        { from: 'r', to: 'p', label: 'after commit, async', style: 'event' },
        { from: 'p', to: 'r', label: 'COMPLETED, attempts 1', style: 'reply' },
        { from: 'r', to: 's', label: 'after commit, async', style: 'event' },
        { from: 's', to: 'r', label: 'throws: FAILED, attempts 1', style: 'bad' },
        { divider: 'gateway back: FailedEventPublications.resubmit()' },
        { from: 'r', to: 's', label: 'RESUBMITTED, run again', style: 'event' },
        { from: 's', to: 'r', label: 'COMPLETED, attempts 2', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs on Spring Modulith 2.2.0 and PostgreSQL 19. In the first, the order module publishes `OrderPlaced` and two module listeners react: loyalty points always succeed, the SMS sender fails while the gateway is down and fails for good on a mistyped phone number. Rohan\'s order fails after `publishEvent`, and `FailedEventPublications.resubmit` runs three times. In the second, `OrderPlaced` version 2 is externalised to Kafka 4.4.0, and a delivery-service consumer that knows only version 1 reads it.',
    tabs: [
      { label: 'The registry: fail, resubmit, abandon', example: 'm11/l11-2/publication-registry' },
      { label: 'Externalised to Kafka, read by an old consumer', example: 'm11/l11-2/externalize-kafka' },
      {
        label: 'The registry table from Flyway',
        illustrative: true,
        code: {
          lang: 'sql',
          title: 'src/main/resources/db/migration/V7__event_publication.sql',
          code: `-- The DDL that spring-modulith-events-jdbc 2.2.0 ships for PostgreSQL (schemas/v2).
-- Own it with Flyway and set spring.modulith.events.jdbc.schema-initialization.enabled=false
create table if not exists event_publication (
  id                     uuid not null,
  listener_id            text not null,
  event_type             text not null,
  serialized_event       text not null,
  publication_date       timestamp with time zone not null,
  completion_date        timestamp with time zone,
  status                 text,
  completion_attempts    int,
  last_resubmission_date timestamp with time zone,
  primary key (id)
);
create index if not exists event_publication_serialized_event_hash_idx on event_publication using hash (serialized_event);
create index if not exists event_publication_by_completion_date_idx on event_publication (completion_date);`,
        },
        why: 'The recorded run let Modulith create the table at start-up; this migration repeats the same DDL from the 2.2.0 jar and was not run as a Flyway script here.',
      },
    ],
    after:
      'In the first run, read the `attempts` column. Ananya\'s SMS failed once, was resubmitted and completed on attempt 2; only one `sms_log` row exists, because the failed attempt\'s insert rolled back with its transaction. Rohan\'s order left no publications at all: the rows were part of the transaction that rolled back. Meera\'s SMS failed on attempts 1 (gateway down), 2 and 3 (invalid number); the third failure crossed `abandon-after-attempts=2`, and step 6 shows that resubmission no longer touches an `ABANDONED` row, although its `completion_date` is set. In the second run, each record\'s key is the order ID, the externaliser\'s own registry rows are `COMPLETED`, and the old consumer read version 2 without error because Jackson 3 ignores unknown properties by default. The `__TypeId__` header shows the producer\'s class name, a detail consumers must never rely on.',
  },
  tryIt: [
    {
      id: 'l11-2-t1',
      type: 'predict',
      prompt:
        'loyalty-service and notification-service both use `@ApplicationModuleListener` for `OrderPlaced`, with `spring-modulith-starter-jdbc` on the classpath. The SMS gateway is down when Ananya orders. What does `event_publication` show once both listeners have run?',
      code: `@Transactional
public void place(OrderPlaced order) {
    jdbc.sql("insert into orders ...").update();
    events.publishEvent(order);
}`,
      options: [
        { text: 'loyalty.points COMPLETED with 1 attempt; notification.sms FAILED with 1 attempt', correct: true, why: 'One row per listener, written with the order; each listener completes or fails on its own, as step 1 of the recorded run shows.' },
        { text: 'No rows: the order rolled back because a listener failed', correct: false, why: 'Module listeners run after the commit in their own transactions, so their failures cannot roll back the order.' },
        { text: 'One row for the event, marked FAILED', correct: false, why: 'The registry tracks each listener separately, so a failed SMS does not hide the completed loyalty points.' },
        { text: 'notification.sms ABANDONED', correct: false, why: 'Abandoning needs a policy or `abandon-after-attempts`; by default a failure is only `FAILED`.' },
      ],
    },
    {
      id: 'l11-2-t2',
      type: 'design',
      prompt:
        'delivery-service needs the store, the delivery slot and the number of items to plan rider routes for each new order. It runs in another team\'s cluster. How should order-service shape `OrderPlaced`?',
      options: [
        { text: 'A notification event with only `orderId`; delivery-service calls `GET /orders/{id}` for the rest', correct: false, why: 'Every order adds a synchronous call back to order-service, so delivery stops when order-service is slow, and the IPL-final peak doubles order-service\'s read load.' },
        { text: 'Event-carried state: `version`, `orderId`, `store`, `deliverySlot`, `lines` and `total`, no personal data beyond IDs, added to only in a backwards-compatible way', correct: true, why: 'delivery-service acts from the event alone and keeps its own copy, and additive changes keep old consumers working, as the recorded version 1 reader shows.' },
        { text: 'Serialise the `Order` JPA entity with every association, so nobody ever needs to call back', correct: false, why: 'The entity is an internal model: every refactoring becomes a breaking change for other teams, and it leaks fields such as the customer\'s phone number.' },
      ],
    },
    {
      id: 'l11-2-t3',
      type: 'self',
      prompt:
        'Finance wants `OrderPlaced.total` in paise as a `long` called `amountPaise` instead of rupees. Three consumers read `order-events` today. Plan the change, then compare with the model.',
      checklist: [
        'The existing field is not renamed or changed in place.',
        'A new version (a new event type or a `version` field with a new schema) is published alongside the old one for a migration window.',
        'Each consumer moves on its own schedule, and progress is visible (for example a metric of who reads which version).',
        'The old version stops only after every consumer has moved, and replay of old events still works.',
        'Contract tests or a schema registry stop an accidental breaking change before release.',
      ],
      model:
        'Renaming `total` and changing its unit is a breaking change, so it cannot happen in place. I would add `amountPaise` to version 2 of the payload as an additive field (keeping `total` in rupees), so existing readers keep working and new readers prefer `amountPaise`. If finance wants `total` gone, that is a third version, published as a new event type `OrderPlacedV3` (or to `order-events-v3`) alongside version 2 for an agreed window. Each consumer migrates on its own release cycle; a header or field `version` plus a consumer-side metric shows who still reads the old shape. Only when the last consumer has moved, and when no replay of old events will be needed, do we stop publishing the old version. A contract test per consumer (lesson 9.4) or a schema registry with backwards-compatibility checks catches the next accidental rename in CI.',
    },
  ],
  mistakes: [
    {
      mistake: 'Using a plain `@EventListener` for cross-module side effects such as SMS.',
      fix: 'It runs inside the publisher\'s transaction, so a failing SMS rolls back the order. Use `@ApplicationModuleListener` with a registry starter, so the side effect runs after the commit and failures can be resubmitted.',
    },
    {
      mistake: 'Adding `@ApplicationModuleListener` without a registry starter and assuming events are safe.',
      fix: 'Without `spring-modulith-starter-jdbc` (or `-jpa`), the listener is async and after-commit, and a crash in between loses the event. Add the starter and check that `event_publication` gets rows.',
    },
    {
      mistake: 'Never cleaning up `event_publication`, then wondering why publishing slows down months later.',
      fix: 'Choose `spring.modulith.events.completion-mode=delete` or `archive`, or schedule `CompletedEventPublications.deletePublicationsOlderThan(Duration.ofDays(7))`, and alert on old `FAILED` rows.',
    },
    {
      mistake: 'Turning on `republish-outstanding-events-on-restart` in a service with several instances.',
      fix: 'A restarting instance resends events that others are still processing. Use the staleness monitor and a scheduled `FailedEventPublications.resubmit` with a minimum age, and keep listeners idempotent.',
    },
    {
      mistake: 'Reading `completion_date is not null` as "the listener succeeded".',
      fix: '`ABANDONED` rows get a completion date too, as the recorded table shows. Query `status`.',
    },
    {
      mistake: 'Renaming an event field in place, or letting consumers deserialise by the `__TypeId__` class name.',
      fix: 'Evolve payloads additively, carry a version, publish breaking changes as a new type, and map consumers to their own classes with a default type, not the producer\'s class name.',
    },
  ],
  production:
    'In production the registry is part of your data model, so treat it like one. Own its DDL in Flyway (`spring.modulith.events.jdbc.schema-initialization.enabled=false`), keep it in the module\'s schema, and size its indexes. A scheduled job resubmits `FAILED` publications older than five minutes in batches (`withMinAge`, `withBatchSize`, `withMaxInFlight`), so a provider outage drains slowly instead of stampeding when the provider recovers. The staleness monitor, with `processing` set a little above your slowest listener, turns crashed work into resubmittable failures. Alert on the count and age of `FAILED` rows and on every `ABANDONED` row, which needs a human. Purge completed rows, or use the `delete` or `archive` completion mode, because the table grows with every event and every listener. `serialized_event` holds whatever the event carries, so it falls under the same retention and access rules as the order data, which is one more reason to keep personal data out of events. Listeners must be idempotent: resubmission, staleness and restarts all cause repeats, and an SMS sent twice costs money and trust.',
  deeper:
    'Under the hood, Modulith replaces Spring\'s event multicaster with one that, for each transactional listener, creates a `TargetEventPublication` and stores it before the listener is scheduled; a `CompletionRegisteringAdvisor` wraps every listener and marks the publication `PROCESSING`, then `COMPLETED` or failed. `spring.modulith.events.registry-trigger-annotation` can restrict registry rows to `@ApplicationModuleListener` methods. With `completion=in-interceptor`, completion is written in a separate transaction after the listener returns, which matters for listeners that are not transactional (an HTTP call), but reopens a small window in which the work is done and the row says otherwise. For tests, the `Scenario` API publishes an event or calls a method and waits for a resulting event or state change, which suits asynchronous listeners better than sleeps. Externalisation has its own switches: `spring.modulith.events.externalization.enabled`, `EventExternalizationConfiguration` for selection, mapping, headers and routing, and `serialize-externalization` when concurrent resubmissions must not reorder events for the broker.',
  interview: {
    answer:
      'Inside a modular monolith I make modules talk through events: order publishes `OrderPlaced`, and loyalty and notification react with `@ApplicationModuleListener`, which runs after the commit, asynchronously, in its own transaction. With Spring Modulith\'s JDBC registry, publishing writes one `event_publication` row per listener in the same transaction as the order, so a crash or a failing listener never loses the event. Failed rows stay `FAILED`; a scheduled job resubmits them through `FailedEventPublications`, and hopeless ones become `ABANDONED` after a configured number of attempts and raise an alert. Because events get resent, listeners are idempotent. Events that other services need I externalise to Kafka with `@Externalized`, keyed by order ID, and I version payloads additively so old consumers keep working.',
    followUps: [
      {
        q: 'Why not publish to Kafka directly from the service method?',
        a: 'That is a dual write: the database commit and the Kafka send can disagree, giving lost or ghost events. The registry row commits with the order, and externalisation retries from it (lesson 11.5 goes further with an outbox).',
      },
      {
        q: 'Notification event or event-carried state transfer?',
        a: 'State transfer when consumers need data to act, so they do not call back and depend on my availability. Notification when the data is large or sensitive and consumers can fetch it from a stable API.',
      },
    ],
  },
  recall: {
    line: 'publishEvent writes one event_publication row per listener in the business transaction; @ApplicationModuleListener runs after commit; resubmit FAILED, alert on ABANDONED, purge COMPLETED, version payloads additively.',
    cards: [
      { front: 'What does `@ApplicationModuleListener` combine?', back: '`@Async`, `@Transactional(propagation = REQUIRES_NEW)` and `@TransactionalEventListener`: the listener runs after the publisher commits, on another thread, in its own transaction.' },
      { front: 'When does Spring Modulith\'s registry write the `event_publication` rows, and how many?', back: 'Inside the publishing transaction, one row per transactional listener that will receive the event. If the business transaction rolls back, the rows roll back too.' },
      { front: 'Which Modulith 2.x statuses can an event publication have?', back: '`PUBLISHED`, `PROCESSING`, `COMPLETED`, `FAILED`, `RESUBMITTED` and, since 2.2, `ABANDONED`.' },
      { front: 'How do you change an event payload without breaking consumers?', back: 'Additively: new optional fields, tolerant readers, a version field or header. A rename, removal or unit change becomes a new event type or topic published in parallel until every consumer has moved.' },
    ],
  },
  quick: [
    {
      id: 'l11-2-q1',
      type: 'single',
      prompt: 'Which call resends only the publications whose listener threw?',
      options: [
        { text: '`failedEventPublications.resubmit(ResubmissionOptions.defaults())`', correct: true, why: '`FailedEventPublications` (Modulith 2.0 and later) targets `FAILED` rows and moves them to `RESUBMITTED`.' },
        { text: '`completedEventPublications.deletePublicationsOlderThan(Duration.ZERO)`', correct: false, why: 'That purges completed rows; it resends nothing.' },
        { text: 'Setting `spring.modulith.events.completion-mode=archive`', correct: false, why: 'The completion mode decides what happens to finished rows, not to failed ones.' },
        { text: 'Restarting the application with default settings', correct: false, why: '`republish-outstanding-events-on-restart` defaults to `false`.' },
      ],
    },
    {
      id: 'l11-2-q2',
      type: 'multi',
      prompt: 'Which statements match the recorded registry run? Select all that apply.',
      options: [
        { text: 'An order that rolled back after `publishEvent` left no `event_publication` rows.', correct: true, why: 'The rows are written in the business transaction and rolled back with it.' },
        { text: 'The failed SMS attempts left no `sms_log` rows behind.', correct: true, why: 'With completion `in-listener`, the listener\'s work and its completion share one transaction, so a failed attempt rolls back entirely.' },
        { text: 'An `ABANDONED` publication has a `completion_date`.', correct: true, why: 'The completion mode governs abandoned rows too; filter on `status`.' },
        { text: 'Resubmission ran Meera\'s listener again after it was `ABANDONED`.', correct: false, why: 'Step 6 shows no further attempt: abandoned publications are excluded from resubmission.' },
      ],
    },
    {
      id: 'l11-2-q3',
      type: 'short',
      prompt: 'Which annotation, put on an event type, makes Spring Modulith send it to a broker such as Kafka?',
      accept: ['@Externalized', 'Externalized', '/^@?externali[sz]ed(\\(.*\\))?$/i'],
      answer: '`@Externalized("order-events::#{orderId()}")`: topic `order-events`, Kafka key from the SpEL expression.',
      why: 'The externaliser is a registry-tracked listener, so failed sends can be resubmitted; the part after `::` becomes the record key.',
    },
  ],
  refs: [
    { title: 'Spring Modulith reference: working with application events', url: 'https://docs.spring.io/spring-modulith/reference/events.html' },
    { title: 'Spring Modulith reference: appendix (configuration properties)', url: 'https://docs.spring.io/spring-modulith/reference/appendix.html' },
    { title: 'Spring Framework reference: transaction-bound events', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/event.html' },
  ],
};

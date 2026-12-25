// Lesson 10.3 · Spring for Apache Kafka basics
export default {
  id: 'l10-3',
  num: '10.3',
  title: 'Spring for Apache Kafka basics',
  minutes: 60,
  label: 'Core',
  prereqs: ['l10-1'],
  simple:
    'Kafka is a durable log: services append events to it, and other services read those events at their own pace, long after they were written. order-service writes "order placed" once, and notification-service, analytics and loyalty each read it without order-service knowing they exist. Spring for Apache Kafka gives you `KafkaTemplate` to write events and `@KafkaListener` to read them.',
  analogy: {
    text:
      'Picture the order register at the Baner dark store: every order is written in ink on the next numbered line, and nothing is ever torn out. The register comes in three volumes, and all lines about one order go into the same volume, so they stay in sequence. The packers, the delivery desk and the accounts clerk each read the register with their own bookmark, at their own speed. A new clerk who opens it at today\'s page never sees yesterday\'s orders unless told to start at page one.',
    limit:
      'The analogy breaks at sharing: within one team, each volume is read by exactly one person, so a team can never have more busy readers than there are volumes, however many people it hires.',
  },
  how: `#### Topics, partitions, offsets and keys

This lesson covers what a Spring developer needs; the Kafka course goes deeper. A *topic* such as \`order-events\` is a named log split into *partitions*. Each partition is an append-only sequence of *records*, numbered by *offset* from 0, kept for a retention period (seven days by default) whether or not anyone has read them, and replicated to other brokers when the replication factor is above 1. A record has a key, a value, headers and a timestamp.

The producer chooses the partition. With a key, the Java client hashes it: \`murmur2(key) % partitions\`, so \`RR-PNQ-2027-000123\` landed in partition 2 on every recorded run. Without a key, the client fills a batch for one partition before moving to the next. Kafka orders records **only within a partition**, so the key must be the thing whose events must stay in order: the order ID, which puts \`OrderPlaced\` and \`OrderConfirmed\` for one order in one partition, in sequence. Adding partitions later remaps keys, so choose the count up front.

A *consumer group* is a set of consumers that share the work: each partition is assigned to exactly one member, so a group never has more busy consumers than partitions. Different groups are independent; each receives every record. Each group commits, per partition, the offset of the next record it wants into the internal topic \`__consumer_offsets\`. *Lag* is the log-end offset minus the committed offset: after one new event, the recorded \`kafka-consumer-groups.sh\` showed \`LAG 1\` on partition 1.

{{diagram:l10-3-groups}}

#### KRaft and Kafka 4.4

Kafka 4.0 removed ZooKeeper. Cluster metadata lives in a Raft quorum of *controllers* (KRaft), and on a laptop one process plays both roles (\`process.roles=broker,controller\`): the \`apache/kafka:4.4.0\` image in \`labs/infra/compose.yaml\`, or the local binaries used for these recordings. Kafka 4.4 brokers ship with two newer group types switched on (recorded: \`group.version\` 1, \`share.version\` 2): the *consumer* rebalance protocol of KIP-848, generally available since Kafka 4.0, in which the broker computes assignments; and the share groups of lesson 10.4. The Java client still defaults to \`group.protocol=classic\`; Kafka's published timeline expects the new protocol to become the client default in Kafka 5.0.

#### Producing with KafkaTemplate

\`spring-boot-starter-kafka\` (Spring for Apache Kafka 4.2.1, Kafka client 4.4.0) auto-configures a \`ProducerFactory\`, a \`KafkaTemplate\`, a \`ConsumerFactory\`, the \`ConcurrentKafkaListenerContainerFactory\` behind \`@KafkaListener\`, and a \`KafkaAdmin\` that creates every \`NewTopic\` bean at start-up. \`kafka.send("order-events", orderId, event)\` returns a \`CompletableFuture<SendResult<K, V>>\`, normally at once (it blocks only while waiting for metadata or buffer space, up to \`max.block.ms\`, 60 s); the record joins a batch that leaves after \`linger.ms\` (5 ms in the Kafka 4 client) or when \`batch.size\` (16 KB) fills up. The 4.4 client defaults are safe: \`acks=all\` (all in-sync replicas must have the record) and \`enable.idempotence=true\` (the broker discards duplicates caused by the producer's own retries), both recorded. If the broker becomes unreachable, a record that was already accepted fails only after \`delivery.timeout.ms\`, 120 s, so a fire-and-forget \`send()\` hides lost events for two minutes. Wait for the future or attach a callback whenever the event matters.

Boot's default serialiser is \`StringSerializer\`. For JSON, use \`JacksonJsonSerializer\` and \`JacksonJsonDeserializer\` (Jackson 3); the Jackson 2 \`JsonSerializer\` has been deprecated for removal since Spring Kafka 4.0. By default the serialiser adds a \`__TypeId__\` header with the producer's class name. Switch it off with \`spring.json.add.type.headers=false\`, and give each consumer its own target type with \`spring.json.value.default.type\`, as the recorded run did (\`NO_HEADERS\` on the wire).

#### Consuming with @KafkaListener

\`@KafkaListener(id = "notification", topics = "order-events", groupId = "notification-service", concurrency = "3")\` creates a \`ConcurrentMessageListenerContainer\` with three child containers. Each child owns one \`KafkaConsumer\` and one thread (\`notification-0-C-1\` and so on), polls up to \`max.poll.records\` (500) records, calls your method for each record on that thread, and commits offsets. The container sets \`enable.auto.commit=false\` unless you set it yourself, and with the default \`AckMode.BATCH\` it commits once all records from a poll have been processed. Parameters can include the converted payload, \`@Header(KafkaHeaders.RECEIVED_PARTITION)\`, \`@Header(KafkaHeaders.OFFSET)\`, \`@Header(KafkaHeaders.RECEIVED_KEY)\` or the whole \`ConsumerRecord\`.

\`auto.offset.reset\` matters only when a group has no committed offset yet (or its committed offset has fallen out of retention), which is exactly the situation when a new service is deployed. Kafka's default, \`latest\`, starts at the end of the log: the recorded \`loyalty-service\` saw none of the four earlier events and only the one sent after it joined. Set \`spring.kafka.consumer.auto-offset-reset=earliest\` when a new consumer must process history.

| Kafka idea | Spring for Apache Kafka | Recorded |
|---|---|---|
| partition chosen by key | \`kafka.send(topic, key, value)\` | \`RR-PNQ-2027-000123 -> partition 2\` |
| consumer group | \`@KafkaListener(groupId = ...)\` | three groups, each saw every event |
| one consumer per partition | \`concurrency = "3"\` | three threads, one partition each |
| committed offset | container, \`AckMode.BATCH\` | \`CURRENT-OFFSET\`, \`LAG\` |
| \`auto.offset.reset\` | \`spring.kafka.consumer.auto-offset-reset\` | \`latest\`: 0 of 4 old events |

#### Events or HTTP?

Use HTTP when the caller needs an answer before it can continue: order-service cannot confirm an order until inventory-service says the stock is reserved (lesson 10.2). Use an event when something has happened and others react in their own time: \`OrderPlaced\` drives the SMS, analytics and loyalty points. With HTTP, both services must be up at the same moment, and the caller must know every callee; with an event, order-service neither waits for a slow SMS provider nor knows that loyalty-service exists, and a consumer that was down catches up from its offset. The price is eventual consistency, duplicates (lesson 10.4) and event schemas that must evolve carefully (lesson 11.2).`,
  diagrams: [
    {
      id: 'l10-3-groups',
      type: 'raw',
      title: 'order-events: keys pick partitions, groups share partitions',
      desc:
        'order-service publishes OrderPlaced events with KafkaTemplate, keyed by order ID, to the topic order-events, which has three partitions. Partition 0 holds Rohan\'s order RR-BLR-2027-000124 at offset 0, partition 1 holds Meera\'s RR-HYD-2027-000131 at offset 0 and Ananya\'s RR-PNQ-2027-000126 at offset 1, and partition 2 holds Ananya\'s RR-PNQ-2027-000123 at offset 0. The notification-service group runs three consumers, and each owns one partition. The analytics-service group has a single consumer that reads all three partitions with its own offsets. A fourth consumer in the notification-service group would have no partition and stay idle.',
      svg: `<svg viewBox="0 0 620 370" xmlns="http://www.w3.org/2000/svg">
<rect class="dg-group-box" x="150" y="14" width="212" height="262" rx="14"/>
<text class="dg-group-label" x="162" y="33">topic order-events</text>
<rect class="dg-group-box" x="390" y="14" width="222" height="262" rx="14"/>
<text class="dg-group-label" x="402" y="33">group notification-service</text>
<g class="dg-node dg-service"><rect class="dg-shape" x="8" y="119" width="120" height="64" rx="14"/></g>
<text class="dg-text dg-strong" x="68" y="146" text-anchor="middle">order-service</text>
<text class="dg-small" x="68" y="166" text-anchor="middle">key = order ID</text>
<g class="dg-node dg-topic"><rect class="dg-shape" x="162" y="44" width="188" height="62" rx="6"/><rect class="dg-shape" x="162" y="120" width="188" height="62" rx="6"/><rect class="dg-shape" x="162" y="196" width="188" height="62" rx="6"/></g>
<text class="dg-text dg-strong" x="256" y="63" text-anchor="middle">partition 0</text>
<text class="dg-small" x="256" y="83" text-anchor="middle">0: RR-BLR-2027-000124</text>
<text class="dg-text dg-strong" x="256" y="139" text-anchor="middle">partition 1</text>
<text class="dg-small" x="256" y="157" text-anchor="middle">0: RR-HYD-2027-000131</text>
<text class="dg-small" x="256" y="173" text-anchor="middle">1: RR-PNQ-2027-000126</text>
<text class="dg-text dg-strong" x="256" y="215" text-anchor="middle">partition 2</text>
<text class="dg-small" x="256" y="235" text-anchor="middle">0: RR-PNQ-2027-000123</text>
<path class="dg-edge dg-event" d="M128,151 H144 V75 H160" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<path class="dg-edge dg-event" d="M128,151 H160" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<path class="dg-edge dg-event" d="M128,151 H144 V227 H160" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<g class="dg-node dg-service"><rect class="dg-shape" x="402" y="52" width="198" height="46" rx="12"/><rect class="dg-shape" x="402" y="128" width="198" height="46" rx="12"/><rect class="dg-shape" x="402" y="204" width="198" height="46" rx="12"/></g>
<text class="dg-text dg-strong" x="501" y="71" text-anchor="middle">consumer 1</text>
<text class="dg-small" x="501" y="89" text-anchor="middle">owns partition 0</text>
<text class="dg-text dg-strong" x="501" y="147" text-anchor="middle">consumer 2</text>
<text class="dg-small" x="501" y="165" text-anchor="middle">owns partition 1</text>
<text class="dg-text dg-strong" x="501" y="223" text-anchor="middle">consumer 3</text>
<text class="dg-small" x="501" y="241" text-anchor="middle">owns partition 2</text>
<path class="dg-edge dg-event" d="M350,75 H400" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<path class="dg-edge dg-event" d="M350,151 H400" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<path class="dg-edge dg-event" d="M350,227 H400" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<path class="dg-edge dg-event" d="M256,276 V298" fill="none" marker-end="url(#ahe-l10-3-groups)"/>
<g class="dg-node dg-service"><rect class="dg-shape" x="160" y="300" width="192" height="60" rx="14"/></g>
<text class="dg-text dg-strong" x="256" y="324" text-anchor="middle">analytics-service</text>
<text class="dg-small" x="256" y="344" text-anchor="middle">1 consumer, all 3 partitions</text>
<g class="dg-node dg-note"><rect class="dg-shape" x="390" y="300" width="222" height="60" rx="8"/></g>
<text class="dg-small" x="501" y="325" text-anchor="middle">a 4th notification consumer</text>
<text class="dg-small" x="501" y="343" text-anchor="middle">would own nothing and sit idle</text>
</svg>`,
    },
  ],
  example: {
    intro:
      'Two recorded runs on Kafka 4.4.0 in KRaft mode. The first uses only the command-line tools: it checks the broker\'s group features, creates `order-events` with three partitions, produces six keyed events for Ananya, Rohan and Meera, consumes them in the `notification-service` group and then watches lag appear. The second is order-service on Boot 4.2.1: `KafkaTemplate` publishes `OrderPlaced` records as JSON, and three consumer groups read them, one of which joins late.',
    tabs: [
      { label: 'Topics, keys and groups (CLI)', example: 'm10/l10-3/kafka-cli' },
      { label: 'KafkaTemplate and @KafkaListener', example: 'm10/l10-3/order-events' },
      {
        label: 'Kafka 4.4 in Docker Compose',
        illustrative: true,
        code: {
          lang: 'yaml',
          title: 'labs/infra/compose.yaml (kafka service)',
          code: `services:
  kafka:
    image: apache/kafka:4.4.0
    profiles: [kafka]
    ports: ["\${KAFKA_PORT:-9092}:9092"]
    environment:
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: broker,controller          # KRaft: no ZooKeeper since Kafka 4.0
      KAFKA_LISTENERS: PLAINTEXT://:19092,CONTROLLER://:9093,HOST://:9092
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:19092,HOST://localhost:\${KAFKA_PORT:-9092}
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT,HOST:PLAINTEXT
      KAFKA_CONTROLLER_LISTENER_NAMES: CONTROLLER
      KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
      KAFKA_CONTROLLER_QUORUM_VOTERS: 1@kafka:9093
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1         # one broker: internal topics cannot have 3 replicas
      KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: 1
      KAFKA_SHARE_COORDINATOR_STATE_TOPIC_REPLICATION_FACTOR: 1
      KAFKA_SHARE_COORDINATOR_STATE_TOPIC_MIN_ISR: 1
      KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: 0
      KAFKA_NUM_PARTITIONS: 3
      KAFKA_HEAP_OPTS: -Xms256m -Xmx512m
    mem_limit: 768m

# docker compose -f labs/infra/compose.yaml --profile kafka up -d --wait
# docker compose -f labs/infra/compose.yaml exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --list`,
        },
        why: 'Containers cannot start in the build environment, so this file was not run here; the recorded tabs used a local Kafka 4.4.0 broker started from the official binaries with the same KRaft settings.',
      },
    ],
    after:
      'In the CLI run, sort the consumer output by partition: both events of each order sit in one partition, `OrderPlaced` at offset 0 and the follow-up at offset 1, while the three orders spread over partitions 0, 1 and 2. The console consumer printed Kafka\'s own hint that the KIP-848 protocol is production-ready but opt-in. After one more event, only partition 1 showed `LAG 1`. In the Spring run, the `sent` lines give the same partitions as the CLI for the same keys, because the partitioner is deterministic. `notification-service` spread the four events over three threads, one partition each, while `analytics-service` read everything on one thread. `loyalty-service`, started late with `latest`, saw nothing old and exactly one new event. The last line shows what other services see: `NO_HEADERS` (no `__TypeId__`), the key, and JSON with `"total":60.00` and an ISO-8601 timestamp.',
  },
  tryIt: [
    {
      id: 'l10-3-t1',
      type: 'design',
      prompt:
        'order-service publishes `OrderPlaced`, `OrderConfirmed` and `OrderCancelled` to `order-events` (12 partitions). notification-service must never send "cancelled" before "placed" for the same order. Which key do you use?',
      options: [
        { text: 'No key, so load spreads evenly', correct: false, why: 'Without a key, an order\'s events can land in different partitions, and Kafka orders records only within one partition, so "cancelled" may overtake "placed".' },
        { text: 'The order ID, for example `RR-PNQ-2027-000123`', correct: true, why: 'Right. Every event of one order hashes to the same partition and is read in sequence by one consumer, while thousands of orders still spread across all 12 partitions.' },
        { text: 'The store code, for example `PNQ-BANER`', correct: false, why: 'Ordering per store includes ordering per order, but all of Baner\'s evening rush lands on one partition and one consumer: a hot partition with lag while the others idle.' },
        { text: 'A new UUID per event', correct: false, why: 'Random keys behave like no key for ordering, and you lose the per-order sequence.' },
      ],
    },
    {
      id: 'l10-3-t2',
      type: 'predict',
      prompt:
        'For the Diwali sale, notification-service is scaled to 5 pods, each with `concurrency = "1"`, all in group `notification-service`. `order-events` has 3 partitions. What happens?',
      options: [
        { text: 'All 5 pods share the load, about 20% each', correct: false, why: 'A partition is assigned to one member of a group at a time, so only 3 members can receive records.' },
        { text: '3 pods receive records and 2 stay idle until a partition is reassigned', correct: true, why: 'Right. Partitions cap a group\'s parallelism; the idle pods only take over during a rebalance. Plan the partition count for peak load, or use share groups (lesson 10.4) where order does not matter.' },
        { text: 'Every pod receives every record', correct: false, why: 'That happens across different groups, not inside one.' },
        { text: 'Kafka adds 2 partitions automatically', correct: false, why: 'Kafka never changes a topic\'s partition count by itself.' },
      ],
    },
    {
      id: 'l10-3-t3',
      type: 'match',
      prompt: 'Match each Rasoi Rush interaction to the integration style it needs.',
      pairs: [
        { left: 'Reserve 2 packs of `RR-SKU-0042` before confirming checkout', right: 'Synchronous HTTP call: the answer decides the next step' },
        { left: 'Send Ananya an SMS when her order is placed', right: 'Event consumed by notification-service' },
        { left: 'Add loyalty points for every delivered order', right: 'Event consumed by a group created later, reading from `earliest`' },
        { left: 'Show the live price of toned milk on the product page', right: 'Synchronous HTTP read, possibly cached' },
        { left: 'Rebuild the analytics store after a bug fix', right: 'Replay the topic from offset 0 in a new consumer group' },
      ],
      why: 'Ask whether the caller needs the answer to continue. Reservations and prices do, so they are requests. SMS, loyalty points and analytics react to facts that already happened, so they are events, and Kafka\'s retention lets a new or repaired consumer catch up from any offset.',
    },
  ],
  mistakes: [
    {
      mistake: 'Publishing events with no key, then discovering that `OrderCancelled` sometimes arrives before `OrderPlaced`.',
      fix: 'Key every event by the entity whose history must stay in order (the order ID). Kafka guarantees order only within a partition.',
    },
    {
      mistake: 'Deploying a new consumer group and expecting it to process existing events.',
      fix: 'With Kafka\'s default `auto.offset.reset=latest`, a new group starts at the end of the log. Set `spring.kafka.consumer.auto-offset-reset=earliest`, or reset the group\'s offsets with `kafka-consumer-groups.sh --reset-offsets` before starting it.',
    },
    {
      mistake: 'Scaling consumers beyond the partition count to clear lag.',
      fix: 'Extra members of a group sit idle. Raise the partition count before peak season (it remaps keys, so plan it), make the listener faster, or move order-insensitive work to share groups.',
    },
    {
      mistake: 'Calling `kafka.send(...)` and ignoring the returned future.',
      fix: 'Failures surface only on the future, up to `delivery.timeout.ms` (120 s) later. Wait for it where the event matters, or handle failures in a callback; for events that must never be lost after a database commit, use an outbox (lesson 11.5).',
    },
    {
      mistake: 'Letting `JacksonJsonSerializer` add `__TypeId__` headers with the producer\'s class names.',
      fix: 'Consumers in other services then fail or depend on order-service\'s packages. Set `spring.json.add.type.headers=false` on the producer and `spring.json.value.default.type` on each consumer.',
    },
  ],
  production:
    'Kafka turns availability problems into lag problems, so watch lag. Alert on consumer lag per group and partition (`kafka-consumer-groups.sh --describe`, or the client\'s `records-lag-max` metric) and on the age of the oldest unprocessed event; the "evening consumer lag" drill in the interview section starts from such an alert. Size partitions for peak parallelism, because one partition is processed by at most one consumer per group: Rasoi Rush runs `order-events` with 12 partitions so that notification-service can scale to 12 consumers at the IPL-final peak. In production, use a replication factor of 3 with `min.insync.replicas=2`, so `acks=all` means "on two brokers at least". Retention is a feature: seven days of `order-events` lets a fixed consumer replay after a bad release. A listener that calls a slow HTTP service without a timeout can exceed `max.poll.interval.ms` (5 minutes), get evicted from the group and trigger rebalance after rebalance, so every call in a listener needs the timeouts of lesson 10.1. Turn on `spring.kafka.template.observation-enabled` and `spring.kafka.listener.observation-enabled` when you add tracing in lesson 11.7. Locally, the Compose file caps the broker at 768 MB with a 512 MB heap.',
  deeper:
    'Idempotent producers attach a producer ID and a sequence number to each batch; the broker rejects duplicates and out-of-order batches per partition, which is why up to 5 in-flight requests keep their order. Kafka transactions (`transactional.id`, consumers with `isolation.level=read_committed`) make a consume-transform-produce step atomic across topics, but they never cover a database or an SMS provider, so idempotent consumers remain necessary. With the classic protocol, the client-side assignors in `partition.assignment.strategy` (recorded default: `RangeAssignor` then `CooperativeStickyAssignor`) compute assignments and every member rejoins during a rebalance. With `group.protocol=consumer` (KIP-848), the broker assigns partitions incrementally, so a new member no longer stops the whole group. `group.instance.id` gives a pod static membership, so a quick restart does not trigger a rebalance. In the recorded Spring run, the demo waited until each notification consumer owned exactly one partition before sending. Without that wait, an earlier run spread the four events over only two threads, because the consumers that joined first briefly owned more than one partition until the group settled. That is normal: assignments move during rebalances, which is one more reason why consumers must be idempotent.',
  interview: {
    answer:
      'I use Kafka for facts other services react to, and HTTP when the caller needs an answer to continue. order-service publishes `OrderPlaced` with `KafkaTemplate`, keyed by order ID, because Kafka orders records only within a partition and the key decides the partition. Each consuming service has its own consumer group, so every group gets every event, and within a group each partition goes to exactly one consumer, which means partitions cap the parallelism. With `@KafkaListener`, the container commits offsets after processing, so delivery is at-least-once. I set `earliest` for new groups that need history, wait for the send future when an event matters, and switch off JSON type headers so consumers do not depend on producer classes.',
    followUps: [
      {
        q: 'How many consumers can usefully work on a topic with 6 partitions?',
        a: 'Six per consumer group; extra members stay idle. Different groups each get all six partitions. To go further you add partitions, planned because keys remap, or use share groups when order does not matter.',
      },
      {
        q: 'What do `acks=all` and idempotence give you, and what not?',
        a: 'The record is on all in-sync replicas before the send succeeds, and producer retries do not create duplicates in the log. They do not stop application-level duplicates, such as order-service resending after a timeout, or redelivery to consumers.',
      },
    ],
  },
  recall: {
    line: 'Topic = partitioned log; key -> partition (murmur2) -> order per key; group = each partition to one consumer; KafkaTemplate.send returns a future; @KafkaListener commits after processing (BATCH); new groups start at latest unless told otherwise.',
    cards: [
      { front: 'How does the Kafka Java client choose a partition for a keyed record?', back: '`murmur2(key)` modulo the partition count, so the same key always lands in the same partition while the count stays the same; records are ordered only within a partition.' },
      { front: 'In one consumer group, how many consumers receive records from a topic with 3 partitions?', back: 'At most 3: each partition is assigned to exactly one member of the group. Extra members are idle; other groups receive all records independently.' },
      { front: 'What are the Kafka 4.4 client defaults for `acks`, `enable.idempotence` and `linger.ms`?', back: '`acks=all`, `enable.idempotence=true` and `linger.ms=5`, as printed in the recorded run.' },
      { front: 'When does `auto.offset.reset` apply, and what is Kafka\'s default?', back: 'Only when the group has no committed offset for a partition, typically a newly deployed consumer. The default `latest` starts at the end of the log, so history is skipped.' },
    ],
  },
  quick: [
    {
      id: 'l10-3-q1',
      type: 'single',
      prompt: 'What does `@KafkaListener(..., concurrency = "3")` create?',
      options: [
        { text: 'A container with three child containers, each with its own consumer and thread', correct: true, why: 'Each child is a `KafkaMessageListenerContainer`; recorded thread names were `notification-0-C-1` and so on.' },
        { text: 'One consumer whose records are processed by a pool of three threads', correct: false, why: 'Processing stays on the consumer\'s own thread, which is how per-partition order is preserved.' },
        { text: 'Three partitions for the topic', correct: false, why: 'Partitions belong to the topic, created by `NewTopic` or the broker defaults.' },
      ],
    },
    {
      id: 'l10-3-q2',
      type: 'multi',
      prompt: 'Which statements about Kafka 4.x are true? Select all that apply.',
      options: [
        { text: 'ZooKeeper is no longer supported; metadata is kept by KRaft controllers.', correct: true, why: 'Kafka 4.0 removed ZooKeeper mode.' },
        { text: 'The new consumer rebalance protocol (KIP-848) is generally available but opt-in on the Java client.', correct: true, why: 'GA since 4.0; set `group.protocol=consumer`. The client default changes only in Kafka 5.0.' },
        { text: 'Records are deleted once every consumer group has read them.', correct: false, why: 'Retention is by time or size; reading never deletes.' },
        { text: 'Increasing a topic\'s partition count keeps every key in its old partition.', correct: false, why: 'The modulo changes, so many keys move to other partitions.' },
      ],
    },
    {
      id: 'l10-3-q3',
      type: 'short',
      prompt: 'Which Boot property makes a newly deployed consumer group start from the oldest retained records? Give the property with its value.',
      accept: ['spring.kafka.consumer.auto-offset-reset=earliest', '/^spring\\.kafka\\.consumer\\.auto-offset-reset\\s*[=:]\\s*earliest$/i'],
      answer: '`spring.kafka.consumer.auto-offset-reset=earliest`',
      why: 'It maps to Kafka\'s `auto.offset.reset`, used only when the group has no committed offset yet.',
    },
  ],
  refs: [
    { title: 'Spring for Apache Kafka reference', url: 'https://docs.spring.io/spring-kafka/reference/index.html' },
    { title: 'Spring Boot reference: Apache Kafka support', url: 'https://docs.spring.io/spring-boot/reference/messaging/kafka.html' },
    { title: 'Apache Kafka 4.4 documentation: design', url: 'https://kafka.apache.org/44/design/design/' },
  ],
};

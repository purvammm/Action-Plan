// Interview question bank: Microservices, messaging and resilience (category `micro`).
// One object per question; the shape is described in src/content/README.md and
// checked by tools/lib/schema.mjs (checkInterview). Model answers target Spring Boot 4.2.1,
// Spring for Apache Kafka 4.2.1 on Kafka 4.4, Resilience4j 2.4.0, Spring Modulith 2.2.0 and
// Spring Cloud 2026.0.1, and stay consistent with modules 10 and 11. RestTemplate is named in
// prose only (legacy rule).
export default [
  {
    id: 'iq-micro-01',
    cat: 'micro',
    q: '`RestTemplate`, `RestClient` or `WebClient` in 2026, and why?',
    answer: `\`RestClient\` for new code in a Spring MVC service, \`WebClient\` only where the code is reactive, and \`RestTemplate\` only while migrating away from it.

The status is clear-cut. Spring Framework 7.1 deprecated \`RestTemplate\` for removal, with removal planned for 8.0, and Boot 4.2.0 deprecated \`RestTemplateBuilder\`, with removal planned for 4.4.0, so new \`RestTemplate\` code is debt on the day it is written. \`RestClient\`, available since 6.1, gives the fluent style of \`WebClient\` in a synchronous client: \`retrieve()\` with \`onStatus\` and \`defaultStatusHandler\` for error mapping, \`exchange()\` when every status is a normal answer, interceptors, and observations that produce the \`http.client.requests\` metric and the \`traceparent\` header. With virtual threads switched on, a blocking call parks a cheap virtual thread, so Spring MVC with \`RestClient\` gets high concurrency without reactive code.

\`WebClient\` returns \`Mono\` and \`Flux\`. It is right in a WebFlux service, for streaming responses, or for composing many concurrent calls inside a reactive pipeline. It is wrong in an MVC service as \`webClient...block()\`, which brings in Reactor and a second threading model for no gain.

Whatever the choice, I inject Boot's prototype \`RestClient.Builder\` so its settings and observations apply, build the client once, and set connect and read timeouts, because Boot sets none. To migrate, \`RestClient.create(restTemplate)\` keeps the existing request factory, interceptors and converters, and the call sites move over one by one.`,
    why: `A quick question that shows whether you track the platform. A 3 says \`RestTemplate\` is old and recommends \`WebClient\`. A 4 knows the actual deprecation status, explains why \`RestClient\` with virtual threads beats \`block()\` in MVC, builds from Boot's builder with explicit timeouts, and has a migration path. The trap is "use \`WebClient\` everywhere", which drags reactive code into blocking services. See [lesson 10.1](#/learn/m10/l10-1).`,
    followUps: [
      {
        q: 'Feign or HTTP interface clients in a Boot 4 service?',
        a: `HTTP interface clients. They are part of Spring Framework, run on \`RestClient\` or \`WebClient\`, and Boot configures each group from \`spring.http.serviceclient.<group>.*\`, with the same status handlers, timeouts and observations as hand-written clients. Spring Cloud OpenFeign has been treated as feature-complete since the 2022.0 release train, so there is little reason to start new code on it.`,
      },
      {
        q: 'What does a `RestClient` do if you set no timeouts?',
        a: `Boot's \`HttpClientSettings.defaults()\` leaves both timeouts \`null\`, so the library's default applies, and the JDK \`HttpClient\` then waits as long as the server takes. A host that silently drops packets can hold the call for the operating system's TCP limit, about two minutes on Linux. Set \`spring.http.clients.connect-timeout\` and \`read-timeout\`, plus tighter values per downstream.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'HTTP client choice is a standard Spring question, and the RestTemplate deprecation has made it a frequent follow-up',
    modules: ['m10'],
    mustInclude: 23,
  },
  {
    id: 'iq-micro-02',
    cat: 'micro',
    q: 'Checkout must answer within 2 seconds and calls inventory, payment and PaySetu. How do you set the timeouts?',
    answer: `From the caller's deadline downwards, so that no layer waits longer than the layer above it is willing to wait.

I start with the budget. The gateway allows checkout 1.8 seconds. \`order-service\` gives \`inventory-service\` 250 ms, because inventory's p99 is 120 ms, so a healthy day rarely trips it, and gives \`payment-service\` 1 second. \`payment-service\` gives PaySetu less than that, minus its own work. Every client gets both timeouts: a connect timeout, which bounds the TCP handshake (without one, a black-holed host costs the operating system's limit), and a read timeout, which bounds the wait for the answer. Boot sets neither by default. The rule for each value: above the dependency's p99, below the caller's remaining budget.

Retries spend the same budget. Two attempts of one second do not fit into one second, so retries live in one layer, next to the dependency, with Framework 7's \`@Retryable\` \`timeout\` capping the total. Some teams also pass the remaining deadline downstream in a header, so a service stops work that nobody is still waiting for.

Two production details. A partner that is slow by contract, such as PaySetu's status API at the evening UPI peak, gets its own client and moves off the customer's request path into a background poll. And a timeout means different things: for a read it is a fast failure, but for a payment the outcome is unknown, so the caller retries with the same idempotency key or reconciles, and never resends blindly.`,
    why: `This checks whether timeouts are designed or guessed. A 3 says "set a timeout of a few seconds". A 4 derives each value from the end-to-end budget, sets both connect and read, uses the dependency's p99, fits retries inside the budget, and treats a payment timeout as an unknown outcome. The trap is one global ten-second read timeout, which lets a single slow dependency hold every request thread. See [lesson 11.4](#/learn/m11/l11-4).`,
    followUps: [
      {
        q: 'With the JDK client, what exactly does the read timeout cover?',
        a: `With Spring's JDK request factory, the read timeout acts as a deadline for the whole exchange, connection included; the course recorded a black-holed address failing at the 500 ms read timeout before the 1-second connect timeout. Apache HttpClient keeps the two separate and also queues callers on its pool, five connections per route by default, which adds waiting that neither timeout shows.`,
      },
      {
        q: 'Why not one generous timeout everywhere?',
        a: `Because the generous value becomes the failure mode. On the day the Gachibowli store opened, inventory slowed to 30 seconds, \`order-service\` had no read timeout, all 200 Tomcat threads waited, and checkout stopped in every city. Tight timeouts per downstream turn a slow dependency into fast, countable failures that breakers and fallbacks can act on.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Timeouts and cascading failures are a common resilience question in microservices and system design rounds',
    modules: ['m10', 'm11'],
  },
  {
    id: 'iq-micro-03',
    cat: 'micro',
    q: 'Explain circuit-breaker states. How can retries cause an outage?',
    answer: `A breaker has three states. In CLOSED, calls flow and each outcome enters a sliding window, either the last N calls or the last N seconds. Once at least \`minimumNumberOfCalls\` are recorded and the failure rate or the slow-call rate reaches its threshold, it moves to OPEN: calls fail at once with \`CallNotPermittedException\` and the struggling dependency gets a rest. After \`waitDurationInOpenState\`, HALF_OPEN lets a fixed number of trial calls through; if they are healthy the breaker closes, otherwise it opens again.

The tuning decides whether it helps. Resilience4j's defaults, a window and a minimum of 100 calls and 60 seconds open, react far too slowly for a dependency called 20 times a minute. Slow calls should count, not only errors. Business answers such as \`PaymentDeclinedException\` go into \`ignore-exceptions\`, or a healthy PaySetu gets cut off. And the fallback must be honest: \`PENDING\`, never a fake success.

Retries cause outages by multiplying load exactly when a dependency is weakest. If the gateway, \`order-service\` and \`payment-service\` each retry twice, one customer request becomes 3 × 3 × 3 = 27 calls to PaySetu, which is what kept it slow during the double-charge incident. Fixed delays make the retries arrive in synchronised waves, and a retried payment \`POST\` without an idempotency key charges twice. So I retry only transient failures, in one layer next to the dependency, with exponential back-off, jitter and a retry budget, and I list \`CallNotPermittedException\` among the retry's ignored exceptions.`,
    why: `A must-know resilience question. A 3 recites the three states. A 4 explains what drives the transitions (window, minimum calls, slow calls, ignored exceptions), shows how layered retries multiply with real numbers, and prescribes one retry layer with jitter, a budget and idempotency keys. The trap is "add retries everywhere to be safe", which turns a slowdown into an outage. [Lesson 11.4](#/learn/m11/l11-4) records both runs.`,
    followUps: [
      {
        q: 'What is a retry budget?',
        a: `A cap on retries as a share of normal traffic to one dependency over a short window, for example 10%. While failures are rare, any failed call may retry; in a broad outage the budget runs out and retries stop, so clients stop piling load onto a service that is already struggling. It complements per-call limits such as \`maxRetries\`.`,
      },
      {
        q: 'Should an open circuit breaker make the service\'s health check fail?',
        a: `Not liveness. If an open breaker marked the service DOWN, Kubernetes would restart healthy pods because a dependency is sick, which makes everything worse. Resilience4j's health indicators are off by default for that reason. Alert on \`resilience4j.circuitbreaker.state\` instead, and consider readiness only if the service is useless without that dependency.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'The circuit breaker is one of the most frequently asked microservices questions in question banks and interview reports',
    modules: ['m11'],
    mustInclude: 24,
  },
  {
    id: 'iq-micro-04',
    cat: 'micro',
    q: 'What is a bulkhead, and why do virtual threads make explicit concurrency limits more important?',
    answer: `A bulkhead caps how much of a service's capacity one dependency may use, so a slow PaySetu can hold at most N threads or connections while catalogue and inventory calls carry on. It complements a circuit breaker: the breaker reacts to failure rates, while the bulkhead protects against slowness that has not turned into errors yet.

There are three common implementations: Resilience4j's \`@Bulkhead\` (a semaphore, 25 concurrent calls by default, no waiting), a separate connection pool per downstream, or Spring Framework 7's \`@ConcurrencyLimit(20)\`, enabled by \`@EnableResilientMethods\`. With \`policy = BLOCK\`, the default, extra callers wait, bounded by \`accessTimeout\` since 7.1.1; with \`REJECT\` they get \`InvocationRejectedException\` at once. In the course run with ten callers and a limit of four, BLOCK served all ten in three waves, while REJECT served four and failed six fast.

Virtual threads remove the accidental bulkhead that a 200-thread Tomcat pool used to provide. With \`spring.threads.virtual.enabled=true\`, thousands of requests can pile up waiting on PaySetu, each holding a connection and memory, until the pool or the provider collapses. Threads became cheap; the downstream did not. So the limit has to be explicit, sized from the dependency's agreed throughput with Little's law: concurrency is about arrival rate times latency.

Load shedding is the service protecting itself. When it is full, it answers 503 with \`Retry-After\` at once instead of queueing, because a growing queue adds waiting time to every request until they all time out. Recommendations are shed before checkout.`,
    why: `This checks whether you can separate slowness from failure and know what virtual threads change. A 3 describes bulkheads as thread-pool isolation. A 4 sizes a limit from throughput and latency, picks block or reject deliberately, explains the implicit limit that virtual threads remove, and adds load shedding. The trap is assuming cheap threads make limits unnecessary; the database and the provider are not cheap. See [lesson 11.4](#/learn/m11/l11-4).`,
    followUps: [
      {
        q: 'Block or reject when the limit is reached?',
        a: `Reject, or block briefly with \`accessTimeout\`, on a customer's request path: a fast 503 lets the caller fall back or retry later, while blocking adds queueing delay that eats the caller's timeout budget. Blocking suits background work, such as a batch job calling PaySetu, where waiting costs nothing but time.`,
      },
      {
        q: 'How does Little\'s law size a bulkhead?',
        a: `It relates average concurrency to arrival rate and latency. At 50 PaySetu calls a second and 400 ms latency, about 20 calls are in flight. A limit of 20 to 30 covers normal peaks, and when PaySetu slows to two seconds, the limit caps in-flight calls instead of letting about 100 pile up.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Bulkheads appear in Resilience4j questions in microservices question banks; the virtual-thread angle is a newer follow-up',
    modules: ['m11', 'm01'],
  },
  {
    id: 'iq-micro-05',
    cat: 'micro',
    q: 'When should services call each other over HTTP, and when should they publish events?',
    answer: `HTTP when the caller needs the answer before it can continue; events when something has happened and others react in their own time.

Reserving stock for checkout is a request: \`order-service\` cannot confirm the order until \`inventory-service\` says yes, so it is a synchronous call with a short timeout and mapped errors. "Order placed" is an event: the SMS, loyalty points and analytics react to it, and \`order-service\` neither waits for a slow SMS provider nor knows that \`loyalty-service\` exists.

Each style has a price. HTTP couples availability, because both services must be up at the same moment and the caller's latency includes the callee's, and the caller must know every callee. In return it is simple, immediately consistent and easy to debug. Events decouple in time: a consumer that was down catches up from its offset, new consumers join without changing the producer, and spikes become lag instead of errors. Kafka's retention also lets a fixed consumer replay history to rebuild a read model. The costs are eventual consistency, duplicates from at-least-once delivery, schemas that must evolve carefully, and harder tracing.

Not everything that travels on a broker is an event. A command sent to exactly one service that must reply is still request and response, only slower to debug. My rule of thumb: queries and decisions the caller depends on go over HTTP, facts go out as events, and the checkout path never becomes a chain of five synchronous calls.`,
    why: `A common opener that shows whether you choose by need or by fashion. A 3 says asynchronous is more scalable. A 4 frames it as "does the caller need the answer to continue?", names the costs on both sides (coupled availability against eventual consistency, duplicates and schema evolution), and gives concrete examples. The trap is replacing every call with events and rebuilding request and response over Kafka. See [lesson 10.3](#/learn/m10/l10-3).`,
    followUps: [
      {
        q: 'How do you show the customer a result if the work is asynchronous?',
        a: `Return \`202 Accepted\` with the order in a \`PENDING\` state and a link to poll, or push the update over a WebSocket or a notification. The app shows "payment pending" rather than pretending the order is confirmed, which is the semantic lock the saga uses while PaySetu answers.`,
      },
      {
        q: 'Where does gRPC fit in this choice?',
        a: `gRPC is still request and response, over HTTP/2 with Protocol Buffers contracts and generated clients, and it suits high-volume internal calls between services that one organisation controls. It changes the wire format and tooling of the synchronous side, not the decision between asking for an answer and announcing a fact.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'Synchronous versus asynchronous communication is a standard item in microservices question banks',
    modules: ['m10'],
  },
  {
    id: 'iq-micro-06',
    cat: 'micro',
    q: 'How does Kafka guarantee ordering, and how do you choose a message key?',
    answer: `Kafka orders records only within a partition, so ordering is a property of the key. The producer chooses the partition: with a key, the Java client hashes it (\`murmur2\` modulo the partition count), so every record keyed \`RR-PNQ-2027-000123\` lands in the same partition and is read in sequence by the one consumer per group that owns it. Without a key, records are spread for throughput and no order holds between them.

So the key is the entity whose events must stay in order: the order ID, for \`OrderPlaced\`, \`OrderConfirmed\` and \`OrderCancelled\`. Not the store code, because all of Baner's evening rush would land on one hot partition while the others idle. Not a random UUID, which behaves like no key at all.

Both ends must preserve the order. On the producer, Kafka 4's defaults, \`acks=all\` and \`enable.idempotence=true\` with at most five requests in flight, stop a retried batch from being duplicated or overtaking a later one within a partition. On the consumer, the listener container processes each partition on one thread; handing records to a thread pool would reorder them.

Two traps. Adding partitions later remaps keys, because the modulo changes, so new events for an existing order can land in a different partition from its old ones; choose the count up front for peak parallelism, as Rasoi Rush did with 12 partitions for \`order-events\`. And retry topics reorder the records they retry.`,
    why: `This checks whether you see ordering as per key and per partition. A 3 says Kafka keeps messages in order. A 4 explains key hashing, picks a key that gives both order and spread, knows the producer settings that protect order on retries, and warns about adding partitions and about retry topics. The trap is assuming global ordering across a topic. See [lesson 10.3](#/learn/m10/l10-3).`,
    followUps: [
      {
        q: 'What do `acks=all` and `min.insync.replicas` give you together?',
        a: `With a replication factor of 3 and \`min.insync.replicas=2\`, \`acks=all\` means a send succeeds only once at least two replicas hold the record, so losing one broker loses nothing acknowledged. When fewer than two replicas are in sync, producers get errors instead of silently writing a single copy. Neither setting stops application-level duplicates.`,
      },
      {
        q: 'A topic has six partitions. How many consumers can work on it in parallel?',
        a: `Six per consumer group: each partition is assigned to exactly one member, and extra members sit idle until a rebalance gives them something. Every other group also gets all six. To go further you add partitions, planned because keys remap, or use share groups where order does not matter.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Partitions, keys and ordering are the most common Kafka topic in question banks and back-end interview reports',
    modules: ['m10'],
  },
  {
    id: 'iq-micro-07',
    cat: 'micro',
    q: 'What happens during a consumer-group rebalance, and how do you stop rebalances from hurting?',
    answer: `A rebalance reassigns a group's partitions among its members. It happens when a consumer joins or leaves, when one misses heartbeats for longer than \`session.timeout.ms\` (45 seconds by default), or when one does not call \`poll()\` within \`max.poll.interval.ms\` (5 minutes), usually because a listener is stuck on a slow call.

The cost depends on the protocol. With the classic protocol and an eager assignor, every member stops, gives up all its partitions and rejoins, so the whole group pauses; the cooperative sticky assignor pauses only the partitions that move. Kafka 4's consumer protocol from KIP-848, generally available since 4.0 and opt-in on the Java client with \`group.protocol=consumer\`, moves assignment to the broker and makes it incremental, so a new member no longer stops the group. Whatever the protocol, offsets not yet committed on a moved partition are delivered again to its new owner: with \`AckMode.BATCH\` that can be a whole poll of up to 500 records.

So I keep listener work bounded, with a timeout on every call a listener makes and retry back-offs well below the poll interval. Static membership, a \`group.instance.id\` per pod, stops a rolling restart from triggering a rebalance per pod. Partitions are sized so that scaling does not thrash. And consumers are idempotent, because redelivery after a rebalance is normal. The tell-tale symptom of rebalance storms is lag rising while consumers look busy, with log lines about members leaving after exceeding the poll interval.`,
    why: `This checks operational Kafka knowledge beyond "consumers share partitions". A 3 says partitions get redistributed. A 4 names the triggers (session timeout, poll interval), the cost under eager, cooperative and KIP-848 assignment, the redelivery it causes, and the fixes: bounded listener work, static membership and idempotency. The trap is raising \`max.poll.interval.ms\` to hours instead of fixing the slow listener. See [lesson 10.4](#/learn/m10/l10-4).`,
    followUps: [
      {
        q: 'What does static membership change?',
        a: `With \`group.instance.id\` set per pod, a consumer that restarts within \`session.timeout.ms\` rejoins as the same member and keeps its partitions, so a rolling deploy does not trigger a rebalance for each pod. The price is that a member which really died keeps its partitions until the session timeout expires.`,
      },
      {
        q: 'Why did a newly deployed consumer group see none of the old events?',
        a: `\`auto.offset.reset\` applies only when a group has no committed offset, and Kafka's default, \`latest\`, starts at the end of the log. Set \`spring.kafka.consumer.auto-offset-reset=earliest\` for groups that must process history, or reset the group's offsets with \`kafka-consumer-groups.sh\` before starting it.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Consumer groups and rebalancing are core Kafka questions; KIP-848 appears in 2026 Kafka question banks as the newer follow-up',
    modules: ['m10'],
  },
  {
    id: 'iq-micro-08',
    cat: 'micro',
    q: 'Can Kafka give you exactly-once processing for a consumer that writes to PostgreSQL?',
    answer: `Not on its own. Kafka's exactly-once semantics, idempotent producers plus transactions with consumers reading \`isolation.level=read_committed\`, make a consume, transform and produce step atomic inside Kafka: the output records and the consumed offsets commit together or not at all. The moment the side effect leaves Kafka, as a PostgreSQL row, an SMS or a PaySetu refund, Kafka cannot roll it back, and it does not take part in XA transactions.

So for a consumer such as \`inventory-service\`, the working answer is at-least-once delivery plus idempotent processing, which gives an exactly-once effect. The semantics come from when the offset is committed relative to the work. Commit after processing and a crash in between redelivers the record: at-least-once, the listener container's default. Commit before processing and a crash loses it: at-most-once.

For the exactly-once effect, the consumer writes its work and a processed-event row keyed by \`(consumer, event_id)\` in one database transaction; a redelivered event inserts zero rows and is skipped. An alternative for high-volume pipelines is to store the consumed offset in the same database transaction and seek to it when partitions are assigned. Effects that leave the database carry the event ID onwards as the downstream's idempotency key.

Kafka transactions remain the right tool for pipelines that read and write only topics, such as Kafka Streams with \`processing.guarantee=exactly_once_v2\`.`,
    why: `This separates marketing from mechanism. A 3 says "turn on exactly-once in Kafka". A 4 states what Kafka transactions cover (topics and offsets only), derives the semantics from commit timing, and delivers an exactly-once effect with an idempotent consumer in one database transaction. The trap is believing that \`enable.idempotence\` on the producer removes duplicate processing on the consumer side. See [lesson 10.4](#/learn/m10/l10-4).`,
    followUps: [
      {
        q: 'What does the idempotent producer protect against?',
        a: `Duplicates and reordering caused by the producer's own retries: each batch carries a producer ID and a sequence number, and the broker drops repeats per partition. It does not stop the application from sending the same event twice, for example after a timeout and a resend, and it does nothing about redelivery to consumers.`,
      },
      {
        q: 'When would you use Kafka transactions?',
        a: `For pipelines that read from topics and write to topics, such as enriching order events into a delivery topic, where the output records and the consumed offsets must commit atomically. Consumers of the output read with \`read_committed\`, so they never see records from aborted transactions.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Delivery semantics (at-most-once, at-least-once, exactly-once) are a standard topic in 2026 Kafka question banks',
    modules: ['m10', 'm11'],
  },
  {
    id: 'iq-micro-09',
    cat: 'micro',
    q: 'How do you make a Kafka consumer idempotent and handle poison messages?',
    answer: `They are two separate problems with separate tools.

Idempotency first. Delivery is at-least-once, so duplicates are normal: a producer resends after a timeout, a consumer crashes before its offset commit, a rebalance moves a partition mid-batch. Every event carries a stable ID minted once by the producer, never the offset, which changes on every resend. The consumer inserts \`(consumer, event_id)\` into a \`processed_event\` table with \`on conflict do nothing\`, in the same transaction as its effect; zero rows inserted means "seen before", and it skips the work. Natural idempotence helps as well: \`update orders set status = 'PAID' where order_id = ? and status = 'PLACED'\` changes nothing the second time. Effects outside the database pass the event ID on as the provider's idempotency key.

Then poison messages, records that can never be processed. If the value deserialiser fails, the failure happens inside \`poll()\`, before any listener or error handler sees a record, so the consumer loops on that offset; the course run wrote 98,441 \`ERROR\` lines in about four seconds. So the JSON deserialiser is wrapped in \`ErrorHandlingDeserializer\`, which hands the raw bytes to the error handler. A \`DefaultErrorHandler\` bean with a real back-off (the default tries ten times without delay, then logs and skips) and a \`DeadLetterPublishingRecoverer\` sends failures to \`order-events-dlt\`, with a \`byte[]\` template for records that never deserialised. Validation and business errors are marked not retryable, and the dead-letter topic gets an alert, longer retention and a replay runbook.`,
    why: `Interviewers check both halves and how they interact. A 3 says "check whether the message was processed" and "use a DLQ". A 4 deduplicates by a producer-minted event ID in the same transaction as the effect, knows why a deserialisation failure bypasses the error handler, and configures back-off, non-retryable exceptions and a watched dead-letter topic. The trap is an in-memory set of seen IDs, lost on exactly the crash that causes the redelivery. See [lesson 10.4](#/learn/m10/l10-4).`,
    followUps: [
      {
        q: 'How long do you keep processed event IDs?',
        a: `Longer than any redelivery or replay window: the topic's retention plus the time a replay from the dead-letter topic might take. Rasoi Rush cleans the table after 14 days. Index it on \`(consumer, event_id)\` and delete old rows in batches, or partition the table by day so clean-up is a cheap drop.`,
      },
      {
        q: 'What goes wrong when a `@DltHandler` throws?',
        a: `With the default \`DltStrategy.ALWAYS_RETRY_ON_ERROR\`, a failing dead-letter handler republishes the record to the dead-letter topic, which can loop: the course caught a handler that asked for a missing header and produced a new copy about every 13 ms. Keep the handler trivial (log, store, alert), or set \`FAIL_ON_ERROR\`.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Idempotent consumers and dead-letter handling are frequent topics in event-driven design rounds and Kafka question banks',
    modules: ['m10', 'm11'],
    mustInclude: 32,
  },
  {
    id: 'iq-micro-10',
    cat: 'micro',
    q: 'Blocking retries or retry topics: how do you design retries for a Kafka listener?',
    answer: `I choose by whether order per key matters and how long failures last.

Blocking retries use \`DefaultErrorHandler\`: the container seeks the failed record back and redelivers it after a back-off, so per-key order holds, but the whole partition waits. In the course run, Rohan's unrelated order waited 3.7 seconds behind earlier failures. The back-off sleeps on the consumer thread, so its total must stay well below \`max.poll.interval.ms\` (5 minutes), or the consumer is evicted and triggers a rebalance. This suits short glitches on ordered state changes, such as payment status updates.

Non-blocking retries use \`@RetryableTopic(attempts = "4", backOff = @BackOff(delay = 1000, multiplier = 2.0))\`. A failure moves the record to \`order-events-retry-1000\`, then \`-retry-2000\` and \`-retry-4000\`, and finally to \`order-events-dlt\`, while the main topic keeps flowing; in the course run a later order finished at 1.6 seconds while an earlier one was still being retried. The retried records lose their order relative to their key, so this suits order-insensitive work with slow partners: SMS, e-mail, PaySetu status checks. Long back-offs are possible.

Some rules hold for both. Errors that can never succeed, such as \`InvalidPhoneNumberException\`, are excluded so they go straight to the dead-letter topic. The total retry time stays inside the business deadline, because an SMS 30 minutes late is useless. Listeners are idempotent, because retries repeat side effects. Retries and dead-letter counts are metrics, and someone watches the dead-letter topic.`,
    why: `This checks whether you know the trade-off between ordering and throughput in retries. A 3 says "retry three times, then send it to a DLQ". A 4 explains that blocking retries stall the partition and risk eviction, that retry topics keep it moving but reorder, excludes non-retryable errors, and treats the dead-letter topic as an operational queue. The trap is \`Thread.sleep\` retries inside the listener. See [lesson 10.4](#/learn/m10/l10-4).`,
    followUps: [
      {
        q: 'How do you replay records from the dead-letter topic?',
        a: `Fix the cause first, then republish the records to the main topic with their original keys, using a small tool or a dedicated consumer that reads the dead-letter topic from a known offset. Because consumers are idempotent, replaying a record that partly succeeded earlier is safe. Record who replayed what and when.`,
      },
      {
        q: 'Why should the dead-letter topic keep records longer than the main topic?',
        a: `Because it is where incidents are investigated and repaired, often days later. If its retention is shorter, the evidence and the data needed for a replay disappear before anyone fixes the cause. An alert on every new dead-letter record makes sure someone looks while the records are still there.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'Retry and dead-letter strategies come up in event-driven design discussions, usually after the Kafka basics',
    modules: ['m10'],
  },
  {
    id: 'iq-micro-11',
    cat: 'micro',
    q: 'What is the dual-write problem, and how does the outbox solve it?',
    answer: `A dual write is one business operation that updates two systems with no shared transaction, such as an order row in PostgreSQL and an \`OrderPlaced\` record in Kafka. Every ordering fails somewhere. Send inside the transaction and then roll back, and consumers act on a ghost: in the course run, inventory reserved stock for an order that never existed. Commit and then crash before the send, and the event is lost. Retry a send whose acknowledgement was lost, and you get a duplicate. XA cannot help: Kafka does not take part.

The transactional outbox writes the event into an \`outbox\` table in the same local transaction as the order, with an \`event_id\`, the order ID as \`aggregate_id\`, and a \`jsonb\` payload. If the order rolls back, so does the event; if it commits, the event is durable until a relay publishes it. A polling relay runs \`select ... where published_at is null order by id limit 100 for update skip locked\`, sends each row keyed by the order ID, waits for the broker's acknowledgement, then marks the row and commits, so a crash causes a resend, never a loss. Debezium's change data capture reads the write-ahead log instead: lower latency, but Kafka Connect to run and replication-slot lag to watch.

The outbox turns "maybe lost" into "maybe duplicated", so consumers still deduplicate by \`event_id\`. One active relay keeps per-order sequence, and an alert on the age of the oldest unpublished row catches a stuck relay.`,
    why: `A core pattern question. A 3 describes "save to a table, publish later". A 4 walks through all three failure orderings, explains why XA is no answer, insists on acknowledgement before marking, compares polling with CDC, keeps per-key order, and makes consumers deduplicate. The trap is \`@TransactionalEventListener(phase = AFTER_COMMIT)\` sending to Kafka, which removes ghosts but still loses events on a crash. See [lesson 11.5](#/learn/m11/l11-5).`,
    followUps: [
      {
        q: 'Does Spring Modulith\'s event externalisation count as an outbox?',
        a: `Mostly. The event publication registry writes a row in the business transaction, and a failed send stays resubmittable, so events are not lost. Its reference documentation notes that the listener-based mode lacks features of a dedicated outbox, and order is not guaranteed under concurrent resubmission; Modulith 2.1 added an outbox mode backed by Namastack Outbox or JobRunr.`,
      },
      {
        q: 'How does a trace survive the relay?',
        a: `The relay publishes later, on another thread, so the request's trace context is gone by then. Store the \`traceparent\` in the outbox row when it is written and send it as a record header, so the consumer's span joins the original request's trace instead of starting a new one.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'The outbox and dual writes are a frequent event-driven design question for experienced back-end roles',
    modules: ['m11'],
    mustInclude: 25,
  },
  {
    id: 'iq-micro-12',
    cat: 'micro',
    q: 'Ananya\'s app retries after a timeout, the gateway retries, and Kafka redelivers. How do you make sure one tap on Pay charges her once?',
    answer: `I give each logical operation one identity at the point where the intent is created, and carry it through every hop that has a side effect.

When Ananya taps Pay, one \`Idempotency-Key\` is minted and stored with the order, so every retry, even after an app restart, sends the same key. Intermediate layers never mint new identities, and the gateway does not retry \`POST\`s on its own. \`order-service\` reuses that key for its own retry of the payment call. \`payment-service\` claims the key in a committed insert before any work, answers repeats with the stored response, 409 while the first attempt is running, or 422 for a different request, and forwards the key to PaySetu as PaySetu's own idempotency key, so even its own retry cannot charge twice.

The asynchronous hops get the same treatment with their own identities. Each event carries an \`event_id\` minted in the outbox, and consumers deduplicate it in an inbox in the same transaction as their effect. Saga commands and compensations use keys derived from the order and the step, so a retried refund for \`RR-PNQ-2027-000123\` cannot pay out twice.

Keys outlive the retries that use them: 24 hours for HTTP keys, longer than any replay window for event IDs. Behind all of it sit safety nets, because a timeout means "unknown" and only the provider knows what happened: a unique constraint allowing one captured payment per order, an alert on more than one payment per order, and a daily reconciliation with PaySetu.`,
    why: `Different from "make \`POST /payments\` idempotent": the interviewer tests whether you see the whole chain. A 3 adds a key to the payment API. A 4 decides where the key is born, stops intermediate layers from minting identities or retrying blindly, propagates the key to the provider, covers events and compensations, and adds constraints and reconciliation. The trap is a fresh key per attempt, which makes every retry a new payment. See [lesson 11.5](#/learn/m11/l11-5).`,
    followUps: [
      {
        q: 'Should the gateway retry failed requests?',
        a: `Only idempotent ones, such as \`GET\`s, and only when the failure happened before the request reached a backend, like a refused connection. A gateway retry of a \`POST\` repeats the whole chain, including stock reservations, and the gateway cannot tell which hop failed. The one retry layer for payments belongs in \`payment-service\`, next to PaySetu.`,
      },
      {
        q: 'What if PaySetu times out on the first attempt?',
        a: `The outcome is unknown, so the key stays \`IN_PROGRESS\` and nothing is resent under a new key. A retry with the same key, or a reconciliation job that asks PaySetu for the charge made with that key, settles it. Meanwhile the saga waits in \`PAYMENT_PENDING\` with a deadline instead of guessing.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Often',
    freqNote: 'Duplicate payments after retries are a common scenario in fintech and e-commerce design rounds',
    modules: ['m11', 'm10'],
  },
  {
    id: 'iq-micro-13',
    cat: 'micro',
    q: 'Design compensations for an order saga. Choreography or orchestration?',
    answer: `I order the steps around a pivot. Reserving stock is compensatable, and its undo is a release. Capturing the payment through PaySetu is the pivot, after which the saga only moves forward. Confirming the order and sending the SMS are retriable and must eventually succeed, so anything that cannot be undone, such as an SMS saying "confirmed", comes after the pivot.

A decline, or a deadline passing before capture, releases the stock and cancels the order. A capture after we gave up moves the saga from \`CANCELLED\` to \`REFUNDED\` and refunds. A compensation is a business action, not a rollback: a refund is a second money movement. So each one is idempotent (release acts only on a reservation still \`RESERVED\`; the refund carries PaySetu's idempotency key) and is retried until it succeeds, paging a human after repeated failures.

I would orchestrate this saga. \`order-service\` keeps one saga row per order with its state and deadline, and every transition is a conditional update, \`update saga set state = ? where order_id = ? and state = ?\`, so duplicate or stale replies move nothing and two orchestrator instances cannot both act. Commands and replies travel through the outbox, and a sweeper finds sagas past their deadline, asks PaySetu for the truth, then completes or compensates. Choreography suits two or three independent reactions to one event; with deadlines and ordered compensations it scatters the flow and leaves "PaySetu never answered" without an owner.`,
    why: `This tests distributed-transaction design end to end. A 3 lists "release stock, refund payment" and describes the two styles. A 4 classifies steps around a pivot, makes compensations idempotent and retried, handles deadlines and late replies, makes transitions conditional, and chooses orchestration for a flow with timeouts. The trap is proposing XA or two-phase commit across the services. See [lesson 11.6](#/learn/m11/l11-6).`,
    followUps: [
      {
        q: 'Why not two-phase commit?',
        a: `Prepared participants hold their locks until the coordinator decides, so a crashed coordinator leaves an in-doubt transaction blocking other orders; the course's PostgreSQL run blocked the next order for the same SKU until an operator committed it by hand. Every participant must also be up at once, Kafka and PaySetu cannot take part, and PostgreSQL ships with \`max_prepared_transactions = 0\`.`,
      },
      {
        q: 'When would you bring in Temporal or Camunda?',
        a: `When there are many long-running flows, timers measured in days, human approval steps, or running workflows that must survive new code versions. Temporal turns the saga table, deadlines and sweeper into workflow code with durable timers and signals. The cost is another critical cluster to operate, which one place-order saga does not justify.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Often',
    freqNote: 'The saga pattern and choreography versus orchestration are staples of microservices question banks; designing compensations is the senior version',
    modules: ['m11'],
    mustInclude: 26,
  },
  {
    id: 'iq-micro-14',
    cat: 'micro',
    q: 'Modular monolith or microservices for a team of eight?',
    answer: `A modular monolith, with a stated trigger for each extraction. Eight engineers make one team, and microservices charge per service: a pipeline, an image, dashboards, alerts, an on-call rotation, contract tests, tracing across every hop, and no local transactions, so consistency moves into outboxes, sagas and idempotent consumers. Those costs arrive on day one. The benefits (independent deploys, independent scaling, team autonomy) grow with the number of teams.

A modular monolith keeps one deployable and ACID transactions inside it, while making the boundaries real. Modules follow bounded contexts (catalogue, inventory, order, payment, notification), each owns its schema, and they talk through a small API package or events. Spring Modulith's \`ApplicationModules.verify()\` runs as a unit test and rejects cycles, references to another module's internal types, and dependencies a module did not declare. \`@ApplicationModuleTest\` starts one module alone, and events through the publication registry make a later move to Kafka mostly a configuration change.

Extraction needs a concrete reason. Payment would go first: PaySetu's SDK needs its own audit before every upgrade, its release cadence differs, and isolating it limits the damage a slow UPI switch can do. Catalogue might follow if IPL-final read traffic needs separate scaling. Each extraction follows the strangler fig: the gateway routes one capability to the new service, its data moves, and the old path is deleted. Conway's law says boundaries end up mirroring how teams communicate, so I would revisit the design when the team splits.`,
    why: `This checks judgement and cost awareness. A 3 lists the pros and cons of microservices. A 4 counts the per-service costs against one team, makes module boundaries enforceable with \`verify()\` and per-module schemas, and names concrete extraction triggers and a migration path. The trap is choosing microservices because large companies use them, or a monolith whose boundaries are enforced only by code review. See [lesson 11.1](#/learn/m11/l11-1).`,
    followUps: [
      {
        q: 'What is a distributed monolith?',
        a: `Services that deploy separately but cannot change separately: they share tables, call each other synchronously in long chains, or must release together. You pay every cost of distribution and keep the coupling of a monolith. Shared schemas are the usual cause, which is why each service owns its data.`,
      },
      {
        q: 'Which signals tell you it is time to extract a module?',
        a: `Concrete ones: a module needs a different scaling profile, release cadence or compliance process, another team takes it over, or a risky dependency needs isolating. Vague ones, such as "the code base is big", are better answered by enforcing module boundaries first.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Monolith versus microservices is a standard architecture question; reasoning from team size and operating cost is what senior rounds probe',
    modules: ['m11'],
    mustInclude: 28,
  },
  {
    id: 'iq-micro-15',
    cat: 'micro',
    q: 'Why does each microservice own its database, and what do you do when another service needs that data?',
    answer: `So that each service can change its schema, scale its storage and be reasoned about without coordinating with anyone. If \`order-service\` and delivery read the same tables, every migration needs both teams on the same day, and a slow query in one hurts the other: a distributed monolith.

Ownership means nobody else reads or writes the tables; others use the owner's API or its events. The pragmatic minimum is one PostgreSQL cluster with one schema and one database user per service, granted rights on its own schema only. Separate clusters come when load, maintenance windows or blast radius demand them.

When another service needs the data, there are three answers. It asks the owner's API when it needs the latest value, such as live stock during checkout. It keeps a local read model built from the owner's events when it reads the data often and tolerates slight staleness: delivery keeps the store and slot of each order from \`OrderPlaced\`. And reporting streams events, or change data capture, into a warehouse instead of querying production tables.

The costs are real: duplicated data, eventual consistency, no joins across services, and invariants that span services need sagas. Bounded contexts make it manageable, because each service keeps only its own view: "order" means lines and totals to \`order-service\`, but a drop-off with a slot to delivery.`,
    why: `A common question that checks whether you know why the rule exists and how to live with it. A 3 says "loose coupling". A 4 explains the schema-coupling failure, offers the pragmatic shared-cluster set-up, and chooses between API calls, local read models and a warehouse by freshness needs. The trap is a "temporary" read-only grant on another service's tables for one report. See [lesson 11.1](#/learn/m11/l11-1).`,
    followUps: [
      {
        q: 'How do you run a report that joins orders and payments?',
        a: `Not with a join across production databases. Both services publish events, or change data capture streams their tables, into a reporting store or warehouse, and the join runs on those copies. The report is a little behind, which finance usually accepts, and both services stay free to change their schemas.`,
      },
      {
        q: 'Can two services share one PostgreSQL server?',
        a: `Yes, if they do not share tables: separate schemas, separate users with rights on their own schema only, and connection limits per user so one service cannot exhaust the server. It is a cost and operations decision; split the clusters when load, maintenance windows or blast radius start to differ.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Database per service is a standard item in microservices question banks',
    modules: ['m11'],
  },
  {
    id: 'iq-micro-16',
    cat: 'micro',
    q: 'In a Spring Modulith application, what happens to an event if its listener fails?',
    answer: `With an event publication registry starter such as \`spring-modulith-starter-jdbc\`, nothing is lost: the failure is recorded and the event can be resubmitted.

When the order module publishes \`OrderPlaced\` inside its transaction, the registry inserts one \`event_publication\` row per transactional listener, in that same transaction, with the event serialised as JSON. \`@ApplicationModuleListener\`, which combines \`@Async\`, \`@Transactional(propagation = REQUIRES_NEW)\` and \`@TransactionalEventListener\`, runs each listener after the commit in its own transaction. A row moves from \`PUBLISHED\` to \`PROCESSING\`, then to \`COMPLETED\` or \`FAILED\`; resubmitted rows become \`RESUBMITTED\`, and since 2.2 a hopeless one can become \`ABANDONED\`. By default the completion is written inside the listener's transaction, so the work and its completion commit together, and if the business transaction rolls back, the rows roll back with it.

Compare the alternatives. A plain \`@EventListener\` runs in the publisher's transaction, so a failing SMS rolls back the order. \`@TransactionalEventListener\` with \`@Async\` but no registry loses the event if the JVM dies after the commit.

Nothing resubmits by itself, so operations matter. A scheduled job calls \`FailedEventPublications.resubmit(...)\` with a minimum age; the staleness monitor turns crashed work into failures; \`abandon-after-attempts\` ends hopeless retries with an alert; completed rows are purged. Every listener gets an explicit \`id\` and must be idempotent, because resubmission repeats it. At Rasoi Rush, Ananya's SMS failed while the gateway was down and completed on attempt 2.`,
    why: `This checks whether you understand transactional events beyond the annotation. A 3 says "use \`@TransactionalEventListener\`". A 4 compares the three listener styles, explains the registry rows written in the business transaction, the statuses, resubmission and abandonment, and why listeners must be idempotent. The trap is assuming \`@ApplicationModuleListener\` is durable without a registry starter on the classpath. See [lesson 11.2](#/learn/m11/l11-2).`,
    followUps: [
      {
        q: 'Why give each listener an explicit `id`?',
        a: `The registry stores the listener's identifier with every publication. The default is derived from the method signature, so renaming or moving the method orphans its incomplete rows: they no longer match any listener and are never completed. An explicit identifier such as \`notification.sms\` survives refactoring.`,
      },
      {
        q: 'Should you switch on `republish-outstanding-events-on-restart`?',
        a: `Not with several instances. A restarting instance would resend publications that other instances are still processing. Use the staleness monitor to mark stuck work as failed, and a scheduled resubmission with a minimum age, so each failure is retried once and on purpose.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Rarely',
    freqNote: 'Spring Modulith is asked mainly where teams already use it; transactional events and their failure modes are the broader topic',
    modules: ['m11'],
  },
  {
    id: 'iq-micro-17',
    cat: 'micro',
    q: 'How do you change an event\'s schema without breaking its consumers?',
    answer: `I evolve events additively and publish breaking changes as new event types. Events outlive the code that wrote them, through retention, replays and dead-letter records, so consumers must read both old and new shapes.

Safe changes add optional fields, and consumers ignore what they do not know. Boot's Jackson 3 mapper does not fail on unknown properties by default; in the course run a delivery consumer that knew only version 1 read a version 2 event without error. Breaking changes rename or remove a field, change its type or unit (rupees to paise), or change its meaning, such as what \`PENDING\` stands for. Those become a new type or topic, \`OrderPlacedV3\` or \`order-events-v3\`, published alongside the old one until every consumer has moved, with a metric showing who still reads which version. The old one stops only when no consumer and no replay needs it.

Each event carries a version field or header, and consumers never deserialise by the producer's class name: the producer sets \`spring.json.add.type.headers=false\`, and each consumer maps to its own type. Pact message contracts or a schema registry with compatibility checks catch an accidental break in CI. When a new event type appears, consumers are deployed before producers.

So when finance asked for \`total\` in paise, version 2 added \`amountPaise\` next to the rupee \`total\`, and removing \`total\` was left to a later, separate type.`,
    why: `This checks whether you treat events as public contracts. A 3 says "use versioning". A 4 distinguishes additive from breaking changes, runs old and new types in parallel with visible migration, stops type headers from coupling consumers to producer classes, and guards with contracts or a registry. The trap is renaming a field in place because "all the consumers are ours". See [lesson 11.2](#/learn/m11/l11-2).`,
    followUps: [
      {
        q: 'Backward or forward compatibility: which one matters?',
        a: `Both, in different situations. New consumers reading old events, during a replay or from retained records, need backward compatibility; old consumers reading new events, when the producer deploys first, need forward compatibility, which tolerant readers that ignore unknown fields provide. Additive optional fields satisfy both directions.`,
      },
      {
        q: 'Notification event or event-carried state transfer?',
        a: `State transfer when consumers need the data to act and should not depend on the producer's availability; it costs bigger payloads and a wider contract. A notification event carrying only an ID suits large or sensitive data that consumers fetch through a stable API, at the price of one call back per event.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Schema evolution appears in advanced microservices and Kafka question banks',
    modules: ['m11', 'm10'],
  },
  {
    id: 'iq-micro-18',
    cat: 'micro',
    q: 'What belongs in an API gateway, and how is a backend for frontend different?',
    answer: `A gateway owns cross-cutting work that every request needs before any service sees it: routing by path, host, method or header; filters that strip a prefix or add and remove headers; authentication and token relay; rate limits; CORS, TLS termination and request-size limits; access logs, metrics and the first span of each trace. It must not hold business rules, because once it knows how a price is computed, every pricing change needs a gateway release.

Rasoi Rush runs Spring Cloud Gateway Server WebMVC 5.1, with the \`spring-cloud-starter-gateway-server-webmvc\` starter (the old \`spring-cloud-starter-gateway\` stops at 4.3.5), and at least two replicas. Two details decide whether it works with replicas. Rate-limit buckets live in a shared store, Valkey, keyed by the JWT's \`sub\`; per-instance buckets would let three replicas allow three times the limit. And \`trusted-proxies\` names only the load balancer, otherwise any client can forge \`X-Forwarded-For\`. Outside callers also get a new trace rather than one they chose.

A backend for frontend is an edge shaped for one client type and owned by that client's team. The Android app's home screen needs catalogue highlights, the open order and loyalty points in one round trip, so its BFF calls three services and returns one response. For browsers, the BFF is also the OAuth client that keeps tokens server-side and hands out a session cookie. BFFs stay thin: aggregation and shaping, never business rules, and one per client type, not one per screen.`,
    why: `This checks where you draw responsibility lines at the edge. A 3 lists routing, authentication and rate limiting. A 4 adds what breaks with replicas (shared buckets, trusted proxies), keeps business logic out, and explains the BFF as client-specific aggregation and token handling owned by the client's team. The trap is a gateway that grows validation and pricing rules, or one BFF shared by every client. See [lesson 11.3](#/learn/m11/l11-3).`,
    followUps: [
      {
        q: 'Where should the rate-limit key come from?',
        a: `From the validated identity: the JWT's \`sub\` for customers and \`client_id\` for partners. A header the client sets can change on every request, and the source IP is often a mobile carrier's NAT shared by thousands of customers, or the load balancer's own address when \`trusted-proxies\` is wrong.`,
      },
      {
        q: 'Server WebMVC or Server WebFlux for the gateway?',
        a: `WebMVC if the team knows Spring MVC: with virtual threads a blocking proxy call parks only a cheap thread, and the configuration model is familiar. WebFlux remains the choice for very high connection counts or streaming. Both are Spring Cloud Gateway 5.1, with different starters and property prefixes.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'The API gateway is a standard microservices question-bank item; the backend for frontend is a common follow-up',
    modules: ['m11', 'm08'],
  },
  {
    id: 'iq-micro-19',
    cat: 'micro',
    q: 'Do you need Eureka when your services run on Kubernetes?',
    answer: `No. Kubernetes already provides discovery and load balancing, and a second registry is one more component that can disagree with the platform during deploys.

Every Kubernetes Service gets a stable DNS name, such as \`inventory-service.rasoi.svc.cluster.local\`, and a virtual IP. The platform balances connections across the pods that pass their readiness probe, and a failing pod drops out of the Service's endpoints without any client library. So \`order-service\`'s HTTP service group points at \`http://inventory-service:8082\` from configuration, and that is the whole of discovery.

Eureka, from Spring Cloud Netflix, is a registry: instances register and send heartbeats, clients cache the list, and Spring Cloud LoadBalancer resolves \`lb://inventory-service\` on the client side. It still makes sense on virtual machines or mixed estates without a platform registry, where Consul is another option.

The real discovery problems on Kubernetes are elsewhere. Readiness probes must be honest: a pod is ready when it can serve, not because every downstream is healthy, or one slow dependency empties every Service at once. Graceful shutdown must let in-flight requests finish while endpoints update. And Services balance connections, not requests, so clients with long-lived HTTP/2 connections can keep most traffic on old pods after a scale-up.`,
    why: `This checks whether you know what the platform already gives you. A 3 describes how Eureka works. A 4 explains Kubernetes Services, DNS and readiness, keeps Eureka for platforms without a registry, and knows the actual discovery problems on Kubernetes: probes, shutdown and connection-level balancing. The trap is running Eureka next to Kubernetes Services, with two registries that disagree during deploys. See [lesson 11.3](#/learn/m11/l11-3).`,
    followUps: [
      {
        q: 'What should a readiness probe check?',
        a: `Whether this pod can serve traffic now: started, warmed up, and its own database pool usable. Not every downstream: if inventory is slow and every \`order-service\` pod reports not ready, the Service has no endpoints and checkout fails completely instead of degrading. Liveness should be narrower still, only "the process is stuck".`,
      },
      {
        q: 'Why can new pods get little traffic after a scale-up?',
        a: `Kubernetes Services balance connections, not requests. Clients that keep long-lived connections, especially HTTP/2 ones that multiplex many requests, stay on the pods they connected to first. Limiting connection lifetime on the client, or a layer-7 proxy or service mesh that balances per request, spreads the load again.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Service discovery with Eureka is a classic microservices question; the Kubernetes angle comes up for cloud-native roles',
    modules: ['m11'],
  },
  {
    id: 'iq-micro-20',
    cat: 'micro',
    q: 'Spring Cloud Config Server or Kubernetes ConfigMaps: how do you manage configuration across services?',
    answer: `On Kubernetes I use ConfigMaps for non-secret values and Secrets or Vault for credentials, mounted as files and read with Boot's config tree support: \`spring.config.import=optional:configtree:/etc/rasoi/\`. A change is a commit to the deployment repository followed by a rolling restart. That is slower than a live refresh, but every change is reviewed, audited and easy to roll back, and every pod runs a known configuration.

Config Server, from Spring Cloud Config 5.1.1, serves configuration from Git, Vault or a database to clients that import \`configserver:http://config:8888\`. It pays off when services run on several platforms, such as virtual machines and Kubernetes together, when Git history is the audit trail you want, or when you need live refresh through \`/actuator/refresh\`. Its costs are another highly available server on the start-up path, and refreshed \`@RefreshScope\` beans behaving differently from the rest.

Whatever the source, the same rules apply. Configuration stays out of the jar, so one artefact runs in every environment. Secrets never enter Git. Typed \`@ConfigurationProperties\` with validation make a bad value fail start-up instead of the first request. Environments differ only where they must: URLs, timeouts, pool sizes. Feature flags that change daily get their own tool.

At Rasoi Rush, the inventory base URL and its 250 ms read timeout live in a ConfigMap, and the PaySetu signing secret lives in a Secret mounted as a file.`,
    why: `This checks whether you choose configuration tooling by operational need. A 3 describes Config Server's Git backend. A 4 compares it with ConfigMaps and Secrets, weighs live refresh against auditable restarts, validates configuration at start-up, and keeps secrets separate. The trap is live-refreshing everything with \`@RefreshScope\`, after which nobody knows which configuration a pod is actually running. See [lesson 11.3](#/learn/m11/l11-3).`,
    followUps: [
      {
        q: 'How do you change a log level in production without a restart?',
        a: `Through the Actuator \`loggers\` endpoint, exposed only on the management port behind the operator role, which changes a level at run time for that pod. Record the change and revert it, because TRACE logging can expose sensitive data and fill disks; a lasting change goes through configuration and a rollout.`,
      },
      {
        q: 'Why validate configuration properties at start-up?',
        a: `A typo in a timeout or a missing base URL should stop the pod from becoming ready, not fail the first customer request at 8 p.m. \`@ConfigurationProperties\` records with \`@Validated\` and constraints such as \`@NotNull\` make Boot refuse to start, with a message naming the property.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'Centralised configuration with Config Server is a common item in microservices question banks',
    modules: ['m11', 'm03'],
  },
  {
    id: 'iq-micro-21',
    cat: 'micro',
    q: 'How do you trace one request across five services and Kafka?',
    answer: `With W3C Trace Context end to end, one instrumentation stack per JVM, and a check at every hop where context usually gets lost.

Each Boot 4 service uses \`spring-boot-starter-opentelemetry\`: Micrometer Tracing with the OpenTelemetry bridge, exporting OTLP to a Collector. The gateway starts the trace and ignores whatever \`traceparent\` an outside caller sends. Each service continues the trace from the incoming \`traceparent\` header (\`00-<trace-id>-<parent-span-id>-<flags>\`) in a SERVER span, and clients built from Boot's \`RestClient.Builder\` or HTTP service groups add the header to outgoing calls.

Context is lost in five familiar places. Clients built with \`RestClient.create(url)\` carry no observation registry. Kafka observations are off by default, so I set \`spring.kafka.template.observation-enabled\` and \`spring.kafka.listener.observation-enabled\`; then \`traceparent\` travels as a record header and the listener continues the trace in a CONSUMER span. \`@Async\` work keeps context only with \`spring.task.execution.propagate-context=true\`. The outbox relay publishes later on another thread, so the outbox row stores the \`traceparent\`. And PaySetu's webhook arrives as a new request, which I connect to the payment's trace with a span link or the order ID.

Every log line carries \`[traceId-spanId]\`, and problem-detail error responses include the trace ID so support can quote it. Business context, such as the order ID, goes on spans as a high-cardinality value, never as a metric tag. Head sampling stays parent-based, and the Collector tail-samples to keep every error and every slow checkout.`,
    why: `The interviewer wants propagation mechanics and failure points, not a list of tools. A 3 says "Zipkin or Jaeger with a trace ID". A 4 explains \`traceparent\`, which clients propagate automatically, the Kafka and thread-hop gaps, the outbox relay and webhook cases, and how logs and traces join. The trap is assuming Kafka or \`@Async\` propagate context by default. See [lesson 11.7](#/learn/m11/l11-7).`,
    followUps: [
      {
        q: 'A trace shows a 1.2-second gap with no spans between two services. Where do you look?',
        a: `A gap is time nobody instrumented: waiting for a pooled connection in the client, queueing in Tomcat or a bulkhead, DNS or TLS set-up, or a thread hop that started a separate trace. Compare the caller's CLIENT span with the callee's SERVER span to see which side owns the time, check client pool metrics, and add an observation around the suspect section.`,
      },
      {
        q: 'What must never go into span attributes or baggage?',
        a: `Personal and secret data: phone numbers, UPI IDs, OTPs and tokens. Spans and baggage reach every downstream service and the tracing store, often with weaker access control than the database, and W3C forbids personal data in \`traceparent\`. Use identifiers such as the order number for business context, and treat baggage as visible to everyone downstream.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Distributed tracing is a common microservices question; propagation through Kafka is the usual depth check',
    modules: ['m11', 'm10'],
    mustInclude: 27,
  },
  {
    id: 'iq-micro-22',
    cat: 'micro',
    q: 'Your traces never contain the slow checkouts you get paged for. Why, and how do you change the sampling?',
    answer: `Because head sampling decided before anyone knew the request would be slow. Boot samples 10% of traces by default (\`management.tracing.sampling.probability=0.1\`) with a parent-based ratio sampler: the root decides by the trace ID, and every later hop follows the sampled flag in \`traceparent\`. So nine slow checkouts in ten were never exported, although their trace IDs still appear in every log line.

The fix is to move the decision to where the outcome is known. With tail sampling in the OpenTelemetry Collector, services export far more spans, and the Collector waits until a trace is complete before choosing: every trace with an error, every trace above a latency threshold, such as checkout over 300 ms, and a small share of the rest. It has requirements. All spans of one trace must reach the same Collector instance, so a first tier routes by trace ID. The Collector needs memory to buffer traces. And the extra export costs network and Collector capacity, so I size the head-sampling rate to what the pipeline can carry.

Two more pieces help. Exemplars (\`management.tracing.exemplars.include=sampled-traces\`) link a slow bucket of a latency histogram to an example trace. And the pipeline itself needs watching: a full \`BatchSpanProcessor\` queue, 2,048 spans by default, drops spans without any error in the application, so I alert on the Collector's refused and dropped counts. At the public edge, the gateway never honours a caller's sampled flag, or anyone could force full tracing.`,
    why: `A senior observability question. A 3 says "raise the sampling rate". A 4 explains parent-based head sampling and why it misses rare slow requests, moves the decision into the Collector with tail sampling and states its requirements and costs, and watches the span pipeline for silent drops. The trap is 100% sampling everywhere without a storage budget, or trusting a sampled flag from the internet. See [lesson 11.7](#/learn/m11/l11-7).`,
    followUps: [
      {
        q: 'Why must all spans of one trace reach the same Collector instance?',
        a: `A tail-sampling decision needs the whole trace: whether any span failed and how long the root took. If one trace's spans are spread over three Collector replicas, each sees a fragment and decides differently. A first tier that routes spans by trace ID, such as the load-balancing exporter, sends a whole trace to one sampling instance.`,
      },
      {
        q: 'Are unsampled requests invisible?',
        a: `Not entirely. A trace ID is still created and propagated for every request, so it appears in every log line across all services, and you can search logs by it. You lose the span timings, which is why metrics and logs carry everyday monitoring and traces serve the deep dives.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Rarely',
    freqNote: 'Sampling strategy is asked mainly in observability-focused or senior rounds',
    modules: ['m11', 'm12'],
  },
];

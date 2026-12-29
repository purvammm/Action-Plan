// Lab page for module 10 (portfolio project P3). The lab folder's README.md carries the same content;
// both are generated from one source, so they agree.
export default {
  labs: [
    {
      id: 'lab-m10-order-events',
      title: 'HTTP interface client and Kafka',
      after: 'l10-4',
      minutes: 60,
      dir: 'labs/m10-order-events',
      project: 'P3',
      goal: `Two things went wrong at Rasoi Rush in the same month. On the Saturday the Gachibowli store opened, inventory-service slowed to 30 seconds and order-service, which had no timeouts, stopped every checkout ([lesson 10.1](#/learn/m10/l10-1)). A week later notification-service was redeployed during the evening rush: some customers got no SMS for their order, some got two, and one malformed record from a faulty order-service build stopped the SMS queue until someone restarted it by hand.

In this lab you fix both sides of the pipeline. order-service (Spring Boot 4.2.1 on Java 25) reserves stock through an HTTP interface client in an \`inventory\` group with explicit timeouts and error mapping, then publishes \`OrderPlaced\` to \`order-events\` with the order ID as key and waits for the broker's acknowledgement. notification-service consumes \`order-events\` with at-least-once delivery, retries with back-off, parks what cannot be processed on \`order-events-dlt\`, and sends one SMS per event however often Kafka delivers it.

Then you prove it with an outage drill. It starts both services from their jars as two processes, sends four orders a second, crashes notification-service at the worst moment, keeps it down for two minutes while orders keep coming, resends five events and publishes one poison message. When notification-service returns, every order must have exactly one SMS and the poison message must be on the dead-letter topic with its original headers.

The starter has both services, every test and the drill. You write about 60 lines in six marked places; the rest of the hour goes on running the drill and reading its numbers.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. The commands are the same on all three.

\`\`\`terminal
$ cd labs/m10-order-events
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project: a Maven build with three modules and its own \`./mvnw\`; the gaps are marked \`// STEP 2\` to \`// STEP 6\` |
| \`starter/order-service/\` | \`POST /orders\`: reserves stock in inventory-service over HTTP, publishes \`OrderPlaced\` |
| \`starter/notification-service/\` | the \`@KafkaListener\` on \`order-events\` that writes one row to \`sms_log\` per SMS |
| \`starter/outage-drill/\` | \`OutageDrillIT\`, the drill; Failsafe runs it in \`./mvnw verify\`, so \`./mvnw test\` skips it |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | Kafka 4.4 (profile \`kafka\`) and PostgreSQL 19 with the \`rasoi\` database (profile \`db\`) |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

order-service keeps no table in this lab; module 11 adds one, and with it the dual-write problem. notification-service keeps two tables in PostgreSQL (Flyway migration \`V1__create_sms_log_and_processed_event.sql\`): \`sms_log\`, one row per SMS handed to the provider, and \`processed_event\` for step 6. In the tests, WireMock (\`wiremock-spring-boot\` 4.4.5) stands in for inventory-service and \`ScriptedSmsGateway\` for the SMS provider. The drill uses a WireMock server as inventory-service too.

The tests need Kafka and PostgreSQL. \`./verify.sh\` starts \`compose.yaml\` and runs everything with \`RR_EXTERNAL_SERVICES=true\`, which makes the Testcontainers configurations back off. Do the same when you run tests yourself; otherwise every test JVM starts its own containers:

\`\`\`terminal
$ docker compose --profile db --profile kafka up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_KAFKA_BOOTSTRAP_SERVERS=localhost:9092 SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/rasoi
\`\`\``,
      steps: [
        {
          title: 'Run the drill against the starter, and see how it forces each failure',
          body: `Run the checks against the untouched starter. The first run downloads Maven 3.10.3, the dependencies and two images; after that a run takes about four minutes, two of them the outage.

\`\`\`terminal
$ ./verify.sh
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:60943, PostgreSQL port 43707
[FAIL] ./mvnw verify: 15 tests, 15 failed, 0 skipped (275 s); first problems:
        InventoryClientTest.isAnHttpInterfaceProxyInTheInventoryGroup:40 [InventoryClient beans] Expecting actual: ["inventoryClient"] to contain exactly (and in same order): ["inventory#in.rasoirush.order.In
        InventoryClientTest.mapsInsufficientStockToOutOfStockException:70 Expecting actual throwable to be an instance of: in.rasoirush.order.OutOfStockException but was: org.springframework.web.client.HttpCl
        InventoryClientTest.mapsServerErrorsToInventoryUnavailable:79 Expecting actual throwable to be an instance of: in.rasoirush.order.InventoryUnavailableException but was: org.springframework.web.client.
[FAIL] InventoryClient is not an HTTP interface proxy in group "inventory" yet (beans: inventoryClient; step 2)
[FAIL] error mapping: inventory's 409 became 500, its 503 became 500, a 1 s inventory got 201 after 1175 ms (expected 409, 503, 503; step 3)
[FAIL] OrderPlaced: record key null (expected the order ID); an unacknowledged send answered 201 (expected 503; step 4)
[FAIL] consumer errors: poison message not on order-events-dlt with its headers; SMS provider down 6 s -> 0 SMS after 10 attempts over 4549 ms; invalid phone not on the DLT within 10 s (step 5)
[FAIL] idempotent consumer: one event delivered 3 times -> 3 SMS (step 6)
[PASS] outage drill: notification-service halted after RR-HYD-2027-169020 (exit code 137) and stayed down 120 s; 480 orders placed meanwhile (p95 38 ms)
[FAIL] outage drill: 0 of 541 orders lost, 6 with 2 or more SMS (up to 2); 0 duplicate deliveries absorbed
[FAIL] poison message from the outage: on order-events-dlt: false, headers kept: false; consumer lag 0
FAIL
\`\`\`

Read the order-service lines first. A 1 s inventory answer was accepted after 1,175 ms, because \`RestClient.create\` sets no timeout; inventory's 409 and 503 leaked out as HTTP exceptions and became 500; and \`OrderPlaced\` went out without a key and without waiting, so an event the broker never acknowledged still produced a 201.

Then the consumer lines. Boot's default error handler, \`FixedBackOff(0, 9)\`, gave up on a 6 s SMS-provider outage after 10 attempts in 4.5 s and skipped the record: an SMS lost. "No delay" did not mean instant here; each attempt waited about half a second while the container sought back and fetched the record again. The poison message and the invalid phone number were logged and skipped as well, so nothing reached the DLT.

Nothing was lost in the drill, because the starter's listener commits offsets only after it returns: at-least-once delivery works by default. Six orders got two SMS each. Open \`starter/outage-drill/src/test/java/in/rasoirush/drill/OutageDrillIT.java\` to see why; nothing in it is left to chance:

1. It starts order-service and notification-service from their jars with \`java -jar\`, as two processes, and a WireMock server as inventory-service.
2. It places one order every 250 ms through \`POST /orders\` and keeps doing so for the whole drill.
3. notification-service runs with \`rr.drill.crash-after-order\` set to the 20th order. \`CrashSwitch\` calls \`Runtime.halt(137)\` right after that order's SMS has committed and before the container commits the offset: a crash at the worst moment, like \`kill -9\`, with no shutdown hooks.
4. During the 120-second outage it resends five records that are already on \`order-events\` as exact copies, as order-service does when an acknowledgement is lost, and publishes one record of truncated JSON with the headers \`event-type\` and \`producer\`.
5. It starts notification-service again, waits until consumer lag is 0, and counts SMS rows per order in PostgreSQL. The redelivered 20th order and the five copies are the six double SMS above.

The numbers land in \`starter/outage-drill/target/lab-report/outage-drill.csv\`, and each service's log in \`starter/outage-drill/target/drill/\`.`,
        },
        {
          title: 'Declare InventoryClient as an HTTP interface in a group',
          body: `Open \`starter/order-service/src/main/java/in/rasoirush/order/InventoryClient.java\` (\`// STEP 2\`). Replace the class with an interface that Spring implements ([lesson 10.2](#/learn/m10/l10-2)):

\`\`\`java title="InventoryClient.java"
@HttpExchange(accept = "application/json", contentType = "application/json")
public interface InventoryClient {

    record ReservationRequest(String orderId, String store, String sku, int quantity) {}

    record Reservation(String reservationId, String orderId, int quantity) {}

    @PostExchange("/reservations")
    ResponseEntity<Reservation> reserve(@RequestBody ReservationRequest request,
            @RequestHeader("Idempotency-Key") String idempotencyKey);
}
\`\`\`

Register it in \`HttpClientsConfig\` with \`@ImportHttpServices(group = "inventory", types = InventoryClient.class)\` on the class. Then give the group its settings in \`order-service/src/main/resources/application.properties\`, where the \`// STEP 2\` comment is:

\`\`\`properties title="application.properties"
spring.http.serviceclient.inventory.connect-timeout=200ms
spring.http.serviceclient.inventory.read-timeout=250ms
spring.http.serviceclient.inventory.default-header.X-Caller=order-service
\`\`\`

Checkout has a 300 ms budget for this call ([lesson 11.4](#/learn/m11/l11-4) derives it), and Boot sets no timeout of its own. Every interface in the group shares one \`RestClient\`, built from Boot's builder, so it also gets the observation support that module 11 uses for tracing.

\`\`\`terminal
$ cd starter
$ ./mvnw -q test -pl order-service -Dtest=InventoryClientTest | grep '>>'
>> a 1 s inventory answer: ResourceAccessException after 253 ms
\`\`\`

The proxy gave up after the 250 ms read timeout, where the starter waited the full second. The two mapping tests of this class still fail until step 3. The class \`HttpClientsConfig\` also pins the HTTP library with a \`ClientHttpRequestFactoryBuilder\` bean; read its comment, it explains a test failure you would otherwise meet in step 4.`,
        },
        {
          title: 'Map inventory\'s errors at the boundary',
          body: `Still in \`HttpClientsConfig\`, find \`// STEP 3\` and add a \`RestClientHttpServiceGroupConfigurer\` bean. It receives the group's \`RestClient.Builder\`, so one rule covers every method of every interface in the group:

\`\`\`java title="HttpClientsConfig.java"
@Bean
RestClientHttpServiceGroupConfigurer inventoryErrors(JsonMapper json) {
    return groups -> groups.filterByName("inventory").forEachGroup((group, client, proxyFactory) -> client
            .defaultStatusHandler(status -> status.value() == 409, (request, response) -> {
                InventoryProblem problem = json.readValue(response.getBody(), InventoryProblem.class);
                throw new OutOfStockException(problem.detail(), problem.available());
            })
            .defaultStatusHandler(HttpStatusCode::is5xxServerError, (request, response) -> {
                throw new InventoryUnavailableException("inventory-service answered " + response.getStatusCode().value(),
                        response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
            }));
}
\`\`\`

A timeout has no status, so no status handler sees it. In \`OrderService.place()\`, at \`// STEP 3\`, wrap the \`reserve\` call in \`try\` and turn \`ResourceAccessException\` into \`InventoryUnavailableException("inventory-service did not answer: " + e.getMessage(), e)\`. \`ApiErrors\` already turns \`OutOfStockException\` into a 409 problem detail of type \`insufficient-stock\` and \`InventoryUnavailableException\` into a 503 with \`Retry-After\`. The rest of order-service never sees HTTP.`,
        },
        {
          title: 'Publish OrderPlaced with the order ID as key, and wait for the acknowledgement',
          body: `Open \`OrderEventPublisher.java\` (\`// STEP 4\`). The starter calls \`kafka.send(TOPIC, event)\`: no key, so the records of one order can land in different partitions and lose their order, and nobody looks at the returned future ([lesson 10.3](#/learn/m10/l10-3)). Replace the body of \`publish\`:

\`\`\`java title="OrderEventPublisher.java"
try {
    return kafka.send(TOPIC, event.orderId(), event).get(10, TimeUnit.SECONDS);
} catch (InterruptedException e) {
    Thread.currentThread().interrupt();
    throw new OrderEventsUnavailableException("interrupted while publishing " + event.orderId(), e);
} catch (ExecutionException | TimeoutException | KafkaException e) {
    throw new OrderEventsUnavailableException("Kafka did not acknowledge OrderPlaced for " + event.orderId(), e);
}
\`\`\`

\`KafkaException\` is \`org.springframework.kafka.KafkaException\`: when the producer cannot even fetch metadata within \`max.block.ms\`, \`KafkaTemplate\` fails at once instead of through the future. The producer settings in \`application.properties\` cap the wait at 3 s instead of the client's 120 s \`delivery.timeout.ms\`.

\`\`\`terminal
$ ./mvnw -q test -pl order-service | grep '>>'
>> a 1 s inventory answer: ResourceAccessException after 253 ms
>> OrderPlaced for RR-PNQ-2027-841372: key RR-PNQ-2027-841372, partition 1
>> POST /orders with a 1 s inventory: 503 after 261 ms
>> POST /orders whose OrderPlaced was never acknowledged: 503
\`\`\`

The last line comes from \`OrderEventsAckTest\`, which replaces \`KafkaTemplate\` with a \`@MockitoBean\` whose future fails after 300 ms, as a real one does when the broker never acknowledges. With the fire-and-forget starter the same test got 201.

> [!NOTE]
> The tests build their \`RestTestClient\` on the JDK \`HttpClient\` (\`TestHttp.java\`). WireMock brings Apache HttpClient 5 onto the test classpath, Boot and Spring would pick it, and its default retry strategy resends a request answered 503 with \`Retry-After\`, POSTs included: in a recorded run, one \`POST /orders\` was handled twice, 5.2 s apart.`,
        },
        {
          title: 'Retry with back-off and park what cannot succeed on the dead-letter topic',
          body: `Open \`starter/notification-service/src/main/java/in/rasoirush/notification/KafkaErrorHandlingConfig.java\` (\`// STEP 5\`). The topic \`order-events-dlt\` is already declared with 3 partitions, the same number as \`order-events\`, because the recoverer keeps each record's partition. Add the error handler bean; Boot puts it on its listener container factory ([lesson 10.4](#/learn/m10/l10-4)):

\`\`\`java title="KafkaErrorHandlingConfig.java"
@Bean
DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> kafkaTemplate,
        ProducerFactory<Object, Object> producerFactory) {
    Map<Class<?>, KafkaOperations<?, ?>> templates = new LinkedHashMap<>();
    templates.put(byte[].class, new KafkaTemplate<>(producerFactory,
            Map.of(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class)));
    templates.put(Object.class, kafkaTemplate);
    var recoverer = new DeadLetterPublishingRecoverer(templates);

    var backOff = new ExponentialBackOff(500L, 2.0);
    backOff.setMaxInterval(5_000L);
    backOff.setMaxElapsedTime(30_000L);

    var handler = new DefaultErrorHandler(recoverer, backOff);
    handler.addNotRetryableExceptions(InvalidPhoneNumberException.class);
    return handler;
}
\`\`\`

The \`byte[]\` template matters for the poison message: \`ErrorHandlingDeserializer\`, already configured in \`application.properties\`, hands the recoverer the raw bytes it could not read, and only a \`ByteArraySerializer\` writes them back unchanged. The back-off waits 0.5, 1, 2, 4 and then 5 s between attempts, for at most 30 s, far below \`max.poll.interval.ms\` (5 minutes). An invalid phone number cannot get better with time, so it goes to the DLT at once.

\`\`\`terminal
$ ./mvnw -q test -pl notification-service -Dtest='PoisonPillTest,ErrorHandlingTest' | grep '>>'
>> SMS provider down 6 s for RR-BLR-2027-893001: 5 attempts over 7542 ms, 1 SMS
>> invalid phone for RR-HYD-2027-893003: on order-events-dlt after 547 ms, cause InvalidPhoneNumberException
>> poison RR-PNQ-2027-893006: on order-events-dlt partition 0, original headers event-type=OrderPlaced producer=order-service 0.1.0-SNAPSHOT, kafka_dlt-exception-fqcn=org.springframework.kafka.support.serializer.DeserializationException
\`\`\`

The fifth attempt, 7.5 s after the first, found the provider back: one SMS, where Boot's default lost it. These retries block the partition while they wait; lesson 10.4 compares them with \`@RetryableTopic\`, which keeps the partition moving.`,
        },
        {
          title: 'Make the consumer idempotent',
          body: `Open \`NotificationService.java\` (\`// STEP 6\`). Kafka delivers at least once, so \`notifyCustomer\` must be safe to repeat. Before the phone check, record the event in the same transaction as the SMS:

\`\`\`java title="NotificationService.java"
int fresh = jdbc.sql("""
        insert into processed_event (consumer, event_id) values (:consumer, :eventId)
        on conflict do nothing""")
        .param("consumer", CONSUMER)
        .param("eventId", UUID.fromString(event.eventId()))
        .update();
if (fresh == 0) {
    log.info("duplicate event {} for {}, skipped", event.eventId(), event.orderId());
    return;
}
\`\`\`

The key is the event ID that order-service minted once, never the offset: a resent copy has a new offset and the same event ID. Because the insert and the \`sms_log\` row commit together, a crash before the commit leaves neither, and a crash after it, the drill's case, leaves both and a redelivery that the insert recognises. Keep the log line as written: the drill counts absorbed duplicates by it.

\`\`\`terminal
$ ./mvnw -q test -pl notification-service | grep 'delivered 3 times'
>> one event delivered 3 times for RR-PNQ-2027-893004: 1 SMS
\`\`\``,
        },
        {
          title: 'Run the outage drill at practice length',
          body: `The drill's outage is a Maven property, so you can practise with a short one. From \`starter/\`:

\`\`\`terminal
$ ./mvnw -q verify -Drr.drill.outage-seconds=20 | grep -E '>> (notification-service halted|resent [0-9]|orders_placed|orders_during|lost|doubled|duplicates_absorbed|catch_up|poison_on_dlt)'
>> notification-service halted after RR-HYD-2027-689020 with exit code 137; it stays down 20 s
>> resent 5 events already on order-events, published a poison message with key RR-PNQ-2027-689999
>> orders_placed = 202
>> orders_during_outage = 80
>> lost = 0
>> doubled = 0
>> duplicates_absorbed = 6
>> catch_up_seconds = 25.2
>> poison_on_dlt = true
\`\`\`

Six duplicate deliveries absorbed: the 20th order, which Kafka redelivered because its offset was never committed, and the five copies. The 25 s catch-up is not slowness. After a crash the dead consumer stays a group member until its \`session.timeout.ms\` (45 s) runs out, so a consumer that returns after 20 s waits for that before it gets its partitions. After the real 120 s outage, the backlog of about 480 orders cleared in 3 to 15 s in the recorded runs.

Look at what an operator sees on the dead-letter topic. This was recorded in the build sandbox with the Kafka 4.4.0 command-line tools; on your laptop, run the same tool inside the container:

\`\`\`terminal
$ docker compose exec kafka /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic order-events-dlt --from-beginning --property print.headers=true --property print.partition=true --timeout-ms 6000 | grep -a 'faulty build' | cut -c1-220
Partition:1	event-type:OrderPlaced,producer:order-service 0.1.1-SNAPSHOT (faulty build),kafka_dlt-exception-fqcn:org.springframework.kafka.support.serializer.DeserializationException,kafka_dlt-exception-cause-fqcn:org.sp
\`\`\`

The record kept its own headers and gained the \`kafka_dlt-*\` ones: what failed, where it came from (\`kafka_dlt-original-topic\`, \`-partition\`, \`-offset\`) and the stack trace. That is what a replay runbook works from.`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the checks against your starter. They always use the full 120-second outage:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\` and the last line \`PASS\`.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (shared, Linux x86_64, 8 cores) on 29 December 2026, with Kafka 4.4.0 and PostgreSQL 19.0 provided from outside. On your laptop the first line reads \`Kafka 4.4 and PostgreSQL 19 started with Docker Compose (Kafka localhost:9092, PostgreSQL port 5432)\`; the timings, order numbers and partitions differ from run to run. Record your own.

\`\`\`terminal
$ ./verify.sh solution
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:42687, PostgreSQL port 45819
[PASS] ./mvnw verify: 15 tests, 0 failed, 0 skipped, outage drill included (179 s)
[PASS] InventoryClient: HTTP interface proxy in group "inventory" (connect 200ms, read 250ms, X-Caller header); a 1 s inventory answer was cut off after 253 ms
[PASS] error mapping: 409 insufficient-stock -> 409 problem detail, 503 -> 503 with Retry-After: 5, a 1 s inventory -> 503 after 259 ms; no OrderPlaced for any of them
[PASS] OrderPlaced: on order-events with the order ID as key, sent before the 201; an unacknowledged send -> 503, not 201
[PASS] consumer errors: poison message on order-events-dlt with its bytes and headers (event-type=OrderPlaced producer=order-service 0.1.0-SNAPSHOT), the next record got its SMS; SMS provider down 6 s -> 5 attempts over 7543 ms, 1 SMS; invalid phone -> DLT after 541 ms
[PASS] idempotent consumer: one event delivered 3 times -> 1 SMS
[PASS] outage drill: notification-service halted after RR-HYD-2027-482020 (exit code 137) and stayed down 120 s; 480 orders placed meanwhile (p95 20 ms)
[PASS] nothing lost: 541 of 541 orders have exactly 1 SMS; 6 duplicate deliveries absorbed (crash redelivery: true, resent events: 5 of 5)
[PASS] poison message from the outage: on order-events-dlt (partition 0) with its original bytes and headers, DeserializationException; consumer lag 0, backlog cleared 3.1 s after the restart
PASS
\`\`\`

The same output is in \`expected-output.txt\`. While notification-service was down, order-service kept answering \`POST /orders\` in 20 ms at p95: the outage of a consumer is a lag problem, not an availability problem for the producer. In one earlier recorded run on the busy shared machine, 3 of 559 requests got no 201; the line then ends with \`3 not placed (no 201)\`, and \`refused_statuses\` in \`outage-drill.csv\` shows their status codes. An order without a 201 was never placed, so the drill does not expect an SMS for it.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded runs it printed the same lines as \`verify.sh\`.

The script starts \`compose.yaml\`, sets \`RR_EXTERNAL_SERVICES=true\`, \`SPRING_KAFKA_BOOTSTRAP_SERVERS\` and \`SPRING_DATASOURCE_URL\` for the build, runs \`./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Drr.drill.outage-seconds=120\`, so the drill runs even when a unit test fails, and always ends with \`docker compose down -v\`. If you provide Kafka and PostgreSQL yourself (CI, local installations), set \`RR_EXTERNAL_SERVICES=true\`, \`SPRING_KAFKA_BOOTSTRAP_SERVERS\` and \`RR_PG_PORT\`, with a database called \`rasoi\`; the script then leaves Docker alone.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | the build and all 15 tests: 10 in order-service, 4 in notification-service, the drill |
| \`InventoryClient\` | the bean is a JDK proxy named \`inventory#in.rasoirush.order.InventoryClient\`; requests carry \`Idempotency-Key\` and \`X-Caller\`; a 1 s answer hits the read timeout |
| \`error mapping\` | 409 becomes \`OutOfStockException\` and a 409 problem detail, 503 and timeouts become a 503 with \`Retry-After\`, and no \`OrderPlaced\` is published for them |
| \`OrderPlaced\` | the record on \`order-events\` has the order ID as key; an unacknowledged send gives 503 |
| \`consumer errors\` | \`PoisonPillTest\` and \`ErrorHandlingTest\`: the DLT keeps bytes and headers, back-off outlasts a 6 s provider outage, invalid data skips the retries |
| \`idempotent consumer\` | \`IdempotentConsumerTest\`: three deliveries of one event, one SMS |
| \`outage drill\` and \`nothing lost\` | exit code 137 after the 20th order, 120 s down, orders placed meanwhile; then every placed order has exactly one \`sms_log\` row |
| \`poison message from the outage\` | the drill's poison record is on \`order-events-dlt\` with its bytes and headers, and the group's lag is 0 |

The numbers come from \`target/lab-report/*.csv\` in each module, which the tests write, and from the Surefire and Failsafe reports.`,
      failures: [
        {
          symptom: '`No qualifying bean of type \'in.rasoirush.order.InventoryClient\'` when order-service starts',
          fix: `The interface exists, but nothing creates its proxy. Check that \`@ImportHttpServices(group = "inventory", types = InventoryClient.class)\` is on \`HttpClientsConfig\`, which is a \`@Configuration\` in the \`in.rasoirush.order\` package. If the group has another name than the one in \`spring.http.serviceclient.inventory.*\`, the proxy starts without a base URL and the first call fails with \`IllegalArgumentException: URI with undefined scheme\`.`,
        },
        {
          symptom: '`a 1 s inventory answer took 1012 ms` after step 2',
          fix: `The timeouts are not reaching the client. The property names must be exactly \`spring.http.serviceclient.inventory.connect-timeout\` and \`read-timeout\`, with the same group name as \`@ImportHttpServices\`; a typo is ignored without a warning. Also check that no class still calls \`RestClient.create(...)\`: that client is not built from Boot's builder, so no group setting applies to it.`,
        },
        {
          symptom: '`PoisonPillTest ... [the original bytes]`: the DLT holds `"eyJldmVudElkIjoi..."` instead of the poison message',
          fix: `The recoverer has only the JSON template, so \`JacksonJsonSerializer\` wrote the \`byte[]\` it received as a JSON string in Base64, and the replay runbook can no longer see what the faulty build sent. In the recorded run with \`new DeadLetterPublishingRecoverer(kafkaTemplate)\`, the DLT value started with \`"eyJldmVudElk\`. Give the recoverer the map of templates from step 5, with \`byte[].class\` mapped to a template whose value serialiser is \`ByteArraySerializer\`, before \`Object.class\`.`,
        },
        {
          symptom: '`outage drill: ... 1 with 2 or more SMS` after step 6',
          fix: `The duplicate check and the SMS are not in one transaction, or the check uses the wrong key. The insert into \`processed_event\` must run inside \`notifyCustomer\`, which is \`@Transactional\` and is called on the Spring bean from the listener; a call from another method of the same class skips the proxy ([lesson 2.4](#/learn/m02/l2-4)). Use the event ID from the payload; the order ID would also block a later, genuinely new event for the same order.`,
        },
        {
          symptom: '`docker compose up failed` or `port is already allocated` on 9092 or 5432',
          fix: `Another Kafka or PostgreSQL already listens there, often the shared \`labs/infra\` stack. Stop it with \`docker compose -f ../infra/compose.yaml --profile "*" down\`, or copy \`.env.example\` to \`.env\` and set \`KAFKA_PORT=19092\` and \`POSTGRES_PORT=55432\`; \`compose.yaml\`, \`verify.sh\` and \`verify.ps1\` all read it. If you export \`SPRING_KAFKA_BOOTSTRAP_SERVERS\` or \`SPRING_DATASOURCE_URL\` yourself, change the ports there too.`,
        },
      ],
      cleanup: `Stop and delete the lab's Kafka and database, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db --profile kafka down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`. The drill stops the processes it started, even when it fails; if you interrupt it with Ctrl+C, check for leftover \`java -jar\` processes with \`jps -l\`. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`. The \`apache/kafka:4.4.0\` and \`postgres:19\` images stay cached for module 11.`,
      reflection: `The drill's consumer came back after two minutes and cleared about 480 orders in seconds. Suppose notification-service also had to call the SMS provider over HTTP, at 200 ms per SMS, and Rasoi Rush ran \`order-events\` with 12 partitions. How long would the same backlog take to clear, and what would you change first: more partitions and consumers, a share group, or sending SMS in batches?`,
      done: `\`./verify.sh\` ends with \`PASS\`: after a 120-second outage of notification-service, with about 480 orders placed in the meantime, every order has exactly 1 SMS (0 lost, 0 sent twice, 6 duplicate deliveries absorbed), and the poison message is on \`order-events-dlt\` with its original bytes and headers.`,
    },
  ],
};

// Interview practice data: scenario drills, design and coding exercises, mock formats,
// the scoring rubric and STAR story prompts (A10). Block Markdown keys are rendered by the
// build (MD_KEYS.drills in tools/build.mjs); titles, asks, checklist items and notes are inline.
// Every log, dashboard and trace in a drill is illustrative; where a drill mirrors a recorded
// run, the lesson it links to holds the real output.

const NOTE = (what) => `> [!NOTE]
> The logs, metrics and traces in this drill are illustrative, written for practice${what ? `: ${what}` : '.'}`;

const drills = [
  {
    id: 'dr-duplicate-upi',
    title: 'Duplicate UPI payments after a retry storm',
    minutes: 15,
    modules: ['m11', 'm04', 'm10'],
    situation: `Saturday, 20:40, the second evening of the Diwali sale. At 20:05 PaySetu, the UPI provider, posted "elevated latency" on its status page. Since 20:15 support has logged 31 complaints from customers debited twice for one order. Ananya is one of them: order \`RR-PNQ-2027-000123\`, ₹60.00, two debits in her bank app about a second apart. The app showed her one successful payment.

| Signal | A normal evening | Tonight, 20:15 to 20:40 |
|---|---|---|
| Checkout requests at the gateway | about 40 a second | about 40 a second |
| order-service to payment-service calls | about 40 a second | about 110 a second |
| payment-service to PaySetu collect calls | about 40 a second | about 290 a second |
| PaySetu collect latency, p50 | 180 ms | 1.5 s |
| Checkouts that end in success | 99% | 97% |

payment-service's log for Ananya's order:

\`\`\`text
20:31:07.112 INFO  PaySetuClient  orderId=RR-PNQ-2027-000123 collect amount=60.00 attempt=1
20:31:08.114 WARN  PaySetuClient  orderId=RR-PNQ-2027-000123 read timed out after 1000 ms
20:31:08.316 INFO  PaySetuClient  orderId=RR-PNQ-2027-000123 collect amount=60.00 attempt=2
20:31:09.318 WARN  PaySetuClient  orderId=RR-PNQ-2027-000123 read timed out after 1000 ms
20:31:09.720 INFO  PaySetuClient  orderId=RR-PNQ-2027-000123 collect amount=60.00 attempt=3
20:31:10.902 INFO  PaySetuClient  orderId=RR-PNQ-2027-000123 status=SUCCESS paysetuRef=PS-88412093
20:31:11.430 INFO  PaySetuWebhook orderId=RR-PNQ-2027-000123 callback status=SUCCESS paysetuRef=PS-88411987
\`\`\`

The retry settings, from three repositories:

\`\`\`yaml
# gateway, route "checkout"
filters:
  - name: Retry
    args: { retries: 2, statuses: BAD_GATEWAY,GATEWAY_TIMEOUT, methods: GET,POST }
# order-service
payment.client.read-timeout: 1s
payment.client.max-retries: 2
# payment-service
paysetu.client.read-timeout: 1s
paysetu.client.max-retries: 2
\`\`\`

${NOTE('they follow the double-charge replay recorded in [lesson 11.5](#/learn/m11/l11-5).')}`,
    asks: [
      'What do you do in the first five minutes, before you know the cause?',
      'How can one tap produce two debits when every layer retries only on failure?',
      'Which single change stops new double charges tonight, and what does it cost?',
      'How do you make the affected customers whole without creating new mistakes?',
      'What is the lasting design, and how do you prove it works?',
    ],
    hints: `- Compare the call rates layer by layer. What turns 40 checkouts a second into 290 collect calls?
- A read timeout ends your wait, not the remote operation. What did PaySetu do with attempt 1? Look at the webhook line.
- What could PaySetu have used to recognise attempt 3 as a repeat of attempt 1?
- The gateway's retry filter retries only \`GET\` by default. Look at its \`methods\`.`,
    rootCause: `Three layers retried the same operation that was not safe to repeat, and none of them sent anything PaySetu could deduplicate. The gateway retried \`POST /checkout\` (someone had added \`POST\` to its retry methods), order-service retried its call to payment-service, and payment-service retried the collect call to PaySetu, twice each: up to 3 × 3 × 3 = 27 collect calls for one tap, all aimed at a provider that was already slow, and the extra load kept it slow.

The double debit itself came from timeouts with an unknown outcome. PaySetu took about 1.5 s, payment-service gave up after 1 s and recorded a failure, but attempt 1 had succeeded at PaySetu: its webhook arrived at 20:31:11 with reference \`PS-88411987\`. Attempt 3 was a new collect request, so PaySetu charged again (\`PS-88412093\`). This is the incident replayed in [lesson 11.5](#/learn/m11/l11-5) and the retry storm of [lesson 11.4](#/learn/m11/l11-4).`,
    fix: `#### Immediate mitigation

1. Switch off the retries in the gateway route and in order-service through configuration, and keep payment-service's retries at zero until the idempotency key is in place.
2. Open the PaySetu circuit breaker, or lower its thresholds, and show "payment pending" instead of starting new collect calls into a slow provider.
3. Find every order with more than one capture (the query below) and check each against PaySetu's settlement report.
4. Refund each extra capture with its own idempotency key (the capture reference), so a rerun of the refund job cannot refund twice, and give support the list with the expected refund time.

\`\`\`sql
select order_id, count(*) as captures, sum(amount) as charged
  from payment where status = 'CAPTURED'
 group by order_id having count(*) > 1;
\`\`\`

#### Lasting fix

- An \`Idempotency-Key\` created once per payment attempt in the app, claimed in payment-service's database before any work (\`insert ... on conflict do nothing\`) and forwarded to PaySetu as its own idempotency key ([lesson 4.5](#/learn/m04/l4-5)).
- One retry layer, next to PaySetu, with exponential back-off, jitter and a retry budget. The gateway never retries \`POST\`.
- Timeouts derived from the checkout deadline, and a \`PENDING\` payment state when the outcome is unknown, settled by the webhook or by PaySetu's status API.
- A partial unique index that allows one capture per order (\`create unique index one_capture_per_order on payment (order_id) where status = 'CAPTURED'\`), and a daily reconciliation with PaySetu.`,
    debrief: `A strong candidate protected customers before explaining anything: stopped the extra retries, found the affected orders and planned refunds that cannot run twice. They read the rate table as amplification (40, then 110, then 290 a second) and named the cause in two parts: retries multiplied across layers, and a timeout that hid a successful charge. They did not stop at "add idempotency keys": they said where the key is created (once, in the app), where it is claimed (before any work) and where it must arrive (PaySetu).

What prevents a repeat:

- The chaos test of the lab [The place-order saga](#/learn/m11/lab/lab-m11-saga): payment timeouts, duplicate deliveries and a relay crash over 1,000 orders, asserting zero double charges.
- Alerts on payments per order greater than one, and on the ratio of PaySetu calls to checkouts.
- A review rule: every retry names its layer, its budget and the key that makes it safe.`,
  },
  {
    id: 'dr-pool-virtual-threads',
    title: 'Pool exhaustion after enabling virtual threads',
    minutes: 12,
    modules: ['m12', 'm05', 'm01'],
    situation: `Thursday, the week before the IPL final. On Monday order-service switched on virtual threads to absorb slow PaySetu calls; nothing else changed in that release. Tonight's rehearsal replays the expected match-night rate with k6: 400 order-history requests a second, open model. Within a minute the order-history page starts failing.

- k6: about 40% of order-history requests fail after almost exactly 2 seconds; most of the rest are slow.
- order-service CPU is 22%, PostgreSQL CPU 35%, and PostgreSQL shows exactly 10 active sessions from each order-service pod.
- \`hikaricp_connections_active\` sits at 10 on every pod, and \`hikaricp_connections_pending\` climbs past 500.
- \`hikaricp_connections_usage\` for the history query is about 50 ms, the same as last week.
- The previous rehearsal, two weeks ago on platform threads at the same rate, had almost no pool timeouts, but its p95 was several seconds.

\`\`\`text
19:42:16.205 ERROR o.a.c.c.C.[.[.[/].[dispatcherServlet] : Servlet.service() for servlet [dispatcherServlet] threw exception
org.springframework.jdbc.CannotGetJdbcConnectionException: Failed to obtain JDBC Connection
Caused by: java.sql.SQLTransientConnectionException: order-pool - Connection is not available, request timed out after 2000ms (total=10, active=10, idle=0, waiting=553)
\`\`\`

\`\`\`properties
spring.threads.virtual.enabled=true
server.tomcat.threads.max=200
spring.datasource.hikari.pool-name=order-pool
spring.datasource.hikari.maximum-pool-size=10
spring.datasource.hikari.connection-timeout=2000
\`\`\`

${NOTE('the numbers follow the run recorded in [lesson 12.5](#/learn/m12/l12-5).')}`,
    asks: [
      'Why did the same rate cause almost no pool timeouts on platform threads?',
      'How many connections does order history need at 400 requests a second, and how do you know?',
      'Is raising `maximum-pool-size` to 100 the fix? Why or why not?',
      'What would you put in front of the pool, and what should a request beyond the limit receive?',
    ],
    hints: `- Little's law: busy connections = arrival rate × hold time. Both numbers are on this page.
- \`server.tomcat.threads.max\` is still 200. Does it still limit anything?
- Two weeks ago, where did the queue sit, and why did none of order-service's own metrics show it?
- Count the database side: pods × pool size against PostgreSQL's \`max_connections\`.`,
    rootCause: `Demand exceeded the pool, and nothing limited concurrency any more. The history query holds a connection for about 50 ms, so 400 requests a second keep 400 × 0.05 = 20 connections busy on average, against a pool of 10 that can serve at most 10 / 0.05 = 200 a second.

On platform threads, Tomcat's 200 worker threads were an accidental limit: at most about 190 requests could wait for a connection, so the pool rarely timed out, and the overload appeared as seconds of queueing in front of Tomcat, which order-service's \`http.server.requests\` timer never measures. With \`spring.threads.virtual.enabled=true\`, every request runs on a new virtual thread and the thread-pool properties stop applying, so all 400 requests a second reached HikariCP. The queue grew past 500, and the 2-second \`connection-timeout\` turned waiting into failures. See [lesson 12.5](#/learn/m12/l12-5).`,
    fix: `#### Immediate mitigation

For the rehearsal, or for a real evening: switch virtual threads off again (one property and a rolling restart), which brings back the accidental limit, while the real fix is prepared.

#### Lasting fix

- Size the pool from Little's law with headroom, 25 for an average need of 20, and check that pods × pool size stays well below PostgreSQL's \`max_connections\` (100 by default), leaving room for migrations and tools.
- Put an explicit limit where the scarce resource is, with a fast refusal beyond it: \`@ConcurrencyLimit\` with \`ThrottlePolicy.REJECT\` on the history repository method (below), enabled by \`@EnableResilientMethods\`, with \`InvocationRejectedException\` mapped to \`503\` and \`Retry-After: 1\`.
- Keep \`connection-timeout\` short (2 s rather than HikariCP's 30-second default), so no request waits longer than a customer would.
- Give checkout its own pool, so a burst of history requests cannot take checkout's connections.
- Make the app back off on \`503\` with jitter, so shedding cannot turn into a retry storm.

\`\`\`java
@ConcurrencyLimit(limitString = "\${orders.history.max-concurrent}", policy = ThrottlePolicy.REJECT)
List<OrderCard> history(String customerId, Window window) { ... }
\`\`\``,
    debrief: `A strong candidate did the arithmetic aloud: 400 × 0.05 = 20 busy connections against 10, so the pool was never going to cope, and the real question was why it ever seemed to. They named Tomcat's 200 threads as the protection that virtual threads removed, refused to size the pool to the number of requests, and put a limit with a fast refusal in front of the database. In the run recorded in [lesson 12.5](#/learn/m12/l12-5), that change took the same load from 1,633 pool timeouts to 3,930 answers at a p95 of 52 ms, with 71 requests shed within milliseconds.

What prevents a repeat:

- An open-model load test at match-night rate in CI, with a k6 threshold such as \`http_req_duration: ["p(99)<300"]\` and an error-rate check.
- Alerts on \`hikaricp_connections_pending\` and \`hikaricp_connections_timeout_total\`; pending climbs minutes before the first timeout.
- A release rule: changing the thread model is a capacity change and needs a load test.`,
  },
  {
    id: 'dr-order-history',
    title: 'A slow order-history page',
    minutes: 12,
    modules: ['m06', 'm05', 'm12'],
    situation: `Diwali sale, Sunday 21:15. The app's "My orders" page has slowed down over the evening, and HikariCP has started logging timeouts. Release 58 of order-service went out on Friday; among other things it added a "Buy again" row, with product thumbnails, under each order.

| Metric | Friday, before release 58 | Sunday 21:15 |
|---|---|---|
| \`GET /orders/history\` p50 / p99 | 45 ms / 210 ms | 140 ms / 2.1 s |
| Mean time of the slowest statement on that endpoint | 4 ms | 5 ms |
| \`select ... from product where sku = $1\` calls per page view | none | about 25 |
| \`hikaricp_connections_active\` on order-service | 3 to 4 of 10 | 10 of 10 |
| \`hikaricp_connections_acquire\` p99 | under 1 ms | 1.6 s |

The trace of Rohan's request (HSR Layout, a customer who orders almost daily):

\`\`\`text
GET /orders/history?size=20                                     2,080 ms
  (gap before the first database span)                          1,610 ms
  select o.* from orders o where o.customer_id=? order by o.placed_at desc fetch first 20 rows only   5 ms
  select l.* from order_line l where l.order_id=?               3 to 6 ms   x20
  select p.* from product p where p.sku=?                       2 to 4 ms   x57
\`\`\`

The start-up log has one warning: \`spring.jpa.open-in-view is enabled by default. Therefore, database queries may be performed during view rendering. Explicitly configure spring.jpa.open-in-view to disable this warning\`. Release 58's controller:

\`\`\`java
List<Order> orders = orderRepository.findByCustomerIdOrderByPlacedAtDesc(customerId, PageRequest.of(0, size));
return orders.stream()
        .map(o -> new OrderCard(o.getOrderNumber(), o.getPlacedAt(),
                o.getLines().stream()
                        .map(l -> new BuyAgain(l.getProduct().getSku(), l.getProduct().getThumbnailUrl()))
                        .toList()))
        .toList();
\`\`\`

${NOTE('the shape of the statements follows the N+1 run recorded in [lesson 6.3](#/learn/m06/l6-3).')}`,
    asks: [
      'Every statement takes a few milliseconds. Why does the page take two seconds?',
      'Why are customers with only a few orders slow too?',
      'What is the quickest safe mitigation tonight?',
      'Which fix would you choose for this page, and how do you keep it fixed?',
    ],
    hints: `- Count the statements in Rohan's trace and relate them to his orders and lines.
- The gap before the first database span is time spent waiting. Waiting for what, and who holds it?
- The controller maps entities after the repository returned. Where do the lazy loads run, and what keeps a connection checked out meanwhile?
- Friday's page did not load products at all. What did release 58 add?`,
    rootCause: `Release 58 turned a cheap page into an N+1. The controller maps \`Order\` entities to the new "Buy again" cards, touching \`getLines()\` for each order and \`getProduct()\` for each line, so one page of 20 orders cost Rohan 1 + 20 + 57 = 78 statements: one for the orders, one per order for its lines, one per distinct product.

Each statement is fast, but each one is a round trip while the request holds its connection, and with open-in-view on (the Boot default, warned about at start-up) the connection stays checked out until the response is written. Holding connections longer at peak traffic saturated the pool of 10, so every history request, light or heavy, waited about 1.6 s for a connection before its first statement. See [lesson 6.3](#/learn/m06/l6-3) and [lesson 6.2](#/learn/m06/l6-2).`,
    fix: `#### Immediate mitigation

Switch off the "Buy again" row with its feature flag, or roll back release 58. Either one brings the page back to its Friday cost, and the pool recovers within a minute.

#### Lasting fix

- Write the read side as a DTO projection that selects exactly what the cards show (order number, date, SKU, name and thumbnail) in one joined query, or use \`@EntityGraph(attributePaths = {"lines", "lines.product"})\` if the page needs entities.
- Set \`hibernate.default_batch_fetch_size\` (16 to 64) globally, so a forgotten lazy loop costs a few statements instead of hundreds.
- Set \`spring.jpa.open-in-view=false\`, so lazy loading outside a transaction fails in tests instead of holding connections in production.
- For deep history, page with a keyset on \`(placed_at, id)\` backed by an index on \`(customer_id, placed_at desc, id)\`, never with a growing \`OFFSET\`.`,
    debrief: `A strong candidate read "fast statements, slow page" as a counting problem rather than a slow query, counted 78 statements in the trace, and explained why light customers suffered too: they share the same pool, whose connections are now held longer. They checked open-in-view, chose a projection for a read-only page, and proved the fix with a number.

What prevents a repeat:

- A query-count test on the endpoint: at most 3 statements for a customer with 50 orders, as in the lab [order-service persistence](#/learn/m06/lab/lab-m06-order-persistence).
- Test data with a heavy customer, so "fast in test" stops hiding the problem.
- An alert on pool acquire time next to request latency, and a watch on \`pg_stat_statements\` calls per statement after each release.`,
  },
  {
    id: 'dr-oomkilled-spike',
    title: '`OOMKilled` pods after a spike',
    minutes: 12,
    modules: ['m12'],
    situation: `IPL final, the innings break. Order traffic is three times a normal evening. Within ten minutes four order-service pods have restarted, some twice, and the others look as if they could be next. The heap panel for the restarted pods showed about 40% of the maximum heap in use right up to each restart. The application logs stop mid-line: no \`OutOfMemoryError\`, no shutdown messages.

\`\`\`terminal
$ kubectl describe pod order-service-7d9c-xk2lp | grep -A3 'Last State'
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
$ kubectl get pod order-service-7d9c-xk2lp -o jsonpath='{.status.containerStatuses[0].restartCount}'
2
\`\`\`

The pod's settings:

\`\`\`yaml
resources:
  requests: { memory: 1Gi, cpu: "2" }
  limits:   { memory: 1Gi, cpu: "2" }
env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
\`\`\`

A pod that was killed two minutes later, as its dashboard showed it:

| Metric | Normal evening | Innings break |
|---|---|---|
| Container working-set memory | 690 MiB | 1,004 MiB of 1,024 |
| JVM heap used / committed / max | 260 / 520 / 768 MiB | 310 / 742 / 768 MiB |
| \`jvm.threads.live\` | 70 | 236 |
| \`jvm.buffer.memory.used\` (direct buffers) | 30 MiB | 118 MiB |
| \`tomcat.threads.busy\` | 25 | 200 |

${NOTE('the shape follows the Native Memory Tracking run recorded in [lesson 12.3](#/learn/m12/l12-3), at a larger scale.')}`,
    asks: [
      'Who killed the process, and why is there no `OutOfMemoryError` or heap dump?',
      'Where did the memory go, if not the heap? Do the budget arithmetic aloud.',
      'What do you change tonight, and what next week?',
      'How do you prove the new settings before the next big match?',
    ],
    hints: `- Exit code 137 is 128 + 9. Which signal is 9, and who sends it when a cgroup limit is crossed?
- 75% of 1 GiB is promised to the heap. How much is left for everything else?
- Compare threads and direct buffers with a normal evening.
- What would Native Memory Tracking show between a baseline taken at a quiet hour and the peak?`,
    rootCause: `The kernel killed the containers because their total memory crossed the 1 GiB cgroup limit; the heap was never the problem. With \`MaxRAMPercentage=75\` the JVM may grow its heap to 768 MiB, which leaves 256 MiB for everything else: thread stacks, metaspace, code cache, GC structures and direct buffers.

At the innings break, 200 busy Tomcat threads with deep stacks (236 threads in all, against 70 on a normal evening) and TLS buffers for the PaySetu client off the heap (direct memory up from 30 to 118 MiB) pushed the non-heap part past its 256 MiB, while the heap had grown its committed size to 742 MiB under load. A process killed for crossing its cgroup limit gets \`SIGKILL\`: no stack trace, no shutdown hook and no heap dump, which is why the logs stop mid-line and \`-XX:+ExitOnOutOfMemoryError\` never fired. See [lesson 12.3](#/learn/m12/l12-3).`,
    fix: `#### Immediate mitigation

Raise the memory request and limit to 1.5 GiB if the nodes have room, or lower \`MaxRAMPercentage\` to 60, which leaves about 410 MiB outside the heap. Both need a rolling restart, so roll pod by pod and avoid the peak minutes if you can. Do not raise the heap: that brings the next kill sooner.

#### Lasting fix

- Measure the non-heap peak with Native Memory Tracking on one canary under match-night load (\`-XX:NativeMemoryTracking=summary\`, then \`jcmd <pid> VM.native_memory baseline\` and \`VM.native_memory summary.diff\`), and set the heap percentage from that budget plus a margin; for order-service it came to 60%.
- Cap direct memory with \`-XX:MaxDirectMemorySize=64m\`, so a buffer leak becomes a visible \`OutOfMemoryError\` instead of a kill.
- Bound thread counts, or move blocking I/O to virtual threads with explicit concurrency limits in front of scarce resources.
- Keep memory requests equal to limits, and alert on working-set memory above 90% of the limit, next to the heap panels.`,
    debrief: `A strong candidate said "the kernel, not the JVM" within the first minute, used exit code 137 and the missing stack trace as evidence, and refused to raise \`-Xmx\`. They did the budget arithmetic aloud, compared threads and direct buffers with a normal evening, and proposed NMT on a canary instead of guessing which area grew.

What prevents a repeat:

- An alert on working-set memory as a share of the limit, not only on heap use.
- A load test at peak rate that records an NMT summary before and after, so every new thread pool or HTTP client shows its memory cost.
- A written memory budget per service (heap, threads, direct memory, metaspace, headroom), reviewed whenever a release adds threads or clients. The JVM memory calculator in [lesson 12.3](#/learn/m12/l12-3) does the arithmetic.`,
  },
  {
    id: 'dr-evening-lag',
    title: 'Evening consumer lag',
    minutes: 12,
    modules: ['m10', 'm12'],
    situation: `Tuesday, 19:50. Since about 19:30 the alert "notification-service consumer lag" has been firing: order SMSs arrive 10 to 20 minutes late, and some customers receive the same "Order confirmed" SMS twice. At 19:40 someone scaled notification-service from 6 to 12 instances; the lag kept growing.

\`\`\`terminal
$ kafka-consumer-groups.sh --bootstrap-server kafka:9092 --describe --group notification-service
GROUP                 TOPIC         PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG   CONSUMER-ID
notification-service  order-events  0          182410          184795          2385  -
notification-service  order-events  1          179932          182301          2369  -
notification-service  order-events  2          181077          183522          2445  -
(12 partitions; the lag is between 2,300 and 2,500 on every one)
\`\`\`

\`\`\`text
19:46:31.507 WARN  ConsumerCoordinator : [Consumer clientId=consumer-notification-7, groupId=notification-service] consumer poll timeout has expired. This means the time between subsequent calls to poll() was longer than the configured max.poll.interval.ms, which typically implies that the poll loop is spending too much time processing messages. ...
19:46:31.902 ERROR KafkaMessageListenerContainer : Consumer exception
org.apache.kafka.clients.consumer.CommitFailedException: Commit cannot be completed since the group has already rebalanced and assigned the partitions to another member. ...
\`\`\`

| Signal | A normal evening | Tonight |
|---|---|---|
| SMS gateway call, p50 | 80 ms | 1.4 s |
| Rebalances of the group per 5 minutes | 0 | 9 |
| \`max.poll.records\` / \`max.poll.interval.ms\` | 500 / 5 min | 500 / 5 min |

\`\`\`java
@KafkaListener(id = "notification", topics = "order-events", groupId = "notification-service", concurrency = "2")
void on(OrderEvent event) {
    if (event instanceof OrderConfirmed c) {
        smsGateway.send(c.phone(), "Your Rasoi Rush order " + c.orderId() + " is confirmed");   // RestClient, no timeouts set
    }
}
\`\`\`

${NOTE('the client messages are the Kafka 4.4 client\'s own wording, shortened.')}`,
    asks: [
      'The lag is spread evenly over the partitions. What does that rule out?',
      'Why did doubling the instances make it worse rather than better?',
      'Why are some customers receiving the same SMS twice?',
      'What do you change tonight, and what do you change for good?',
    ],
    hints: `- Multiply: how long do 500 records take at 1.4 s each, against a 5-minute poll interval?
- What happens to the records a consumer processed but never committed when it is removed from the group?
- With 12 partitions, how many of 24 consumers can be busy?
- What does the SMS client do if the gateway takes 30 seconds to answer?`,
    rootCause: `A slow handler, not a hot key and not too few consumers. The SMS gateway slowed from 80 ms to about 1.4 s a call, and the listener calls it with no timeout. One poll returns up to 500 records, so a batch can take 500 × 1.4 s, about 12 minutes, far beyond \`max.poll.interval.ms\` (5 minutes). The client then leaves the group ("consumer poll timeout has expired"), its partitions move to another member, and the records it had processed but not committed are delivered again: duplicate SMSs.

The new owner meets the same slow gateway, so the group rebalances again and again, and nobody consumes during a rebalance. Doubling the instances added members (24 consumers for 12 partitions, so half of them idle) and therefore more rebalances. See [lesson 10.3](#/learn/m10/l10-3) and [lesson 10.4](#/learn/m10/l10-4).`,
    fix: `#### Immediate mitigation

Scale back to the previous size, then roll out two configuration changes: a connect and read timeout on the SMS client (2 s), and \`spring.kafka.consumer.max-poll-records=20\`, so one poll's work stays well inside the interval (20 × 2 s = 40 s at worst). Tell support that delays and duplicates are known and being fixed.

#### Lasting fix

- Move SMS sending to non-blocking retries with \`@RetryableTopic\` and a dead-letter topic, so a slow gateway delays retried records without holding the partition, and keep the total retry time inside the business deadline: an SMS 30 minutes late is useless.
- Make the consumer idempotent by event ID: record each event in a processed-event table keyed by \`(consumer, event_id)\`, and pass the event ID to the SMS gateway as its idempotency key where it supports one, so a redelivery sends nothing twice.
- Consider a share group for SMS sending, which is order-insensitive work: more workers than partitions can then share the load.
- Alert on rebalances per hour, lag per partition and the age of the oldest unprocessed event.`,
    debrief: `A strong candidate read the even lag as "not a hot key", did the 500 × 1.4 s arithmetic, and tied three symptoms (lag, rebalances, duplicates) to one cause. They explained why more instances cannot help a group with 12 partitions, and fixed the handler before touching Kafka settings. Raising \`max.poll.interval.ms\` to an hour is the tempting wrong answer: it hides a dead consumer for an hour.

What prevents a repeat:

- A timeout on every remote call made inside a listener, checked in the [production-readiness review](#/learn/m12/lab/lab-m12-readiness).
- A load test that replays an evening's events against an SMS gateway stub slowed to 2 s.
- Alerts on the rebalance rate and on the oldest unprocessed event, not only on lag counted in records.`,
  },
  {
    id: 'dr-401-key-rotation',
    title: '401s after key rotation',
    minutes: 10,
    modules: ['m08', 'm11'],
    situation: `Wednesday, 14:05. The identity team rotates the realm's RSA signing key in Keycloak, as planned: they add a new key provider with a higher priority, so Keycloak signs new tokens with it at once. From 14:06 a growing share of authenticated requests to order-service and payment-service get \`401\`, about 40% at 14:15. Customers are signed out in the middle of checkout, because the app treats a second \`401\` after a token refresh as "signed out". Browsing the catalogue, which needs no token, is fine. At 14:18 the errors stop by themselves.

Three weeks ago, to protect Keycloak from the JWK Set downloads that junk tokens trigger, the platform team pointed every service's \`jwk-set-uri\` at a gateway route that caches Keycloak's certs endpoint for 15 minutes.

A failing response, and the failing token's header decoded locally:

\`\`\`http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer error="invalid_token", error_description="An error occurred while attempting to decode the Jwt: Signed JWT rejected: Another algorithm expected, or no matching key(s) found"
\`\`\`

\`\`\`json
{ "alg": "RS256", "typ": "JWT", "kid": "rr-2027-01" }
\`\`\`

The two JWK Sets, at 14:10:

\`\`\`terminal
$ curl -s https://login.rasoirush.in/realms/rasoi/protocol/openid-connect/certs | jq -r '.keys[] | select(.use=="sig") | .kid'
rr-2027-01
rr-2026-12
$ curl -s https://gateway.internal/auth/jwks | jq -r '.keys[] | select(.use=="sig") | .kid'
rr-2026-12
\`\`\`

${NOTE('the `error_description` is the text recorded in [lesson 8.5](#/learn/m08/l8-5) for a token signed with an unpublished key.')}`,
    asks: [
      'Which evidence tells you this is about keys, not expiry, audience or clock skew?',
      'Spring Security downloads the JWK Set again when it sees an unknown `kid`. Why did that not save you?',
      'Why did the errors stop at 14:18 without anyone doing anything?',
      'What is the safe rotation procedure, step by step?',
    ],
    hints: `- Read \`error_description\`. What would it say for an expired token or a wrong audience?
- Compare the token's \`kid\` with both JWK Sets.
- When the decoder downloaded the JWK Set again, where did the download come from?
- Which cache in the path has a 15-minute lifetime, and when was it last filled?`,
    rootCause: `Keycloak started signing with the new key before the services could see it. Keycloak published \`rr-2027-01\` at 14:05, but the services read the JWK Set through the gateway route, which had cached the old set at 14:03 for 15 minutes. \`NimbusJwtDecoder\` did what it should: on the first token with an unknown \`kid\` it downloaded the JWK Set again. The download came from the gateway's cache, still listed only \`rr-2026-12\`, and every token signed with the new key failed with "no matching key(s) found".

Tokens issued before 14:05 still verified, which is why the share of failures grew as users refreshed their tokens. When the cache expired at 14:18, the next download included the new key and the errors stopped. In effect the rotation signed first and published later, the classic cause of "401s after key rotation" in [lesson 8.5](#/learn/m08/l8-5).`,
    fix: `#### Immediate mitigation

Purge the gateway's cached JWK Set, or point \`jwk-set-uri\` back at Keycloak; the next unknown \`kid\` then triggers a download that succeeds. If neither is quick, lower the new key's priority below the old one in Keycloak, so new tokens are signed with \`rr-2026-12\` again while the new key stays published.

#### Lasting fix

- Rotate in three steps. Add the new key at a lower priority, so Keycloak publishes it without signing with it. Wait longer than every cache in the path (here 15 minutes at the gateway, plus the decoder's own cache). Then raise its priority so it signs. Make the old key passive later, and disable it only after its last token has expired.
- Replace the long edge cache with protection that cannot go stale: a rate-limited \`JWKSource\` in each service (\`NimbusJwtDecoder.withJwkSource(...)\` with Nimbus's \`JWKSourceBuilder\`), or a short gateway cache that is bypassed when a \`kid\` is unknown.
- Count \`401\`s by reason in every service, and alert on "unknown key".`,
    debrief: `A strong candidate went straight to evidence. \`error_description\` ruled out expiry and audience, the token's \`kid\` against the two JWK Sets located the stale copy, and the fixed duration pointed at a cache. They knew the decoder refreshes on an unknown \`kid\`, explained why that could not help here, and noticed that a protection added for one risk (junk tokens flooding Keycloak) created another.

What prevents a repeat:

- A written rotation runbook, with the waiting time computed from every cache in the path.
- A synthetic check after each rotation: get a token, call one protected endpoint per service, fail loudly.
- An alert on \`401\`s with reason "unknown key", which should be zero outside a rotation. The security tests of the lab [Securing two services with Keycloak](#/learn/m08/lab/lab-m08-security) are the place to add a rotation test.`,
  },
  {
    id: 'dr-browser-cors',
    title: 'A CORS error only in the browser',
    minutes: 10,
    modules: ['m08', 'm04'],
    situation: `Monday, launch day of the new web storefront at \`https://shop.rasoirush.in\`. Until today the web pages were served from the same origin as the API; from today they call \`https://api.rasoirush.in\` directly. Product pages load, but adding anything to the basket fails for every web customer. The Android app works. A developer repeats the call with curl and a fresh token and gets \`201\`.

Chrome's console:

\`\`\`text
Access to fetch at 'https://api.rasoirush.in/baskets/mine/lines' from origin 'https://shop.rasoirush.in' has been blocked by CORS policy: Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin' header is present on the requested resource.
\`\`\`

The network tab shows one failed request:

\`\`\`http
OPTIONS /baskets/mine/lines HTTP/1.1
Origin: https://shop.rasoirush.in
Access-Control-Request-Method: POST
Access-Control-Request-Headers: authorization,content-type

HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
\`\`\`

order-service's configuration, unchanged for the launch:

\`\`\`java
@Configuration
class WebConfig implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**").allowedOrigins("https://shop.rasoirush.in")
                .allowedMethods("GET", "POST", "PUT", "DELETE").allowedHeaders("authorization", "content-type");
    }
}

@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
            .build();
}
\`\`\`

${NOTE('the failure is mode A of the CORS run recorded in [lesson 8.6](#/learn/m08/l8-6).')}`,
    asks: [
      'Why does curl succeed with the same token while the browser fails?',
      'Which request actually failed, and why did it get `401`?',
      'Why does the Android app never see the problem?',
      'What is the correct fix, and which tempting fix would be a security mistake?',
    ],
    hints: `- Look at the method of the failed request in the network tab.
- Does a preflight carry the \`Authorization\` header?
- The CORS rules live in Spring MVC. What runs before Spring MVC sees a request?
- What does the browser need in the preflight's answer before it sends the real \`POST\`?`,
    rootCause: `The browser never sent the \`POST\`. The request is cross-origin and carries an \`Authorization\` header and a JSON content type, so the browser first sends a preflight \`OPTIONS\`, which carries no credentials. CORS was configured only in Spring MVC (\`addCorsMappings\`), which runs after the security filter chain, and the chain itself had no CORS configuration. So the preflight went through the security filters without a token and got \`401\` without any \`Access-Control-Allow-Origin\` header, which the browser reports as a CORS error.

curl and the Android app are not browsers: they send no \`Origin\`, no preflight, and enforce nothing, so they never noticed. This is mode A of the recorded run in [lesson 8.6](#/learn/m08/l8-6).`,
    fix: `#### Immediate mitigation

There is no safe switch without a deploy, and the quick fixes people suggest are worse than the outage: do not permit every \`OPTIONS\` request in the security chain, and never combine \`allowCredentials(true)\` with a wildcard origin. If the old same-origin path still works, point the storefront back at it while the fix ships.

#### Lasting fix

Move the CORS rules into Spring Security, so its \`CorsFilter\` answers preflights before authentication:

\`\`\`java
@Bean
UrlBasedCorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of("https://shop.rasoirush.in"));
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
    cors.setAllowedHeaders(List.of("authorization", "content-type", "idempotency-key"));
    cors.setMaxAge(Duration.ofMinutes(30));
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", cors);
    return source;
}
\`\`\`

Spring Security 7 picks up this bean on its own (or call \`http.cors(Customizer.withDefaults())\`), and even \`401\` responses then carry \`Access-Control-Allow-Origin\`, so the storefront can read them and send the customer to the login page. Keep the list of origins per environment.`,
    debrief: `A strong candidate asked for the network tab before the code, saw that the failed request was the \`OPTIONS\` preflight and not the \`POST\`, and explained why it had no token. They placed the bug in the filter order (security before Spring MVC), fixed it in the security chain, and rejected the dangerous shortcuts. They also checked which headers the storefront sends, because the next release adding \`Idempotency-Key\` to checkout would fail the same way if the allow list lacked it.

What prevents a repeat:

- A test that sends a preflight with the storefront's origin and headers and expects \`200\` with \`Access-Control-Allow-Origin\`, plus one from an unknown origin that expects \`403\`.
- An alert on \`401\` and \`403\` responses to \`OPTIONS\` requests after every front-end release.`,
  },
  {
    id: 'dr-half-applied-migration',
    title: 'A half-applied migration',
    minutes: 13,
    modules: ['m05', 'm03'],
    situation: `Diwali sale week, Wednesday 16:20, a quiet hour. Release 64 of order-service ships two migrations: \`V31__add_delivery_slot.sql\` adds a nullable column, and \`V32__index_orders_by_slot.sql\` builds an index with \`create index concurrently\` for next week's "my slots" screen. Flyway runs at start-up and the deploy is a rolling update. In staging the same release applied in seconds.

Twenty minutes later the first new pod has still not become ready; the old pods keep serving. Kavya, on call, finds a stuck statement and cancels it with \`pg_cancel_backend\`. Since then every new pod crash-loops, and the rollout is stuck at one new pod of six.

What Kavya saw before she cancelled:

\`\`\`text
       state         |   waiting_for   |     blocked_by      | query
---------------------+-----------------+---------------------+------------------------------------------------------------------------------
 idle in transaction | Client:ClientRead |                   | SELECT COUNT(*) FROM pg_namespace WHERE nspname=$1
 active              | Lock:virtualxid | idle in transaction | create index concurrently orders_delivery_slot_idx on orders (delivery_slot)
\`\`\`

The new pods' logs:

\`\`\`text
16:43:51 ERROR DbMigrate - Migration of schema "public" to version "32 - index orders by slot" [non-transactional] failed! Please restore backups and roll back database and code!
Message    : ERROR: canceling statement due to user request
16:45:10 INFO  DbMigrate - Current version of schema "public": 31
16:45:10 INFO  DbMigrate - Migrating schema "public" to version "32 - index orders by slot" [non-transactional]
16:45:10 ERROR DbMigrate - Migration of schema "public" to version "32 - index orders by slot" [non-transactional] failed!
Message    : ERROR: relation "orders_delivery_slot_idx" already exists
\`\`\`

\`\`\`terminal
$ psql -c "select indexrelid::regclass as index, indisvalid from pg_index where indrelid = 'orders'::regclass and not indisvalid"
          index           | indisvalid
--------------------------+------------
 orders_delivery_slot_idx | f
$ grep -r transactional-lock src/main/resources/
src/main/resources/application-staging.yml:    postgresql.transactional-lock: false
\`\`\`

${NOTE('the Flyway messages and the waiting sessions follow the run recorded in [lesson 5.3](#/learn/m05/l5-3).')}`,
    asks: [
      'What state is the database in right now: what did release 64 apply, and what did it leave behind?',
      'Why did the index build hang in production but not in staging, at a quiet hour?',
      'How do you get the rollout moving again without making things worse?',
      'What would have prevented both problems?',
    ],
    hints: `- The index build waited on a session that was \`idle in transaction\`. Whose session was it?
- \`create index concurrently\` cannot run inside a transaction. What else did Flyway keep open while it ran?
- What does a cancelled concurrent build leave behind, and why does the re-run fail?
- Compare the Flyway settings of the staging and production profiles.`,
    rootCause: `Two problems in sequence, both from lesson 5.3. First the hang: \`create index concurrently\` must wait for every transaction that might still see the table, and Flyway's default PostgreSQL lock is a transactional advisory lock held in a separate session that stays \`idle in transaction\` for the whole migration. The build waited on that session's virtual transaction ID, so Flyway waited for itself and would have waited for ever. Staging never hung because its profile sets \`spring.flyway.postgresql.transactional-lock=false\` and production's does not: configuration drift.

Then the debris: cancelling the build left an \`INVALID\` index, \`orders_delivery_slot_idx\`. PostgreSQL ignores it for queries but still maintains it on every write, and V32's plain \`create index concurrently\` now fails with "already exists" on every start. The release is half-applied: V31 committed, which is harmless because the column is nullable and the old code ignores it, and V32 never completed. See [lesson 5.3](#/learn/m05/l5-3).`,
    fix: `#### Immediate mitigation

Pause the rollout: the old pods are serving, and they work with V31's schema. Remove the debris by hand, outside a transaction, with \`drop index concurrently if exists orders_delivery_slot_idx;\`. Do not run \`flyway clean\`, and do not reach for \`flyway repair\` unless \`flyway_schema_history\` disagrees with the real schema; here it agrees, because V32 was never recorded.

#### Lasting fix

- Make V32 safe to re-run before the rollout resumes: \`drop index concurrently if exists orders_delivery_slot_idx;\` followed by the \`create index concurrently\`, alone in its migration. V32 has not been recorded in production; if it is recorded as applied anywhere else, ship the change as a new version instead of editing it.
- Set \`spring.flyway.postgresql.transactional-lock=false\` in the shared configuration, not in one profile, as Flyway's documentation recommends for concurrent index builds.
- Start every \`ALTER\` migration with \`set lock_timeout = '2s';\`, and run migrations as a separate deploy step, so a failure is a failed step rather than a crash loop.`,
    debrief: `A strong candidate established the state before acting: V31 applied, V32 absent from the history, an \`INVALID\` index in the way, old pods healthy. They explained the hang as Flyway waiting for its own lock session, found the configuration drift that made staging look safe, and recovered forward with a re-runnable script instead of editing history.

What prevents a repeat:

- CI that applies every migration to a copy of the production schema with the production profile, so a hang fails the pipeline.
- A test or lint rule that fails when \`create index concurrently\` shares a migration with other statements, or lacks the \`drop ... if exists\` guard.
- One Flyway configuration for every environment, with differences reviewed like code.`,
  },
  {
    id: 'dr-blocked-threads',
    title: 'BLOCKED threads',
    minutes: 12,
    modules: ['m12', 'm11', 'm01'],
    situation: `Diwali sale, Saturday 19:30. While a UPI collect is pending, the app polls \`GET /orders/{id}/payment-status\` every 2 seconds. That endpoint's p99 has gone from 120 ms to 9 seconds, and customers stare at "waiting for payment" long after they approved it in their UPI app. order-service's CPU is 15%, the connection pool is mostly idle, and PaySetu's dashboard shows its status API answering in under 100 ms. On Monday PaySetu emailed that access tokens for its API now expire after 20 seconds instead of 15 minutes.

PaySetu's developer dashboard for Rasoi Rush shows token requests at about 30 a second; last week it was a handful an hour. Two of three thread dumps from one pod, taken ten seconds apart, look like this:

\`\`\`text
"http-nio-8080-exec-37" #92 daemon prio=5 os_prio=0 cpu=31.20ms elapsed=1205.11s tid=0x... nid=... waiting for monitor entry
   java.lang.Thread.State: BLOCKED (on object monitor)
        at in.rasoirush.order.PaySetuTokens.token(PaySetuTokens.java:19)
        - waiting to lock <0x00000000c2a8e1f8> (a in.rasoirush.order.PaySetuTokens)
        at in.rasoirush.order.PaySetuClient.paymentStatus(PaySetuClient.java:48)
"http-nio-8080-exec-12" #67 daemon prio=5 os_prio=0 cpu=40.75ms elapsed=1209.40s tid=0x... nid=... runnable
   java.lang.Thread.State: RUNNABLE
        at sun.nio.ch.SocketDispatcher.read0(java.base@25.0.5/Native Method)
        ...
        at in.rasoirush.order.PaySetuAuthClient.fetchToken(PaySetuAuthClient.java:33)
        at in.rasoirush.order.PaySetuTokens.refresh(PaySetuTokens.java:27)
        at in.rasoirush.order.PaySetuTokens.token(PaySetuTokens.java:20)
        - locked <0x00000000c2a8e1f8> (a in.rasoirush.order.PaySetuTokens)
\`\`\`

\`\`\`terminal
$ grep -c "java.lang.Thread.State: BLOCKED" dump-1.txt dump-2.txt dump-3.txt
dump-1.txt:143
dump-2.txt:151
dump-3.txt:139
\`\`\`

One pod is a canary running with \`spring.threads.virtual.enabled=true\`. Its \`jcmd 1 Thread.print\` shows no \`PaySetuTokens\` frames at all, yet its latency is as bad as on the other pods.

${NOTE('the stacks follow the thread-dump run recorded in [lesson 12.4](#/learn/m12/l12-4).')}`,
    asks: [
      'CPU is low and the pool is idle. What kind of problem is this, and what does the dump tell you?',
      'Why does every payment-status call now wait for a token refresh?',
      'Why does the virtual-thread canary show nothing in `Thread.print`, and what do you run instead?',
      'What do you change in `PaySetuTokens`, and how do you prove it?',
    ],
    hints: `- In the dump, find the one thread holding \`<0x00000000c2a8e1f8>\`. What is it doing while it holds it?
- Compare the token's new lifetime with the refresh margin in \`PaySetuTokens\`.
- At a few hundred milliseconds per refresh, how many calls a second can one pod serve through that lock?
- Which \`jcmd\` command includes virtual threads in a dump?`,
    rootCause: `A lock held during I/O, turned into a bottleneck by a configuration change elsewhere. \`PaySetuTokens.token()\` is \`synchronized\` and refreshes the token inside the lock when it is about to expire. Its refresh margin is 30 seconds; since Monday PaySetu's tokens live 20 seconds, so every call finds the token "about to expire" and refreshes it, inside the lock, with an HTTP call to PaySetu's token endpoint. All payment-status requests on a pod therefore queue behind one network call at a time: CPU idle, pool idle, threads \`BLOCKED\`, and PaySetu sees a token request for nearly every status check.

On the canary, virtual threads blocked on a monitor unmount from their carriers (JEP 491, JDK 24), and \`Thread.print\` lists only platform threads, so the queue is invisible there; \`jcmd <pid> Thread.dump_to_file -format=json threads.json\` shows it. See [lesson 12.4](#/learn/m12/l12-4).`,
    fix: `#### Immediate mitigation

Lower the refresh margin to a few seconds through configuration if it is externalised; otherwise roll out a one-line change that derives the margin from the token's lifetime, for example 20% of it. Either stops the refresh on every call within minutes.

#### Lasting fix

- Never do I/O while holding the lock. Keep the current token in a \`volatile\` field or an \`AtomicReference\`; let one caller refresh it (a single-flight refresh, or a scheduled refresh well before expiry), and let other callers use the still-valid token meanwhile.
- Derive the margin from the token's \`expires_in\`, so a provider changing lifetimes cannot turn every call into a refresh.
- Put a timeout on the token call, and count token refreshes as a metric with an alert when they exceed a handful an hour.`,
    debrief: `A strong candidate read "low CPU, idle pool, slow" as waiting, went to thread dumps, found the single lock holder and read its stack: a socket read inside \`refresh()\`. They connected the vendor's email to the margin arithmetic (30 s margin against 20 s tokens means always refresh), and knew why the virtual-thread canary needed a JSON dump. They fixed the design, not only the number.

What prevents a repeat:

- A unit test that runs \`PaySetuTokens\` with a 20-second token and an injected \`Clock\`, and asserts one refresh per lifetime, not one per call.
- A concurrency test with 50 callers that fails if token calls are serialised behind a slow refresh.
- A continuous JFR recording, whose \`jdk.JavaMonitorEnter\` events show monitor contention with the lock's class, plus an alert on token refreshes per hour.`,
  },
  {
    id: 'dr-stale-prices',
    title: 'Stale cached prices',
    minutes: 12,
    modules: ['m07', 'm02'],
    situation: `Diwali sale, Sunday 22:10. At 22:00 the sale price of toned milk 500 ml (\`RR-SKU-0042\`) ended, and its price went back from ₹25.00 to ₹30.00. Since then support has had complaints from customers in Baner and Kothrud: the product page says ₹25.00, but checkout charges ₹30.00. Refreshing the product page sometimes shows ₹30.00 and sometimes ₹25.00.

The layers, checked at 22:12:

\`\`\`terminal
$ psql -c "select sku, price from product where sku = 'RR-SKU-0042'"
     sku     | price
-------------+-------
 RR-SKU-0042 | 30.00
$ valkey-cli GET 'products::RR-SKU-0042' | jq -r .price
30.00
$ valkey-cli TTL 'products::RR-SKU-0042'
(integer) 468
$ for p in a b c d e f; do curl -s "http://catalogue-$p:8080/products/RR-SKU-0042" | jq -r .price; done
30.00
25.00
30.00
30.00
25.00
30.00
\`\`\`

catalogue-service keeps a Caffeine L1 cache in each pod in front of Valkey, and evicts it through a pub/sub channel. Last week the L1 TTL was raised from 30 seconds to 10 minutes to cut Valkey traffic during the sale. Pods b and e logged this at the change:

\`\`\`text
21:59:58.912 WARN  ConnectionWatchdog : Reconnecting, last destination was valkey-primary/10.0.3.12:6379
22:00:00.104 INFO  PriceService        : sku=RR-SKU-0042 price=30.00 evicted from Valkey, invalidation published on channel price-invalidations
22:00:02.377 INFO  ReconnectionHandler : Reconnected to valkey-replica-1/10.0.3.14:6379
\`\`\`

${NOTE('the two-level cache and its lost invalidation follow the runs recorded in [lesson 7.3](#/learn/m07/l7-3).')}`,
    asks: [
      'Which layer holds the stale price, and how do you show it in two minutes?',
      'Why did only two pods miss the change?',
      'Why does the page flip between prices on refresh?',
      'What do you do right now, and what changes for good?',
    ],
    hints: `- Start from the source of truth and walk outwards: PostgreSQL, then Valkey, then each pod.
- What does Redis-style pub/sub do with a message published while a subscriber is reconnecting?
- How long can a pod that missed the invalidation keep its copy?
- Checkout charged the right price. Which layer does checkout read, and why does that matter here?`,
    rootCause: `A lost invalidation, made long-lived by a long L1 TTL. The price change evicted Valkey correctly and published the key on the invalidation channel at 22:00:00. Pods b and e were reconnecting after a Valkey failover between 21:59:58 and 22:00:02. Pub/sub delivers at most once and stores nothing, so those two pods never received the message, and their Caffeine copies of the sale price stayed valid until the L1 TTL ran out: 10 minutes since last week's change, instead of 30 seconds.

The flipping is the load balancer sending each refresh to a different pod. Checkout was right because it prices the basket from PostgreSQL inside the order transaction, which keeps this a display problem with a bounded duration. The write path was fine: Valkey had the new price, which rules out an eviction before commit or a late reader putting the old value back. See [lesson 7.3](#/learn/m07/l7-3).`,
    fix: `#### Immediate mitigation

Evict \`RR-SKU-0042\` from the L1 of every pod (an Actuator \`caches\` endpoint call per pod, or republish the invalidation now that every pod is connected). Never flush Valkey at peak: it fixes nothing in the pods and adds a stampede on PostgreSQL. Tell support that the page price is being corrected and that checkout charged the right price.

#### Lasting fix

- Put the L1 TTL back to seconds: it is the upper bound on staleness whenever an invalidation is lost.
- After every reconnect of the invalidation listener, clear the whole L1, because messages may have been missed while it was away.
- Store a version (or \`updated_at\`) with each cached price and refuse older values, and keep evictions after commit with a transaction-aware cache.
- Treat the TTL as a correctness setting: a change to it needs a review, like code.`,
    debrief: `A strong candidate walked the layers from the source of truth outwards and showed in two minutes that the stale copy lived in two pods only. They connected the flipping to load balancing, the two pods to the reconnect window, and the duration to the L1 TTL. They protected the database by refusing a full flush, and used the checkout's correct charge to judge the impact.

What prevents a repeat:

- A staleness probe that compares a sample of cached prices on every pod with PostgreSQL every minute and alerts on drift.
- A test that publishes an invalidation while a subscriber is disconnected and asserts that the subscriber clears its L1 on reconnect.
- An alert on pub/sub reconnects of the invalidation listener, and a dashboard panel for the L1 TTL per cache.`,
  },
];

const exercises = [
  {
    id: 'ex-returns-api',
    title: 'Design a returns API and its schema',
    minutes: 40,
    modules: ['m04', 'm05', 'm06', 'm08', 'm11'],
    brief: `Rasoi Rush wants customers to return items from a delivered order: a damaged curd, a paneer pack past its date. A customer picks lines and quantities, gives a reason, and gets a refund to the UPI account that paid, through PaySetu. Staff approve or reject returns, and riders confirm the pickup. A return is allowed within 48 hours of delivery (illustrative policy), and nobody may return more than was delivered.

Design the HTTP API and the PostgreSQL schema for order-service, and say how the refund reaches payment-service and PaySetu. You are designing on a whiteboard: endpoints, status codes, the schema with constraints, the state machine, and the concurrency and failure cases. The same design question appears in the bank as [Design a returns API for Rasoi Rush](#/interview/q/iq-rest-18); this exercise asks for the full version.`,
    asks: [
      'Which resources and endpoints do you expose, and which status code does each rule produce?',
      'What does the schema look like, with the constraints that protect it?',
      'How do you stop two concurrent requests from returning the same item twice?',
      'How does the refund happen, and what does the customer see while it is pending?',
      'Who may do what: customer, staff, rider?',
    ],
    checklist: [
      'A return is a sub-resource of the order: `POST /orders/{orderId}/returns` with an `Idempotency-Key`, answered `201 Created` with `Location`.',
      'A clear state machine (`REQUESTED`, `APPROVED`, `PICKED_UP`, `REFUNDED`, `REJECTED`) with actions modelled as resources or commands, not as free `PATCH`es of the state.',
      'Every rule mapped to a status code: `422` for business rules, `404` for another customer\'s order, `409` or `412` for conflicting updates, problem details for all of them.',
      'A schema with foreign keys, `check` constraints and a version column, plus the index that the customer\'s list needs.',
      'Concurrency handled in the database: the order row locked `FOR UPDATE` while summing earlier returns, because the rule spans several rows.',
      'The refund asynchronous: an outbox event on approval or pickup, an idempotent refund in payment-service keyed per return, the webhook closing it.',
      'Object-level authorisation for customers, scopes or roles for staff and riders, and tests for each rule.',
      'Keyset pagination for `GET /customers/me/returns`.',
    ],
    model: `#### Resources and endpoints

| Method and path | Who | Success | Failures |
|---|---|---|---|
| \`POST /orders/{orderId}/returns\` | customer (owner) | \`201\`, \`Location: /returns/{returnId}\` | \`422\` window closed or quantity too high, \`404\` not the caller's order, \`409\` same \`Idempotency-Key\` still in progress |
| \`GET /returns/{returnId}\` | owner or staff | \`200\` with \`ETag\` | \`404\` |
| \`POST /returns/{returnId}/approval\` | staff, scope \`returns:approve\` | \`200\` | \`412\` stale \`If-Match\`, \`422\` not in \`REQUESTED\` |
| \`POST /returns/{returnId}/rejection\` | staff | \`200\` | as above |
| \`POST /returns/{returnId}/pickup\` | rider app, scope \`returns:pickup\` | \`200\` | \`422\` not \`APPROVED\` |
| \`GET /customers/me/returns?after={cursor}\` | customer | \`200\` with a keyset cursor | none |

A request body: \`{"lines": [{"orderLineId": 7741, "quantity": 1, "reason": "DAMAGED"}]}\`. Errors are problem details with a type from the error catalogue, for example \`https://api.rasoirush.in/problems/return-window-closed\`.

#### State machine

\`REQUESTED\` goes to \`APPROVED\` or \`REJECTED\` (staff), \`APPROVED\` to \`PICKED_UP\` (rider), \`PICKED_UP\` to \`REFUNDED\` when PaySetu's refund webhook confirms. In Java it is a sealed \`ReturnState\`, and every transition is a conditional update: \`update return_request set state = 'APPROVED', version = version + 1 where id = ? and state = 'REQUESTED' and version = ?\`. Zero rows means a stale or duplicate action.

#### Schema

\`\`\`sql
create table return_request (
  id           bigint generated always as identity primary key,
  public_id    text        not null unique,             -- ret-000045
  order_id     bigint      not null references orders(id),
  customer_id  uuid        not null,                    -- the token's sub, for ownership checks
  state        text        not null check (state in ('REQUESTED','APPROVED','PICKED_UP','REFUNDED','REJECTED')),
  version      int         not null default 0,
  refund_paise bigint      not null check (refund_paise > 0),
  created_at   timestamptz not null default now()
);
create table return_line (
  return_id     bigint not null references return_request(id),
  order_line_id bigint not null references order_line(id),
  quantity      int    not null check (quantity > 0),
  reason        text   not null check (reason in ('DAMAGED','EXPIRED','WRONG_ITEM','OTHER')),
  primary key (return_id, order_line_id)
);
create index return_request_customer_keyset on return_request (customer_id, created_at desc, id desc);
\`\`\`

The idempotency key for the \`POST\` lives in the same \`idempotency_key\` table as payments: \`(client_id, key)\`, a request fingerprint and the stored response.

#### Concurrency and money

Creating a return runs in one transaction: lock the order row with \`select ... from orders where id = ? and customer_id = ? for update\` (no row means \`404\`), check the delivery time against the window, sum the quantities of earlier non-rejected returns per line, reject with \`422\` if delivered minus returned is too small, then insert. A second request for the same order waits on the lock, sees the first return, and gets \`422\`. A \`check\` constraint cannot enforce this, because the rule spans several rows.

The refund is asynchronous. The pickup transition writes a \`ReturnPickedUp\` event to the outbox in the same transaction. payment-service consumes it idempotently and calls PaySetu's refund API with an idempotency key derived from the return's \`public_id\`, so redeliveries and retries cannot refund twice. Until the webhook arrives, \`GET /returns/{id}\` shows \`"refund": {"status": "PENDING"}\`, and a daily reconciliation compares PaySetu's refunds with \`REFUNDED\` returns.

#### Security and tests

Customers reach returns only through queries filtered by \`customer_id\` from the token, so another customer's return is \`404\`. Staff and rider actions need their scopes. Tests: one per status code above, a concurrency test with two simultaneous returns of the last item (one \`201\`, one \`422\`), an ownership test with Rohan's token on Ananya's order, and a contract test for the \`ReturnPickedUp\` event.`,
  },
  {
    id: 'ex-idempotent-payments',
    title: 'An idempotent POST /payments',
    minutes: 35,
    modules: ['m04', 'm05', 'm07', 'm11'],
    brief: `payment-service exposes \`POST /payments\`, which collects a UPI payment for an order through PaySetu. Mobile networks drop responses, the app retries, and PaySetu sometimes answers after the client has given up. Make the endpoint idempotent: whatever the client, the network or a crash does, a customer is charged at most once per payment attempt, and every retry gets a useful answer.

Write the request contract, the table, and the controller or service logic, in Spring Boot 4.2 with \`JdbcClient\`, and walk through the crash windows. The concept question is in the bank as [How do you make a payment POST idempotent?](#/interview/q/iq-rest-15); here you write it.`,
    asks: [
      'Who creates the idempotency key, what is it scoped to, and how long is it kept?',
      'How do you make sure exactly one of two simultaneous requests does the work?',
      'What does a retry receive while the first request runs, after it finished, and with a different body?',
      'What happens if the service crashes after PaySetu charged but before your database commit?',
      'What is the database guard behind the idempotency key?',
    ],
    checklist: [
      'The client creates one key per payment attempt (a UUID in the `Idempotency-Key` header) and reuses it on every retry; a missing key gets `400`.',
      'The key is scoped to the authenticated client and stored with a fingerprint of method, path and canonical body.',
      'The claim is a single `insert ... on conflict do nothing`, committed before any work, never a select followed by an insert.',
      'Retries get `409` with `Retry-After` while in progress, the stored status and body after completion, and `422` for a different body.',
      'The PaySetu call runs outside any database transaction and carries the same key, so PaySetu deduplicates too.',
      'The crash window is handled with a lease and recovery that asks PaySetu by key, instead of charging again.',
      'A partial unique index allows one capture per order; keys expire after 24 hours; a daily reconciliation runs.',
      'Tests: concurrent duplicates, replay, fingerprint mismatch, a timeout from a slow PaySetu stub, and a crash after the charge.',
    ],
    model: `#### Contract

\`POST /payments\` with \`Idempotency-Key: "8e03978e-40d5-43e8-bc93-6894a57f9324"\` and \`{"orderNumber": "RR-PNQ-2027-000123", "amount": "60.00", "upiId": "ananya@paysetu"}\`. Responses: \`201\` with the payment; \`400\` without a key; \`409\` and \`Retry-After: 1\` while the first request runs; the stored \`201\` with \`Idempotent-Replayed: true\` after it finished; \`422\` if the key comes back with a different body. All errors are problem details. This follows the IETF draft *The Idempotency-Key HTTP Header Field* (still an Internet-Draft), as in [lesson 4.5](#/learn/m04/l4-5).

#### Table

\`\`\`sql
create table idempotency_key (
  client_id       text        not null,
  key             text        not null,
  request_hash    text        not null,                 -- SHA-256 of method, path and canonical body
  status          text        not null check (status in ('IN_PROGRESS','COMPLETED')),
  locked_until    timestamptz not null,                 -- lease for the owner of the work
  response_status int,
  response_body   text,
  created_at      timestamptz not null default now(),   -- purged after 24 hours
  primary key (client_id, key)
);
create unique index one_capture_per_order on payment (order_number) where status = 'CAPTURED';
\`\`\`

#### The flow

\`\`\`java
@PostMapping("/payments")
ResponseEntity<String> pay(@AuthenticationPrincipal Jwt jwt,
                           @RequestHeader("Idempotency-Key") String key, @RequestBody String body) {
    String client = jwt.getSubject();
    String hash = Fingerprint.of("POST", "/payments", body);        // canonical JSON, then SHA-256
    int claimed = jdbc.sql("""
            insert into idempotency_key (client_id, key, request_hash, status, locked_until)
            values (:c, :k, :h, 'IN_PROGRESS', now() + interval '30 seconds')
            on conflict do nothing""")
        .param("c", client).param("k", key).param("h", hash).update();  // auto-commit: visible to retries at once
    if (claimed == 0) return replayOrRecover(client, key, hash);       // 422, 409 with Retry-After, or the stored answer
    PaymentRequest request = json.readValue(body, PaymentRequest.class);
    Charge charge = paySetu.collect(request, key);                    // same key to PaySetu, 1 s timeout, no database transaction open
    return payments.complete(client, key, request, charge);           // one transaction: payment row, stored response, COMPLETED
}
\`\`\`

#### Crash windows

- **Crash before the PaySetu call:** the row stays \`IN_PROGRESS\` until \`locked_until\`. A retry after the lease takes the row over with a conditional update (\`where locked_until < now()\`), asks PaySetu whether a charge exists for this key, finds none, and charges.
- **Crash after PaySetu charged, before the commit:** the same takeover asks PaySetu by key, finds the charge and records it, so the customer is not charged again. PaySetu's own deduplication of the key is a second guard.
- **PaySetu timed out:** the outcome is unknown, so the payment is \`PENDING\`, not failed; the webhook or a status query settles it.
- **A failure before any money moved,** such as a validation error from PaySetu: mark the key retryable or delete it, so the client can try again.

The partial unique index is the last line: even a bug in this code cannot record two captures for one order. Redis with \`SET NX PX\` can sit in front as a fast guard, but the authoritative record lives next to the payment rows, because a Redis failover can lose a key written moments before.

#### Tests

Twenty concurrent requests with one key produce one PaySetu charge and nineteen \`409\`s or replays; a replay returns the stored body byte for byte; a different amount gets \`422\`; a WireMock PaySetu that answers after 1.5 s produces \`PENDING\` and no second charge; a test kills the flow after the charge and checks that recovery records it.`,
  },
  {
    id: 'ex-rate-limit-filter',
    title: 'A rate-limiting filter',
    minutes: 30,
    modules: ['m07', 'm04', 'm08', 'm11'],
    brief: `During the IPL final a scraper and a buggy app release hammered catalogue-service, and OTP requests are a cost and abuse problem all year. Write a servlet filter for a Spring Boot 4.2 service that limits requests per customer with a token bucket shared by all pods, answers refused requests correctly, and degrades sensibly when Valkey is unavailable.

Show where the filter sits in the filter chain, the key you limit on, the Valkey side, the response, and the tests. The gateway also has coarse limits; this filter enforces per-endpoint business limits. Related bank question: [How should an API tell a client it is rate limited?](#/interview/q/iq-rest-14)`,
    asks: [
      'Which algorithm do you choose, and why not a fixed window?',
      'What do you key the bucket on, and why not the IP address?',
      'Where does the filter sit relative to Spring Security, and why?',
      'What exactly does a refused request receive?',
      'What happens when Valkey is down?',
    ],
    checklist: [
      'A token bucket (capacity and refill rate) evaluated atomically in one Lua script, with `redis.call(\'TIME\')` as the clock.',
      'The bucket keyed by the authenticated customer (`sub`) or API key, per endpoint group, never by IP address alone.',
      'The filter registered after authentication, so it can see the principal, with a coarse per-IP limit at the gateway for anonymous traffic.',
      'Refusals answered with `429 Too Many Requests`, `Retry-After` and a problem detail, optionally the draft `RateLimit` headers.',
      'A conscious failure mode per endpoint group: fail open for product reads, fail closed for OTP sends, with a short timeout on the Valkey call.',
      'Limits from `@ConfigurationProperties`, not constants, and metrics for allowed and refused requests per group.',
      'Tests for burst, refill, separate customers, the `429` body and the Valkey-down behaviour.',
    ],
    model: `#### Algorithm and key

A token bucket allows short bursts up to its capacity and enforces an average rate, and stores one small hash per key. A fixed window (\`INCR\` plus \`EXPIRE\`) is simpler but lets a client send twice the limit across a window boundary; a sliding log is exact but stores an entry per request. Key the bucket by the token's \`sub\` and an endpoint group, such as \`rl:otp:8d3e3c5a-...\`: behind a mobile carrier's NAT, thousands of customers share one IP address.

#### The script

\`\`\`text
-- KEYS[1] = bucket key; ARGV[1] = capacity, ARGV[2] = tokens per second
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local b = redis.call('HMGET', KEYS[1], 'tokens', 'updated')
local cap, rate = tonumber(ARGV[1]), tonumber(ARGV[2])
local tokens = tonumber(b[1]) or cap
local updated = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - updated) * rate / 1000)
local allowed = 0
if tokens >= 1 then tokens = tokens - 1; allowed = 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'updated', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000) + 1000)
return { allowed, math.ceil((1 - tokens) / rate) }
\`\`\`

The script runs as one unit on the server, so two pods cannot both take the last token, and \`TIME\` makes every pod use the server's clock. Spring Data Redis sends it with \`EVALSHA\` through a \`RedisScript\`. The expiry removes idle buckets.

#### The filter

\`\`\`java
@Component
class RateLimitFilter extends OncePerRequestFilter {
    private final StringRedisTemplate redis;
    private final RedisScript<List<Long>> bucket;
    private final RateLimits limits;                 // @ConfigurationProperties("rasoi.rate-limits")

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        RateLimits.Group group = limits.groupFor(req);                // e.g. otp: capacity 3, 1 token per 60 s
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (group == null || auth == null || !auth.isAuthenticated()) { chain.doFilter(req, res); return; }
        List<Long> r;
        try {
            r = redis.execute(bucket, List.of("rl:" + group.name() + ":" + auth.getName()),
                    String.valueOf(group.capacity()), String.valueOf(group.tokensPerSecond()));
        } catch (DataAccessException valkeyDown) {
            if (group.failOpen()) { chain.doFilter(req, res); return; }
            r = List.of(0L, 60L);                                       // fail closed, e.g. for OTP sends
        }
        if (r.get(0) == 1L) { chain.doFilter(req, res); return; }
        res.setStatus(429);
        res.setHeader("Retry-After", String.valueOf(Math.max(1, r.get(1))));
        res.setContentType("application/problem+json");
        res.getWriter().write("""
            {"type":"https://api.rasoirush.in/problems/rate-limited","title":"Too many requests","status":429}""");
    }
}
\`\`\`

Register it inside the security chain after authentication, with \`http.addFilterAfter(rateLimitFilter, BearerTokenAuthenticationFilter.class)\`, and stop Boot from also registering it as a plain servlet filter (a \`FilterRegistrationBean\` with \`setEnabled(false)\`), so it runs once, with the principal known. Anonymous traffic is limited per IP at the gateway instead.

#### Decisions to say aloud

Product reads fail open: a Valkey outage should not take the catalogue down. OTP sends fail closed, because an attacker would love an unlimited SMS sender. The Valkey client has a short command timeout (about 50 ms), so a slow Valkey cannot slow every request. Refused requests take no token, so a client that backs off recovers at the refill rate. Count allowed and refused requests per group as metrics, and alert on refusal spikes, which usually mean a scraper or a broken retry loop in a new app release.

#### Tests

A burst of capacity plus two requests gives exactly two \`429\`s with \`Retry-After\`; after the refill interval one more request passes; two customers have separate buckets; the \`429\` body is a problem detail; with Valkey stopped (Testcontainers), product reads pass and OTP sends are refused.`,
  },
  {
    id: 'ex-modulith-split',
    title: 'Split a "god service" into Spring Modulith modules',
    minutes: 40,
    modules: ['m11', 'm02', 'm06', 'm09'],
    brief: `After launch week, Rasoi Rush's original \`rasoi-backend\` does everything: catalogue, stock, orders, payments and SMS. Its \`OrderService\` has 2,400 lines, calls \`StockLedger\` and \`PaymentService\` directly, and \`PaymentService\` calls back into \`OrderService\` to mark orders paid. One PostgreSQL schema holds every table, and any class can query any table. Builds take 14 minutes, and every change seems to break something unrelated.

The team of eight does not want microservices yet. Plan and start the refactoring into a modular monolith with Spring Modulith 2.2: the module boundaries, how you find and remove the cycles, how modules talk, who owns which tables, how you test a module, and how you would extract one service later if needed.`,
    asks: [
      'How do you decide the module boundaries?',
      'How do you find the current violations, and in which order do you remove them?',
      'How do the order and payment modules talk without a cycle?',
      'Who owns which tables, and how do you enforce it?',
      'How do you test one module, and how would you extract it into a service later?',
    ],
    checklist: [
      'Boundaries drawn along business capabilities (catalogue, inventory, order, payment, notification), not technical layers.',
      'A first `ApplicationModules.of(...).verify()` run used as the to-do list of violations: cycles, internal types, undeclared dependencies.',
      'Internal types moved to `internal` sub-packages, with a small API per module and `allowedDependencies` declared in `package-info.java`.',
      'The order-payment cycle broken with an event (`OrderPaid` or `PaymentCaptured`) and `@ApplicationModuleListener`, backed by the event publication registry.',
      'One schema and one Flyway location per module, no cross-module joins, reads through the owning module\'s API.',
      '`@ApplicationModuleTest` per module, `verify()` as a test that fails the build, and `Documenter` diagrams in the README.',
      'An incremental plan, one module at a time behind green tests, and extraction triggers with a strangler-fig route at the gateway.',
    ],
    model: `#### Boundaries

Start from the business capabilities and the words people use, not from layers: \`catalogue\` (products, prices), \`inventory\` (stock per store, reservations), \`order\` (orders and the place-order flow), \`payment\` (PaySetu collect, refunds, webhooks) and \`notification\` (SMS, push). Each becomes a direct sub-package of the application package, \`in.rasoirush.catalogue\` and so on, which is what Spring Modulith treats as an application module. Everything a module does not want others to use moves to \`internal\`, for example \`in.rasoirush.inventory.internal.StockLedger\`.

#### Finding and removing violations

Add the test first and let it fail:

\`\`\`java
class ModularityTest {
    @Test
    void modulesRespectTheirBoundaries() {
        ApplicationModules.of(RasoiRushApplication.class).verify();
    }
}
\`\`\`

The first report is the to-do list. In the course's recorded run of a tangled version, it showed a cycle between \`order\` and \`payment\` (constructor parameters, fields and calls in both directions), \`catalogue\` calling \`inventory\` although it declared no dependencies, and \`order\` reaching into \`inventory.internal.StockLedger\` ([lesson 11.1](#/learn/m11/l11-1)). Fix them in this order: cycles first, because they block everything else; then references to internal types, replaced by calls to the module's API (\`InventoryService.reserve(...)\`); then declare what remains in each module's \`package-info.java\`, for example \`@ApplicationModule(allowedDependencies = "order")\` for payment, or \`allowedDependencies = {}\` for catalogue. While a large module is being untangled, \`@ApplicationModule(type = Type.OPEN)\` relaxes the internal-type rule temporarily. Keep the test green after every step; never fix twenty violations in one pull request.

#### Breaking the order and payment cycle

Payment must not call order back. Payment publishes \`PaymentCaptured(orderId, paysetuRef)\` and order reacts:

\`\`\`java
@ApplicationModuleListener                       // async, after commit, in its own transaction
void on(PaymentCaptured event) {
    orders.markPaid(event.orderId());
}
\`\`\`

With \`spring-modulith-starter-jdbc\`, the event publication registry stores each publication in \`event_publication\` in the same transaction as the payment, so a crash between the commit and the listener loses nothing: incomplete publications can be resubmitted, and Modulith 2.2 also marks publications that keep failing as abandoned ([lesson 11.2](#/learn/m11/l11-2)). The order module now depends on payment's event type only, and payment depends on nothing in order, so the cycle is gone.

#### Data ownership

Each module gets its own schema (\`catalogue\`, \`inventory\`, \`orders\`, \`payments\`, \`notifications\`) and its own Flyway location, and no SQL may join across schemas. A module that needs another module's data asks its API or keeps its own copy from events. Enforce it with database roles if the team wants a hard stop, and with an ArchUnit rule that repository classes live only in \`internal\` packages. Moving existing tables is an expand-and-contract migration, one module at a time.

#### Testing and documentation

\`@ApplicationModuleTest\` starts one module (\`STANDALONE\` by default, or \`DIRECT_DEPENDENCIES\`), with other modules' beans replaced by \`@MockitoBean\`, and \`AssertablePublishedEvents\` checks that placing an order publishes \`OrderPlaced\`. The module tests replace much of the slow full-context suite, which is where the 14-minute build goes. \`Documenter\` writes C4 component diagrams from the same model into the README, so the picture cannot drift from the code.

#### Extracting a service later

Extraction needs a concrete reason: catalogue reads at the IPL final scale fifty times while payments do not, or PaySetu's integration needs its own release cadence and audit. Then the module's events are externalised to Kafka (\`@Externalized\`), its schema moves with it, the gateway routes its endpoints to the new service (the strangler fig), and the module's API becomes an HTTP interface client. Because the boundary already exists and is verified, extraction is a deployment change, not a rewrite. Each extraction adds a pipeline, dashboards, an on-call rotation and a contract test, so the plan lists those costs next to the trigger.`,
  },
];

const mocks = [
  {
    id: 'screen',
    title: 'Technical screen',
    minutes: 45,
    intro: `The first technical round at most product companies: five questions drawn from the bank, one each on Java, Spring, JPA and data, API design and a production scenario, with follow-ups. Answer each in about two minutes and leave the rest of the part for the interviewer's "why" and "what breaks". A friend can play the interviewer from the model answers.`,
    structure: [
      { title: 'Introductions', minutes: 2, note: 'Give the 90-second version of your story: role, strengths, one project with two measured results, why this role. Model: [Tell me about yourself](#/interview/q/iq-behavioural-02).' },
      { title: 'Core Java and concurrency', minutes: 8, note: 'One question and its follow-ups. Draw first if it helps, then the headline, the mechanism and a number you have seen.', pick: { cats: ['java', 'concurrency'], n: 1 } },
      { title: 'Spring and Boot internals', minutes: 8, note: 'One question and its follow-ups. Name the real classes and the order of events.', pick: { cats: ['spring'], n: 1 } },
      { title: 'SQL, JPA and transactions', minutes: 8, note: 'One question and its follow-ups. Say what SQL actually runs.', pick: { cats: ['data'], n: 1 } },
      { title: 'API design', minutes: 8, note: 'One question and its follow-ups. Give status codes, headers and the failure cases, not only the happy path.', pick: { cats: ['rest'], n: 1 } },
      { title: 'One production scenario', minutes: 9, note: 'Think aloud: mitigate first, then scope, hypotheses and the evidence that would confirm each.', pick: { cats: ['scenarios'], n: 1 } },
      { title: 'Your questions', minutes: 2, note: 'Ask one or two questions about how the team builds and runs its services. Ideas: [questions to ask](#/interview/q/iq-behavioural-11).' },
    ],
  },
  {
    id: 'deep-dive',
    title: 'Back-end deep dive',
    minutes: 60,
    intro: `The round that decides the level: a walkthrough of your capstone, three of your decisions drilled, one failure story, then your questions. It is the 60-minute mock of the [final checkpoint](#/learn/m13/closing). Ask a friend or colleague to play the interviewer and interrupt, or record yourself and score the recording.`,
    structure: [
      { title: 'Capstone pitch', minutes: 10, note: 'Ten minutes, uninterrupted, with your C4 container diagram: context, architecture, three decisions, a failure, results and what next, as in [lesson 13.4](#/learn/m13/l13-4).', pick: { capstone: true } },
      { title: 'Three decisions drilled', minutes: 30, note: 'Answer each question below about your own capstone, as a decision: the options, the criteria, your choice, its cost and what would change it. The interviewer keeps asking "why", "what would break" and "how did you measure it".', pick: { cats: ['micro'], n: 3 } },
      { title: 'One failure story', minutes: 10, note: 'Tell me about a production problem you diagnosed and what you changed afterwards: STAR plus "afterwards", about two minutes, then follow-ups. Model: [question 33](#/interview/q/iq-behavioural-01); your drafts: [STAR stories](#/interview/star).' },
      { title: 'Your questions', minutes: 5, note: 'Two or three questions about on-call, testing and growth. Listen to the answers. Ideas: [questions to ask](#/interview/q/iq-behavioural-11).' },
      { title: 'Scoring', minutes: 5, note: 'Score the five dimensions below from the recording or your partner\'s notes. A mean of 3 or more suggests SDE-2 readiness.' },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    minutes: 30,
    intro: `Two production incidents, thinking aloud. Interviewers score the method more than the answer: mitigate first, scope the problem, state hypotheses with the evidence that would confirm them, test the cheapest first, then fix and prevent. Commit to a root cause before you reveal it.`,
    structure: [
      { title: 'Two drills, thinking aloud', minutes: 26, note: 'Open each drill and work it for about 13 minutes. Say your predictions as well as your actions: "if it is the pool, acquire time will be high".', pick: { drills: 2 } },
      { title: 'Debrief', minutes: 4, note: 'Compare your notes with each drill\'s root cause and debrief, note the evidence you did not ask for, then score yourself below.' },
    ],
  },
  {
    id: 'behavioural',
    title: 'Behavioural',
    minutes: 30,
    intro: `Four STAR stories, one per theme: ownership, conflict, failure and learning. Each story takes one to two minutes; the rest of each part is follow-ups such as "what would you do differently?" and "what did the other person think?". Use stories from your capstone and labs, or from your work at TCS without confidential details, and say honestly where each one happened.`,
    structure: [
      { title: 'Ownership', minutes: 6, note: 'Tell me about a time you took ownership of a problem from start to finish. Model: [ownership](#/interview/q/iq-behavioural-03).' },
      { title: 'Conflict', minutes: 6, note: 'Tell me about a conflict with a colleague and how you handled it. Model: [conflict](#/interview/q/iq-behavioural-05).' },
      { title: 'Failure', minutes: 6, note: 'Tell me about a mistake you made and what you learnt from it. Model: [a mistake](#/interview/q/iq-behavioural-04).' },
      { title: 'Learning', minutes: 6, note: 'Tell me about something you had to learn quickly, and how you went about it. Model: [learning](#/interview/q/iq-behavioural-08).' },
      { title: 'Your questions and scoring', minutes: 6, note: 'Ask two questions, then score yourself below. For behavioural rounds, "production awareness" means the stakes and the "afterwards" in your stories.' },
    ],
  },
];

const rubric = {
  scale: `Score each dimension from 1 to 4, from a recording if you can. **1, missed it:** wrong, or no real answer. **2, partly:** on the right track, with gaps an interviewer would probe. **3, solid:** correct and complete enough to pass most rounds. **4, interview-ready:** what a strong SDE-2 says, precise and grounded in evidence. Score what you said, not what you knew.`,
  dimensions: [
    {
      id: 'correctness',
      title: 'Correctness',
      desc: `The facts, names, defaults and numbers are right for the versions you claim: Java 25, Spring Boot 4.2, PostgreSQL 19.`,
      two: `Mostly right, with one wrong default or a nearly-true claim: "\`@Transactional\` rolls back on every exception."`,
      four: `Right, with the real names and defaults: "it rolls back on \`RuntimeException\` and \`Error\`; a checked exception commits unless \`rollbackFor\` says otherwise."`,
    },
    {
      id: 'depth',
      title: 'Depth (explains why)',
      desc: `You explain why it behaves that way, from the mechanism, not only what happens.`,
      two: `Describes the effect: "self-invocation skips the transaction."`,
      four: `Derives it: "the transaction lives in a proxy's interceptor, and a call on \`this\` never goes through the proxy, so no interceptor runs."`,
    },
    {
      id: 'tradeoffs',
      title: 'Trade-offs',
      desc: `You compare the options, name the cost of your choice, and say what would change it.`,
      two: `One option presented as the answer: "use a circuit breaker."`,
      four: `"A breaker stops calls to a failing PaySetu; a bulkhead caps a slow one. I use both, accept that some checkouts fail fast during an outage, and would revisit the thresholds if declines started opening it."`,
    },
    {
      id: 'production',
      title: 'Production awareness',
      desc: `You name the failure you would see in production, how you would notice it, and what protects against it.`,
      two: `No failure mentioned, or "it depends on the load."`,
      four: `"With virtual threads the pool becomes the queue; I would see \`hikaricp.connections.pending\` climb before the first timeout, so I alert on it and shed with a \`503\`."`,
    },
    {
      id: 'communication',
      title: 'Communication',
      desc: `A headline first, then a clear order, one picture where it helps, and stopping on time so the interviewer can steer.`,
      two: `Long and unordered, with many fillers, and an answer that circles back without a headline.`,
      four: `"Short answer: optimistic locking. Here is why, in three steps," a 20-second sketch, the trade-off, then "I can go into the SQL if useful."`,
    },
  ],
  guidance: `A mean of 3 or more across the five dimensions in the **back-end deep dive** suggests SDE-2 readiness. For any dimension at 2 or below, go back to the matching practice before the next mock: internals in [lesson 13.2](#/learn/m13/l13-2), production scenarios and trade-offs in [lesson 13.3](#/learn/m13/l13-3), stories in [lesson 13.4](#/learn/m13/l13-4). Book the next mock within a week. Scores from a recording are more honest than scores from memory, and a partner who scores independently is better still: compare your scores and discuss the gaps.`,
};

const star = [
  {
    id: 'star-oversell',
    title: 'The Diwali oversell',
    project: 'P2',
    prompt: `Answers **ownership** and **testing a concurrency fix**: "tell me about a hard bug", "how do you know your fix works?". Use your inventory-service lab. Numbers to say: 200 concurrent reservations, 10 runs, 0 oversells, and the negative control that failed.`,
    template: `- **Situation:** the sale, the store, the item, how many customers at once.
- **Task:** what you owned and the guarantee you had to give.
- **Action:** the test you wrote first, the version that failed it, the change in SQL, how you checked it.
- **Result:** runs, oversells, successes, and the negative control.
- **Afterwards:** the habit you kept.`,
    example: `In my inventory-service lab, the Diwali sale scenario has two hundred customers buying the last fifty packs of toned milk at the Baner store at the same moment. I owned the reservation code, and the guarantee was that stock never goes below zero, whatever the timing.

I wrote the test before the fix: two hundred reservations on virtual threads, then assert the final stock and the number of successes. My first version read the stock in Java and wrote it back, and the test caught it overselling, which proved the test could fail. I replaced the read-modify-write with one conditional update, \`units = units - :qty where units >= :qty\`, and checked the row count, so PostgreSQL decides under its row lock.

Across ten runs of 200 concurrent reservations there were zero oversells and exactly fifty successes each time, and the old version, kept in the suite as a negative control, failed the same test. Since then every concurrency fix I write comes with a test that the unfixed version fails.`,
  },
  {
    id: 'star-order-leak',
    title: 'The leaked order list',
    project: 'P2',
    prompt: `Answers **a mistake you made** and **what you learnt**. Use your security lab: an endpoint that checked the login but not the owner (BOLA). Numbers to say: 15 security tests, an ownership test on every endpoint that takes an ID.`,
    template: `- **Situation:** the feature and why you believed it was secure.
- **Task:** the review you did before calling it done.
- **Action:** how you found the hole, the failing test, the fix in the query, the sweep over other endpoints.
- **Result:** the tests that now exist and what the build enforces.
- **Afterwards:** the question you now ask before writing an endpoint.`,
    example: `When I added order tracking to my capstone, the endpoint required a valid token, and I thought that made it secure. Before calling it done, I checked every endpoint against the OWASP API Security Top 10.

The first item caught my own mistake: I checked who the caller was, but not whether the order was theirs. Any customer could read Ananya's order, with her phone number and Baner address, by changing the order number in the URL. I wrote the failing test first, Rohan's token asking for Ananya's order, then moved the ownership check into the query so that a stranger gets \`404\`, and repeated the test for every endpoint that takes an ID.

The suite now has fifteen security tests, including expired tokens, wrong audiences and object-level checks, and the build fails when an ID endpoint has no ownership test. What I learnt is that authentication is the easy half: I now ask "who may read this?" before I write an endpoint.`,
  },
  {
    id: 'star-stampede',
    title: 'The cache stampede',
    project: 'P1',
    prompt: `Answers **technical depth** and **measuring before fixing**: "tell me about a performance problem", "something that surprised you". Use your caching lab. Numbers to say: 100 concurrent requests on a cold cache, database loads from 100 to 1, and 200 keys spread over 97 seconds with TTL jitter.`,
    template: `- **Situation:** the hot product, the cache, the peak.
- **Task:** the question you wanted answered before changing anything.
- **Action:** the measurement, the surprise, the per-key fix, the local cache and the jitter.
- **Result:** database loads before and after, and the expiry spread.
- **Afterwards:** what you now measure before trusting a cache setting.`,
    example: `In my catalogue service, toned milk is the hottest product at the evening peak, cached in Valkey for ten minutes. I wanted to know what happens at the moment that key expires, before anything went wrong in front of customers.

I measured it: a hundred concurrent requests on a cold cache. With plain cache annotations, all hundred went to PostgreSQL, and setting \`sync = true\` did not help with Spring Data Redis's default cache writer, which surprised me, so I read why: since 3.4 it hands the load to a writer that does not lock. I added a per-key lock with \`SET NX PX\`, so one request loads while the others wait for its result, kept a short Caffeine cache in each pod for the hot key, and added random jitter to expiry times.

Database loads for those hundred requests fell from 100 to 1, and two hundred keys cached together now expire across 97 different seconds instead of one. Since then I measure a cache's worst moment, a cold start or a mass expiry, before I trust its settings.`,
  },
  {
    id: 'star-double-charge',
    title: 'The double charge',
    project: 'P3',
    prompt: `Answers **ownership across services** and **a bug with real stakes**. Use your saga lab: ₹120 charged for a ₹60 order under a slowed PaySetu. Numbers to say: 27 PaySetu calls for one request before, at most 3 after, and 0 double charges in a 1,000-order chaos run.`,
    template: `- **Situation:** the load test, the slowed provider, the wrong charge.
- **Task:** what you set out to guarantee: impossible, not unlikely.
- **Action:** the trace, the retry layers, the timeout with an unknown outcome, the key end to end, one retry layer, the outbox.
- **Result:** calls per request, chaos-run result.
- **Afterwards:** the three questions you ask about every retry.`,
    example: `While I load-tested my capstone's payment flow with PaySetu's sandbox slowed down, Ananya's ₹60 test order was charged ₹120. Nothing had crashed, so it was tempting to blame the sandbox; I decided to find how one tap became two charges and to make a repeat impossible.

The trace showed retries at three layers, gateway, order-service and payment-service, two each, so one request could become 27 calls to a struggling provider. A one-second client timeout against PaySetu's 1.5 seconds meant the first charge succeeded while my service recorded a failure and sent a fresh request. I kept a single retry layer next to PaySetu, with back-off and jitter, and made the collect call idempotent: a key created once per order, claimed in PostgreSQL before any work and passed on to PaySetu. Events moved to an outbox, and consumers skip duplicates by event ID.

One request now makes at most three PaySetu calls, and the chaos run over 1,000 orders, with a relay crash, duplicate deliveries and payment timeouts, ended with zero double charges. For every retry I now ask which layer owns it, what its budget is, and which key protects it.`,
  },
  {
    id: 'star-p99-release',
    title: 'p99 doubled after a release',
    project: 'P4',
    prompt: `The answer to **"tell me about a production problem you diagnosed and what you changed afterwards"**, the most important behavioural question. Say where it happened: in your capstone, under a load test you designed. Numbers to say: p99 from 85 to 163 ms at 230 checkouts a second, a 42 ms hold time, 9.7 of 10 connections busy.`,
    template: `- **Situation:** the release, the load, the symptom with numbers, and where it happened.
- **Task:** your role: restore first, then cause, then prevention.
- **Action:** the rollback, the side-by-side comparison, the pool timers, the thread dump, the diff.
- **Result:** the fix and the number after it.
- **Afterwards:** the alert, the review rule, the CI test, and what you learnt.`,
    example: `In my capstone, under a load test I designed, release 42 of order-service took checkout p99 from 85 to 163 milliseconds at 230 checkouts a second, with no errors. I was on call for my own system, so I restored latency first and then went after the cause.

I rolled back, then ran both releases under the same load. HikariCP's usage timer showed each request holding a connection for 42 milliseconds instead of under one, and the acquire timer showed requests waiting 35 milliseconds for one: 230 a second times 42 milliseconds is 9.7 busy connections out of 10. A thread dump taken while PaySetu was slow had ten threads holding connections inside the PaySetu client and twenty waiting. The diff showed one new \`@Transactional\` around the whole checkout, network call included.

Moving the PaySetu call out of the transaction, with a \`PENDING\` status and an idempotency key protecting the order, brought p99 back to 85. Afterwards I added an alert on acquire time, a review question about remote calls inside transactions, and a CI load test that fails if p99 doubles. The lesson I took: build the latency-by-release panel before the release, not after.`,
  },
  {
    id: 'star-tcs-disagreement',
    title: 'A disagreement resolved with evidence (TCS)',
    project: null,
    prompt: `Answers **a technical disagreement** and **influencing with data**. The capstone has no colleagues, so use your work at TCS: a time you disagreed with a plan and changed it, or failed to, through a small demonstration rather than argument. Remove client names, internal numbers and code.`,
    template: `- **Situation:** the plan, who owned it and why it made sense to them.
- **Task:** what you wanted to change and why it mattered.
- **Action:** the evidence you built, how you showed it, how you addressed their real concern.
- **Result:** what was decided, and who decided it.
- **Afterwards:** what you do differently when you disagree now.`,
    example: `*An illustration of the shape: tell your own disagreement, with your own facts.*

While preparing a Spring Boot module for a training batch at TCS, I disagreed with its sample project, which ran integration tests on in-memory H2. The module's owner liked it: fast, no set-up, nothing for trainees to install.

I thought it taught a habit that breaks in real projects, but an opinion would not change a working plan, so I built a short demonstration. A query with a \`jsonb\` operator from the sample application would not run on H2 at all, and a row-locking test passed on H2 without exercising PostgreSQL's locking. Then I ran the same tests against PostgreSQL with Testcontainers and showed the start-up cost honestly, because speed was the owner's real concern.

We kept fast unit tests without a database and moved repository tests to Testcontainers with one shared container per run. The owner made the call; I made the trade-off visible. Now when I disagree, I bring a small reproducible example and the cost of my own proposal.`,
  },
  {
    id: 'star-tcs-influence',
    title: 'Changing how others work (TCS)',
    project: null,
    prompt: `Answers **influence without authority** and **mentoring**. Your training role is a strong source: a time you noticed a repeated problem, improved it in your own sessions first, and others adopted it. Remove client names and internal numbers.`,
    template: `- **Situation:** the repeated problem and who it affected.
- **Task:** what you could change, given that you had no authority over others.
- **Action:** the small experiment in your own area, how you helped the people who struggled, how you shared it.
- **Result:** what changed, how you know, who adopted it.
- **Afterwards:** what you learnt about influence.`,
    example: `*An illustration of the shape: tell your own example, with your own facts.*

In my training role at TCS, I saw the same code-review comments in every batch: methods doing three things, swallowed exceptions, tests that asserted nothing. Each trainer explained them again from scratch.

I could only change my own sessions, so I started there. I wrote a one-page review checklist with a short example of each problem and its fix, and had trainees review each other's code against it before I saw it. For the two who struggled most, I ran short sessions where they reviewed my deliberately flawed code, which made criticism feel safe.

By the end of the batch those comments had become rare in my reviews, and two trainees were giving useful reviews to others. I showed the checklist and some before-and-after reviews at our weekly trainers' meeting, two colleagues adopted it, and it became a shared document. What I learnt is that influence without authority starts with a visible result in your own work and a version others can copy.`,
  },
];

export default { drills, exercises, mocks, rubric, star };

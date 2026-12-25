// Lesson 12.5 · Load testing and tuning
export default {
  id: 'l12-5',
  num: '12.5',
  title: 'Load testing and tuning',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l5-2', 'l1-7', 'l12-1'],
  simple:
    'A load test sends a known amount of traffic to your service and measures how fast and how reliably it answers. How you send that traffic matters: real customers keep arriving even when the service slows down, so a test that politely waits for each answer hides the slowdowns you are looking for. Tuning then means finding the one resource that runs out first, often a connection pool, and deciding what happens to the requests it cannot serve.',
  analogy: {
    text:
      'Think of the booking counter at Pune station when the Tatkal window opens. A closed test is five travel agents who each step up only after their last ticket has printed: if the printer jams for two minutes, they wait, and the queue looks short. An open test is passengers arriving at 200 a minute whatever happens at the counter: a two-minute jam leaves 400 people in the hall, which is what the station master must plan for. The hall is the connection pool\'s queue, and a well-run counter closes the hall door when it is full instead of letting everyone wait until their train has left.',
    limit:
      'The analogy breaks at retries: real passengers give up and go home, while clients with automatic retries rejoin the queue at once and make the overload worse.',
  },
  how: `#### Closed and open models

A *closed* model has a fixed number of virtual users (VUs), each sending its next request only after the previous answer; k6's \`constant-vus\` executor works this way. Its throughput depends on the service: when the service slows down, the test sends less. An *open* model schedules arrivals, for example 200 requests a second with \`constant-arrival-rate\`, whatever happened to earlier requests, which is how independent customers behave. When the service slows, an open test needs more requests in flight, so it needs enough VUs; k6 counts the iterations it could not start as \`dropped_iterations\`, printed as "never sent" in the runs below.

The recorded run froze catalogue-service search for 2 seconds in the middle of a 20-second test. The closed test with 5 VUs reported p95 and p99 of 21 ms and only 5 requests slower than 1 s, because during the freeze its five users were all waiting, so it sent nothing. The open test at 200 requests a second reported a p95 of 1,029 ms, a p99 of 1,821 ms and 208 requests slower than 1 s for the same freeze. This is *coordinated omission*: the load generator coordinates with the system under test and omits exactly the requests that would have met the stall. Measure latency with an open model at the arrival rate you expect; use a closed model only when you deliberately model a fixed population, such as 40 pickers with handheld scanners in one dark store.

{{diagram:l12-5-models}}

#### What to report

Report percentiles together with the rate, the duration and the error rate: "p95 52 ms, p99 70 ms at 400 requests a second for 10 minutes, 0.1% errors". An average hides the tail, and a maximum is a single event. Split latency by outcome: a 1 ms rejection and a 2-second timeout averaged together describe neither, which is why the recorded k6 script keeps one \`Trend\` per outcome. Tails add up across calls: if checkout makes five downstream calls in sequence, each slow for 1% of requests, then 1 − 0.99⁵, about 4.9% of checkouts, meet at least one slow call. Warm the service up before measuring, because the JIT compiles hot code only after many calls, and keep the load generator from starving: check its CPU, and run it on separate hardware for serious numbers.

#### Little's law and the pool

*Little's law* links three numbers: the average number of requests inside a system (L) equals their arrival rate (λ) times the average time each spends inside (W). The order-history query holds a database connection for about 50 ms, so 400 requests a second keep L = 400 × 0.05 = 20 connections busy on average, and a pool of 10 can serve at most 10 / 0.05 = 200 requests a second, whatever the thread model. The recorded run sent 400 order-history requests a second to order-service in four configurations:

| Configuration | Answered 200 OK | Failed or shed | What happened |
|---|---|---|---|
| Tomcat's 200 platform threads, pool of 10 | 3,422, p95 7.2 s | 72 pool timeouts; 506 never sent | the queue moved in front of Tomcat; 189 threads waited for connections |
| virtual threads, pool of 10 | 2,368, p95 2.1 s | 1,633 pool timeouts after 2 s | nothing limited concurrency: up to 802 requests waited for 10 connections |
| virtual threads, pool of 25, \`@ConcurrencyLimit(25)\` | 3,930, p95 52 ms | 71 shed, p95 6 ms | capacity 500/s; short bursts above 25 were rejected at once |
| the same at 800 requests a second | 4,774, p95 51 ms | 3,227 shed, p95 1 ms | overload became fast, honest 503s |

With platform threads, Tomcat's 200 worker threads (\`server.tomcat.threads.max\`) were an accidental limit. At most 190 requests could wait for a connection, so the pool rarely timed out; the overload appeared instead as seconds of queueing in front of Tomcat, which the service's own \`http.server.requests\` timer never measured, and as 506 requests k6 could not even start because all its VUs were waiting. With \`spring.threads.virtual.enabled=true\`, Boot runs each request on a new virtual thread and thread-pool properties stop applying, so all 400 requests a second reached HikariCP. The 2-second \`connection-timeout\` then turned the queue into failures: \`Connection is not available, request timed out after 2000ms (total=10, active=10, idle=0, waiting=553)\`.

{{diagram:l12-5-queues}}

#### Back-pressure and load shedding

Virtual threads make threads cheap; they do not make connections, CPU or PostgreSQL cheaper. So put the limit where the scarce resource is, and decide what happens beyond it. The recorded fix did three things. It sized the pool from Little's law with headroom: 25 for an average need of 20, while keeping instances times pool size under PostgreSQL's \`max_connections\` (100 by default). It limited concurrent calls to the repository method with Spring Framework 7's \`@ConcurrencyLimit(limitString = "\${orders.history.max-concurrent}", policy = ThrottlePolicy.REJECT)\`, enabled by \`@EnableResilientMethods\`, so the 26th concurrent call fails at once with \`InvocationRejectedException\`, mapped to \`503\` with \`Retry-After: 1\`. And it kept the pool's \`connection-timeout\` at 2 s instead of HikariCP's 30-second default, so no request waits longer than a customer would. The default policy, \`BLOCK\`, would queue callers instead; Framework 7.1.1 adds \`accessTimeout\` for a short bounded wait, which would absorb bursts like the 71 rejections at 400 requests a second. Refusing work you cannot finish, so that callers slow down, is *back-pressure*; a Resilience4j bulkhead (lesson 11.4) does the same with metrics and fallbacks.

#### A tuning loop

Change one thing at a time, at a fixed arrival rate, and record p95, p99 and the error rate with the saturation signals of every resource: CPU, GC pauses, \`hikaricp_connections_active\` and \`hikaricp_connections_pending\`, executor queues and the database's own wait events. The first resource to saturate is the one to fix; tuning anything else first changes nothing.`,
  diagrams: [
    {
      id: 'l12-5-models',
      type: 'timeline',
      title: 'The same 2-second freeze, seen by a closed and an open load test',
      desc:
        'Three lanes over three moments. Before the freeze, the service answers a search in about 20 ms; the closed test with 5 virtual users sends about 216 requests a second, and the open test sends 200 a second. During the 2-second freeze, the closed test\'s 5 users each wait for an answer and send nothing more, while the open test keeps sending, so about 400 requests arrive and queue. Afterwards the closed test reports a p99 of 21 ms with 5 slow requests, while the open test reports a p99 of 1,821 ms with 208 requests slower than one second.',
      lanes: [
        { id: 'svc', label: 'Service' },
        { id: 'closed', label: 'Closed: 5 VUs' },
        { id: 'open', label: 'Open: 200/s' },
      ],
      events: [
        { lane: 'svc', at: 0, label: 'search: 20 ms', kind: 'ok' },
        { lane: 'closed', at: 0, label: 'about 216 req/s', kind: 'ok' },
        { lane: 'open', at: 0, label: '200 req/s', kind: 'ok' },
        { lane: 'svc', at: 1, label: 'freeze: 2 s', kind: 'bad' },
        { lane: 'closed', at: 1, label: '5 requests wait, none sent', kind: 'wait' },
        { lane: 'open', at: 1, label: '400 arrive and queue', kind: 'wait' },
        { lane: 'closed', at: 2, label: 'p99 21 ms, 5 slow', kind: 'ok' },
        { lane: 'open', at: 2, label: 'p99 1,821 ms, 208 slow', kind: 'bad' },
      ],
    },
    {
      id: 'l12-5-queues',
      type: 'flow',
      title: 'Where the queue forms at 400 requests a second',
      desc:
        'Two rows. Top row, before: k6 sends 400 requests a second to Tomcat with 200 platform threads; excess requests queue in front of Tomcat, and up to 190 threads wait in HikariCP for one of 10 connections to PostgreSQL. Bottom row, after: Tomcat runs one virtual thread per request with no limit, a concurrency limit of 25 rejects the excess at once with HTTP 503 and Retry-After, and a pool of 25 connections serves the rest from PostgreSQL, where each order-history query holds a connection for about 50 ms.',
      cols: 5,
      rows: 2,
      cellW: 140,
      nodes: [
        { id: 'k1', label: 'k6', sub: '400 req/s', kind: 'actor', at: [0, 0] },
        { id: 'tc', label: 'Tomcat', sub: '200 threads: queue here', kind: 'danger', at: [1, 0] },
        { id: 'p1', label: 'HikariCP', sub: '10: up to 190 wait', kind: 'box', at: [2, 0] },
        { id: 'pg', label: 'PostgreSQL', sub: '50 ms a query', kind: 'store', at: [4, 0] },
        { id: 'k2', label: 'k6', sub: '400 req/s', kind: 'actor', at: [0, 1] },
        { id: 'vt', label: 'Tomcat', sub: 'a virtual thread each', kind: 'box', at: [1, 1] },
        { id: 'lim', label: 'Limit of 25', sub: 'else 503 at once', kind: 'note', at: [2, 1] },
        { id: 'p2', label: 'HikariCP', sub: 'pool of 25', kind: 'box', at: [3, 1] },
      ],
      edges: [
        { from: 'k1', to: 'tc', style: 'call' },
        { from: 'tc', to: 'p1', style: 'call' },
        { from: 'p1', to: 'pg', style: 'call' },
        { from: 'k2', to: 'vt', style: 'call' },
        { from: 'vt', to: 'lim', style: 'call' },
        { from: 'lim', to: 'p2', style: 'call' },
        { from: 'p2', to: 'pg', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs with k6 2.4.0. The first freezes catalogue-service for 2 seconds at the same moment of two 20-second tests, one closed (5 VUs) and one open (200 requests a second). The second drives order-service\'s order-history endpoint against PostgreSQL 19 at 400 requests a second in three configurations, then at 800, and reports each outcome separately with its own p95. A third tab, illustrative, writes the same open and closed workloads in Gatling\'s Java DSL.',
    tabs: [
      { label: 'Closed and open models', example: 'm12/l12-5/open-vs-closed' },
      { label: 'Virtual threads and the pool', example: 'm12/l12-5/pool-virtual-threads' },
      {
        label: 'Gatling (Java DSL)',
        illustrative: true,
        code: {
          lang: 'java',
          code: `import static io.gatling.javaapi.core.CoreDsl.*;
import static io.gatling.javaapi.http.HttpDsl.*;

import java.time.Duration;

import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.core.Simulation;
import io.gatling.javaapi.http.HttpProtocolBuilder;

public class OrderHistorySimulation extends Simulation {

    HttpProtocolBuilder protocol = http.baseUrl("http://localhost:8080");

    ScenarioBuilder history = scenario("order history")
            .exec(http("my orders").get("/customers/ananya/orders").check(status().is(200)));

    {
        setUp(history.injectOpen(constantUsersPerSec(400).during(Duration.ofMinutes(10))))   // open model
                .protocols(protocol)
                .assertions(global().responseTime().percentile(99.0).lt(300),
                            global().failedRequests().percent().lt(1.0));
        // closed model instead: history.injectClosed(constantConcurrentUsers(40).during(Duration.ofMinutes(10)))
    }
}`,
        },
        why: 'Gatling is the main alternative to k6; the course records its runs with k6 2.4.0, which is installed in the build sandbox, while Gatling is not.',
      },
    ],
    after:
      'In the first run, the closed test looks healthy (p99 21 ms) only because it stopped sending during the freeze; it even completed more requests, 4,315, than the open test\'s 4,001. The `max` of about 2 s in both shows that the freeze happened. In the second run, read the platform-thread line carefully: few pool timeouts, but a p95 of 7.2 s, and 506 requests k6 never sent because every VU was waiting. The pool was protected by Tomcat\'s 200 threads, and the queue sat where the service\'s own metrics could not see it. With virtual threads, the same pool produced 1,633 timeouts of about 2 s each and the exact HikariCP message that the interview answer below takes apart. The last two runs show what a limit at the resource buys: at 400 requests a second almost everything succeeded at 52 ms, and at twice the capacity the 3,227 excess requests got a 503 in about 1 ms while the 4,774 served ones kept a p95 of 51 ms.',
  },
  tryIt: [
    {
      id: 'l12-5-t1',
      type: 'design',
      prompt:
        'On match night, order history must handle 1,200 requests a second across 4 order-service instances on virtual threads; each query holds a connection for about 50 ms. PostgreSQL allows 100 connections, 10 of them reserved for administration and migrations. What do you configure per instance?',
      options: [
        { text: 'Keep HikariCP\'s default pool of 10 and rely on virtual threads to absorb the load', correct: false, why: 'Each instance gets 300 requests a second, which needs 300 × 0.05 = 15 busy connections; a pool of 10 tops out at 200 a second, and virtual threads let the rest pile up into pool timeouts, as in the recorded run.' },
        { text: 'A pool of 20 with `@ConcurrencyLimit(20, REJECT)` on the history query and a 2 s `connection-timeout`: 80 connections in total', correct: true, why: 'Right. 20 gives headroom over the average of 15, the limit sheds bursts with fast 503s instead of queueing, and 4 × 20 = 80 stays under the 90 usable connections.' },
        { text: 'A pool of 100 per instance so that no request ever waits', correct: false, why: '400 connections exceed `max_connections`, and even if allowed, PostgreSQL would thrash on context switches; the HikariCP pool-sizing guide argues for small pools.' },
        { text: 'Switch back to platform threads so Tomcat\'s 200 threads cap the load', correct: false, why: 'The cap still lets 190 requests wait per instance and moves the queue in front of Tomcat, where the recorded run measured a p95 of 7.2 s.' },
      ],
    },
    {
      id: 'l12-5-t2',
      type: 'predict',
      prompt:
        'catalogue-service averages 20 ms per search. During a test, a 3-second full GC pause hits once. A closed test with 10 VUs and an open test at the same average rate both run for a minute. Which result do you expect?',
      options: [
        { text: 'The closed test reports a p99 close to 20 ms and a handful of slow requests; the open test reports hundreds of slow requests and a p99 in seconds', correct: true, why: 'Right: coordinated omission. During the pause the 10 closed VUs wait and send nothing, so only 10 requests see it, while the open test keeps sending into the pause.' },
        { text: 'Both report the same p99, because the pause is the same', correct: false, why: 'The pause is the same, but the number of requests that experience it differs by orders of magnitude.' },
        { text: 'The closed test reports the higher p99, because its VUs are blocked', correct: false, why: 'Blocked VUs send fewer requests, so fewer slow samples are recorded, not more.' },
        { text: 'The open test sends fewer requests during the pause', correct: false, why: 'An open model keeps its arrival rate whatever the response time; that is its purpose.' },
      ],
    },
    {
      id: 'l12-5-t3',
      type: 'self',
      prompt:
        'order-service logs `HikariPool-1 - Connection is not available, request timed out after 2000ms (total=10, active=10, idle=0, waiting=553)`. List the likely causes and how you would confirm and fix each. Then compare with the model.',
      checklist: [
        'Reads the message: all connections active and a long queue means demand above capacity, not a dead database.',
        'Checks hold time: slow queries, N+1 loops, remote calls or sleeps inside a transaction.',
        'Checks for leaks: connections never closed, found with `leak-detection-threshold`.',
        'Checks concurrency: virtual threads or a larger thread pool letting more requests reach the pool.',
        'Applies Little\'s law to size the pool, within `max_connections` across instances.',
        'Adds a limit with fast rejection and keeps `connection-timeout` short instead of raising it.',
      ],
      model:
        'The message says a request waited the full 2-second `connection-timeout`, while all 10 connections were active and 553 more requests were queued: demand above capacity, not a database that is down. By Little\'s law, capacity is pool size divided by hold time, so I look at both. Hold time first: `hikaricp_connections_usage` (how long connections are held) and the slow-query log, looking for slow plans, N+1 loops and, the classic, a remote call such as PaySetu inside `@Transactional`, which holds a connection while waiting on the network. Then leaks: `spring.datasource.hikari.leak-detection-threshold=2000` logs the stack of any connection held longer than 2 s. Then concurrency: if the service recently moved to virtual threads, Tomcat\'s 200-thread cap no longer protects the pool, which is the recorded run. Fixes, in order: shorten hold time (fix the query, move remote calls out of the transaction), size the pool from rate times hold time with headroom while keeping instances times pool under `max_connections`, put a concurrency limit or bulkhead in front that rejects with `503` and `Retry-After`, and keep the timeout short. Raising the pool to hundreds, or the timeout to 30 s, only hides the problem until the database falls over.',
    },
  ],
  mistakes: [
    {
      mistake: 'Load testing with a closed model and reporting its p99 as the latency customers will see.',
      fix: 'Use an open model (`constant-arrival-rate` or `ramping-arrival-rate`) at the expected arrival rate, give it enough VUs, and report `dropped_iterations` with the results.',
    },
    {
      mistake: 'Switching on virtual threads without a limit in front of the connection pool.',
      fix: 'Size the pool from Little\'s law, add `@ConcurrencyLimit` with `REJECT` or a bulkhead, and keep `connection-timeout` short. Virtual threads remove Tomcat\'s 200-thread cap that used to protect the pool.',
    },
    {
      mistake: 'Raising `maximum-pool-size` to match the number of threads or requests.',
      fix: 'The pool should match what the database can run at once (HikariCP\'s guide starts from twice the database cores plus spindles), with instances times pool under `max_connections`. Reduce hold time first.',
    },
    {
      mistake: 'Mixing fast rejections, timeouts and successes into one latency number.',
      fix: 'Tag latency by outcome (a k6 `Trend` per outcome, an `outcome` tag on timers), and report the error rate next to the percentiles.',
    },
    {
      mistake: 'Measuring a cold JVM, or with k6 starving for CPU on the same small machine.',
      fix: 'Warm up first (the recorded runs do), watch the load generator\'s CPU, and run it on separate hardware for numbers you will publish.',
    },
    {
      mistake: 'Clients retrying 503s immediately, turning shedding into a retry storm.',
      fix: 'Honour `Retry-After`, retry with jittered exponential back-off, and cap retries with a budget (lesson 11.4).',
    },
  ],
  production:
    'The week before the IPL final, order-service switched on virtual threads to absorb slow PaySetu calls. A rehearsal at the expected match-night rate failed within a minute with `Connection is not available` on the order-history page, although nothing else had changed: Tomcat\'s 200-thread cap had been the only thing protecting the pool. The team sized the history pool from Little\'s law, added `@ConcurrencyLimit` with `REJECT` and a 2-second connection timeout, and made the mobile app back off on `503` with `Retry-After`. On the night, history requests above the limit were shed in milliseconds while checkout, on a separate pool, never felt it. Two habits came out of it. Every load test is an open model at a stated rate, run in CI against a production-sized database, with k6 thresholds such as `http_req_duration: ["p(99)<300"]` failing the build. And every pool has panels for active, pending and timeouts (`hikaricp_connections_timeout_total`), because a growing pending count warns minutes before the first timeout. Separate pools per workload (checkout, history, reports) act as bulkheads: a slow report cannot drain checkout\'s connections. Load tests cost money too: point them at a staging copy, never at PaySetu\'s real sandbox limits, and stub third parties.',
  deeper:
    'k6\'s arrival-rate executors start iterations on a schedule and need `preAllocatedVUs` and `maxVUs` large enough for rate times latency: 400 requests a second at 7 s needs 2,800 VUs in flight. When no VU is free, k6 drops the iteration instead of delaying it, which keeps the model open but means you must report `dropped_iterations`, the 506 of the platform-thread run. `ramping-arrival-rate` finds the knee: raise the rate in steps until p99 or errors break, then plan peaks at 70 to 80% of that rate. Why not 95%? Queueing theory says waiting time explodes as utilisation approaches 100%: for a single-server queue with random arrivals, the mean time in the system is 1 / (μ − λ), so going from 80% to 95% utilisation quadruples it. Little\'s law also explains the 71 rejections at 400 requests a second: 20 busy connections is an average, and short bursts above 25 are normal even at 80% utilisation; `accessTimeout` or more headroom absorbs them. Measure the generator too: k6 reports `http_req_blocked` and `http_req_connecting`, which reveal client-side queueing for connections that would otherwise look like server latency.',
  interview: {
    answer:
      'That message means a thread waited the full `connection-timeout` and no connection came back; the numbers in it, like total 10, active 10, waiting 553, say which kind of problem it is. All connections active with a long queue means demand above capacity: by Little\'s law, request rate times hold time is more than the pool. So I check hold time first: slow queries, N+1s, a remote call inside a transaction, and leaks, which leak detection finds. Then concurrency: moving to virtual threads removes Tomcat\'s 200-thread cap, so far more requests reach the pool. The fixes are shorter hold times, a pool sized for what the database can run, a concurrency limit that sheds with 503s, and a short timeout, not a pool of hundreds.',
    followUps: [
      {
        q: 'How big should the pool be?',
        a: 'Start from what the database can run concurrently, roughly twice its cores plus spindles, check rate times hold time with headroom, keep instances times pool under `max_connections`, then load-test around that point.',
      },
      {
        q: 'Why not raise `connection-timeout` instead?',
        a: 'Requests then wait longer before failing, memory and threads pile up, and customers get slower failures. A short timeout plus shedding turns overload into fast 503s that clients can retry later.',
      },
    ],
  },
  recall: {
    line: 'Open model at a stated rate (closed models omit the slow requests); report p95 and p99 per outcome with the error rate; L = λ × W sizes pools; virtual threads remove Tomcat\'s cap, so limit at the resource and shed with 503 and Retry-After.',
    cards: [
      { front: 'What is coordinated omission?', back: 'A closed-model load generator waits for slow answers and stops sending, so it omits the requests that would have met the stall. Recorded: closed p99 21 ms against open p99 1,821 ms for the same 2-second freeze.' },
      { front: 'State Little\'s law and size a pool with it.', back: 'L = λ × W. At 400 requests a second and 50 ms per query, 20 connections are busy on average; a pool of 10 tops out at 200 requests a second.' },
      { front: 'Why did virtual threads make HikariCP time out where platform threads did not?', back: 'Tomcat\'s 200 platform threads capped concurrency. With virtual threads every request reached the pool: up to 802 waited and 1,633 of 4,001 timed out after 2 s.' },
      { front: 'What does `@ConcurrencyLimit(policy = REJECT)` do, and what enables it?', back: 'It rejects calls beyond the limit at once with `InvocationRejectedException` (Framework 7.0.3 and later); `@EnableResilientMethods` turns on the annotation processing.' },
    ],
  },
  quick: [
    {
      id: 'l12-5-q1',
      type: 'single',
      prompt: 'Which k6 executor implements an open model?',
      options: [
        { text: '`constant-arrival-rate`', correct: true, why: 'It starts iterations at a fixed rate regardless of response times, adding VUs up to `maxVUs`.' },
        { text: '`constant-vus`', correct: false, why: 'A fixed number of VUs looping: the closed model of the recorded run.' },
        { text: '`per-vu-iterations`', correct: false, why: 'Each VU runs a fixed number of iterations one after another: also closed.' },
        { text: '`shared-iterations`', correct: false, why: 'A total number of iterations shared by a fixed set of VUs: closed as well.' },
      ],
    },
    {
      id: 'l12-5-q2',
      type: 'multi',
      prompt: 'Which can cause `Connection is not available, request timed out`? Select all that apply.',
      options: [
        { text: 'A PaySetu HTTP call made inside an `@Transactional` method', correct: true, why: 'The connection stays checked out while the thread waits on the network, so hold time balloons.' },
        { text: 'A code path that never closes its connection', correct: true, why: 'A leak shrinks the pool until nothing is left; `leak-detection-threshold` logs the culprit\'s stack.' },
        { text: 'Switching to virtual threads without a concurrency limit', correct: true, why: 'Tomcat\'s 200-thread cap disappears, and every request competes for the pool, as recorded.' },
        { text: 'Using `JdbcClient` instead of `JdbcTemplate`', correct: false, why: 'Both borrow connections from the same `DataSource` in the same way.' },
      ],
    },
    {
      id: 'l12-5-q3',
      type: 'short',
      prompt: 'A query holds a connection for 40 ms. What is the maximum throughput, in requests per second, of a pool of 10? Type the number.',
      accept: ['250', '250/s', '250 rps', '/^250(\\s*(req(uests)?\\s*(\\/|per)\\s*s(ec(ond)?)?|rps|\\/s))?$/i'],
      answer: '250: each connection serves 1 / 0.04 = 25 requests a second, times 10 connections.',
      why: 'Little\'s law rearranged: λ = L / W = 10 / 0.04 s. Beyond that rate, requests queue for connections whatever the thread model.',
    },
  ],
  refs: [
    { title: 'Grafana k6 documentation: open and closed models', url: 'https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/' },
    { title: 'HikariCP wiki: About Pool Sizing', url: 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing' },
    { title: 'Spring Framework reference: resilience features (@ConcurrencyLimit)', url: 'https://docs.spring.io/spring-framework/reference/core/resilience.html' },
  ],
};

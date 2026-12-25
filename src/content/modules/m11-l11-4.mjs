// Lesson 11.4 · Resilience
export default {
  id: 'l11-4',
  num: '11.4',
  title: 'Resilience: timeouts, retries, breakers and bulkheads',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l10-1', 'l2-4'],
  widget: 'resilience-playground',
  simple:
    'Every call to another service can be slow or fail, so a resilient service decides in advance how long to wait, whether to try again, and when to stop calling a service that is clearly down. Retries fix brief glitches but multiply the load when a dependency is already struggling. Circuit breakers, concurrency limits and load shedding stop one sick dependency from taking the whole platform down with it.',
  analogy: {
    text:
      'Look at the switchboard in a Pune flat. The miniature circuit breaker cuts the kitchen line when a faulty mixer draws too much current, instead of letting the wiring burn; after a while you flip it back once to test, and it stays on only if the fault has gone. The kitchen, bedrooms and air conditioner sit on separate circuits, so a tripped kitchen does not plunge the whole flat into darkness: that separation is a bulkhead.',
    limit:
      'A household breaker trips on a single surge; a software breaker trips on a failure rate over a window of recent calls, and while half-open it lets a counted number of trial calls through.',
  },
  how: `#### Timeouts come first

Retries, breakers and limits all react to *failures*, and a call that hangs has not failed yet. So every remote call gets a connect timeout and a read timeout (lesson 10.1), derived from the caller's own deadline: if checkout has 2 s, the gateway allows 1.8 s, order-service gives inventory 250 ms and payment 1 s, and nothing below waits longer than the caller above it. A timeout turns an open-ended wait into a fast, countable failure. Boot sets no HTTP client timeouts by default.

#### Retries: what, how often, how far apart

Retry only failures that time can fix (timeouts, 503, connection refused) and only operations that are safe to repeat: reads, conditional updates, or POSTs that carry an idempotency key (lesson 11.5). Space the attempts with *exponential back-off* and add *jitter*, a random part of the delay, so a thousand clients that failed together do not retry together.

Framework 7 has retries built in. \`@Retryable\` on a bean method, enabled by \`@EnableResilientMethods\`, defaults to \`maxRetries = 3\` (one call plus three retries), \`delay = 1000\` ms, \`multiplier = 1.0\`, \`jitter = 0\`, no \`maxDelay\` and no overall \`timeout\` (the attribute exists since 7.0.2). Narrow it with \`includes\`, \`excludes\` or a \`MethodRetryPredicate\`. Jitter moves each delay by up to plus or minus \`jitter\`, scaled by the multiplier, but never below \`delay\` or above \`maxDelay\`: with \`delay = 200, multiplier = 2, jitter = 50\`, the recorded waits fell inside 200 to 250 ms and 300 to 500 ms. Spring publishes a \`MethodRetryEvent\` for every failed attempt, and the caller receives the last original exception. The retry interceptor sits outside \`@Transactional\`, so each attempt runs in a fresh transaction. Resilience4j's \`Retry\` counts differently: \`maxAttempts = 3\` (its default, with a 500 ms wait) means three calls in total.

#### Retry amplification

Retries multiply. In the recorded run, gateway, order-service and payment-service each retried twice, so one customer request became 3 × 3 × 3 = 27 calls to a PaySetu that was already down; with retries in one layer only, it made 3. During the double-charge incident, PaySetu's UPI switch slowed, every layer retried, and the extra load kept it slow. Two rules follow. Retry in one layer, the one closest to the failing dependency, and let other layers pass the failure up. And cap retries with a *retry budget*: retries may add at most, say, 10 % to a dependency's normal traffic over a short window, so in a broad outage they stop instead of piling on.

#### Circuit breakers

A circuit breaker watches the outcomes of recent calls to one dependency and stops calling it while it is clearly failing.

{{diagram:l11-4-breaker}}

- **CLOSED**: calls flow, and each outcome enters a *sliding window*, either the last N calls (\`COUNT_BASED\`) or the last N seconds (\`TIME_BASED\`).
- **OPEN**: once at least \`minimumNumberOfCalls\` are recorded and the failure rate (or the rate of calls slower than \`slowCallDurationThreshold\`) reaches its threshold, calls fail at once with \`CallNotPermittedException\` for \`waitDurationInOpenState\`.
- **HALF_OPEN**: after the wait, \`permittedNumberOfCallsInHalfOpenState\` trial calls go through. Below the threshold, the breaker closes; otherwise it opens again.

Resilience4j 2.4.0's defaults, printed from \`CircuitBreakerConfig.ofDefaults()\`, are cautious: a 50 % failure-rate threshold, a count-based window of 100 calls, a minimum of 100 calls, 60 s open, 10 trial calls, slow calls above 60 s at a 100 % threshold, and no automatic move to half-open. The recorded \`paysetu\` breaker used a window of 10, a minimum of 5 and 2 s open. Its window held 3 successes and the declined payment did not count, because \`PaymentDeclinedException\` is in \`ignore-exceptions\`: a decline is a correct answer from a healthy PaySetu. The third 503 made 3 failures of 6 recorded calls, 50 %, and the breaker opened; calls 8 to 10 never reached PaySetu. A \`fallbackMethod\` is chosen by exception type, like a \`catch\` block. Here it returns \`PENDING\`, never a fake success. On Boot 4, use \`io.github.resilience4j:resilience4j-spring-boot4\` 2.4.0 with \`spring-boot-starter-aspectj\`, and declare its version yourself: \`resilience4j-bom\` 2.4.0 manages \`resilience4j-spring-boot3\` but not the Boot 4 module.

#### Bulkheads, @ConcurrencyLimit and load shedding

A *bulkhead* caps the concurrent calls into one dependency, so a slow PaySetu can hold at most N threads and connections while catalogue calls carry on. Resilience4j's \`@Bulkhead\` defaults to 25 concurrent calls with no waiting. Framework 7's \`@ConcurrencyLimit(4)\` blocks callers over the limit (\`policy = BLOCK\`, the default); \`policy = REJECT\` throws \`InvocationRejectedException\` at once, and \`accessTimeout\` (7.1.1) bounds the wait. The recorded run started 10 virtual threads: BLOCK charged all 10 in three 200 ms waves, while REJECT and \`accessTimeout = "100ms"\` each charged 4 and rejected 6. Virtual threads remove the accidental bulkhead that a 200-thread pool used to provide, so explicit limits matter more.

*Load shedding* protects a service from its own overload: when it is full, it answers 503 with \`Retry-After\` at once instead of queueing, because a growing queue adds waiting time to every request until all of them time out. Shed the least valuable work first: recommendations before checkout.

| Problem | Tool | Rasoi Rush setting |
|---|---|---|
| A dependency hangs | timeouts on every call | inventory 250 ms, PaySetu 1 s |
| Brief glitches | one retry layer, back-off and jitter | 2 retries, 200 ms, multiplier 2 |
| A dependency is down | circuit breaker, honest fallback | 50 % of 10 calls, 2 s open |
| One dependency eats capacity | bulkhead or \`@ConcurrencyLimit\` | 20 concurrent PaySetu calls |
| The service itself is overloaded | load shedding, rate limits at the edge | 503 with \`Retry-After\` |`,
  diagrams: [
    {
      id: 'l11-4-breaker',
      type: 'flow',
      title: 'Circuit-breaker states',
      desc:
        'Three states. In CLOSED, calls flow and their outcomes fill a sliding window. When at least the minimum number of calls has been recorded and the failure rate or slow-call rate reaches the threshold, the breaker moves to OPEN. In OPEN, calls fail immediately with CallNotPermittedException and the dependency is not called. After waitDurationInOpenState, the next call moves the breaker to HALF_OPEN, where a fixed number of trial calls pass. If their failure rate stays below the threshold, the breaker returns to CLOSED; if not, it goes back to OPEN.',
      cols: 3,
      rows: 2,
      nodes: [
        { id: 'closed', label: 'CLOSED', sub: 'calls flow, window records', kind: 'state', at: [0, 0] },
        { id: 'open', label: 'OPEN', sub: 'fail fast, no calls sent', kind: 'state', at: [2, 0] },
        { id: 'half', label: 'HALF_OPEN', sub: 'N trial calls', kind: 'state', at: [1, 1] },
      ],
      edges: [
        { from: 'closed', to: 'open', label: 'failure rate >= threshold', style: 'call' },
        { from: 'open', to: 'half', label: 'after wait duration', style: 'call', fromSide: 'bottom', toSide: 'right' },
        { from: 'half', to: 'closed', label: 'trials succeed', style: 'call', fromSide: 'left', toSide: 'bottom' },
        { from: 'half', to: 'open', label: 'trials fail', style: 'back', curve: 40, fromSide: 'top', toSide: 'left' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs of payment-service on Boot 4.2.1. The first puts a Resilience4j 2.4.0 circuit breaker around the PaySetu client and walks it through every state while a stand-in PaySetu goes down and recovers. The second uses only Spring Framework 7.1.1: `@Retryable` with jittered back-off, the retry storm of three retrying layers, and `@ConcurrencyLimit` with each throttle policy on virtual threads.',
    tabs: [
      { label: 'Resilience4j circuit breaker', example: 'm11/l11-4/circuit-breaker' },
      { label: '@Retryable, a retry storm, @ConcurrencyLimit', example: 'm11/l11-4/resilient-methods' },
    ],
    after:
      'In the first run, follow the right-hand column. PaySetu received 7 requests in calls 1 to 7 and none in calls 8 to 10: the open breaker answered in its place, so the struggling provider got a rest. Call 4 was declined and did not count, which is why the breaker opened on the third 503, at 3 of 6 recorded calls. After 2.2 s, the next call moved it to half-open, and two good trial calls closed it. In the second run, the first step shows the jitter windows holding and the second shows `excludes` stopping retries on a decline. Step 3 is the incident in miniature: 27 calls to PaySetu for one request, and 52 `MethodRetryEvent`s, because every layer reports every failure it sees. Step 4 shows what each policy costs: BLOCK made callers wait three waves, REJECT and `accessTimeout` failed six callers fast with `InvocationRejectedException`.',
  },
  tryIt: [
    {
      id: 'l11-4-t1',
      type: 'design',
      prompt:
        'A checkout goes gateway → order-service → payment-service → PaySetu, and PaySetu sometimes returns 503 for a few seconds. Where should retries live?',
      options: [
        { text: 'In every layer, two retries each, so each hop is safe', correct: false, why: 'That multiplies: the recorded run made 27 PaySetu calls for one request, and the extra load keeps the provider down longer.' },
        { text: 'Only in payment-service, the layer next to PaySetu, with back-off, jitter, a retry budget and the payment\'s idempotency key; the other layers pass failures up', correct: true, why: 'One retry layer gives 3 calls at most, the budget switches retries off in a broad outage, and the idempotency key makes a repeated charge harmless.' },
        { text: 'Only in the gateway, because it sees the customer request', correct: false, why: 'A gateway retry repeats the whole chain, including inventory reservations, and it cannot tell which hop failed.' },
        { text: 'Nowhere: retries are always harmful', correct: false, why: 'Brief glitches are common, and one bounded retry layer turns many of them into successes.' },
      ],
    },
    {
      id: 'l11-4-t2',
      type: 'order',
      prompt: 'Put the events of the recorded `paysetu` breaker run in order.',
      items: [
        'Three charges succeed and enter the window',
        'A declined payment is ignored by the breaker',
        'PaySetu goes down; the third 503 makes 3 of 6 recorded calls fail',
        'The breaker moves from CLOSED to OPEN',
        'Calls 8 to 10 return PENDING without reaching PaySetu',
        'After the 2 s wait, the next call moves the breaker to HALF_OPEN',
        'Two trial calls succeed and the breaker closes',
      ],
      why: 'Ignored exceptions do not count, the minimum number of calls must be reached before any rate is computed, an open breaker protects the dependency, and half-open needs a call after the wait because automatic transition is off by default.',
    },
    {
      id: 'l11-4-t3',
      type: 'self',
      prompt:
        'Write the resilience settings for payment-service\'s PaySetu client: timeouts, retries, circuit breaker, concurrency limit and fallback, with numbers and the reason for each. Then compare with the model. Use the simulator below to test your numbers against a slow and a failing PaySetu.',
      checklist: [
        'Connect and read timeouts below the caller\'s deadline, above PaySetu\'s normal p99.',
        'Retries only for transient failures, with back-off, jitter and an idempotency key.',
        'Business declines excluded from both retries and the breaker\'s failure count.',
        'A breaker sized to the real traffic (window and minimum calls), with slow calls counted.',
        'A concurrency limit so PaySetu cannot hold every thread or connection.',
        'A fallback that reports PENDING and lets the saga decide, never a fake success.',
        'Metrics and an alert on the breaker state.',
      ],
      model: `\`\`\`properties
# PaySetu p99 is 400 ms; order-service waits at most 1.5 s for payment-service
spring.http.serviceclient.paysetu.connect-timeout=300ms
spring.http.serviceclient.paysetu.read-timeout=1s
resilience4j.circuitbreaker.instances.paysetu.sliding-window-type=TIME_BASED
resilience4j.circuitbreaker.instances.paysetu.sliding-window-size=30
resilience4j.circuitbreaker.instances.paysetu.minimum-number-of-calls=20
resilience4j.circuitbreaker.instances.paysetu.failure-rate-threshold=50
resilience4j.circuitbreaker.instances.paysetu.slow-call-duration-threshold=800ms
resilience4j.circuitbreaker.instances.paysetu.slow-call-rate-threshold=50
resilience4j.circuitbreaker.instances.paysetu.wait-duration-in-open-state=10s
resilience4j.circuitbreaker.instances.paysetu.permitted-number-of-calls-in-half-open-state=5
resilience4j.circuitbreaker.instances.paysetu.ignore-exceptions=in.rasoirush.payment.PaymentDeclinedException
\`\`\`

Retries: \`@Retryable(includes = PaySetuUnavailableException.class, maxRetries = 2, delay = 200, multiplier = 2, jitter = 50, timeout = 1200)\` in payment-service only, every attempt carrying the same \`Idempotency-Key\`, and a retry budget of 10 % of calls. Concurrency: \`@ConcurrencyLimit(limit = 20, policy = REJECT)\`, sized from PaySetu's agreed throughput. Fallback: return \`PENDING\` and let the saga (lesson 11.6) wait for PaySetu's callback or time out. Alert when \`resilience4j.circuitbreaker.state\` reports open for more than a minute. The time-based window and minimum of 20 calls make the breaker react within seconds at the evening peak but not to two failures at 3 a.m.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Retrying in every layer of a call chain.',
      fix: 'Retries multiply (27 calls in the recorded storm). Retry in one layer, next to the failing dependency, and cap retries with a budget.',
    },
    {
      mistake: 'Retrying a payment POST after a timeout without an idempotency key.',
      fix: 'A timeout means "unknown outcome", not "failed": the first charge may have succeeded. Send the same `Idempotency-Key` with every attempt (lesson 11.5) or do not retry.',
    },
    {
      mistake: 'Letting the breaker count business errors such as declines, 404s or validation failures.',
      fix: 'Use `record-exceptions` for infrastructure failures and `ignore-exceptions` for correct business answers, as the recorded `paysetu` breaker does.',
    },
    {
      mistake: 'Keeping Resilience4j\'s defaults on a low-traffic dependency.',
      fix: 'With a minimum of 100 calls, a breaker on a dependency called 20 times a minute takes five minutes to react. Size the window and minimum to real traffic, and use a time-based window.',
    },
    {
      mistake: 'Annotating methods with `@Retryable` or `@ConcurrencyLimit` and forgetting `@EnableResilientMethods`, or calling them from the same class.',
      fix: 'Without the enabling annotation they are silently ignored, and self-invocation bypasses the proxy (lesson 2.4). Enable them and call through another bean; check with a test that counts attempts.',
    },
    {
      mistake: 'Mixing up `maxRetries` and `maxAttempts`.',
      fix: 'Spring\'s `@Retryable(maxRetries = 3)` makes up to 4 calls; Resilience4j\'s `maxAttempts = 3` makes 3. Write the total number of calls in a comment next to the setting.',
    },
  ],
  production:
    'The double-charge post-incident review at Rasoi Rush produced four changes, and they are a fair checklist for any service. First, timeouts on every client, derived from the checkout deadline, because Boot sets none. Second, one retry layer per dependency, with back-off, jitter, a retry budget and idempotency keys on every non-read call. Third, a circuit breaker per dependency, sized to that dependency\'s traffic, counting slow calls as well as errors, with honest fallbacks (`PENDING`, a cached price, a hidden recommendation box). Fourth, bulkheads: `@ConcurrencyLimit` or Resilience4j bulkheads so PaySetu can never hold all of payment-service\'s connections, which matters more on virtual threads. Observe all of it: Resilience4j publishes `resilience4j.circuitbreaker.state`, `.calls` and `.failure.rate` through Micrometer, and the retry events show up in logs and traces. Keep breakers out of liveness probes: Resilience4j\'s health indicators are off by default, because an open breaker would mark the service DOWN and Kubernetes would restart healthy pods. Finally, test it: fault injection with WireMock delays in tests, and the lab\'s chaos script that times out PaySetu and checks that nobody is charged twice.',
  deeper:
    'A count-based window is a ring buffer of the last N outcomes; a time-based window keeps N one-second buckets of aggregated counts, so its memory does not grow with traffic. `maxWaitDurationInHalfOpenState` (default 0, wait indefinitely) bounds how long a half-open breaker waits for its trial calls, and `automaticTransitionFromOpenToHalfOpenEnabled` uses a scheduler instead of waiting for the next call. With Spring annotations, Resilience4j\'s aspect order is Retry(CircuitBreaker(RateLimiter(TimeLimiter(Bulkhead(method))))), so each retry passes through the breaker and is recorded; add `CallNotPermittedException` to the retry\'s ignored exceptions, or an open breaker causes pointless retries. `TimeLimiter` only bounds `CompletableFuture`-style calls; blocking calls rely on the HTTP client\'s timeouts. Framework 7\'s retry documentation warns about `@Transactional` methods: a `TransactionSystemException` can mean the commit succeeded but the reply was lost, so narrow `includes` to `DataAccessException` types or a committed transaction may run twice. For programmatic use, `RetryTemplate` with a `RetryPolicy` and a `RetryListener` gives the same behaviour without proxies. Fixed concurrency limits can also adapt: libraries that tune the limit from measured latency exist, borrowing TCP congestion-control ideas.',
  interview: {
    answer:
      'A circuit breaker has three states. Closed: calls flow and their outcomes go into a sliding window. When enough calls are recorded and the failure rate, or the slow-call rate, crosses a threshold, it opens: calls fail fast and the dependency gets a rest. After a wait it goes half-open and lets a few trial calls through; if they succeed it closes, otherwise it opens again. Retries cause outages by multiplying load exactly when a dependency is weakest. If gateway, order and payment each retry twice, one request becomes 27 calls to the provider; that kept PaySetu down in our double-charge incident. So I retry in one layer only, with back-off, jitter and a retry budget, use idempotency keys, and set timeouts first.',
    followUps: [
      {
        q: 'What should a circuit breaker count as a failure?',
        a: 'Infrastructure failures and slow calls: timeouts, 5xx, connection errors, calls above the slow-call threshold. Not business answers like a declined payment or a 404; those go in ignore-exceptions, or a healthy dependency gets cut off.',
      },
      {
        q: 'Bulkhead or circuit breaker?',
        a: 'Different problems. A bulkhead caps concurrency so a slow dependency can only use N threads or connections; a breaker stops calls to a dependency that is failing. Slow-but-not-failing needs the bulkhead and slow-call counting; down needs the breaker.',
      },
    ],
  },
  recall: {
    line: 'Timeouts first; retry transient failures in one layer with back-off, jitter and a budget; breakers go CLOSED, OPEN, HALF_OPEN on failure and slow-call rates; cap concurrency with bulkheads or @ConcurrencyLimit; shed load with 503.',
    cards: [
      { front: 'What are the defaults of Framework 7\'s `@Retryable`?', back: '`maxRetries = 3` (one call plus three retries), `delay = 1000` ms, `multiplier = 1.0`, `jitter = 0`, no `maxDelay` and no overall `timeout`; it retries any exception unless `includes`, `excludes` or a predicate narrow it. Needs `@EnableResilientMethods`.' },
      { front: 'What are Resilience4j 2.4.0\'s circuit-breaker defaults?', back: '50 % failure-rate threshold, count-based window of 100, minimum 100 calls, 60 s open, 10 calls in half-open, slow calls above 60 s at 100 %, no automatic half-open transition.' },
      { front: 'Why do retries cause outages?', back: 'They multiply load when a dependency is weakest: three layers with two retries each turn one request into 27 calls. Retry in one layer, with back-off, jitter and a retry budget.' },
      { front: 'What do `@ConcurrencyLimit`\'s throttle policies do?', back: '`BLOCK` (default) makes callers over the limit wait, bounded by `accessTimeout` since 7.1.1; `REJECT` throws `InvocationRejectedException` at once.' },
    ],
  },
  quick: [
    {
      id: 'l11-4-q1',
      type: 'single',
      prompt: 'A breaker has a count-based window of 10, a minimum of 5 calls and a 50 % threshold. Its window holds 3 successes and 2 failures. What happens on a third failure?',
      options: [
        { text: 'It opens: 3 failures of 6 recorded calls is 50 %', correct: true, why: 'That is exactly the recorded `paysetu` run: the minimum is reached and the rate meets the threshold.' },
        { text: 'It stays closed until the window holds 10 calls', correct: false, why: 'The minimum number of calls (5) decides when a rate is computed, not the window size.' },
        { text: 'It goes to half-open', correct: false, why: 'Half-open follows an open period; a closed breaker can only open.' },
      ],
    },
    {
      id: 'l11-4-q2',
      type: 'multi',
      prompt: 'Which settings protect PaySetu during a 503 burst? Select all that apply.',
      options: [
        { text: 'Retries in one layer with exponential back-off and jitter', correct: true, why: 'Bounded, spread-out retries recover glitches without a synchronised wave.' },
        { text: 'A retry budget that caps retries at a fraction of normal traffic', correct: true, why: 'In a broad outage the budget runs out and retries stop adding load.' },
        { text: 'A circuit breaker that fails fast while PaySetu is failing', correct: true, why: 'The recorded run sent no requests during the open period.' },
        { text: 'A fixed 1 s delay between retries in every service', correct: false, why: 'Fixed delays keep clients in step, and every layer retrying multiplies calls.' },
      ],
    },
    {
      id: 'l11-4-q3',
      type: 'short',
      prompt: 'Which annotation must a configuration class carry before Spring Framework 7 honours `@Retryable` and `@ConcurrencyLimit`?',
      accept: ['@EnableResilientMethods', 'EnableResilientMethods', '/^@?enableresilientmethods$/i'],
      answer: '`@EnableResilientMethods` (or the two post-processors it registers).',
      why: 'The resilience annotations are metadata; `@EnableResilientMethods` registers `RetryAnnotationBeanPostProcessor` and `ConcurrencyLimitBeanPostProcessor`, which create the proxies.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: resilience features', url: 'https://docs.spring.io/spring-framework/reference/core/resilience.html' },
    { title: 'Resilience4j documentation: CircuitBreaker', url: 'https://resilience4j.readme.io/docs/circuitbreaker' },
    { title: 'Resilience4j documentation: getting started with Spring Boot', url: 'https://resilience4j.readme.io/docs/getting-started-3' },
  ],
};

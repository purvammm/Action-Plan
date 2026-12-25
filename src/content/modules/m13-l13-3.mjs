// Lesson 13.3 · Interview drill on production scenarios
export default {
  id: 'l13-3',
  num: '13.3',
  title: 'Interview drill on production scenarios',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l12-1', 'l12-4', 'l12-5', 'l11-4', 'l5-2'],
  simple:
    'A production question gives you a symptom, such as "p99 doubled after a deploy", and watches how you think. Strong answers follow the same loop every time: protect customers first, narrow down where the problem is, test one explanation at a time against evidence, then fix the cause and stop it coming back. Trade-off questions about your capstone have a fixed shape too: the options, what mattered, the choice, its cost, and what would change your mind.',
  analogy: {
    text:
      'Think of the Pune traffic control room on a Ganeshotsav evening. When a junction locks up, the officer first opens a diversion so ambulances can pass. Then she uses the camera feeds to find the junction where the queue starts, checks the usual suspects one at a time (a dead signal, a stalled bus, a procession that took a new route), and only when traffic moves again does she change the signal timings so next year\'s procession does not repeat it.',
    limit:
      'A traffic jam is visible on camera; in a service most evidence exists only if someone collected it on purpose, such as tagged metrics or thread dumps taken before a restart.',
  },
  how: `#### The troubleshooting loop

Production questions in interviews (and real incidents) reward a fixed loop more than brilliance. Say each step aloud as you do it.

{{diagram:l13-3-loop}}

1. **Mitigate.** How bad is it, and is it getting worse? What changed recently: a deploy, a configuration or feature flag, traffic, a dependency? If customers are hurting, act first with something reversible: roll back, switch the flag off, shed load with \`503\` and \`Retry-After\`, add replicas. Preserve evidence while you do it.
2. **Scope.** Which endpoint, which version, which pod, which store, since when? Use RED (rate, errors, duration) per endpoint and version, with percentiles computed from summed histogram buckets, never averaged across pods (lesson 12.1).
3. **Hypothesise.** Let the shape suggest causes. Latency up with errors flat usually means a saturated resource: for each resource (CPU, heap and GC, threads, connection pool, a downstream service), check utilisation, saturation and errors.
4. **Test with evidence.** State what each hypothesis predicts, then look: metrics, logs joined by correlation ID (lesson 3.4), traces (lesson 11.7), thread dumps, JFR and heap histograms (lesson 12.4), and finally the code diff. Test the cheapest, likeliest explanation first.
5. **Fix** the cause, and verify the fix with the same measurement that showed the problem.
6. **Prevent.** Add the test, alert or guardrail that would have caught it, and write a blameless post-incident review: timeline, cause, what you changed afterwards.

Thinking aloud means saying predictions as well as actions: "If the pool is the bottleneck, \`hikaricp.connections.acquire\` will be high and thread dumps will show request threads in \`HikariPool.getConnection\`." An interviewer can follow, and correct you, only if you say what you expect to see.

#### Why the pool turns a small change into a doubled p99

A connection pool is a queue in front of a fixed number of servers. Little's law gives the number of busy connections: arrival rate × hold time. Release 41 of the drill held a connection for under a millisecond per database step, so at 230 checkouts a second the 10-connection pool was nearly idle. Release 42 wrapped the whole checkout, including a 42 ms call to PaySetu, in one transaction: 230 × 0.042 s ≈ 9.7 busy connections out of 10. Queues near full utilisation are unforgiving, because waiting time grows roughly with 1 / (1 − utilisation): at 97% busy, any burst of arrivals waits, and the slowest requests wait longest. That is why the drill's p99 doubled while the error rate stayed at zero, and why raising the pool size only hides the cause until PaySetu next slows down.

#### Common symptoms and where to start

The timed versions of these drills, with the root cause revealed afterwards, are in [scenario drills](#/practice/drills).

| Symptom | First checks | Usual causes | Learn |
|---|---|---|---|
| p99 doubled after a deploy | RED by version, pool and GC saturation, the diff | remote call inside a transaction, N+1, per-call regex | [12.4](#/learn/m12/l12-4) |
| \`Connection is not available\` | active, pending, acquire and usage times | slow queries, leaks, virtual threads with no limit | [12.5](#/learn/m12/l12-5) |
| Duplicate UPI payments after a retry storm | retries per layer, idempotency keys | retries in every layer, no key passed to PaySetu | [11.5](#/learn/m11/l11-5) |
| Slow order-history page | statements per request, \`EXPLAIN (ANALYZE, BUFFERS)\` | N+1, a missing composite index, deep \`OFFSET\` | [6.3](#/learn/m06/l6-3) |
| \`OOMKilled\` pods, heap looks fine | working set against heap, NMT | no non-heap budget, direct buffers, thread stacks | [12.3](#/learn/m12/l12-3) |
| Evening consumer lag | lag per partition, time per record | a hot key, a slow handler, too few partitions | [10.3](#/learn/m10/l10-3) |
| 401s after key rotation | the token's \`kid\` against the JWK Set | signing with a key before publishing it | [8.5](#/learn/m08/l8-5) |
| CORS error only in the browser | the preflight \`OPTIONS\` response | CORS configured only in MVC, preflight hits authentication | [8.6](#/learn/m08/l8-6) |
| Half-applied migration | \`flyway_schema_history\`, locks held | non-transactional DDL, no \`lock_timeout\` | [5.3](#/learn/m05/l5-3) |
| \`BLOCKED\` threads | three thread dumps, the lock owner | a lock held during I/O | [12.4](#/learn/m12/l12-4) |
| Stale cached prices | the eviction path, TTLs, per-pod caches | evict before commit, no L1 invalidation | [7.3](#/learn/m07/l7-3) |

#### Trade-off questions about the capstone

"Why did you use an orchestrated saga?" is not asking for the textbook. It checks whether you chose on purpose. Answer in five parts: the **options** you considered, the **criteria** that mattered for this system, the **choice**, the **cost** you accept, and the **trigger** that would make you change it. That is the shape of an architecture decision record, so your capstone ADRs double as answers.

| Decision | Chosen | Alternative | Cost accepted | Would change if |
|---|---|---|---|---|
| Place-order saga | orchestration in \`order-service\` | choreography by events | one more component to own and test | steps stayed at two and teams were separate |
| Publishing events | transactional outbox, polling relay | Debezium change data capture | a polling query and about a second of delay | event volume made polling costly |
| Notifications | \`OrderPlaced\` on Kafka | HTTP call from checkout | eventual delivery, a broker to run | the caller needed the answer to continue |
| Start-up | JVM with the AOT cache | GraalVM native image | slower start than native | scale-to-zero became a requirement |
| Cache | Valkey | Redis 8 | a fork to track | a Redis 8-only feature became essential |
| Tokens | JWT resource servers | opaque tokens with introspection | revocation waits for expiry | revocation had to be immediate |

Be honest about scale. The capstone splits services because the course teaches distribution; for one team of eight on one product, a modular monolith (lesson 11.1) is usually the better answer, and saying so scores higher than defending microservices by reflex.`,
  diagrams: [
    {
      id: 'l13-3-loop',
      type: 'flow',
      title: 'The troubleshooting loop',
      desc:
        'A loop of steps. A symptom arrives. First mitigate: roll back, switch a flag or shed load, and keep the evidence. Then scope: which endpoint, version, pod and time. Then form a hypothesis. Then test it with evidence: metrics, logs, traces, dumps and the diff. A decision asks whether the evidence confirms it; if not, go back and form the next hypothesis. If it does, fix the cause and verify with the same measurement, then prevent recurrence with a test, an alert or a guardrail and a blameless review.',
      cols: 4,
      rows: 2,
      nodes: [
        { id: 'sym', label: 'Symptom', sub: 'alert or report', kind: 'actor', at: [0, 0] },
        { id: 'mit', label: 'Mitigate', sub: 'roll back, flag, shed', kind: 'box', at: [1, 0] },
        { id: 'scope', label: 'Scope', sub: 'endpoint, version, pod', kind: 'box', at: [2, 0] },
        { id: 'hyp', label: 'Hypothesis', sub: 'what would you see?', kind: 'state', at: [3, 0] },
        { id: 'prev', label: 'Prevent', sub: 'test, alert, review', kind: 'box', at: [0, 1] },
        { id: 'fix', label: 'Fix', sub: 'verify the same way', kind: 'service', at: [1, 1] },
        { id: 'ok', label: 'Confirmed?', kind: 'decision', at: [2, 1] },
        { id: 'ev', label: 'Evidence', sub: 'metrics, dumps, diff', kind: 'box', at: [3, 1] },
      ],
      edges: [
        { from: 'sym', to: 'mit', style: 'call' },
        { from: 'mit', to: 'scope', style: 'call' },
        { from: 'scope', to: 'hyp', style: 'call' },
        { from: 'hyp', to: 'ev', style: 'call' },
        { from: 'ev', to: 'ok', style: 'call' },
        { from: 'ok', to: 'hyp', label: 'no', style: 'back' },
        { from: 'ok', to: 'fix', label: 'yes', style: 'call' },
        { from: 'fix', to: 'prev', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'A recorded drill for "p99 doubled after a deploy". The same order-service jar holds release 41 and release 42 of `checkout()` as two profiles; they differ by one annotation. `run.sh` puts each release under the same open-model k6 load (230 checkouts a second for 20 seconds, with random arrivals), reads two HikariCP timers from Actuator, then makes PaySetu slow with a fault-injection endpoint and takes a thread dump while 30 checkouts are in flight. PaySetu is a stand-in that answers in about 42 ms; PostgreSQL 19 is real. Read the output the way an on-call engineer would, top to bottom, before reading the walkthrough below it. The second tab is a shorter drill for "evening consumer lag" on Kafka 4.4: one evening\'s `OrderPlaced` events, keyed the way release 37 of order-service keyed them, and notification-service\'s lag read partition by partition.',
    tabs: [
      { label: 'p99 doubled after a deploy', example: 'm13/l13-3/p99-after-deploy' },
      { label: 'Evening consumer lag', example: 'm13/l13-3/consumer-lag' },
      {
        label: 'The same drill in production',
        illustrative: true,
        code: {
          lang: 'bash',
          code: `# 1. Scope: checkout p99 per release, from summed histogram buckets (tag set with management.metrics.tags.version)
#    histogram_quantile(0.99, sum by (le, version) (rate(http_server_requests_seconds_bucket{uri="/checkout"}[5m])))
# 2. Saturation: time spent waiting for a connection, and requests waiting now, per pod
#    rate(hikaricp_connections_acquire_seconds_sum[5m]) / rate(hikaricp_connections_acquire_seconds_count[5m])
#    max by (pod) (hikaricp_connections_pending)
# 3. Evidence before anyone restarts a pod (the JVM is PID 1 in the container)
POD=order-service-7d9c-xk2lp
for i in 1 2 3; do kubectl exec "$POD" -- jcmd 1 Thread.print > "dump-$i.txt"; sleep 5; done
grep -c "HikariPool.getConnection" dump-*.txt
# 4. What changed between the releases
git log --oneline release-41..release-42 -- src/main/java
# 5. Mitigate: roll back, then fix forward with the PaySetu call outside the transaction
kubectl rollout undo deployment/order-service`,
        },
        why: 'There is no Prometheus server or Kubernetes cluster in the build sandbox, so these queries and commands were not run; the recorded drill collects the same evidence from Actuator and jcmd.',
      },
    ],
    after:
      'Walk the loop with the recorded numbers. **Scope:** under the same load, release 41 answered at p99 85 ms and release 42 at p99 163 ms, with p50 doubling from 39 to 80 ms and no failures, so this is latency, and it follows the release. **Hypothesis:** a saturated resource. **Evidence:** `hikaricp.connections.usage`, the time a request holds a connection, went from under 1 ms to a mean of 41.9 ms, and `hikaricp.connections.acquire`, the time spent waiting for one, from under 1 ms to a mean of 34.5 ms with a 210 ms worst case. Little\'s law says 230 × 0.042 ≈ 9.7 of 10 connections busy. The thread dump names the cause: 10 threads inside `PaySetuClient.collect` with `TransactionInterceptor` below them, so each holds a connection during the network call, and 20 threads in `HikariPool.getConnection`, waiting. Release 41\'s dump has 30 threads in the same call and none inside a transaction. **Diff:** release 42 added `@Transactional` to `checkout()` so the insert and the update would commit together. **Fix:** roll back tonight; then keep the two short transactions and make the pair safe with the `PENDING` to `PAID` status, an idempotency key and a reconciliation job (lessons 11.5 and 11.6). **Prevent:** alert on acquire time, review rule "no remote calls inside `@Transactional`", and a peak-rate load test in CI (lesson 12.5).\n\nIn the Kafka drill, lag per partition tells the story at a glance. Keyed by store code, partition 2 held 1,500 of the evening\'s 2,000 events (Baner\'s 1,200 plus HSR Layout\'s 300) and partition 0 held none, so whichever consumer owned partition 0 sat idle and the one that owned partition 2 fell behind, however many instances ran: in a group, each partition has exactly one consumer. Keyed by order ID, the same events split 673, 657 and 670, and per-order ordering, the only ordering notifications need, is kept.',
  },
  tryIt: [
    {
      id: 'l13-3-t1',
      type: 'design',
      prompt: 'It is 8:10 p.m. on a Saturday. Twenty minutes after release 42 went out, checkout p99 has doubled; the error rate is normal and orders are still completing. What do you do first?',
      options: [
        { text: 'Roll back release 42, and before its pods go, take three thread dumps and note the pool metrics from one of them', correct: true, why: 'Right. The timing points at the release, rollback is quick and reversible, and the evidence you keep lets you find the cause in daylight instead of guessing.' },
        { text: 'Raise `maximum-pool-size` from 10 to 50 on every pod', correct: false, why: 'It may relieve the symptom, but it hides the cause: every request still holds a connection during the PaySetu call, the database now sees five times as many connections, and the next PaySetu slowdown exhausts the bigger pool too.' },
        { text: 'Attach async-profiler for 30 minutes to understand the problem before changing anything', correct: false, why: 'Understanding matters, but customers wait while you profile. Mitigate first with a reversible action; profile the old and new versions afterwards.' },
        { text: 'Restart every order-service pod to clear the stuck state', correct: false, why: 'Release 42 comes straight back with the same code, and the restart throws away the only evidence of what the threads were doing.' },
      ],
    },
    {
      id: 'l13-3-t2',
      type: 'self',
      prompt:
        'Timed drill, 10 minutes, thinking aloud: *"Every evening from 7:30 p.m., notification-service falls behind on `order-events` and order SMSs arrive 15 minutes late. Adding two more consumer instances did not help."* Walk through your investigation and fix, then compare with the model answer.',
      checklist: [
        'Mitigates first: tells support, and if it is critical, sends delivery updates another way while the backlog drains.',
        'Reads lag per partition, not in total, with `kafka-consumer-groups.sh --describe` or `records-lag-max`.',
        'Explains why more instances did not help: one partition is read by one consumer in a group.',
        'Checks the key: events keyed by store code put the whole Baner evening on one partition.',
        'Checks time per record in the handler (a slow SMS gateway call, no timeout) as the other suspect.',
        'Fixes the cause (key by order ID, speed up the handler, more partitions planned carefully) and adds an alert on lag per partition.',
      ],
      model:
        'First the customer impact: SMSs are late but orders are fine, so I tell support and, if needed, push status updates in the app while I dig. Then I read lag per partition with `kafka-consumer-groups.sh --describe --group notification-service`. Adding consumers not helping is the clue: in a consumer group each partition goes to exactly one consumer, so if the lag sits on one partition, extra instances idle. I would check the producer\'s key. If `order-service` keys `OrderPlaced` by store code, all of Baner\'s evening rush lands on one partition while the others are quiet: a hot partition. Ordering is needed per order, not per store, so I would key by order ID, which spreads the load and keeps each order\'s events in order (lesson 10.3). I would also check the handler\'s time per record: an SMS gateway call without a timeout, or one record at a time where a batch would do. More partitions help only if the key spreads load, and changing the count moves keys between partitions, so I would plan it. Afterwards: an alert on lag per partition and on the age of the oldest unprocessed event, and a load test that replays an evening\'s key distribution.',
    },
    {
      id: 'l13-3-t3',
      type: 'self',
      prompt:
        'Trade-off question, 3 minutes aloud: *"In your capstone, why did you orchestrate the place-order saga instead of using choreography?"* Answer with the five parts, then compare with the model answer.',
      checklist: [
        'Names both options and what each means for the order flow.',
        'States the criteria that mattered: visibility of state, compensations, timeouts, number of steps, team boundaries.',
        'Gives the choice and the reason tied to those criteria.',
        'Admits the cost: an orchestrator to build, test and operate, and coupling to it.',
        'Says what would change the decision.',
        'Mentions evidence from the capstone, such as the chaos test or a stuck saga the sweeper fixed.',
      ],
      model:
        '"I considered choreography, where each service reacts to the previous one\'s events, and orchestration, where `order-service` runs a state machine that sends commands to inventory and payment and handles their replies. What mattered for Rasoi Rush was being able to see where every order is, run compensations in a known order (release stock, then refund the UPI payment), and put deadlines on each step because PaySetu sends late callbacks. Orchestration gives all three in one place: the saga row says which step an order is on, and a sweeper finds the ones past their deadline. The cost is a component that has to be built and tested like any other, and the other services depend on its commands. My chaos script, with a relay crash, a duplicate delivery and a payment timeout, left no double charge, and the stuck sagas were exactly the ones the sweeper reported. If the flow had two steps owned by separate teams, I would choose choreography to keep them independent."',
    },
  ],
  mistakes: [
    {
      mistake: 'Naming a root cause from a hunch ("it must be GC") in the first minute.',
      fix: 'State two or three hypotheses, say what evidence would confirm each, and check the cheapest and likeliest first. Interviewers score the method, not the lucky guess.',
    },
    {
      mistake: 'Investigating while customers wait.',
      fix: 'Mitigate first with a reversible action (roll back, switch a flag off, shed load), keep the evidence, then investigate.',
    },
    {
      mistake: 'Restarting pods before collecting evidence.',
      fix: 'Take three thread dumps a few seconds apart, dump the always-on JFR recording and note the pool metrics, then restart. A restart erases the state you need.',
    },
    {
      mistake: 'Treating a bigger limit (pool size, timeout, replicas) as the fix.',
      fix: 'Ask what holds the resource and for how long. Busy connections = rate × hold time, so shorten the hold time; a bigger pool moves the queue into the database.',
    },
    {
      mistake: 'Reading averages, or averaging p99 across pods.',
      fix: 'Use percentiles from summed histogram buckets, by endpoint and version (lesson 12.1). An average hides the slow pod and the slow tail.',
    },
    {
      mistake: 'Defending a capstone choice as obviously right.',
      fix: 'Name the alternative, the criteria, the cost you accept and what would make you change your mind. A decision with no stated cost sounds unexamined.',
    },
  ],
  production:
    'Real incidents add people to this loop. One person leads and decides, one investigates, one updates support and the status page; for a small team those can be the same person, as long as someone writes the timeline as it happens. Each alert should link to a runbook that lists the first checks from the table above, so the person paged at 2 a.m. does not need to remember them (the [production-readiness checklist](#/reference/readiness) asks for runbooks and evidence per service). Releases need version tags on metrics, or "did the deploy do it?" becomes guesswork. The post-incident review is blameless and ends with changes, not apologies: the test, the alert, the guardrail, and a date for each. Those reviews are also where your best interview stories come from: lesson 13.4 turns a drill like this one into the answer to "tell me about a production problem you diagnosed". In the capstone, the load and chaos scripts of the lab *Capstone integration* produce the same kind of evidence, so you can say "I measured it" instead of "I read about it".',
  deeper:
    'The drill\'s k6 script does not space requests evenly. Constant-arrival-rate executors start iterations at regular intervals, and perfectly regular arrivals barely queue until a pool is almost completely busy, which understates what real customers do. The script gives each request four slots and uses each with probability one in four, so arrivals clump the way they do at the innings break. Queueing theory explains the rest. For a pool of c connections with utilisation ρ, the chance that a request waits and the length of the wait both grow steeply as ρ approaches 1; the M/M/c (Erlang C) model is the usual first approximation, and Little\'s law (L = λ × W) holds for any stable queue, whatever the arrival pattern. Two practical consequences: keep pools well below full utilisation at your peak rate, and alert on wait time (`hikaricp.connections.acquire`) rather than on pool size, because the wait moves first. The method itself follows the hypothetico-deductive loop that Google\'s SRE book describes: observe, hypothesise, test, and stop the bleeding before root-causing.',
  interview: {
    answer:
      'First I protect customers: if the rise lines up with the deploy and checkout is hurting, I roll back and keep evidence from one pod. Then I scope it: p99 by endpoint and version from summed histogram buckets. If only the new version is slow, I check saturation: CPU, GC pauses, and HikariCP\'s acquire and usage times. In a drill I ran, the time a request held a connection went from under a millisecond to 42 ms, and the wait for one to 35 ms: the release had wrapped a PaySetu call in `@Transactional`. A thread dump confirmed it, with ten threads holding connections in the PaySetu client and twenty waiting in `getConnection`. The fix was moving the call out of the transaction, plus an alert on acquire time.',
    followUps: [
      {
        q: 'What if p99 rose and nothing was deployed?',
        a: 'Then I look for the other kinds of change: traffic rate and mix, a dependency\'s latency, data growth that flipped a query plan, a configuration or feature flag, or one bad node. Comparing pods and stores, and following a slow trace hop by hop, usually narrows it down.',
      },
      {
        q: 'Why not raise the pool size instead?',
        a: 'It hides the cause. Each request would still hold a connection through the PaySetu call, the database would carry more connections across every pod, and the next PaySetu slowdown would exhaust the larger pool too. Little\'s law says shorten the hold time first.',
      },
    ],
  },
  recall: {
    line: 'Mitigate, scope, hypothesise, test with evidence, fix, prevent; busy connections = rate × hold time; keep dumps before restarting; trade-offs = options, criteria, choice, cost, trigger.',
    cards: [
      { front: 'What are the six steps of the troubleshooting loop?', back: 'Mitigate, scope, hypothesise, test with evidence, fix (verified the same way), prevent (test, alert, guardrail, review).' },
      { front: 'Release 42 held a connection for about 42 ms at 230 checkouts a second. How busy was the 10-connection pool?', back: 'About 9.7 connections busy on average (230 × 0.042, Little\'s law), so bursts queued: p99 went from 85 ms to 163 ms.' },
      { front: 'What did release 42\'s thread dump show while PaySetu was slow?', back: '10 threads in `PaySetuClient.collect` with `TransactionInterceptor` below them, each holding a connection, and 20 threads waiting in `HikariPool.getConnection`.' },
      { front: 'What five parts does a trade-off answer about your capstone need?', back: 'The options considered, the criteria that mattered, the choice, the cost you accept, and what would make you change it.' },
    ],
  },
  quick: [
    {
      id: 'l13-3-q1',
      type: 'single',
      prompt: 'Which HikariCP metric measures how long a request waits to get a connection?',
      options: [
        { text: '`hikaricp.connections.acquire`', correct: true, why: 'It times the wait inside `getConnection`; in the drill its mean went from under 1 ms to 34.5 ms.' },
        { text: '`hikaricp.connections.usage`', correct: false, why: 'That times how long a connection is held once borrowed: the hold time, 41.9 ms in release 42.' },
        { text: '`hikaricp.connections.pending`', correct: false, why: 'A gauge of how many requests are waiting right now; useful for alerts, but not a duration.' },
        { text: '`http.server.requests`', correct: false, why: 'It times the whole request, so it shows the symptom, not which resource caused it.' },
      ],
    },
    {
      id: 'l13-3-q2',
      type: 'multi',
      prompt: 'Which actions belong in the first five minutes of the "p99 doubled after a deploy" incident? Select all that apply.',
      options: [
        { text: 'Roll back the release', correct: true, why: 'Quick, reversible, and the timing points at it.' },
        { text: 'Take thread dumps from one slow pod before it is replaced', correct: true, why: 'The rollback will remove the pods that show the problem; keep their evidence first.' },
        { text: 'Tell the incident channel what you see and what you are doing', correct: true, why: 'Others can stop duplicating work, and support can answer customers.' },
        { text: 'Raise the pool to 100 connections per pod', correct: false, why: 'It hides the cause and multiplies the load on PostgreSQL across every pod.' },
        { text: 'Restart every pod', correct: false, why: 'The same release comes back, and the evidence is lost.' },
      ],
    },
    {
      id: 'l13-3-q3',
      type: 'short',
      prompt: 'Little\'s law for a connection pool: busy connections = arrival rate × what?',
      accept: ['hold time', 'the hold time', 'connection hold time', 'time held', 'usage time', '/^(the )?(connection )?(hold|holding|usage) time$/i', '/how long (a|each) (request|connection) (holds|is held)/i'],
      answer: 'The hold time: how long each request keeps its connection (`hikaricp.connections.usage`).',
      why: 'At 230 a second and 42 ms per request, about 9.7 connections are busy; at under a millisecond, almost none are.',
    },
  ],
  refs: [
    { title: 'Site Reliability Engineering (Google): Effective Troubleshooting', url: 'https://sre.google/sre-book/effective-troubleshooting/' },
    { title: 'Spring Boot Reference: Metrics (DataSource and HikariCP metrics)', url: 'https://docs.spring.io/spring-boot/reference/actuator/metrics.html' },
    { title: 'HikariCP wiki: About Pool Sizing', url: 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing' },
  ],
};

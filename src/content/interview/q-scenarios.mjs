// Interview bank · Production scenarios (category `scenarios`)
// Must-include questions 29, 30 and 31 (A10). Numbers quoted as "recorded" come from
// the course's recorded runs (lessons 5.3, 6.3, 7.3, 8.5, 10.4, 11.4, 11.5, 12.3, 12.4, 12.5, 12.6).
export default [
  {
    id: 'iq-scenarios-01',
    cat: 'scenarios',
    mustInclude: 29,
    q: 'p99 latency doubled after a deploy. How do you investigate?',
    answer: `First I protect customers and keep the evidence: if checkout is hurting and the timing matches the release, I roll back or switch the flag off, but only after dumping the JFR recording and three thread dumps from one new pod.

Then I prove it is the deploy. I compare p99 by version from summed histogram buckets, with request rate, traffic mix and downstream latency on the same dashboard, because a traffic spike or a slow PaySetu looks exactly like a regression on a latency graph.

Then I read the shape. If p50 moved too, every request got slower: new code on the hot path, an extra query, a new remote call. If only the tail moved, something queues: a pool, a lock, GC pauses. If it fades after ten minutes, it is warm-up, because every pod restarted with cold caches and an unwarmed JIT.

Next, saturation on the new pods: CPU and throttling, GC pause time, \`hikaricp.connections.acquire\` and pending threads. Last, the diff, including what is not code: a dependency bump, a log level, a changed CPU limit. One trap I check for: on JDK 25 a pod with one CPU or less than 1,792 MB gets the Serial collector instead of G1, so a manifest change alone can double the tail.

To stop a repeat, I add a canary that compares p99 with the old version before full rollout, and a load test with a p99 threshold in CI.`,
    why: `The interviewer is checking method under pressure: protect customers, keep evidence, prove the deploy is the cause, then narrow down by shape and saturation. A 3 lists sensible checks. A 4 reads the latency shape (whole distribution, tail only, or warm-up) and names a change outside the code, such as a CPU limit that switches the collector. The trap is jumping to a favourite cause, or restarting pods before taking dumps.`,
    followUps: [
      {
        q: 'Only one of the six pods is slow. What does that change?',
        a: `It points away from the code, which is the same on every pod, and towards that pod's environment: a busy or throttled node, a different CPU limit, a hot Kafka partition, or long-lived client connections that pile traffic onto it. I compare per-pod throttling, GC and request rate, and take the pod out of rotation first if customers are hurting.`,
      },
      {
        q: 'How would a canary have caught this?',
        a: `A canary sends a small share of traffic, say 5%, to the new version and compares its p99 and error rate with the old version over the same window, from histograms tagged by version. If the canary stays worse beyond a threshold for ten minutes, the rollout stops and reverses before most customers see the regression.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Scenario',
    freq: 'Very often',
    freqNote: 'A standard SDE-2 production question in recent back-end interview reports and scenario question banks',
    modules: ['m12', 'm13'],
  },
  {
    id: 'iq-scenarios-02',
    cat: 'scenarios',
    mustInclude: 30,
    q: 'HikariCP reports "Connection is not available". Causes and fixes?',
    answer: `It means a thread waited the full \`connection-timeout\` and no connection came back. The numbers in the message, \`total\`, \`active\`, \`idle\` and \`waiting\`, tell me which of three problems I have.

If \`total\` is below the maximum, the pool could not open connections at all: PostgreSQL refused them because \`max_connections\` was reached (a scale-out multiplies pools), a password rotated, or the network dropped. The exception's cause carries the last connection failure, so I read that first.

If every connection is active, demand exceeds capacity, and by Little's law demand is request rate times hold time. So I look for what holds connections. On the database side, \`pg_stat_activity\` grouped by state: \`idle in transaction\` sessions mean code keeping a transaction open while it does something else, such as a PaySetu call inside \`@Transactional\`, or lazy loading during JSON rendering with open-in-view on; \`active\` sessions waiting on \`Lock\` mean a blocked row; long \`active\` ones mean slow queries. On the Java side, a thread dump separates threads parked in \`HikariPool.getConnection\` from those holding a connection, and \`leak-detection-threshold\` names the line that never returned one.

The third cause is more concurrency than before: virtual threads remove Tomcat's 200-thread cap, so far more requests reach the pool at once.

Fixes follow the cause: shorter hold times first, statement and idle-in-transaction timeouts, a concurrency limit that sheds with \`503\`, a short \`connection-timeout\`, and only then a pool sized for what the database can run.`,
    why: `This checks whether you read the error instead of reaching for \`maximum-pool-size\`. A 3 says the pool is too small or queries are slow. A 4 separates "cannot open connections" from "all connections busy", explains busy connections as rate times hold time, and names where to look on both sides: \`pg_stat_activity\` states and a thread dump. The trap is raising the pool to 100 per pod, which moves the queue into PostgreSQL.`,
    followUps: [
      {
        q: 'Which metrics would you alert on, so you hear about it before customers do?',
        a: `\`hikaricp.connections.pending\` above zero for a few minutes, the acquire time (\`hikaricp.connections.acquire\`) next to request latency, and the timeout counter. Pending and acquire time move minutes before the first timeout, so they give warning; timeouts mean customers are already failing.`,
      },
      {
        q: 'Would PgBouncer fix it?',
        a: `Only one of the causes. In transaction mode PgBouncer lets many pods share fewer server connections, which helps when \`total\` is capped by \`max_connections\`. It does nothing for a request that holds a connection for 42 ms during a PaySetu call: the queue moves into PgBouncer. Shorten the hold time first.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Pool exhaustion appears in many recent Spring Boot scenario question banks and production-issue interview write-ups',
    modules: ['m05', 'm12', 'm06'],
  },
  {
    id: 'iq-scenarios-03',
    cat: 'scenarios',
    mustInclude: 31,
    q: 'A pod is `OOMKilled` but the heap looks fine. What do you check?',
    answer: `I start from what \`OOMKilled\` means: the kernel killed the process because the container's total memory crossed its cgroup limit. A calm heap graph is therefore expected, not reassuring. \`kubectl describe pod\` shows \`Reason: OOMKilled\` and exit code 137, and there is no stack trace or heap dump, because nothing in the JVM got a chance to run.

Then I compare the right numbers: the container's working-set memory against the limit, and the heap's committed size against both. A 1 GiB limit with \`MaxRAMPercentage=75\` leaves only 256 MB for everything that is not heap, which is often the whole explanation.

Next I find what grew outside the heap. Native Memory Tracking on one canary (\`-XX:NativeMemoryTracking=summary\`, then \`VM.native_memory baseline\` and \`summary.diff\` under load) splits it into thread stacks, metaspace, code cache, GC structures and \`Other\`, which holds direct buffers. Threads times stack size is the classic during a spike, and direct buffers from a TLS or HTTP client come next. If NMT's total stays flat while the resident set grows, the growth is outside the JVM's accounting: glibc malloc arenas with many threads, a native library such as zlib behind unclosed \`Inflater\`s, or files written to a memory-backed \`emptyDir\`, which also count against the limit.

The fixes are arithmetic first: a heap percentage set from measured non-heap use, \`MaxDirectMemorySize\` capped, bounded thread pools, and a bigger limit only if the budget needs it.`,
    why: `The interviewer wants to hear that \`OOMKilled\` and \`OutOfMemoryError\` are different failures, and that you can account for every megabyte of a container. A 3 mentions non-heap memory. A 4 does the budget arithmetic, names NMT with a baseline and a diff, and knows what NMT cannot see. The trap is raising \`-Xmx\`, which leaves even less room outside the heap and brings the next kill sooner.`,
    followUps: [
      {
        q: 'How do you choose `MaxRAMPercentage`?',
        a: `From a measured budget, not habit. I run NMT on a canary at peak load, add up the non-heap categories (threads, metaspace, code cache, GC, direct buffers), add a margin, and give the heap what is left. For a 1 GiB pod that often lands near 60%, not 75 or 90.`,
      },
      {
        q: 'Should memory requests equal limits?',
        a: `For a JVM service, yes. The JVM sizes itself from the limit, so a request below it lets the scheduler overcommit the node, and when the node runs short the kernel picks victims. Equal requests and limits make memory predictable; CPU can be treated differently.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Common in recent Java-on-Kubernetes interview reports and scenario banks, more so where the role runs its own services',
    modules: ['m12'],
  },
  {
    id: 'iq-scenarios-04',
    cat: 'scenarios',
    q: 'After a slow evening at PaySetu, some customers were charged twice for one order. How do you find out why, and make sure it cannot happen again?',
    answer: `Customers first. I find every order with more than one capture, from our payments table and PaySetu's settlement report, and refund the extra captures with an idempotency key on each refund, so the refund job itself cannot pay twice. Support gets the list of affected customers.

Then the mechanism. I pull the trace of one affected order. What I expect to see is one tap leaving the gateway once and reaching PaySetu many times: if the gateway, order-service and payment-service each retry a timed-out call twice, one request becomes up to 3 × 3 × 3 = 27 calls to a provider that is already slow, and the extra load keeps it slow. The double charge needs one more ingredient: a client timeout shorter than PaySetu's latency, say 1 s against 1.5 s. The first charge succeeded at PaySetu while we recorded a failure, and the retry was a new request that PaySetu had no way to recognise.

The fix has four parts. An idempotency key created once per payment attempt in the app and passed end to end, so PaySetu deduplicates too. One retry layer, next to PaySetu, with back-off, jitter and a retry budget. Timeouts derived from the checkout deadline, with a \`PENDING\` state when the outcome is unknown. And a circuit breaker, so a slow PaySetu gets fewer calls, not more.

Afterwards I add an alert on payments per order above one and a daily reconciliation with PaySetu, because no design survives every bug.`,
    why: `This checks whether you see a double charge as a property of the system, not a bug on one line. A 3 says "add idempotency keys". A 4 explains how retries multiply across layers, why a timeout with an unknown outcome is the real trigger, and that the key must reach PaySetu. The trap is fixing only the visible layer, or relying on clients not to retry.`,
    followUps: [
      {
        q: 'Why not stop retrying payments altogether?',
        a: `Then every transient failure becomes a failed checkout, and the unknown outcomes remain: a timeout still leaves you not knowing whether money moved. With an idempotency key a retry is safe, and often the quickest way to learn the outcome; without one, even a single retry is dangerous.`,
      },
      {
        q: 'What is a retry budget?',
        a: `A cap on retries as a share of normal traffic to one dependency, for example "retries may add at most 10% to PaySetu's usual calls over a short window". During a brief glitch retries still help; in a broad outage the budget runs out and callers fail fast instead of tripling the load.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Often',
    freqNote: 'Duplicate payments after retries is a recurring scenario in payments and commerce back-end interviews in recent reports',
    modules: ['m11', 'm04', 'm10'],
  },
  {
    id: 'iq-scenarios-05',
    cat: 'scenarios',
    q: 'An endpoint that was fast in testing takes four seconds in production for some customers. How do you find out why?',
    answer: `"Some customers" and "fast in testing" are the two clues, so first I find what those customers have in common. Usually it is data volume: test accounts have three orders, a loyal customer has four hundred.

I start from one slow request's trace, which shows where the four seconds go: one long database span, many short ones, or a downstream call. Many short, identical spans under one request is the N+1 signature, for example the order-history page loading each order's lines and then each product lazily. In the course's recorded run, ten orders cost fourteen statements, and a heavy customer costs hundreds. A statement count per request, from Hibernate statistics or datasource-proxy, confirms it.

If one query is slow instead, I run it with that customer's ID under \`EXPLAIN (ANALYZE, BUFFERS)\`. A sequential scan, or a sort over all of the customer's rows, means a missing composite index such as \`(customer_id, placed_at desc)\`. A deep \`OFFSET\` means the database reads and throws away every earlier page.

If neither, I check the pool's acquire time, because a slow page may be waiting for a connection that other slow pages hold.

The fixes match the cause: a fetch join, an entity graph or a DTO projection, with batch fetching as a safety net; the index; keyset pagination. Then I keep it fixed with a query-count test and a heavy customer in the test data.`,
    why: `This checks whether you measure before you guess, and whether you know that data volume, not code, usually separates "fast in test" from "slow in production". A 3 names N+1 or a missing index. A 4 starts from a trace, tells many fast queries from one slow one, and proves the fix with a query-count test. The trap is putting a cache over a query you have not explained.`,
    followUps: [
      {
        q: 'Why does N+1 hurt more at peak than in a quiet hour?',
        a: `Each extra statement is a round trip that keeps the request's connection out of the pool a little longer. At peak, request rate times hold time exceeds the pool, requests start queueing for connections, and the page slows down for everyone, not only for heavy customers.`,
      },
      {
        q: 'Why is a deep `OFFSET` slow even with an index?',
        a: `\`OFFSET 20000\` makes PostgreSQL walk and discard 20,000 index entries before returning the page, so the cost grows with the page number. Keyset pagination remembers the last row's sort key and asks for the rows after it, which the index answers directly at the same cost on every page.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Debugging',
    freq: 'Very often',
    freqNote: 'One of the most common performance questions in Java back-end screens, often phrased as "an API is slow; how do you debug it?"',
    modules: ['m06', 'm05', 'm11'],
  },
  {
    id: 'iq-scenarios-06',
    cat: 'scenarios',
    q: 'Consumer lag on `order-events` climbs every evening, and the logs show the group rebalancing again and again. What is happening, and what do you change?',
    answer: `Rebalancing again and again while lag grows points at consumers being thrown out of the group, and the usual reason is a slow handler, not too few consumers.

A listener container polls up to \`max.poll.records\` (500 by default) and must call \`poll()\` again within \`max.poll.interval.ms\` (5 minutes). Suppose notification-service calls an SMS gateway with no timeout, and the gateway slows to 1.5 s in the evening: 500 records then take over 12 minutes. The client logs "consumer poll timeout has expired", leaves the group, its partitions move to another member, and the batch's uncommitted records are delivered again. The new owner meets the same slow gateway, so the group spends its evening rebalancing while customers receive duplicate SMSs. Adding instances makes it worse: more members, more rebalances, and no more partitions to share.

I confirm it with lag per partition (it grows on all of them, not on one), the rebalance rate, the time per record, and a \`CommitFailedException\` saying the group has already rebalanced.

The immediate fix is a timeout on the gateway call and a much smaller \`max.poll.records\`, so one poll's work fits comfortably inside the interval. The lasting fix moves slow-partner work to retry topics with \`@RetryableTopic\`, makes the consumer idempotent by event ID so that redeliveries send nothing twice, and adds alerts on rebalances and on the age of the oldest unprocessed event.`,
    why: `The interviewer wants you to connect lag, rebalances and duplicates to one cause: the work per poll exceeding \`max.poll.interval.ms\`. A 3 suggests more partitions or consumers. A 4 does the arithmetic (records per poll times time per record), explains why more instances make it worse, and fixes the handler and idempotency. The trap is raising \`max.poll.interval.ms\` to an hour, which hides a dead consumer for an hour.`,
    followUps: [
      {
        q: 'Would cooperative rebalancing or the new consumer protocol help?',
        a: `They make each rebalance less disruptive: the cooperative assignor, and KIP-848's \`group.protocol=consumer\` (opt-in; the Kafka 4.4 client still defaults to \`classic\`), move only the partitions that must move instead of stopping the whole group. Neither keeps a consumer that misses its poll deadline in the group, so the slow handler still needs fixing.`,
      },
      {
        q: 'When would you use a share group instead?',
        a: `For order-insensitive work such as sending SMSs, where more workers than partitions would help. Kafka 4 share groups hand records to consumers one by one with acknowledgements, so one slow record does not hold a partition. They give no ordering, so per-order state changes stay in a normal consumer group.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Lag and rebalance loops appear in recent senior Kafka and Spring scenario banks; asked mainly where the role uses Kafka',
    modules: ['m10', 'm12'],
  },
  {
    id: 'iq-scenarios-07',
    cat: 'scenarios',
    q: 'Right after the identity team rotated Keycloak\'s signing key, a growing share of requests to order-service fail with `401` for about fifteen minutes, then recover by themselves. What happened?',
    answer: `A failure that starts at the rotation and ends by itself after a fixed time suggests a cache, and the evidence says which one. The \`WWW-Authenticate\` header of a failing response says "no matching key(s) found", so this is not expiry or audience. The failing token's header names the new \`kid\`. Then I fetch the JWK Set that the service actually reads, not Keycloak's own: if it lacks the new \`kid\`, the service could not have accepted the token.

Spring Security's \`NimbusJwtDecoder\` caches the JWK Set and downloads it again when a token names an unknown \`kid\`, so a service talking straight to Keycloak recovers within one request. A fixed fifteen-minute outage means the fresh download returned stale content: for example a gateway route or CDN in front of the certs endpoint that caches it for fifteen minutes. Meanwhile Keycloak had started signing at once, because the new key provider was added with a higher priority. The share of failures grew as users refreshed their tokens, since tokens issued before the rotation still verified.

The fix is the order of the rotation: publish first, sign later. In Keycloak, add the new key at a lower priority, so it appears in the JWK Set without signing; wait longer than every cache in the path; then raise its priority. Keep the old key until its last token has expired. I would also count \`401\`s by \`error_description\` in every service, so "unknown key" alerts within minutes.`,
    why: `This checks whether you debug token validation from evidence (\`error_description\`, the token's \`kid\`, the JWK Set the service really sees) instead of guessing at clock skew. A 3 says the new key was not known yet. A 4 explains why the decoder normally recovers by itself and what made this outage last fifteen minutes. The trap is restarting every service, which only appears to fix it.`,
    followUps: [
      {
        q: 'Why not fetch the JWK Set on every request?',
        a: `Every request would then depend on Keycloak being up and pay a network call. The cache lets services keep validating through a Keycloak outage. Its risk is the reverse: each unknown \`kid\` triggers a download, so a flood of forged tokens becomes a flood of requests to Keycloak. Rate-limit that refresh rather than removing the cache.`,
      },
      {
        q: 'When can you remove the old key?',
        a: `Only after the last token signed with it has expired: the longest access-token lifetime, plus refresh and offline tokens if they use that key, plus clock skew. In Keycloak, make it passive first, so it still verifies but no longer signs, and disable it much later.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Key rotation and JWK Set caching come up in security-focused back-end interviews, less often than token-flow basics',
    modules: ['m08'],
  },
  {
    id: 'iq-scenarios-08',
    cat: 'scenarios',
    q: 'A release\'s Flyway migration failed halfway through a production deploy, and the new pods crash at start-up. How do you recover?',
    answer: `First customers: in a rolling deploy the old pods keep serving, so I pause the rollout instead of restarting anything, and I check that the old version works with the schema as it is now.

Then I establish exactly what ran. \`flyway_schema_history\` lists every applied migration and whether it succeeded. On PostgreSQL a failed transactional migration rolls back completely, because DDL is transactional, so it leaves nothing behind. The dangerous cases are the ones that are not one transaction: an earlier migration of the same release that committed before a later one failed, which leaves a half-applied release, and non-transactional statements such as \`CREATE INDEX CONCURRENTLY\`, which can leave an \`INVALID\` index behind. That index makes the re-run fail with "already exists", and PostgreSQL still maintains it on every write.

Recovery goes forward, not backward. I clean up only what I can see, for example \`drop index concurrently if exists\` after checking \`pg_index.indisvalid\`. I fix the script in a new version, or make it safe to re-run if it was never recorded anywhere, and run \`flyway repair\` only when a person has confirmed that the history matches the real schema. Then the rollout continues.

Afterwards: every migration runs in CI against PostgreSQL 19 and a copy of the production schema, each concurrent index gets a migration of its own with \`spring.flyway.postgresql.transactional-lock=false\`, every \`ALTER\` sets \`lock_timeout\`, and expand-and-contract keeps the old version working with the new schema.`,
    why: `This checks calm, forward-only recovery: protect customers by pausing the rollout, find out what actually ran, clean up only what you can see, and prevent a repeat. A 3 knows \`flyway repair\`. A 4 knows that PostgreSQL rolls back failed transactional DDL, names the non-transactional exceptions, and treats repair as a deliberate last step. The trap is editing an applied script or running \`flyway clean\`.`,
    followUps: [
      {
        q: 'Why not roll back with an undo script?',
        a: `Flyway Community has no undo, and an undo script is code that has never run against production data. A forward fix is safer: a new version that repairs the schema, tested in CI like any other migration. With expand-and-contract the previous application version still works, so rolling back the code needs no schema change at all.`,
      },
      {
        q: 'Should migrations run inside the application at start-up?',
        a: `For a small service it is fine: Flyway's lock lets one instance migrate while the others wait. Larger teams run migrations as a separate pipeline step or Kubernetes job before the rollout, so a failed migration is a failed deploy step rather than a crash loop of new pods.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Scenario',
    freq: 'Sometimes',
    freqNote: 'Migration failures and rollback plans come up in deployment-focused back-end interviews, less often than query or caching questions',
    modules: ['m05', 'm03'],
  },
  {
    id: 'iq-scenarios-09',
    cat: 'scenarios',
    q: 'A migration that adds one column took five seconds in staging, but in production it froze checkout for three minutes. How?',
    answer: `The column was never the slow part; the lock was. \`ALTER TABLE ... ADD COLUMN\` needs an \`ACCESS EXCLUSIVE\` lock on the table, which conflicts with everything, even a plain \`SELECT\`. In production some session already held a lock on that table, a long report or a transaction someone had left open, so the \`ALTER\` waited. PostgreSQL queues lock requests, and a new request that conflicts with one already waiting queues behind it. So every checkout query that arrived after the \`ALTER\` waited too, although none of them conflicted with the report. With \`lock_timeout\` at its default of 0, the \`ALTER\` waits for ever, and checkout waits with it.

I would confirm it from \`pg_stat_activity\` with \`pg_blocking_pids()\`: the migration waiting on \`Lock\`, the checkout queries blocked by the migration, and at the head of the chain a session \`idle in transaction\` that has held \`AccessShareLock\` for minutes.

During the incident, cancelling the migration with \`pg_cancel_backend\` drains the queue at once. The lasting fix is that every DDL migration starts with \`set lock_timeout = '2s'\`, so it gives up quickly and the deploy retries; \`idle_in_transaction_session_timeout\` is set for application and analyst roles; and migrations run outside the evening peak. When I reproduced this in a lab, a one-second lock timeout capped the checkout's wait at one second, and the retry finished at once after the forgotten transaction ended.`,
    why: `This checks whether you understand locks as a queue rather than as pairs: the checkout query never conflicted with the report, only with the waiting \`ALTER\`. A 3 says "the table was locked". A 4 explains the queue, finds the blocking chain with \`pg_blocking_pids()\`, and makes \`lock_timeout\` part of every migration. The trap is blaming the table's size or the column's type.`,
    followUps: [
      {
        q: 'Does adding a column with a default rewrite the table?',
        a: `Not since PostgreSQL 11 for a constant default: the value is stored in the catalogue and supplied on read, so the statement is quick once it has its lock. A volatile default such as \`random()\`, or a type change, still rewrites every row under \`ACCESS EXCLUSIVE\`; that is when expand-and-contract and batched backfills matter.`,
      },
      {
        q: 'How do you add an index to a busy table?',
        a: `With \`CREATE INDEX CONCURRENTLY\`, which allows reads and writes while it builds, in a migration of its own outside a transaction. It takes longer, and a failed build leaves an \`INVALID\` index that must be dropped before retrying, so the script starts with \`drop index concurrently if exists\`.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Rarely',
    freqNote: 'Rarely asked on its own; it appears as a follow-up to zero-downtime migration questions in database-heavy roles',
    modules: ['m05'],
  },
  {
    id: 'iq-scenarios-10',
    cat: 'scenarios',
    q: 'Throughput has flattened at a low number while CPU sits at 15%. What do you suspect, and how do you prove it?',
    answer: `Low CPU with low throughput means requests are waiting, not working, so I look for what they wait on: a lock, a pool or a slow dependency. Adding pods or CPU would not help.

The fastest evidence is three thread dumps a few seconds apart. Many threads \`BLOCKED\` on the same monitor, with one holder, means lock contention, and the holder's stack says what it does while holding the lock; the classic is I/O inside \`synchronized\`. When I reproduced this in a lab, a token cache refreshed PaySetu's access token inside a lock on every call, because its 30-second refresh margin was longer than the 20-second token life, so sixteen of twenty request threads queued behind one HTTP call. Threads parked in \`HikariPool.getConnection\` mean pool exhaustion; threads sitting in socket reads mean a slow dependency, which traces and client timers confirm.

On virtual threads I take the JSON dump, \`jcmd <pid> Thread.dump_to_file -format=json\`, because \`Thread.print\` shows only platform threads. A JFR recording adds \`jdk.JavaMonitorEnter\` events with the lock's class and the time spent waiting.

The fix depends on the wait: never hold a lock during I/O (refresh outside it, and let other callers use the old token meanwhile), shorten pool hold times, put timeouts and bulkheads on dependencies. Then I measure throughput again at the same arrival rate.`,
    why: `This checks whether you separate "busy" from "waiting" before choosing a tool. A 3 says "take a thread dump". A 4 knows what each thread state means, recognises a lock held during I/O, and knows that on virtual threads \`Thread.print\` hides the blocked requests. The trap is scaling out, which adds pods that all queue behind the same lock or pool.`,
    followUps: [
      {
        q: 'How does a deadlock look different in the dump?',
        a: `In a deadlock two or more threads each hold a lock the other wants, so nothing moves at all, and \`Thread.print\` reports "Found one Java-level deadlock" at the end. With contention the holder makes progress, slowly: across three dumps it sits at different frames while the waiters stay put.`,
      },
      {
        q: 'Did JDK 24 not fix `synchronized` for virtual threads?',
        a: `JEP 491 fixed pinning: a virtual thread blocked on a monitor now unmounts and frees its carrier. It does not make the lock any shorter. If the holder makes a 200 ms HTTP call inside \`synchronized\`, every other caller still waits 200 ms per turn, on any kind of thread.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: '"The service is slow but CPU is idle" is a recurring scenario in recent Java interview banks and production-issue write-ups',
    modules: ['m12', 'm01'],
  },
  {
    id: 'iq-scenarios-11',
    cat: 'scenarios',
    q: 'During the IPL final, PaySetu\'s latency rose from 200 ms to 8 seconds, and order-service stopped answering even on endpoints that never call PaySetu. Why, and what do you do now and afterwards?',
    answer: `A slow dependency is worse than a dead one: a dead one fails fast, a slow one holds resources. Each checkout waited up to 8 seconds for PaySetu while holding a Tomcat thread, and often a database connection too. At match-night traffic all 200 Tomcat threads were soon waiting on PaySetu, so catalogue and order-history requests queued behind them in the same service. On virtual threads the threads are cheap, but the queue moves to the connection pool and to memory.

Right now I would protect what still works: shed checkout load with a fast \`503\` and \`Retry-After\`, or switch on a "payment pending" flow behind a feature flag, so browsing and order tracking recover. If the PaySetu client has no timeout, adding one through configuration is the quickest relief.

Afterwards, four guards. A read timeout on every PaySetu call, derived from the checkout deadline: 1 second, not 8 or unlimited. A bulkhead or \`@ConcurrencyLimit\`, so PaySetu calls can hold at most, say, 20 slots whatever happens. A circuit breaker that counts slow calls as failures, so a struggling PaySetu gets a rest. And no remote calls inside a database transaction, so a slow provider cannot drain the pool. Then I prove it with a test that makes the PaySetu stub answer in 8 seconds and checks that catalogue reads stay fast.`,
    why: `This checks whether you know that resource exhaustion, not the dependency itself, spreads the failure. A 3 says "add a circuit breaker". A 4 explains which threads and connections are held, starts with timeouts, separates bulkheads from breakers, and mitigates during the incident. The trap is retrying the slow calls, which adds load to PaySetu and holds even more threads.`,
    followUps: [
      {
        q: 'Why does the breaker need slow-call counting?',
        a: `A call that takes 8 seconds and then succeeds is not a failure to a breaker that counts only exceptions, so it never opens while PaySetu crawls. With \`slowCallDurationThreshold\` at, say, 2 seconds and a slow-call rate threshold, sustained slowness opens the breaker and callers fail fast instead.`,
      },
      {
        q: 'What should the customer see while PaySetu is slow?',
        a: `An honest state: the order is placed with payment pending, and the app learns the outcome from the callback or by polling. Never a fake success, and not an error that invites a second tap. The saga's deadline and a reconciliation job settle the outcome later.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Scenario',
    freq: 'Often',
    freqNote: 'Cascading failure from a slow dependency is a staple of microservices interviews in recent reports, usually after circuit breakers',
    modules: ['m11', 'm10', 'm12'],
  },
  {
    id: 'iq-scenarios-12',
    cat: 'scenarios',
    q: 'You are paged at 2 a.m.: checkout errors are at 12% and rising. Walk me through your first fifteen minutes.',
    answer: `In the first minute I acknowledge the page so nobody else starts in parallel without knowing, open the incident channel and write what I see. For checkout I pull in a second person early: one investigates, the other communicates and keeps the timeline.

Then impact and trend: which endpoints, which cities or stores, since when, and is it getting worse? RED panels by endpoint and version answer that in a minute.

Then the most useful question in any incident: what changed? A deploy, a configuration or feature flag, a traffic spike, a dependency's status page, an expiring certificate. If a change lines up with the start, I reverse it, because rolling back is faster and safer than debugging at 2 a.m. Before that I take evidence from one bad pod: logs for a few failing correlation IDs, a thread dump, the JFR recording.

If nothing changed, I narrow down from the errors themselves. The logs of failing requests usually name the failing hop: a \`503\` from PaySetu, a pool timeout, a \`401\`. Then I mitigate that hop with something reversible: shed load, switch a flag, fail over.

Throughout, I post a short update every fifteen minutes, even when it says "still investigating". Afterwards comes a blameless review with a timeline, the cause and dated actions: the test, alert or runbook step that would have caught it sooner.`,
    why: `This checks incident discipline more than technical depth: acknowledge, assess impact, ask what changed, mitigate before root-causing, keep evidence, communicate. A 3 jumps straight into logs. A 4 sets up roles and updates, uses "what changed?" as the first hypothesis, and rolls back without waiting for certainty. The trap is debugging silently for an hour while support has nothing to tell customers.`,
    followUps: [
      {
        q: 'When do you escalate?',
        a: `When customers are affected and I am not making progress within a short, agreed time; when the cause sits in another team's system; or when the fix needs a decision above me, such as switching off a payment method. Escalating early is cheap; waking someone up costs less than a longer outage.`,
      },
      {
        q: 'What goes into the post-incident review?',
        a: `The impact with numbers, a timeline from the first signal to recovery, the root cause and contributing factors, what went well, and actions with owners and dates. It is blameless: it asks why the system let a person make the mistake, not who made it.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Scenario',
    freq: 'Often',
    freqNote: 'On-call and incident-handling questions are common in SDE-2 technical and hiring-manager rounds in recent reports',
    modules: ['m13', 'm12', 'm03'],
  },
  {
    id: 'iq-scenarios-13',
    cat: 'scenarios',
    q: 'During a scale-out, new order-service pods keep restarting before they ever become ready. What do you check?',
    answer: `First I find out who is killing them. \`kubectl describe pod\` shows the last state and the events. Exit code 137 with reason \`OOMKilled\` is memory. "Startup probe failed" or "Liveness probe failed" followed by a kill means Kubernetes restarted a container that was still starting. An exception in the logs means it could never start, for example a failed migration or a missing secret.

The probe case is common during a scale-out. A Spring Boot start is CPU-heavy work: class loading, JIT compilation and bean creation. New pods land on freshly added, busy nodes, so a start that takes 9 seconds on a quiet node can take far longer there, and a startup probe with a 30-second budget kills it, which slows the scale-out further. I compare the probe budget, \`failureThreshold\` times \`periodSeconds\`, with the real start-up times in the logs, the "Started ... in N seconds" line, on those nodes.

The fixes: a startup probe with real headroom, so liveness and readiness only begin after it passes; a CPU request that covers start-up; a liveness probe that checks only the process, never the database, because a database blip would otherwise restart every pod at once; and faster starts, such as the JDK AOT cache, which took the course's recorded catalogue-service from 2.2 to 0.9 seconds. Then I rerun the scale-out under load to check.`,
    why: `This checks whether you read the evidence of who killed the container before changing anything, and whether you know the three probes' jobs. A 3 says "increase the probe timeout". A 4 separates OOM kills, probe kills and start-up errors, explains why start-up slows on busy nodes, and keeps dependencies out of liveness. The trap is a liveness probe that checks the database.`,
    followUps: [
      {
        q: 'What belongs in readiness, then?',
        a: `Whether this pod can serve traffic now: it has finished starting and, if you choose, the dependencies it cannot work without are reachable. Failing readiness removes the pod from the load balancer without restarting it, which is the right reaction to a temporary problem.`,
      },
      {
        q: 'Why does the CPU limit matter for start-up?',
        a: `Start-up is mostly CPU work, so a low limit throttles it, and the JVM also sizes its compiler and GC threads from the CPUs it sees. Measure start-up at the pod's real limit on a busy node, not on a laptop, and give the startup probe a budget with headroom over that number.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'CrashLoopBackOff and probe questions appear in Java-on-Kubernetes interview banks; depth depends on how much deployment the role owns',
    modules: ['m12', 'm03'],
  },
  {
    id: 'iq-scenarios-14',
    cat: 'scenarios',
    q: 'During the Diwali sale, hundreds of orders are stuck in `PAYMENT_PENDING`, and the stock they reserved cannot be sold. What do you do?',
    answer: `Stuck sagas are two problems at once: customers who do not know whether they paid, and stock that other customers cannot buy. So I size it first. The saga dashboard gives sagas per state and the age of the oldest; I want to know whether the count is still growing, and since when.

Every waiting state should have a deadline and a sweeper that asks PaySetu for the truth and then completes or compensates. Hundreds stuck means that machinery is not working, and the question is which part: the sweeper is not running (a failed deploy, or a scheduling lock still held by a dead pod), PaySetu's status API is failing so every sweep ends without a decision, or the deadlines were set far in the future.

Then I resolve the orders safely. I run the sweeper by hand, or a reviewed script that follows the same path: ask PaySetu's status API by order ID, confirm the captured orders, and compensate the rest by releasing the stock and cancelling, using the saga's own conditional transitions so a rerun changes nothing. A late capture for a cancelled order becomes a refund, which the state machine already handles.

Afterwards: an alert on the age of the oldest unfinished saga and on any saga in \`COMPENSATING\` for more than five minutes, a runbook for resolving sagas by hand, and a chaos test that stops the sweeper and checks that the alert fires.`,
    why: `This checks operational ownership of a saga: size the problem, find which part of the timeout machinery failed, resolve orders safely, and add alerts. A 3 says "run the compensations". A 4 asks PaySetu for the truth before compensating and makes the repair safe to rerun. The trap is bulk-cancelling every stuck order without asking PaySetu, which leaves customers charged for orders that no longer exist.`,
    followUps: [
      {
        q: 'How long should the payment deadline be?',
        a: `It is a business trade-off. A short deadline cancels orders PaySetu would have captured, which means refunds and annoyed customers; a long one keeps stock away from others during a sale. I would set it from PaySetu's real callback delays, ask for the status earlier, and show the customer "payment pending" meanwhile.`,
      },
      {
        q: 'Why not let someone fix the rows directly in the database?',
        a: `Hand-written updates bypass the state machine, the outbox and the idempotency keys, so stock, payments and notifications drift apart. A reviewed script that calls the same transitions as the sweeper keeps every side effect consistent and can be rerun safely.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Rarely',
    freqNote: 'Rarely an opening question; it appears as a saga follow-up in microservices and payments interviews',
    modules: ['m11'],
  },
  {
    id: 'iq-scenarios-15',
    cat: 'scenarios',
    q: 'After a price drop for the Diwali sale, some customers still see the old price for minutes, and refreshing the page flips between old and new. Where do you look?',
    answer: `Flipping between old and new on refresh tells me the answer depends on which pod serves the request, so I suspect a per-pod cache before the shared one.

I check the layers in order, starting from the source of truth: PostgreSQL's price for \`RR-SKU-0042\`, then Valkey with \`GET\` and \`TTL\`, then each pod called directly. If PostgreSQL and Valkey both say ₹25.00 but two pods of six still answer ₹30.00, the stale copy is in those pods' Caffeine L1.

The usual reason is a lost invalidation. After evicting Valkey, the writer publishes the key on a pub/sub channel and every pod evicts its L1 copy. Pub/sub delivers at most once and keeps nothing, so a pod that was reconnecting at that moment, after a Valkey failover for example, never hears it and keeps its copy until the L1 TTL ends. If someone raised that TTL from seconds to ten minutes to cut load during the sale, the staleness lasts ten minutes.

If Valkey itself holds the old price, I look at the write path instead: an eviction that ran before the transaction committed, so a reader cached the old row again, or a slow reader that put an old value back after the delete.

To repair it I evict the key on every pod, never flushing everything at peak. The lasting fix keeps the L1 TTL in seconds, because it bounds staleness when a message is lost, evicts after commit, and versions each entry.`,
    why: `This checks a layered, evidence-first diagnosis of staleness: source of truth, then the shared cache, then each pod. A 3 says "evict the cache". A 4 infers per-pod state from the flipping, knows that pub/sub can lose messages, and names the L1 TTL as the bound on staleness. The trap is flushing Valkey at peak, which fixes nothing in the pods and adds a stampede.`,
    followUps: [
      {
        q: 'Could a stale cached price reach the customer\'s bill?',
        a: `It must not. Checkout prices the basket from PostgreSQL inside the order transaction, so a stale cached price is a display problem with a bounded duration. If it ever reached the bill, it would be a correctness bug with refunds attached, not a caching issue.`,
      },
      {
        q: 'Why not remove the L1 cache?',
        a: `That may be the right call. The L1 saves a network hop and shields Valkey from hot keys, but it adds a second, per-pod copy that can go stale. If Valkey serves the load at acceptable latency, one cache is simpler; if not, keep the L1 with a TTL of a few seconds.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Cache staleness is a common caching follow-up in recent back-end interviews; asked as a scenario less often than as a design question',
    modules: ['m07'],
  },
  {
    id: 'iq-scenarios-16',
    cat: 'scenarios',
    q: 'Meera says her order was confirmed but she never got the SMS. How do you find out where it got lost?',
    answer: `I follow the order through every place that should have left a mark, in order, starting from its ID, say \`RR-HYD-2027-000125\`.

First the order: is it \`CONFIRMED\` in order-service? Then the outbox: is there a row for its \`OrderConfirmed\` event, and does it have a \`published_at\`? A pending row means the relay is stuck, and every order since then is waiting too, so the ticket becomes an incident. If it was published, the relay's log or the trace gives the partition and offset.

Then the consumer. \`kafka-consumer-groups.sh --describe\` shows whether notification-service's committed offset on that partition has passed it. If it has, the consumer saw the event, and its processed-event table and logs, searched by event ID or trace ID, say whether it sent the SMS, skipped it as a duplicate, or failed and sent it to the dead-letter topic. If the offset has not passed it, the consumer is lagging or stuck on an earlier record.

Last, the provider: the SMS gateway's delivery report for Meera's number, because "sent" and "delivered" are different things.

One trace per order turns most of this into a single search, because Boot puts the trace ID in every log line and Kafka carries \`traceparent\` in record headers. Whatever I find, I fix the class of problem, such as a dead-letter topic nobody watches, not only Meera's SMS.`,
    why: `This checks whether you can follow one event end to end with evidence at each hop: database, outbox, broker offsets, consumer state, provider. A 3 searches the notification logs. A 4 goes hop by hop, knows what a stuck outbox or an unwatched dead-letter topic means for other orders, and fixes the class of failure. The trap is resending the SMS by hand and closing the ticket.`,
    followUps: [
      {
        q: 'The event is in the dead-letter topic. Now what?',
        a: `Read its exception headers to learn why it failed, fix the cause, then replay it with a tested runbook that republishes to the main topic, which is safe because the consumer is idempotent by event ID. Then ask why nobody was alerted: a dead-letter topic without an alert is data loss with extra steps.`,
      },
      {
        q: 'How would you hear about the next lost SMS before a customer complains?',
        a: `Reconcile: compare confirmed orders per hour with SMSs sent and alert on a gap. Add alerts on the age of the oldest unpublished outbox row, on consumer lag per partition and on dead-letter counts. Then a missing SMS shows up as a metric, not as a support ticket.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: '"One user\'s request silently failed; debug it on call" appears in recent SDE-2 interview reports and tests tracing and event-flow knowledge',
    modules: ['m11', 'm10', 'm03'],
  },
];

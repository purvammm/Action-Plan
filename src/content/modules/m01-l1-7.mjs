// Lesson 1.7 · Virtual threads and what comes next
export default {
  id: 'l1-7',
  num: '1.7',
  title: 'Virtual threads and what comes next',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-6'],
  simple:
    'A virtual thread is a very cheap thread managed by the JVM rather than the operating system, so you can have hundreds of thousands of them. When a virtual thread waits for the network or a database, the JVM parks it and lets its OS thread run something else. That makes the simple "one thread per request, blocking calls" style scale like asynchronous code, without callbacks.',
  analogy: {
    text:
      'Platform threads are delivery riders with their own scooters: expensive, so a dark store keeps a few dozen, and a rider who waits ten minutes at a customer\'s gate blocks a scooter. Virtual threads are orders on a dispatch board: thousands can be "in progress" at once, and a scooter (a carrier thread) only carries an order while it is actually moving. When an order waits at a gate, the scooter goes to deliver another one.',
    limit:
      'The analogy breaks for CPU-heavy work: if every order needs the scooter the whole time, there are still only as many deliveries in motion as there are scooters, which is why virtual threads do not speed up computation.',
  },
  how: `#### Carriers, mounting and unmounting

A *platform thread* is a thin wrapper around an OS thread: each costs about a megabyte of reserved stack and a kernel scheduling entry, so a server runs hundreds, not hundreds of thousands. A *virtual thread* is a Java object whose stack lives on the heap and grows as needed. The JVM runs virtual threads on a small pool of platform threads called *carriers* (a \`ForkJoinPool\` with one carrier per core by default). When a virtual thread blocks on I/O, \`Thread.sleep\`, a \`BlockingQueue\` or a lock, the JVM *unmounts* it: its stack frames are saved to the heap and the carrier picks up another virtual thread. When the I/O completes, the virtual thread is *mounted* again, possibly on a different carrier.

{{diagram:l1-7-mount}}

That is why the example finished 10,000 tasks that each wait 200 ms in about 240 ms on virtual threads but about 10 seconds on a pool of 200 platform threads (10,000 / 200 × 200 ms). Nothing ran faster; nothing waited in a queue for a thread.

#### When virtual threads help, and when they do not

| Workload | Virtual threads? | Why |
|---|---|---|
| Request handling that calls databases, HTTP services, Kafka | Yes | Threads spend most of their time waiting |
| Fan-out to several services per request | Yes, with structured concurrency or \`mapConcurrent\` | Cheap threads per call, simple blocking code |
| CPU-bound work (image resizing, JSON of huge payloads, crypto loops) | No benefit | Only as many run as there are carriers |
| Pooling to limit concurrency | Do not pool virtual threads | Use a \`Semaphore\` or a bounded resource (connection pool) instead |
| Heavy \`ThreadLocal\` caches | Rethink | A million threads with a cached object each is a million objects; prefer scoped values |

In Spring Boot, one property switches Tomcat, \`@Async\`, scheduling and many clients to virtual threads: \`spring.threads.virtual.enabled=true\` (lesson 12.5). The trap there is downstream limits: with 200 platform threads, Tomcat itself limited concurrency to 200; with virtual threads, 5,000 requests can hit a 10-connection HikariCP pool at once and wait on \`connectionTimeout\` instead.

#### Pinning and the JDK 24 fix

A virtual thread is *pinned* when it cannot unmount while blocked, so it holds its carrier. In JDK 21 the main cause was blocking inside a \`synchronized\` block or method, because the monitor was tied to the OS thread. JEP 491 (JDK 24) reimplemented monitors so virtual threads can unmount inside \`synchronized\`. The example proves it: 64 tasks that sleep 100 ms inside \`synchronized\` methods took about 1,600 ms on JDK 21 with 4 carriers (4 at a time) and about 100 ms on JDK 25. Pinning still happens in a few places: native code called through JNI or the foreign function API, and some class-initialisation paths. On JDK 25, JFR's \`jdk.VirtualThreadPinned\` event reports pinning with a stack trace (lesson 12.4).

#### Scoped values (final in JDK 25)

A \`ThreadLocal\` is a mutable, per-thread slot that lives as long as the thread; with millions of short virtual threads and child threads, that is costly and easy to leak. A *scoped value* (JEP 506, final in JDK 25) binds an immutable value for the duration of a call: \`ScopedValue.where(CORRELATION_ID, "c-7f3a").run(() -> handle(order))\`. Every method below that call can read it with \`CORRELATION_ID.get()\`; when the call returns the binding is gone, and nothing can change it in between. That makes it a good carrier for request context such as a correlation ID or the authenticated customer.

#### Structured concurrency (Preview in JDK 27)

\`StructuredTaskScope\` treats a group of subtasks as one unit of work: you \`fork\` subtasks, \`join\` them, and the scope closes only when all of them have finished. If one fails, the default joiner cancels the others and \`join()\` throws; if the parent is interrupted, the children are cancelled. Thread dumps show the parent-child tree. It is the seventh preview in JDK 27 (JEP 533) and becomes final in JDK 28: JEP 543 is integrated for that release, due in March 2027. The API changed between previews, so check the release you run: in JDK 27 \`join()\` on a scope from \`StructuredTaskScope.open()\` throws \`ExecutionException\` when a subtask fails. Run the example with **Preview in JDK 27**:

\`\`\`terminal
$ java --enable-preview --source 27 Fanout.java
\`\`\`

Until it is final, production code uses an \`ExecutorService\` from \`Executors.newVirtualThreadPerTaskExecutor()\` with explicit timeouts, which is what the M1 lab does.`,
  diagrams: [
    {
      id: 'l1-7-mount',
      type: 'timeline',
      title: 'Two virtual threads sharing one carrier',
      desc:
        'A timeline with two virtual threads and one carrier thread. Virtual thread A runs on the carrier, then blocks on a database call and unmounts. The carrier immediately runs virtual thread B. When A\'s database result arrives, A is mounted again and continues. With JDK 21, if A had blocked inside synchronized, it would have stayed pinned to the carrier and B would have waited.',
      lanes: [
        { id: 'a', label: 'Virtual thread A' },
        { id: 'c', label: 'Carrier thread' },
        { id: 'b', label: 'Virtual thread B' },
      ],
      events: [
        { lane: 'a', at: 0, label: 'runs: build query', kind: 'ok' },
        { lane: 'c', at: 0, label: 'carries A', kind: 'commit' },
        { lane: 'a', at: 1, label: 'JDBC wait: unmounted', kind: 'wait' },
        { lane: 'c', at: 1, label: 'carries B', kind: 'commit' },
        { lane: 'b', at: 1, label: 'runs: price lookup', kind: 'ok' },
        { lane: 'b', at: 2, label: 'HTTP wait: unmounted', kind: 'wait' },
        { lane: 'c', at: 2, label: 'carries A', kind: 'commit' },
        { lane: 'a', at: 2, label: 'mounted: result', kind: 'ok' },
      ],
    },
  ],
  widget: null,
  example: {
    intro:
      'Four real runs. Ten thousand blocking tasks on 200 platform threads and on virtual threads; the pinning test on JDK 21 and JDK 25; a correlation ID carried by a scoped value; and a structured fan-out on JDK 27 that fails fast when one dark store is offline.',
    tabs: [
      { label: '10,000 blocking tasks', example: 'm01/l1-7/many-threads' },
      { label: 'Pinning: JDK 21 vs 25', example: 'm01/l1-7/pinning' },
      { label: 'Scoped values', example: 'm01/l1-7/scoped' },
      { label: 'Structured fan-out (Preview in JDK 27)', example: 'm01/l1-7/structured' },
    ],
    after:
      'The first run is the headline: about 10 seconds versus about a quarter of a second for the same blocking code. The pinning run shows why JDK 24 mattered: the same `synchronized` code was serialised four at a time on JDK 21 and fully concurrent on JDK 25. In the structured run, the second check failed after about 100 ms because Kothrud went offline at 60 ms; the scope cancelled the slow 900 ms HSR Layout lookup instead of waiting for it.',
  },
  tryIt: [
    {
      id: 'l1-7-t1',
      type: 'predict',
      prompt: 'A service resizes product images (pure CPU work, about 50 ms each) on an 8-core machine. It switches the executor from `newFixedThreadPool(8)` to `newVirtualThreadPerTaskExecutor()` and submits 800 images. Roughly how long does the batch take now?',
      options: [
        { text: 'About 50 ms: all 800 run at once', correct: false, why: 'Virtual threads need a carrier to run Java code; only about 8 compute at a time.' },
        { text: 'About 5 seconds, the same as before', correct: true, why: 'Right. 800 × 50 ms / 8 cores ≈ 5 s. Virtual threads remove waiting, not computing.' },
        { text: 'About 40 seconds: virtual threads are slower', correct: false, why: 'Scheduling overhead is small; the work is simply CPU-bound.' },
        { text: 'It fails: virtual threads cannot run CPU-bound code', correct: false, why: 'They can; they just bring no speed-up for it.' },
      ],
    },
    {
      id: 'l1-7-t2',
      type: 'design',
      prompt: 'After `spring.threads.virtual.enabled=true`, an endpoint that runs one query per request starts failing under load with "Connection is not available, request timed out after 30000ms". HikariCP has 10 connections. Which change fixes the cause?',
      options: [
        { text: 'Turn virtual threads off again.', correct: false, why: 'That hides the problem by limiting concurrency at Tomcat, but you lose the benefit everywhere.' },
        { text: 'Raise `maximum-pool-size` to 5,000 to match the number of requests.', correct: false, why: 'PostgreSQL cannot serve thousands of connections efficiently; each costs memory and CPU on the database.' },
        { text: 'Limit concurrent database work explicitly (a semaphore or bulkhead sized to the pool), size the pool from the database\'s capacity, and set short connection timeouts so overload fails fast.', correct: true, why: 'Right. Virtual threads moved the bottleneck from threads to connections; you manage it where it is, and shed load instead of queueing for 30 seconds.' },
        { text: 'Wrap the repository call in `synchronized`.', correct: false, why: 'That serialises every query in the JVM, which is far worse.' },
      ],
    },
    {
      id: 'l1-7-t3',
      type: 'command',
      prompt: 'Write the exact command that runs the single-file program `Fanout.java`, which uses `StructuredTaskScope`, on JDK 27.',
      accept: ['/^java\\s+--enable-preview\\s+--source\\s+27\\s+Fanout\\.java$/', '/^java\\s+--source\\s+27\\s+--enable-preview\\s+Fanout\\.java$/'],
      answer: '`java --enable-preview --source 27 Fanout.java`',
      why: 'Structured concurrency is Preview in JDK 27, so source launch needs both `--enable-preview` and `--source 27`.',
    },
  ],
  mistakes: [
    { mistake: 'Putting virtual threads in a fixed-size pool to "limit" them.', fix: 'Create one virtual thread per task and limit the scarce resource instead: a `Semaphore`, a bulkhead, or the connection pool.' },
    { mistake: 'Expecting virtual threads to speed up CPU-bound work.', fix: 'Use a platform pool sized to the cores, or parallel streams in batch jobs; virtual threads help with waiting, not computing.' },
    { mistake: 'Enabling virtual threads and forgetting downstream limits such as HikariCP.', fix: 'Load test after enabling them; size pools from the database\'s capacity and set connection timeouts (lesson 12.5).' },
    { mistake: 'Storing large per-request caches in `ThreadLocal` with millions of virtual threads.', fix: 'Pass context explicitly or use `ScopedValue` (final in JDK 25) for immutable request context.' },
    { mistake: 'Shipping `StructuredTaskScope` code to production because it compiles on JDK 27.', fix: 'It is Preview in JDK 27; use an `ExecutorService` with timeouts until structured concurrency is final (proposed for JDK 28).' },
  ],
  production:
    'For Spring Boot 4 services on Java 25, virtual threads are a sensible default for I/O-bound services: one property, no reactive rewrite, simple stack traces. Teams that adopt them change three things. They re-check every limit that thread pools used to enforce implicitly: database pools, HTTP client connection pools, rate limits towards partners such as PaySetu, and Kafka consumer concurrency. They add JFR\'s `jdk.VirtualThreadPinned` and `jdk.VirtualThreadSubmitFailed` events to their diagnostics, because pinning in a native library can quietly serialise requests. And they update dashboards: "active threads" no longer means "busy", so Tomcat thread-pool saturation stops being a useful alert; queue lengths and connection-pool wait times take its place. During the IPL-final spike in M12, the service that fails first is not the one with too few threads but the one whose database pool and timeouts were never sized.',
  deeper:
    'The default scheduler is a FIFO `ForkJoinPool` whose parallelism defaults to the number of cores; `-Djdk.virtualThreadScheduler.parallelism` and `maxPoolSize` tune it, as the pinning example did. When a virtual thread pins a carrier during a blocking call, the scheduler may temporarily add a carrier to compensate, up to `maxPoolSize`, which hides pinning in small tests. A virtual thread\'s stack is a chunk of heap objects, so a deep recursion in a million virtual threads costs heap, and thread dumps in JSON (`jcmd <pid> Thread.dump_to_file -format=json file.json`) are the readable way to inspect large numbers of them. `Thread.ofVirtual().name("order-", 0).factory()` creates named virtual threads for executors. Virtual threads are always daemon threads and always have normal priority. Structured concurrency\'s joiners (`anySuccessfulOrThrow`, `allSuccessfulOrThrow`, `allUntil`) express policies such as "first store that answers wins".',
  interview: {
    answer:
      'Virtual threads are JVM-managed threads that run on a small pool of carrier threads. When one blocks on I/O, the JVM unmounts it, saving its stack to the heap, and the carrier runs another, so blocking thread-per-request code scales to very high concurrency without callbacks. They help I/O-bound work, not CPU-bound work, and you should not pool them; you limit the real resource, like database connections. Pinning means a virtual thread cannot unmount and holds its carrier; in JDK 21 that happened when blocking inside synchronized, and JEP 491 in JDK 24 fixed that, so it now mostly comes from native code. Scoped values are final in Java 25 for request context, and structured concurrency is still a preview in JDK 27.',
    followUps: [
      { q: 'How would you find pinning in production?', a: 'Record JFR with the `jdk.VirtualThreadPinned` event enabled and look at the stack traces; on JDK 21, `-Djdk.tracePinnedThreads` printed them too. Then move the blocking call out of the native or pinned section.' },
      { q: 'What changes when you turn on virtual threads in Spring Boot?', a: 'Tomcat, `@Async` and schedulers use virtual threads, so concurrency is no longer capped by the Tomcat pool. Downstream pools (HikariCP, HTTP clients) become the limits, so you size them and set timeouts.' },
    ],
  },
  recall: {
    line: 'Virtual threads unmount on blocking I/O so a few carriers serve thousands of tasks; no gain for CPU work; JDK 24 removed synchronized pinning; scoped values final in 25; StructuredTaskScope is Preview in JDK 27.',
    cards: [
      { front: 'What does a carrier thread do?', back: 'It is a platform thread that runs (mounts) virtual threads; when a virtual thread blocks, it is unmounted and the carrier runs another.' },
      { front: 'What fixed pinning in `synchronized` blocks, and in which JDK?', back: 'JEP 491 in JDK 24 reimplemented monitors so virtual threads can unmount while blocked inside `synchronized`.' },
      { front: 'Why is `ScopedValue` a better fit than `ThreadLocal` for request context with virtual threads?', back: 'It is immutable, bound only for the duration of a call and automatically unbound afterwards, so there is nothing to leak or to copy per thread.' },
    ],
  },
  quick: [
    {
      id: 'l1-7-q1',
      type: 'single',
      prompt: 'Which workload gains most from virtual threads?',
      options: [
        { text: 'A batch job that compresses 10,000 images', correct: false, why: 'CPU-bound: limited by cores.' },
        { text: 'An API where each request makes two database queries and one HTTP call', correct: true, why: 'Most time is spent waiting, which is exactly what unmounting recovers.' },
        { text: 'A tight loop computing prime numbers', correct: false, why: 'CPU-bound again.' },
        { text: 'A single-threaded command-line tool', correct: false, why: 'There is no concurrency to gain.' },
      ],
    },
    {
      id: 'l1-7-q2',
      type: 'multi',
      prompt: 'Which statements about virtual threads on Java 25 are true? Select all that apply.',
      options: [
        { text: 'They are always daemon threads.', correct: true, why: 'The JVM does not wait for them at exit.' },
        { text: 'Blocking inside `synchronized` no longer pins them in most cases.', correct: true, why: 'Since JEP 491 in JDK 24.' },
        { text: 'You should keep them in a fixed-size pool.', correct: false, why: 'Create one per task; limit resources instead.' },
        { text: 'Native code (JNI or foreign functions) can still pin them.', correct: true, why: 'A native frame cannot be moved off the carrier.' },
      ],
    },
    {
      id: 'l1-7-q3',
      type: 'short',
      prompt: 'Which Spring Boot property switches the web server and task executors to virtual threads?',
      accept: ['spring.threads.virtual.enabled=true', 'spring.threads.virtual.enabled', '/^spring\\.threads\\.virtual\\.enabled(\\s*[=:]\\s*true)?$/i'],
      answer: '`spring.threads.virtual.enabled=true`',
      why: 'One property covers Tomcat request handling, `@Async`, scheduling and supported clients; lesson 12.5 measures its effect under load.',
    },
  ],
  refs: [
    { title: 'JEP 444: Virtual Threads', url: 'https://openjdk.org/jeps/444' },
    { title: 'JEP 491: Synchronize Virtual Threads without Pinning', url: 'https://openjdk.org/jeps/491' },
    { title: 'JEP 533: Structured Concurrency (Seventh Preview)', url: 'https://openjdk.org/jeps/533' },
  ],
};

// Lesson 1.6 · Concurrency foundations
export default {
  id: 'l1-6',
  num: '1.6',
  title: 'Concurrency foundations',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-3'],
  simple:
    'A web service runs many requests at the same time on many threads, and those threads share memory. Two things go wrong: updates get lost when two threads change the same value at once, and one thread may not see another thread\'s change at all. Java gives you executors to run work, atomics and locks to make updates safe, and the memory model rules that decide what each thread can see.',
  analogy: {
    text:
      'Shared memory is the stock board in a dark store where two pickers update the count of `RR-SKU-0042`. Each reads "14", walks off, takes a packet, and writes "13": one packet vanished from the books. A lock is the rule that only the person holding the marker may update the board. Visibility is a different problem: a picker who copied the count onto a notepad keeps working from the notepad and never looks up at the board again.',
    limit:
      'Real pickers eventually glance at the board; a thread may never re-read a field unless the memory model forces it to, for example through `volatile` or a lock.',
  },
  how: `#### Executors instead of raw threads

You rarely create \`Thread\` objects in application code. An \`ExecutorService\` owns a pool of threads and a queue of tasks: \`Executors.newFixedThreadPool(n)\` for a bounded pool, \`newVirtualThreadPerTaskExecutor()\` for one virtual thread per task (lesson 1.7). Since JDK 19, \`ExecutorService\` is \`AutoCloseable\`: \`try (var pool = ...)\` waits for submitted tasks and shuts the pool down. A \`Future\` represents a pending result; \`CompletableFuture\` lets you compose results without blocking: \`supplyAsync\`, \`thenApply\`, \`thenCombine\`, \`allOf\`, \`exceptionally\`, \`orTimeout\` and \`completeOnTimeout\`. Always pass your own executor to \`supplyAsync\`: the default is the JVM-wide common ForkJoinPool, which blocking calls quickly starve.

#### Races: check-then-act and read-modify-write

\`count++\` is three steps: read, add one, write. Two threads interleaving those steps lose updates, which the example shows with real numbers (997,531 instead of 1,000,000). The same shape appears as *check-then-act*: \`if (!map.containsKey(sku)) map.put(sku, 0)\` and "if stock > 0, decrement" are both races when threads share the data. Fixes, from lightest to heaviest:

| Tool | Guarantees | Typical use |
|---|---|---|
| \`volatile\` field | Visibility and ordering, **not** atomic compound actions | A stop flag, a published reference to immutable config |
| \`AtomicInteger\`, \`AtomicLong\`, \`LongAdder\` | Atomic read-modify-write via compare-and-set | Counters, sequence numbers; \`LongAdder\` for heavily contended counters |
| \`ConcurrentHashMap\` with \`merge\`, \`compute\`, \`putIfAbsent\` | Atomic per-key updates | Per-SKU counters, caches |
| \`synchronized\` or \`ReentrantLock\` | Mutual exclusion plus visibility | Invariants spanning several fields |
| Database row lock or optimistic version | Correctness across JVM instances | Stock and money (lessons 5.4 and 6.6) |

The last row matters most in a real service: two instances of \`inventory-service\` share no memory, so in-memory locks cannot prevent overselling. That is why the Diwali-sale lab in M5 locks rows in PostgreSQL.

#### The Java Memory Model in five sentences

Without synchronisation, the JIT compiler and the CPU may reorder reads and writes and keep values in registers, so one thread's write need not become visible to another. The JMM defines a *happens-before* relation: if action A happens-before action B, B sees A's effects. The main edges are: program order within one thread; unlocking a monitor happens-before every later lock of the same monitor; a write to a \`volatile\` field happens-before every later read of it; \`Thread.start()\` happens-before the started thread's actions, and a thread's actions happen-before another thread's successful \`join()\` on it. Concurrent classes (\`ConcurrentHashMap\`, \`BlockingQueue\`, \`CompletableFuture\`) document the happens-before edges they provide. If two threads access a field, at least one writes, and no happens-before edge orders them, you have a *data race* and the behaviour is undefined in practice.

{{diagram:l1-6-hb}}

The stop-flag example is the classic visibility bug: without \`volatile\`, the JIT compiled the loop with the flag read hoisted out, and the worker spun forever. With \`volatile\`, it stopped.

#### Safe publication and immutability

An object is *safely published* when other threads are guaranteed to see it fully constructed: store it in a \`final\` field, a \`volatile\` field, a concurrent collection, or hand it over through a lock. Immutable objects (records with immutable components, \`String\`, \`BigDecimal\`) whose fields are \`final\` are safe to share once published, which is why "make it immutable" is the first concurrency fix to reach for.

#### Locks and deadlocks

\`synchronized\` is simple and, since JDK 24, no longer pins virtual threads when they block inside it (lesson 1.7). \`ReentrantLock\` adds \`tryLock(timeout)\`, interruptible locking and fairness. A *deadlock* needs two threads that take two locks in opposite orders; the fixes are a global lock order, \`tryLock\` with a timeout, or not holding a lock while calling out to other code. A thread dump (\`jcmd <pid> Thread.print\`, lesson 12.4) reports Java-level deadlocks explicitly.

#### Sizing pools

For CPU-bound work, about one thread per core (\`Runtime.getRuntime().availableProcessors()\`) is the ceiling; more threads only add context switches. For blocking I/O on platform threads, the classic estimate is *cores × (1 + wait time / compute time)*, which gets large fast, which is exactly the problem virtual threads remove. Whatever the threads, the real limit is usually downstream: a HikariCP pool of 10 connections means at most 10 concurrent queries, however many threads wait for them (lesson 12.5).`,
  diagrams: [
    {
      id: 'l1-6-hb',
      type: 'sequence',
      title: 'Happens-before through a volatile write and read',
      desc:
        'Two threads. The main thread writes running equals false to a volatile field. The worker thread later reads the volatile field and sees false. Because a volatile write happens-before every later read of the same field, the worker is guaranteed to see the write and everything the main thread did before it. Without volatile there is no such edge and the worker may never see the change.',
      actors: [
        { id: 'main', label: 'main thread', kind: 'service' },
        { id: 'mem', label: 'volatile running', kind: 'store' },
        { id: 'w', label: 'worker thread', kind: 'service' },
      ],
      steps: [
        { from: 'w', to: 'mem', label: 'read running: true, spin', style: 'reply' },
        { from: 'main', to: 'mem', label: 'write running = false' },
        { note: 'volatile write happens-before every later read of the field', over: ['mem'] },
        { from: 'w', to: 'mem', label: 'read running: false', style: 'reply' },
        { from: 'w', to: 'w', label: 'exit loop', style: 'self' },
      ],
    },
  ],
  example: {
    intro:
      'Three runs on JDK 25. Four threads count a million orders with four kinds of counter; a worker thread waits for a stop flag with and without `volatile`; and a checkout combines three slow lookups with `CompletableFuture`, a timeout and an error fallback.',
    tabs: [
      { label: 'Lost updates', example: 'm01/l1-6/race' },
      { label: 'Visibility', example: 'm01/l1-6/visibility' },
      { label: 'CompletableFuture', example: 'm01/l1-6/futures' },
    ],
    after:
      'The plain and `volatile` counters lost about 2,500 updates each, and the numbers change on every run (the page normalises them when re-checking). `volatile` fixed visibility in the second run but did nothing for `count++` in the first: visibility and atomicity are different guarantees. In the third run, the three lookups finished in about the time of the slowest one, the hanging rider-app call was cut off at 300 ms, and the payment exception became a fallback value instead of failing the whole checkout.',
  },
  tryIt: [
    {
      id: 'l1-6-t1',
      type: 'predict',
      prompt: 'Two threads each call `reserve()` 1,000 times on the same object, starting with `stock = 2000`. What is the final `stock`?',
      code: `class Shelf {
    private volatile int stock = 2000;
    void reserve() { if (stock > 0) stock = stock - 1; }
}`,
      options: [
        { text: 'Always 0', correct: false, why: '`volatile` makes each read and write visible, but the read and the write are still separate steps that can interleave.' },
        { text: 'Usually more than 0, because updates are lost', correct: true, why: 'Right. Both threads can read the same value and both write value minus one, so decrements are lost. It needs an atomic decrement or a lock.' },
        { text: 'Negative, because both threads may pass the check', correct: false, why: 'With 2,000 units and 2,000 calls, lost updates leave stock above zero rather than below. With low stock, the same race can oversell.' },
        { text: 'It throws `ConcurrentModificationException`', correct: false, why: 'That exception is about modifying a collection while iterating it, not about fields.' },
      ],
    },
    {
      id: 'l1-6-t2',
      type: 'fixbug',
      prompt: 'This per-SKU counter is used from many request threads. Click the line with the race.',
      code: `private final ConcurrentHashMap<String, Integer> sold = new ConcurrentHashMap<>();

void recordSale(String sku, int qty) {
    Integer current = sold.get(sku);
    sold.put(sku, current == null ? qty : current + qty);
}`,
      bugLines: [4, 5],
      fix: 'Make the read-modify-write one atomic call: `sold.merge(sku, qty, Integer::sum);`. `ConcurrentHashMap` makes each method atomic, not a sequence of calls.',
      why: 'Two threads can both `get` the same old value and both `put` their own sum, losing one sale. A thread-safe map does not make your check-then-act sequence thread-safe.',
    },
    {
      id: 'l1-6-t3',
      type: 'order',
      prompt: 'Put these in the order a deadlock-free money transfer between two wallets should take locks, given wallets have numeric ids.',
      items: [
        'Compare the two wallet ids',
        'Lock the wallet with the smaller id',
        'Lock the wallet with the larger id',
        'Move the money and check both balances',
        'Release both locks in reverse order',
      ],
      why: 'A global lock order (always the smaller id first) means two transfers between the same wallets can never hold one lock each while waiting for the other, which is the condition for a deadlock.',
    },
  ],
  mistakes: [
    { mistake: 'Using `volatile` to make `count++` thread-safe.', fix: '`volatile` gives visibility, not atomicity. Use `AtomicInteger.incrementAndGet()`, `LongAdder`, or a lock.' },
    { mistake: 'Composing several calls on a `ConcurrentHashMap` (`get` then `put`) and assuming the sequence is atomic.', fix: 'Use the single atomic methods: `merge`, `compute`, `computeIfAbsent`, `putIfAbsent`.' },
    { mistake: 'Calling `CompletableFuture.supplyAsync(task)` for blocking calls without an executor.', fix: 'Pass a dedicated executor (or a virtual-thread executor). The default common pool is small and shared by the whole JVM.' },
    { mistake: 'Protecting stock or balances with `synchronized` in a service that runs on several instances.', fix: 'Instances share no memory. Use the database: row locks, conditional updates or optimistic versions (lessons 5.4 and 6.6).' },
    { mistake: 'Waiting on futures without timeouts.', fix: 'Use `orTimeout`, `completeOnTimeout` or `get(timeout, unit)`, and set timeouts on the HTTP client too (lesson 10.1).' },
  ],
  production:
    'Concurrency bugs are rare in tests and common under load, which is why the IPL-final spike in M12 surfaces them. Three habits prevent most of them. First, prefer immutable data and confinement: a request\'s objects belong to its thread, shared state lives in the database or in a concurrent structure designed for it. Second, keep shared mutable state small and behind one well-tested class, with a stress test that hammers it from many threads (the M1 checkpoint does exactly this). Third, put timeouts on everything that waits: a future without a timeout turns one slow dependency into a pile of stuck threads and an outage. In Spring services, beans are singletons shared by every request thread, so a mutable field in a `@Service` is shared state: keep services stateless, or make the state explicitly thread-safe. When things do go wrong, a thread dump shows who holds which lock and who is waiting (lesson 12.4).',
  deeper:
    'Final fields have special JMM semantics: once a constructor finishes, other threads that obtain the reference see the final fields\' values, even without synchronisation, provided `this` did not escape during construction (for example by registering a listener in the constructor). Double-checked locking for a lazily created singleton is correct only if the field is `volatile`; the holder-class idiom (`private static class Holder { static final X INSTANCE = new X(); }`) avoids the question. `LongAdder` spreads updates across cells to reduce contention and sums them on read, so its `sum()` is not an atomic snapshot. `VarHandle` (JDK 9) exposes finer-grained memory orderings (`getAcquire`, `setRelease`, `compareAndExchange`) for library authors. False sharing happens when two hot fields used by different threads sit on one CPU cache line, so each write invalidates the other core\'s copy; `@jdk.internal.vm.annotation.Contended` pads fields inside the JDK, and application code rarely needs to care.',
  interview: {
    answer:
      'Volatile, synchronized and happens-before solve two different problems: visibility and atomicity. Without a happens-before edge, the JIT and the CPU may cache or reorder a field, so another thread might never see a write; my favourite example is a stop flag that a worker reads in a loop and never sees change. A volatile write happens-before later reads of that field, which fixes visibility, but count++ on a volatile is still three steps and loses updates. Synchronized gives both mutual exclusion and visibility, because unlocking a monitor happens-before the next lock of it. For counters I use AtomicInteger or LongAdder, for maps the atomic merge and compute methods, and for stock across instances the database.',
    followUps: [
      { q: 'What does safe publication mean?', a: 'Making sure other threads see an object fully constructed: publish it through a final or volatile field, a concurrent collection, or a lock. Immutable objects with final fields are safe once published.' },
      { q: 'How do you find a deadlock in production?', a: 'Take a thread dump with `jcmd <pid> Thread.print` or `jstack`; the JVM reports "Found one Java-level deadlock" with the threads and locks involved. The fix is usually a consistent lock order or `tryLock` with a timeout.' },
    ],
  },
  recall: {
    line: 'Visibility ≠ atomicity: volatile fixes visibility only; atomics, ConcurrentHashMap.merge/compute or locks fix read-modify-write; across instances, use the database.',
    cards: [
      { front: 'Name three happens-before edges in the Java Memory Model.', back: 'Unlock of a monitor before a later lock of it; a volatile write before a later read of it; `Thread.start()` before the thread\'s actions (also: actions before a successful `join()`).' },
      { front: 'Why does `volatile int count; count++` lose updates?', back: '`count++` is read, add, write: three steps. `volatile` makes each step visible but does not make them one atomic action.' },
      { front: 'Which `ConcurrentHashMap` method records a sale atomically: `get` + `put`, or another?', back: '`merge(sku, qty, Integer::sum)` (or `compute`). A sequence of separate calls is not atomic.' },
      { front: 'Why pass your own executor to `CompletableFuture.supplyAsync` for blocking work?', back: 'The default is the JVM-wide common ForkJoinPool with about one thread per core; blocking calls starve it for everyone.' },
    ],
  },
  quick: [
    {
      id: 'l1-6-q1',
      type: 'single',
      prompt: 'Which statement about `synchronized` is true?',
      options: [
        { text: 'It only prevents two threads from running the block at once; visibility needs `volatile` as well.', correct: false, why: 'Unlock happens-before the next lock of the same monitor, so `synchronized` also gives visibility.' },
        { text: 'It gives mutual exclusion and visibility for code that locks the same monitor.', correct: true, why: 'Both guarantees come from the monitor\'s happens-before edge.' },
        { text: 'It protects the data across all instances of a service.', correct: false, why: 'A monitor exists in one JVM only.' },
        { text: 'Since JDK 21, virtual threads cannot use it.', correct: false, why: 'They can; JDK 24 also removed most pinning when they block inside it (lesson 1.7).' },
      ],
    },
    {
      id: 'l1-6-q2',
      type: 'multi',
      prompt: 'Which of these are safe ways to publish a configuration object to many threads? Select all that apply.',
      options: [
        { text: 'Assign an immutable record to a `volatile` field.', correct: true, why: 'The volatile write happens-before later reads, and the record\'s fields are final.' },
        { text: 'Put it into a `ConcurrentHashMap` that readers query.', correct: true, why: 'Concurrent collections provide happens-before between a put and a later get.' },
        { text: 'Assign a mutable object to a plain static field after construction.', correct: false, why: 'Without a happens-before edge, readers may see a partially constructed object or a stale reference.' },
        { text: 'Initialise it in a `static final` field.', correct: true, why: 'Class initialisation is thread-safe, and the final field is visible to all threads.' },
      ],
    },
    {
      id: 'l1-6-q3',
      type: 'short',
      prompt: 'Which `CompletableFuture` method returns a fallback value if the result is not ready within a given time?',
      accept: ['completeOnTimeout', 'completeOnTimeout()', '/^completeOnTimeout(\\(.*\\))?$/'],
      answer: '`completeOnTimeout(value, timeout, unit)`; `orTimeout` instead fails the future with a `TimeoutException`.',
      why: 'The example uses it to give checkout an "ETA unavailable" answer instead of hanging on the rider app.',
    },
  ],
  refs: [
    { title: 'Java Language Specification (SE 25), 17.4 Memory Model', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.4' },
    { title: 'Java SE 25 API: java.util.concurrent package summary (memory consistency properties)', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/package-summary.html' },
    { title: 'Java SE 25 API: CompletableFuture', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CompletableFuture.html' },
  ],
};

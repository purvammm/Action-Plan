// Interview bank: Concurrency, virtual threads and the JVM (A10). Must-include questions 4 and 5.
// One object per question; shape and rules in src/content/README.md and the
// interview section of the course brief (A10). Block fields are Markdown.
export default [
  {
    id: 'iq-concurrency-01',
    cat: 'concurrency',
    q: 'Explain `volatile`, `synchronized` and happens-before with a visibility bug.',
    answer: `The Java Memory Model promises that one thread sees another thread's write only when a happens-before edge connects them. Without one, the JIT and the CPU may keep a field in a register or reorder writes, so a reader can see stale or half-published state. The main edges are program order inside a thread, unlock then lock of the same monitor, a \`volatile\` write before a later read of that field, and \`Thread.start()\` and \`join()\`.

Here is the bug I would draw on the whiteboard:

\`\`\`java
class PriceBoard {
    private Map<String, BigDecimal> prices = Map.of();
    private boolean ready;                // not volatile: the bug

    void publish(Map<String, BigDecimal> p) {
        prices = Map.copyOf(p);
        ready = true;
    }
    BigDecimal price(String sku) {
        return ready ? prices.get(sku) : null;
    }
}
\`\`\`

A reader may never see \`ready\` change, because the JIT can hoist the read out of a loop, or it may see \`ready == true\` and still read the old empty map, because the two writes can be reordered. Declaring \`ready\` volatile fixes both: everything the writer did before the volatile write is visible to a thread that reads \`true\`. Cleaner still is one \`volatile\` reference to an immutable snapshot.

\`synchronized\` gives mutual exclusion plus the same visibility, but only if the reader locks the same monitor too; synchronising only the writer is a common half-fix. Neither makes \`stock--\` safe on its own terms: for read-modify-write I use atomics or a lock, and across Rasoi Rush instances, the database.`,
    why: `The interviewer wants the model, not keywords: visibility and atomicity are separate problems, and happens-before is the only guarantee. A 3 explains a stop flag. A 4 shows reordering as well as stale reads, explains that writes before a volatile write are published with it, and notes that both sides must use the same lock. The trap is saying \`volatile\` "reads from main memory" and calling it thread-safe.`,
    followUps: [
      { q: 'Why does double-checked locking need `volatile`?', a: `Without it, the write of the reference can become visible before the constructor's field writes, so a second thread sees a non-null instance whose fields still hold default values. A \`volatile\` field forbids that reordering for threads that read it. The holder-class idiom avoids the question, because class initialisation is lazy and thread-safe by specification.` },
      { q: 'Does `final` give any visibility guarantee?', a: `Yes. Once a constructor finishes, any thread that obtains the reference sees the values of its final fields without synchronisation, provided \`this\` did not escape during construction. That is why records with immutable components are safe to share once published. The guarantee covers the fields themselves, not later changes inside a mutable object they point to.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A standard Java Memory Model question in recent concurrency banks and senior back-end screens',
    modules: ['m01'],
    mustInclude: 4,
  },
  {
    id: 'iq-concurrency-02',
    cat: 'concurrency',
    q: 'How do virtual threads work, when do they not help, and what is pinning?',
    answer: `A virtual thread is a \`Thread\` scheduled by the JDK rather than the operating system, with its stack on the heap. A FIFO \`ForkJoinPool\` with one carrier thread per core runs them. At a blocking point inside the JDK, such as a socket read, \`LockSupport.park\` or \`Thread.sleep\`, the JDK unmounts it: its frames are saved off the carrier, which picks up the next runnable virtual thread, and when the I/O completes it is mounted again, possibly on another carrier. Nothing runs faster; you can afford one thread per request again, so the thread count stops being the limit.

They do not help CPU-bound work, because only as many run as there are carriers, and they do not raise limits that live elsewhere. When order-service switched on \`spring.threads.virtual.enabled=true\`, Tomcat's 200-thread cap disappeared and hundreds of requests queued on a 10-connection HikariCP pool. Pooling them is also wrong: it only recreates the old cap somewhere less visible.

Pinning means a virtual thread blocks but cannot unmount, so it holds its carrier while other virtual threads queue. On JDK 21 that happened when blocking inside \`synchronized\` or in native frames. JEP 491 in JDK 24 let monitors and \`Object.wait()\` unmount, so on Java 25 pinning comes from native frames on the stack: native code, through JNI or the foreign function API, that calls back into Java and blocks, and blocking while a class is loaded or initialised. I find it with JFR's \`jdk.VirtualThreadPinned\` event, which carries the stack trace.`,
    why: `This checks whether you know the mechanism and its limits, not the marketing. A 3 says virtual threads are cheap and unmount on I/O. A 4 explains that latency does not improve, names the downstream limit that becomes the bottleneck, and gives pinning's status after JDK 24 with a way to detect it. The trap is the JDK 21 advice to replace every \`synchronized\` with \`ReentrantLock\`, which is outdated on Java 25.`,
    followUps: [
      { q: 'Should you replace every executor with virtual threads?', a: `No. Request handling and I/O fan-out, yes. CPU-bound pools stay sized to the cores, and a scheduled job with one thread gains nothing. Where an old pool size was the only thing limiting calls to PostgreSQL or a partner such as PaySetu, replace it with an explicit limit, such as a \`Semaphore\` or a concurrency limit, before switching.` },
      { q: 'How do thread dumps change with virtual threads?', a: `\`jcmd <pid> Thread.print\` lists platform threads only, so the carriers look idle while thousands of virtual threads wait. Use \`jcmd <pid> Thread.dump_to_file -format=json threads.json\`, which includes virtual threads grouped by the executor or scope that created them. In the course's diagnostics run it found 15 virtual threads blocked on one monitor that \`Thread.print\` did not show.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A frequent 2026 question for teams on Java 21 or later, in recent question banks and interview write-ups',
    modules: ['m01', 'm12'],
    mustInclude: 5,
  },
  {
    id: 'iq-concurrency-03',
    cat: 'concurrency',
    q: 'What are the states of a Java thread, and what is the difference between `start()` and `run()`?',
    answer: `\`Thread.State\` has six values. \`NEW\` is a thread that has been created but not started. \`RUNNABLE\` means running or ready to run, and it also covers a thread blocked inside native I/O, which the JVM cannot see as waiting. \`BLOCKED\` means waiting to enter a \`synchronized\` block or method that another thread holds. \`WAITING\` means parked without a timeout, in \`Object.wait()\`, \`join()\` or \`LockSupport.park()\`, which is how \`ReentrantLock\` and most of \`java.util.concurrent\` wait. \`TIMED_WAITING\` is the same with a timeout, such as \`Thread.sleep\` or \`queue.poll(2, SECONDS)\`. \`TERMINATED\` means \`run()\` has returned or thrown.

\`start()\` asks the JVM to create a new thread of execution, which then calls \`run()\`; calling \`start()\` twice throws \`IllegalThreadStateException\`. Calling \`run()\` directly is an ordinary method call on the current thread, so nothing runs concurrently.

The states matter most when you read a thread dump. In the course's payment-service run, 16 of 20 request threads were \`BLOCKED\` on one \`PaySetuTokens\` monitor while the holder slept inside \`refresh()\`, shown as \`TIMED_WAITING\`: one lock and one slow call held up every request. A thread waiting for a \`ReentrantLock\` appears as \`WAITING (parking)\`, not \`BLOCKED\`, which surprises people the first time they search a dump for blocked threads.`,
    why: `Interviewers use it to see whether you can read a thread dump, not to hear a list. A 3 names the six states. A 4 explains that \`BLOCKED\` applies only to monitors, that \`ReentrantLock\` waiters show as \`WAITING\`, and that \`RUNNABLE\` includes threads stuck in socket reads. The trap is saying that \`run()\` starts a thread.`,
    followUps: [
      { q: 'Can a `TERMINATED` thread be started again?', a: `No. A \`Thread\` object runs once, and calling \`start()\` again throws \`IllegalThreadStateException\`. To run more work, submit tasks to an executor, which reuses its platform threads, or create a new virtual thread per task, because creating one is cheap.` },
      { q: 'Why is a thread blocked on a socket read shown as `RUNNABLE`?', a: `The JVM reports the Java-level state, and a platform thread inside a blocking native call has neither parked nor waited on a monitor, so it stays \`RUNNABLE\`. In a dump, read the top frames instead: \`NioSocketImpl.read\` or \`SocketDispatcher.read\` means it waits on the network, often a downstream call without a read timeout.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A common opening question in Java screens for two to five years of experience, in question banks and interview reports',
    modules: ['m01', 'm12'],
  },
  {
    id: 'iq-concurrency-04',
    cat: 'concurrency',
    q: 'How does `ThreadPoolExecutor` decide between running, queueing and rejecting a task, and how do you size a pool?',
    answer: `\`ThreadPoolExecutor\` follows a fixed order for each task. Below \`corePoolSize\` it starts a new thread, even if others are idle. At core size it offers the task to the work queue. Only when the queue refuses it, because it is full, does it add threads up to \`maximumPoolSize\`. Beyond that the \`RejectedExecutionHandler\` decides: \`AbortPolicy\`, the default, throws \`RejectedExecutionException\`; \`CallerRunsPolicy\` runs the task on the submitting thread, which slows the producer and acts as back-pressure; the two discard policies drop work silently.

That order explains the classic trap. \`Executors.newFixedThreadPool(n)\` uses an unbounded \`LinkedBlockingQueue\`, so it never grows past \`n\` and never rejects: under overload the queue grows until latency or the heap gives out. \`newCachedThreadPool\` has the opposite problem, a \`SynchronousQueue\` and no thread limit at all. In services I build the executor explicitly, with a bounded queue, named threads and a rejection policy I can explain.

For sizing, CPU-bound work wants about one thread per core. Blocking work on platform threads follows cores × (1 + wait time / compute time), so 8 cores with 90 ms of waiting per 10 ms of computing gives 80 threads. Then I check the downstream limit: 80 threads calling a 10-connection HikariCP pool still run 10 queries at a time. For blocking I/O on Java 25 I would use virtual threads and limit the scarce resource instead of the threads.`,
    why: `It tests whether you understand queueing, which is where overload hides. A 3 lists the constructor parameters. A 4 states the core, queue, maximum, reject order, explains why a fixed pool's unbounded queue never rejects, and ties the size to the bottleneck downstream. The trap is raising \`maximumPoolSize\` while the queue is unbounded, so the extra threads never start.`,
    followUps: [
      { q: 'What happens if `maximumPoolSize` is larger than the core size but the queue is unbounded?', a: `The pool never grows past \`corePoolSize\`, because threads above the core size are added only when the queue rejects an offer, and an unbounded queue never does. The setting is dead. Either bound the queue or set core equal to maximum, and decide what should happen when work arrives faster than it completes.` },
      { q: 'When is `CallerRunsPolicy` a good choice?', a: `When the submitter can safely slow down, such as a batch job or a Kafka consumer handing records to a pool: running the task on its own thread throttles intake without losing work. On a request thread it is risky, because the request now does someone else's work and its latency jumps. There a fast rejection mapped to 503 is clearer.` },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Very often',
    freqNote: 'A regular question in experienced Java back-end rounds, often paired with "what happens when the queue is full"',
    modules: ['m01', 'm12'],
  },
  {
    id: 'iq-concurrency-05',
    cat: 'concurrency',
    q: 'How do you compose `CompletableFuture`s, and how do errors and timeouts travel through the chain?',
    answer: `\`thenApply\` transforms a result. \`thenCompose\` chains a call that itself returns a future, so you avoid a nested \`CompletableFuture<CompletableFuture<T>>\`. \`thenCombine\` joins two independent futures. \`allOf\` waits for many but returns \`CompletableFuture<Void>\`, so you read each future afterwards, and \`anyOf\` takes the first to complete.

For a Rasoi Rush basket line I start the price and stock lookups at once, on my own executor, and combine them:

\`\`\`java
var price = supplyAsync(() -> catalogue.price(sku), io);
var stock = supplyAsync(() -> inventory.units(sku, store), io);
var line = price.thenCombine(stock, BasketLine::new)
        .orTimeout(300, MILLISECONDS)
        .exceptionally(e -> BasketLine.unavailable(sku));
\`\`\`

An exception skips every later \`thenApply\` until a handler: \`exceptionally\` recovers, \`handle\` sees both result and error, and \`whenComplete\` observes without changing anything. The handler usually receives a \`CompletionException\`, so I unwrap \`getCause()\`. \`join()\` throws the unchecked \`CompletionException\`; \`get()\` throws the checked \`ExecutionException\`.

Two production details. Without an executor, \`supplyAsync\` uses the common \`ForkJoinPool\`, about one thread per core and shared by the whole JVM, so blocking calls there starve parallel streams and every other user. And \`orTimeout\` only completes the future exceptionally: the task keeps running, so the HTTP client still needs its own timeout. \`cancel(true)\` does not interrupt the task either.`,
    why: `The interviewer checks whether you can write a fan-out that fails safely. A 3 knows \`thenApply\` and \`thenCombine\`. A 4 passes an explicit executor, adds a timeout and a fallback, explains \`CompletionException\` wrapping, and knows that a timeout does not stop the underlying work. The trap is calling \`.get()\` on each future in turn inside the chain, which turns a parallel design back into a sequential one.`,
    followUps: [
      { q: '`thenApply` or `thenApplyAsync`?', a: `\`thenApply\` runs on whichever thread completes the previous stage, or on the caller if that stage is already done, which is fine for cheap transformations. \`thenApplyAsync\` hands the step to an executor, the common pool unless you pass one. Use the async form with your own executor when the step is slow or blocking.` },
      { q: 'Would you still write this with `CompletableFuture` on Java 25?', a: `For a request already running on a virtual thread, plain blocking calls on a virtual-thread executor with explicit timeouts are easier to read and debug, and structured concurrency will make the fan-out safer once it is final. \`CompletableFuture\` stays useful for event-driven code and for APIs that already return futures, such as \`KafkaTemplate.send\`.` },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Often',
    freqNote: 'Common in experienced Java rounds, usually as "call three services in parallel and combine the results"',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-06',
    cat: 'concurrency',
    q: 'How does `AtomicInteger` work without locks, and when would you use `LongAdder` instead?',
    answer: `\`AtomicInteger\` wraps a \`volatile int\` and updates it with compare-and-set (CAS): one atomic CPU instruction that says "set the value to 31 only if it is still 30" and reports whether it succeeded. \`incrementAndGet\` and \`updateAndGet\` retry in a loop until their CAS wins. No thread ever sleeps holding a lock, so there is no deadlock and no context switch, and the volatile semantics give visibility.

Two consequences matter. The function passed to \`updateAndGet\` or \`accumulateAndGet\` may run several times under contention, so it must be free of side effects. And CAS compares values, not history: if a value goes from A to B and back to A, a CAS still succeeds. That ABA problem rarely matters for counters, but it does for lock-free stacks and pointer swaps, where \`AtomicStampedReference\` adds a version stamp.

Under heavy contention many threads keep failing their CAS on the same cache line. \`LongAdder\` spreads increments across cells and adds them up in \`sum()\`, so writes scale, but \`sum()\` is not an atomic snapshot. I use it for metrics such as orders placed per dark store, and \`AtomicLong\` when I need an exact value at one moment, such as a sequence number.

For Rasoi Rush stock neither is the answer. Two inventory-service pods share no memory, so the decrement belongs in one conditional SQL update.`,
    why: `This probes whether you can explain lock-free code beyond "it is thread-safe". A 3 explains CAS. A 4 adds the retry loop and its consequence for side effects, the ABA problem, and why \`LongAdder\` trades exact reads for write scalability. The trap is treating atomics as a fix for an invariant that spans two variables, which still needs a lock or one atomic reference.`,
    followUps: [
      { q: 'How would you update two counters atomically together?', a: `CAS works on one variable, so either put both values into one immutable object and swap it with \`AtomicReference.compareAndSet\`, or protect both with a lock. In the database, one \`UPDATE\` that changes both columns of a row is atomic, and that is usually where such an invariant belongs.` },
      { q: 'Is `ConcurrentHashMap.merge` lock-free?', a: `Partly. Inserting into an empty bin uses CAS, but updating an existing bin locks that bin's first node with \`synchronized\`. So \`merge(sku, 1, Integer::sum)\` is atomic per key without being lock-free, and it scales well because different keys usually land in different bins.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A regular follow-up to the `volatile` question in concurrency rounds and question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-07',
    cat: 'concurrency',
    q: '`synchronized` or `ReentrantLock`: what does each give you, and which do you choose on Java 25?',
    answer: `Both are reentrant mutual-exclusion locks with the same memory effects: releasing either happens-before the next acquisition of the same lock. \`synchronized\` is part of the language, so the lock is always released when the block exits, even on an exception, and thread dumps show the owner directly.

\`ReentrantLock\` adds control. \`tryLock()\` and \`tryLock(timeout)\` let a thread give up instead of waiting for ever, which is one way out of deadlocks. \`lockInterruptibly()\` lets a waiting thread be cancelled. A fair lock, \`new ReentrantLock(true)\`, hands the lock over in arrival order at a cost in throughput. \`newCondition()\` gives several wait queues per lock, where a monitor has a single \`wait\` and \`notify\` set. The price is discipline: \`unlock()\` must sit in a \`finally\` block.

\`ReentrantReadWriteLock\` lets many readers in at once and suits read-heavy data such as a store's delivery-slot table, though under write contention it can be slower than a plain lock. \`StampedLock\` adds optimistic reads but is not reentrant, so it is easy to misuse.

On Java 25 I default to \`synchronized\` for short critical sections. The advice to replace it with \`ReentrantLock\` because of virtual-thread pinning dates from JDK 21, and JEP 491 removed that pinning in JDK 24. I reach for \`ReentrantLock\` when I need a timeout, interruption or several conditions.`,
    why: `It checks whether you choose by need rather than habit. A 3 lists the extra features of \`ReentrantLock\`. A 4 notes the identical memory semantics, the \`finally\` discipline and the read-write option, and knows that the JDK 21 pinning advice is outdated from JDK 24. The trap is calling \`synchronized\` slow: uncontended, it is cheap.`,
    followUps: [
      { q: 'What does reentrant mean?', a: `A thread that holds the lock can acquire it again without blocking itself; the lock counts the holds and is released when the count returns to zero. Without reentrancy, a \`synchronized\` method calling another \`synchronized\` method on the same object would deadlock on itself.` },
      { q: 'When does a fair lock make sense?', a: `When starvation is a real risk, for example a few threads that would otherwise lose every race for a hot lock. Fairness costs throughput, because the lock cannot go to a thread that is already running and ready to take it. I measure before choosing it; most services never need it.` },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'A frequent comparison question in Java concurrency banks; the virtual-thread angle is newer',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-08',
    cat: 'concurrency',
    q: 'What causes a deadlock, how do you find one in a running service, and how do you prevent it?',
    answer: `A deadlock needs four conditions at once: exclusive locks, threads that hold one lock while waiting for another, no way to take a lock away, and a cycle of waiting. In practice it is two code paths that take the same two locks in opposite orders. In a Rasoi Rush stock transfer, \`move(baner, kothrud)\` locks Baner and then Kothrud while \`move(kothrud, baner)\` locks Kothrud and then Baner; under load each thread gets its first lock and waits for ever.

To find it I take a thread dump with \`jcmd <pid> Thread.print\`. HotSpot detects cycles of monitors and \`java.util.concurrent\` locks among platform threads and prints "Found one Java-level deadlock" with both threads, the lock each holds and the one it wants. \`ThreadMXBean.findDeadlockedThreads()\` returns the same programmatically, which you can expose as a metric. The earlier symptom is usually a pool that stops making progress while CPU stays idle.

Prevention, in order: a global lock order, such as always locking stores by store code; never calling out to other code, especially remote calls, while holding a lock; \`tryLock\` with a timeout and a retry; and shorter critical sections. The database has the same failure with row locks. PostgreSQL detects the cycle and aborts one transaction with "deadlock detected", and updating rows in a consistent order, such as by SKU, avoids it.`,
    why: `Interviewers want the diagnosis path as much as the definition. A 3 recites the four conditions. A 4 gives a concrete opposite-order example, names the thread-dump line and \`findDeadlockedThreads\`, and offers lock ordering before timeouts. Mentioning that the database has the same failure, and resolves it by aborting a transaction, shows production experience. The trap is "restart the pod" as the fix.`,
    followUps: [
      { q: 'How is a livelock different?', a: `In a livelock no thread is blocked: they keep reacting to each other and retrying, so CPU is busy but no work completes, for example two clients that back off and retry in lockstep. Randomised, jittered back-off breaks the symmetry, which is also why retry policies add jitter.` },
      { q: 'The dump shows no deadlock, but every request thread is `BLOCKED` on one lock. What now?', a: `That is contention, not a deadlock: one holder is slow inside the lock. Find the thread that holds the monitor, the one with \`- locked <0x...>\` for that address, and read its stack. In the course's payment-service run the holder was refreshing a PaySetu token inside the lock. Move slow work out of the critical section.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Very often',
    freqNote: 'A classic of Java interviews; recent reports often add "how would you detect it in production"',
    modules: ['m01', 'm12'],
  },
  {
    id: 'iq-concurrency-09',
    cat: 'concurrency',
    q: 'How does `ConcurrentHashMap` achieve thread safety, and how is it different from `Collections.synchronizedMap`?',
    answer: `Since Java 8 it is a table of bins like \`HashMap\`, without the old segments. Reads take no lock: \`get\` reads the table and node fields with volatile semantics, so it sees the latest completed write. Inserting into an empty bin is one CAS. Updating a non-empty bin locks only that bin's first node with \`synchronized\`, so writers to different bins proceed in parallel. A bin with many collisions becomes a red-black tree when it grows past 8 nodes, provided the table has at least 64 bins.

Resizing is cooperative: the table doubles, moved bins are marked with a forwarding node, and a thread that meets one helps transfer bins instead of waiting. The size lives in striped counter cells, like \`LongAdder\`, so \`size()\` is an estimate while updates run; \`mappingCount()\` returns a \`long\`.

The API matters more than the internals. \`synchronizedMap\` wraps every call in one lock, and \`get\` followed by \`put\` is still a race. \`merge\`, \`compute\` and \`computeIfAbsent\` are atomic per key, so \`sold.merge("RR-SKU-0042", 2, Integer::sum)\` cannot lose an update. Null keys and values are rejected, so that \`get\` returning \`null\` always means absent. Iterators are weakly consistent and never throw \`ConcurrentModificationException\`.

One trap: the function passed to \`computeIfAbsent\` runs while the bin is locked, so it must be short and must not modify the same map, which can fail with \`IllegalStateException: Recursive update\`.`,
    why: `This is a depth check on the memory model and the API. A 3 says "segment locking", which is the Java 7 design. A 4 explains lock-free reads, CAS for empty bins, per-bin locks and cooperative resizing, and then says why the atomic compound methods matter more than the internals. The trap is believing that a sequence of thread-safe calls is itself atomic.`,
    followUps: [
      { q: 'Why does `ConcurrentHashMap` reject null values?', a: `In a concurrent map you cannot tell "absent" from "mapped to null" with a follow-up \`containsKey\`, because another thread may change the map between the two calls. Banning null makes a null from \`get\` mean absent, in one atomic step. \`HashMap\` allows null because single-threaded code can check safely.` },
      { q: 'Would you use it as a cache?', a: `For a small, bounded lookup inside one instance, yes, with \`computeIfAbsent\`. It has no size limit, expiry or eviction, so a general cache grows until the heap fills; Caffeine adds those. Prices shared by several catalogue-service pods cannot be invalidated across pods in a local map, which is why the course caches them in Redis.` },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A long-standing favourite in SDE-2 back-end interview reports, usually right after `HashMap` internals',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-10',
    cat: 'concurrency',
    q: 'How do you share an object safely between threads, and why is double-checked locking broken without `volatile`?',
    answer: `An object is safely published when another thread is guaranteed to see it fully constructed. Without that guarantee, a thread can see a non-null reference whose fields still hold default values, because the reference write may become visible before the constructor's writes.

The safe ways all create a happens-before edge: initialise the object in a static initialiser; store it in a \`volatile\` field or an \`AtomicReference\`; store it in a \`final\` field of an object that is itself safely published; or hand it over through a lock or a concurrent collection such as \`ConcurrentHashMap\` or a \`BlockingQueue\`.

Double-checked locking shows the failure. One thread checks \`instance == null\` without the lock while a second thread inside the lock runs \`instance = new TariffTable()\`, and the first thread can observe the reference before the table's fields. Declaring \`instance\` volatile forbids that. I prefer the holder idiom, because class initialisation is lazy and thread-safe by specification:

\`\`\`java
final class Tariffs {
    private static final class Holder {
        static final TariffTable TABLE = TariffTable.load();
    }
    static TariffTable table() { return Holder.TABLE; }
}
\`\`\`

Immutability removes most of the question. A record with immutable components and final fields can be shared freely once published, provided \`this\` did not escape during construction. In a Spring service the container hands singletons to request threads safely; the danger is mutable state inside them.`,
    why: `This separates candidates who know the memory model from those who memorised the singleton pattern. A 3 fixes double-checked locking with \`volatile\`. A 4 explains the reordering, lists the publication idioms and lands on immutability as the real design answer. The trap is the unsynchronised lazy getter, which can create two instances and publish a half-built one.`,
    followUps: [
      { q: 'What does it mean for `this` to escape during construction?', a: `Another thread gets a reference to the object before its constructor finishes, for example when the constructor starts a thread, registers \`this\` as a listener or stores it in a static field. That thread can see unset fields, even final ones, because the final-field guarantee applies only after construction completes.` },
      { q: 'Is an enum singleton better?', a: `It is the simplest safe singleton: the JVM initialises the constant once, thread-safely, and neither serialisation nor reflection can create a second instance. In Spring code you rarely need either pattern, because a singleton bean managed by the container covers the use case and stays replaceable in tests.` },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'The thread-safe singleton variant is common in question banks; safe publication itself comes up in senior rounds',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-11',
    cat: 'concurrency',
    q: 'How can a `ThreadLocal` leak memory or data, and what do scoped values change?',
    answer: `Each \`Thread\` holds a map from \`ThreadLocal\` to value. The keys are weak references but the values are strong, and a \`static final ThreadLocal\` never becomes unreachable, so a value lives as long as the thread. Pooled threads live as long as the application, so whatever one task stored is still there when the next task runs on that thread.

That causes two different bugs. Data bleed: a filter puts the customer ID or the MDC correlation ID in a thread-local, an exception skips the cleanup, and the next request on that Tomcat thread logs, or worse authorises, with someone else's identity. Memory leaks: a large cached object per thread, or, in an application server, a value whose class keeps a redeployed application's class loader and its metaspace alive. The fix is \`set\` before a \`try\` and \`remove()\` in \`finally\`, every time.

Virtual threads change the economics. There is one thread per task, so values die with the task, but a per-thread cache now means one copy per request, and \`InheritableThreadLocal\` copies values into every child thread.

Scoped values, final in Java 25, model request context better. \`ScopedValue.where(CORRELATION_ID, "c-7f3a").run(() -> handle(order))\` binds an immutable value for exactly that call. Every method below it can read the value, and the binding disappears when the call returns, even on an exception, so there is nothing to remove and nothing to leak.`,
    why: `Interviewers look for the mechanism and the production consequence. A 3 says "call \`remove\`". A 4 explains weak keys with strong values, separates data bleed from memory leaks, mentions the MDC case, and knows that scoped values are final in Java 25 with immutable bindings bounded by a call. The trap is assuming that virtual threads make thread-locals free.`,
    followUps: [
      { q: 'Spring keeps request data in thread-locals. Is that safe?', a: `\`RequestContextHolder\`, \`SecurityContextHolder\` and \`TransactionSynchronizationManager\` are thread-local holders, and the framework clears them in \`finally\` blocks of its filters and interceptors, so they are safe on the request thread. They break when work moves to another thread: an \`@Async\` method starts without the security context unless an executor decorator propagates it.` },
      { q: 'Can a scoped value reach threads started inside the scope?', a: `Yes, when you fork subtasks with \`StructuredTaskScope\`, which is Preview in JDK 27 (run with \`java --enable-preview --source 27\`): the subtasks inherit the bindings. A task submitted to an ordinary executor does not, so you pass the value explicitly or bind it again inside the task. Inheritance happens only where lifetimes nest.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Asked in experienced rounds as a production bug ("one customer saw another customer\'s data"); scoped values are a newer follow-up',
    modules: ['m01', 'm03'],
  },
  {
    id: 'iq-concurrency-12',
    cat: 'concurrency',
    q: 'What is structured concurrency, what is its status, and what do you use until it is final?',
    answer: `Structured concurrency treats the subtasks of one operation as a unit whose lifetime is a block of code. You open a \`StructuredTaskScope\`, \`fork\` subtasks, each on its own virtual thread, and \`join\` them, and the scope cannot close until every subtask has finished. With the default joiner, the first failure cancels the siblings by interrupting them and makes \`join()\` throw. If the parent is interrupted, the children are cancelled too, and thread dumps show the subtasks under their parent.

The status matters. It is **Preview in JDK 27**, the seventh preview (JEP 533), and JEP 543 finalises it in JDK 28, due in March 2027, without further change. Preview code compiles and runs only with the flag, for example \`java --enable-preview --source 27 Fanout.java\`. The API changed between previews: in JDK 27, \`StructuredTaskScope.open()\` uses the default joiner and \`join()\` throws \`ExecutionException\`, while JDK 25's fifth preview threw a different exception type. Code written against one preview may not compile on the next.

Until it is final, our Java 25 services use \`Executors.newVirtualThreadPerTaskExecutor()\` in try-with-resources, with explicit timeouts, and cancel the remaining futures when one fails; the M1 lab's stock fan-out works that way. The course's preview run shows what the scope adds: when the Kothrud store failed after 60 ms, the fan-out returned in about 100 ms instead of waiting 900 ms for the slow Bengaluru store.`,
    why: `It checks whether you track the platform accurately and keep preview APIs out of production. A 3 describes fork and join. A 4 explains cancellation on failure, states the exact status (Preview in JDK 27, final in JDK 28 under JEP 543) with the \`--enable-preview\` requirement, and names the production alternative. The trap is presenting a preview API as ready to ship.`,
    followUps: [
      { q: 'Why not ship preview code if it works?', a: `Preview APIs can change or disappear in the next release, as this one did between JDK 25 and 27, and class files compiled with preview features run only on that exact JDK release with \`--enable-preview\`. A service would be pinned to one JDK version and need rewriting at each upgrade.` },
      { q: 'How would you express "the first dark store that answers wins"?', a: `In JDK 27, with a joiner from \`StructuredTaskScope.Joiner.anySuccessfulOrThrow()\`, which cancels the remaining subtasks once one succeeds. On Java 25 without previews, \`ExecutorService.invokeAny\` gives the same policy: it returns the first successful result and cancels the tasks that have not completed.` },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Comes up with teams already on Java 21 or later, usually after the virtual-threads question',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-13',
    cat: 'concurrency',
    q: 'How would you implement a producer-consumer hand-off in Java, and why not with `wait` and `notify`?',
    answer: `I would use a bounded \`BlockingQueue\`. Producers call \`put\`, which blocks when the queue is full, and consumers call \`take\`, which blocks when it is empty, so the capacity gives back-pressure for free:

\`\`\`java
BlockingQueue<PickTask> tasks = new ArrayBlockingQueue<>(500);
// producer: order-service thread
tasks.put(new PickTask("RR-PNQ-2027-000123", "PNQ-BANER"));
// consumer: picker worker, gives up after 2 s so it can notice shutdown
PickTask next = tasks.poll(2, TimeUnit.SECONDS);
\`\`\`

The queue's internal lock provides the happens-before edge, so the consumer sees the task fully built. \`offer\` with a timeout lets a producer give up instead of blocking for ever, and \`poll\` with a timeout lets a consumer check whether it should stop.

With \`wait\` and \`notify\` you rebuild all of that by hand, and the classic bugs appear. Calling \`wait\` outside \`synchronized\` throws \`IllegalMonitorStateException\`. Checking the condition with \`if\` instead of a \`while\` loop breaks on spurious wake-ups and when another consumer takes the item first. \`notify\` wakes one arbitrary waiter, which can be another producer, so the system can stall where \`notifyAll\` would not. I can write that version in an interview, but I would not ship it.

Between Rasoi Rush services the queue is Kafka, and the same ideas come back as consumer lag and a bounded number of records in flight.`,
    why: `It tests whether you reach for the right abstraction and still know what it hides. A 3 writes a working \`BlockingQueue\` version. A 4 bounds the queue for back-pressure, uses timeouts for shutdown, and explains the \`while\` loop, spurious wake-ups and \`notifyAll\`. The trap is an unbounded \`LinkedBlockingQueue\`, which turns a slow consumer into an out-of-memory error.`,
    followUps: [
      { q: 'How do you stop the consumers cleanly?', a: `Either interrupt them, since \`take\` throws \`InterruptedException\`, or put one "poison pill" marker per consumer on the queue after the last real task, so each consumer drains the work and exits. Executors do the interrupt part for you: \`shutdownNow()\` interrupts workers blocked in \`take\`.` },
      { q: '`ArrayBlockingQueue` or `LinkedBlockingQueue`?', a: `\`ArrayBlockingQueue\` is always bounded and uses one lock for both ends. \`LinkedBlockingQueue\` has separate put and take locks, so it can give more throughput with several producers and consumers, but its default capacity is \`Integer.MAX_VALUE\`, so always pass one. \`SynchronousQueue\` holds nothing and hands each item directly to a waiting consumer.` },
    ],
    difficulty: 'Easy',
    type: 'Coding',
    freq: 'Often',
    freqNote: 'A common live-coding warm-up in Java rounds, in question banks and interview reports',
    modules: ['m01'],
  },
  {
    id: 'iq-concurrency-14',
    cat: 'concurrency',
    q: 'With virtual threads there is no pool size to tune. How do you stop 5,000 concurrent requests from overwhelming PostgreSQL or a partner API?',
    answer: `I move the limit from the thread pool to the scarce resource. With platform threads, Tomcat's 200 workers capped concurrency by accident. With \`spring.threads.virtual.enabled=true\` every request gets its own virtual thread, so the limit has to be explicit.

First I size each resource with Little's law: concurrency equals arrival rate times hold time. The order-history query holds a connection for about 50 ms, so 400 requests a second keep about 20 connections busy. A pool of 25 with a short \`connection-timeout\` covers that, and instances times pool size must stay under PostgreSQL's \`max_connections\`.

Then I put a limit in front of the resource and decide what happens beyond it. Inside one class that can be a \`Semaphore\`:

\`\`\`java
private final Semaphore paySetuPermits = new Semaphore(40);

PaymentStatus status(String orderId) throws InterruptedException {
    if (!paySetuPermits.tryAcquire(100, MILLISECONDS)) {
        throw new TooBusyException(orderId);
    }
    try {
        return paySetu.status(orderId);
    } finally {
        paySetuPermits.release();
    }
}
\`\`\`

In Spring Framework 7 the declarative version is \`@ConcurrencyLimit\` with the \`REJECT\` policy, enabled by \`@EnableResilientMethods\`; a Resilience4j bulkhead adds metrics. Rejections map to 503 with \`Retry-After\`, so overload becomes fast, honest failures instead of a queue of requests timing out.

In the course's load test at 400 requests a second, virtual threads with a pool of 10 produced 1,633 pool timeouts; a pool of 25 behind \`@ConcurrencyLimit(25)\` answered 3,930 requests at a p95 of 52 ms and shed 71.`,
    why: `This checks whether you understand that virtual threads remove a limit you were relying on. A 3 says "use a semaphore". A 4 sizes the resource with Little's law, puts the limit where the scarce resource is, prefers fast rejection to unbounded waiting, and keeps the connection budget across instances in mind. The trap is a fixed pool of virtual threads, which hides the limit in the wrong place.`,
    followUps: [
      { q: 'Why reject instead of queueing behind the limit?', a: `A waiting request still holds memory, a socket and the client's patience, and most callers time out and retry anyway, which adds load. Rejecting at once with 503 and \`Retry-After\` lets clients back off and keeps latency low for the requests you accept. A short bounded wait can still absorb small bursts.` },
      { q: 'Does waiting on a `Semaphore` pin a virtual thread?', a: `No. \`Semaphore.acquire\` parks through \`LockSupport\`, so a waiting virtual thread unmounts and frees its carrier. That makes a semaphore one of the cheapest ways to limit concurrency with virtual threads, and the JDK's own guidance on virtual threads recommends semaphores instead of pooling.` },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'A newer design question for teams moving to virtual threads, in 2026 senior banks and interview write-ups',
    modules: ['m01', 'm12'],
  },
  {
    id: 'iq-concurrency-15',
    cat: 'concurrency',
    q: 'How does thread interruption work, and how do you shut down an `ExecutorService` cleanly?',
    answer: `Interruption is a cooperative request, not a kill. \`thread.interrupt()\` sets a flag. Blocking methods such as \`sleep\`, \`wait\`, \`join\`, \`BlockingQueue.take\` and \`Future.get\` notice it, clear it and throw \`InterruptedException\`; code in a busy loop has to check \`Thread.currentThread().isInterrupted()\` itself. A platform thread blocked in a classic \`Socket\` read does not react at all, which is one more reason every remote call needs a timeout.

The rule for \`InterruptedException\` is to handle it or propagate it. If I cannot rethrow it, I restore the flag with \`Thread.currentThread().interrupt()\` so the code above me still sees the request. Catching it, logging and carrying on is the bug that makes shutdown hang.

For an executor, \`shutdown()\` stops accepting tasks and lets queued ones finish, \`awaitTermination(timeout)\` waits, and \`shutdownNow()\` interrupts running tasks and returns the ones that never started. The usual sequence is shutdown, wait up to a deadline, then \`shutdownNow\` and a short final wait. Since JDK 19 \`ExecutorService\` is \`AutoCloseable\`, so try-with-resources waits for submitted tasks.

In a Spring Boot service I rarely write this by hand. Executors declared as beans are shut down when the context closes, and a background poller such as the stock-sync job implements \`SmartLifecycle\`, so its \`stop()\` runs in phase order within \`spring.lifecycle.timeout-per-shutdown-phase\`, 30 seconds by default, when Kubernetes sends \`SIGTERM\`.`,
    why: `The interviewer checks whether your background code stops when asked. A 3 explains \`shutdown\` versus \`shutdownNow\`. A 4 explains the flag, restores it when it cannot propagate the exception, and connects shutdown to the platform: \`SIGTERM\`, context close and lifecycle phases. The trap is swallowing \`InterruptedException\`, which turns every rolling deploy into a 30-second wait followed by a kill.`,
    followUps: [
      { q: 'Why restore the interrupt flag instead of ignoring the exception?', a: `Throwing \`InterruptedException\` clears the flag, so if you swallow it, nothing further up the stack knows a stop was requested: a worker loop keeps polling and the executor's \`awaitTermination\` times out. Calling \`Thread.currentThread().interrupt()\` puts the request back for the caller to act on.` },
      { q: 'What happens to tasks still running when the JVM exits?', a: `On \`SIGTERM\` the JVM runs its shutdown hooks, including Spring's context close, and then halts; threads still running at that point stop where they are, without their \`finally\` blocks. \`kill -9\` and an \`OOMKilled\` container skip even the hooks. Work that must not be lost needs a durable record, such as an outbox row, not an in-memory queue.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Asked in senior concurrency rounds and in code reviews of background workers',
    modules: ['m01', 'm03'],
  },
  {
    id: 'iq-concurrency-16',
    cat: 'concurrency',
    q: 'How do you test that a class is thread-safe, and how do you make a race show up reliably?',
    answer: `A single-threaded unit test proves nothing about thread safety, so I write a stress test that maximises overlap and asserts an exact invariant. All threads wait at a latch and start together, each repeats the operation many times, and the result must be exact:

\`\`\`java
var start = new CountDownLatch(1);
try (var pool = Executors.newFixedThreadPool(16)) {
    for (int t = 0; t < 16; t++) pool.submit(() -> {
        start.await();
        for (int i = 0; i < 10_000; i++)
            ledger.recordSale("RR-SKU-0042", 1);
        return null;
    });
    start.countDown();
}
assertThat(ledger.sold("RR-SKU-0042")).isEqualTo(160_000);
\`\`\`

I use more threads than cores and run the test repeatedly in CI. A pass is evidence, not proof. The course's race example shows what failure looks like: a plain counter ended at 997,531 instead of 1,000,000.

Memory-model bugs, such as a missing \`volatile\`, rarely show up this way, because x86 hardware allows fewer reorderings than the Java Memory Model and a short run may never get the bad JIT compilation. OpenJDK's jcstress harness runs tiny actor methods millions of times and reports forbidden outcomes. For asynchronous behaviour I never sleep in tests; Awaitility waits for a condition, \`await().atMost(5, SECONDS).until(...)\`, so tests are fast when things work and fail with a clear message when they do not.

For Rasoi Rush stock, the real proof is at the database: 200 concurrent reservations against PostgreSQL with zero oversells, the P2 acceptance test.`,
    why: `It shows whether you can prove a fix rather than assert it. A 3 writes a multi-threaded test. A 4 maximises contention with a start latch, asserts an exact invariant, treats a pass as evidence rather than proof, names jcstress for memory-model questions and replaces sleeps with condition waits. The trap is a test that sleeps and hopes.`,
    followUps: [
      { q: 'Why release the threads with a latch instead of starting them in a loop?', a: `Starting threads takes time, so the first thread may finish all its work before the last one starts, and the operations never overlap. A latch makes every thread wait at the line and start together, which raises the chance that two of them interleave inside the critical section.` },
      { q: 'The stress test passes on your laptop but the race appears in production. Why?', a: `Production has more cores, different timing, a warmed-up JIT that compiles the code differently, and far more iterations over weeks. Run the test longer, with more threads than cores and after a warm-up, but mostly fix it by design: immutability, atomic operations, or an invariant enforced by the database.` },
    ],
    difficulty: 'Hard',
    type: 'Coding',
    freq: 'Sometimes',
    freqNote: 'Comes up in senior rounds and in European interviews that weigh tests heavily, including take-home reviews',
    modules: ['m01', 'm09'],
  },
  {
    id: 'iq-concurrency-17',
    cat: 'concurrency',
    q: 'What are the JVM\'s memory areas, and which errors does each one produce when it runs out?',
    answer: `The heap holds objects and is shared by all threads; with G1 it is split into regions used as young space, eden and survivors, or old space, and the string pool lives there too. Each platform thread has its own stack of frames with local variables and partial results, 1 MB reserved by default on Linux x64; a virtual thread's stack is a heap object that grows and shrinks. Metaspace, in native memory since Java 8 replaced PermGen, holds class metadata. The code cache holds JIT-compiled code. Then there is memory the JVM uses outside the heap: GC data structures, direct \`ByteBuffer\`s used by NIO and Netty, and whatever native libraries allocate.

Each area fails in its own way. Deep or unbounded recursion overflows a stack with \`StackOverflowError\`. A full heap gives \`OutOfMemoryError: Java heap space\`. Class loader leaks or huge numbers of generated classes give \`OutOfMemoryError: Metaspace\`. Direct buffers beyond \`MaxDirectMemorySize\` give "Cannot reserve ... bytes of direct buffer memory". Too many platform threads can fail with "unable to create native thread".

The production point is that the process uses far more than the heap. In the course's native-memory run, order-service with a 256 MB maximum heap committed 292 MB under load, only 48 MB of it heap. A container limit has to budget for all of it.`,
    why: `It is an opener, so precision decides the score. A 3 lists heap, stack and metaspace. A 4 also names the areas outside the heap, maps each area to its error message, and notes that virtual-thread stacks live on the heap. The trap is saying that metaspace is part of the heap, or sizing a container by \`-Xmx\` alone.`,
    followUps: [
      { q: 'Where do local variables and objects live?', a: `A local primitive or reference lives in the thread's stack frame; the object it refers to lives on the heap. The JIT's escape analysis can avoid allocating an object that never leaves a method by replacing it with scalars, but that is an optimisation, not something to design around.` },
      { q: 'What replaced PermGen, and why does it matter?', a: `Metaspace, in Java 8. Class metadata moved to native memory that grows on demand, so the old fixed \`PermGen space\` errors disappeared, but metaspace is unlimited by default. A class loader leak, for example after repeated redeploys, now grows native memory instead of failing early, unless you set \`MaxMetaspaceSize\`.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A staple of Java screens at every level, in question banks and interview reports',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-18',
    cat: 'concurrency',
    q: 'How does the JVM size its heap inside a container, and how do you choose `MaxRAMPercentage`?',
    answer: `With \`UseContainerSupport\`, on by default, HotSpot reads the cgroup memory and CPU limits instead of the host's. With no \`-Xmx\`, the maximum heap is \`MaxRAMPercentage\` of the limit, 25% by default, or 50% when the limit is very small, and the initial heap is about 1.6%. So a 1 GiB pod with no flags gets a 256 MB heap and leaves most of its memory unused. The CPU limit matters too: on JDK 25 a pod with one CPU or less than 1,792 MB gets the Serial collector, and only from JDK 27 is G1 chosen everywhere.

I set \`-XX:MaxRAMPercentage\` in the image rather than \`-Xmx\`, so the heap follows the limit when someone resizes the pod, and I choose the percentage from the non-heap budget, not from habit. For a 1 GiB order-service pod, 75% leaves 256 MB for metaspace, code cache, thread stacks, direct buffers and GC structures, and the course's run with a 256 MB heap already committed 244 MB outside it under load. So I start around 60 to 75%, cap \`MaxDirectMemorySize\`, and confirm with Native Memory Tracking on a canary at peak load. On JDK 25 I also select the collector explicitly with \`-XX:+UseG1GC\`, so a small pod does not quietly run Serial.

Memory requests equal limits, and an alert on working-set memory near the limit sits next to the heap panels, because the kernel kills on total memory, not heap.`,
    why: `This checks whether you treat heap sizing as arithmetic. A 3 knows \`MaxRAMPercentage\`. A 4 knows the 25% default, explains why the percentage depends on the non-heap budget, mentions the JDK 25 collector choice on small pods, and verifies with NMT under load. The trap is 90%, or \`-Xmx\` equal to the limit, which invites the kernel's OOM killer.`,
    followUps: [
      { q: 'What is the difference between `-Xmx` and `MaxRAMPercentage`?', a: `\`-Xmx\` is an absolute size fixed in the start command, and it wins if both are set. \`MaxRAMPercentage\` is relative to the detected container limit, so the same image adapts when the limit changes from 1 GiB to 2 GiB. Use one of them, not both, and check what the JVM chose once with \`jcmd <pid> VM.flags\`.` },
      { q: 'How do you see what the JVM actually chose?', a: `Run \`java -XX:+PrintFlagsFinal -version\` inside the container, or \`jcmd <pid> VM.flags\` on the running process, and read \`MaxHeapSize\` and the selected collector; \`java -Xlog:os+container=debug -version\` shows the limits HotSpot detected. The memory calculator in [lesson 12.3](#/learn/m12/l12-3) works the same budget for your own pod.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Comes up for roles that run Java on Kubernetes, often inside a memory-incident question',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-19',
    cat: 'concurrency',
    q: 'G1 or ZGC: how does each collector work, and how do you choose for a Spring Boot service?',
    answer: `Both are generational and both mark concurrently; they differ in how much work stops the application.

G1, the default for services, divides the heap into equal regions. Young collections copy live objects out of eden and survivor regions in short stop-the-world pauses. When the old generation fills past a threshold, G1 marks it concurrently and then reclaims the old regions with the most garbage in *mixed* collections, aiming at a pause target of 200 ms (\`MaxGCPauseMillis\`), usually far shorter in practice. Objects of half a region or more are *humongous* and get contiguous regions of their own, a classic source of trouble with large byte arrays.

Generational ZGC also relocates objects while the application runs, using load barriers on reference reads, so pauses stay below a millisecond whatever the heap size. It pays with extra CPU and needs heap headroom, because the application keeps allocating during a cycle; if headroom runs out, threads stall waiting for memory. Since JDK 24, generational mode is ZGC's only mode.

For order-service I keep G1: it balances throughput and pause times with modest headroom. I would move to ZGC only when GC logs or JFR show that pauses dominate the p99 customers see, typically with large heaps, and only if I can give it more memory and CPU. Parallel suits batch throughput, and Serial suits tiny single-CPU containers.`,
    why: `The interviewer wants mechanisms and a decision rule, not "ZGC is newer". A 3 says G1 has regions and ZGC has low pauses. A 4 explains mixed collections, humongous objects, ZGC's concurrent relocation and its headroom cost, and makes the switch depend on measured pause impact. The trap is changing collectors without GC logs or a latency target.`,
    followUps: [
      { q: 'What is a humongous allocation, and how do you avoid trouble with it?', a: `In G1, an object of at least half a region, such as a 4 MB buffer with 2 MB regions, is allocated in contiguous regions of its own, directly in the old generation. Many of them fragment the heap and can force full collections. Stream large payloads instead of buffering them, or raise \`G1HeapRegionSize\` after checking the GC log.` },
      { q: 'How do GC pauses show up in your metrics?', a: `As p99 and maximum latency spiking together across unrelated endpoints, in Micrometer's \`jvm.gc.pause\` timer, and as pause events with durations in the GC log. Correlate them: if request spikes line up with long pauses, GC is the cause; if not, look at locks, pools and downstream calls first.` },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'A regular JVM question in senior back-end rounds, often paired with "what would you change if p99 is GC-bound"',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-20',
    cat: 'concurrency',
    q: 'GC pauses seem to hurt p99. How do you tune the garbage collector without guessing?',
    answer: `First I prove that GC is the problem. I turn on unified GC logging, \`-Xlog:gc*:file=/dumps/gc.log:time,uptime:filecount=5,filesize=20M\`, or read the GC events in the continuous JFR recording, and line up pause times with the latency spikes. If they do not line up, tuning the collector changes nothing.

If they do, I look at causes before flags. Allocation rate: a service that allocates gigabytes a second, often from logging, JSON of large payloads or temporary objects in hot loops, triggers frequent young collections; JFR's allocation-by-class view finds the source, and allocating less beats any flag. Live-set size: if the old generation stays full after collections, the heap is too small or something leaks, and two class histograms tell which. Humongous objects: large arrays that G1 places straight into old regions.

Then I change one thing at a time under the same load test: the heap size first, then the pause goal (\`MaxGCPauseMillis\`) if needed, and only then the collector, for example generational ZGC for a large heap with a strict p99. I do not copy flag lists from old blog posts; many old tuning flags are now defaults or obsolete.

The course's own profiling run is a reminder to look at the code too. A basket validator compiled regular expressions on every call, and the fix that raised saturated throughput from 14,419 to 25,180 requests a second was a \`static final Pattern\`, not a GC flag.`,
    why: `This tests method under pressure. A 3 suggests switching to ZGC. A 4 proves the correlation with GC logs or JFR first, attacks allocation rate and live-set size before flags, changes one variable at a time under a fixed load, and switches collectors only with evidence. The trap is a list of tuning flags with no measurement, which often makes things worse.`,
    followUps: [
      { q: 'What does a growing old generation after every full collection tell you?', a: `The live set is growing: objects stay reachable, which points to a leak or an unbounded cache rather than a tuning problem. Take two class histograms under the same load to see which class grows, then a heap dump to find who holds it. A bigger heap only delays the failure.` },
      { q: 'Should application code call `System.gc()`?', a: `Almost never. It requests a full collection, which on G1 is a long stop-the-world pause unless \`ExplicitGCInvokesConcurrent\` is set, and the JVM schedules collections better than application code can. The JDK itself calls it when direct buffer memory runs low, so \`-XX:+DisableExplicitGC\` can delay buffer cleanup into an \`OutOfMemoryError\`; check before setting it.` },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Appears in senior JVM rounds and production-scenario discussions in recent reports',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-21',
    cat: 'concurrency',
    q: 'How do you take and read a thread dump during an incident?',
    answer: `I take three dumps a few seconds apart, before anyone restarts the pod, because one dump is a snapshot and three show what is stuck. On a platform-thread service I run \`jcmd <pid> Thread.print\` from inside the container or an ephemeral debug container. On a virtual-thread service I use \`jcmd <pid> Thread.dump_to_file -format=json threads.json\`, because \`Thread.print\` lists platform threads only. Actuator's \`threaddump\` endpoint gives the same over HTTP if it is exposed internally.

Then I read it from the symptom. Many threads \`BLOCKED\` on the same monitor address means contention: I search for the thread with \`- locked <0x...>\` for that address and read what it is doing. Many threads \`TIMED_WAITING (parking)\` inside \`HikariPool.getConnection\` means pool exhaustion, so the question becomes who holds the connections and for how long. Threads \`RUNNABLE\` in socket reads point at a slow downstream call without a read timeout. A "Found one Java-level deadlock" section at the end is a deadlock. A thread at the same frame in all three dumps is my main suspect.

In the course's payment-service run, 16 of 20 request threads were \`BLOCKED\` on one \`PaySetuTokens\` monitor while the holder slept in \`refresh()\`: the token was refreshed on every call, inside the lock, because the refresh margin was longer than the token's life. The fix is a correct expiry check, with the slow refresh kept out of the lock.`,
    why: `Interviewers want a reading method, not the command alone. A 3 knows \`jstack\` or \`jcmd\`. A 4 takes several dumps, uses the JSON format for virtual threads, maps patterns to causes such as contention, pool waits, slow sockets and deadlocks, and follows the lock address to its holder. The trap is restarting first, which destroys the evidence.`,
    followUps: [
      { q: 'How do you find the thread behind high CPU?', a: `Run \`top -H -p <pid>\` to see CPU per thread, convert the hottest thread ID to hexadecimal, and find the matching \`nid=0x...\` in a thread dump. Better still, record a CPU profile with JFR or async-profiler, which samples many stacks over time instead of trusting a single moment.` },
      { q: 'Is taking a thread dump safe in production?', a: `\`Thread.print\` stops the JVM at a safepoint for a moment, longer with many threads, so a few dumps are fine. A dump holds stack traces and lock addresses, not object contents, so it is far less sensitive than a heap dump, though thread names and frames can still reveal internal hostnames.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Common in production-oriented rounds, usually after "the service is slow but CPU is idle"',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-22',
    cat: 'concurrency',
    q: 'What is JDK Flight Recorder, and how would you use it on a production service?',
    answer: `JFR is an event recorder built into HotSpot. It writes timestamped events, such as GC pauses, lock waits above a threshold, socket reads, class loading, allocation samples and method samples, into thread-local buffers and then to disk, with overhead low enough to leave on all the time with the default settings.

I run every service with a continuous ring-buffer recording, for example \`-XX:StartFlightRecording=settings=default,maxage=30m,maxsize=250m,filename=/dumps/always.jfr\`. When an incident starts, \`jcmd <pid> JFR.dump filename=/dumps/incident.jfr\` writes out the last 30 minutes, so I get the minutes before the problem, not only after it. For a focused investigation I start a short \`profile\` recording with \`JFR.start\`.

To read it, \`jfr summary\` counts events, \`jfr view hot-methods\`, \`gc-pauses\` or \`allocation-by-class\` gives quick reports over SSH, and JDK Mission Control draws flame graphs and runs an automated analysis. On JDK 25 the CPU-time sampler, \`jdk.CPUTimeSample\`, is experimental and Linux-only, and it also counts CPU spent in native code. For virtual threads, the \`jdk.VirtualThreadPinned\` event finds pinning.

Two cautions. I choose CPU profiling when CPU is high, and wall-clock profiling or lock and socket events when CPU is idle but requests are slow. And I treat recordings as sensitive: the default settings record environment variables and system properties, so a database password passed in an environment variable ends up in the file.`,
    why: `It shows whether you can get evidence from a live JVM cheaply. A 3 knows JFR exists. A 4 runs it continuously as a ring buffer, dumps it before restarting, chooses CPU or wall-clock evidence by symptom, and knows that the JDK 25 CPU-time sampler is experimental. Mentioning that recordings contain environment variables shows production care. The trap is attaching a heavy profiler, or restarting first.`,
    followUps: [
      { q: 'JFR or async-profiler?', a: `Both sample without safepoint bias. JFR is built in, always available on the pod, and records far more than CPU: GC, locks, I/O and allocation. async-profiler is an established external tool with excellent CPU, allocation and wall-clock flame graphs, but it must be installed and may need kernel settings in managed clusters. In the course's profiling run the two agreed within half a percentage point.` },
      { q: 'How do you find a slow lock with JFR?', a: `Look at \`jdk.JavaMonitorEnter\` events, which the default settings record for waits above 20 ms, and \`jdk.ThreadPark\` events for \`java.util.concurrent\` locks. Each gives the monitor class, the waiting time and the stack, so \`jfr print --events jdk.JavaMonitorEnter\` points straight at contention such as the PaySetu token lock.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Asked in senior rounds focused on performance and diagnostics; less common in first screens',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-23',
    cat: 'concurrency',
    q: 'How do you find a memory leak in a Java service?',
    answer: `First I confirm it is a heap leak and not something else. The sign is the heap used *after* each collection climbing over hours under steady load, visible in GC logs or in the JVM memory metrics. If the heap is flat but the process keeps growing, it is native memory, and Native Memory Tracking is the tool instead.

Then I find what grows. \`jcmd <pid> GC.class_histogram\` lists live instances and their shallow bytes per class. I take two under the same load a few minutes apart and compare them. In the course's run, \`TrackingEvent\` went from 2,000 to 4,000 instances after 2,000 more polls: one leaked object per request.

A histogram shows *what* accumulates, not *who holds it*. For that I write a heap dump, \`jcmd <pid> GC.heap_dump -gz=1 /dumps/heap.hprof.gz\`, and open it in Eclipse MAT. The dominator tree ranks objects by retained size, and the path to the GC root names the culprit, there a static \`ArrayList\` in \`TrackingLog\` that nobody trimmed. The usual suspects are unbounded caches and static collections, listeners that are never removed, \`ThreadLocal\` values on pooled threads, and map keys with broken \`equals\` and \`hashCode\`.

Heap dumps pause the JVM and contain everything in memory, including tokens, UPI IDs and phone numbers. I take them on one pod, store them encrypted with short retention, and never copy them to a laptop casually.`,
    why: `Interviewers want a method that ends at a line of code. A 3 says "take a heap dump". A 4 separates heap growth from native growth, compares two histograms, uses MAT's dominator tree and the GC-root path, and treats dumps as sensitive data. The trap is raising \`-Xmx\`, which only delays the next failure.`,
    followUps: [
      { q: 'What is the difference between shallow and retained size?', a: `Shallow size is the memory of the object itself. Retained size is everything that would be freed if it became unreachable, including the objects only it keeps alive. A 32-byte event that holds a 2 KB array has a small shallow size and a large retained one, which is why histograms understate leaks.` },
      { q: 'Can Java leak memory if the garbage collector frees unreachable objects?', a: `Yes. A leak in Java is memory that stays reachable although the program will never use it again, so the collector must keep it. A static map that only grows, a cache without eviction or a listener list that is never cleaned are all reachable, and no collector can help.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Very often',
    freqNote: 'A very common production question in recent Java back-end banks and interview reports',
    modules: ['m12'],
  },
  {
    id: 'iq-concurrency-24',
    cat: 'concurrency',
    q: 'How does class loading work, and what is the difference between `ClassNotFoundException` and `NoClassDefFoundError`?',
    answer: `A class is loaded the first time it is needed, in three phases. Loading finds the bytes and creates the class. Linking verifies the bytecode, prepares static fields with default values and resolves references. Initialisation runs the static initialisers once, and the JVM makes other threads wait until it has finished, which is why the holder idiom is a safe lazy singleton.

The JDK has three built-in loaders: the bootstrap loader for core modules such as \`java.base\`, the platform loader for the other JDK modules, and the application loader for the class path. Each asks its parent before looking itself, so application code cannot replace \`java.lang.String\`. A class's identity is its name plus the loader that defined it, so one class loaded by two loaders gives two different types, and a cast between them throws \`ClassCastException\`.

\`ClassNotFoundException\` is a checked exception from an explicit lookup by name, such as \`Class.forName("org.postgresql.Driver")\`, when no loader can find the class. \`NoClassDefFoundError\` is an error when a class that existed at compile time is missing at run time, usually a dependency left out of the image, or when its static initialiser failed earlier, reported as \`NoClassDefFoundError: Could not initialize class\`.

A Spring Boot executable jar adds one layer: \`JarLauncher\` builds a class loader over the nested jars in \`BOOT-INF/lib\` and then calls your main class. That is also why the JDK's AOT cache needs the extracted jar layout.`,
    why: `It is a fundamentals check with a practical edge. A 3 explains delegation and the two exceptions. A 4 adds the three phases, thread-safe initialisation, class identity per loader, and how Boot's launcher fits in. The trap is treating \`NoClassDefFoundError\` as "class not on the class path" only and missing the failed-static-initialiser case.`,
    followUps: [
      { q: 'Why can a class loader leak cause `OutOfMemoryError: Metaspace`?', a: `A class loader stays alive while anything references one of its classes or instances, and it keeps all its classes' metadata in metaspace. A thread-local value, a static registry or a JDBC driver registered by a web application can pin the loader after a redeploy, so each redeploy adds another full copy of the classes.` },
      { q: 'What do class data sharing and the AOT cache change?', a: `Class data sharing maps already parsed class metadata from an archive instead of parsing jars at every start. The AOT cache of JDK 24 and 25 goes further and stores classes already loaded and linked, plus method profiles from a training run. In the course's run it cut catalogue-service start-up from about 2.2 to 1.1 seconds; it needs the same JDK and class path as the training run.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A regular JVM fundamentals question in banks and screens; the Spring Boot jar angle shows experience',
    modules: ['m12'],
  },
];

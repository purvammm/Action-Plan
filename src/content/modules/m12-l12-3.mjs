// Lesson 12.3 · JVM memory and GC
export default {
  id: 'l12-3',
  num: '12.3',
  title: 'JVM memory and GC',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-7', 'l12-2'],
  simple:
    'A Java service uses much more memory than its heap: class metadata, compiled code, one stack per thread and buffers outside the heap all count. In a container, the kernel adds all of it up, and when the total crosses the limit it kills the process without any Java error. Sizing a container means choosing a heap, leaving room for everything else, and picking a garbage collector that suits the pod.',
  analogy: {
    text:
      'The Kothrud dark store rents a unit of 1,000 square feet. The stock racks (the heap) are what everyone talks about, but the floor also needs the packing counter, the cold room, the riders\' bench and an aisle for every picker: metaspace, compiled code, thread stacks and buffers. If the owner fills 900 square feet with racks because stock is what the store sells, the first busy evening blocks the aisles. And the landlord, like the Linux kernel, does not negotiate: cross the line once and you are out.',
    limit:
      'The analogy breaks on reservations: the JVM reserves far more address space than it uses (1,754 MB reserved against 218 MB committed in the recorded run), and only memory that is actually touched counts against the container limit.',
  },
  how: `#### Where the memory goes

| Area | What lives there | Sized by (JDK 25 default) |
|---|---|---|
| Java heap | your objects | \`-Xmx\`, or \`MaxRAMPercentage\` of the container limit (25) |
| Metaspace | class metadata | \`MaxMetaspaceSize\` (unlimited) |
| Compressed class space | class structures referenced by object headers | \`CompressedClassSpaceSize\` (1 GB reserved) |
| Code cache | JIT-compiled code | \`ReservedCodeCacheSize\` (240 MB reserved) |
| Thread stacks | one per platform thread | \`-Xss\` (1 MB reserved each on Linux x64) |
| GC structures | remembered sets, card tables, marking bitmaps | the collector and the heap size |
| Direct buffers | \`ByteBuffer.allocateDirect\`, NIO, Netty | \`MaxDirectMemorySize\` (defaults to the maximum heap) |
| Native libraries | \`malloc\` by zlib, TLS, JNI code | nothing in the JVM |

The recorded run started order-service with \`-Xmx256m\` and *Native Memory Tracking* (NMT, \`-XX:NativeMemoryTracking=summary\`). After start-up it had committed 218 MB, its resident set (RSS, the memory really in RAM) was 221 MB, and only 24 MB of heap was in use. Then 200 busy request threads and 48 MB of direct buffers added 74 MB committed: the \`Thread\` line grew by 26 MB and \`Other\` (direct buffers) by 48 MB, while the \`Java Heap\` line did not move. RSS reached 272 MB. NMT also separates *reserved* address space (2,003 MB) from *committed* memory (292 MB); only committed pages that have been touched count against a container limit. When the buffers reached \`MaxDirectMemorySize\` (64 MB in that run), the next one failed with \`OutOfMemoryError: Cannot reserve 1048576 bytes of direct buffer memory\`, a Java error, raised inside the JVM.

Virtual threads change the thread line. Their stacks are heap objects that grow and shrink with the call depth, so 10,000 parked virtual threads cost heap, not 10,000 stack reservations of 1 MB each.

#### Container ergonomics

With \`UseContainerSupport\` (on by default), HotSpot reads the cgroup memory and CPU limits instead of the host's. With no \`-Xmx\`, the maximum heap is \`MaxRAMPercentage\` (25%) of the limit, or \`MinRAMPercentage\` (50%) when the limit is very small, and the initial heap is \`InitialRAMPercentage\` (1.5625%). The recorded table imitated limits with \`-XX:MaxRAM\` and \`-XX:ActiveProcessorCount\`: 128 MB gave a 64 MB heap, 1 GB gave 256 MB, and 2 GB with \`MaxRAMPercentage=75\` gave 1,536 MB. JDK 25 also chooses the collector from the limits: with a single CPU or less than 1,792 MB it selects Serial, so the 1-CPU rows show Serial and the 2-CPU rows G1.

JDK 27 changed two of these behaviours. G1 is now selected in every environment (JEP 523), which the recorded JDK 27 row shows on one CPU, and \`-XX:MaxRAM\` was removed (\`Ignoring option MaxRAM; support was removed in 27.0\`), so experiments need real limits or \`-Xmx\`.

In images, set \`-XX:MaxRAMPercentage\` rather than \`-Xmx\`, so the heap follows the pod's limit, and choose the percentage from the non-heap budget, not from habit. Seventy-five per cent of 1 GiB leaves 256 MB for everything else in the table above. The recorded service, with only a 256 MB heap, already committed 244 MB outside the heap under load (292 MB in total, 48 MB of it heap). Use the simulator under *Try it* to work the same arithmetic for your own pod.

{{diagram:l12-3-budget}}

#### Choosing a collector

| Collector | Pauses | Best for | Select with |
|---|---|---|---|
| G1 | target 200 ms (\`MaxGCPauseMillis\`), usually far shorter | services: the default | default; always the default from JDK 27 |
| Generational ZGC | under a millisecond, mostly concurrent | large heaps with a strict p99 | \`-XX:+UseZGC\` |
| Parallel | longer, all threads stopped | batch throughput | \`-XX:+UseParallelGC\` |
| Serial | stop-the-world, one thread | tiny heaps on one CPU | \`-XX:+UseSerialGC\` |

G1 divides the heap into equal regions (1 MB each for a 256 MB heap), collects young regions in short pauses, and reclaims old regions incrementally in *mixed* collections, so it rarely needs a full collection. ZGC does almost all of its work while the application runs, so pauses stay below a millisecond whatever the heap size; it pays with CPU and needs more heap headroom, because the application keeps allocating during a collection. ZGC gained a generational mode in JDK 21, and since JDK 24 that is its only mode, so \`-XX:+ZGenerational\` is ignored with a warning.

#### Compact object headers

Every object starts with a header: 12 bytes on 64-bit HotSpot with compressed class pointers. JEP 519 made *compact object headers* a product feature in JDK 25 (opt in with \`-XX:+UseCompactObjectHeaders\`), shrinking the header to 8 bytes; JEP 534 makes it the default in JDK 27. Small objects gain the most. In the recorded run, a \`Paise\` record with one \`long\` fell from 24 to 16 bytes, a three-field \`BasketLine\` from 32 to 24, and the heap after GC from 62 MB to 47 MB for two million objects.

#### OOMKilled is not OutOfMemoryError

An \`OutOfMemoryError\` comes from the JVM: one of its own limits (heap, metaspace, direct memory) was reached, and you get a stack trace and, with \`-XX:+HeapDumpOnOutOfMemoryError\`, a heap dump. \`OOMKilled\` comes from the Linux kernel: the container's total memory crossed its cgroup limit and the kernel sent \`SIGKILL\`. The pod's last state shows \`Reason: OOMKilled\` and exit code 137 (128 + signal 9), and there is no Java stack trace, no shutdown hook and no heap dump. A heap graph that looks fine before an \`OOMKilled\` is therefore the normal picture: the growth was outside the heap.`,
  diagrams: [
    {
      id: 'l12-3-budget',
      type: 'layers',
      title: 'The memory budget of a 1 GiB order-service pod with MaxRAMPercentage=75',
      desc:
        'A stack of memory areas that must all fit inside a 1 GiB container limit. The Java heap takes 768 MB because MaxRAMPercentage is 75. Everything else must fit in the remaining 256 MB: metaspace and class space, the code cache of up to 240 MB reserved, thread stacks of 1 MB reserved for each of 200 Tomcat threads, GC structures that grow with the heap, and direct buffers and native allocations from NIO, TLS and compression. If the total crosses 1 GiB, the kernel kills the process with SIGKILL, which Kubernetes reports as OOMKilled with exit code 137.',
      layers: [
        { label: 'Java heap: 768 MB', sub: 'MaxRAMPercentage=75 of 1 GiB', kind: 'accent' },
        { label: 'Metaspace and class space', sub: 'grows with loaded classes', kind: 'box' },
        { label: 'Code cache', sub: 'up to 240 MB reserved', kind: 'box' },
        { label: 'Thread stacks', sub: '200 Tomcat threads, 1 MB reserved each', kind: 'box' },
        { label: 'GC structures', sub: 'grow with the heap', kind: 'box' },
        { label: 'Direct buffers and malloc', sub: 'NIO, TLS, compression', kind: 'box' },
        { label: 'Total above 1 GiB', sub: 'kernel sends SIGKILL: OOMKilled, exit code 137', kind: 'danger' },
      ],
      caption: 'Everything below the heap shares 256 MB; the kernel enforces the sum.',
    },
  ],
  widget: 'jvm-memory',
  example: {
    intro:
      'Three recorded runs on JDK 25 (Corretto 25.0.5), plus one row from JDK 27. The first asks HotSpot, with `-XX:+PrintFlagsFinal`, which heap and collector it would pick for a given memory limit and CPU count. The second runs order-service with a 256 MB heap and Native Memory Tracking, then starts 200 deep request threads and 48 MB of direct buffers, and shows where the process grew. The third counts the bytes of a million small records with and without compact object headers. The fourth tab, illustrative, shows the pod settings that follow from the arithmetic.',
    tabs: [
      { label: 'Heap and GC defaults per limit', example: 'm12/l12-3/container-ergonomics' },
      { label: 'Memory outside the heap (NMT)', example: 'm12/l12-3/native-memory' },
      { label: 'Compact object headers', example: 'm12/l12-3/compact-headers' },
      {
        label: 'Pod memory settings',
        illustrative: true,
        code: {
          lang: 'yaml',
          code: `# order-service: a 1 GiB limit, the heap at 60%, the rest for threads, metaspace, buffers and GC
containers:
  - name: app
    image: rasoirush/order-service:2.3.0
    env:
      - name: JAVA_TOOL_OPTIONS
        value: >-
          -XX:MaxRAMPercentage=60
          -XX:MaxDirectMemorySize=64m
          -XX:+ExitOnOutOfMemoryError
          -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps
    resources:
      requests: { memory: "1Gi", cpu: "1" }
      limits: { memory: "1Gi" }            # request = limit: no memory overcommit on the node
    volumeMounts:
      - { name: dumps, mountPath: /dumps }  # never the container's writable layer

# what the kubelet reports after the kernel killed the container
$ kubectl describe pod order-service-7d9c-xk2lp | grep -A3 'Last State'
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137`,
        },
        why: 'Needs a Kubernetes cluster; containers cannot run in the build sandbox, which is why the first run imitates limits with -XX:MaxRAM.',
      },
    ],
    after:
      'In the ergonomics table, read the collector column first: on JDK 25 every 1-CPU row got Serial, and only the 2-CPU rows got G1; on JDK 27 the 1-CPU row got G1 and compact headers, and the `MaxRAM` warning shows why later experiments need real limits. In the NMT run, compare the two `Java Heap` lines: identical, while `Thread` grew by 26 MB committed (201 MB reserved) and `Other` by 48 MB. RSS went from 221 to 272 MB with only 6 MB more heap in use; a heap dashboard would have shown nothing. The last line is the JVM\'s own limit at work: `MaxDirectMemorySize=64m` produced a catchable `OutOfMemoryError` instead of letting the process grow until the kernel killed it. The header run shows 8 bytes saved per object, exactly the header difference: 24 to 16 bytes for `Paise` and 32 to 24 for `BasketLine`.',
  },
  tryIt: [
    {
      id: 'l12-3-t1',
      type: 'design',
      prompt:
        'order-service has a 1 GiB limit. NMT on a canary pod at match-night load shows about 330 MB committed outside the heap (200 Tomcat threads, metaspace, code cache, GC structures, direct buffers), and the heap after a full GC holds 420 MB. Which setting do you ship?',
      options: [
        { text: '`-XX:MaxRAMPercentage=75`, the common recommendation', correct: false, why: '768 MB of heap plus 330 MB outside it is about 1.1 GB: the pod is OOMKilled as soon as the heap fills, which is exactly the IPL-night failure.' },
        { text: '`-XX:MaxRAMPercentage=60` (614 MB heap) with `-XX:MaxDirectMemorySize=64m`, and an alert on working-set memory above 90% of the limit', correct: true, why: 'Right. 614 MB leaves about 410 MB for the measured 330 MB plus headroom, the heap still has room above its 420 MB live set, and capping direct memory turns runaway buffers into a Java error you can see.' },
        { text: '`-Xmx1g`, so the heap can use all of the container', correct: false, why: 'The heap alone could fill the limit, leaving nothing for threads and metaspace: an OOMKilled pod is guaranteed under load.' },
        { text: '`-XX:MaxRAMPercentage=40` to be safe', correct: false, why: 'A 410 MB heap is below the 420 MB live set: the service would spend its time in GC and then throw `OutOfMemoryError: Java heap space`.' },
      ],
    },
    {
      id: 'l12-3-t2',
      type: 'predict',
      prompt:
        'On JDK 25, with no GC or heap flags, which collector and maximum heap does HotSpot choose in a pod limited to 1 CPU and 1 GiB? Predict, then check the recorded table.',
      options: [
        { text: 'Serial, 256 MB', correct: true, why: 'Right: one CPU makes JDK 25 pick Serial, and 25% of 1 GB is 256 MB. The recorded row "1 GB, 1 CPU" shows exactly this.' },
        { text: 'G1, 256 MB', correct: false, why: 'That is JDK 27\'s choice (JEP 523). JDK 25 still selects Serial with a single CPU or less than 1,792 MB.' },
        { text: 'G1, 768 MB', correct: false, why: 'The default `MaxRAMPercentage` is 25, not 75; 75% only applies when you set it.' },
        { text: 'ZGC, 512 MB', correct: false, why: 'ZGC is never selected by default; it needs `-XX:+UseZGC`.' },
      ],
    },
    {
      id: 'l12-3-t3',
      type: 'self',
      prompt:
        'A payment-service pod is `OOMKilled` every evening at about 8 pm, while the heap panel never shows more than 45% of the maximum heap. Write down how you investigate, in order, and what you would change. Then compare with the model.',
      checklist: [
        'Confirms the kill from `kubectl describe pod` (reason `OOMKilled`, exit code 137) and that no `OutOfMemoryError` was logged.',
        'Compares the container working-set memory with heap usage over the same period.',
        'Checks the flags: limit, `MaxRAMPercentage` or `-Xmx`, `MaxDirectMemorySize`, thread counts.',
        'Uses NMT (`baseline`, then `summary.diff` under load) on a canary to find the growing area.',
        'Looks at direct buffers (`jvm.buffer.memory.used`), live threads (`jvm.threads.live`) and metaspace metrics.',
        'Fixes the budget (smaller heap percentage, capped direct memory, bounded threads) instead of raising `-Xmx`.',
      ],
      model:
        'First I confirm it is the kernel, not the JVM: `kubectl describe pod` shows `OOMKilled` with exit code 137, and the logs have no `OutOfMemoryError`, so the heap limit was never hit. Then I put the pod\'s working-set memory (`container_memory_working_set_bytes`) next to `jvm.memory.used{area="heap"}`: if the working set climbs at 8 pm while the heap stays flat, the growth is native. I check the configuration: a 1 GiB limit with `MaxRAMPercentage=75` leaves 256 MB for everything else, which is tight for a Spring service with 200 threads. On a canary I start the JVM with `-XX:NativeMemoryTracking=summary`, take `jcmd 1 VM.native_memory baseline` before the evening peak and `summary.diff` during it; the category that grows (`Thread`, `Other` for direct buffers, `Class` for metaspace, or `Internal` and `malloc` for native libraries) tells me the cause. Typical fixes: lower the heap to about 60%, cap `MaxDirectMemorySize`, bound thread pools or move blocking work to virtual threads, fix a buffer leak, or raise the limit if the measured total really needs it. Afterwards, an alert on the working set above 90% of the limit catches the next one before the kernel does.',
    },
  ],
  mistakes: [
    {
      mistake: 'Setting `-Xmx` equal to the container limit, or `MaxRAMPercentage` to 90 or more.',
      fix: 'Budget the non-heap areas first: start around 60 to 75% and confirm with NMT under peak load that heap plus everything else stays below the limit.',
    },
    {
      mistake: 'Treating `OOMKilled` as a heap problem and raising `-Xmx`.',
      fix: 'That leaves even less room for native memory and makes the next kill come sooner. Compare RSS with heap, then find the growing area with NMT.',
    },
    {
      mistake: 'Running a pod without a memory limit and trusting the JVM to size itself sensibly.',
      fix: 'Without a limit the JVM sizes its heap from the node\'s memory (25% of a 64 GB node is 16 GB). Always set a limit, equal to the request for predictable scheduling.',
    },
    {
      mistake: 'Leaving `MaxDirectMemorySize` at its default.',
      fix: 'It defaults to the maximum heap, so buffers can double the process. Cap it and watch `jvm.buffer.memory.used`; the cap turns a leak into a visible `OutOfMemoryError`.',
    },
    {
      mistake: 'Adding platform thread pools freely, each thread with a 1 MB stack reservation.',
      fix: 'Count threads (`jvm.threads.live`), bound pools, and use virtual threads for blocking I/O; change `-Xss` only after measuring.',
    },
    {
      mistake: 'Imitating a container on JDK 27 with `-XX:MaxRAM` and trusting the numbers.',
      fix: 'JDK 27 ignores the flag (recorded warning). Use a real limit (`docker run --memory`, a pod) or explicit `-Xmx` and `-XX:ActiveProcessorCount`.',
    },
  ],
  production:
    'On the night of the IPL final, four order-service pods were `OOMKilled` within ten minutes while the heap panel showed 40% use. The pods had a 1 GiB limit and `-XX:MaxRAMPercentage=75`, so 768 MB was promised to the heap and 256 MB was left for everything else. Under match-night load the service ran 200 busy Tomcat threads with deep stacks and held TLS buffers for PaySetu off the heap; the recorded native-memory run reproduces the shape at a smaller scale. The fix was arithmetic, not a bigger heap: NMT on a canary measured the non-heap peak, the team set the heap to 60% and capped direct memory at 64 MB, and added an alert on container working-set memory above 90% of the limit next to the JVM heap panels. Memory requests equal limits, so the scheduler never overcommits a node and a neighbour cannot push a pod into the kernel\'s OOM killer. `-XX:+ExitOnOutOfMemoryError` makes a Java OOM restart the pod cleanly instead of limping on, and heap dumps go to a dedicated volume, never to the container\'s writable layer. G1 stays the collector unless a measured p99 is dominated by GC pauses; then generational ZGC, with extra heap headroom and CPU. Compact object headers are worth a canary on JDK 25: the recorded run saved a quarter of the heap for small objects.',
  deeper:
    'What does the kernel count? A container\'s cgroup charges anonymous memory (heap, stacks, `malloc`) plus page cache for files it reads and writes. `container_memory_working_set_bytes` subtracts the page cache that the kernel can reclaim, and that is the number the OOM killer weighs and `kubectl top` shows. Memory-mapped files, such as jars and the AOT cache of lesson 12.6, are page cache and can be dropped under pressure; heap pages cannot. Native growth that NMT does not show often comes from glibc\'s `malloc` arenas: threads can get arenas of their own, up to eight per core, which fragments memory; `MALLOC_ARENA_MAX=2` is a common mitigation, and `jcmd <pid> System.trim_native_heap` (Linux) returns free C-heap memory to the operating system. Compact object headers fit the class pointer into fewer bits, which caps the number of classes the JVM can load at about four million: no practical limit for a service. Finally, ZGC sizes its own work from `-XX:SoftMaxHeapSize`, a soft target below `-Xmx` that keeps headroom for allocation spikes.',
  interview: {
    answer:
      '`OOMKilled` means the kernel killed the process because the container\'s total memory crossed its limit, so a healthy heap graph is what I would expect: the growth is somewhere else. First I compare the pod\'s working-set memory with the heap and check the flags; a 1 GiB limit with `MaxRAMPercentage` at 75 leaves only 256 MB for everything that is not heap. Then I look outside the heap: thread count times stack size, direct buffers, metaspace and code cache. On a canary I enable Native Memory Tracking, take a baseline and a `summary.diff` under load, and the category that grew names the cause. Fixes are a smaller heap percentage, capping `MaxDirectMemorySize`, fewer platform threads, or a larger limit.',
    followUps: [
      {
        q: 'How is that different from an `OutOfMemoryError`?',
        a: 'An `OutOfMemoryError` is the JVM hitting one of its own limits, such as the heap or `MaxDirectMemorySize`, with a stack trace and optionally a heap dump. `OOMKilled` is the kernel\'s `SIGKILL` at the cgroup limit: exit code 137, no stack trace, no shutdown hooks.',
      },
      {
        q: 'G1 or ZGC for order-service?',
        a: 'G1 by default: it balances throughput and pause times with less headroom. I would move to generational ZGC only if a measured p99 is dominated by GC pauses and I can give it extra heap and CPU.',
      },
    ],
  },
  recall: {
    line: 'RSS = heap + metaspace + code cache + thread stacks + GC data + direct buffers + native; heap = MaxRAMPercentage (25 by default) of the limit; JDK 25 picks Serial on 1 CPU or under 1,792 MB, JDK 27 always G1; compact headers opt-in in 25, default in 27; OOMKilled is the kernel.',
    cards: [
      { front: 'What maximum heap does JDK 25 choose in a 1 GiB container with no flags?', back: '256 MB, because `MaxRAMPercentage` is 25 by default. The recorded "1 GB, 1 CPU" row also shows Serial as the collector.' },
      { front: 'What does exit code 137 with reason `OOMKilled` tell you?', back: 'The kernel\'s OOM killer sent `SIGKILL` (128 + 9) because the container crossed its cgroup memory limit. There is no Java stack trace or heap dump; look outside the heap.' },
      { front: 'What do compact object headers save, and how do you enable them on JDK 25?', back: 'The header shrinks from 12 to 8 bytes: a one-`long` record went from 24 to 16 bytes in the run. Enable with `-XX:+UseCompactObjectHeaders`; default from JDK 27 (JEP 534).' },
      { front: 'What is the default limit for direct buffer memory?', back: '`MaxDirectMemorySize` defaults to the maximum heap size, so off-heap buffers can grow as large as the heap again unless you cap them.' },
    ],
  },
  quick: [
    {
      id: 'l12-3-q1',
      type: 'single',
      prompt: 'In the recorded NMT run, which category grew when 200 deep request threads started?',
      options: [
        { text: '`Thread`: +26 MB committed, +201 MB reserved', correct: true, why: 'Each platform thread reserves a 1 MB stack and commits the pages its call depth touches.' },
        { text: '`Java Heap`', correct: false, why: 'Its line was identical before and after; the threads\' stacks are not heap.' },
        { text: '`Class`', correct: false, why: 'No new classes were loaded by starting more threads of the same code.' },
        { text: '`Code`', correct: false, why: 'The compiled code was the same; more threads do not need more code cache.' },
      ],
    },
    {
      id: 'l12-3-q2',
      type: 'multi',
      prompt: 'Which statements about JDK 27 are true? Select all that apply.',
      options: [
        { text: 'G1 is the default collector in all environments (JEP 523).', correct: true, why: 'The recorded JDK 27 row chose G1 on one CPU, where JDK 25 chose Serial.' },
        { text: 'Compact object headers are on by default (JEP 534).', correct: true, why: 'The recorded JDK 27 row shows `compact headers true` without any flag.' },
        { text: '`-XX:MaxRAM` is ignored.', correct: true, why: 'Recorded: "Ignoring option MaxRAM; support was removed in 27.0".' },
        { text: 'ZGC becomes the default collector.', correct: false, why: 'G1 stays the default; ZGC must be selected with `-XX:+UseZGC`.' },
      ],
    },
    {
      id: 'l12-3-q3',
      type: 'short',
      prompt: 'Which `jcmd` command, after `jcmd <pid>`, prints native memory by category once NMT is enabled?',
      accept: ['VM.native_memory summary', 'VM.native_memory', '/^(jcmd\\s+\\S+\\s+)?VM\\.native_memory(\\s+summary)?(\\s+scale=\\w+)?$/i'],
      answer: '`VM.native_memory summary`; add `baseline` first and `summary.diff` later to see what grew.',
      why: 'NMT must be enabled at start-up with `-XX:NativeMemoryTracking=summary`; the recorded run used `baseline` and then `summary.diff scale=MB`.',
    },
  ],
  refs: [
    { title: 'JEP 519: Compact Object Headers', url: 'https://openjdk.org/jeps/519' },
    { title: 'Java SE 25: HotSpot garbage collection tuning guide', url: 'https://docs.oracle.com/en/java/javase/25/gctuning/introduction-garbage-collection-tuning.html' },
    { title: 'Java SE 25: the java command (memory and GC options)', url: 'https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html' },
  ],
};

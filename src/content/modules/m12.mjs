// M12 · Production readiness: observability, packaging and performance
// Each lesson lives in its own file (m12-l12-1.mjs ... m12-l12-6.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l12_1 from './m12-l12-1.mjs';
import l12_2 from './m12-l12-2.mjs';
import l12_3 from './m12-l12-3.mjs';
import l12_4 from './m12-l12-4.mjs';
import l12_5 from './m12-l12-5.mjs';
import l12_6 from './m12-l12-6.mjs';

const quiz = [
  {
    id: 'm12-q01',
    type: 'single',
    prompt: 'Six order-service pods publish `rasoi.checkout` with `publishPercentiles(0.99)`. Operations wants the p99 of the whole fleet. What do you change?',
    options: [
      { text: 'Publish a percentile histogram and query `histogram_quantile(0.99, sum by (le) (rate(rasoi_checkout_seconds_bucket[5m])))`', correct: true, why: 'Buckets add up across pods, so the estimate covers every request; in the recorded fleet run it came within 2 ms of the true p99 (lesson 12.1).' },
      { text: 'Average the six `quantile="0.99"` series', correct: false, why: 'Percentiles do not combine: the recorded average was 0.474 s while the true p99 was 0.854 s.' },
      { text: 'Take the maximum of the six p99 values', correct: false, why: 'That is the worst pod\'s p99, not the fleet\'s; it ignores how traffic is split between pods.' },
      { text: 'Lengthen the client-side decay window to ten minutes', correct: false, why: 'A longer window smooths each pod\'s value but still produces six numbers that cannot be combined.' },
    ],
  },
  {
    id: 'm12-q02',
    type: 'multi',
    prompt: 'Which changes multiply the number of time series that order-service sends to Prometheus? Select all that apply.',
    options: [
      { text: 'Adding an `orderId` tag to the tracking-poll counter', correct: true, why: 'One series per order: the unbounded kind that the recorded run capped at 100 with a meter filter.' },
      { text: 'Enabling `management.metrics.distribution.percentiles-histogram.http.server.requests=true`', correct: true, why: 'Each endpoint series gains its buckets: the recorded scrape held 355 bucket lines for 5 endpoint series.' },
      { text: 'Adding a `store` tag with four values to the orders counter', correct: true, why: 'Up to four times as many series; acceptable because the values are bounded and useful, but still a multiplication.' },
      { text: 'Scraping every 15 seconds instead of every 60', correct: false, why: 'More samples per series, not more series.' },
      { text: 'Recording each checkout twice as fast', correct: false, why: 'The number of recorded events does not change the number of series; only tag combinations do.' },
    ],
  },
  {
    id: 'm12-q03',
    type: 'order',
    prompt: 'Put the layers of a Boot 4.2 image in the order a layered Dockerfile copies them, first to last.',
    items: ['dependencies', 'spring-boot-loader', 'snapshot-dependencies', 'application'],
    why: 'From least to most likely to change, as in `layers.idx`: a change invalidates its own layer and those after it in the build, so your own classes, which change in every release, come last (lesson 12.2).',
  },
  {
    id: 'm12-q04',
    type: 'single',
    prompt: 'catalogue-service on Boot 4.2, built with `./mvnw spring-boot:build-image` and default settings, fails at start-up because `org.springframework.boot.env.EnvironmentPostProcessor` cannot be found. What fixes it?',
    options: [
      { text: 'Rebuild with `BP_SPRING_CLOUD_BINDINGS_DISABLED=true`', correct: true, why: 'Spring Boot buildpack releases before 5.41.0 add Spring Cloud Bindings, which is incompatible with Boot 4.2; the 4.2 release notes recommend disabling it. Buildpack 5.41.0 (20 November 2026) and later skip Bindings for Boot 4.2, so a build that fails this way resolved an older buildpack.' },
      { text: 'Go back to the `builder-noble-java-tiny` builder', correct: false, why: 'The bindings come from the Spring Boot buildpack, not from the builder\'s operating system; the older builder injects them too.' },
      { text: 'Add `spring-boot-properties-migrator`', correct: false, why: 'The migrator reports renamed properties; it cannot supply a class that Boot 4 removed.' },
      { text: 'Switch from Buildpacks to `java -jar` in the container', correct: false, why: 'It would avoid the buildpack but is not a fix for the build you have; the documented fix is the environment variable.' },
    ],
  },
  {
    id: 'm12-q05',
    type: 'match',
    prompt: 'Match each memory area of a JVM to the flag that limits it.',
    pairs: [
      { left: 'Java heap', right: '`-XX:MaxRAMPercentage` or `-Xmx`' },
      { left: 'Direct buffers', right: '`-XX:MaxDirectMemorySize`' },
      { left: 'Platform thread stacks', right: '`-Xss`' },
      { left: 'JIT-compiled code', right: '`-XX:ReservedCodeCacheSize`' },
      { left: 'Class metadata', right: '`-XX:MaxMetaspaceSize`' },
    ],
    why: 'Only the heap is sized from the container limit by default; metaspace is unlimited, direct memory defaults to the maximum heap, and stacks reserve 1 MB each. Everything outside the heap must fit in what the heap leaves free (lesson 12.3).',
  },
  {
    id: 'm12-q06',
    type: 'single',
    prompt: 'A payment-service pod restarts. `kubectl describe pod` shows `Reason: OOMKilled` and `Exit Code: 137`; the log ends mid-request with no stack trace. What happened?',
    options: [
      { text: 'The container\'s total memory crossed its cgroup limit and the kernel sent `SIGKILL`', correct: true, why: '137 is 128 + 9 (`SIGKILL`). The JVM got no chance to log, run shutdown hooks or dump the heap; look outside the heap first.' },
      { text: 'The heap filled and the JVM threw `OutOfMemoryError: Java heap space`', correct: false, why: 'That leaves a stack trace in the log and, with `-XX:+ExitOnOutOfMemoryError`, a different exit code; the kernel was not involved.' },
      { text: 'The liveness probe failed three times', correct: false, why: 'The kubelet restarts the container then, with `SIGTERM` first; the reason is not `OOMKilled`.' },
      { text: 'The JVM crashed in native code', correct: false, why: 'A crash aborts with `SIGABRT` (exit 134) and writes an `hs_err` file.' },
    ],
  },
  {
    id: 'm12-q07',
    type: 'short',
    prompt: 'With no `-Xmx` and no percentage flags, what percentage of a 1 GiB container limit does JDK 25 use for the maximum heap? Type the number.',
    accept: ['25', '25%', '/^25\\s*(%|per\\s*cent|percent)?$/i'],
    answer: '25%: `MaxRAMPercentage` defaults to 25, so 256 MB, as the recorded "1 GB, 1 CPU" row shows.',
    why: 'Very small limits use `MinRAMPercentage` (50) instead, which is why 128 MB gave a 64 MB heap in the recorded table.',
  },
  {
    id: 'm12-q08',
    type: 'match',
    prompt: 'Match each question about a live JVM to the tool that answers it.',
    pairs: [
      { left: 'Which method burns the CPU?', right: 'JFR CPU-time samples or async-profiler' },
      { left: 'Which lock are requests waiting for?', right: 'Thread dumps (JSON format for virtual threads)' },
      { left: 'Which class keeps growing?', right: 'Two class histograms under the same load' },
      { left: 'Who retains the leaked objects?', right: 'A heap dump in Eclipse MAT' },
      { left: 'Why does RSS grow while the heap is flat?', right: 'Native Memory Tracking: baseline, then summary.diff' },
    ],
    why: 'Each tool answers one question cheaply; a heap dump answers many but pauses the JVM and holds secrets, so it comes after a histogram has shown that something grows (lesson 12.4).',
  },
  {
    id: 'm12-q09',
    type: 'order',
    prompt: 'Put the steps for finding a memory leak in a running service in order.',
    items: [
      'Take a class histogram under steady load',
      'Let the same load run for a while',
      'Take a second histogram and compare instance counts',
      'Write a compressed heap dump',
      'Follow the dominator tree in Eclipse MAT to the GC root',
    ],
    why: 'Two histograms under the same load show what grows (2,000 to 4,000 `TrackingEvent` objects in the run); only then is the heap dump worth its pause and its sensitivity, and MAT shows who holds the objects.',
  },
  {
    id: 'm12-q10',
    type: 'single',
    prompt: 'For the same 2-second freeze of catalogue-service, a closed k6 test reported a p99 of 21 ms and an open test a p99 of 1,821 ms. Why do they differ?',
    options: [
      { text: 'The closed test\'s virtual users all waited during the freeze and sent nothing, so few requests experienced it', correct: true, why: 'Coordinated omission: the load generator slowed down with the system and omitted the requests that would have met the stall (lesson 12.5).' },
      { text: 'The open test overloaded the service, so its numbers are unrealistic', correct: false, why: 'It sent 200 requests a second throughout, the same average rate, which is how independent customers behave.' },
      { text: 'k6 measures client-side queueing only in the open model', correct: false, why: 'Both models measure request durations the same way; they differ in when requests are sent.' },
      { text: 'The JIT had not warmed up for the open test', correct: false, why: 'Both runs came after the same warm-up, and the difference coincides with the freeze.' },
    ],
  },
  {
    id: 'm12-q11',
    type: 'multi',
    prompt: 'order-service moves from Tomcat\'s platform threads to `spring.threads.virtual.enabled=true`. Which statements are true? Select all that apply.',
    options: [
      { text: '`server.tomcat.threads.max` no longer has an effect.', correct: true, why: 'Boot\'s property documentation says so: each request runs on a new virtual thread.' },
      { text: 'Far more requests can reach HikariCP at once, so the pool can become the bottleneck.', correct: true, why: 'Recorded: up to 802 requests waited for 10 connections, and 1,633 of 4,001 timed out.' },
      { text: 'HikariCP grows the pool to match the number of virtual threads.', correct: false, why: 'The pool stays at `maximum-pool-size`; that limit is what protects the database.' },
      { text: 'A concurrency limit in front of the pool turns overload into fast rejections.', correct: true, why: '`@ConcurrencyLimit(policy = REJECT)` shed 3,227 requests at 800 a second in about 1 ms each, while served requests kept a p95 of 51 ms.' },
      { text: 'Blocking inside `synchronized` pins the carrier thread on JDK 25.', correct: false, why: 'JEP 491 removed that pinning in JDK 24; native frames still pin.' },
    ],
  },
  {
    id: 'm12-q12',
    type: 'short',
    prompt: 'Order history receives 300 requests a second, and each query holds a connection for 80 ms. How many connections are busy on average? Type the number.',
    accept: ['24', '/^24(\\.0)?(\\s*connections?)?$/i'],
    answer: '24, by Little\'s law: L = λ × W = 300 × 0.08 s.',
    why: 'A pool of 24 would run at 100% on average and queue on every burst; size it with headroom, for example 30, and keep instances × pool under `max_connections`.',
  },
  {
    id: 'm12-q13',
    type: 'single',
    prompt: 'The AOT cache was trained inside `app/`. Production starts with `java -XX:AOTCache=app/app.aot -jar app/app.jar` from the parent directory. What happens on JDK 25?',
    options: [
      { text: 'The JVM warns that a class-path entry does not exist and starts without the cache', correct: true, why: 'Recorded: `Required classpath entry does not exist: app.jar`, exit status 0, and a slower start. The class path must match the training run.' },
      { text: 'The JVM refuses to start', correct: false, why: 'Only with `-XX:AOTMode=on` (JDK 27: `required`); the recorded strict run exited with status 1.' },
      { text: 'The cache is used, because the files are the same', correct: false, why: 'The cache records class-path entries as they were given; a different relative path does not match.' },
      { text: 'The JVM silently falls back to the CDS archive of the training run', correct: false, why: 'Only the JDK\'s built-in CDS archive remains available; your classes load from the jars as usual.' },
    ],
  },
  {
    id: 'm12-q14',
    type: 'multi',
    prompt: 'Which statements about GraalVM Native Image with Spring Boot 4.2 are true? Select all that apply.',
    options: [
      { text: 'Classes reached only by reflection need reachability metadata, for example from `RuntimeHints`.', correct: true, why: 'The unregistered `Diwali` promotion failed with `ClassNotFoundException` in the recorded native run.' },
      { text: 'Builds take minutes and gigabytes of RAM.', correct: true, why: 'Recorded: 2 minutes 17 seconds with a peak of 3.72 GiB for a small service.' },
      { text: 'Boot 4.2 supports GraalVM Community 25.', correct: true, why: 'Its system requirements list GraalVM Community 25 with Native Build Tools 1.1.18 or later.' },
      { text: 'A native image reaches higher peak throughput than the JIT for long-running services.', correct: false, why: 'Without profile-guided optimisation it is usually lower; the JIT keeps optimising for the real traffic.' },
      { text: '`@ConditionalOnProperty` is evaluated at start-up, as on the JVM.', correct: false, why: 'Under the closed world, Spring AOT decides conditions at build time.' },
    ],
  },
  {
    id: 'm12-q15',
    type: 'single',
    prompt: 'Why does Spring Boot\'s documentation require the extracted jar layout for the AOT cache?',
    options: [
      { text: 'The cache covers only classes loaded from the class path by the JDK\'s built-in loaders, and the class path must list jar files', correct: true, why: 'In an uber jar, the nested jars are loaded by Boot\'s own class loader, which the cache does not cover; the extracted `app.jar` plus `lib/` puts them on the real class path.' },
      { text: 'The uber jar is too large to map into memory', correct: false, why: 'Size is not the issue; the 22 MB jar would map easily. The class loader is.' },
      { text: 'The AOT cache needs Spring AOT, which only works on extracted jars', correct: false, why: 'The cache works without Spring AOT (the 1.06 s row); the two combine but are independent.' },
      { text: 'Extracting removes the JarLauncher, which conflicts with the JIT', correct: false, why: 'The launcher has nothing to do with the JIT; the extracted layout starts with `java -jar app.jar` and a manifest class path.' },
    ],
  },
];

const cheatsheets = [
  {
    id: 'cs-jvm',
    title: 'JVM flags and jcmd',
    intro: 'The JVM flags and diagnostic commands of module 12, with JDK 25 defaults read from `-XX:+PrintFlagsFinal` on Corretto 25.0.5 and behaviour recorded in the lessons. Defaults differ between releases: check `java -XX:+PrintFlagsFinal -version` on your own JDK before relying on one.',
    sections: [
      {
        title: 'Memory in containers',
        md: `| Flag | JDK 25 default | Use |
|---|---|---|
| \`-XX:MaxRAMPercentage\` | 25 | maximum heap as a share of the container limit; 60 to 75 after budgeting the rest |
| \`-XX:InitialRAMPercentage\` | 1.5625 | initial heap |
| \`-XX:MinRAMPercentage\` | 50 | heap share for very small limits |
| \`-Xmx\`, \`-Xms\` | derived from the percentages | fixed sizes; do not mix with the percentages |
| \`-XX:MaxDirectMemorySize\` | the maximum heap | cap NIO and Netty buffers |
| \`-Xss\` | 1 MB on Linux x64 | stack of each platform thread |
| \`-XX:MaxMetaspaceSize\` | unlimited | cap class metadata |
| \`-XX:ReservedCodeCacheSize\` | 240 MB | JIT code cache |
| \`-XX:+UseContainerSupport\` | on | read cgroup memory and CPU limits |
| \`-XX:ActiveProcessorCount\` | from cgroups | override the CPU count the JVM sees |
| \`-XX:+UseCompactObjectHeaders\` | off; on by default in JDK 27 | 8-byte object headers (JEP 519, 534) |`,
      },
      {
        title: 'Garbage collectors',
        md: `| Flag | When | Notes |
|---|---|---|
| none | default | JDK 25: G1, or Serial with 1 CPU or under 1,792 MB; JDK 27: always G1 (JEP 523) |
| \`-XX:+UseG1GC\` | services | \`-XX:MaxGCPauseMillis=200\` is the default pause target |
| \`-XX:+UseZGC\` | large heaps, strict p99 | generational only since JDK 24; needs heap headroom and CPU |
| \`-XX:+UseParallelGC\` | batch throughput | longer pauses |
| \`-XX:+UseSerialGC\` | tiny heaps on one CPU | one GC thread |
| \`-Xlog:gc*:file=/dumps/gc.log:time,uptime:filecount=5,filesize=10m\` | always on | a rotated GC log for incidents |`,
      },
      {
        title: 'When things go wrong',
        md: `| Flag | Effect |
|---|---|
| \`-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps\` | heap dump on a Java \`OutOfMemoryError\`, to a volume |
| \`-XX:+ExitOnOutOfMemoryError\` | exit at once, so Kubernetes restarts a clean pod |
| \`-XX:StartFlightRecording=settings=default,maxage=30m,maxsize=250m,filename=/dumps/always.jfr\` | continuous JFR recording to dump on demand |
| \`-XX:NativeMemoryTracking=summary\` | Native Memory Tracking; costs 5 to 10%, canary only |
| \`-XX:ErrorFile=/dumps/hs_err_%p.log\` | crash log on a volume that survives the container |

- \`OutOfMemoryError\`: a JVM limit was hit; there is a stack trace.
- \`OOMKilled\`, exit code 137: the kernel's \`SIGKILL\` at the cgroup limit; there is no stack trace.`,
      },
      {
        title: 'jcmd',
        md: `| Command (\`jcmd <pid> ...\`) | Shows |
|---|---|
| \`jcmd\` alone | the running JVMs and their PIDs |
| \`help\`, \`help <command>\` | the available commands and their options |
| \`VM.flags\`, \`VM.system_properties\`, \`VM.version\` | the live configuration |
| \`Thread.print\` | platform threads, held locks, Java-level deadlocks |
| \`Thread.dump_to_file -format=json <file>\` | every thread, virtual threads included |
| \`GC.class_histogram\` | live instances and shallow bytes per class |
| \`GC.heap_dump -gz=1 <file>\` | a compressed heap dump for Eclipse MAT |
| \`VM.native_memory summary\`, \`baseline\`, \`summary.diff\` | native memory by category (NMT enabled) |
| \`JFR.start\`, \`JFR.check\`, \`JFR.dump\`, \`JFR.stop\` | flight recordings |
| \`System.trim_native_heap\` | return free C-heap memory to the OS (Linux) |
| \`Thread.vthread_scheduler\` | the virtual-thread scheduler and its carriers |`,
      },
      {
        title: 'JFR and the jfr tool',
        md: `\`\`\`terminal
$ jfr configure --input profile.jfc --output cpu.jfc jdk.CPUTimeSample#enabled=true jdk.CPUTimeSample#throttle=10ms
$ jcmd <pid> JFR.start name=ipl settings=/path/to/cpu.jfc
$ jcmd <pid> JFR.stop name=ipl filename=checkout.jfr
$ jfr summary checkout.jfr
$ jfr view hot-methods checkout.jfr
$ jfr view cpu-time-hot-methods checkout.jfr
$ jfr print --events jdk.CPUTimeSample --stack-depth 64 checkout.jfr
\`\`\`

- \`default.jfc\`: a method sample and lock threshold of 20 ms, for continuous use; \`profile.jfc\`: 10 ms, more detail, more cost.
- \`jdk.CPUTimeSample\` (JEP 509) is experimental in JDK 25, Linux only, and off in both templates.
- Recordings contain environment variables and system properties: keep secrets out of them.
- async-profiler: \`asprof -d 30 -e cpu -o flamegraph -f cpu.html <pid>\`; \`-e wall\` when the question is waiting.`,
      },
      {
        title: 'Start-up: CDS, AOT cache, Spring AOT, native',
        md: `| Goal | Command |
|---|---|
| Extract the jar | \`java -Djarmode=tools -jar app.jar extract --destination app\` |
| CDS archive | \`java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar\`, then \`-XX:SharedArchiveFile=app.jsa\` |
| AOT cache (JDK 25) | \`java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar\`, then \`-XX:AOTCache=app.aot\` |
| Two steps on small runners | \`-XX:AOTMode=record -XX:AOTConfiguration=app.aotconf\`, then \`-XX:AOTMode=create -XX:AOTConfiguration=app.aotconf -XX:AOTCache=app.aot\` |
| Fail on a mismatch | \`-XX:AOTMode=on\` (JDK 27: \`required\`) |
| Spring AOT on the JVM | \`./mvnw -Pnative package\`, then run with \`-Dspring.aot.enabled=true\` |
| Native image | \`./mvnw -Pnative native:compile\`; native tests: \`./mvnw -PnativeTest test\` |

Recorded on catalogue-service: 2.22 s (uber jar), 1.47 s (CDS), 1.06 s (AOT cache), 0.89 s (AOT cache and Spring AOT), 0.07 s (native image).`,
      },
      {
        title: 'Defaults inside a limit (recorded, JDK 25)',
        md: `| Limit | Collector | Maximum heap |
|---|---|---|
| 128 MB, 1 CPU | Serial | 64 MB |
| 512 MB, 1 CPU | Serial | 128 MB |
| 1 GB, 1 CPU | Serial | 256 MB |
| 2 GB, 2 CPUs | G1 | 512 MB |
| 2 GB, 2 CPUs, \`MaxRAMPercentage=75\` | G1 | 1,536 MB |
| 4 GB, 4 CPUs | G1 | 1,024 MB |

On JDK 27 the 1-CPU case selects G1 with compact headers, and \`-XX:MaxRAM\`, used here to imitate a limit, is ignored.`,
      },
    ],
  },
];

export default {
  id: 'm12',
  num: 12,
  phase: 5,
  title: 'Production readiness: observability, packaging and performance',
  intro:
    'Everything Rasoi Rush has built must survive the night of the IPL final, when the innings break sends checkout traffic to several times the usual evening peak within minutes. On that night the latency panel averaged away a slow pod, order-service pods were `OOMKilled` while their heaps looked fine, a regular expression compiled on every call doubled p99, virtual threads turned a slow query into `Connection is not available`, and new pods took too long to become ready. This module gives you the tools to see and fix each of those, with recorded runs on Boot 4.2.1 and JDK 25: Micrometer metrics, layered images, the JVM\'s memory and collectors, JFR and dumps, k6 load tests, and start-up with the AOT cache and native images. Two labs follow lesson 12.6: *Images, observability and load*, and *Production-readiness review*.',
  objectives: [
    'Instrument a service with Micrometer counters, gauges, timers and histograms, keep tag cardinality bounded, and write RED queries that aggregate correctly across pods.',
    'Package a Boot service as a layered, non-root, scanned OCI image with `jarmode=tools`, Buildpacks or Jib, and configure startup, liveness and readiness probes.',
    'Budget a JVM\'s memory inside a container limit, choose a garbage collector, and explain why a pod is `OOMKilled` while its heap looks fine.',
    'Diagnose CPU, lock and memory problems on a live JVM with JFR, async-profiler, thread dumps, heap histograms, heap dumps and Native Memory Tracking.',
    'Run open-model load tests with k6, size connection pools with Little\'s law, and shed load safely once virtual threads remove the old limits.',
    'Measure and cut start-up time with CDS, the JDK 25 AOT cache, Spring AOT and GraalVM native images, and defend the trade-offs.',
  ],
  lessons: [l12_1, l12_2, l12_3, l12_4, l12_5, l12_6],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m12',
    title: 'Review: Production readiness',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m10', 'm11', 'm12'],
        count: 12,
        body: 'Twelve questions mixed from HTTP clients and Kafka, microservice patterns and this module. Commit to each answer before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M12 lesson with your lowest score and rebuild it from its recorded output. For 12.1, recompute the fleet run: why 0.474 s is wrong and how summed buckets give 0.852 s. For 12.2, explain every line of the Jib image\'s configuration. For 12.3, add up the NMT diff and say which areas a heap panel would never show. For 12.4, retell the profile from `String.matches` to the fix, and say why `Thread.print` saw no blocked virtual threads. For 12.5, recompute Little\'s law for each pool run. For 12.6, explain each saving in the start-up table and the `Diwali` failure. Finish with that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'It is the night of the IPL final. Ten minutes into the innings break, order-service\'s checkout p99 has doubled, two pods have been `OOMKilled`, and the pods the autoscaler adds take too long to become ready. Walk me through what you look at, what you change tonight, and what you change next week.',
      points: [
        'Starts from RED on summed histograms: p99 by version and pod, error rate and request rate, never averaged per-pod percentiles.',
        'Separates the three problems (latency, memory kills, slow scale-out) and checks saturation signals: CPU, GC pauses, pool pending counts, thread states.',
        'Explains `OOMKilled` as the kernel at the cgroup limit, compares working-set memory with the heap, and names the non-heap areas and NMT.',
        'Collects evidence before restarting: a JFR dump and three thread dumps (JSON on virtual threads), class histograms if memory grows.',
        'Tonight: rolls back a regressing deploy, sheds load with 503 and `Retry-After` at the scarce pool, adds replicas or memory only with evidence.',
        'Next week: heap percentage from a measured budget, pools sized with Little\'s law plus limits, an open-model load test in CI, AOT-cache images and a startup probe with headroom.',
      ],
      model:
        'First I look at RED for checkout from summed histogram buckets: p99 by version and by pod, plus request rate and error rate. If only pods of tonight\'s or yesterday\'s release are slow, it is a regression; if every pod is slow at a higher rate, it is capacity. Then saturation on the slow pods: CPU, GC pauses, `hikaricp_connections_pending` and thread states. The `OOMKilled` pods are a separate problem: that is the kernel killing the container at its memory limit, so I compare the working set with the heap and check the flags; with a 1 GiB limit and `MaxRAMPercentage=75`, only 256 MB is left for threads, metaspace and buffers. Before restarting anything I take evidence from one slow pod: dump the continuous JFR recording and three thread dumps, in JSON because we run virtual threads. A CPU-time profile shows new hot code, such as a regular expression compiled per call; thread dumps show waits on a lock or the pool. Tonight I roll back the release if it is the cause, let the concurrency limits shed what the database cannot serve with fast 503s, and give the OOM-killed service a smaller heap percentage and capped direct memory, which a restart applies. The slow scale-out I live with tonight by scaling early and manually. Next week: the memory budget measured with NMT on a canary, pools sized with Little\'s law and limits in front of them, an open-model load test at match-night rate in CI with a p99 threshold, images with an AOT cache, and a startup probe with real headroom.',
    },
  },
  summary: `Production readiness means you can see what a service does, ship it safely, fit it into its limits and prove it holds the load.

- **Metrics (12.1):** counters, gauges, timers and summaries; percentile *histograms* aggregate across pods, client-side percentiles do not (0.474 s average against a true 0.854 s); every tag value is a series; RED from \`http.server.requests\`; Prometheus pulls, OTLP pushes (\`management.opentelemetry.otlp.endpoint\` in Boot 4.2).
- **Images (12.2):** four layers from \`layers.idx\`, \`jarmode=tools\` (\`extract\`, \`sbom\`); Buildpacks default to \`ubuntu-resolute-builder\` in 4.2 and need \`BP_SPRING_CLOUD_BINDINGS_DISABLED=true\`; Jib needs no daemon; non-root, pinned, scanned; exec-form entrypoint; liveness is not readiness.
- **Memory and GC (12.3):** RSS is heap plus metaspace, code, stacks, GC data, buffers and native memory; the heap is 25% of the limit by default; JDK 25 picks Serial on one CPU, JDK 27 always G1; compact headers save 8 bytes per small object; \`OOMKilled\` is the kernel.
- **Diagnostics (12.4):** \`jcmd\` first; JFR CPU-time samples (experimental in 25), flame graphs, three thread dumps (JSON for virtual threads), two class histograms, a heap dump in MAT, NMT for native growth.
- **Load (12.5):** open models at a stated rate; percentiles per outcome; Little's law sizes pools; virtual threads remove Tomcat's cap, so limit at the resource and shed with 503s.
- **Start-up (12.6):** CDS 1.47 s, AOT cache 1.06 s, plus Spring AOT 0.89 s, native 0.07 s against 2.22 s; caches must match the class path; native images need reachability metadata.

| Situation | Choose |
|---|---|
| Fleet-wide p99 | \`publishPercentileHistogram()\` and \`histogram_quantile\` over summed buckets |
| CI runners without Docker | Jib, base pinned by digest, numeric non-root user |
| 1 GiB pod, about 330 MB outside the heap | \`MaxRAMPercentage=60\` and capped \`MaxDirectMemorySize\` |
| High CPU after a deploy | JFR CPU-time profile or async-profiler flame graph |
| Requests stuck, CPU idle | three thread dumps, JSON format on virtual threads |
| Virtual threads and a database | pool from Little's law, \`@ConcurrencyLimit(REJECT)\`, short \`connection-timeout\` |
| Faster scale-out of a long-running service | AOT cache plus Spring AOT, checked with \`-XX:AOTMode=on\` |

#### Top traps

1. Averaging percentiles, and tagging meters with IDs.
2. A shell-form \`ENTRYPOINT\` and the database in the liveness probe.
3. \`MaxRAMPercentage=75\` without a non-heap budget.
4. Restarting before collecting a JFR dump and thread dumps.
5. Closed-model load tests and virtual threads without a limit.
6. An AOT cache that silently does not match.`,
  cheatsheets,
  refs: [
    { title: 'Java SE 25 troubleshooting guide', url: 'https://docs.oracle.com/en/java/javase/25/troubleshoot/index.html' },
    { title: 'Spring Boot reference: metrics', url: 'https://docs.spring.io/spring-boot/reference/actuator/metrics.html' },
    { title: 'Spring Boot reference: efficient deployments', url: 'https://docs.spring.io/spring-boot/reference/packaging/efficient.html' },
    { title: 'Java SE 25: HotSpot garbage collection tuning guide', url: 'https://docs.oracle.com/en/java/javase/25/gctuning/introduction-garbage-collection-tuning.html' },
    { title: 'OpenJDK: Project Leyden', url: 'https://openjdk.org/projects/leyden/' },
  ],
};

// Lesson 12.4 · Diagnostics
export default {
  id: 'l12-4',
  num: '12.4',
  title: 'Diagnostics: JFR, thread dumps and heap dumps',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-6', 'l12-3'],
  simple:
    'When a service is slow or stuck in production, you need evidence from inside the running JVM, not guesses. The JDK can record what it is doing at very low cost (Flight Recorder), print every thread\'s stack at one moment (a thread dump), and count or save every object in memory (a heap histogram or a heap dump). This lesson shows which tool answers which question, with commands you can run on a live pod.',
  analogy: {
    text:
      'An Indian Railways accident inquiry starts with the locomotive\'s data logger, the station master\'s register and the signalling records, not with opinions. JFR is the data logger: always recording, cheap enough to leave on, read after the event. A thread dump is the station master walking the platforms at one instant and noting where every train stands and which signal it waits for. A heap dump is impounding the whole train for inspection: complete, but the line stops while you do it.',
    limit:
      'The analogy breaks on cost and repetition: you can take a thread dump every few seconds with little harm, while a heap dump pauses the JVM and writes a file as large as the live heap, and no accident can be replayed.',
  },
  how: `#### One way into a live JVM: jcmd

\`jcmd <pid> <command>\` attaches to a running JVM through the attach API, as the same user and from the same machine or container: \`kubectl exec\` into the pod, or an ephemeral debug container that shares the pod's process namespace. Oracle's troubleshooting guide recommends \`jcmd\` over the older \`jstack\`, \`jmap\` and \`jinfo\`. \`jcmd <pid> help\` lists everything; these commands cover most incidents.

| Question | Command | Cost |
|---|---|---|
| Where do CPU and time go? | \`JFR.start\`, \`JFR.dump\`, \`JFR.stop\` | low: built to stay on in production |
| Which threads wait, and on what? | \`Thread.print\`; \`Thread.dump_to_file -format=json\` | a short pause, more with many threads |
| What fills the heap? | \`GC.class_histogram\` | high: inspects every live object |
| What keeps those objects alive? | \`GC.heap_dump -gz=1 <file>\` | high: pauses, writes the live heap |
| Where does native memory go? | \`VM.native_memory summary\` (NMT enabled at start-up) | NMT itself costs 5 to 10% |
| Which flags and properties are live? | \`VM.flags\`, \`VM.system_properties\` | none |

#### JDK Flight Recorder

*JFR* is an event recorder built into HotSpot. It writes timestamped events (garbage collections, lock waits longer than a threshold, socket and file reads, class loading, thread starts, method samples) into thread-local buffers and on to disk, at an overhead small enough for production. Two templates ship in \`lib/jfr\`: \`default.jfc\` for continuous recording (lock waits over 20 ms, a method sample every 20 ms) and \`profile.jfc\`, which records more (10 ms for both) and costs more. Start a recording at launch with \`-XX:StartFlightRecording=settings=default,maxage=30m,filename=/dumps/always.jfr\`, or on a live JVM with \`jcmd <pid> JFR.start\`. With \`maxage\` or \`maxsize\` the recording becomes a ring buffer, and \`JFR.dump\` writes out the last 30 minutes when something goes wrong.

The classic sampler, \`jdk.ExecutionSample\`, samples threads that are running Java code at a wall-clock interval. JDK 25 adds \`jdk.CPUTimeSample\` (JEP 509, experimental, Linux only), which uses the kernel's CPU-time timer, so it also counts CPU spent in native code, and reports dropped samples as \`jdk.CPUTimeSamplesLost\`. It is off in both templates; the recorded run enabled it with \`jfr configure ... jdk.CPUTimeSample#enabled=true jdk.CPUTimeSample#throttle=10ms\`. Read a recording with \`jfr summary\` (counts per event type), \`jfr print --events jdk.CPUTimeSample\` (raw events, \`--json\` for scripts), \`jfr view cpu-time-hot-methods\`, or JDK Mission Control 9.1.2, which draws flame graphs and runs an automated analysis.

In the recorded profile of order-service under saturating load, 38.1% of CPU-time samples had \`BasketValidator.valid\` on the stack and 29.2% had \`Pattern.compile\`, called from \`String.matches\`. \`String.matches\` compiles its regular expression on every call: three per basket line here, 120 for a 40-line basket. async-profiler 4.6 (\`asprof -d 5 -e cpu -o collapsed\`), an independent sampler, agreed: 38.4% of its samples were inside \`BasketValidator.valid\`. Compiling the patterns once into \`static final Pattern\` fields raised saturated throughput from 14,419 to 25,180 requests a second in the run.

{{diagram:l12-4-triage}}

#### Flame graphs

A *flame graph* draws sampled stacks as towers of boxes: each box is a frame, its callees sit on top of it, and its width is the share of samples in which it was on the stack. The x-axis is not time. Wide boxes at the top of a tower are where CPU is spent; a wide box lower down under a narrow tower is a caller whose own code is cheap. async-profiler writes an interactive HTML flame graph with \`-o flamegraph -f cpu.html\`, and JMC draws one for any JFR recording. Profile with \`-e wall\` when the question is latency rather than CPU: wall-clock mode samples every thread, including those waiting on locks, sockets or a connection pool.

#### Thread dumps

A thread dump lists every thread with its state and stack. \`RUNNABLE\` is running or ready to run. \`BLOCKED (on object monitor)\` waits to enter a \`synchronized\` block that another thread holds. \`WAITING\` and \`TIMED_WAITING\` are parked in \`Object.wait\`, \`LockSupport.park\`, \`Thread.sleep\` or a queue. Lock lines connect the threads: \`- locked <0x...>\` in the holder, \`- waiting to lock <0x...>\` in each waiter, and \`Thread.print\` reports Java-level deadlocks at the end. Take three dumps a few seconds apart; a thread stuck at the same frame in all three is your suspect. In the recorded run, 20 concurrent payment-status calls left 16 platform threads \`BLOCKED\` on one \`PaySetuTokens\` monitor while its holder slept in \`refresh()\`: the token was refreshed on every call, inside the lock, because the 30-second refresh margin was longer than the 20-second token life.

\`Thread.print\` shows platform threads only. With \`spring.threads.virtual.enabled=true\`, the same burst produced zero \`PaySetuTokens\` frames in \`Thread.print\`, while \`jcmd <pid> Thread.dump_to_file -format=json threads.json\` found 15 virtual threads \`BLOCKED\` and one \`TIMED_WAITING\`. Since JDK 24 (JEP 491), a virtual thread blocked on a monitor unmounts from its carrier, so the carrier threads look idle while requests queue.

#### Heap histograms and heap dumps

\`jcmd <pid> GC.class_histogram\` counts the live instances and their shallow bytes per class (pass \`-all\` to include unreachable objects). Take two under the same load and look for classes whose count grows with traffic: the recorded \`TrackingEvent\` count went from 2,000 to 4,000 after 2,000 more polls, one leaked object per request. A histogram shows *what* accumulates, not *who holds it*. For that, write a heap dump (\`GC.heap_dump -gz=1 heap.hprof.gz\`, 10.9 MB in the run) and open it in Eclipse MAT. Its *dominator tree* ranks objects by *retained size*, the memory that would be freed if that object went away, and the path to the GC root names the culprit: here a static \`ArrayList\` inside \`TrackingLog\` that nobody trims.`,
  diagrams: [
    {
      id: 'l12-4-triage',
      type: 'flow',
      title: 'From symptom to tool to evidence',
      desc:
        'Four rows, each a symptom, the tool that answers it and the evidence it gives. CPU high or p99 up with busy cores: a JFR CPU-time recording or async-profiler gives a flame graph that names the hot method. Requests stuck with idle CPU: three thread dumps, using the JSON format for virtual threads, show the lock holder and its waiters. Heap growing after every GC: two class histograms under the same load show which class grows, and a heap dump opened in Eclipse MAT shows who retains it. Process memory growing while the heap is flat: Native Memory Tracking with a baseline and a summary diff shows whether threads, direct buffers or metaspace grew.',
      cols: 3,
      rows: 4,
      cellW: 190,
      nodes: [
        { id: 's1', label: 'CPU high, p99 up', sub: 'cores busy', kind: 'danger', at: [0, 0] },
        { id: 't1', label: 'JFR CPU-time', sub: 'or async-profiler', kind: 'box', at: [1, 0] },
        { id: 'e1', label: 'Flame graph', sub: 'the hot method', kind: 'note', at: [2, 0] },
        { id: 's2', label: 'Requests stuck', sub: 'CPU idle', kind: 'danger', at: [0, 1] },
        { id: 't2', label: '3 thread dumps', sub: 'JSON for virtual threads', kind: 'box', at: [1, 1] },
        { id: 'e2', label: 'Lock holder', sub: 'and its waiters', kind: 'note', at: [2, 1] },
        { id: 's3', label: 'Heap grows', sub: 'after every GC', kind: 'danger', at: [0, 2] },
        { id: 't3', label: '2 class histograms', sub: 'then a heap dump', kind: 'box', at: [1, 2] },
        { id: 'e3', label: 'MAT dominator tree', sub: 'who retains it', kind: 'note', at: [2, 2] },
        { id: 's4', label: 'RSS grows', sub: 'heap flat', kind: 'danger', at: [0, 3] },
        { id: 't4', label: 'NMT', sub: 'baseline, summary.diff', kind: 'box', at: [1, 3] },
        { id: 'e4', label: 'Area that grew', sub: 'threads, buffers, classes', kind: 'note', at: [2, 3] },
      ],
      edges: [
        { from: 's1', to: 't1', style: 'call' },
        { from: 't1', to: 'e1', style: 'call' },
        { from: 's2', to: 't2', style: 'call' },
        { from: 't2', to: 'e2', style: 'call' },
        { from: 's3', to: 't3', style: 'call' },
        { from: 't3', to: 'e3', style: 'call' },
        { from: 's4', to: 't4', style: 'call' },
        { from: 't4', to: 'e4', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs on JDK 25 with planted bugs in order-service. The first saturates the checkout quote endpoint with k6 while JFR records CPU-time samples and async-profiler samples in parallel, then compares the planted per-call regular expressions with precompiled patterns at the same load. The second fires 20 concurrent payment-status calls and reads thread dumps, first on platform threads and then on virtual threads, and finally grows a tracking log and compares two class histograms before writing a heap dump. The third tab, illustrative, shows the commands of the incident runbook in Kubernetes.',
    tabs: [
      { label: 'JFR CPU-time profile and the fix', example: 'm12/l12-4/jfr-profile' },
      { label: 'Thread dumps and a heap histogram', example: 'm12/l12-4/thread-and-heap' },
      {
        label: 'The incident runbook in a pod',
        illustrative: true,
        code: {
          lang: 'bash',
          code: `# In the image: an always-on recording that keeps the last 30 minutes
JAVA_TOOL_OPTIONS="-XX:StartFlightRecording=name=always,settings=default,maxage=30m,maxsize=250m,filename=/dumps/always.jfr"

# During the incident, before anyone restarts the pod (the JVM is PID 1)
POD=order-service-7d9c-xk2lp
kubectl exec "$POD" -- jcmd 1 JFR.dump name=always filename=/dumps/p99.jfr
for i in 1 2 3; do
  kubectl exec "$POD" -- jcmd 1 Thread.dump_to_file -format=json "/dumps/threads-$i.json"; sleep 5
done
kubectl cp "$POD":/dumps/p99.jfr ./p99.jfr

# JRE images often lack jcmd: attach a JDK container that shares the pod's process namespace
kubectl debug -it "$POD" --image=eclipse-temurin:25-jdk --target=app -- jcmd 1 GC.class_histogram

# Read the recording on a laptop
jfr view hot-methods p99.jfr
jfr summary p99.jfr`,
        },
        why: 'Needs a Kubernetes cluster and a running pod; the build sandbox cannot run containers.',
      },
    ],
    after:
      'In the profile, the three percentages tell one story: a third of all CPU-time samples were inside `BasketValidator.valid`, most of that in `Pattern.compile`, and the printed stack shows the chain `String.matches` to `Pattern.matches` to `Pattern.compile`. async-profiler, sampling the same process independently, put 38.4% inside the validator, so you can trust the finding. The `jdk.CPUTimeSamplesLost` line is the experimental sampler being honest: under a saturating load it dropped some samples and said so. The fix raised saturated throughput by about three quarters, from 14,419 to 25,180 requests a second. At a fixed 4,000 requests a second both versions kept p99 under 2 ms, and the JVM\'s CPU time per request fell from 220 to 187 µs. In the thread run, compare sections 1 and 2: the same lock bug shows 16 `BLOCKED` platform threads in `Thread.print`, but with virtual threads only the JSON dump sees the 15 blocked request threads. Section 3 shows a leak signature: `TrackingEvent` doubled from 2,000 to 4,000 between the two histograms, exactly one per poll.',
  },
  tryIt: [
    {
      id: 'l12-4-t1',
      type: 'command',
      prompt:
        'order-service runs as PID 4242. Write the `jcmd` command that starts a 60-second recording named `checkout` with the profiling template and writes it to `checkout.jfr`.',
      accept: ['/^jcmd\\s+4242\\s+JFR\\.start(?=.*\\bname=checkout\\b)(?=.*\\bsettings=profile(\\.jfc)?\\b)(?=.*\\bduration=60s\\b)(?=.*\\bfilename=checkout\\.jfr\\b).*$/i'],
      answer: '`jcmd 4242 JFR.start name=checkout settings=profile duration=60s filename=checkout.jfr`',
      why: 'The options can come in any order. `settings=profile` picks `profile.jfc` (10 ms samples and thresholds); with `duration` the recording stops and writes the file by itself. For CPU-time samples on JDK 25, build a settings file with `jfr configure` first, as the recorded run did.',
    },
    {
      id: 'l12-4-t2',
      type: 'design',
      prompt:
        'order-service runs on virtual threads. Payment-status requests hang for seconds, CPU is idle, and `jcmd 1 Thread.print | grep -c PaySetu` prints 0. What do you do next?',
      options: [
        { text: 'Conclude that PaySetu code is not involved and look at the database', correct: false, why: '`Thread.print` lists platform threads only; on virtual threads it cannot see blocked request threads, as the recorded run showed with 0 matches.' },
        { text: 'Take `jcmd 1 Thread.dump_to_file -format=json threads.json` three times, a few seconds apart, and group the virtual threads by state and top frame', correct: true, why: 'Right. The JSON dump includes virtual threads; the recorded one found 15 `BLOCKED` on the `PaySetuTokens` monitor and one `TIMED_WAITING` holder inside `refresh()`.' },
        { text: 'Take a heap dump, because idle CPU with hanging requests usually means a memory leak', correct: false, why: 'Hanging requests with idle CPU point to waiting, not to memory. A heap dump pauses the JVM and answers a different question.' },
        { text: 'Restart the pod and watch whether it happens again', correct: false, why: 'A restart destroys the evidence. Collect dumps first; restart afterwards if customers are hurting.' },
      ],
    },
    {
      id: 'l12-4-t3',
      type: 'self',
      prompt:
        'After Friday\'s deploy, checkout p99 went from 120 ms to 250 ms at the same traffic. Write the steps you take, in order, from the first dashboard to the fix. Then compare with the model.',
      checklist: [
        'Confirms the regression is tied to the new version (p99 by version or pod), and that rate, errors and dependencies did not change.',
        'Checks saturation: CPU, GC pauses, pool pending counts, thread states.',
        'Collects evidence from a live pod before rolling back: a JFR dump and three thread dumps.',
        'Reads a CPU-time or wall-clock profile depending on whether CPU is high or idle.',
        'Rolls back if customers are hurting, then fixes and verifies with a load test at the same arrival rate.',
        'Adds a guard so it cannot happen silently again (a performance test in CI, an alert).',
      ],
      model:
        'First I check that it really is the deploy: the latency histogram split by version shows the new pods at 250 ms and any old ones at 120, while request rate, error rate and the downstream latencies are unchanged, so it is not traffic or PaySetu. Next, saturation on the new pods: CPU is up 40% at the same rate, GC pauses are normal, and `hikaricp_connections_pending` is flat, which points at our own code burning CPU. Before rolling back I take evidence from one new pod: `jcmd 1 JFR.dump` of the continuous recording and three thread dumps. The CPU-time profile shows a third of the samples under `BasketValidator.valid`, inside `Pattern.compile` called from `String.matches`: the new validator compiles three regular expressions per basket line. I roll back, because customers feel it, then fix the code with `static final Pattern` fields and verify with an open-model load test at the production rate: p99 back to the old value and CPU per request lower. Finally, the checkout load test with a p99 threshold runs on every pull request, so the next regression fails the build instead of the night shift.',
    },
  ],
  mistakes: [
    {
      mistake: 'Restarting the pod first and investigating afterwards.',
      fix: 'Restart destroys the evidence. The runbook dumps the continuous JFR recording and three thread dumps first, which takes under a minute, then restarts if needed.',
    },
    {
      mistake: 'Reading `Thread.print` on a virtual-thread service and concluding that nothing is blocked.',
      fix: 'Use `jcmd <pid> Thread.dump_to_file -format=json <file>`, which includes virtual threads.',
    },
    {
      mistake: 'Profiling CPU when the problem is waiting, or the other way round.',
      fix: 'High CPU: CPU-time samples (JFR on JDK 25, or async-profiler `-e cpu`). Idle CPU with slow requests: wall-clock profiling, JFR lock and socket events, and thread dumps.',
    },
    {
      mistake: 'Taking heap dumps casually and copying them to a laptop.',
      fix: 'A dump pauses the JVM and contains everything in memory: OAuth tokens, UPI IDs, phone numbers. Start with class histograms, store dumps on an encrypted volume with restricted access, and delete them after the analysis.',
    },
    {
      mistake: 'Trusting a single class histogram to find a leak.',
      fix: 'One histogram shows what is big; two under the same load show what grows. Then use a heap dump and MAT\'s dominator tree to find who holds it.',
    },
    {
      mistake: 'Leaving Native Memory Tracking on everywhere, or at `detail` level.',
      fix: 'Enable `summary` on one canary while investigating; Oracle\'s guide puts the cost at 5 to 10% of performance.',
    },
  ],
  production:
    'Every Rasoi Rush service runs with a continuous JFR recording (`settings=default,maxage=30m,maxsize=250m`), and the incident runbook dumps it, plus three thread dumps ten seconds apart, before anyone restarts a pod. The p99 regression after the Friday deploy before the IPL final was found that way in under an hour: the CPU-time profile pointed at `String.matches` in a new basket validator, and a thread dump from another pod showed payment-status requests queued behind `PaySetuTokens`. Both are reproduced in this lesson\'s runs. Keep `jcmd` reachable: JRE images often lack it, so either ship a minimal set of JDK tools in the image or attach an ephemeral debug container with a JDK that shares the pod\'s process namespace and runs as the same user. Heap dumps are handled as secrets: they hold tokens and customer data, so they go to an encrypted volume with short retention and access logging. `-XX:+HeapDumpOnOutOfMemoryError` writes to a volume sized for the heap. JFR CPU-time sampling is experimental in JDK 25, so use it for investigations on Linux pods, with async-profiler as the established alternative; in managed clusters, async-profiler may need the `perf_event_paranoid` setting or fall back to timer-based sampling. Treat recordings as sensitive too: `default.jfc` records every environment variable and system property at the start of each chunk (`jdk.InitialEnvironmentVariable`, `jdk.InitialSystemProperty`), so a database password passed as an environment variable ends up in the `.jfr` file. Pass secrets as mounted files, or disable those two events in your settings file.',
  deeper:
    'Old profilers sampled only at *safepoints*, the points where the JVM can stop a thread, so hot loops without a safepoint poll were invisible: *safepoint bias*. JFR\'s execution sampler and async-profiler walk stacks without waiting for a safepoint, and each `jdk.CPUTimeSample` carries a `biased` field for samples that may still be affected. JDK 25 also added cooperative sampling (JEP 518), which makes JFR\'s stack walking safer by finishing it in the sampled thread, and method timing and tracing (JEP 520), which instruments only the methods you name in a filter, a way to time one suspicious method in production without an agent. `jfr view` (JDK 21 and later) has ready-made reports, such as `hot-methods`, `gc-pauses` and `allocation-by-class`, that work over SSH without a GUI. For heap analysis, MAT\'s retained size answers "how much would be freed", while shallow size, which the class histogram shows, counts only the object itself: a 32-byte `TrackingEvent` retained another 2,048-byte array each, so the histogram\'s 128,000 bytes hid about 8 MB of retained memory after 4,000 polls. Finally, `Thread.print -e` adds extended information, and the JSON thread dump groups virtual threads by their container, such as the executor that created them.',
  interview: {
    answer:
      'First I confirm it is the deploy: p99 split by version, with request rate, errors and downstream latency unchanged, because more traffic or a slow dependency looks the same on a dashboard. Then saturation on the new pods: CPU, GC pauses, pool pending counts and thread states. Before anyone rolls back I take evidence from a live pod: dump the continuous JFR recording and three thread dumps. If CPU is up, a CPU-time profile or async-profiler flame graph shows the new hot code, like a regular expression compiled on every call. If CPU is idle, thread dumps show what requests wait on, such as a lock or a pool. I roll back if customers are hurting, fix it, and add a load test with a p99 threshold to CI.',
    followUps: [
      {
        q: 'The profile shows nothing hot, but latency is still up. What now?',
        a: 'Then time goes into waiting, not computing. I switch to wall-clock profiling, JFR lock and socket events, and thread dumps, looking for `BLOCKED` or parked threads behind a lock, a connection pool or a slow downstream call.',
      },
      {
        q: 'How do you find who holds a leaked object?',
        a: 'Two class histograms under the same load show which class grows. A heap dump opened in Eclipse MAT then shows the dominator tree and the path to a GC root, such as a static list that nobody trims.',
      },
    ],
  },
  recall: {
    line: 'jcmd reaches the live JVM: JFR for where time goes (CPU-time samples experimental in 25), thread dumps for who waits on what (JSON for virtual threads), two class histograms for what grows, a heap dump in MAT for who holds it, NMT for native memory.',
    cards: [
      { front: 'Why did `jcmd Thread.print` show no blocked request threads in the virtual-thread run?', back: 'It prints platform threads only. `jcmd <pid> Thread.dump_to_file -format=json <file>` includes virtual threads; it found 15 `BLOCKED` on the `PaySetuTokens` monitor.' },
      { front: 'What does `jdk.CPUTimeSample` add over `jdk.ExecutionSample`?', back: 'It samples by CPU time with the Linux CPU timer (JEP 509, experimental in JDK 25), so CPU spent in native code counts, and lost samples are reported as `jdk.CPUTimeSamplesLost`.' },
      { front: 'In a flame graph, what does the width of a box mean?', back: 'The share of samples in which that frame was on the stack. The x-axis is not time; wide boxes at the top of a tower are where CPU is spent.' },
      { front: 'Why compare two class histograms instead of reading one?', back: 'One shows what is big; two under the same load show what grows. In the run, `TrackingEvent` went from 2,000 to 4,000 after 2,000 more polls: one leaked object per request.' },
    ],
  },
  quick: [
    {
      id: 'l12-4-q1',
      type: 'single',
      prompt: 'Which thread state means "waiting to enter a `synchronized` block that another thread holds"?',
      options: [
        { text: '`BLOCKED (on object monitor)`', correct: true, why: 'The dump also shows `- waiting to lock <0x...>`, which matches the holder\'s `- locked <0x...>` line.' },
        { text: '`WAITING (parking)`', correct: false, why: 'That is `LockSupport.park`, used by `ReentrantLock`, queues and pools, not monitor entry.' },
        { text: '`TIMED_WAITING (sleeping)`', correct: false, why: 'That is `Thread.sleep`; in the run it was the lock holder, sleeping inside `refresh()`.' },
        { text: '`RUNNABLE`', correct: false, why: 'Running, or ready to run on a CPU.' },
      ],
    },
    {
      id: 'l12-4-q2',
      type: 'multi',
      prompt: 'Which statements about JFR on JDK 25 are true? Select all that apply.',
      options: [
        { text: '`jdk.CPUTimeSample` is experimental and Linux only.', correct: true, why: 'JEP 509 adds it as an experimental event that uses the Linux CPU-time timer.' },
        { text: 'You can start a recording on a running JVM with `jcmd <pid> JFR.start`.', correct: true, why: 'No restart and no agent are needed; the recorded run did exactly that.' },
        { text: 'JFR needs a Java agent on the command line.', correct: false, why: 'JFR is built into HotSpot.' },
        { text: '`maxage` or `maxsize` turns a recording into a ring buffer that you dump on demand.', correct: true, why: 'That is the continuous-recording pattern: keep the last 30 minutes, `JFR.dump` when needed.' },
      ],
    },
    {
      id: 'l12-4-q3',
      type: 'short',
      prompt: 'Which `String` method compiled a regular expression on every call in the recorded profile?',
      accept: ['String.matches', 'matches', 'matches()', 'String.matches()', '/^(java\\.lang\\.)?(String\\.)?matches(\\(\\))?$/i'],
      answer: '`String.matches`, which calls `Pattern.matches` and therefore `Pattern.compile` each time.',
      why: 'The printed stack shows `String.matches` line 3034, then `Pattern.matches`, inside `BasketValidator.valid`. Compile once into a `static final Pattern` instead.',
    },
  ],
  refs: [
    { title: 'Java SE 25 troubleshooting guide: diagnostic tools', url: 'https://docs.oracle.com/en/java/javase/25/troubleshoot/diagnostic-tools.html' },
    { title: 'JEP 509: JFR CPU-Time Profiling (Experimental)', url: 'https://openjdk.org/jeps/509' },
    { title: 'Java SE 25: the jcmd command', url: 'https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html' },
  ],
};

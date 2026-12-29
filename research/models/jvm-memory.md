# Model: JVM container memory calculator (`jvm-memory`, lesson 12.3)

The simulator in `src/widgets/jvm-memory.js` adds up what a JVM in a container commits: the maximum
heap that JDK 25's ergonomics choose for the pod, plus every area outside the heap. It compares the
total with the container limit and reports the headroom and the `OOMKilled` risk. Everything is
arithmetic; nothing is simulated at random. This file lists every rule and default the widget uses,
where each comes from, and how it was checked. Checked on 29 December 2026 in the course build sandbox
(Linux x86_64, Amazon Corretto 25.0.5.1, 8 CPUs, no container limit, so limits were imitated with
`-XX:MaxRAM` and `-XX:ActiveProcessorCount`).

Units: the widget writes MiB for the container limit and the heap flags, and keeps NMT's "MB" for the
areas NMT measures. NMT's MB is 1,048,576 bytes, so the two are the same unit and add up directly.

## 1. The maximum heap

With `-Xmx`, the maximum heap is that size. Otherwise HotSpot computes it in
`Arguments::set_heap_size()` ([JDK 25 source](https://github.com/openjdk/jdk25u/blob/master/src/hotspot/share/runtime/arguments.cpp)):

```
reasonable_max = limit × MaxRAMPercentage / 100
reasonable_min = limit × MinRAMPercentage / 100
if reasonable_min < MaxHeapSize(default):   heap = reasonable_min          # "small physical memory"
else:                                       heap = max(reasonable_max, MaxHeapSize(default))
```

`MaxHeapSize`'s default is `ScaleForWordSize(96*M)` ([gc_globals.hpp](https://github.com/openjdk/jdk25u/blob/master/src/hotspot/share/gc/shared/gc_globals.hpp)),
96 MB × 1.3 = 124.8 MiB on a 64-bit JVM. Two consequences the widget explains in words:

- Below a limit of about 250 MiB the JVM uses `MinRAMPercentage` (50 %) and ignores `MaxRAMPercentage`
  entirely (measured: 128 MiB at 75 % still gives 64 MiB).
- Between about 250 and 500 MiB the 25 % default would be smaller than 124.8 MiB, so the heap is raised
  to about 125 MiB (measured: 256, 300 and 400 MiB limits all give 126 MiB).

Finally HotSpot aligns the heap up to the heap alignment. Observed with `-XX:+PrintFlagsFinal`: a
multiple of 2 MiB for Serial, Parallel and small G1 heaps (the card-table alignment), and of the G1
region size when that is larger. The G1 region size observed is `max(1, min(32, next power of two
≥ heap / 2048))` MiB. The widget applies the same rounding.

### Measured on JDK 25.0.5.1 (`java -XX:MaxRAM=<limit> -XX:ActiveProcessorCount=<n> -XX:+PrintFlagsFinal -version`)

| Limit | CPUs | Flags | JDK 25 `MaxHeapSize` | Collector |
|---|---|---|---|---|
| 128 MiB | 1 | | 64 MiB | Serial |
| 200 MiB | 1 | | 100 MiB | Serial |
| 248 MiB | 1 | | 124 MiB | Serial |
| 249 MiB | 1 | | 126 MiB | Serial |
| 256 MiB | 1 | | 126 MiB | Serial |
| 300 MiB, 400 MiB | 1 | | 126 MiB | Serial |
| 512 MiB | 1 | | 128 MiB | Serial |
| 768 MiB | 1 | | 192 MiB | Serial |
| 777 MiB | 1 | | 196 MiB | Serial |
| 1 GiB | 1 | | 256 MiB | Serial |
| 1001 MiB | 1 and 2 | | 252 MiB | Serial, G1 |
| 1536 MiB | 2 | | 384 MiB | G1 |
| 2 GiB | 2 | | 512 MiB | G1 |
| 2050 MiB | 2 | | 514 MiB | G1 |
| 3001 MiB | 4 | | 752 MiB | G1 |
| 4 GiB | 4 | | 1024 MiB | G1 |
| 4097 MiB | 2 | | 1026 MiB | G1, 1 MiB regions |
| 8 GiB | 4 | | 2048 MiB | G1 |
| 16385 MiB | 4 | | 4100 MiB | G1, 4 MiB regions |
| 20001 MiB | 4 | | 5004 MiB | G1, 4 MiB regions |
| 33000 MiB | 8 | | 8256 MiB | G1, 8 MiB regions |
| 128 MiB, 200 MiB | 1 | `MaxRAMPercentage=75` | 64 MiB, 100 MiB | Serial |
| 250 MiB, 300 MiB, 512 MiB | 1 | `MaxRAMPercentage=75` | 188, 226, 384 MiB | Serial |
| 1 GiB | 1 | `MaxRAMPercentage=75` / `=60` / `=50` | 768 / 616 / 512 MiB | Serial |
| any | | `-Xmx333m` / `-Xmx515m` / `-Xmx1001m` | 334 / 516 / 1002 MiB | G1, Serial, Parallel |
| any | | `-Xmx2049m` / `-Xmx5001m` / `-Xmx9001m` with G1 | 2050 / 5004 / 9008 MiB | G1, 2, 4 and 8 MiB regions |

The browser test `tests/widgets/jvm-memory.spec.mjs` feeds these rows to the widget's model and expects
the same numbers. The lesson's own recorded table (`examples/m12/l12-3/container-ergonomics`) agrees:
128 MB gives 64 MB, 1 GB gives 256 MB, 2 GB at 75 % gives 1,536 MB.

The collector the widget assumes by default follows JDK 25's ergonomics: G1 on a server-class machine,
Serial otherwise, where server-class means "two or more processors and physical memory larger than or
equal to 1792 MB" ([GC tuning guide, JDK 25](https://docs.oracle.com/en/java/javase/25/gctuning/ergonomics.html)).
`-XX:MaxRAM` does not change that check (it uses the host's memory), which is why the 1536 MiB rows above
show G1; inside a real container with a 1 GiB limit, JDK 25 chooses Serial. JDK 27 selects G1 everywhere
(JEP 523); the widget models JDK 25.

## 2. Defaults and typical values

| Value | Used as | Source |
|---|---|---|
| `MaxRAMPercentage` 25 | default heap percentage | [`java` man page, JDK 25](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html): "The default value is 25 percent." Confirmed by `PrintFlagsFinal` (25.000000). |
| `MinRAMPercentage` 50 | small-heap rule | man page: "A small heap is a heap of approximately 125 MB. The default value is 50 percent." |
| `InitialRAMPercentage` 1.5625 | not used in the budget (the heap grows to its maximum under load) | man page |
| `-Xss` 1024 KiB | thread stack reservation on Linux x64 | man page: "Linux/x64: 1024 KB" (also `ThreadStackSize=1024` in `PrintFlagsFinal`) |
| `ReservedCodeCacheSize` 240 MB | the code cache's reservation, quoted in the hint | man page: "The default maximum code cache size is 240 MB"; `PrintFlagsFinal` 251662336 bytes |
| `MaxMetaspaceSize` unlimited | why metaspace must be measured | man page: "By default, the size isn't limited." |
| `CompressedClassSpaceSize` 1 GB reserved | not budgeted (reserved, not committed) | `PrintFlagsFinal` 1073741824 |
| `MaxDirectMemorySize` = the maximum heap | the default direct-buffer limit | man page: "If not set, the flag is ignored and the JVM chooses the size ... automatically." Measured: with `-Xmx64m` the 65th 1 MiB buffer failed with `Cannot reserve 1048576 bytes of direct buffer memory (allocated: 67108864, limit: 67108864)`; with Serial and `-Xmx128m` the limit was 129761280 bytes, which is `Runtime.maxMemory()`. |
| `UseContainerSupport` on | why the limit drives everything | man page: "container support is enabled by default" |
| 200 Tomcat threads | part of the typical 240 platform threads | `server.tomcat.threads.max`, default 200, from `spring-boot-tomcat-4.2.1.jar`'s configuration metadata |
| About 40 more threads | the rest of the typical 240 | lesson 12.3's recorded NMT run reserved 44 MB of `Thread` after start-up, about 42 threads at 1 MB each |
| 0.13 MB of stack per busy thread | "measured" stack option | lesson 12.3's recorded run: 200 deep request threads added 26 MB committed to `Thread`. A re-run on 29 December 2026 added 36 MB (0.18 MB each): stack use depends on call depth and timing, so the widget also offers the full `-Xss` as the worst case. |
| 38 MB metaspace and class space | typical | the recorded Boot 4.2.1 webmvc + actuator order-service: `Metaspace` committed 32 MB, `Class` 6 MB |
| 18 MB code cache | typical | the same run, `Code` committed 18 MB (17 MB in the re-run) |
| 48 MB direct buffers | typical | the recorded match-night load held 48 MB of direct buffers (`Other` +48 MB) |
| 50 MB other native memory | typical | the re-run's full NMT summary: `Symbol` 7, `Shared class space` 14, `Arena Chunk` 23, `Internal` 2, `Synchronization` 1, `Native Memory Tracking` 3 MB (the lesson's output filtered these lines out) |
| 330 MB outside the heap | the "measured with NMT" preset | lesson 12.3's design task: "NMT on a canary pod at match-night load shows about 330 MB committed outside the heap" |

## 3. GC structures

NMT's `GC` line grows with the heap and, for G1 and Parallel, with the number of CPUs (per-thread
queues). Measured on JDK 25.0.5.1 with an idle program, `-Xms` equal to `-Xmx` so the whole heap is
committed, `-XX:NativeMemoryTracking=summary -XX:+PrintNMTStatistics`:

| Collector | CPUs | 256 MiB | 1 GiB | 2 GiB | 4 GiB |
|---|---|---|---|---|---|
| G1 | 1 | 39.2 MB | 54.8 MB | 75.5 MB | 115.5 MB |
| G1 | 2 | 41.3 | 56.8 | 77.5 | 117.5 |
| G1 | 4 | 45.3 | 60.8 | 81.5 | 121.6 |
| G1 | 8 | 53.4 | 69.1 | 89.9 | 129.9 |
| Parallel | 1 | 7.9 | 22.4 | 41.8 | 80.7 |
| Parallel | 2 | 10.9 | 25.4 | 44.8 | 83.7 |
| Parallel | 4 | 16.9 | 31.4 | 50.8 | 89.7 |
| Parallel | 8 | 28.9 | 43.5 | 62.9 | 101.7 |
| Serial | any | 0.8 | 3.3 | 6.7 | 13.3 |

The widget uses the fitted lines `G1 = 32 + 2 × CPUs + 20.3 × heap GB`, `Parallel = 3 × CPUs + 19.4 ×
heap GB` and `Serial = 3.33 × heap GB` (all within 2 MB of every row above). The lesson's recorded
service showed 50 MB committed for a 256 MB G1 heap on 8 CPUs; the formula gives 53 MB. A real
service's G1 remembered sets can grow beyond an idle program's, which is one more reason the widget
offers a single measured number instead.

ZGC is not offered: its NMT `GC` line stays under 1 MB (0.2 to 0.6 MB measured) because its overhead
sits elsewhere, and it needs heap headroom that a fixed formula would misstate.

## 4. Total, headroom and risk

`total = heap + GC structures + threads × stack per thread + metaspace + code cache + direct buffers +
other native` (or `heap + the measured NMT number`). Direct buffers above their limit are counted at the
limit, and the widget explains that the next allocation fails inside the JVM with `OutOfMemoryError`
instead of growing the process. `headroom = limit − total`.

The risk levels are this model's own thresholds, not JVM facts: **over** when the total exceeds the limit
(the kernel kills the process once the heap fills), **tight** from 90 % of the limit (the alert line that
lesson 12.3 recommends), **fits** below that.

## 5. What the model leaves out

- It budgets committed memory. The kernel charges pages that were touched, so RSS can be lower than NMT's
  committed total (the re-run under load: `VmRSS` 272,400 kB, about 266 MiB, against 317 MB committed), but an
  `OOMKilled` budget should assume the worst.
- Page cache (jar files, the AOT cache of lesson 12.6) counts towards the cgroup but can be reclaimed;
  the widget ignores it.
- glibc `malloc` arenas and native libraries (zlib, TLS, JNI) are invisible to NMT; the "other native"
  hint says so.
- JDK 27 changes the collector choice and removes `-XX:MaxRAM`; the widget models JDK 25, the course's LTS.

import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.util.Arrays;
import java.util.SplittableRandom;
import java.util.concurrent.atomic.AtomicLong;
import jdk.jfr.consumer.RecordingStream;

/**
 * Garbage-collection pauses and tail latency. A simulated service keeps about 1 GB of live objects
 * (a cache of 3 million entries) and handles 20,000 requests a second for 10 seconds; each request
 * replaces 10 cache entries and allocates 20 KB of short-lived garbage. Latency is measured from each
 * request's scheduled arrival, so a request that waits behind a pause counts the wait.
 * Run it once per collector:
 *   java -Xmx3g -XX:+UseG1GC GcTail.java     (the default collector)
 *   java -Xmx3g -XX:+UseZGC GcTail.java      (concurrent, sub-millisecond pauses)
 */
public class GcTail {

    static final int LIVE = 3_000_000, REQUESTS = 200_000;
    static final long PERIOD_NS = 50_000;                            // 20,000 requests a second
    static volatile long sink;

    public static void main(String[] args) throws Exception {
        String collector = ManagementFactory.getGarbageCollectorMXBeans().getFirst().getName().split(" ")[0];
        Object[] cache = new Object[LIVE];
        SplittableRandom rnd = new SplittableRandom(1);
        for (int i = 0; i < LIVE; i++) cache[i] = new byte[200 + rnd.nextInt(200)];

        AtomicLong pauses = new AtomicLong(), pauseNanos = new AtomicLong(), longest = new AtomicLong();
        try (RecordingStream jfr = new RecordingStream()) {            // the JVM's own record of every collection
            jfr.enable("jdk.GarbageCollection");
            jfr.onEvent("jdk.GarbageCollection", e -> {
                long sum = e.getDuration("sumOfPauses").toNanos();
                pauses.incrementAndGet();
                pauseNanos.addAndGet(sum);
                longest.accumulateAndGet(e.getDuration("longestPause").toNanos(), Math::max);
            });
            jfr.startAsync();

            long[] latency = new long[REQUESTS];
            long start = System.nanoTime();
            for (int i = 0; i < REQUESTS; i++) {
                long due = start + i * PERIOD_NS;
                while (System.nanoTime() < due) Thread.onSpinWait();   // open loop: arrivals do not wait for us
                for (int k = 0; k < 10; k++) cache[rnd.nextInt(LIVE)] = new byte[200 + rnd.nextInt(200)];
                byte[] scratch = new byte[20_000];                      // garbage that dies with the request
                scratch[rnd.nextInt(scratch.length)] = 1;
                sink += scratch[0];
                latency[i] = System.nanoTime() - due;
            }
            double seconds = (System.nanoTime() - start) / 1e9;
            jfr.stop();                                                 // waits until every event is consumed

            Arrays.sort(latency);
            System.out.printf("%s, heap %d MB, %d requests in %.1f s%n", collector,
                    Runtime.getRuntime().maxMemory() >> 20, REQUESTS, seconds);
            System.out.printf("  request latency: p50 %.3f ms, p99 %.3f ms, p99.9 %.3f ms, max %.1f ms%n",
                    ms(latency[REQUESTS / 2]), ms(latency[REQUESTS * 99 / 100]), ms(latency[REQUESTS * 999 / 1000]), ms(latency[REQUESTS - 1]));
            System.out.printf("  collections %d, time in pauses %.0f ms (%.2f%% of the run), longest pause %.2f ms%n",
                    pauses.get(), ms(pauseNanos.get()), pauseNanos.get() / 1e7 / seconds, ms(longest.get()));
        }
    }

    static double ms(long nanos) {
        return nanos / 1e6;
    }
}

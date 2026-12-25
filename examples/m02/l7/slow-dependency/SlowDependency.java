import java.util.Arrays;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;

/**
 * Why one slow dependency exhausts a pool. A SangamPay API server handles 1,000 requests a second:
 * 80% read a merchant profile (a 10 ms call) and 20% check a payment's status at BharatSwitch (20 ms).
 * Little's law says about 0.8 x 1000 x 0.010 + 0.2 x 1000 x 0.020 = 12 threads are busy on average,
 * so a pool of 40 threads looks generous. Then BharatSwitch slows to 1 s. Three runs of 3 seconds:
 *   1. normal; 2. the switch is slow, one shared pool; 3. the switch is slow, with a bulkhead
 *   (its calls get their own pool of 10 threads, so they cannot take the profile threads).
 * Run with: java SlowDependency.java
 */
public class SlowDependency {

    static final int RATE = 1_000, SECONDS = 3, POOL = 40, QUEUE = 100;

    public static void main(String[] args) throws Exception {
        System.out.printf("%d requests/s for %d s; pool of %d threads with a queue of %d; 80%% profile reads, 20%% status checks%n",
                RATE, SECONDS, POOL, QUEUE);
        System.out.printf("Little's law, normal:      0.8 x %d x 0.010 s + 0.2 x %d x 0.020 s = %.0f threads busy%n", RATE, RATE, 0.8 * RATE * 0.010 + 0.2 * RATE * 0.020);
        System.out.printf("Little's law, slow switch: 0.8 x %d x 0.010 s + 0.2 x %d x 1.000 s = %.0f threads busy%n%n", RATE, RATE, 0.8 * RATE * 0.010 + 0.2 * RATE * 1.0);
        run("1. normal, one shared pool", 20, false);
        run("2. slow switch, one shared pool", 1_000, false);
        run("3. slow switch, bulkhead of 10", 1_000, true);
    }

    static void run(String label, long switchMs, boolean bulkhead) throws Exception {
        ThreadPoolExecutor shared = pool(POOL, QUEUE);
        ThreadPoolExecutor switchPool = bulkhead ? pool(10, 10) : shared;
        int n = RATE * SECONDS;
        long[] profile = new long[n], status = new long[n];
        AtomicInteger profileDone = new AtomicInteger(), statusDone = new AtomicInteger();
        AtomicInteger profileRejected = new AtomicInteger(), statusRejected = new AtomicInteger();
        long start = System.nanoTime(), period = 1_000_000_000L / RATE;
        for (int i = 0; i < n; i++) {
            long due = start + i * period;
            LockSupport.parkNanos(due - System.nanoTime());     // open-loop arrivals: they do not wait for us
            boolean isStatus = i % 5 == 0;
            try {
                if (isStatus) switchPool.execute(() -> status[statusDone.getAndIncrement()] = call(switchMs, due));
                else shared.execute(() -> profile[profileDone.getAndIncrement()] = call(10, due));
            } catch (RejectedExecutionException full) {             // the server would answer 503 at once
                (isStatus ? statusRejected : profileRejected).incrementAndGet();
            }
        }
        shared.shutdown();
        switchPool.shutdown();
        shared.awaitTermination(30, TimeUnit.SECONDS);
        switchPool.awaitTermination(30, TimeUnit.SECONDS);
        System.out.printf("  %-34s profile: p99 %s, rejected %d of %d; status: p99 %s, rejected %d of %d%n", label,
                p99(profile, profileDone.get()), profileRejected.get(), n - n / 5,
                p99(status, statusDone.get()), statusRejected.get(), n / 5);
    }

    /** A fixed pool with a bounded queue that rejects when full (the JDK's default AbortPolicy). */
    static ThreadPoolExecutor pool(int threads, int queue) {
        return new ThreadPoolExecutor(threads, threads, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(queue),
                Thread.ofPlatform().daemon().factory(), new ThreadPoolExecutor.AbortPolicy());
    }

    /** A blocking call that takes `ms`; returns the latency from the request's arrival, queueing included. */
    static long call(long ms, long arrival) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return System.nanoTime() - arrival;
    }

    static String p99(long[] latencies, int count) {
        if (count == 0) return "none completed";
        long[] done = Arrays.copyOf(latencies, count);
        Arrays.sort(done);
        return Math.round(done[(int) (count * 0.99)] / 1e6) + " ms";
    }
}

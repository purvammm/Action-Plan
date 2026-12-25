import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 10,000 tasks that each block for 100 ms (think: waiting for BharatSwitch to answer), run three ways:
 *   1. a fixed pool of 200 platform threads (Tomcat's default maxThreads);
 *   2. one new platform thread (an OS thread) per task;
 *   3. one virtual thread per task.
 * Then the same comparison with CPU-bound tasks, where virtual threads cannot help.
 * Numbers change between machines and runs; compare the shape. Run with: java BlockingTasks.java
 */
public class BlockingTasks {

    static final int TASKS = 10_000;
    static final Duration BLOCK = Duration.ofMillis(100);
    static final ThreadMXBean THREADS = ManagementFactory.getThreadMXBean();
    static volatile long sink;                                       // keeps the JIT from removing the CPU work

    public static void main(String[] args) throws Exception {
        int cores = Runtime.getRuntime().availableProcessors();
        System.out.printf("%d tasks, each blocking for %d ms, on %d cores%n", TASKS, BLOCK.toMillis(), cores);
        System.out.println("Little's law for a pool of 200: at most 200 / 0.1 s = 2000 tasks/s, so at least 5 s");
        run("fixed pool, 200 platform threads", Executors.newFixedThreadPool(200), BlockingTasks::block);
        run("new platform thread per task", Executors.newThreadPerTaskExecutor(Thread.ofPlatform().factory()), BlockingTasks::block);
        run("new virtual thread per task", Executors.newVirtualThreadPerTaskExecutor(), BlockingTasks::block);

        System.out.println();
        System.out.println("The same 10000 tasks doing about 1 ms of CPU work each, with no blocking");
        run("fixed pool, one platform thread per core", Executors.newFixedThreadPool(cores), BlockingTasks::compute);
        run("new virtual thread per task", Executors.newVirtualThreadPerTaskExecutor(), BlockingTasks::compute);
    }

    /** Submits TASKS copies of the task, waits for all of them, and prints wall time, throughput and threads. */
    static void run(String label, ExecutorService executor, Runnable task) {
        THREADS.resetPeakThreadCount();
        long t0 = System.nanoTime();
        try (executor) {                                             // close() waits for every task to finish
            for (int i = 0; i < TASKS; i++) executor.submit(task);
        }
        double seconds = (System.nanoTime() - t0) / 1e9;
        System.out.printf("  %-42s %.2f s, %.0f tasks/s, peak OS threads %d%n",
                label, seconds, TASKS / seconds, THREADS.getPeakThreadCount());
    }

    static void block() {
        try {
            Thread.sleep(BLOCK);                                     // a virtual thread unmounts here; a platform thread waits
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    static void compute() {
        long x = 0;
        for (int i = 0; i < 1_000_000; i++) x += (x ^ i) * 31;       // roughly 1 ms of arithmetic
        sink = x;
    }
}

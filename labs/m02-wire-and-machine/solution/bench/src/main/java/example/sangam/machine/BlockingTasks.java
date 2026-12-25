package example.sangam.machine;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.LongSupplier;

/**
 * Runs a number of tasks that each block (sleep) for a while on the executor of a {@link ThreadMode}, waits for all of
 * them, and records what the run looked like. The clock is injected so that tests can control the elapsed time.
 */
public final class BlockingTasks {

    /** What one run measured. */
    public record Result(ThreadMode mode, int tasks, Duration block, long elapsedNanos, int completed,
                         int peakConcurrent, int distinctThreads, int virtualTasks, int peakOsThreads) {

        public double seconds() {
            return elapsedNanos / 1e9;
        }

        public double tasksPerSecond() {
            return tasks / seconds();
        }
    }

    private final LongSupplier nanoTime;
    private final ThreadMXBean threads = ManagementFactory.getThreadMXBean();

    /** @param nanoTime the clock, {@code System::nanoTime} outside tests */
    public BlockingTasks(LongSupplier nanoTime) {
        this.nanoTime = nanoTime;
    }

    public Result run(ThreadMode mode, int tasks, Duration block) {
        AtomicInteger running = new AtomicInteger();
        AtomicInteger peak = new AtomicInteger();
        AtomicInteger completed = new AtomicInteger();
        AtomicInteger onVirtual = new AtomicInteger();
        Set<Long> threadIds = ConcurrentHashMap.newKeySet();
        threads.resetPeakThreadCount();                    // the JVM counts platform threads only
        long start = nanoTime.getAsLong();
        try (ExecutorService executor = mode.newExecutor()) {
            for (int i = 0; i < tasks; i++) {
                executor.submit(() -> {
                    peak.accumulateAndGet(running.incrementAndGet(), Math::max);
                    Thread me = Thread.currentThread();
                    threadIds.add(me.threadId());
                    if (me.isVirtual()) onVirtual.incrementAndGet();
                    try {
                        Thread.sleep(block);               // a virtual thread unmounts here; a platform thread waits
                        completed.incrementAndGet();
                    } catch (InterruptedException e) {
                        me.interrupt();
                    } finally {
                        running.decrementAndGet();
                    }
                });
            }
        }                                                  // close() waits for every task
        long elapsed = nanoTime.getAsLong() - start;
        return new Result(mode, tasks, block, elapsed, completed.get(), peak.get(), threadIds.size(), onVirtual.get(),
                threads.getPeakThreadCount());
    }
}

package example.sangam.machine;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.LongSupplier;

import static org.assertj.core.api.Assertions.assertThat;

/** The measuring harness: the elapsed time comes from the injected clock, and every task is counted. */
class BlockingTasksTest {

    @Test
    void elapsedTimeAndThroughputComeFromTheInjectedClock() {
        long[] ticks = {1_000_000_000L, 3_500_000_000L};   // the run starts at 1 s and ends at 3.5 s
        AtomicInteger calls = new AtomicInteger();
        LongSupplier clock = () -> ticks[Math.min(calls.getAndIncrement(), ticks.length - 1)];

        BlockingTasks.Result r = new BlockingTasks(clock).run(ThreadMode.POOL_OF_200, 50, Duration.ofMillis(1));

        assertThat(r.elapsedNanos()).isEqualTo(2_500_000_000L);
        assertThat(r.seconds()).isEqualTo(2.5);
        assertThat(r.tasksPerSecond()).isEqualTo(20.0);
        assertThat(r.completed()).isEqualTo(50);
        assertThat(r.peakOsThreads()).isPositive();
    }
}

package example.sangam.machine;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

/** The executors of the three modes behave as the lab claims: these tests fail until lab step 5 is done. */
class ThreadModeTest {

    private final BlockingTasks bench = new BlockingTasks(System::nanoTime);

    @Test
    @DisplayName("a pool of 200 platform threads never runs more than 200 tasks at once")
    void poolOfTwoHundredCapsConcurrency() {
        BlockingTasks.Result r = bench.run(ThreadMode.POOL_OF_200, 400, Duration.ofMillis(20));

        assertThat(r.completed()).isEqualTo(400);
        assertThat(r.peakConcurrent()).isEqualTo(ThreadMode.POOL_SIZE);
        assertThat(r.distinctThreads()).isEqualTo(ThreadMode.POOL_SIZE);
        assertThat(r.virtualTasks()).isZero();
        assertThat(r.seconds()).as("400 tasks of 20 ms on 200 threads take two rounds").isGreaterThanOrEqualTo(0.04);
    }

    @Test
    @DisplayName("one new platform thread per task starts a new OS thread for every task")
    void platformThreadPerTask() {
        BlockingTasks.Result r = bench.run(ThreadMode.PLATFORM_PER_TASK, 300, Duration.ofMillis(500));

        assertThat(r.completed()).isEqualTo(300);
        assertThat(r.distinctThreads()).as("a thread per task").isEqualTo(300);
        assertThat(r.virtualTasks()).as("platform threads, not virtual ones").isZero();
        assertThat(r.peakConcurrent()).as("no pool limit").isGreaterThan(ThreadMode.POOL_SIZE);
    }

    @Test
    @DisplayName("one virtual thread per task runs every task on its own virtual thread")
    void virtualThreadPerTask() {
        BlockingTasks.Result r = bench.run(ThreadMode.VIRTUAL_PER_TASK, 2_000, Duration.ofMillis(200));

        assertThat(r.completed()).isEqualTo(2_000);
        assertThat(r.virtualTasks()).as("every task on a virtual thread").isEqualTo(2_000);
        assertThat(r.distinctThreads()).isEqualTo(2_000);
        assertThat(r.peakConcurrent()).as("no pool limit").isGreaterThan(ThreadMode.POOL_SIZE);
    }
}

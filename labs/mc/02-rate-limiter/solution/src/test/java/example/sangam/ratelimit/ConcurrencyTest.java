package example.sangam.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

/** With the clock frozen, no limiter may allow more than its limit, however many threads race for it. */
class ConcurrencyTest {
    private static final int THREADS = 8;
    private static final int CALLS = 2_000;

    private static int race(Callable<Boolean> call) throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(THREADS)) {
            for (int t = 0; t < THREADS; t++) {
                futures.add(pool.submit(() -> {
                    start.await();
                    int ok = 0;
                    for (int i = 0; i < CALLS; i++) {
                        if (call.call()) {
                            ok++;
                        }
                    }
                    return ok;
                }));
            }
            start.countDown();
            int total = 0;
            for (Future<Integer> f : futures) {
                total += f.get();
            }
            return total;
        }
    }

    @Test
    void noLimiterOverAllowsUnderContention() throws Exception {
        ManualClock clock = new ManualClock(5_000);
        List<Supplier<RateLimiter>> makers = List.of(
                () -> new TokenBucket(100, 50, clock), () -> new LeakyBucket(100, 50, clock), () -> new FixedWindow(100, 1000, clock),
                () -> new SlidingLog(100, 1000, clock), () -> new SlidingWindowCounter(100, 1000, clock));
        for (Supplier<RateLimiter> make : makers) {
            RateLimiter limiter = make.get();
            assertThat(race(limiter::tryAcquire)).as(limiter.getClass().getSimpleName()).isEqualTo(100);
        }
    }

    @Test
    void oneKeyAcrossThreadsGetsOneLimiter() throws Exception {
        ManualClock clock = new ManualClock(0);
        KeyedRateLimiter limits = new KeyedRateLimiter(() -> new FixedWindow(50, 1000, clock), clock, Duration.ofMinutes(1));
        assertThat(race(() -> limits.tryAcquire("key-sangamlink"))).isEqualTo(50);
        assertThat(limits.size()).isEqualTo(1);
    }
}

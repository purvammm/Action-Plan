package example.sangam.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class LimitersTest {
    private final ManualClock clock = new ManualClock(0);

    private static int allowed(RateLimiter limiter, int requests) {
        int ok = 0;
        for (int i = 0; i < requests; i++) {
            if (limiter.tryAcquire()) {
                ok++;
            }
        }
        return ok;
    }

    @Test
    void tokenBucketAllowsABurstUpToItsCapacity() {
        TokenBucket bucket = new TokenBucket(5, 1, clock);
        assertThat(allowed(bucket, 8)).isEqualTo(5);
        assertThat(bucket.tokens()).isZero();
    }

    @Test
    void tokenBucketRefillsWithTimeButNeverBeyondItsCapacity() {
        TokenBucket bucket = new TokenBucket(5, 2, clock);   // 2 tokens a second
        allowed(bucket, 5);
        clock.advance(Duration.ofMillis(500));
        assertThat(allowed(bucket, 3)).isEqualTo(1);          // half a second: one token
        clock.advance(Duration.ofMillis(250));
        assertThat(bucket.tryAcquire()).isFalse();            // half a token so far
        clock.advance(Duration.ofMinutes(10));
        assertThat(allowed(bucket, 10)).isEqualTo(5);         // capped at the capacity
    }

    @Test
    void leakyBucketMeterDecidesLikeATokenBucketWithTheSameNumbers() {
        TokenBucket tokens = new TokenBucket(4, 3, clock);
        LeakyBucket meter = new LeakyBucket(4, 3, clock);
        for (Trace.Request r : Trace.generate(9, new Trace.Settings("bursty", 300, 15, 7, 20, 400, 1000, 1))) {
            clock.setMillis(r.t());
            assertThat(meter.tryAcquire()).as("request %d", r.i()).isEqualTo(tokens.tryAcquire());
        }
        assertThat(meter.level()).isBetween(0.0, 4.0);
    }

    @Test
    void fixedWindowLetsTwiceTheLimitThroughAroundAnEdge() {
        FixedWindow window = new FixedWindow(10, 1000, clock);
        clock.setMillis(900);
        assertThat(allowed(window, 15)).isEqualTo(10);   // the end of window 0
        clock.setMillis(1000);
        assertThat(allowed(window, 15)).isEqualTo(10);   // window 1 starts empty: 20 within 100 ms
        clock.setMillis(1999);
        assertThat(window.tryAcquire()).isFalse();
    }

    @Test
    void slidingLogNeverAllowsMoreThanTheLimitInAnyWindow() {
        SlidingLog log = new SlidingLog(10, 1000, clock);
        clock.setMillis(900);
        assertThat(allowed(log, 15)).isEqualTo(10);
        clock.setMillis(1000);
        assertThat(allowed(log, 15)).isZero();
        clock.setMillis(1899);
        assertThat(log.tryAcquire()).isFalse();
        clock.setMillis(1900);                            // the 900 ms entries are exactly one window old now
        assertThat(allowed(log, 15)).isEqualTo(10);
        assertThat(log.logged()).isEqualTo(10);
    }

    @Test
    void slidingWindowCounterWeighsThePreviousWindowByOverlap() {
        SlidingWindowCounter counter = new SlidingWindowCounter(10, 1000, clock);
        clock.setMillis(500);
        assertThat(allowed(counter, 10)).isEqualTo(10);   // window 0 holds 10
        clock.setMillis(1300);                            // 30% into window 1: 10 × 0.7 = 7 still count
        assertThat(counter.estimate()).isEqualTo(7.0);
        assertThat(allowed(counter, 10)).isEqualTo(3);
        clock.setMillis(3100);                            // two windows later the old counts are gone
        assertThat(allowed(counter, 20)).isEqualTo(10);
    }

    @Test
    void slidingWindowCounterStaysCloseToTheExactLog() {
        List<Trace.Request> trace = Trace.generate(23, new Trace.Settings("bursty", 2000, 15, 25, 8, 1200, 1000, 1));
        SlidingLog exact = new SlidingLog(20, 1000, clock);
        SlidingWindowCounter approx = new SlidingWindowCounter(20, 1000, clock);
        int disagreements = 0;
        for (Trace.Request r : trace) {
            clock.setMillis(r.t());
            if (exact.tryAcquire() != approx.tryAcquire()) {
                disagreements++;
            }
        }
        assertThat(disagreements).isLessThan(trace.size() / 10);
    }

    @Test
    void everyLimiterChecksItsSettings() {
        assertThatThrownBy(() -> new TokenBucket(0, 1, clock)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new LeakyBucket(5, -1, clock)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new FixedWindow(0, 1000, clock)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SlidingLog(5, 0, clock)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SlidingWindowCounter(5, 0, clock)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new TokenBucket(5, 1, null)).isInstanceOf(NullPointerException.class);
    }

    @Test
    void tracesMatchTheJavaScriptWidget() {
        List<Long> edge = new ArrayList<>();
        Trace.generate(21, new Trace.Settings("edge", 20, 15, 16, 10, 1500, 1000, 1)).forEach(r -> edge.add(r.t()));
        assertThat(edge).containsExactly(924L, 932L, 944L, 958L, 964L, 971L, 986L, 990L, 1002L, 1018L, 1024L, 1035L, 1040L,
                1058L, 1066L, 1071L, 2923L, 2936L, 2943L, 2955L);
        List<String> bursty = new ArrayList<>();
        Trace.generate(1, new Trace.Settings("bursty", 20, 15, 16, 10, 1500, 1000, 3)).forEach(r -> bursty.add(r.t() + "/" + r.key()));
        assertThat(bursty).startsWith("13/key-1", "24/key-3", "44/key-1", "57/key-3").endsWith("2738/key-2", "2754/key-3", "2759/key-3", "2763/key-1");
    }
}

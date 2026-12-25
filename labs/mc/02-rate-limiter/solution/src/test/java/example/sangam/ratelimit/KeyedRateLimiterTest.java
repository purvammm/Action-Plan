package example.sangam.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class KeyedRateLimiterTest {
    private final ManualClock clock = new ManualClock(0);

    @Test
    void eachKeyHasItsOwnLimit() {
        KeyedRateLimiter limits = new KeyedRateLimiter(() -> new FixedWindow(2, 1000, clock), clock, Duration.ofMinutes(5));
        assertThat(limits.tryAcquire("key-kavya")).isTrue();
        assertThat(limits.tryAcquire("key-kavya")).isTrue();
        assertThat(limits.tryAcquire("key-kavya")).isFalse();
        assertThat(limits.tryAcquire("key-arjun")).isTrue();   // Arjun is not affected by Kavya's burst
        assertThat(limits.size()).isEqualTo(2);
    }

    @Test
    void idleLimitersAreEvictedAndStartFreshWhenTheKeyReturns() {
        KeyedRateLimiter limits = new KeyedRateLimiter(() -> new TokenBucket(1, 0, clock), clock, Duration.ofMinutes(10));
        assertThat(limits.tryAcquire("key-farhan")).isTrue();
        assertThat(limits.tryAcquire("key-farhan")).isFalse();   // no refill at all
        clock.advance(Duration.ofMinutes(5));
        assertThat(limits.tryAcquire("key-lena")).isTrue();
        assertThat(limits.evictIdle()).isZero();                 // Farhan was seen 5 minutes ago
        clock.advance(Duration.ofMinutes(6));
        assertThat(limits.evictIdle()).isEqualTo(1);             // 11 minutes idle: removed
        assertThat(limits.size()).isEqualTo(1);
        assertThat(limits.tryAcquire("key-farhan")).isTrue();    // a new, full bucket
    }

    @Test
    void checksItsArguments() {
        assertThatThrownBy(() -> new KeyedRateLimiter(() -> new SlidingLog(1, 1, clock), clock, Duration.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        KeyedRateLimiter limits = new KeyedRateLimiter(() -> new SlidingLog(1, 1, clock), clock, Duration.ofSeconds(1));
        assertThatThrownBy(() -> limits.tryAcquire(null)).isInstanceOf(NullPointerException.class);
    }
}

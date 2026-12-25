package example.sangam.ratelimit;

import java.time.Clock;
import java.util.Objects;

/**
 * Leaky bucket used as a meter: a level that drains at {@code leakPerSecond}; a request is allowed when it fits
 * (level + 1 ≤ capacity) and raises the level by one. As a meter it makes the same decisions as a token bucket
 * with the same numbers (the level is capacity minus the tokens). The queue form instead holds requests and
 * releases them at the leak rate, which smooths bursts at the cost of waiting.
 */
public final class LeakyBucket implements RateLimiter {
    private final double capacity;
    private final double leakPerSecond;
    private final Clock clock;
    private double level;
    private long lastMillis;

    public LeakyBucket(double capacity, double leakPerSecond, Clock clock) {
        if (capacity < 1 || leakPerSecond < 0) {
            throw new IllegalArgumentException("capacity must be at least 1 and the leak rate not negative");
        }
        this.capacity = capacity;
        this.leakPerSecond = leakPerSecond;
        this.clock = Objects.requireNonNull(clock, "clock");
        this.lastMillis = clock.millis();
    }

    @Override
    public synchronized boolean tryAcquire() {
        long now = clock.millis();
        level = Math.max(0, level - (now - lastMillis) * leakPerSecond / 1000.0);
        lastMillis = now;
        if (level + 1 <= capacity + TokenBucket.EPSILON) {
            level += 1;
            return true;
        }
        return false;
    }

    public synchronized double level() {
        return level;
    }
}

package example.sangam.ratelimit;

import java.time.Clock;
import java.util.Objects;

/**
 * Token bucket: holds up to {@code capacity} tokens and gains {@code refillPerSecond} tokens a second; each request
 * takes one. It allows bursts of up to capacity requests and an average of refillPerSecond. The bucket starts full.
 * Refilling happens lazily on each call from the time elapsed since the last one, so it needs no timer thread.
 */
public final class TokenBucket implements RateLimiter {
    /** Absorbs floating-point drift, so a token that is due exactly now counts (the JavaScript model does the same). */
    static final double EPSILON = 1e-9;
    private final double capacity;
    private final double refillPerSecond;
    private final Clock clock;
    private double tokens;
    private long lastMillis;

    public TokenBucket(double capacity, double refillPerSecond, Clock clock) {
        if (capacity < 1 || refillPerSecond < 0) {
            throw new IllegalArgumentException("capacity must be at least 1 and the refill rate not negative");
        }
        this.capacity = capacity;
        this.refillPerSecond = refillPerSecond;
        this.clock = Objects.requireNonNull(clock, "clock");
        this.tokens = capacity;
        this.lastMillis = clock.millis();
    }

    @Override
    public synchronized boolean tryAcquire() {
        long now = clock.millis();
        tokens = Math.min(capacity, tokens + (now - lastMillis) * refillPerSecond / 1000.0);
        lastMillis = now;
        if (tokens >= 1 - EPSILON) {
            tokens -= 1;
            return true;
        }
        return false;
    }

    /** Tokens left after the last call (without refilling). */
    public synchronized double tokens() {
        return tokens;
    }
}

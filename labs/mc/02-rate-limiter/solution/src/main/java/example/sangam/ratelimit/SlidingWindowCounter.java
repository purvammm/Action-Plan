package example.sangam.ratelimit;

import java.time.Clock;
import java.util.Objects;

/**
 * Sliding window counter: counts requests in the current fixed window and remembers the previous window's count.
 * The estimate for the last window's length is previous × (window − elapsed) / window + current, which assumes the
 * previous window's requests were spread evenly. Two counters per key, and close to the sliding log in practice.
 *
 * <p>The comparison estimate &lt; limit is done multiplied by the window length, in long integers:
 * previous × (window − elapsed) + current × window &lt; limit × window. That avoids rounding and gives exactly
 * the decisions of the course's JavaScript model.
 */
public final class SlidingWindowCounter implements RateLimiter {
    private final int limit;
    private final long windowMillis;
    private final Clock clock;
    private long windowStart;
    private long current;
    private long previous;

    public SlidingWindowCounter(int limit, long windowMillis, Clock clock) {
        if (limit < 1 || windowMillis < 1) {
            throw new IllegalArgumentException("limit and window must be at least 1");
        }
        this.limit = limit;
        this.windowMillis = windowMillis;
        this.clock = Objects.requireNonNull(clock, "clock");
        this.windowStart = Math.floorDiv(clock.millis(), windowMillis) * windowMillis;
    }

    @Override
    public synchronized boolean tryAcquire() {
        long now = clock.millis();
        long start = Math.floorDiv(now, windowMillis) * windowMillis;
        if (start != windowStart) {
            // The window right before this one keeps its count; an older one counts as zero.
            previous = start - windowStart == windowMillis ? current : 0;
            current = 0;
            windowStart = start;
        }
        long elapsed = now - start;
        long weighted = previous * (windowMillis - elapsed) + current * windowMillis;
        if (weighted < limit * windowMillis) {
            current++;
            return true;
        }
        return false;
    }

    /** The estimate of requests in the last window's length, as of now (without counting a request). */
    public synchronized double estimate() {
        long now = clock.millis();
        long start = Math.floorDiv(now, windowMillis) * windowMillis;
        long prev = previous;
        long cur = current;
        if (start != windowStart) {
            prev = start - windowStart == windowMillis ? current : 0;
            cur = 0;
        }
        return (prev * (windowMillis - (now - start)) + cur * windowMillis) / (double) windowMillis;
    }
}

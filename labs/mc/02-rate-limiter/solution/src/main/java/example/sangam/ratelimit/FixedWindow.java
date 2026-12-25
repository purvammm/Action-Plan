package example.sangam.ratelimit;

import java.time.Clock;
import java.util.Objects;

/**
 * Fixed window counter: at most {@code limit} requests in each window [k × window, (k + 1) × window). Cheap (one
 * counter), but a client can send limit requests at the end of one window and limit more at the start of the
 * next: up to twice the limit within one window's length around the edge.
 */
public final class FixedWindow implements RateLimiter {
    private final int limit;
    private final long windowMillis;
    private final Clock clock;
    private long windowStart;
    private int count;

    public FixedWindow(int limit, long windowMillis, Clock clock) {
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
        long start = Math.floorDiv(clock.millis(), windowMillis) * windowMillis;
        if (start != windowStart) {
            windowStart = start;
            count = 0;
        }
        if (count < limit) {
            count++;
            return true;
        }
        return false;
    }
}

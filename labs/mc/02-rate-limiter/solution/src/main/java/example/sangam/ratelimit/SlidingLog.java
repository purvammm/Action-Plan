package example.sangam.ratelimit;

import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Objects;

/**
 * Sliding log: remembers the time of every allowed request in the last window (now − window, now] and allows a
 * request while there are fewer than {@code limit}. Exact, but it stores up to limit timestamps per key
 * (8 bytes each), which is why large limits use the sliding window counter instead.
 */
public final class SlidingLog implements RateLimiter {
    private final int limit;
    private final long windowMillis;
    private final Clock clock;
    private final ArrayDeque<Long> log = new ArrayDeque<>();

    public SlidingLog(int limit, long windowMillis, Clock clock) {
        if (limit < 1 || windowMillis < 1) {
            throw new IllegalArgumentException("limit and window must be at least 1");
        }
        this.limit = limit;
        this.windowMillis = windowMillis;
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    @Override
    public synchronized boolean tryAcquire() {
        long now = clock.millis();
        while (!log.isEmpty() && log.peekFirst() <= now - windowMillis) {
            log.pollFirst();
        }
        if (log.size() < limit) {
            log.addLast(now);
            return true;
        }
        return false;
    }

    /** Timestamps held now: the memory this key costs is about 8 bytes each. */
    public synchronized int logged() {
        return log.size();
    }
}

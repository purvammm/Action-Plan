package example.sangam.ratelimit;

import java.time.Clock;
import java.time.Duration;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * One limiter per key (API key, user id or IP address) in a {@link ConcurrentHashMap}, created on first use.
 * {@link #evictIdle()} removes limiters that have not been used for {@code idleAfter}, so memory follows the
 * active keys rather than every key ever seen; call it from a scheduled task. A limiter that is evicted and then
 * recreated starts fresh (a full bucket), which is acceptable after a long idle period.
 */
public final class KeyedRateLimiter {
    private static final class Entry {
        final RateLimiter limiter;
        long lastUsed;

        Entry(RateLimiter limiter, long lastUsed) {
            this.limiter = limiter;
            this.lastUsed = lastUsed;
        }
    }

    private final ConcurrentHashMap<String, Entry> limiters = new ConcurrentHashMap<>();
    private final Supplier<? extends RateLimiter> factory;
    private final Clock clock;
    private final long idleMillis;

    /** @param factory makes a new limiter for a key, for example {@code () -> new TokenBucket(10, 5, clock)} */
    public KeyedRateLimiter(Supplier<? extends RateLimiter> factory, Clock clock, Duration idleAfter) {
        this.factory = Objects.requireNonNull(factory, "factory");
        this.clock = Objects.requireNonNull(clock, "clock");
        this.idleMillis = idleAfter.toMillis();
        if (idleMillis < 1) {
            throw new IllegalArgumentException("idleAfter must be at least 1 ms");
        }
    }

    public boolean tryAcquire(String key) {
        long now = clock.millis();
        // compute() runs atomically per key, so marking the entry as used cannot interleave with evictIdle().
        Entry e = limiters.compute(Objects.requireNonNull(key, "key"), (k, old) -> {
            Entry entry = old != null ? old : new Entry(factory.get(), now);
            entry.lastUsed = now;
            return entry;
        });
        return e.limiter.tryAcquire();
    }

    /** Removes the limiters not used for idleAfter; returns how many it removed. */
    public int evictIdle() {
        long now = clock.millis();
        int removed = 0;
        for (String key : limiters.keySet()) {
            boolean[] gone = {false};
            limiters.computeIfPresent(key, (k, e) -> {
                gone[0] = now - e.lastUsed >= idleMillis;
                return gone[0] ? null : e;
            });
            if (gone[0]) {
                removed++;
            }
        }
        return removed;
    }

    /** Keys with a limiter right now. */
    public int size() {
        return limiters.size();
    }
}

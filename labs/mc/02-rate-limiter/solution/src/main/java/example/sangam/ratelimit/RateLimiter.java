package example.sangam.ratelimit;

/**
 * Decides whether one more request may go ahead now. Implementations read the time from an injected
 * {@link java.time.Clock}, never from {@code System.currentTimeMillis()}, so tests can control it.
 * Every implementation here is thread-safe. A rejected request does not count against the limit.
 */
public interface RateLimiter {

    /** True if the request is allowed (and counted), false if it should be rejected (HTTP 429). */
    boolean tryAcquire();
}

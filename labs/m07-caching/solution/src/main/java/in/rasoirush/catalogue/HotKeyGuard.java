package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.jspecify.annotations.Nullable;

import org.springframework.cache.Cache;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/**
 * Request coalescing per key, across pods (lesson 7.3): on a miss, one caller takes a short
 * SET ... NX PX lock and loads; every other caller polls the cache and reads the value the moment
 * it lands. @Cacheable(sync = true) does not do this on Redis: its default cache writer does not lock.
 */
@Component
class HotKeyGuard {

    static final Duration LEASE = Duration.ofSeconds(2);
    private static final long POLL_MILLIS = 20;

    /** Delete the lock only if we still own it; a plain DEL could remove the next holder's lock. */
    private static final RedisScript<Long> RELEASE = RedisScript.of(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class);

    private final StringRedisTemplate redis;

    HotKeyGuard(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** The cached value (null for a cached "not found"), or the loader's, put into the cache. */
    @SuppressWarnings("unchecked")
    <T> @Nullable T get(Cache cache, String key, Supplier<@Nullable T> loader) {
        String lock = "lock:" + cache.getName() + "::" + key;
        long giveUpAt = System.nanoTime() + 2 * LEASE.toNanos();
        while (true) {
            Cache.ValueWrapper cached = cache.get(key);
            if (cached != null) {
                return (T) cached.get();
            }
            String token = UUID.randomUUID().toString();
            if (Boolean.TRUE.equals(this.redis.opsForValue().setIfAbsent(lock, token, LEASE))) {
                try {
                    Cache.ValueWrapper again = cache.get(key);   // a holder may have finished in the meantime
                    if (again != null) {
                        return (T) again.get();
                    }
                    T value = loader.get();
                    cache.put(key, value);   // lands before the lock goes, so the waiters find it
                    return value;
                }
                finally {
                    this.redis.execute(RELEASE, List.of(lock), token);
                }
            }
            if (System.nanoTime() > giveUpAt) {
                return loader.get();   // the holder died or stalls: answer from the database
            }
            sleep();
        }
    }

    private static void sleep() {
        try {
            Thread.sleep(POLL_MILLIS);
        }
        catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while waiting for a cache load", e);
        }
    }
}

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
        Cache.ValueWrapper cached = cache.get(key);
        if (cached != null) {
            return (T) cached.get();
        }
        // STEP 4: a hundred readers who miss at the same moment all get here, and every one of them
        // loads the page from PostgreSQL. Let one load and the others wait: take the lock
        // "lock:" + cache.getName() + "::" + key with SET NX PX (setIfAbsent with a UUID token and
        // LEASE), check the cache again, load, put, and release with RELEASE in a finally block.
        // A reader that does not get the lock polls the cache every POLL_MILLIS (sleep()), and after
        // 2 * LEASE loads by itself, in case the holder died.
        T value = loader.get();
        cache.put(key, value);
        return value;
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

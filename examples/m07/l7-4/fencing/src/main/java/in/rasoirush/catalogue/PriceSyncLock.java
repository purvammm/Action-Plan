package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/** A lease lock in Redis: SET NX PX with an owner token, plus a fencing token from INCR. */
@Component
class PriceSyncLock {

    private static final RedisScript<Long> RELEASE = RedisScript.of(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class);

    record Lease(String key, String owner, long fencingToken) {}

    private final StringRedisTemplate redis;

    PriceSyncLock(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Tries every 50 ms until the lock is free; the lease ends by itself after leaseTime. */
    Lease acquire(String sku, String worker, Duration leaseTime) throws InterruptedException {
        String key = "lock:price-sync:" + sku;
        String owner = worker + ":" + UUID.randomUUID();
        while (!Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(key, owner, leaseTime))) {
            Thread.sleep(50);
        }
        long token = redis.opsForValue().increment("fence:price-sync:" + sku);
        return new Lease(key, owner, token);
    }

    /** Deletes the key only if this owner still holds it; returns false if the lease had already passed on. */
    boolean release(Lease lease) {
        return Long.valueOf(1).equals(redis.execute(RELEASE, List.of(lease.key()), lease.owner()));
    }

    void reset(String sku) {
        redis.delete(List.of("lock:price-sync:" + sku, "fence:price-sync:" + sku));
    }
}

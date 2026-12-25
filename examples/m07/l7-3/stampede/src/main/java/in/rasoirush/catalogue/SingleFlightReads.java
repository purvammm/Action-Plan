package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.cache.Cache;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

/** Per-key request coalescing across instances: one caller loads, the others wait for its value. */
@Component
class SingleFlightReads {

    /** Delete the lock only if we still own it (Valkey 9 also has DELIFEQ, Redis 8.4 DELEX ... IFEQ). */
    private static final RedisScript<Long> RELEASE = RedisScript.of(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class);

    private final Cache cache;
    private final StringRedisTemplate redis;
    private final ProductRepository repository;

    SingleFlightReads(@Qualifier("immediateCacheManager") RedisCacheManager immediateWrites, StringRedisTemplate redis,
            ProductRepository repository) {
        this.cache = immediateWrites.getCache("single-flight");
        this.redis = redis;
        this.repository = repository;
    }

    Product read(String sku) throws InterruptedException {
        while (true) {
            Product cached = cache.get(sku, Product.class);
            if (cached != null) {
                return cached;
            }
            String lock = "lock:products:" + sku;
            String token = UUID.randomUUID().toString();
            if (Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(lock, token, Duration.ofSeconds(2)))) {
                try {
                    Product again = cache.get(sku, Product.class); // another leader may have finished just now
                    if (again != null) {
                        return again;
                    }
                    Product loaded = repository.load(sku);
                    cache.put(sku, loaded);
                    return loaded;
                } finally {
                    redis.execute(RELEASE, List.of(lock), token);
                }
            }
            Thread.sleep(20); // not the leader: poll for the value
        }
    }
}

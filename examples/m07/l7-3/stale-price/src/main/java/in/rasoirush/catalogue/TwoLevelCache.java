package in.rasoirush.catalogue;

import java.util.concurrent.Callable;
import org.jspecify.annotations.Nullable;
import org.springframework.cache.Cache;
import org.springframework.data.redis.core.StringRedisTemplate;

/** L1: this pod's Caffeine cache. L2: Redis, shared by every pod. */
class TwoLevelCache implements Cache {

    static final String CHANNEL = "catalogue:cache-invalidations";

    private final Cache local;
    private final Cache shared;
    private final StringRedisTemplate redis;
    private final String pod;
    private final boolean broadcast;

    TwoLevelCache(Cache local, Cache shared, StringRedisTemplate redis, String pod, boolean broadcast) {
        this.local = local;
        this.shared = shared;
        this.redis = redis;
        this.pod = pod;
        this.broadcast = broadcast;
    }

    @Override
    public String getName() {
        return shared.getName();
    }

    @Override
    public Object getNativeCache() {
        return this;
    }

    @Override
    public @Nullable ValueWrapper get(Object key) {
        ValueWrapper hit = local.get(key);
        if (hit != null) {
            Source.set("L1, this pod's Caffeine");
            return hit;
        }
        hit = shared.get(key);
        if (hit != null) {
            Source.set("L2, Redis");
            local.put(key, hit.get());
        }
        return hit;
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> @Nullable T get(Object key, @Nullable Class<T> type) {
        ValueWrapper hit = get(key);
        return hit == null ? null : (T) hit.get();
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> T get(Object key, Callable<T> valueLoader) {
        ValueWrapper hit = get(key);
        if (hit != null) {
            return (T) hit.get();
        }
        try {
            T loaded = valueLoader.call();
            put(key, loaded);
            return loaded;
        } catch (Exception e) {
            throw new ValueRetrievalException(key, valueLoader, e);
        }
    }

    @Override
    public void put(Object key, @Nullable Object value) {
        shared.put(key, value);
        local.put(key, value);
    }

    @Override
    public void evict(Object key) {
        shared.evictIfPresent(key);   // waits for Redis, unlike evict(), so no pod can refill L1 from the old entry
        local.evict(key);
        if (broadcast) {
            redis.convertAndSend(CHANNEL, pod + "|" + getName() + "|" + key);
        }
    }

    @Override
    public void clear() {
        shared.invalidate();
        local.clear();
        if (broadcast) {
            redis.convertAndSend(CHANNEL, pod + "|" + getName() + "|*");
        }
    }

    /** Called when another pod has changed an entry. */
    void evictLocal(String key) {
        if ("*".equals(key)) {
            local.clear();
        } else {
            local.evict(key);
        }
    }
}

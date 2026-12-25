package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Cache-aside by hand, so a pause can be placed between "read the database" and "fill the cache". */
@Component
class CacheAsideRace {

    static final String KEY = "products::RR-SKU-0042";

    /** Store the entry only if the cache holds no entry or an older version of it. */
    static final RedisScript<Long> PUT_IF_NEWER = RedisScript.of("""
            local current = redis.call('HGET', KEYS[1], 'version')
            if current and tonumber(current) >= tonumber(ARGV[1]) then
              return 0
            end
            redis.call('HSET', KEYS[1], 'version', ARGV[1], 'value', ARGV[2])
            redis.call('EXPIRE', KEYS[1], ARGV[3])
            return 1
            """, Long.class);

    private final ProductRepository repository;
    private final StringRedisTemplate redis;
    private final JsonMapper json;

    CacheAsideRace(ProductRepository repository, StringRedisTemplate redis, JsonMapper json) {
        this.repository = repository;
        this.redis = redis;
        this.json = json;
    }

    void run(boolean versioned) throws InterruptedException {
        repository.reset();
        redis.delete(KEY);
        CountDownLatch readerHasRow = new CountDownLatch(1);
        CountDownLatch writerFinished = new CountDownLatch(1);

        Thread reader = Thread.ofVirtual().start(() -> {
            if (redis.opsForHash().get(KEY, "value") == null) {
                Product row = repository.find("RR-SKU-0042");
                System.out.println("reader: cache miss, PostgreSQL returned " + describe(row));
                readerHasRow.countDown();
                await(writerFinished); // a GC pause, a slow hop or a retry: the reader is late
                boolean stored = versioned ? putIfNewer(row) : put(row);
                System.out.println("reader: late put of " + describe(row) + ": "
                        + (stored ? "stored" : "rejected, the cache already holds a newer version"));
            }
        });

        await(readerHasRow);
        Product updated = repository.updatePrice("RR-SKU-0042", new BigDecimal("25.00"));
        if (versioned) {
            putIfNewer(updated);
            System.out.println("writer: committed " + describe(updated) + ", wrote it to the cache with its version");
        } else {
            redis.delete(KEY);
            System.out.println("writer: committed " + describe(updated) + ", deleted " + KEY);
        }
        writerFinished.countDown();
        reader.join();

        Map<Object, Object> entry = redis.opsForHash().entries(KEY);
        Product cached = json.readValue((String) entry.get("value"), Product.class);
        System.out.println("result: cache " + describe(cached) + " for another " + redis.getExpire(KEY)
                + " s, database " + describe(repository.find("RR-SKU-0042")));
    }

    private boolean put(Product row) {
        redis.opsForHash().putAll(KEY, Map.of("version", String.valueOf(row.version()), "value", json.writeValueAsString(row)));
        redis.expire(KEY, java.time.Duration.ofMinutes(10));
        return true;
    }

    private boolean putIfNewer(Product row) {
        Long stored = redis.execute(PUT_IF_NEWER, List.of(KEY), String.valueOf(row.version()),
                json.writeValueAsString(row), "600");
        return stored != null && stored == 1L;
    }

    private static String describe(Product p) {
        return p.price() + " (version " + p.version() + ")";
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}

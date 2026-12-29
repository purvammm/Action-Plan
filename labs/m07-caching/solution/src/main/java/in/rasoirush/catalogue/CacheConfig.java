package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;

import org.jspecify.annotations.Nullable;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.BatchStrategies;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

/** Spring's cache abstraction on Redis or Valkey (lessons 7.1 and 7.2). */
@Configuration(proxyBeanMethods = false)
@EnableCaching
class CacheConfig {

    static final String PAGES = "product-pages";

    @Bean
    RedisCacheManagerBuilderCustomizer productPageCache(RedisConnectionFactory connections, JsonMapper json) {
        return (builder) -> builder
                .cacheWriter(RedisCacheWriter.create(connections, (writer) -> writer
                        // put() and evict() return only once Redis has applied them (Lettuce writes
                        // asynchronously by default), so the next read, on any pod, sees the change.
                        .immediateWrites()
                        // Clearing a cache walks its keys with SCAN; the default, KEYS, blocks Redis (lesson 7.2).
                        .batchStrategy(BatchStrategies.scan(1000))))
                // An eviction inside a transaction waits for the commit (lesson 7.3).
                .transactionAware()
                .withCacheConfiguration(PAGES, pages(builder.cacheDefaults(), json));
    }

    /** JSON of one fixed type, no @class in the value, and a TTL per entry. */
    static RedisCacheConfiguration pages(RedisCacheConfiguration defaults, JsonMapper json) {
        return defaults
                .serializeValuesWith(SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(json, ProductPage.class)))
                .entryTtl(new PageTtl());
    }

    /**
     * Ten minutes plus 0 to 120 s of jitter for a page, so pages cached together do not expire
     * together; 30 s for a cached "not found", so a new product appears quickly (lesson 7.3).
     */
    record PageTtl() implements RedisCacheWriter.TtlFunction {

        @Override
        public Duration getTimeToLive(Object key, @Nullable Object value) {
            if (value == null) {
                return Duration.ofSeconds(30);
            }
            return Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextLong(121));
        }
    }
}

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
                // STEP 3: an eviction inside a transaction must wait for the commit (lesson 7.3).
                .withCacheConfiguration(PAGES, pages(builder.cacheDefaults(), json));
    }

    /** The settings of the product-pages cache. */
    static RedisCacheConfiguration pages(RedisCacheConfiguration defaults, JsonMapper json) {
        // STEP 2: Boot's defaults store values with JDK serialisation, which a record that is not
        // Serializable cannot pass, and keep them forever. Store pages as JSON of the one type
        // ProductPage, without @class (JacksonJsonRedisSerializer), with the TTL of PageTtl (lesson 7.2).
        return defaults;
    }

    /**
     * Ten minutes plus 0 to 120 s of jitter for a page, so pages cached together do not expire
     * together; 30 s for a cached "not found", so a new product appears quickly (lesson 7.3).
     */
    record PageTtl() implements RedisCacheWriter.TtlFunction {

        @Override
        public Duration getTimeToLive(Object key, @Nullable Object value) {
            // STEP 2: add 0 to 120 s of jitter to the ten minutes, and give a cached "not found"
            // (value is null) 30 s.
            return Duration.ofMinutes(10);
        }
    }
}

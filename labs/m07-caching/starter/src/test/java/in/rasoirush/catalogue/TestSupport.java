package in.rasoirush.catalogue;

import java.time.Duration;

import tools.jackson.databind.json.JsonMapper;

import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;
import org.springframework.jdbc.core.simple.JdbcClient;

/** The counting query, the sync = true control of the stampede test, and a reset for every test. */
@TestConfiguration(proxyBeanMethods = false)
class TestSupport {

    @Bean
    @Primary
    CountingPageQuery countingPageQuery(JdbcClient jdbc) {
        return new CountingPageQuery(jdbc);
    }

    /** The tempting alternative of lesson 7.3: @Cacheable(sync = true), with its own cache. */
    static class SyncAnnotatedPages {

        private final ProductPageQuery query;

        SyncAnnotatedPages(ProductPageQuery query) {
            this.query = query;
        }

        @Cacheable(cacheNames = "product-pages-sync", key = "#sku", sync = true)
        public ProductPage page(String sku) {
            return this.query.load(sku).orElse(null);
        }
    }

    @Bean
    SyncAnnotatedPages syncAnnotatedPages(CountingPageQuery query) {
        return new SyncAnnotatedPages(query);
    }

    /** Its own JSON settings, so the control works whatever state CacheConfig is in. */
    @Bean
    RedisCacheManagerBuilderCustomizer syncControlCache(JsonMapper json) {
        return (builder) -> builder.withCacheConfiguration("product-pages-sync", builder.cacheDefaults()
                .serializeValuesWith(SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(json, ProductPage.class)))
                .entryTtl(Duration.ofMinutes(10)));
    }

    /** Back to the launch catalogue: the two products the tests change, no adjustments, empty Redis. */
    static void reset(JdbcClient jdbc, StringRedisTemplate redis, CountingPageQuery query) {
        jdbc.sql("delete from price_adjustment").update();
        jdbc.sql("update product set name = 'Toned milk 500 ml', category = 'dairy', price = 30.00, version = 1 where sku = 'RR-SKU-0042'").update();
        jdbc.sql("update product set name = 'Curd 400 g', category = 'dairy', price = 45.00, version = 1 where sku = 'RR-SKU-0311'").update();
        redis.execute((RedisCallback<Object>) (connection) -> {
            connection.serverCommands().flushDb();
            return null;
        });
        query.reset();
    }
}

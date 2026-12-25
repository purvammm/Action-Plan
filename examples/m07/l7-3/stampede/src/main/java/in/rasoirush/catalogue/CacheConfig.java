package in.rasoirush.catalogue;

import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.util.Random;
import org.jspecify.annotations.Nullable;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

@Configuration(proxyBeanMethods = false)
@EnableCaching
class CacheConfig {

    static RedisCacheConfiguration products(Duration ttl) {
        return RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeValuesWith(SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(Product.class)));
    }

    /** What Boot would build: the default, non-locking cache writer. */
    @Bean
    @Primary
    RedisCacheManager redisCacheManager(RedisConnectionFactory connectionFactory) {
        return RedisCacheManager.builder(connectionFactory).cacheDefaults(products(Duration.ofMinutes(10))).build();
    }

    /** Opt-in locking writer: one lock key per cache name, shared by every instance. */
    @Bean
    RedisCacheManager lockingCacheManager(RedisConnectionFactory connectionFactory) {
        return RedisCacheManager.builder(RedisCacheWriter.lockingRedisCacheWriter(connectionFactory))
                .cacheDefaults(products(Duration.ofMinutes(10))).build();
    }

    @Bean
    CaffeineCacheManager caffeineCacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        manager.setCaffeine(Caffeine.newBuilder().maximumSize(10_000).expireAfterWrite(Duration.ofMinutes(10)));
        return manager;
    }

    /** Caches whose writes complete before put() returns: the single-flight cache and the TTL comparison. */
    @Bean
    RedisCacheManager immediateCacheManager(RedisConnectionFactory connectionFactory) {
        RedisCacheWriter writer = RedisCacheWriter.create(connectionFactory, config -> config.immediateWrites());
        return RedisCacheManager.builder(writer)
                .withCacheConfiguration("single-flight", products(Duration.ofMinutes(10)))
                .withCacheConfiguration("fixed-ttl", products(Duration.ofMinutes(10)))
                .withCacheConfiguration("jittered-ttl", products(Duration.ofMinutes(10))
                        .entryTtl(new JitteredTtl(Duration.ofMinutes(10), Duration.ofMinutes(2))))
                .build();
    }

    /** 10 minutes plus 0 to 120 seconds. Seeded so the recorded run repeats; use ThreadLocalRandom in a service. */
    record JitteredTtl(Duration base, Duration spread, Random random) implements RedisCacheWriter.TtlFunction {
        JitteredTtl(Duration base, Duration spread) {
            this(base, spread, new Random(42));
        }

        @Override
        public Duration getTimeToLive(Object key, @Nullable Object value) {
            return base.plusSeconds(random.nextLong(spread.toSeconds() + 1));
        }
    }
}

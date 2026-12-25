package in.rasoirush.catalogue;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.cache.support.NullValue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheWriter.TtlFunction;
import org.springframework.data.redis.serializer.GenericJacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;
import tools.jackson.databind.jsontype.BasicPolymorphicTypeValidator;

@Configuration(proxyBeanMethods = false)
@Profile("json")
class JsonCacheConfig {

    @Bean
    RedisCacheManagerBuilderCustomizer catalogueCaches() {
        GenericJacksonJsonRedisSerializer json = GenericJacksonJsonRedisSerializer.builder()
                .enableSpringCacheNullValueSupport()
                .enableDefaultTyping(BasicPolymorphicTypeValidator.builder()
                        .allowIfSubType("in.rasoirush.")      // only our own types may be named in @class
                        .allowIfSubType("java.math.")
                        .allowIfSubType(NullValue.class)
                        .build())
                .build();
        return builder -> {
            // Start from Boot's defaults (spring.cache.redis.*) and change only the value serialiser.
            RedisCacheConfiguration defaults = builder.cacheDefaults().serializeValuesWith(SerializationPair.fromSerializer(json));
            builder.cacheDefaults(defaults)
                    .withCacheConfiguration("products", defaults.entryTtl(new NotFoundTtl(Duration.ofMinutes(10), Duration.ofSeconds(30))))
                    .withCacheConfiguration("stock", defaults.entryTtl(Duration.ofSeconds(15)));
        };
    }

    /** Products live 10 minutes; a cached "not found" lives 30 seconds. */
    record NotFoundTtl(Duration found, Duration notFound) implements TtlFunction {
        @Override
        public Duration getTimeToLive(Object key, @Nullable Object value) {
            return value == null ? notFound : found;
        }
    }
}

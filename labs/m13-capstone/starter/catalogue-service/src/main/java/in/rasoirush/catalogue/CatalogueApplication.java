package in.rasoirush.catalogue;

import java.time.Duration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

@SpringBootApplication
@EnableCaching
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }

    // Products as JSON in Valkey (readable with valkey-cli, no Java serialisation), ten minutes each.
    // Start from Boot's defaults, so spring.cache.redis.key-prefix still applies: the tests use their
    // own prefix, and a price they change never reaches the platform's cache.
    @Bean
    RedisCacheManagerBuilderCustomizer productCache() {
        var json = SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(Products.Product.class));
        return builder -> builder.withCacheConfiguration("products",
                builder.cacheDefaults().entryTtl(Duration.ofMinutes(10)).serializeValuesWith(json));
    }
}

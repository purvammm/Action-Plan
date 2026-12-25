package in.rasoirush.catalogue;

import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.cache.transaction.TransactionAwareCacheDecorator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

@Configuration(proxyBeanMethods = false)
@EnableCaching
class TwoLevelCacheConfig {

    @Bean
    TwoLevelCache productsCache(RedisConnectionFactory connectionFactory, StringRedisTemplate redis,
            @Value("${rr.pod}") String pod, @Value("${rr.cache.broadcast}") boolean broadcast) {
        RedisCacheManager l2 = RedisCacheManager.builder(RedisCacheWriter.create(connectionFactory, c -> c.immediateWrites()))
                .cacheDefaults(RedisCacheConfiguration.defaultCacheConfig()
                        .entryTtl(Duration.ofMinutes(10))
                        .disableCachingNullValues()
                        .serializeValuesWith(SerializationPair.fromSerializer(new JacksonJsonRedisSerializer<>(Product.class))))
                .build();
        CaffeineCache l1 = new CaffeineCache("products",
                Caffeine.newBuilder().maximumSize(10_000).expireAfterWrite(Duration.ofSeconds(60)).build());
        return new TwoLevelCache(l1, l2.getCache("products"), redis, pod, broadcast);
    }

    /** Puts and evictions inside a transaction wait for the commit, whatever the order of the advisors. */
    @Bean
    CacheManager cacheManager(TwoLevelCache productsCache) {
        SimpleCacheManager manager = new SimpleCacheManager();
        manager.setCaches(List.of(new TransactionAwareCacheDecorator(productsCache)));
        return manager;
    }

    /** The last invalidation this pod applied, and a latch the demo waits on. */
    record Invalidations(AtomicReference<String> last, CountDownLatch applied) {}

    @Bean
    Invalidations invalidationsSeen() {
        return new Invalidations(new AtomicReference<>(), new CountDownLatch(1));
    }

    @Bean
    RedisMessageListenerContainer invalidationListener(RedisConnectionFactory connectionFactory, TwoLevelCache productsCache,
            Invalidations seen, @Value("${rr.pod}") String pod) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener((message, pattern) -> {
            String[] parts = new String(message.getBody()).split("\\|", 3);   // pod | cache | key
            if (!parts[0].equals(pod)) {                                      // our own eviction is already done
                productsCache.evictLocal(parts[2]);
                seen.last().set(pod + ": message from " + parts[0] + " on " + new String(message.getChannel()) + ": evicted " + parts[1]
                        + "::" + parts[2] + " from L1");
                seen.applied().countDown();
            }
        }, new ChannelTopic(TwoLevelCache.CHANNEL));
        return container;
    }
}

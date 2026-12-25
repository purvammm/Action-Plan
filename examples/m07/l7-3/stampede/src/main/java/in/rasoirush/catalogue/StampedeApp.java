package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.Cache;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;

@SpringBootApplication
public class StampedeApp {

    public static void main(String[] args) {
        SpringApplication.run(StampedeApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(ProductReads reads, SingleFlightReads singleFlight, ProductRepository repository,
            @Qualifier("immediateCacheManager") RedisCacheManager immediateCaches, StringRedisTemplate redis) {
        return args -> {
            System.out.println("== 100 concurrent requests for RR-SKU-0042 on a cold cache");
            stampede("@Cacheable, Redis", reads::plain, repository);
            stampede("@Cacheable(sync = true), Redis", reads::syncRedis, repository);
            stampede("@Cacheable(sync = true), Redis locking writer", reads::syncLockingRedis, repository);
            stampede("@Cacheable(sync = true), Caffeine", reads::syncCaffeine, repository);
            stampede("per-key lock, SET NX PX, Redis", sku -> {
                try {
                    return singleFlight.read(sku);
                } catch (InterruptedException e) {
                    throw new IllegalStateException(e);
                }
            }, repository);
            System.out.println("== 200 products cached in the same moment (after a deploy or a flush)");
            expirySpread("fixed-ttl", immediateCaches.getCache("fixed-ttl"), redis);
            expirySpread("jittered-ttl", immediateCaches.getCache("jittered-ttl"), redis);
        };
    }

    static void stampede(String label, Function<String, Product> read, ProductRepository repository) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);
        Set<BigDecimal> prices = ConcurrentHashMap.newKeySet();
        long start;
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 100; i++) {
                executor.submit(() -> {
                    gate.await();
                    prices.add(read.apply("RR-SKU-0042").price());
                    return null;
                });
            }
            start = System.nanoTime();
            gate.countDown();
        }
        double seconds = (System.nanoTime() - start) / 1e9;
        System.out.printf("%-46s database loads: %3d   prices seen: %s   %.1f s%n",
                label, repository.loadsAndReset(), prices, seconds);
    }

    static void expirySpread(String name, Cache cache, StringRedisTemplate redis) {
        for (int i = 0; i < 200; i++) {
            String sku = "RR-SKU-%04d".formatted(1000 + i);
            cache.put(sku, new Product(sku, "Catalogue item " + i, new BigDecimal("30.00")));
        }
        Map<Long, Integer> perSecond = new TreeMap<>();
        for (int i = 0; i < 200; i++) {
            long ttlMillis = redis.getExpire(name + "::RR-SKU-%04d".formatted(1000 + i), TimeUnit.MILLISECONDS);
            perSecond.merge(Math.round(ttlMillis / 1000.0), 1, Integer::sum);
        }
        long first = perSecond.keySet().stream().findFirst().orElseThrow();
        long last = perSecond.keySet().stream().reduce((a, b) -> b).orElseThrow();
        int busiest = perSecond.values().stream().mapToInt(Integer::intValue).max().orElseThrow();
        System.out.printf("%-13s TTLs %d s to %d s   distinct expiry seconds: %3d   most keys expiring in one second: %3d%n",
                name, first, last, perSecond.size(), busiest);
    }
}

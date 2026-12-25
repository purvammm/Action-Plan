package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.concurrent.TimeUnit;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.data.redis.core.StringRedisTemplate;

@SpringBootApplication
public class StalePriceApp {

    public static void main(String[] args) throws Exception {
        switch (args[0]) {
            case "race" -> race();
            case "two-level" -> {
                twoLevel(false);
                twoLevel(true);
            }
            default -> throw new IllegalArgumentException(args[0]);
        }
    }

    static void race() throws Exception {
        try (ConfigurableApplicationContext pod = start("pod-a", false)) {
            CacheAsideRace race = pod.getBean(CacheAsideRace.class);
            System.out.println("== cache-aside: the writer deletes the key, a slow reader fills it afterwards");
            race.run(false);
            System.out.println("== versioned entries: the writer stores version 2, a put succeeds only if newer");
            race.run(true);
        }
    }

    static void twoLevel(boolean broadcast) throws Exception {
        System.out.println("== two pods, Caffeine L1 (60 s) over Redis L2 (10 min), invalidation messages "
                + (broadcast ? "ON" : "OFF"));
        try (ConfigurableApplicationContext a = start("pod-a", broadcast);
                ConfigurableApplicationContext b = start("pod-b", broadcast)) {
            a.getBean(ProductRepository.class).reset();
            a.getBean(StringRedisTemplate.class).delete("products::RR-SKU-0042");
            ProductService podA = a.getBean(ProductService.class);
            ProductService podB = b.getBean(ProductService.class);
            show("pod-a", podA);
            show("pod-b", podB);
            podA.changePrice("RR-SKU-0042", new BigDecimal("25.00"));
            System.out.println("pod-a: price changed to 25.00, evicted from Redis and from pod-a's L1");
            if (broadcast) {
                TwoLevelCacheConfig.Invalidations seen = b.getBean(TwoLevelCacheConfig.Invalidations.class);
                seen.applied().await(5, TimeUnit.SECONDS);
                System.out.println(seen.last().get());
            }
            show("pod-a", podA);
            show("pod-b", podB);
        }
    }

    static void show(String pod, ProductService service) {
        Source.set(null);
        Product p = service.find("RR-SKU-0042");
        System.out.println(pod + ": GET RR-SKU-0042 -> " + p.price() + " from " + Source.last());
    }

    static ConfigurableApplicationContext start(String pod, boolean broadcast) {
        return new SpringApplicationBuilder(StalePriceApp.class)
                .properties("rr.pod=" + pod, "rr.cache.broadcast=" + broadcast)
                .run();
    }
}

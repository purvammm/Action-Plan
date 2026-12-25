package in.rasoirush.catalogue;

import java.util.List;
import java.util.concurrent.Executors;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.types.RedisClientInfo;

@SpringBootApplication
@EnableCaching
public class CatalogueApp {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(ProductCatalogue catalogue, CacheManager cacheManager, LettuceConnectionFactory lettuce,
            StringRedisTemplate redis) {
        return args -> {
            System.out.println(">> " + cacheManager.getClass().getSimpleName() + " on Lettuce, command timeout "
                    + lettuce.getClientConfiguration().getCommandTimeout()
                    + ", client name " + lettuce.getClientConfiguration().getClientName().orElse("none"));
            try {
                for (String sku : new String[] {"RR-SKU-0042", "RR-SKU-0042", "RR-SKU-9999", "RR-SKU-9999"}) {
                    String shown = catalogue.product(sku).map(p -> p.name() + " " + p.price()).orElse("not found");
                    System.out.println(">> product " + sku + " -> " + shown + " (loads so far: " + catalogue.loads() + ")");
                    Thread.sleep(50); // RedisCache writes are asynchronous on Lettuce: give the put time to land
                }
                System.out.println(">> stock PNQ-BANER RR-SKU-0042 -> " + catalogue.stock("PNQ-BANER", "RR-SKU-0042")
                        + " (loads so far: " + catalogue.loads() + ")");
                try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
                    for (int i = 0; i < 200; i++) executor.submit(() -> catalogue.product("RR-SKU-0042"));
                }
                List<RedisClientInfo> clients = redis.execute((RedisCallback<List<RedisClientInfo>>) c -> c.serverCommands().getClientList());
                long ours = clients.stream().filter(c -> "catalogue-service".equals(c.getName())).count();
                System.out.println(">> 200 concurrent reads on virtual threads, loads so far: " + catalogue.loads()
                        + ", Redis connections named catalogue-service: " + ours);
            } catch (RuntimeException e) {
                System.out.println(">> " + e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        };
    }
}

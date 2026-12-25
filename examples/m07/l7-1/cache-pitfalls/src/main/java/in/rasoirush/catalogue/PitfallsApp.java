package in.rasoirush.catalogue;

import java.util.List;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.CacheManager;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class PitfallsApp {

    public static void main(String[] args) {
        SpringApplication.run(PitfallsApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(CatalogueReads reads, ApplicationContext context) {
        return args -> {
            int managers = context.getBeanNamesForType(CacheManager.class).length;
            System.out.println(">> CacheManager beans: " + managers);
            if (managers == 0) {
                reads.productName("RR-SKU-0042");
                reads.productName("RR-SKU-0042");
                System.out.println("== 3. productName(RR-SKU-0042) twice -> loads: " + reads.loads() + ", no error, no caching");
                return;
            }
            System.out.println("== 1. two methods, one cache name, the same key");
            System.out.println("productName(RR-SKU-0042) -> " + reads.productName("RR-SKU-0042"));
            try {
                Integer stock = reads.stockLevel("RR-SKU-0042");
                System.out.println("stockLevel(RR-SKU-0042)  -> " + stock);
            } catch (ClassCastException e) {
                System.out.println("stockLevel(RR-SKU-0042)  -> ClassCastException: " + e.getMessage().replaceAll(" \\(.*", ""));
            }
            System.out.println("== 2. a caller filters the list it got from the cache");
            List<Product> list = reads.bestsellers("PNQ-BANER");
            System.out.println("bestsellers(PNQ-BANER)     -> " + list.size() + " products");
            list.removeIf(p -> p.stock() == 0);
            System.out.println("caller: list.removeIf(p -> p.stock() == 0) on the list it received");
            System.out.println("bestsellers(PNQ-BANER)     -> " + reads.bestsellers("PNQ-BANER").size() + " products");
            List<Product> safe = reads.bestsellersSafe("PNQ-BANER");
            try {
                safe.removeIf(p -> p.stock() == 0);
            } catch (UnsupportedOperationException e) {
                System.out.println("bestsellersSafe(PNQ-BANER) -> removeIf on List.copyOf: UnsupportedOperationException");
            }
            System.out.println(">> loads so far: " + reads.loads());
        };
    }
}

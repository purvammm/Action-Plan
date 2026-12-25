package in.rasoirush.catalogue;

import com.github.benmanes.caffeine.cache.stats.CacheStats;
import java.math.BigDecimal;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableCaching
public class CatalogueApp {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(CatalogueService catalogue, ProductRepository repository, CacheManager cacheManager) {
        return args -> {
            System.out.println("== cache manager: " + cacheManager.getClass().getSimpleName() + " " + cacheManager.getCacheNames());
            call("product(RR-SKU-0042)", () -> show(catalogue.product("RR-SKU-0042")), repository);
            call("product(RR-SKU-0042)", () -> show(catalogue.product("RR-SKU-0042")), repository);
            System.out.println("== condition and unless on search()");
            call("search(milk)", () -> show(catalogue.search("milk")), repository);
            call("search(milk)", () -> show(catalogue.search("milk")), repository);
            call("search(mi)", () -> show(catalogue.search("mi")), repository);
            call("search(mi)", () -> show(catalogue.search("mi")), repository);
            call("search(ghee)", () -> show(catalogue.search("ghee")), repository);
            call("search(ghee)", () -> show(catalogue.search("ghee")), repository);
            System.out.println("== @CachePut: the sale price of RR-SKU-0042 becomes 25.00");
            call("changePrice(RR-SKU-0042, 25.00)", () -> show(catalogue.changePrice("RR-SKU-0042", new BigDecimal("25.00"))), repository);
            call("product(RR-SKU-0042)", () -> show(catalogue.product("RR-SKU-0042")), repository);
            call("search(milk)", () -> show(catalogue.search("milk")), repository);
            System.out.println("== @Caching: @CachePut on products plus @CacheEvict(allEntries = true) on search");
            call("changePriceEverywhere(RR-SKU-0042, 24.00)", () -> show(catalogue.changePriceEverywhere("RR-SKU-0042", new BigDecimal("24.00"))), repository);
            call("search(milk)", () -> show(catalogue.search("milk")), repository);
            System.out.println("== @CacheEvict: RR-SKU-0107 is delisted");
            call("product(RR-SKU-0107)", () -> show(catalogue.product("RR-SKU-0107")), repository);
            call("delist(RR-SKU-0107)", () -> { catalogue.delist("RR-SKU-0107"); return "done"; }, repository);
            call("product(RR-SKU-0107)", () -> show(catalogue.product("RR-SKU-0107")), repository);
            call("product(RR-SKU-0107)", () -> show(catalogue.product("RR-SKU-0107")), repository);
            System.out.println("== self-invocation: priceLabel() calls this.product()");
            call("priceLabel(RR-SKU-0042)", () -> catalogue.priceLabel("RR-SKU-0042"), repository);
            call("priceLabel(RR-SKU-0042)", () -> catalogue.priceLabel("RR-SKU-0042"), repository);
            for (String name : List.of("products", "search")) {
                CacheStats stats = ((CaffeineCache) cacheManager.getCache(name)).getNativeCache().stats();
                System.out.printf("== Caffeine stats for %s: hits=%d misses=%d hit rate=%.2f%n",
                        name, stats.hitCount(), stats.missCount(), stats.hitRate());
            }
        };
    }

    static void call(String label, Supplier<String> call, ProductRepository repository) {
        int before = repository.statements();
        String result = call.get();
        int sql = repository.statements() - before;
        System.out.printf("%-42s -> %-30s %s%n", label, result, sql == 0 ? "cache" : "SQL x" + sql);
    }

    static String show(Product p) {
        return p == null ? "null" : p.sku() + " " + p.price();
    }

    static String show(List<Product> products) {
        return products.stream().map(CatalogueApp::show).toList().toString();
    }
}

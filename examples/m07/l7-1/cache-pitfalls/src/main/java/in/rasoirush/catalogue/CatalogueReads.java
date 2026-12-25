package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

@Service
public class CatalogueReads {

    private static final List<Product> BANER = List.of(
            new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("25.00"), 14),
            new Product("RR-SKU-0107", "Paneer 200 g", new BigDecimal("95.00"), 0),
            new Product("RR-SKU-0311", "Curd 400 g", new BigDecimal("38.00"), 6));

    private final AtomicInteger loads = new AtomicInteger();

    public int loads() {
        return loads.get();
    }

    /** Pitfall 1: two methods share the cache "products" and the default key (the single argument). */
    @Cacheable("products")
    public String productName(String sku) {
        loads.incrementAndGet();
        return BANER.stream().filter(p -> p.sku().equals(sku)).findFirst().orElseThrow().name();
    }

    @Cacheable("products")
    public Integer stockLevel(String sku) {
        loads.incrementAndGet();
        return BANER.stream().filter(p -> p.sku().equals(sku)).findFirst().orElseThrow().stock();
    }

    /** Pitfall 2: a mutable list goes into an in-memory cache by reference. */
    @Cacheable("bestsellers")
    public List<Product> bestsellers(String store) {
        loads.incrementAndGet();
        return new ArrayList<>(BANER);
    }

    /** The fix: an unmodifiable copy (records inside are immutable already). */
    @Cacheable("bestsellers-safe")
    public List<Product> bestsellersSafe(String store) {
        loads.incrementAndGet();
        return List.copyOf(BANER);
    }
}

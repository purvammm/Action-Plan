package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

@Service
public class ProductCatalogue {

    /** Stand-ins for the catalogue and inventory tables; loads counts every trip to them. */
    private static final Map<String, Product> PRODUCTS = Map.of(
            "RR-SKU-0042", new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("30.00")));
    private static final Map<String, Integer> STOCK = Map.of("PNQ-BANER:RR-SKU-0042", 14);
    private final AtomicInteger loads = new AtomicInteger();

    @Cacheable("products")
    public Optional<Product> product(String sku) {
        loads.incrementAndGet();
        return Optional.ofNullable(PRODUCTS.get(sku));
    }

    public int loads() {
        return loads.get();
    }

    @Cacheable(cacheNames = "stock", key = "#store + ':' + #sku")
    public int stock(String store, String sku) {
        loads.incrementAndGet();
        return STOCK.getOrDefault(store + ":" + sku, 0);
    }
}

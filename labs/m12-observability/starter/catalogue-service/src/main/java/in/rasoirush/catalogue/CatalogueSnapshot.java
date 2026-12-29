package in.rasoirush.catalogue;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * The whole catalogue in memory: about 9,000 products, read once at start-up, so lookups and
 * searches never wait for PostgreSQL.
 */
@Component
class CatalogueSnapshot {

    private final List<Product> products;
    private final Map<String, Product> bySku;

    CatalogueSnapshot(JdbcClient jdbc, MeterRegistry registry) {
        this.products = jdbc.sql("select sku, name, category, price_paise from product order by sku")
                .query(Product.class)
                .list();
        this.bySku = products.stream().collect(Collectors.toUnmodifiableMap(Product::sku, Function.identity()));
        // The gauge holds a weak reference: the field keeps the list alive (lesson 12.1).
        Gauge.builder("rasoi.catalogue.products", products, List::size)
                .description("Products in the in-memory catalogue")
                .register(registry);
    }

    List<Product> products() {
        return products;
    }

    Optional<Product> find(String sku) {
        return Optional.ofNullable(bySku.get(sku));
    }
}

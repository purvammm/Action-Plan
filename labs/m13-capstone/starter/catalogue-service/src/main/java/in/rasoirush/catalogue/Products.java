package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

// Cache-aside through Spring's cache abstraction: a read fills the cache, a price change evicts it.
@Service
public class Products {

    private static final Logger log = LoggerFactory.getLogger(Products.class);

    public record Product(String sku, String name, BigDecimal price) {}

    private final JdbcClient jdbc;

    Products(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Cacheable(cacheNames = "products", unless = "#result == null")
    public Product product(String sku) {
        log.info("loading {} from PostgreSQL", sku);
        return jdbc.sql("select sku, name, price from product where sku = :sku").param("sku", sku)
                .query((rs, n) -> new Product(rs.getString(1), rs.getString(2), rs.getBigDecimal(3)))
                .optional().orElse(null);
    }

    @CacheEvict(cacheNames = "products", key = "#sku")
    public Optional<Product> changePrice(String sku, BigDecimal price) {
        int updated = jdbc.sql("update product set price = :price, updated_at = now() where sku = :sku")
                .param("price", price.setScale(2, RoundingMode.HALF_EVEN)).param("sku", sku).update();
        if (updated == 0) {
            return Optional.empty();
        }
        log.info("price of {} is now \u20b9{}", sku, price);
        return Optional.of(new Product(sku, null, price));
    }
}

package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Counts every SQL statement it sends, so the demo can show which calls reached PostgreSQL. */
@Repository
public class ProductRepository {

    private final JdbcClient jdbc;
    private final AtomicInteger statements = new AtomicInteger();

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Product find(String sku) {
        statements.incrementAndGet();
        return jdbc.sql("select sku, name, price from product where sku = :sku and listed").param("sku", sku)
                .query(Product.class).optional().orElse(null);
    }

    public List<Product> search(String text) {
        statements.incrementAndGet();
        return jdbc.sql("select sku, name, price from product where listed and name ilike :pattern order by sku")
                .param("pattern", "%" + text + "%").query(Product.class).list();
    }

    public Product updatePrice(String sku, BigDecimal price) {
        statements.incrementAndGet();
        return jdbc.sql("update product set price = :price where sku = :sku returning sku, name, price")
                .param("price", price).param("sku", sku).query(Product.class).single();
    }

    public void delist(String sku) {
        statements.incrementAndGet();
        jdbc.sql("update product set listed = false where sku = :sku").param("sku", sku).update();
    }

    public int statements() {
        return statements.get();
    }
}

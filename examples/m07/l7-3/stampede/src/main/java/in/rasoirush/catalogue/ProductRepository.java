package in.rasoirush.catalogue;

import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ProductRepository {

    private final JdbcClient jdbc;
    private final AtomicInteger loads = new AtomicInteger();

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** One catalogue read. pg_sleep(0.2) stands in for a query that is slow at the evening peak. */
    public Product load(String sku) {
        loads.incrementAndGet();
        return jdbc.sql("select sku, name, price, pg_sleep(0.2) from product where sku = :sku")
                .param("sku", sku)
                .query((rs, n) -> new Product(rs.getString("sku"), rs.getString("name"), rs.getBigDecimal("price")))
                .single();
    }

    public int loadsAndReset() {
        return loads.getAndSet(0);
    }
}

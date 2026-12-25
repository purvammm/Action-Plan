package in.rasoirush.catalogue;

import java.math.BigDecimal;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ProductRepository {

    private final JdbcClient jdbc;

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Product find(String sku) {
        Source.set("database");
        return jdbc.sql("select sku, name, price, version from product where sku = :sku").param("sku", sku)
                .query(Product.class).single();
    }

    /** Changes the price and returns the new row; the version column increases on every change. */
    public Product updatePrice(String sku, BigDecimal price) {
        return jdbc.sql("update product set price = :price, version = version + 1 where sku = :sku returning sku, name, price, version")
                .param("price", price).param("sku", sku).query(Product.class).single();
    }

    public void reset() {
        jdbc.sql("update product set price = 30.00, version = 1 where sku = 'RR-SKU-0042'").update();
    }
}

package in.rasoirush.catalogue;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ProductRepository {

    private final JdbcClient jdbc;

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Product> find(String sku) {
        return this.jdbc.sql("select sku, name, category, price from product where sku = :sku")
                .param("sku", sku)
                .query(Product.class)
                .optional();
    }

    /** The first page of the catalogue in a stable order: name, then SKU to break ties. */
    List<Product> firstPage(int limit) {
        return this.jdbc.sql("select sku, name, category, price from product order by name, sku limit :limit")
                .param("limit", limit)
                .query(Product.class)
                .list();
    }
}

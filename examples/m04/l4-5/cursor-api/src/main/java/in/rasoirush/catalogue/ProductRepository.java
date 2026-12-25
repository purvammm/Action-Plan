package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import com.fasterxml.jackson.annotation.JsonInclude;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ProductRepository {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Product(@NotBlank String sku, @NotBlank String name, @NotNull @Positive BigDecimal price, String badge) {}

    private final JdbcClient jdbc;

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Product> offsetPage(long offset, int size) {
        return jdbc.sql("SELECT sku, name, price, badge FROM product ORDER BY name, sku LIMIT :size OFFSET :offset")
                .param("size", size).param("offset", offset).query(Product.class).list();
    }

    long count() {
        return jdbc.sql("SELECT count(*) FROM product").query(Long.class).single();
    }

    /** Keyset: continue strictly after the last (name, sku) the client saw. */
    List<Product> after(String name, String sku, int limit) {
        return jdbc.sql("""
                SELECT sku, name, price, badge FROM product
                WHERE (name, sku) > (:name, :sku)
                ORDER BY name, sku LIMIT :limit""")
                .param("name", name).param("sku", sku).param("limit", limit).query(Product.class).list();
    }

    Optional<Product> find(String sku) {
        return jdbc.sql("SELECT sku, name, price, badge FROM product WHERE sku = :sku")
                .param("sku", sku).query(Product.class).optional();
    }

    void save(Product p) {
        jdbc.sql("""
                INSERT INTO product (sku, name, price, badge) VALUES (:sku, :name, :price, :badge)
                ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name, price = EXCLUDED.price, badge = EXCLUDED.badge""")
                .paramSource(p).update();
    }
}

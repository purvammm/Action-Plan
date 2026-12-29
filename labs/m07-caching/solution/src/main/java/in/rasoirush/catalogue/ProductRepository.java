package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The writes: a full update under If-Match, and a relative price adjustment with its audit row. */
@Repository
class ProductRepository {

    record Current(BigDecimal price, long version) {
    }

    /** One row of price_adjustment: everything the 201 response shows, so a replay can rebuild it. */
    record Adjusted(long adjustmentId, String sku, int percent, String reason, BigDecimal oldPrice,
            BigDecimal newPrice, long version) {
    }

    private final JdbcClient jdbc;

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The product's price and version, locked until the transaction ends. */
    Optional<Current> current(String sku) {
        return this.jdbc.sql("select price, version from product where sku = :sku for update")
                .param("sku", sku).query(Current.class).optional();
    }

    /** The version check and the write in one statement (lesson 4.7); empty when the ETag is stale. */
    Optional<Long> updateIfVersion(String sku, String name, String category, BigDecimal price, long expected) {
        return this.jdbc.sql("""
                update product set name = :name, category = :category, price = :price,
                       version = version + 1, updated_at = now()
                 where sku = :sku and version = :expected
                returning version""")
                .param("name", name).param("category", category).param("price", price)
                .param("sku", sku).param("expected", expected)
                .query(Long.class).optional();
    }

    /** The adjustment made under this Idempotency-Key, if any. */
    Optional<Adjusted> adjustment(String idempotencyKey) {
        return this.jdbc.sql("""
                select id as adjustment_id, sku, percent, reason, old_price, new_price, version
                  from price_adjustment where idempotency_key = :key""")
                .param("key", idempotencyKey).query(Adjusted.class).optional();
    }

    Adjusted adjust(String idempotencyKey, String sku, Current current, BigDecimal newPrice, int percent,
            String reason) {
        long version = this.jdbc.sql("""
                update product set price = :price, version = version + 1, updated_at = now()
                 where sku = :sku returning version""")
                .param("price", newPrice).param("sku", sku).query(Long.class).single();
        long id = this.jdbc.sql("""
                insert into price_adjustment (idempotency_key, sku, percent, reason, old_price, new_price, version)
                values (:key, :sku, :percent, :reason, :oldPrice, :newPrice, :version) returning id""")
                .param("key", idempotencyKey).param("sku", sku).param("percent", percent).param("reason", reason)
                .param("oldPrice", current.price()).param("newPrice", newPrice).param("version", version)
                .query(Long.class).single();
        return new Adjusted(id, sku, percent, reason, current.price(), newPrice, version);
    }
}

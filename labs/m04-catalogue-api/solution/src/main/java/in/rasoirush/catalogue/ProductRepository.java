package in.rasoirush.catalogue;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.jspecify.annotations.Nullable;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import in.rasoirush.catalogue.Api.CreateProduct;
import in.rasoirush.catalogue.Api.UpdateProduct;

@Repository
class ProductRepository {

    private static final String COLUMNS = "sku, name, category, price, pack_size, mrp, supplier_gstin, version, updated_at";

    private final JdbcClient jdbc;

    ProductRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<ProductRow> find(String sku) {
        return this.jdbc.sql("select " + COLUMNS + " from product where sku = :sku")
                .param("sku", sku)
                .query(ProductRow.class)
                .optional();
    }

    /**
     * One page in (name, sku) order: unique, so the order is total and a cursor is never ambiguous.
     * The indexes product_name_sku and product_category_name_sku serve both shapes of the query.
     */
    List<ProductRow> page(@Nullable String category, @Nullable Cursor after, int limit) {
        StringBuilder sql = new StringBuilder("select " + COLUMNS + " from product where true");
        Map<String, Object> params = new HashMap<>();
        if (category != null) {
            sql.append(" and category = :category");
            params.put("category", category);
        }
        if (after != null) {
            // Keyset: continue strictly after the last row the client saw. PostgreSQL compares the
            // row values in index order, so every page is one index seek, however deep.
            sql.append(" and (name, sku) > (:name, :sku)");
            params.put("name", after.name());
            params.put("sku", after.sku());
        }
        sql.append(" order by name, sku limit :limit");
        params.put("limit", limit);
        return this.jdbc.sql(sql.toString()).params(params).query(ProductRow.class).list();
    }

    /** Throws DuplicateKeyException when the SKU exists: the primary key decides, not a prior SELECT. */
    ProductRow insert(CreateProduct product) {
        return this.jdbc.sql("""
                insert into product (sku, name, category, price, supplier_gstin)
                values (:sku, :name, :category, :price, :supplierGstin)
                returning\s""" + COLUMNS)
                .paramSource(product)
                .query(ProductRow.class)
                .single();
    }

    /**
     * The version check and the write are one statement, so no other update can slip in between.
     * Empty when the product changed (or vanished) since the client read version {@code expected}.
     */
    Optional<Long> updateIfVersion(String sku, UpdateProduct change, long expected) {
        return this.jdbc.sql("""
                update product
                   set name = :name, category = :category, price = :price,
                       version = version + 1, updated_at = now()
                 where sku = :sku and version = :expected
                returning version""")
                .param("name", change.name())
                .param("category", change.category())
                .param("price", change.price())
                .param("sku", sku)
                .param("expected", expected)
                .query(Long.class)
                .optional();
    }
}

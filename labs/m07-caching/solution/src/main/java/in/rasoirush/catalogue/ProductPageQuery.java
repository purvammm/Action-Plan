package in.rasoirush.catalogue;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import in.rasoirush.catalogue.ProductPage.Rating;

/**
 * The real cost of a product page: the product, an aggregate over its reviews, and "bought
 * together", an aggregate over the last 30 days of order lines. With the benchmark data, the last
 * one reads about 30,000 orders for toned milk.
 */
@Repository
public class ProductPageQuery {

    private final JdbcClient jdbc;

    public ProductPageQuery(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<ProductPage> load(String sku) {
        record Row(String sku, String name, String category, java.math.BigDecimal price, String packSize,
                java.math.BigDecimal mrp, long version) {
        }
        Optional<Row> product = this.jdbc.sql("""
                select sku, name, category, price, pack_size, mrp, version from product where sku = :sku""")
                .param("sku", sku).query(Row.class).optional();
        if (product.isEmpty()) {
            return Optional.empty();
        }
        Rating rating = this.jdbc.sql("""
                select count(*) as reviews, coalesce(round(avg(rating), 1), 0) as average
                from review where sku = :sku""")
                .param("sku", sku).query(Rating.class).single();
        List<String> boughtTogether = this.jdbc.sql("""
                select other.sku
                from order_line mine
                join order_line other on other.order_id = mine.order_id and other.sku <> mine.sku
                where mine.sku = :sku and mine.placed_at >= now() - interval '30 days'
                group by other.sku
                order by count(*) desc, other.sku
                limit 3""")
                .param("sku", sku).query(String.class).list();
        Row p = product.get();
        return Optional.of(new ProductPage(p.sku(), p.name(), p.category(), p.price(), p.packSize(), p.mrp(),
                p.version(), rating, List.copyOf(boughtTogether)));
    }
}

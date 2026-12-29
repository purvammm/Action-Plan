package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;

import org.jspecify.annotations.Nullable;

/**
 * Everything the app's product screen shows, built from three queries (ProductPageQuery). This is
 * what the cache stores, as JSON, under product-pages::{sku}.
 */
public record ProductPage(String sku, String name, String category, BigDecimal price, @Nullable String packSize,
        @Nullable BigDecimal mrp, long version, Rating rating, List<String> boughtTogether) {

    /** The reviews' count and average, rounded to one decimal. */
    public record Rating(long reviews, BigDecimal average) {
    }

    String etag() {
        return "\"v" + this.version + "\"";
    }
}

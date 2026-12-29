package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import org.jspecify.annotations.Nullable;

/** One row of the product table. Never returned as JSON: the API speaks in ProductV1 and ProductV2. */
record ProductRow(String sku, String name, String category, BigDecimal price, @Nullable String packSize,
        @Nullable BigDecimal mrp, @Nullable String supplierGstin, long version, OffsetDateTime updatedAt) {

    /** A strong validator taken from the row version: it changes whenever the product changes. */
    String etag() {
        return "\"v" + this.version + "\"";
    }
}

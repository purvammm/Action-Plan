package in.rasoirush.catalogue;

import java.math.BigDecimal;

/** One catalogue entry as the API returns it: price in rupees, scale 2. */
public record Product(String sku, String name, String category, BigDecimal price) {
}

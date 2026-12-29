package in.rasoirush.catalogue;

import java.math.BigDecimal;

/** One catalogue entry; prices in rupees with scale 2. */
public record Product(String sku, String name, BigDecimal price) {
}

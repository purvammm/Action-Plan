package in.rasoirush.catalogue;

import java.math.BigDecimal;

public record Product(String sku, String name, BigDecimal price, long version) {}

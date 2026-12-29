package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.Map;

// Simplified: catalogue-service owns prices (project P1). This lab keeps part of the canonical catalogue in code.
final class Prices {

    private static final Map<String, BigDecimal> CATALOGUE = Map.of(
            "RR-SKU-0042", new BigDecimal("30.00"),    // toned milk 500 ml
            "RR-SKU-0107", new BigDecimal("95.00"),    // paneer 200 g
            "RR-SKU-0230", new BigDecimal("55.00"),    // brown bread 400 g
            "RR-SKU-0311", new BigDecimal("45.00"),    // curd 400 g
            "RR-SKU-0725", new BigDecimal("249.00"));  // paneer tikka meal kit (serves 2)

    private Prices() {
    }

    static BigDecimal total(String sku, int quantity) {
        BigDecimal unit = CATALOGUE.get(sku);
        if (unit == null) {
            throw new IllegalArgumentException("No such product: " + sku);
        }
        return unit.multiply(BigDecimal.valueOf(quantity)).setScale(2, java.math.RoundingMode.HALF_EVEN);
    }
}

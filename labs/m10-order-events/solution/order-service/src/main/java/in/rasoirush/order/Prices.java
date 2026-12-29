package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

// Simplified: catalogue-service owns prices (project P1). This lab keeps the canonical catalogue in code.
@Component
class Prices {

    private static final Map<String, BigDecimal> CATALOGUE = Map.of(
            "RR-SKU-0042", new BigDecimal("30.00"),    // toned milk 500 ml
            "RR-SKU-0107", new BigDecimal("95.00"),    // paneer 200 g
            "RR-SKU-0230", new BigDecimal("55.00"),    // brown bread 400 g
            "RR-SKU-0311", new BigDecimal("45.00"),    // curd 400 g
            "RR-SKU-0518", new BigDecimal("285.00"),   // whole wheat atta 5 kg
            "RR-SKU-0725", new BigDecimal("249.00"),   // paneer tikka meal kit
            "RR-SKU-0866", new BigDecimal("160.00"));  // basmati rice 1 kg

    Optional<BigDecimal> unitPrice(String sku) {
        return Optional.ofNullable(CATALOGUE.get(sku));
    }
}

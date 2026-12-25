package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProductController {

    record ProductV1(String sku, String name, BigDecimal price) {}

    record Money(String amount, String currency) {}
    record ProductV2(String sku, String name, Money price, String packSize) {}   // price changed type: breaking

    record Store(String code, String city) {}

    @GetMapping(path = "/products/{sku}", version = "1.0")
    ProductV1 productV1(@PathVariable String sku) {
        return new ProductV1(sku, "Toned milk 500 ml", new BigDecimal("30.00"));
    }

    @GetMapping(path = "/products/{sku}", version = "2.0")
    ProductV2 productV2(@PathVariable String sku) {
        return new ProductV2(sku, "Toned milk 500 ml", new Money("30.00", "INR"), "500 ml");
    }

    // A baseline version: unchanged since 1.0, so it serves 1.0 and every later version.
    @GetMapping(path = "/stores", version = "1.0+")
    List<Store> stores() {
        return List.of(new Store("PNQ-BANER", "Pune"), new Store("BLR-HSR", "Bengaluru"));
    }
}

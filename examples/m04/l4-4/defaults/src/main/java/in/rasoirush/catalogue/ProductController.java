package in.rasoirush.catalogue;

import java.math.BigDecimal;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProductController {

    record Product(String sku, String name, BigDecimal price) {}
    record PriceChange(BigDecimal price) {}

    @ResponseStatus(HttpStatus.NOT_FOUND)
    static class ProductNotFoundException extends RuntimeException {
        ProductNotFoundException(String sku) { super("No product " + sku); }
    }

    @GetMapping("/products/{sku}")
    Product get(@PathVariable String sku) {
        if (!sku.equals("RR-SKU-0042")) {
            throw new ProductNotFoundException(sku);                // a domain exception with a status
        }
        return new Product(sku, "Toned milk 500 ml", new BigDecimal("30.00"));
    }

    @PutMapping("/products/{sku}/price")
    Product changePrice(@PathVariable String sku, @RequestBody PriceChange change) {
        // A failure nobody anticipated, with internal details in the message.
        throw new IllegalStateException("pricing-db.internal:5432 refused role catalogue_rw");
    }
}

package in.rasoirush.order;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    record Address(@NotBlank String line1, @NotNull @Pattern(regexp = "[1-9][0-9]{5}",
            message = "must be a 6-digit PIN code") String pinCode) {}
    record Line(@NotBlank String sku, @Positive int quantity) {}
    record PlaceOrder(@NotBlank String storeCode, @NotNull @Valid Address deliverTo, @NotEmpty List<@Valid Line> lines) {}
    record Product(String sku, String name) {}

    static class ProductNotFoundException extends RuntimeException {
        final String sku;
        ProductNotFoundException(String sku) { super("No product " + sku); this.sku = sku; }
    }

    static class DeliveryNotAvailableException extends RuntimeException {
        final String storeCode;
        final String pinCode;
        DeliveryNotAvailableException(String storeCode, String pinCode) {
            super(storeCode + " does not deliver to " + pinCode);
            this.storeCode = storeCode;
            this.pinCode = pinCode;
        }
    }

    private static final Map<String, String> SERVED_PREFIX = Map.of("PNQ-BANER", "411", "BLR-HSR", "560");

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, String> place(@Valid @RequestBody PlaceOrder order) {
        if (!order.deliverTo().pinCode().startsWith(SERVED_PREFIX.getOrDefault(order.storeCode(), "-"))) {
            throw new DeliveryNotAvailableException(order.storeCode(), order.deliverTo().pinCode());
        }
        return Map.of("orderNumber", "RR-PNQ-2027-000123");
    }

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        if (!sku.equals("RR-SKU-0042")) {
            throw new ProductNotFoundException(sku);
        }
        return new Product(sku, "Toned milk 500 ml");
    }

    @GetMapping("/reports/daily")
    String report() {
        throw new IllegalStateException("report-db.internal:5432 timed out after 30000 ms");
    }
}

package in.rasoirush.catalogue;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Stock adjustments at the Baner dark store, as in the lesson 4.2 worked example. */
@RestController
class StockController {

    record StockAdjustment(int delta, @NotBlank @Size(max = 80) String reason) {}

    record StockLevel(String sku, String store, int onHand) {}

    private final Map<String, Integer> onHand = new ConcurrentHashMap<>(Map.of("RR-SKU-0042", 40));

    // "1.0+" is a baseline mapping: it serves API version 1.0 and every later supported version.
    @PostMapping(path = "/products/{sku}/stock-adjustments", version = "1.0+",
            consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    StockLevel adjust(@PathVariable String sku, @Valid @RequestBody StockAdjustment adjustment) {
        Trace.log("controller", "StockController.adjust(" + sku + ", " + adjustment + ")");
        Integer current = onHand.get(sku);
        if (current == null) throw new ProductNotFoundException(sku);
        if (current + adjustment.delta() < 0) throw new InsufficientStockException(sku, current, adjustment.delta());
        // The recorder sends every request against the same 40 units, so each answer is the same every run.
        return new StockLevel(sku, "PNQ-BANER", current + adjustment.delta());
    }
}

class ProductNotFoundException extends RuntimeException {
    final String sku;

    ProductNotFoundException(String sku) {
        super("No product " + sku);
        this.sku = sku;
    }
}

class InsufficientStockException extends RuntimeException {
    final String sku;
    final int onHand;
    final int delta;

    InsufficientStockException(String sku, int onHand, int delta) {
        super("Stock of " + sku + " would go below zero");
        this.sku = sku;
        this.onHand = onHand;
        this.delta = delta;
    }
}

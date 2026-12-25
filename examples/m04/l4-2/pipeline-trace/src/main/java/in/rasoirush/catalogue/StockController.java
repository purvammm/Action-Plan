package in.rasoirush.catalogue;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StockController {

    record StockAdjustment(int delta, String reason) {}
    record StockLevel(String sku, int onHand) {}

    @ResponseStatus(HttpStatus.NOT_FOUND)
    static class ProductNotFoundException extends RuntimeException {
        ProductNotFoundException(String sku) { super("No product " + sku); }
    }

    private final Map<String, Integer> onHand = new ConcurrentHashMap<>(Map.of("RR-SKU-0042", 40));

    @PostMapping("/products/{sku}/stock-adjustments")
    StockLevel adjust(@PathVariable String sku, @RequestBody StockAdjustment adjustment) {
        Trace.log("controller", "adjust(" + sku + ", " + adjustment + ")");
        Integer level = onHand.computeIfPresent(sku, (k, v) -> v + adjustment.delta());
        if (level == null) {
            throw new ProductNotFoundException(sku);
        }
        return new StockLevel(sku, level);
    }
}

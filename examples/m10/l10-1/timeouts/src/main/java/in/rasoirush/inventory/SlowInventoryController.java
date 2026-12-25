package in.rasoirush.inventory;

import org.springframework.web.bind.annotation.*;

// inventory-service stand-in whose stock lookups can be made slow, as during
// the Saturday-evening database maintenance.
@RestController
class SlowInventoryController {

    record StockLevel(String store, String sku, int available) {}

    private volatile long delayMs;

    @GetMapping("/stock/{store}/{sku}")
    StockLevel stock(@PathVariable String store, @PathVariable String sku) throws InterruptedException {
        Thread.sleep(delayMs);
        return new StockLevel(store, sku, 42);
    }

    @PostMapping("/admin/delay/{ms}")
    void delay(@PathVariable long ms) {
        delayMs = ms;
    }
}

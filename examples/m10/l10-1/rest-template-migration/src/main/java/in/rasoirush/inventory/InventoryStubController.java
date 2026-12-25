package in.rasoirush.inventory;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.*;

// inventory-service stand-in: one SKU in stock at the Baner dark store
@RestController
class InventoryStubController {

    record StockLevel(String store, String sku, int available) {}

    @GetMapping("/stock/{store}/{sku}")
    StockLevel stock(@PathVariable String store, @PathVariable String sku, @RequestHeader("X-Caller") String caller) {
        System.out.println("  [inventory] GET /stock/" + store + "/" + sku + "  X-Caller=" + caller);
        if (!sku.equals("RR-SKU-0042")) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No stock record for " + sku);
            problem.setType(URI.create("https://api.rasoirush.in/problems/unknown-sku"));
            throw new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        }
        return new StockLevel(store, sku, 42);
    }
}

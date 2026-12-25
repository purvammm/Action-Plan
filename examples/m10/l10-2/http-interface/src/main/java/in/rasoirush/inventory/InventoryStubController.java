package in.rasoirush.inventory;

import java.net.URI;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.*;

// inventory-service stand-in with two API versions (lesson 4.6) and a slow store.
@RestController
class InventoryStubController {

    record StockLevel(String store, String sku, int available) {}
    record StockLevelV2(String store, String sku, int onHand, int reserved) {}
    record ReservationRequest(String orderId, String store, String sku, int quantity) {}
    record Reservation(String reservationId, String orderId, int quantity) {}

    @GetMapping(path = "/stock/{store}/{sku}", version = "1")
    StockLevel stockV1(@PathVariable String store, @PathVariable String sku, @RequestHeader HttpHeaders headers)
            throws InterruptedException {
        seen("GET /stock/" + store + "/" + sku, headers);
        check(store, sku);
        return new StockLevel(store, sku, 42);
    }

    @GetMapping(path = "/stock/{store}/{sku}", version = "2")
    StockLevelV2 stockV2(@PathVariable String store, @PathVariable String sku, @RequestHeader HttpHeaders headers)
            throws InterruptedException {
        seen("GET /stock/" + store + "/" + sku, headers);
        check(store, sku);
        return new StockLevelV2(store, sku, 45, 3);
    }

    @PostMapping("/reservations")
    ResponseEntity<?> reserve(@RequestBody ReservationRequest request, @RequestHeader HttpHeaders headers) {
        seen("POST /reservations quantity=" + request.quantity(), headers);
        if (request.quantity() > 42) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                    "Only 42 left of " + request.sku() + " at " + request.store());
            problem.setType(URI.create("https://api.rasoirush.in/problems/insufficient-stock"));
            problem.setProperty("available", 42);
            return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
        }
        return ResponseEntity.created(URI.create("/reservations/RSV-000781"))
                .body(new Reservation("RSV-000781", request.orderId(), request.quantity()));
    }

    private static void check(String store, String sku) throws InterruptedException {
        if (store.equals("HYD-GACHI")) {
            Thread.sleep(3000);                       // the slow store
        }
        if (!sku.equals("RR-SKU-0042")) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No stock record for " + sku);
            problem.setType(URI.create("https://api.rasoirush.in/problems/unknown-sku"));
            throw new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        }
    }

    private static void seen(String request, HttpHeaders headers) {
        StringBuilder line = new StringBuilder("  [inventory] " + request);
        for (String name : new String[] {"API-Version", "X-Caller", "Idempotency-Key"}) {
            if (headers.containsHeader(name)) {
                line.append("  ").append(name).append('=').append(headers.getFirst(name));
            }
        }
        System.out.println(line);
    }
}

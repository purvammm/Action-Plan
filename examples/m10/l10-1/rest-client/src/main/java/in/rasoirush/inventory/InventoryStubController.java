package in.rasoirush.inventory;

import java.net.URI;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.*;

// Plays inventory-service for this demo. It runs in the same JVM, but every call
// below crosses a real socket: RestClient -> JDK HttpClient -> Tomcat -> here.
@RestController
class InventoryStubController {

    record StockLevel(String store, String sku, int available) {}
    record ReservationRequest(String orderId, String store, String sku, int quantity) {}
    record Reservation(String reservationId, String orderId, int quantity) {}

    private final Map<String, Integer> stock = new ConcurrentHashMap<>(Map.of("PNQ-BANER/RR-SKU-0042", 42));
    private volatile boolean maintenance;

    @GetMapping("/stock/{store}/{sku}")
    ResponseEntity<?> stock(@PathVariable String store, @PathVariable String sku, @RequestHeader HttpHeaders headers) {
        System.out.printf("  [inventory] GET /stock/%s/%s  X-Caller=%s  X-Correlation-Id=%s%n", store, sku,
                headers.getFirst("X-Caller"), headers.getFirst("X-Correlation-Id"));
        if (maintenance) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).header(HttpHeaders.RETRY_AFTER, "5")
                    .body(problem(HttpStatus.SERVICE_UNAVAILABLE, "maintenance", "Stock database maintenance"));
        }
        Integer available = stock.get(store + "/" + sku);
        if (available == null) {
            throw new ErrorResponseException(HttpStatus.NOT_FOUND,
                    problem(HttpStatus.NOT_FOUND, "unknown-sku", "No stock record for " + sku + " at " + store), null);
        }
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofSeconds(5)))
                .body(new StockLevel(store, sku, available));
    }

    @PostMapping("/reservations")
    ResponseEntity<?> reserve(@RequestBody ReservationRequest request) {
        System.out.println("  [inventory] POST /reservations " + request);
        int available = stock.getOrDefault(request.store() + "/" + request.sku(), 0);
        if (request.quantity() > available) {
            ProblemDetail problem = problem(HttpStatus.CONFLICT, "insufficient-stock",
                    "Only " + available + " left of " + request.sku() + " at " + request.store());
            problem.setProperty("available", available);
            return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
        }
        Reservation reservation = new Reservation("RSV-000781", request.orderId(), request.quantity());
        return ResponseEntity.created(URI.create("/reservations/" + reservation.reservationId())).body(reservation);
    }

    @PostMapping("/admin/maintenance/{on}")
    void maintenance(@PathVariable boolean on) {
        maintenance = on;
    }

    private static ProblemDetail problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.rasoirush.in/problems/" + type));
        return problem;
    }
}

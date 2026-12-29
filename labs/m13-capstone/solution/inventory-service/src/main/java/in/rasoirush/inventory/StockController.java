package in.rasoirush.inventory;

import in.rasoirush.inventory.Reservations.Rejected;
import in.rasoirush.inventory.Reservations.Reservation;
import in.rasoirush.inventory.Reservations.Reserved;
import in.rasoirush.inventory.Reservations.Stock;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/stores/{storeCode}")
class StockController {

    record ReservationRequest(@NotBlank String orderId, @NotBlank String sku, @Min(1) @Max(20) int quantity) {}

    private final Reservations reservations;

    StockController(Reservations reservations) {
        this.reservations = reservations;
    }

    @GetMapping("/stock/{sku}")
    Stock stock(@PathVariable String storeCode, @PathVariable String sku) {
        return reservations.stock(storeCode, sku).orElseThrow(() -> unknown(storeCode, sku));
    }

    @PostMapping("/reservations")
    ResponseEntity<?> reserve(@PathVariable String storeCode, @Valid @RequestBody ReservationRequest request) {
        if (reservations.stock(storeCode, request.sku()).isEmpty()) {
            throw unknown(storeCode, request.sku());
        }
        return switch (reservations.reserve(storeCode, request.orderId(), request.sku(), request.quantity())) {
            case Reserved(Reservation r, boolean replayed) when replayed -> ResponseEntity.ok().header("Idempotent-Replayed", "true").body(r);
            case Reserved(Reservation r, _) -> ResponseEntity.status(HttpStatus.CREATED).body(r);
            case Rejected(String store, String sku, int requested, int available) -> {
                ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                        "Only " + available + " of " + sku + " left at " + store);
                problem.setType(URI.create("https://api.rasoirush.in/problems/insufficient-stock"));
                problem.setTitle("Not enough stock");
                problem.setProperty("requested", requested);
                problem.setProperty("available", available);
                yield ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
            }
        };
    }

    @PostMapping("/reservations/{orderId}/release")
    Reservation release(@PathVariable String storeCode, @PathVariable String orderId) {
        return reservations.release(orderId).orElseThrow(() -> {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No reservation for " + orderId);
            return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        });
    }

    private static ErrorResponseException unknown(String storeCode, String sku) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No stock record for " + sku + " at " + storeCode);
        problem.setType(URI.create("https://api.rasoirush.in/problems/unknown-sku"));
        return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
    }
}

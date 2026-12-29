package in.rasoirush.inventory;

import java.net.URI;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The reservation API of lab 5: POST to reserve, 409 problem detail when sold out, DELETE to release. */
@RestController
@RequestMapping("/stores/{storeCode}/reservations")
class ReservationController {

    record ReservationRequest(@NotBlank String sku, @Positive int quantity, @NotBlank String orderRef) {
    }

    private final StockBook stock;

    ReservationController(StockBook stock) {
        this.stock = stock;
    }

    @PostMapping
    ResponseEntity<?> reserve(@PathVariable String storeCode, @Valid @RequestBody ReservationRequest request) {
        return stock.reserve(storeCode, request.sku(), request.quantity(), request.orderRef())
                .<ResponseEntity<?>>map(r -> ResponseEntity.created(URI.create("/reservations/" + r.reservationId())).body(r))
                .orElseGet(() -> {
                    ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                            "Not enough " + request.sku() + " left at " + storeCode);
                    problem.setType(URI.create("https://api.rasoirush.in/problems/insufficient-stock"));
                    problem.setTitle("Not enough stock");
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
                });
    }

    @DeleteMapping("/{orderRef}")
    ResponseEntity<Void> release(@PathVariable String storeCode, @PathVariable String orderRef) {
        stock.release(storeCode, orderRef);
        return ResponseEntity.noContent().build();
    }
}

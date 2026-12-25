package in.rasoirush.inventory;

import java.net.URI;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.inventory.ReservationOutcome.Rejected;
import in.rasoirush.inventory.ReservationOutcome.Reserved;

@RestController
@RequestMapping("/stores/{storeCode}")
class ReservationController {

    record ReserveRequest(@NotBlank String sku, @Positive @Max(20) int quantity, @NotBlank String orderRef) {
    }

    record ReservationView(long reservationId, String storeCode, String sku, int quantity, int availableAfter) {
    }

    record StockView(String storeCode, String sku, int onHand, int reserved, int available) {
    }

    private final ReservationService reservations;

    ReservationController(ReservationService reservations) {
        this.reservations = reservations;
    }

    /** 201 with the reservation, or 409 insufficient-stock when fewer units are left. */
    @PostMapping("/reservations")
    ResponseEntity<?> reserve(@PathVariable String storeCode, @Valid @RequestBody ReserveRequest request) {
        return switch (reservations.reserve(storeCode, request.sku(), request.quantity(), request.orderRef())) {
            case Reserved r -> ResponseEntity.created(URI.create("/reservations/" + r.reservationId()))
                    .body(new ReservationView(r.reservationId(), r.storeCode(), r.sku(), r.quantity(), r.availableAfter()));
            case Rejected r -> ResponseEntity.of(ApiErrors.insufficientStock(r)).build();
        };
    }

    @GetMapping("/stock/{sku}")
    StockView stock(@PathVariable String storeCode, @PathVariable String sku) {
        StockLevel level = reservations.stockLevel(storeCode, sku);
        return new StockView(level.storeCode(), level.sku(), level.onHand(), level.reserved(), level.available());
    }
}

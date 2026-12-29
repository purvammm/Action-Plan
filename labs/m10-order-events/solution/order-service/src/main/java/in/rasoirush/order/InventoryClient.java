package in.rasoirush.order;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

// order-service's view of inventory-service. No implementation: Spring creates a JDK proxy for the
// "inventory" group (HttpClientsConfig), with that group's base URL, timeouts and status handlers.
@HttpExchange(accept = "application/json", contentType = "application/json")
public interface InventoryClient {

    record ReservationRequest(String orderId, String store, String sku, int quantity) {}

    record Reservation(String reservationId, String orderId, int quantity) {}

    // The key travels as an explicit header, so a retry (lesson 11.4) can send the same one again.
    @PostExchange("/reservations")
    ResponseEntity<Reservation> reserve(@RequestBody ReservationRequest request,
            @RequestHeader("Idempotency-Key") String idempotencyKey);
}

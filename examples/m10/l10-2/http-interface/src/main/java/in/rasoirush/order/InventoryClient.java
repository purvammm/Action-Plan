package in.rasoirush.order;

import java.util.Optional;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

// order-service's view of inventory-service. No implementation: Spring creates a proxy.
@HttpExchange(accept = "application/json")
public interface InventoryClient {

    record StockLevel(String store, String sku, int available) {}
    record StockLevelV2(String store, String sku, int onHand, int reserved) {}
    record ReservationRequest(String orderId, String store, String sku, int quantity) {}
    record Reservation(String reservationId, String orderId, int quantity) {}

    @GetExchange("/stock/{store}/{sku}")
    StockLevel stock(@PathVariable String store, @PathVariable String sku);

    @GetExchange(url = "/stock/{store}/{sku}", version = "2")
    StockLevelV2 stockV2(@PathVariable String store, @PathVariable String sku);

    @GetExchange("/stock/{store}/{sku}")
    Optional<StockLevel> findStock(@PathVariable String store, @PathVariable String sku);

    @PostExchange("/reservations")
    ResponseEntity<Reservation> reserve(@RequestBody ReservationRequest request,
            @RequestHeader("Idempotency-Key") String idempotencyKey);
}

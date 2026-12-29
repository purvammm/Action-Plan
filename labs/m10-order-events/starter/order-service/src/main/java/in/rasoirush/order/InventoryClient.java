package in.rasoirush.order;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

// STEP 2: replace this class with an HTTP interface: @HttpExchange on the type, @PostExchange("/reservations")
// on reserve(...), @RequestBody and @RequestHeader("Idempotency-Key") on its parameters, and the two records
// nested in the interface. Then register it in HttpClientsConfig.
//
// This is how order-service called inventory on the Saturday the Gachibowli store opened: RestClient.create
// has no timeouts, no default headers and no error mapping, and it is not the auto-configured builder.
@Component
public class InventoryClient {

    public record ReservationRequest(String orderId, String store, String sku, int quantity) {}

    public record Reservation(String reservationId, String orderId, int quantity) {}

    private final RestClient rest;

    public InventoryClient(@Value("${spring.http.serviceclient.inventory.base-url}") String baseUrl) {
        this.rest = RestClient.create(baseUrl);
    }

    public ResponseEntity<Reservation> reserve(ReservationRequest request, String idempotencyKey) {
        return rest.post().uri("/reservations")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Idempotency-Key", idempotencyKey)
                .body(request)
                .retrieve()
                .toEntity(Reservation.class);
    }
}

package in.rasoirush.order.clients;

import java.math.BigDecimal;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

// The three services the saga calls. Base URLs and timeouts: spring.http.serviceclient.<group>.*
public final class Clients {

    private Clients() {
    }

    @HttpExchange(accept = "application/json")
    public interface CatalogueClient {
        record Product(String sku, String name, BigDecimal price) {}

        @GetExchange("/products/{sku}")
        Product product(@PathVariable String sku);
    }

    @HttpExchange(url = "/stores/{storeCode}", accept = "application/json", contentType = "application/json")
    public interface InventoryClient {
        record ReservationRequest(String orderId, String sku, int quantity) {}
        record Reservation(String orderId, String storeCode, String sku, int quantity, String status) {}

        @PostExchange("/reservations")
        Reservation reserve(@PathVariable String storeCode, @RequestBody ReservationRequest request);

        @PostExchange("/reservations/{orderId}/release")
        Reservation release(@PathVariable String storeCode, @PathVariable String orderId);
    }

    @HttpExchange(url = "/payments", accept = "application/json", contentType = "application/json")
    public interface PaymentClient {
        record PaymentRequest(String orderId, String vpa, BigDecimal amount) {}
        record Payment(String orderId, String status, BigDecimal amount, String chargeId) {}

        @PostExchange
        ResponseEntity<Payment> pay(@RequestHeader("Idempotency-Key") String key, @RequestBody PaymentRequest request);

        @PostExchange("/{orderId}/refund")
        Payment refund(@PathVariable String orderId);
    }
}

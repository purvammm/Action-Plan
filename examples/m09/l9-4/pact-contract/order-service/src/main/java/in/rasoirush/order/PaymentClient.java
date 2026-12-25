package in.rasoirush.order;

import java.math.BigDecimal;
import org.springframework.web.client.RestClient;

// order-service's view of payment-service: only the fields order-service actually reads.
public class PaymentClient {

    public record CaptureRequest(String orderNumber, BigDecimal amount, String upiVpa) {
    }

    public record Payment(String paymentId, String status) {
    }

    private final RestClient http;

    public PaymentClient(RestClient http) {
        this.http = http;
    }

    public Payment capture(String orderNumber, BigDecimal amount, String upiVpa) {
        return http.post().uri("/payments")
                .header("Idempotency-Key", orderNumber)
                .body(new CaptureRequest(orderNumber, amount, upiVpa))
                .retrieve()
                .body(Payment.class);
    }
}

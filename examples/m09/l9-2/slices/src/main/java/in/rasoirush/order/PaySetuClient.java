package in.rasoirush.order;

import java.math.BigDecimal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

// Adapter for PaySetu, the UPI provider's sandbox. Built from Boot's auto-configured RestClient.Builder.
@Component
public class PaySetuClient {

    public record CollectRequest(String orderNumber, BigDecimal amount, String upiVpa) {
    }

    public record Collection(String status, String reference) {
    }

    public static class PaySetuUnavailableException extends RuntimeException {
        public PaySetuUnavailableException(HttpStatusCode status) {
            super("PaySetu answered " + status.value());
        }
    }

    private final RestClient http;

    public PaySetuClient(RestClient.Builder builder, @Value("${paysetu.base-url}") String baseUrl) {
        this.http = builder.baseUrl(baseUrl).build();
    }

    public Collection collect(String orderNumber, BigDecimal amount, String upiVpa) {
        return http.post().uri("/v1/collect")
                .header("Idempotency-Key", orderNumber)
                .body(new CollectRequest(orderNumber, amount, upiVpa))
                .retrieve()
                .onStatus(HttpStatusCode::is5xxServerError, (request, response) -> {
                    throw new PaySetuUnavailableException(response.getStatusCode());
                })
                .body(Collection.class);
    }
}

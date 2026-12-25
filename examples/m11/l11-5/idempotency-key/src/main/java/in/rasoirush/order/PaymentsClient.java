package in.rasoirush.order;

import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

// order-service's client for payment-service: 1 s read timeout, then retry (up to 3 attempts)
@Component
public class PaymentsClient {

    private final RestClient rest;

    PaymentsClient(RestClient.Builder builder, @Value("${payment-service.base-url}") String baseUrl) {
        this.rest = builder.baseUrl(baseUrl).build();
    }

    public void payV1(String body) {
        retrying(() -> rest.post().uri("/v1/payments").header("Content-Type", "application/json")
                .body(body).retrieve().toEntity(String.class));
    }

    public void payV2(String key, String body) {
        retrying(() -> rest.post().uri("/v2/payments").header("Content-Type", "application/json")
                .header("Idempotency-Key", key).body(body).retrieve().toEntity(String.class));
    }

    private void retrying(Supplier<ResponseEntity<String>> call) {
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                ResponseEntity<String> response = call.get();
                String replayed = response.getHeaders().getFirst("Idempotent-Replayed");
                System.out.println("  attempt " + attempt + ": " + response.getStatusCode().value() + " " + response.getBody()
                        + (replayed != null ? "  Idempotent-Replayed: " + replayed : ""));
                return;
            } catch (ResourceAccessException e) {
                System.out.println("  attempt " + attempt + ": no answer within 1 s (" + e.getCause().getClass().getSimpleName() + "), retrying");
                pause(200);
            } catch (RestClientResponseException e) {
                String retryAfter = e.getResponseHeaders() == null ? null : e.getResponseHeaders().getFirst("Retry-After");
                System.out.println("  attempt " + attempt + ": " + e.getStatusCode().value() + " " + e.getResponseBodyAsString()
                        + (retryAfter != null ? ", Retry-After: " + retryAfter : ""));
                if (retryAfter == null) {
                    return;
                }
                pause(Long.parseLong(retryAfter) * 1000);
            }
        }
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

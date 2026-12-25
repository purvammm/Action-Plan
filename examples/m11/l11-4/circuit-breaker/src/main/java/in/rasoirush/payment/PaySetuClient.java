package in.rasoirush.payment;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class PaySetuClient {

    private final RestClient rest;

    PaySetuClient(RestClient.Builder builder, @Value("${paysetu.base-url}") String baseUrl) {
        this.rest = builder.baseUrl(baseUrl)
                .defaultStatusHandler(s -> s.value() == 402, (req, res) -> {
                    throw new PaymentDeclinedException("PaySetu declined the payment");
                })
                .defaultStatusHandler(HttpStatusCode::is5xxServerError, (req, res) -> {
                    throw new PaySetuUnavailableException("PaySetu answered " + res.getStatusCode().value());
                })
                .build();
    }

    @CircuitBreaker(name = "paysetu", fallbackMethod = "pending")
    public String charge(String orderId, String vpa, BigDecimal amount) {
        rest.post().uri("/paysetu/v1/charges")
                .body(Map.of("orderId", orderId, "vpa", vpa, "amount", amount.toPlainString()))
                .retrieve().toBodilessEntity();
        return "CAPTURED";
    }

    // Fallbacks match by exception type, like catch blocks. PaymentDeclinedException has none: it propagates.
    String pending(String orderId, String vpa, BigDecimal amount, CallNotPermittedException e) {
        return "PENDING (circuit open, PaySetu not called)";
    }

    String pending(String orderId, String vpa, BigDecimal amount, PaySetuUnavailableException e) {
        return "PENDING (" + e.getMessage() + ")";
    }
}

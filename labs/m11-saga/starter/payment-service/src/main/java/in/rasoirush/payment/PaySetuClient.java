package in.rasoirush.payment;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Map;

import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * payment-service's client for PaySetu, the UPI provider. A timeout on every call; Resilience4j retries
 * with jittered back-off and a circuit breaker around it (payment-service.properties). The idempotency key
 * travels with every attempt, so PaySetu can tell a retry from a new payment.
 */
@Component
public class PaySetuClient {

    public record Charge(String status, String chargeId) {}                // CAPTURED or PENDING

    private final RestClient rest;

    PaySetuClient(RestClient.Builder builder, @Value("${paysetu.base-url}") String baseUrl,
            @Value("${paysetu.connect-timeout:200ms}") Duration connect, @Value("${paysetu.read-timeout:1s}") Duration read) {
        this.rest = builder.baseUrl(baseUrl)
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().withHttpClientCustomizer(c -> c.version(java.net.http.HttpClient.Version.HTTP_1_1))
                        .build(HttpClientSettings.defaults().withTimeouts(connect, read)))
                .defaultStatusHandler(status -> status.value() == 402, (request, response) -> {
                    throw new PaymentDeclinedException("PaySetu declined the payment");
                })
                .defaultStatusHandler(HttpStatusCode::is5xxServerError, (request, response) -> {
                    throw new PaySetuUnavailableException("PaySetu answered " + response.getStatusCode().value());
                })
                .build();
    }

    @Retry(name = "paysetu")
    @CircuitBreaker(name = "paysetu")
    public Charge charge(String orderId, String vpa, BigDecimal amount, String idempotencyKey) {
        var call = rest.post().uri("/paysetu/v1/charges")
                .body(Map.of("orderId", orderId, "vpa", vpa, "amount", amount.toPlainString()));
        if (idempotencyKey != null) {
            call = call.header("Idempotency-Key", idempotencyKey);
        }
        return call.retrieve().body(Charge.class);
    }

    @Retry(name = "paysetu")
    @CircuitBreaker(name = "paysetu")
    public Charge status(String idempotencyKey) {
        return rest.get().uri("/paysetu/v1/charges/{key}", idempotencyKey).retrieve().body(Charge.class);
    }

    @Retry(name = "paysetu")
    @CircuitBreaker(name = "paysetu")
    public Charge refund(String orderId, String chargeId, String idempotencyKey) {
        return rest.post().uri("/paysetu/v1/refunds").header("Idempotency-Key", idempotencyKey)
                .body(Map.of("orderId", orderId, "chargeId", chargeId == null ? "" : chargeId))
                .retrieve().body(Charge.class);
    }
}

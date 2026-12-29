package in.rasoirush.checkout;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/** PaySetu, the UPI provider: a 1 s read timeout and up to three attempts when no answer comes. */
@Component
public class PaySetuClient {

    record Charge(String status, String chargeId) {}

    private final RestClient rest;

    PaySetuClient(RestClient.Builder builder, @Value("${paysetu.base-url}") String baseUrl) {
        this.rest = builder.baseUrl(baseUrl)
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().withHttpClientCustomizer(c -> c.version(java.net.http.HttpClient.Version.HTTP_1_1))
                        .build(HttpClientSettings.defaults().withTimeouts(Duration.ofMillis(200), Duration.ofSeconds(1))))
                .build();
    }

    /** CAPTURED or DECLINED. The idempotency key, when given, travels with every attempt. */
    public String charge(String orderId, String vpa, BigDecimal amount, String idempotencyKey) {
        for (int attempt = 1; ; attempt++) {
            try {
                var call = rest.post().uri("/paysetu/v1/charges").body(Map.of("orderId", orderId, "vpa", vpa, "amount", amount.toPlainString()));
                if (idempotencyKey != null) {
                    call = call.header("Idempotency-Key", idempotencyKey);
                }
                return call.retrieve().body(Charge.class).status();
            } catch (HttpClientErrorException e) {
                if (e.getStatusCode().value() == 402) {
                    return "DECLINED";                                  // a correct "no": never retried
                }
                throw e;
            } catch (ResourceAccessException e) {
                if (attempt == 3) {
                    throw e;
                }
                sleep(200L * attempt);                                  // no answer within 1 s: try again
            }
        }
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

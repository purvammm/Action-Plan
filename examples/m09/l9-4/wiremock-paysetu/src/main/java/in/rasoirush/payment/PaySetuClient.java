package in.rasoirush.payment;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

// Sends a UPI collect request to PaySetu. The final result arrives later through a signed callback.
@Component
public class PaySetuClient {

    public enum Outcome { ACCEPTED, UNAVAILABLE, UNKNOWN }

    public record CollectResult(Outcome outcome, String reference) {
    }

    record Ack(String reference, String status) {
    }

    private final RestClient http;
    private final byte[] secret;

    public PaySetuClient(RestClient.Builder builder, PaySetuProperties properties) {
        this.http = builder.baseUrl(properties.baseUrl()).build();
        this.secret = properties.signingSecret().getBytes(StandardCharsets.UTF_8);
    }

    public CollectResult collect(String orderNumber, BigDecimal amount, String upiVpa) {
        String body = """
                {"orderNumber":"%s","amount":"%s","upiVpa":"%s"}""".formatted(orderNumber, amount, upiVpa);
        for (int attempt = 1; ; attempt++) {
            try {
                Ack ack = http.post().uri("/v1/collect")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", orderNumber)
                        .header("X-PaySetu-Signature", sign(body))
                        .body(body)
                        .retrieve()
                        .body(Ack.class);
                return new CollectResult(Outcome.ACCEPTED, ack.reference());
            }
            catch (HttpServerErrorException.ServiceUnavailable rejected) {
                // PaySetu refused before processing: safe to retry once with the same key.
                if (attempt == 2) {
                    return new CollectResult(Outcome.UNAVAILABLE, null);
                }
            }
            catch (ResourceAccessException ioFailure) {
                // Timeout or dropped connection after sending: the collect may exist. Never resend blindly;
                // wait for the callback or ask PaySetu for the status of this order.
                return new CollectResult(Outcome.UNKNOWN, null);
            }
        }
    }

    String sign(String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        }
        catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}

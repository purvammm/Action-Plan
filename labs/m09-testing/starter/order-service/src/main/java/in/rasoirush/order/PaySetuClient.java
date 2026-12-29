package in.rasoirush.order;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import in.rasoirush.order.domain.Checkout.CollectOutcome;
import in.rasoirush.order.domain.Checkout.PaymentRequest;
import in.rasoirush.order.domain.Ports.PaymentGateway;

/** Sends a UPI collect request to PaySetu. The final result arrives later, as a signed callback. */
@Component
class PaySetuClient implements PaymentGateway {

    private final RestClient http;
    private final PaySetuProperties properties;

    PaySetuClient(RestClient.Builder builder, PaySetuProperties properties) {
        this.http = builder.baseUrl(properties.baseUrl()).build();
        this.properties = properties;
    }

    @Override
    public CollectOutcome collect(PaymentRequest request) {
        String body = """
                {"orderNumber":"%s","amount":"%s","upiVpa":"%s"}""".formatted(
                request.orderNumber(), request.amount().toPlainString(), request.upiVpa());
        try {
            return http.post().uri("/v1/collect")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Idempotency-Key", request.idempotencyKey())
                    .header(PaySetuSignatures.HEADER, PaySetuSignatures.sign(properties.signingSecret(), body))
                    .body(body)
                    .exchange((req, response) -> switch (response.getStatusCode().value()) {
                        case 202 -> CollectOutcome.PENDING;
                        case 422 -> CollectOutcome.DECLINED;   // for example an unknown VPA
                        default -> CollectOutcome.UNKNOWN;
                    });
        } catch (ResourceAccessException timeoutOrReset) {
            // The request may have reached PaySetu: never resend it; the callback will tell.
            return CollectOutcome.UNKNOWN;
        }
    }
}

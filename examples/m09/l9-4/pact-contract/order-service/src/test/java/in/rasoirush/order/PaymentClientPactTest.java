package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.consumer.MockServer;
import au.com.dius.pact.consumer.dsl.PactDslJsonBody;
import au.com.dius.pact.consumer.dsl.PactDslWithProvider;
import au.com.dius.pact.consumer.junit5.PactConsumerTestExt;
import au.com.dius.pact.consumer.junit5.PactTestFor;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.core.model.annotations.Pact;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.web.client.RestClient;

@ExtendWith(PactConsumerTestExt.class)
@PactTestFor(providerName = "payment-service")
class PaymentClientPactTest {

    // The contract: what order-service sends, and the parts of the reply it relies on.
    @Pact(consumer = "order-service")
    V4Pact captureForAnanya(PactDslWithProvider builder) {
        return builder
                .given("PaySetu will capture a UPI collect for ananya@paysetu")
                .uponReceiving("a capture request for order RR-PNQ-2027-000123")
                    .method("POST").path("/payments")
                    .headers(Map.of("Content-Type", "application/json", "Idempotency-Key", "RR-PNQ-2027-000123"))
                    .body(new PactDslJsonBody()
                            .stringValue("orderNumber", "RR-PNQ-2027-000123")
                            .decimalType("amount", new BigDecimal("85.00"))
                            .stringValue("upiVpa", "ananya@paysetu"))
                .willRespondWith()
                    .status(201)
                    .body(new PactDslJsonBody()
                            .stringMatcher("paymentId", "pay_[0-9a-z]{8}", "pay_7f3a91c2")
                            .stringValue("status", "CAPTURED"))
                .toPact(V4Pact.class);
    }

    @Test
    void capturesThePayment(MockServer paymentService) {
        PaymentClient client = new PaymentClient(RestClient.builder().baseUrl(paymentService.getUrl()).build());

        PaymentClient.Payment payment = client.capture("RR-PNQ-2027-000123", new BigDecimal("85.00"), "ananya@paysetu");

        assertThat(payment.status()).isEqualTo("CAPTURED");
    }
}

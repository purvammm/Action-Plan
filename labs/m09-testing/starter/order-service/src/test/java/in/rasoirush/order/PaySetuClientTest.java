package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

import java.math.BigDecimal;

import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.restclient.test.autoconfigure.RestClientTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;

import in.rasoirush.order.domain.Checkout.CollectOutcome;
import in.rasoirush.order.domain.Checkout.PaymentRequest;

/** The PaySetu adapter against a mock server bound to its RestClient: what it sends, how it reads answers. */
@RestClientTest(components = PaySetuClient.class, properties = {
        "paysetu.base-url=https://sandbox.paysetu.example", "paysetu.signing-secret=test-only-secret" })
class PaySetuClientTest {

    static final String COLLECT = "https://sandbox.paysetu.example/v1/collect";
    static final PaymentRequest ANANYA = new PaymentRequest("RR-PNQ-2027-000123", new BigDecimal("95.00"),
            "ananya@paysetu", "RR-PNQ-2027-000123");

    @TestConfiguration(proxyBeanMethods = false)
    @EnableConfigurationProperties(PaySetuProperties.class)
    static class Properties {
    }

    @Autowired
    MockRestServiceServer paySetu;

    @Autowired
    PaySetuClient client;

    @Test
    void aCollectIsSignedAndKeyedByTheOrderNumber() {
        paySetu.expect(requestTo(COLLECT))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Idempotency-Key", "RR-PNQ-2027-000123"))
                .andExpect(header(PaySetuSignatures.HEADER, Matchers.matchesPattern("[0-9a-f]{64}")))
                .andExpect(jsonPath("$.amount").value("95.00"))
                .andRespond(withStatus(HttpStatus.ACCEPTED).contentType(MediaType.APPLICATION_JSON)
                        .body("""
                                {"reference": "PS-7781", "status": "PENDING"}"""));

        assertThat(client.collect(ANANYA)).isEqualTo(CollectOutcome.PENDING);
        paySetu.verify();
    }

    @Test
    void anUnknownVpaIsDeclined() {
        paySetu.expect(requestTo(COLLECT)).andRespond(withStatus(HttpStatus.UNPROCESSABLE_CONTENT));

        assertThat(client.collect(ANANYA)).isEqualTo(CollectOutcome.DECLINED);
    }
}

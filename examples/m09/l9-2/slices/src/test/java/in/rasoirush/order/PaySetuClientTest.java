package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServiceUnavailable;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import in.rasoirush.order.PaySetuClient.PaySetuUnavailableException;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.restclient.test.autoconfigure.RestClientTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;

@RestClientTest(PaySetuClient.class)   // the client bean, a RestClient.Builder and a mock server bound to it
class PaySetuClientTest {

    static final String COLLECT = "https://sandbox.paysetu.example/v1/collect";

    @Autowired MockRestServiceServer paySetu;
    @Autowired PaySetuClient client;

    @Test
    void slice(@Autowired ApplicationContext context) {
        SliceReport.print("@RestClientTest", context);
    }

    @Test
    void sendsTheOrderNumberAsIdempotencyKey() {
        paySetu.expect(requestTo(COLLECT))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Idempotency-Key", "RR-PNQ-2027-000123"))
                .andExpect(jsonPath("$.amount").value(85.00))
                .andRespond(withSuccess("""
                        {"status": "CAPTURED", "reference": "PS-7781"}""", MediaType.APPLICATION_JSON));

        var collection = client.collect("RR-PNQ-2027-000123", new BigDecimal("85.00"), "ananya@paysetu");

        assertThat(collection.reference()).isEqualTo("PS-7781");
        paySetu.verify();
    }

    @Test
    void turnsA503IntoPaySetuUnavailable() {
        paySetu.expect(requestTo(COLLECT)).andRespond(withServiceUnavailable());

        assertThatThrownBy(() -> client.collect("RR-PNQ-2027-000123", new BigDecimal("85.00"), "ananya@paysetu"))
                .isInstanceOf(PaySetuUnavailableException.class)
                .hasMessage("PaySetu answered 503");
    }
}

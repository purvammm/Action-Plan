package in.rasoirush.payment;

import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.wiremock.spring.ConfigureWireMock;
import org.wiremock.spring.EnableWireMock;
import org.wiremock.spring.InjectWireMock;

// PaySetu is WireMock with the platform's own stub mappings, so the tests and the stack agree.
@SpringBootTest(properties = {"spring.flyway.default-schema=payment_test", "spring.datasource.hikari.schema=payment_test"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@EnableWireMock(@ConfigureWireMock(name = "paysetu", baseUrlProperties = "spring.http.serviceclient.paysetu.base-url",
        filesUnderDirectory = "../infra/paysetu"))
class PaymentApiTest {

    @Autowired
    MockMvcTester mvc;

    @InjectWireMock("paysetu")
    WireMockServer paySetu;

    String order;

    @BeforeEach
    void newOrder() {
        order = "RR-PNQ-TEST-" + UUID.randomUUID().toString().substring(0, 8);
        paySetu.resetScenarios();
    }

    private MockMvcTester.MockMvcRequestBuilder pay(String key, String vpa, String amount) {
        return mvc.post().uri("/payments").header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                .content("{\"orderId\": \"" + order + "\", \"vpa\": \"" + vpa + "\", \"amount\": " + amount + "}");
    }

    private int charges() {
        return paySetu.countRequestsMatching(postRequestedFor(urlPathEqualTo("/paysetu/v1/charges"))
                .withHeader("Idempotency-Key", equalTo(order)).build()).getCount();
    }

    @Test
    void aRetryIsReplayedWithoutCallingPaySetuAgain() {
        assertThat(pay(order, "ananya@upi", "60.00")).hasStatus(HttpStatus.CREATED)
                .bodyJson().extractingPath("$.status").isEqualTo("CAPTURED");
        assertThat(pay(order, "ananya@upi", "60.00")).hasStatus(HttpStatus.OK).hasHeader("Idempotent-Replayed", "true");
        assertThat(charges()).isEqualTo(1);
    }

    @Test
    void aTimeoutStaysPendingAndTheRetryCapturesUnderTheSameKey() {
        assertThat(pay(order, "meera@upi", "30.00")).hasStatus(HttpStatus.ACCEPTED)
                .bodyJson().extractingPath("$.status").isEqualTo("PENDING");
        assertThat(pay(order, "meera@upi", "30.00")).hasStatus(HttpStatus.OK)
                .bodyJson().extractingPath("$.chargeId").isEqualTo("PSU-" + order);
        assertThat(charges()).isEqualTo(2);
    }

    @Test
    void aSecondKeyForTheSameOrderIsRefusedBeforePaySetu() {
        assertThat(pay(order, "rohan@upi", "90.00")).hasStatus(HttpStatus.CREATED);
        assertThat(pay("another-key-" + order, "rohan@upi", "90.00")).hasStatus(HttpStatus.CONFLICT);
        assertThat(charges()).isEqualTo(1);
    }

    @Test
    void aDeclinedPaymentIs402AndCanBeRefundedAsANoOp() {
        assertThat(pay(order, "blocked.payer@upi", "60.00")).hasStatus(HttpStatus.PAYMENT_REQUIRED)
                .bodyJson().extractingPath("$.paymentStatus").isEqualTo("DECLINED");
        assertThat(mvc.post().uri("/payments/{order}/refund", order)).hasStatusOk()
                .bodyJson().extractingPath("$.status").isEqualTo("DECLINED");
    }

    @Test
    void aCapturedPaymentIsRefundedOnce() {
        assertThat(pay(order, "ananya@upi", "60.00")).hasStatus(HttpStatus.CREATED);
        assertThat(mvc.post().uri("/payments/{order}/refund", order)).hasStatusOk()
                .bodyJson().extractingPath("$.status").isEqualTo("REFUNDED");
        assertThat(mvc.post().uri("/payments/{order}/refund", order)).hasStatusOk();
        assertThat(paySetu.countRequestsMatching(postRequestedFor(urlPathEqualTo("/paysetu/v1/refunds"))
                .withHeader("Idempotency-Key", equalTo("refund-" + order)).build()).getCount()).isEqualTo(1);
    }
}

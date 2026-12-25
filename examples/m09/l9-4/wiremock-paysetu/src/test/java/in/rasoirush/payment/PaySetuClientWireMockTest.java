package in.rasoirush.payment;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matching;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.serviceUnavailable;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.stubbing.Scenario.STARTED;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.http.Fault;
import in.rasoirush.payment.PaySetuClient.CollectResult;
import in.rasoirush.payment.PaySetuClient.Outcome;
import java.math.BigDecimal;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.wiremock.spring.ConfigureWireMock;
import org.wiremock.spring.EnableWireMock;
import org.wiremock.spring.InjectWireMock;

@SpringBootTest(webEnvironment = WebEnvironment.NONE, properties = "paysetu.signing-secret=test-only-secret")
@EnableWireMock(@ConfigureWireMock(name = "paysetu", baseUrlProperties = "paysetu.base-url"))
@TestMethodOrder(MethodOrderer.MethodName.class)
class PaySetuClientWireMockTest {

    static final BigDecimal TOTAL = new BigDecimal("85.00");

    @InjectWireMock("paysetu") WireMockServer paySetu;   // a real HTTP server on a random port
    @Autowired PaySetuClient client;

    @Test
    void a_acceptedCollectIsSignedAndKeyedByOrder(@Autowired ClientHttpRequestFactoryBuilder<?> factory) {
        paySetu.stubFor(post("/v1/collect").willReturn(okJson("""
                {"reference": "PS-7781", "status": "PENDING"}""").withStatus(202)));

        CollectResult result = client.collect("RR-PNQ-2027-000123", TOTAL, "ananya@paysetu");

        assertThat(result).isEqualTo(new CollectResult(Outcome.ACCEPTED, "PS-7781"));
        paySetu.verify(1, postRequestedFor(urlEqualTo("/v1/collect"))
                .withHeader("Idempotency-Key", equalTo("RR-PNQ-2027-000123"))
                .withHeader("X-PaySetu-Signature", matching("[0-9a-f]{64}"))
                .withRequestBody(matchingJsonPath("$.amount", equalTo("85.00"))));
        report("202 Accepted", result, factory);
    }

    @Test
    void b_a503IsRetriedOnceWithTheSameKey() {
        paySetu.stubFor(post("/v1/collect").inScenario("busy").whenScenarioStateIs(STARTED)
                .willReturn(serviceUnavailable()).willSetStateTo("recovered"));
        paySetu.stubFor(post("/v1/collect").inScenario("busy").whenScenarioStateIs("recovered")
                .willReturn(okJson("""
                        {"reference": "PS-7782", "status": "PENDING"}""").withStatus(202)));

        CollectResult result = client.collect("RR-PNQ-2027-000124", TOTAL, "rohan@paysetu");

        assertThat(result.outcome()).isEqualTo(Outcome.ACCEPTED);
        paySetu.verify(2, postRequestedFor(urlEqualTo("/v1/collect"))
                .withHeader("Idempotency-Key", equalTo("RR-PNQ-2027-000124")));
        report("503, then 202", result, null);
    }

    @Test
    void c_aSlowReplyIsUnknownAndNeverResent() {
        paySetu.stubFor(post("/v1/collect").willReturn(okJson("""
                {"reference": "PS-7783", "status": "PENDING"}""").withStatus(202).withFixedDelay(2_000)));

        CollectResult result = client.collect("RR-HYD-2027-000125", TOTAL, "meera@paysetu");

        assertThat(result.outcome()).isEqualTo(Outcome.UNKNOWN);   // the 1 s read timeout fired first
        paySetu.verify(1, postRequestedFor(urlEqualTo("/v1/collect")));
        report("202 after 2 s", result, null);
    }

    @Test
    void d_aDroppedConnectionIsUnknownToo() {
        paySetu.stubFor(post("/v1/collect").willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

        CollectResult result = client.collect("RR-HYD-2027-000126", TOTAL, "meera@paysetu");

        assertThat(result.outcome()).isEqualTo(Outcome.UNKNOWN);
        paySetu.verify(1, postRequestedFor(urlEqualTo("/v1/collect")));
        report("connection reset", result, null);
    }

    private void report(String paySetuDid, CollectResult result, ClientHttpRequestFactoryBuilder<?> factory) {
        System.out.printf(">> PaySetu: %-17s -> %-8s requests received: %d%s%n", paySetuDid, result.outcome(),
                paySetu.getAllServeEvents().size(),
                factory == null ? "" : "   (HTTP client: " + factory.getClass().getSimpleName() + ")");
    }
}

package in.rasoirush.order;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.delete;
import static com.github.tomakehurst.wiremock.client.WireMock.deleteRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathMatching;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.wiremock.webhooks.Webhooks.webhook;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.wiremock.spring.ConfigureWireMock;
import org.wiremock.spring.EnableWireMock;
import org.wiremock.spring.InjectWireMock;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.http.RequestMethod;

/**
 * The whole service on a random port with PostgreSQL, while WireMock plays inventory-service and the
 * PaySetu sandbox. PaySetu answers a collect with 202 and calls back later with a signed webhook, as
 * the real sandbox does; Awaitility waits for the callback instead of sleeping.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "spring.main.banner-mode=off",
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR",
        "paysetu.webhook-secret=test-only-webhook-secret" })
@AutoConfigureRestTestClient
@EnableWireMock({
        @ConfigureWireMock(name = "paysetu", baseUrlProperties = "paysetu.base-url"),
        @ConfigureWireMock(name = "inventory", baseUrlProperties = "inventory.base-url") })
@Import({ ContainersConfig.class, TestClock.class })
class CheckoutFlowIT {

    static final String CART = OrderControllerTest.ANANYAS_CART;

    @InjectWireMock("paysetu")
    WireMockServer paySetu;

    @InjectWireMock("inventory")
    WireMockServer inventory;

    @Autowired
    RestTestClient http;

    @Autowired
    JdbcClient jdbc;

    @LocalServerPort
    int port;

    @Value("${paysetu.webhook-secret}")
    String webhookSecret;

    @BeforeEach
    void stockIsThere() {
        inventory.stubFor(post(urlPathMatching("/stores/[A-Z-]+/reservations"))
                .willReturn(aResponse().withStatus(201).withHeader("Content-Type", "application/json")
                        .withBody("{\"reservationId\": 1}")));
        inventory.stubFor(delete(urlPathMatching("/stores/[A-Z-]+/reservations/RR-[A-Z]+-[0-9]+-[0-9]+"))
                .willReturn(aResponse().withStatus(204)));
    }

    @Test
    void aCaptureWithinTheWindowConfirmsTheOrder() {
        String order = placeOrderAndCallBack(501, "CAPTURED", "2027-10-25T13:42:00Z");   // 2 minutes after placing

        awaitStatus(order, "CONFIRMED");
    }

    // STEP 5: PaySetu captures the money 11 minutes after the order: too late for the 20-minute promise.
    @Test
    void aLateCaptureMeansARefundNotAConfirmation() {
        String order = placeOrderAndCallBack(502, "CAPTURED", "2027-10-25T13:51:00Z");

        awaitStatus(order, "REFUND_DUE");
    }

    @Test
    void aFailedPaymentCancelsTheOrderAndReleasesTheStock() {
        String order = placeOrderAndCallBack(503, "FAILED", "2027-10-25T13:41:00Z");

        awaitStatus(order, "CANCELLED");
        inventory.verify(1, deleteRequestedFor(urlEqualTo("/stores/PNQ-BANER/reservations/" + order)));
    }

    @Test
    void aSlowCollectStaysPendingAndIsNeverSentTwice() {
        paySetu.stubFor(post("/v1/collect").willReturn(aResponse().withStatus(202).withFixedDelay(2_000)));

        String order = place(504);

        assertThat(status(order)).isEqualTo("PAYMENT_PENDING");   // the 1 s read timeout fired first
        paySetu.verify(1, postRequestedFor(urlEqualTo("/v1/collect")));
        System.out.printf(">> PaySetu answered after 2 s: %s stays PAYMENT_PENDING, collect requests sent: %d%n",
                order, paySetu.findAll(postRequestedFor(urlEqualTo("/v1/collect"))).size());
    }

    @Test
    void aCallbackWithAForgedSignatureChangesNothing() {
        paySetu.stubFor(post("/v1/collect").willReturn(aResponse().withStatus(202)));
        String order = place(505);

        http.post().uri("/payments/paysetu/callback").contentType(MediaType.APPLICATION_JSON)
                .header(PaySetuSignatures.HEADER, "0".repeat(64))
                .body(callback(order, "CAPTURED", "2027-10-25T13:42:00Z"))
                .exchange()
                .expectStatus().isUnauthorized();

        assertThat(status(order)).isEqualTo("PAYMENT_PENDING");
        System.out.printf(">> forged callback for %s: 401, order stays PAYMENT_PENDING%n", order);
    }

    /** Stubs PaySetu: 202 at once, then its signed callback 300 ms later, and places Ananya's order. */
    private String placeOrderAndCallBack(int number, String status, String capturedAt) {
        String order = "RR-PNQ-2027-%06d".formatted(number);
        String body = callback(order, status, capturedAt);
        paySetu.stubFor(post("/v1/collect")
                .willReturn(aResponse().withStatus(202).withHeader("Content-Type", "application/json")
                        .withBody("{\"reference\": \"PS-7781\", \"status\": \"PENDING\"}"))
                .withServeEventListener("webhook", webhook()
                        .withMethod(RequestMethod.POST)
                        .withUrl("http://localhost:" + port + "/payments/paysetu/callback")
                        .withHeader("Content-Type", "application/json")
                        .withHeader(PaySetuSignatures.HEADER, PaySetuSignatures.sign(webhookSecret, body))
                        .withBody(body)
                        .withFixedDelay(300)));
        assertThat(place(number)).isEqualTo(order);
        return order;
    }

    /** Places Ananya's order, numbered exactly so that the callback can name it in advance. */
    private String place(int number) {
        jdbc.sql("delete from orders where order_number = ?").param("RR-PNQ-2027-%06d".formatted(number)).update();
        jdbc.sql("select setval('order_number_seq', ?, false)").param(number).query(Long.class).single();
        return http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).body(CART).exchange()
                .expectStatus().isCreated()
                .returnResult(OrderView.class).getResponseBody().orderNumber();
    }

    private void awaitStatus(String order, String expected) {
        long started = System.nanoTime();
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(status(order)).isEqualTo(expected));
        System.out.printf(">> callback for %s arrived: %s after %d ms%n", order, expected,
                (System.nanoTime() - started) / 1_000_000);
    }

    private String status(String order) {
        return http.get().uri("/orders/{orderNumber}", order).exchange()
                .expectStatus().isOk()
                .returnResult(OrderView.class).getResponseBody().status().name();
    }

    private static String callback(String order, String status, String capturedAt) {
        return """
                {"orderNumber":"%s","reference":"PS-7781","status":"%s","capturedAt":"%s"}""".formatted(order, status, capturedAt);
    }
}

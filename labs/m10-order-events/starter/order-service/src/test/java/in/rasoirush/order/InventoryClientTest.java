package in.rasoirush.order;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.lang.reflect.Proxy;

import com.github.tomakehurst.wiremock.WireMockServer;
import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.web.client.ResourceAccessException;
import org.wiremock.spring.InjectWireMock;

/** The InventoryClient proxy over a real socket to WireMock: headers, error mapping and the read timeout. */
@OrderServiceTest
class InventoryClientTest {

    private static final String RESERVED = """
            {"reservationId":"RES-1","orderId":"RR-PNQ-2027-000123","quantity":2}""";

    @Autowired InventoryClient inventory;
    @Autowired ApplicationContext context;
    @InjectWireMock WireMockServer wireMock;

    @Test
    void isAnHttpInterfaceProxyInTheInventoryGroup() {
        String[] names = context.getBeanNamesForType(InventoryClient.class);
        boolean proxy = Proxy.isProxyClass(inventory.getClass());
        LabReport.put("inventory_bean", String.join(" ", names));
        LabReport.put("jdk_proxy", proxy);

        assertThat(names).as("InventoryClient beans").containsExactly("inventory#in.rasoirush.order.InventoryClient");
        assertThat(proxy).as("InventoryClient is a JDK proxy made by HttpServiceProxyFactory").isTrue();
    }

    @Test
    void sendsTheIdempotencyKeyAndTheCallerHeader() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json").withBody(RESERVED)));

        var created = inventory.reserve(new ReservationRequest("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0042", 2),
                "8e03978e-40d5-43e8-bc93-6894a57f9324");

        assertThat(created.getStatusCode().value()).isEqualTo(201);
        assertThat(created.getBody().reservationId()).isEqualTo("RES-1");
        wireMock.verify(postRequestedFor(urlEqualTo("/reservations"))
                .withHeader("Idempotency-Key", equalTo("8e03978e-40d5-43e8-bc93-6894a57f9324"))
                .withHeader("X-Caller", equalTo("order-service"))
                .withRequestBody(equalToJson("""
                        {"orderId":"RR-PNQ-2027-000123","store":"PNQ-BANER","sku":"RR-SKU-0042","quantity":2}""")));
    }

    @Test
    void mapsInsufficientStockToOutOfStockException() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(409)
                .withHeader("Content-Type", "application/problem+json").withBody("""
                        {"type":"https://api.rasoirush.in/problems/insufficient-stock","status":409,
                         "detail":"Only 42 left of RR-SKU-0042 at PNQ-BANER","available":42}""")));

        assertThatThrownBy(() -> inventory.reserve(
                new ReservationRequest("RR-PNQ-2027-000124", "PNQ-BANER", "RR-SKU-0042", 50), "key-000124"))
                .isInstanceOfSatisfying(OutOfStockException.class, e -> assertThat(e.available()).isEqualTo(42));
    }

    @Test
    void mapsServerErrorsToInventoryUnavailable() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(503).withHeader("Retry-After", "5")));

        assertThatThrownBy(() -> inventory.reserve(
                new ReservationRequest("RR-BLR-2027-000125", "BLR-HSR", "RR-SKU-0042", 1), "key-000125"))
                .isInstanceOfSatisfying(InventoryUnavailableException.class, e -> assertThat(e.retryAfter()).isEqualTo("5"));
    }

    @Test
    void theReadTimeoutCutsOffASlowInventory() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json").withBody(RESERVED).withFixedDelay(1000)));

        long start = System.nanoTime();
        Throwable thrown = catchAll(() -> inventory.reserve(
                new ReservationRequest("RR-HYD-2027-000126", "HYD-GACHI", "RR-SKU-0042", 1), "key-000126"));
        long millis = (System.nanoTime() - start) / 1_000_000;
        LabReport.put("client_slow_inventory_ms", millis);
        System.out.printf(">> a 1 s inventory answer: %s after %d ms%n",
                thrown == null ? "accepted" : thrown.getClass().getSimpleName(), millis);
        SlowAnswers.letFinish(start, 1000);

        assertThat(thrown).as("a 1 s answer must hit the group's read timeout").isInstanceOf(ResourceAccessException.class);
        assertThat(millis).as("milliseconds until the client gave up").isLessThan(1000);
    }

    private static Throwable catchAll(Runnable call) {
        try {
            call.run();
            return null;
        } catch (RuntimeException e) {
            return e;
        }
    }
}

package in.rasoirush.order;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import com.github.tomakehurst.wiremock.WireMockServer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.wiremock.spring.InjectWireMock;

/** POST /orders end to end: inventory over HTTP (WireMock), OrderPlaced on the real order-events topic. */
@OrderServiceTest
class OrderApiTest {

    private static final String RESERVED = """
            {"reservationId":"RES-7","orderId":"x","quantity":2}""";

    @LocalServerPort int port;
    RestTestClient http;
    @Autowired OrderEventsProbe probe;
    @InjectWireMock WireMockServer wireMock;

    @BeforeEach
    void client() {
        http = TestHttp.client(port);
    }

    @Test
    void placesAnOrderAndPublishesOrderPlacedKeyedByItsId() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json").withBody(RESERVED)));
        String orderId = "RR-PNQ-2027-" + sixDigits();

        try (var watch = probe.watch()) {
            http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON)
                    .body(order(orderId, "PNQ-BANER", 2))
                    .exchange()
                    .expectStatus().isCreated()
                    .expectHeader().location("/orders/" + orderId)
                    .expectBody()
                    .jsonPath("$.orderId").isEqualTo(orderId)
                    .jsonPath("$.status").isEqualTo("PLACED")
                    .jsonPath("$.total").isEqualTo(60.00);

            ConsumerRecord<String, String> record = watch.find(orderId, Duration.ofSeconds(10)).orElse(null);
            LabReport.put("record_found", record != null);
            LabReport.put("record_key", record == null ? "none" : String.valueOf(record.key()));
            System.out.printf(">> OrderPlaced for %s: key %s, partition %s%n", orderId,
                    record == null ? "-" : record.key(), record == null ? "-" : record.partition());

            assertThat(record).as("an OrderPlaced record for " + orderId + " on order-events").isNotNull();
            assertThat(record.key()).as("record key").isEqualTo(orderId);
            assertThat(record.value()).contains("\"eventId\":\"").contains("\"total\":60.00").contains("\"phone\":\"+919000000123\"");
        }
    }

    @Test
    void outOfStockIs409AndPublishesNothing() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(409)
                .withHeader("Content-Type", "application/problem+json").withBody("""
                        {"type":"https://api.rasoirush.in/problems/insufficient-stock","status":409,
                         "detail":"Only 1 left of RR-SKU-0042 at PNQ-BANER","available":1}""")));
        String orderId = "RR-PNQ-2027-" + sixDigits();

        try (var watch = probe.watch()) {
            var result = http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).body(order(orderId, "PNQ-BANER", 2))
                    .exchange()
                    .returnResult(String.class);
            int status = result.getStatus().value();
            boolean published = watch.find(orderId, Duration.ofSeconds(2)).isPresent();
            LabReport.put("out_of_stock_status", status);
            LabReport.put("out_of_stock_published", published);

            assertThat(status).as("status when inventory answered 409 insufficient-stock").isEqualTo(409);
            assertThat(result.getResponseHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON);
            assertThat(result.getResponseBody()).contains("https://api.rasoirush.in/problems/insufficient-stock").contains("\"available\":1");
            assertThat(published).as("OrderPlaced for a refused order").isFalse();
        }
    }

    @Test
    void inventoryServerErrorIs503WithRetryAfter() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(503).withHeader("Retry-After", "5")));

        var result = http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).body(order("RR-BLR-2027-" + sixDigits(), "BLR-HSR", 1))
                .exchange()
                .returnResult(String.class);
        int status = result.getStatus().value();
        LabReport.put("inventory_503_status", status);
        LabReport.put("inventory_503_retry_after", result.getResponseHeaders().getFirst("Retry-After"));

        assertThat(status).as("status when inventory answered 503").isEqualTo(503);
        assertThat(result.getResponseHeaders().getFirst("Retry-After")).isEqualTo("5");
        assertThat(result.getResponseBody()).contains("https://api.rasoirush.in/problems/inventory-unavailable");
    }

    @Test
    void aSlowInventoryIs503WithinTheBudget() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json").withBody(RESERVED).withFixedDelay(1000)));
        String orderId = "RR-HYD-2027-" + sixDigits();

        try (var watch = probe.watch()) {
            long start = System.nanoTime();
            var result = http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).body(order(orderId, "HYD-GACHI", 1))
                    .exchange()
                    .returnResult(String.class);
            long millis = (System.nanoTime() - start) / 1_000_000;
            int status = result.getStatus().value();
            LabReport.put("slow_inventory_status", status);
            LabReport.put("slow_inventory_ms", millis);
            System.out.printf(">> POST /orders with a 1 s inventory: %d after %d ms%n", status, millis);
            SlowAnswers.letFinish(start, 1000);

            assertThat(status).as("status for a 1 s inventory answer").isEqualTo(503);
            assertThat(result.getResponseHeaders().getFirst("Retry-After")).isNotNull();
            assertThat(millis).as("milliseconds until order-service answered").isLessThan(1500);
            assertThat(watch.find(orderId, Duration.ofSeconds(1))).as("OrderPlaced for an order without stock").isEmpty();
        }
    }

    static String order(String orderId, String store, int quantity) {
        return """
                {"orderId":"%s","customer":"Ananya","phone":"+919000000123","store":"%s","sku":"RR-SKU-0042","quantity":%d}"""
                .formatted(orderId, store, quantity);
    }

    static String sixDigits() {
        return String.format("%06d", (System.nanoTime() / 1000) % 1_000_000);
    }
}

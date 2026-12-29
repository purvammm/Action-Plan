package in.rasoirush.order;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verify;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import com.github.tomakehurst.wiremock.WireMockServer;
import org.apache.kafka.common.errors.TimeoutException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.wiremock.spring.EnableWireMock;
import org.wiremock.spring.InjectWireMock;

/**
 * The broker accepted the connection but never acknowledged the record: the future fails after
 * delivery.timeout.ms. A fire-and-forget send() never looks at that future, so the customer is told
 * "placed" for an order that nobody downstream will ever hear about (lesson 10.3).
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "spring.http.serviceclient.inventory.base-url=${wiremock.server.baseUrl}",
        "spring.main.banner-mode=off", "logging.level.root=WARN" })
@EnableWireMock
@Import({ TestcontainersConfiguration.class, WarmUp.class })
class OrderEventsAckTest {

    @LocalServerPort int port;
    RestTestClient http;
    @InjectWireMock WireMockServer wireMock;
    @MockitoBean KafkaTemplate<String, OrderPlaced> kafka;

    @BeforeEach
    void client() {
        http = TestHttp.client(port);
    }

    @Test
    void anOrderIsConfirmedOnlyAfterTheBrokerAcknowledgedItsEvent() {
        wireMock.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json").withBody("""
                        {"reservationId":"RES-9","orderId":"x","quantity":1}""")));
        // What the producer reports after delivery.timeout.ms when no acknowledgement ever came
        CompletableFuture<SendResult<String, OrderPlaced>> neverAcknowledged = CompletableFuture.supplyAsync(() -> {
            throw new TimeoutException("Expiring 1 record(s) for order-events-1: 3000 ms has passed since batch creation");
        }, CompletableFuture.delayedExecutor(300, TimeUnit.MILLISECONDS));
        given(kafka.send(anyString(), anyString(), any(OrderPlaced.class))).willReturn(neverAcknowledged);
        String orderId = "RR-PNQ-2027-" + OrderApiTest.sixDigits();

        var result = http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON)
                .body(OrderApiTest.order(orderId, "PNQ-BANER", 1))
                .exchange()
                .returnResult(String.class);
        int status = result.getStatus().value();
        LabReport.put("unacknowledged_status", status);
        System.out.printf(">> POST /orders whose OrderPlaced was never acknowledged: %d%n", status);

        verify(kafka).send(eq("order-events"), eq(orderId), any(OrderPlaced.class));
        assertThat(status).as("status when Kafka never acknowledged OrderPlaced").isEqualTo(503);
        assertThat(new String(result.getResponseBodyContent())).contains("order-events-unavailable");
    }
}

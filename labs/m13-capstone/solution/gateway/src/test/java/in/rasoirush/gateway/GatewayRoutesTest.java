package in.rasoirush.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import com.redis.testcontainers.RedisContainer;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;

// The gateway's contract, in seconds and without the platform: two stand-in backends that echo
// what reached them, and Valkey for the rate-limit buckets (Testcontainers, or RR_EXTERNAL_SERVICES).
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class GatewayRoutesTest {

    static final HttpServer catalogue = echo("catalogue-service");
    static final HttpServer orders = echo("order-service");
    static RedisContainer valkey;

    @DynamicPropertySource
    static void backends(DynamicPropertyRegistry registry) {
        registry.add("rr.routes.catalogue-service", () -> "http://127.0.0.1:" + catalogue.getAddress().getPort());
        registry.add("rr.routes.order-service", () -> "http://127.0.0.1:" + orders.getAddress().getPort());
        if (!"true".equals(System.getenv("RR_EXTERNAL_SERVICES"))) {
            valkey = new RedisContainer("valkey/valkey:9.2.2");
            valkey.start();
            registry.add("spring.data.redis.host", valkey::getHost);
            registry.add("spring.data.redis.port", valkey::getFirstMappedPort);
        }
    }

    @AfterAll
    static void stop() {
        catalogue.stop(0);
        orders.stop(0);
        if (valkey != null) {
            valkey.stop();
        }
    }

    @Autowired
    RestTestClient client;

    @Test
    void productReadsReachCatalogueWithoutTheApiPrefix() {
        String body = client.get().uri("/api/catalogue/products/RR-SKU-0042").exchange()
                .expectStatus().isOk().expectHeader().exists("X-Trace-Id")
                .expectBody(String.class).returnResult().getResponseBody();
        assertThat(body).isEqualTo("catalogue-service GET /products/RR-SKU-0042");
    }

    @Test
    void orderStatusReachesOrderService() {
        String body = client.get().uri("/api/orders/RR-PNQ-2026-000123").exchange()
                .expectStatus().isOk().expectBody(String.class).returnResult().getResponseBody();
        assertThat(body).isEqualTo("order-service GET /orders/RR-PNQ-2026-000123");
    }

    @Test
    void tenOrdersAMinutePerCustomerThen429() {
        String ananya = "ananya-" + UUID.randomUUID();
        for (int i = 1; i <= 10; i++) {
            client.post().uri("/api/orders").header("X-Customer-Id", ananya).body("{}").exchange()
                    .expectStatus().isOk().expectBody(String.class).isEqualTo("order-service POST /orders");
        }
        client.post().uri("/api/orders").header("X-Customer-Id", ananya).body("{}").exchange()
                .expectStatus().isEqualTo(429).expectHeader().valueEquals("X-RateLimit-Remaining", "0");
        client.post().uri("/api/orders").header("X-Customer-Id", "rohan-" + UUID.randomUUID()).body("{}").exchange()
                .expectStatus().isOk();
    }

    @Test
    void anOrderWithoutACustomerIsRefusedAndUnknownPathsAre404() {
        client.post().uri("/api/orders").body("{}").exchange().expectStatus().isForbidden();
        client.get().uri("/api/payments/RR-PNQ-2026-000123").exchange().expectStatus().isNotFound();
    }

    private static HttpServer echo(String name) {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", exchange -> {
                byte[] body = (name + " " + exchange.getRequestMethod() + " " + exchange.getRequestURI())
                        .getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}

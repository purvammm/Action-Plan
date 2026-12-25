package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.restclient.test.autoconfigure.AutoConfigureMockRestServiceServer;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;

// The real InventoryClient proxy and its "inventory" group, with the HTTP layer replaced by a mock.
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@AutoConfigureMockRestServiceServer
class InventoryClientMockServerTest {

    private static final String STOCK = """
            {"store":"HYD-GACHI","sku":"RR-SKU-0042","available":42}""";

    @Autowired InventoryClient inventory;
    @Autowired MockRestServiceServer server;

    @Test
    @Order(1)
    void sendsTheVersionAndCallerHeaders() {
        server.expect(requestTo("http://inventory-service:8082/stock/PNQ-BANER/RR-SKU-0042"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("API-Version", "2"))
                .andExpect(header("X-Caller", "order-service"))
                .andRespond(withSuccess("""
                        {"store":"PNQ-BANER","sku":"RR-SKU-0042","onHand":45,"reserved":3}""", MediaType.APPLICATION_JSON));

        assertThat(inventory.stockV2("PNQ-BANER", "RR-SKU-0042").reserved()).isEqualTo(3);
        server.verify();
        System.out.println("# mock server: stockV2() sent GET /stock/PNQ-BANER/RR-SKU-0042, API-Version=2, X-Caller=order-service");
    }

    @Test
    @Order(2)
    void mapsInsufficientStockToOutOfStockException() {
        server.expect(requestTo("http://inventory-service:8082/reservations"))
                .andExpect(header("Idempotency-Key", "8e03978e-40d5-43e8-bc93-6894a57f9324"))
                .andExpect(jsonPath("$.quantity").value(50))
                .andRespond(withStatus(HttpStatus.CONFLICT).contentType(MediaType.APPLICATION_PROBLEM_JSON).body("""
                        {"type":"https://api.rasoirush.in/problems/insufficient-stock",
                         "status":409,"detail":"Only 42 left of RR-SKU-0042 at PNQ-BANER","available":42}"""));

        assertThatThrownBy(() -> inventory.reserve(
                new ReservationRequest("RR-PNQ-2027-000124", "PNQ-BANER", "RR-SKU-0042", 50),
                "8e03978e-40d5-43e8-bc93-6894a57f9324"))
                .isInstanceOfSatisfying(OutOfStockException.class, e -> assertThat(e.available()).isEqualTo(42));
        System.out.println("# mock server: 409 problem detail became OutOfStockException(available=42)");
    }

    @Test
    @Order(3)
    void cannotSeeTheReadTimeout() {
        server.expect(requestTo("http://inventory-service:8082/stock/HYD-GACHI/RR-SKU-0042"))
                .andRespond(request -> {
                    sleep(3000);                       // slower than read-timeout=2s
                    return withSuccess(STOCK, MediaType.APPLICATION_JSON).createResponse(request);
                });

        long start = System.nanoTime();
        assertThat(inventory.stock("HYD-GACHI", "RR-SKU-0042").available()).isEqualTo(42);
        System.out.printf("# mock server: a 3 s answer passed after %.1f s although read-timeout=2s%n",
                (System.nanoTime() - start) / 1e9);
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

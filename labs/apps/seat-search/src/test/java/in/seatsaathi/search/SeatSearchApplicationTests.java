package in.seatsaathi.search;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;

/** The whole service without Valkey, as lab05 runs it: API on one port, Actuator on another. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT,
        properties = {"management.server.port=0", "seatsaathi.inventory-delay=0ms"})
class SeatSearchApplicationTests {

    private final HttpClient http = HttpClient.newHttpClient();

    @LocalServerPort
    int port;

    @LocalManagementPort
    int managementPort;

    @Test
    void servesSeatsWithoutValkey() throws Exception {
        HttpResponse<String> seats = get(port, "/api/seats?route=BLR-PNQ&date=2027-03-14");
        assertThat(seats.statusCode()).isEqualTo(200);
        assertThat(seats.body()).contains("\"cache\":\"none\"", "\"seatsLeft\":36", "\"fare\":\"₹1,249\"");
    }

    @Test
    void probesLiveOnTheManagementPortOnly() throws Exception {
        assertThat(get(managementPort, "/actuator/health/liveness").body()).contains("\"status\":\"UP\"");
        assertThat(get(managementPort, "/actuator/health/readiness").statusCode()).isEqualTo(200);
        assertThat(get(managementPort, "/actuator/health").body()).contains("\"seatCache\"");
        assertThat(get(port, "/actuator/health").statusCode()).isEqualTo(404);
    }

    @Test
    void exposesPrometheusMetrics() throws Exception {
        get(port, "/api/seats?route=PNQ-BLR&date=2027-03-14");
        HttpResponse<String> metrics = get(managementPort, "/actuator/prometheus");
        assertThat(metrics.statusCode()).isEqualTo(200);
        assertThat(metrics.body())
                .contains("seat_search_cache_requests_total{application=\"seat-search\",result=\"none\"}")
                .contains("jvm_memory_used_bytes")
                .contains("ss_chaos_leaked_bytes");
    }

    @Test
    void readinessSwitchTakesTheInstanceOutOfRotationAndBack() throws Exception {
        HttpResponse<String> refused = post(managementPort, "/actuator/readiness", "{\"state\":\"REFUSING_TRAFFIC\"}");
        assertThat(refused.statusCode()).isEqualTo(200);
        assertThat(refused.body()).contains("REFUSING_TRAFFIC");
        assertThat(get(managementPort, "/actuator/health/readiness").statusCode()).isEqualTo(503);
        assertThat(get(managementPort, "/actuator/health/liveness").statusCode()).isEqualTo(200);

        post(managementPort, "/actuator/readiness", "{\"state\":\"ACCEPTING_TRAFFIC\"}");
        assertThat(get(managementPort, "/actuator/health/readiness").statusCode()).isEqualTo(200);
        assertThat(get(managementPort, "/actuator/readiness").body()).contains("ACCEPTING_TRAFFIC");
    }

    @Test
    void readinessSwitchRejectsUnknownStates() throws Exception {
        assertThat(post(managementPort, "/actuator/readiness", "{\"state\":\"SLEEPING\"}").statusCode()).isEqualTo(400);
    }

    private HttpResponse<String> get(int port, String path) throws IOException, InterruptedException {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(int port, String path, String json) throws IOException, InterruptedException {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build(), HttpResponse.BodyHandlers.ofString());
    }
}

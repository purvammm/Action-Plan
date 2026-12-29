package in.rasoirush.system;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** A small HTTP client for the checks. Status -1 means no HTTP answer at all (refused, reset, timeout). */
public final class Http {

    public static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient CLIENT = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

    public record Response(int status, String body, java.net.http.HttpHeaders headers) {
        public JsonNode json() {
            return JSON.readTree(body);
        }

        public String header(String name) {
            return headers == null ? null : headers.firstValue(name).orElse(null);
        }

        public String text(String field) {
            JsonNode node = body == null || body.isBlank() ? null : json().get(field);
            return node == null || node.isNull() ? null : node.asString();
        }
    }

    private Http() {
    }

    public static Response get(String url) {
        return send(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(15)).GET().build());
    }

    public static Response post(String url, String json, String... headers) {
        var request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json == null ? "" : json));
        for (int i = 0; i + 1 < headers.length; i += 2) {
            request.header(headers[i], headers[i + 1]);
        }
        return send(request.build());
    }

    private static Response send(HttpRequest request) {
        try {
            HttpResponse<String> response = CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
            return new Response(response.statusCode(), response.body(), response.headers());
        } catch (IOException e) {
            return new Response(-1, e.toString(), null);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Response(-1, e.toString(), null);
        }
    }

    public static boolean ready(String service) {
        return get(Env.url(service) + "/actuator/health/readiness").status() == 200;
    }

    /** An order as the customer app sends it, through the gateway. */
    public static Response placeOrder(String key, String customer, String store, String sku, int quantity, String vpa) {
        String body = """
                {"customerId": "%s", "storeCode": "%s", "sku": "%s", "quantity": %d, "vpa": "%s"}"""
                .formatted(customer, store, sku, quantity, vpa);
        return post(Env.url("gateway") + "/api/orders", body, "Idempotency-Key", key, "X-Customer-Id", customer);
    }
}

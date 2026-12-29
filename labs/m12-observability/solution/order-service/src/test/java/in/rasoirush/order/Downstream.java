package in.rasoirush.order;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * catalogue-service and PaySetu for the tests, in one JDK HTTP server on a free port. PaySetu
 * checks every signature and answers after a fixed latency; it counts what it saw.
 */
final class Downstream implements AutoCloseable {

    static final String KEY = "test-signing-key";
    private static final Map<String, String> PRODUCTS = Map.of(
            "RR-SKU-0042", "{\"sku\":\"RR-SKU-0042\",\"name\":\"Toned milk 500 ml\",\"pricePaise\":3000}",
            "RR-SKU-0107", "{\"sku\":\"RR-SKU-0107\",\"name\":\"Paneer 200 g\",\"pricePaise\":9500}");

    final AtomicInteger collects = new AtomicInteger();
    final AtomicInteger badSignatures = new AtomicInteger();
    final AtomicInteger inFlight = new AtomicInteger();
    final AtomicInteger maxInFlight = new AtomicInteger();
    volatile long latencyMillis;
    private final HttpServer server;

    Downstream(long latencyMillis) throws IOException {
        this.latencyMillis = latencyMillis;
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 200);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/products", this::products);
        server.createContext("/v1/collect", this::collect);
        server.start();
    }

    String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private void products(HttpExchange exchange) throws IOException {
        StringBuilder json = new StringBuilder("[");
        for (String pair : exchange.getRequestURI().getQuery().split("&")) {
            String product = PRODUCTS.get(pair.substring(pair.indexOf('=') + 1));
            if (product != null) {
                json.append(json.length() > 1 ? "," : "").append(product);
            }
        }
        reply(exchange, 200, json.append(']').toString());
    }

    private void collect(HttpExchange exchange) throws IOException {
        int now = inFlight.incrementAndGet();
        maxInFlight.accumulateAndGet(now, Math::max);
        try {
            byte[] body = exchange.getRequestBody().readAllBytes();
            if (!hmac(body).equals(exchange.getRequestHeaders().getFirst("X-PaySetu-Signature"))) {
                badSignatures.incrementAndGet();
                reply(exchange, 401, "{\"error\":\"bad signature\"}");
                return;
            }
            Thread.sleep(latencyMillis);
            reply(exchange, 201, "{\"collectRef\":\"PSC-" + (100000 + collects.incrementAndGet()) + "\",\"status\":\"PENDING\"}");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            inFlight.decrementAndGet();
        }
    }

    static String hmac(byte[] body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(KEY.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(body));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static void reply(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }

    @Override
    public void close() {
        server.stop(0);
    }
}

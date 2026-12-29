package in.rasoirush.order;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * catalogue-service and PaySetu for the tests, in one JDK HTTP server on a free port. PaySetu checks
 * every signature, answers a repeated Idempotency-Key with the first collect, and can be told to
 * fail or to hang; both sides record what they received.
 */
final class Downstream {

    static final String KEY = "test-signing-key";
    private static final Map<String, String> PRODUCTS = Map.of(
            "RR-SKU-0042", "{\"sku\":\"RR-SKU-0042\",\"name\":\"Toned milk 500 ml\",\"pricePaise\":3000}",
            "RR-SKU-0107", "{\"sku\":\"RR-SKU-0107\",\"name\":\"Paneer 200 g\",\"pricePaise\":9500}");

    final AtomicInteger collectRequests = new AtomicInteger();
    final AtomicInteger collectsCreated = new AtomicInteger();
    final AtomicInteger badSignatures = new AtomicInteger();
    final AtomicInteger inFlight = new AtomicInteger();
    final AtomicInteger maxInFlight = new AtomicInteger();
    final AtomicInteger catalogueRequests = new AtomicInteger();
    final List<String> idempotencyKeys = new CopyOnWriteArrayList<>();
    final List<String> catalogueTraceparents = new CopyOnWriteArrayList<>();
    final AtomicBoolean failNextCollectAfterCreating = new AtomicBoolean();
    final AtomicInteger failNextCollects = new AtomicInteger();
    final AtomicBoolean rejectEverySignature = new AtomicBoolean();
    private final AtomicInteger generation = new AtomicInteger();
    volatile long latencyMillis;
    volatile long hangMillis;
    private final Map<String, String> collectsByKey = new ConcurrentHashMap<>();
    private final HttpServer server;

    Downstream() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 200);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/products", this::products);
        server.createContext("/v1/collect", this::collect);
        server.start();
    }

    String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    /** Requests that are still hanging from an earlier test are dropped, not counted. */
    void reset() {
        generation.incrementAndGet();
        for (AtomicInteger counter : List.of(collectRequests, collectsCreated, badSignatures, inFlight, maxInFlight, catalogueRequests)) {
            counter.set(0);
        }
        idempotencyKeys.clear();
        catalogueTraceparents.clear();
        collectsByKey.clear();
        failNextCollectAfterCreating.set(false);
        failNextCollects.set(0);
        rejectEverySignature.set(false);
        latencyMillis = 0;
        hangMillis = 0;
    }

    private void products(HttpExchange exchange) throws IOException {
        int seen = generation.get();
        catalogueRequests.incrementAndGet();
        String traceparent = exchange.getRequestHeaders().getFirst("traceparent");
        catalogueTraceparents.add(traceparent == null ? "" : traceparent);
        sleep(hangMillis);
        if (seen != generation.get()) {
            exchange.close();
            return;
        }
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
        int seen = generation.get();
        collectRequests.incrementAndGet();
        maxInFlight.accumulateAndGet(inFlight.incrementAndGet(), Math::max);
        try {
            byte[] body = exchange.getRequestBody().readAllBytes();
            if (rejectEverySignature.get() || !hmac(body).equals(exchange.getRequestHeaders().getFirst("X-PaySetu-Signature"))) {
                badSignatures.incrementAndGet();
                reply(exchange, 401, "{\"error\":\"bad signature\"}");
                return;
            }
            String key = exchange.getRequestHeaders().getFirst("Idempotency-Key");
            idempotencyKeys.add(key == null ? "" : key);
            sleep(latencyMillis + hangMillis);
            if (seen != generation.get()) {
                exchange.close();
                return;
            }
            if (failNextCollects.getAndUpdate(n -> Math.max(0, n - 1)) > 0) {
                reply(exchange, 503, "{\"error\":\"unavailable\"}");
                return;
            }
            String collectRef = key == null ? newCollect() : collectsByKey.computeIfAbsent(key, k -> newCollect());
            if (failNextCollectAfterCreating.getAndSet(false)) {
                reply(exchange, 503, "{\"error\":\"try again\"}");      // created, but the answer was lost
                return;
            }
            reply(exchange, 201, "{\"collectRef\":\"" + collectRef + "\",\"status\":\"PENDING\"}");
        } finally {
            inFlight.decrementAndGet();
        }
    }

    private String newCollect() {
        return "PSC-" + (100000 + collectsCreated.incrementAndGet());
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

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static void reply(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        try {
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
        } catch (IOException clientGaveUp) {
            // the client timed out and closed the connection
        } finally {
            exchange.close();
        }
    }
}

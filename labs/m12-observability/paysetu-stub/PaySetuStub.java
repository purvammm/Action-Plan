import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * The PaySetu UPI sandbox, as far as this lab needs it. JDK only, so it runs anywhere JDK 25 does:
 *
 *   java paysetu-stub/PaySetuStub.java [port] [latency-ms]      (defaults: 8089 and 50)
 *
 * POST /v1/collect checks the X-PaySetu-Signature header (hex HMAC-SHA256 of the body, keyed with
 * PAYSETU_SIGNING_KEY), waits the latency a real provider needs, and answers 201 with a collect
 * reference. GET /stats reports what it has seen; GET /health answers 200.
 */
public class PaySetuStub {

    private static final AtomicInteger collects = new AtomicInteger();
    private static final AtomicInteger badSignatures = new AtomicInteger();
    private static final AtomicInteger inFlight = new AtomicInteger();
    private static final AtomicInteger maxInFlight = new AtomicInteger();
    private static SecretKeySpec key;
    private static long latencyMillis;

    public static void main(String[] args) throws IOException {
        int port = args.length > 0 ? Integer.parseInt(args[0]) : 8089;
        latencyMillis = args.length > 1 ? Long.parseLong(args[1]) : 50;
        String secret = System.getenv().getOrDefault("PAYSETU_SIGNING_KEY", "local-stub-key-not-a-secret");
        key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 1000);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/v1/collect", PaySetuStub::collect);
        server.createContext("/stats", exchange -> reply(exchange, 200, "{\"collects\":%d,\"badSignatures\":%d,\"maxInFlight\":%d}"
                .formatted(collects.get(), badSignatures.get(), maxInFlight.get())));
        server.createContext("/health", exchange -> reply(exchange, 200, "{\"status\":\"UP\"}"));
        server.start();
        System.out.printf("PaySetu sandbox stub on port %d, %d ms per collect%n", port, latencyMillis);
    }

    private static void collect(HttpExchange exchange) throws IOException {
        maxInFlight.accumulateAndGet(inFlight.incrementAndGet(), Math::max);
        try {
            byte[] body = exchange.getRequestBody().readAllBytes();
            if (!"POST".equals(exchange.getRequestMethod())
                    || !hmac(body).equals(exchange.getRequestHeaders().getFirst("X-PaySetu-Signature"))) {
                badSignatures.incrementAndGet();
                reply(exchange, 401, "{\"error\":\"bad signature\"}");
                return;
            }
            Thread.sleep(latencyMillis);
            reply(exchange, 201, "{\"collectRef\":\"PSC-%07d\",\"status\":\"PENDING\"}".formatted(collects.incrementAndGet()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            inFlight.decrementAndGet();
        }
    }

    private static String hmac(byte[] body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");                // a new Mac per request: Mac is not thread-safe
            mac.init(key);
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
}

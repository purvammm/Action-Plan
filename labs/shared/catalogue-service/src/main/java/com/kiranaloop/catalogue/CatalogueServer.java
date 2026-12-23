package com.kiranaloop.catalogue;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

/**
 * KiranaLoop catalogue service. Endpoints:
 *   GET /health              200 "ok" (used by load balancer health checks)
 *   GET /api/info            version, host name and Availability Zone hint, uptime, requests served
 *   GET /api/products        the product list as JSON
 *   GET /api/products/{id}   one product, or 404
 *   GET /api/work?ms=50      burns CPU for about ms milliseconds (for scaling tests)
 * Configuration (environment variables): PORT (default 8080), APP_VERSION (default 1.0.0),
 * AZ (optional label shown by /api/info), FAIL_HEALTH=true (makes /health return 503, for
 * failure drills such as a broken deployment that must roll back).
 */
public final class CatalogueServer {

    record Product(String id, String name, String unit, int pricePaise, String category) {
        String json() {
            return String.format("{\"id\":\"%s\",\"name\":\"%s\",\"unit\":\"%s\",\"priceInr\":%d.%02d,\"category\":\"%s\"}",
                    id, name, unit, pricePaise / 100, pricePaise % 100, category);
        }
    }

    static final List<Product> PRODUCTS = List.of(
            new Product("PR-ATTA-5KG", "Whole wheat atta", "5 kg bag", 26500, "staples"),
            new Product("PR-RICE-10KG", "Sona masoori rice", "10 kg bag", 69000, "staples"),
            new Product("PR-TOORDAL-1KG", "Toor dal", "1 kg pack", 16800, "pulses"),
            new Product("PR-OIL-1L", "Groundnut oil", "1 litre", 19500, "oils"),
            new Product("PR-SUGAR-1KG", "Sugar", "1 kg pack", 4800, "staples"),
            new Product("PR-TEA-500G", "Assam tea", "500 g pack", 27000, "beverages"),
            new Product("PR-SOAP-4PK", "Bathing soap", "pack of 4", 18000, "personal care"),
            new Product("PR-BISCUIT-24", "Glucose biscuits", "carton of 24", 24000, "snacks"));

    private final String version;
    private final String az;
    private final boolean failHealth;
    private final Instant started = Instant.now();
    private final AtomicLong served = new AtomicLong();

    CatalogueServer(String version, String az, boolean failHealth) {
        this.version = version;
        this.az = az;
        this.failHealth = failHealth;
    }

    static Optional<Product> find(String id) {
        return PRODUCTS.stream().filter(p -> p.id().equalsIgnoreCase(id)).findFirst();
    }

    static String productsJson() {
        return PRODUCTS.stream().map(Product::json).collect(Collectors.joining(",", "[", "]"));
    }

    HttpServer start(int port) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/health", ex -> {
            if (failHealth) send(ex, 503, "text/plain", "unhealthy (FAIL_HEALTH=true)");
            else send(ex, 200, "text/plain", "ok");
        });
        server.createContext("/api/info", ex -> send(ex, 200, "application/json", String.format(
                "{\"service\":\"kl-catalogue\",\"version\":\"%s\",\"host\":\"%s\",\"az\":\"%s\",\"uptimeSeconds\":%d,\"requestsServed\":%d}",
                version, host(), az, Instant.now().getEpochSecond() - started.getEpochSecond(), served.get())));
        server.createContext("/api/products", this::products);
        server.createContext("/api/work", ex -> {
            long ms = 50;
            String q = ex.getRequestURI().getQuery();
            if (q != null && q.startsWith("ms=")) {
                try { ms = Math.min(2000, Long.parseLong(q.substring(3))); } catch (NumberFormatException ignored) { ms = 50; }
            }
            long end = System.nanoTime() + ms * 1_000_000L;
            double x = 0;
            while (System.nanoTime() < end) { x += Math.sqrt(x + 1); }
            send(ex, 200, "application/json", "{\"workedMs\":" + ms + ",\"checksum\":" + ((long) x % 1000) + "}");
        });
        server.start();
        return server;
    }

    private void products(HttpExchange ex) throws IOException {
        String path = ex.getRequestURI().getPath();
        if (path.equals("/api/products") || path.equals("/api/products/")) {
            send(ex, 200, "application/json", productsJson());
            return;
        }
        String id = path.substring("/api/products/".length());
        Optional<Product> p = find(id);
        if (p.isPresent()) send(ex, 200, "application/json", p.get().json());
        else send(ex, 404, "application/json", "{\"error\":\"product not found\",\"id\":\"" + id.replaceAll("[^A-Za-z0-9-]", "") + "\"}");
    }

    private void send(HttpExchange ex, int status, String type, String body) throws IOException {
        served.incrementAndGet();
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", type + "; charset=utf-8");
        ex.getResponseHeaders().set("X-KL-Version", version);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    private static String host() {
        try { return java.net.InetAddress.getLocalHost().getHostName(); } catch (IOException e) { return "unknown"; }
    }

    public static void main(String[] args) throws IOException {
        Map<String, String> env = System.getenv();
        int port = Integer.parseInt(env.getOrDefault("PORT", "8080"));
        CatalogueServer app = new CatalogueServer(env.getOrDefault("APP_VERSION", "1.0.0"), env.getOrDefault("AZ", "local"),
                Boolean.parseBoolean(env.getOrDefault("FAIL_HEALTH", "false")));
        app.start(port);
        System.out.println("kl-catalogue " + app.version + " listening on port " + port);
    }
}

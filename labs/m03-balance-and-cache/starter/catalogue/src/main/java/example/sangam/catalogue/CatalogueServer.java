package example.sangam.catalogue;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The SangamEats menu catalogue over HTTP: the JDK's HttpServer with one virtual thread per request.
 *
 * <pre>
 * GET  /health                              200 "ok": shallow, it says only that this process can serve
 * GET  /menus/{id}                          the menu through the cache; ?cache=off reads PostgreSQL directly
 * PUT  /menus/{id}/items/{item}/price       body {"pricePaise":12900}: commit in PostgreSQL, then invalidate
 * GET  /stats                               this instance's counters (requests, menu loads, cache errors)
 * POST /admin/slow?ms=500                   slow mode: every menu request waits that long first (0 turns it off)
 * POST /admin/crash                         the process halts at once, like kill -9 (exit code 137)
 * </pre>
 *
 * The two admin endpoints exist for the lab's experiments and answer 403 unless ADMIN_ENABLED=true.
 * Every response carries X-Instance, so the load generator can count requests per instance.
 */
public final class CatalogueServer implements AutoCloseable {
    static final long MAX_PRICE_PAISE = 1_000_000;          // ₹10,000 for one dish is plenty
    static final long MAX_SLOW_MS = 10_000;

    private final String instance;
    private final MenuCache cache;
    private final Menus menus;
    private final Stats stats;
    private final boolean adminEnabled;
    private final Runnable crash;
    private final PrintStream log;
    private final HttpServer http;
    private final ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();
    private volatile long slowMs;

    /**
     * @param menus the database, already wrapped by {@link Stats#counting} so that loads are counted
     * @param crash what POST /admin/crash does (halts the JVM in the service, records a flag in the tests)
     * @param log   where the admin endpoints report what they did (standard output in the service)
     */
    public CatalogueServer(String host, int port, String instance, MenuCache cache, Menus menus, Stats stats,
                           boolean adminEnabled, long slowMs, Runnable crash, PrintStream log) throws IOException {
        this.instance = instance;
        this.cache = cache;
        this.menus = menus;
        this.stats = stats;
        this.adminEnabled = adminEnabled;
        this.slowMs = slowMs;
        this.crash = crash;
        this.log = log;
        this.http = HttpServer.create(new InetSocketAddress(host, port), 4_096);
        http.createContext("/health", this::health);
        http.createContext("/menus/", this::menus);
        http.createContext("/stats", this::stats);
        http.createContext("/admin/", this::admin);
        http.createContext("/", ex -> send(ex, 404, "{\"error\":\"not found\"}"));
        http.setExecutor(threads);
    }

    public CatalogueServer start() {
        http.start();
        return this;
    }

    public int port() {
        return http.getAddress().getPort();
    }

    public long slowMs() {
        return slowMs;
    }

    private void health(HttpExchange ex) throws IOException {
        sendText(ex, 200, "ok\n");
    }

    private void stats(HttpExchange ex) throws IOException {
        send(ex, 200, stats.json(slowMs));
    }

    private void menus(HttpExchange ex) throws IOException {
        stats.request();
        String[] parts = ex.getRequestURI().getPath().split("/");   // "", "menus", id, ["items", item, "price"]
        try {
            pause();
            String method = ex.getRequestMethod();
            if (parts.length == 3 && method.equals("GET")) {
                int id = Integer.parseInt(parts[2]);
                boolean bypass = "cache=off".equals(ex.getRequestURI().getQuery());
                Optional<String> menu = bypass ? menus.load(id) : cache.get(id);
                if (menu.isPresent()) send(ex, 200, menu.get());
                else send(ex, 404, "{\"error\":\"no restaurant " + id + "\"}");
            } else if (parts.length == 6 && method.equals("PUT") && parts[3].equals("items") && parts[5].equals("price")) {
                changePrice(ex, Integer.parseInt(parts[2]), Integer.parseInt(parts[4]));
            } else {
                send(ex, 404, "{\"error\":\"use GET /menus/{id} or PUT /menus/{id}/items/{item}/price\"}");
            }
        } catch (NumberFormatException e) {
            send(ex, 400, "{\"error\":\"restaurant and item ids are whole numbers\"}");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            send(ex, 503, "{\"error\":\"interrupted\"}");
        } catch (RuntimeException e) {
            send(ex, 500, "{\"error\":" + Json.quote(String.valueOf(e.getMessage())) + "}");
        }
    }

    private void changePrice(HttpExchange ex, int id, int item) throws IOException {
        OptionalLong price = Json.number(body(ex), "pricePaise");
        if (price.isEmpty() || price.getAsLong() <= 0 || price.getAsLong() > MAX_PRICE_PAISE) {
            send(ex, 400, "{\"error\":\"send {\\\"pricePaise\\\": n} with 0 < n <= " + MAX_PRICE_PAISE + "\"}");
            return;
        }
        long version = menus.changePrice(id, item, price.getAsLong());   // committed when this returns
        if (version < 0) {
            send(ex, 404, "{\"error\":\"no dish " + item + " at restaurant " + id + "\"}");
            return;
        }
        cache.invalidate(id);                                           // delete after the commit, never before
        send(ex, 200, "{\"restaurant\":" + id + ",\"item\":" + item + ",\"pricePaise\":" + price.getAsLong()
                + ",\"version\":" + version + "}");
    }

    private void admin(HttpExchange ex) throws IOException {
        if (!adminEnabled) {
            send(ex, 403, "{\"error\":\"admin endpoints are off; ADMIN_ENABLED=true turns them on\"}");
            return;
        }
        if (!ex.getRequestMethod().equals("POST")) {
            send(ex, 405, "{\"error\":\"use POST\"}");
            return;
        }
        String path = ex.getRequestURI().getPath();
        if (path.equals("/admin/slow")) {
            long ms;
            try {
                ms = Long.parseLong(queryValue(ex, "ms"));
            } catch (NumberFormatException e) {
                ms = -1;
            }
            if (ms < 0 || ms > MAX_SLOW_MS) {
                send(ex, 400, "{\"error\":\"use /admin/slow?ms=n with 0 <= n <= " + MAX_SLOW_MS + "\"}");
                return;
            }
            slowMs = ms;
            log.printf("%s: slow mode %s%n", instance, slowMs == 0 ? "off" : slowMs + " ms per menu request");
            send(ex, 200, stats.json(slowMs));
        } else if (path.equals("/admin/crash")) {
            log.printf("%s: crashing now (as if killed with kill -9)%n", instance);
            send(ex, 202, "{\"crashing\":" + Json.quote(instance) + "}");
            Thread.ofVirtual().start(() -> {
                try {
                    Thread.sleep(50);                                   // let the 202 reach the caller
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
                crash.run();
            });
        } else {
            send(ex, 404, "{\"error\":\"use /admin/slow?ms=n or /admin/crash\"}");
        }
    }

    private void pause() throws InterruptedException {
        long ms = slowMs;
        if (ms > 0) Thread.sleep(ms);
    }

    private static String queryValue(HttpExchange ex, String name) {
        String q = ex.getRequestURI().getQuery();
        if (q == null) return "";
        for (String pair : q.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(name)) return pair.substring(eq + 1);
        }
        return "";
    }

    private static String body(HttpExchange ex) throws IOException {
        try (InputStream in = ex.getRequestBody()) {
            return new String(in.readNBytes(1_024), StandardCharsets.UTF_8);
        }
    }

    private void send(HttpExchange ex, int status, String json) throws IOException {
        ex.getResponseHeaders().set("Content-Type", "application/json");
        write(ex, status, json);
    }

    private void sendText(HttpExchange ex, int status, String text) throws IOException {
        ex.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        write(ex, status, text);
    }

    private void write(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("X-Instance", instance);
        ex.sendResponseHeaders(status, bytes.length);
        try (var out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    /** Stops accepting requests and gives those in flight up to a second to finish. */
    @Override
    public void close() {
        http.stop(1);
        threads.close();
    }
}

// EdgeCache.java: an origin and a tiny caching proxy, a CDN edge in miniature (lesson 3.3).
// The edge honours Cache-Control max-age, stale-while-revalidate and stale-if-error, revalidates with
// If-None-Match, drops tracking parameters from the cache key and collapses concurrent misses.
// Cache ages use a virtual clock (moved by main) so the run is repeatable. Run: java EdgeCache.java
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

public class EdgeCache {
    static final AtomicLong now = new AtomicLong();                 // virtual time in ms
    static final AtomicInteger version = new AtomicInteger(1), originHits = new AtomicInteger(), clientHits = new AtomicInteger();
    static volatile boolean originDown = false;
    static final HttpClient http = HttpClient.newHttpClient();
    static final Queue<String> events = new ConcurrentLinkedQueue<>();

    record Entry(String body, String etag, long storedAt, long maxAge, long swr, long sie) {
        long ageMs() { return now.get() - storedAt; }
    }
    static final Map<String, Entry> cache = new ConcurrentHashMap<>();
    static final Map<String, CompletableFuture<Entry>> inflight = new ConcurrentHashMap<>();
    static int originPort;

    public static void main(String[] args) throws Exception {
        originPort = serve(EdgeCache::origin);
        String score = "http://127.0.0.1:" + serve(EdgeCache::edge) + "/v1/matches/t20f-2027-mm-bb/score";

        // The toss: 200 phones ask at once while the cache is empty.
        Map<String, Integer> kinds = new ConcurrentSkipListMap<>(Map.of("MISS", 0, "COALESCED", 0, "HIT", 0));
        try (var phones = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 200; i++) phones.submit(() -> kinds.merge(get(score).headers().firstValue("X-Cache").orElse("?"), 1, Integer::sum));
        }
        System.out.printf("t=  0.0 s  200 phones at once: %s, origin requests so far %d%n", kinds, originHits.get());
        at(1_000, score, "");
        at(1_500, score + "?utm_source=whatsapp", "same cache key once utm_ parameters are dropped");
        at(2_500, score, "");
        at(3_000, score, "");
        version.incrementAndGet();
        System.out.println("           (a boundary: the origin now has version 2)");
        at(5_000, score, "");
        at(5_100, score, "");
        originDown = true;
        System.out.println("           (the origin starts failing with 503)");
        at(20_000, score, "past stale-while-revalidate, inside stale-if-error");
        originDown = false;
        at(90_000, score, "past every stale window: the edge must wait for the origin");
        System.out.printf("Client requests %d, origin requests %d%n", clientHits.get(), originHits.get());
        System.exit(0);
    }

    static void at(long ms, String url, String note) throws Exception {
        now.set(ms);
        HttpResponse<String> r = get(url);
        System.out.printf("t=%5.1f s  %-11s age %3s  %s%s%n", ms / 1000.0, r.headers().firstValue("X-Cache").orElse("?"),
                r.headers().firstValue("Age").orElse("-"), r.body(), note.isEmpty() ? "" : "   (" + note + ")");
        for (CompletableFuture<Entry> f : List.copyOf(inflight.values())) f.join();   // let background work finish
        for (String e; (e = events.poll()) != null; ) System.out.println("           " + e);
    }

    static int serve(HttpHandler handler) throws IOException {        // a server on a free port, a virtual thread per request
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 512);
        s.createContext("/", handler);
        s.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        s.start();
        return s.getAddress().getPort();
    }

    static HttpResponse<String> get(String url) {
        clientHits.incrementAndGet();
        try { return http.send(HttpRequest.newBuilder(URI.create(url)).build(), HttpResponse.BodyHandlers.ofString()); }
        catch (Exception e) { throw new RuntimeException(e); }
    }

    // The origin: a score that changes with `version`, an ETag, and the caching policy in Cache-Control.
    static void origin(HttpExchange ex) throws IOException {
        originHits.incrementAndGet();
        try { Thread.sleep(150); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }  // Mumbai is far away
        if (originDown) { send(ex, 503, "", Map.of()); return; }
        String etag = "\"v" + version.get() + "\"";
        Map<String, String> h = Map.of("ETag", etag, "Cache-Control", "public, max-age=2, stale-while-revalidate=10, stale-if-error=60");
        if (etag.equals(ex.getRequestHeaders().getFirst("If-None-Match"))) { send(ex, 304, "", h); return; }
        send(ex, 200, "{\"version\":" + version.get() + ",\"runs\":" + (183 + 4 * (version.get() - 1)) + "}", h);
    }

    // The edge: key, freshness, then hit, stale-while-revalidate, or a (coalesced) fetch.
    static void edge(HttpExchange ex) throws IOException {
        URI u = ex.getRequestURI();
        String key = u.getPath() + cleanQuery(u.getQuery());
        Entry e = cache.get(key);
        if (e != null && e.ageMs() < e.maxAge()) { reply(ex, "HIT", e); return; }
        if (e != null && e.ageMs() < e.maxAge() + e.swr()) {           // serve stale now, refresh in the background
            fetch(key, u.getPath(), e, "background");
            reply(ex, "STALE", e);
            return;
        }
        Flight f = fetch(key, u.getPath(), e, "blocking");
        Entry fresh = f.result().join();
        if (fresh != null) { reply(ex, e == null ? (f.leader() ? "MISS" : "COALESCED") : "REVALIDATED", fresh); return; }
        if (e != null && e.ageMs() < e.maxAge() + e.sie()) { reply(ex, "STALE-ERROR", e); return; }
        send(ex, 502, "", Map.of("X-Cache", "ERROR"));
    }

    // One origin request per key at a time: the first caller starts it, every other caller waits for it.
    record Flight(CompletableFuture<Entry> result, boolean leader) {}
    static Flight fetch(String key, String path, Entry old, String mode) {
        CompletableFuture<Entry> mine = new CompletableFuture<>(), running = inflight.putIfAbsent(key, mine);
        if (running != null) return new Flight(running, false);       // coalesced onto the request in flight
        Thread.startVirtualThread(() -> {
            Entry result = null;
            try {
                HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + originPort + path));
                if (old != null) b.header("If-None-Match", old.etag());
                HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
                if (r.statusCode() == 200 || r.statusCode() == 304) {
                    String cc = r.headers().firstValue("Cache-Control").orElse("");
                    result = new Entry(r.statusCode() == 304 ? old.body() : r.body(), r.headers().firstValue("ETag").orElse(""),
                            now.get(), seconds(cc, "max-age"), seconds(cc, "stale-while-revalidate"), seconds(cc, "stale-if-error"));
                    cache.put(key, result);
                }
                if (old != null) events.add("edge to origin (" + mode + "): If-None-Match " + old.etag() + " -> " + r.statusCode()
                        + (r.statusCode() == 304 ? " Not Modified, entry refreshed" : r.statusCode() == 200 ? " with a new body" : ""));
            } catch (Exception ex) {
                events.add("edge to origin (" + mode + "): " + ex);
            } finally {
                inflight.remove(key);
                mine.complete(result);
            }
        });
        return new Flight(mine, true);
    }

    static long seconds(String cacheControl, String directive) {          // "max-age=2" -> 2,000 ms
        for (String p : cacheControl.split(",\\s*"))
            if (p.startsWith(directive + "=")) return Long.parseLong(p.substring(directive.length() + 1)) * 1000;
        return 0;
    }

    static String cleanQuery(String q) {                               // utm_source=… must not split the cache
        if (q == null) return "";
        String kept = String.join("&", Arrays.stream(q.split("&")).filter(p -> !p.startsWith("utm_")).sorted().toList());
        return kept.isEmpty() ? "" : "?" + kept;
    }

    static void reply(HttpExchange ex, String status, Entry e) throws IOException {
        send(ex, 200, e.body(), Map.of("X-Cache", status, "Age", String.valueOf(e.ageMs() / 1000), "ETag", e.etag()));
    }

    static void send(HttpExchange ex, int status, String body, Map<String, String> headers) throws IOException {
        headers.forEach((k, v) -> ex.getResponseHeaders().add(k, v));
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        ex.sendResponseHeaders(status, b.length == 0 ? -1 : b.length);
        try (var out = ex.getResponseBody()) { out.write(b); }
    }
}

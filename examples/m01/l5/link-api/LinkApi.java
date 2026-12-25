// LinkApi.java: an idempotent POST and two kinds of pagination, using only the JDK's HTTP server and client.
// Run: java LinkApi.java   (Java 25, no libraries; the server listens on a free port chosen by the OS)
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class LinkApi {
    record Link(long id, String code, String url) {}
    // What the server remembers per Idempotency-Key: a fingerprint of the body and, once finished, the response.
    record Outcome(String fingerprint, int status, String body) {}          // status 0 = still being processed

    static final List<Link> links = new CopyOnWriteArrayList<>();             // ids grow, so id is the sort key
    static final ConcurrentHashMap<String, Outcome> keys = new ConcurrentHashMap<>();
    static final CountDownLatch scanStarted = new CountDownLatch(1), scanRelease = new CountDownLatch(1);
    static long nextId = 1;

    static synchronized Link insert(String url) { Link l = new Link(nextId, "L" + nextId, url); nextId++; links.add(l); return l; }

    // ---------------------------------------------------------------- server side
    static void create(HttpExchange ex) throws Exception {
        String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        String key = ex.getRequestHeaders().getFirst("Idempotency-Key");
        if (key == null) { send(ex, 400, "{\"title\":\"Idempotency-Key is required for POST /v1/links\"}"); return; }
        key = key.replace("\"", "");                          // the header value is a structured-field string: "…"
        String fingerprint = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body.getBytes(StandardCharsets.UTF_8)));
        Outcome seen = keys.putIfAbsent(key, new Outcome(fingerprint, 0, null));   // atomic: one request owns the key
        if (seen != null) {
            if (!seen.fingerprint().equals(fingerprint)) send(ex, 422, "{\"title\":\"Idempotency-Key reused with a different body\"}");
            else if (seen.status() == 0) send(ex, 409, "{\"title\":\"A request with this key is still in progress\"}");
            else send(ex, seen.status(), seen.body());       // a retry gets the first answer again
            return;
        }
        String url = field(body, "url");
        if (url.contains("big-sale")) { scanStarted.countDown(); scanRelease.await(); }   // a slow malware check
        Link l = insert(url);
        String json = "{\"code\":\"" + l.code() + "\",\"url\":\"" + url + "\"}";
        keys.put(key, new Outcome(fingerprint, 201, json));   // with a database: same transaction as the insert
        send(ex, 201, json);
    }

    static void list(HttpExchange ex) throws Exception {
        Map<String, String> q = query(ex.getRequestURI().getRawQuery());
        int limit = Integer.parseInt(q.getOrDefault("limit", "20"));
        List<Link> newestFirst = new ArrayList<>(links).reversed();
        List<Link> page;
        String next = null;
        if (q.containsKey("offset")) {                        // OFFSET: skip n rows, whatever the rows are now
            page = newestFirst.stream().skip(Long.parseLong(q.get("offset"))).limit(limit).toList();
        } else {                                              // CURSOR: continue after the last row the client saw
            long after = q.containsKey("cursor")
                ? Long.parseLong(new String(Base64.getUrlDecoder().decode(q.get("cursor")), StandardCharsets.UTF_8).substring(3))
                : Long.MAX_VALUE;
            List<Link> rows = newestFirst.stream().filter(l -> l.id() < after).limit(limit + 1).toList();   // one extra row
            page = rows.subList(0, Math.min(limit, rows.size()));
            if (rows.size() > limit)                          // opaque to clients; real APIs also sign it
                next = Base64.getUrlEncoder().withoutPadding().encodeToString(("id:" + page.getLast().id()).getBytes(StandardCharsets.UTF_8));
        }
        StringJoiner items = new StringJoiner(",");
        page.forEach(l -> items.add("{\"code\":\"" + l.code() + "\"}"));
        send(ex, 200, "{\"items\":[" + items + "],\"nextCursor\":" + (next == null ? "null" : "\"" + next + "\"") + "}");
    }

    static void send(HttpExchange ex, int status, String json) throws java.io.IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", status >= 400 ? "application/problem+json" : "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (var out = ex.getResponseBody()) { out.write(bytes); }
    }

    static String field(String json, String name) {
        Matcher m = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]*)\"").matcher(json);
        return m.find() ? m.group(1) : "";
    }

    static Map<String, String> query(String raw) {
        Map<String, String> m = new HashMap<>();
        if (raw != null) for (String p : raw.split("&")) { String[] kv = p.split("=", 2); m.put(kv[0], kv.length > 1 ? kv[1] : ""); }
        return m;
    }

    // ---------------------------------------------------------------- client side
    static HttpClient client = HttpClient.newHttpClient();
    static String base;

    static HttpResponse<String> post(String key, String url) throws Exception {
        var b = HttpRequest.newBuilder(URI.create(base + "/v1/links")).POST(HttpRequest.BodyPublishers.ofString("{\"url\":\"" + url + "\"}"));
        if (key != null) b.header("Idempotency-Key", "\"" + key + "\"");
        return client.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    static String page(String query) throws Exception {
        String body = client.send(HttpRequest.newBuilder(URI.create(base + "/v1/links?" + query)).build(), HttpResponse.BodyHandlers.ofString()).body();
        StringJoiner codes = new StringJoiner(" ");
        Pattern.compile("\"code\":\"(\\w+)\"").matcher(body).results().forEach(r -> codes.add(r.group(1)));
        String next = field(body, "nextCursor");
        return codes + (next.isEmpty() ? "" : "  next=" + next);
    }

    static String show(HttpResponse<String> r) { return r.statusCode() + " " + (r.statusCode() < 300 ? "code=" + field(r.body(), "code") : field(r.body(), "title")); }

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/links", ex -> {
            try { if (ex.getRequestMethod().equals("POST")) create(ex); else list(ex); }
            catch (Exception e) { send(ex, 500, "{\"title\":\"" + e + "\"}"); }
        });
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());     // requests run concurrently
        server.start();
        base = "http://127.0.0.1:" + server.getAddress().getPort();

        System.out.println("== POST /v1/links with an Idempotency-Key ==");
        System.out.println("no key            -> " + show(post(null, "https://blog.sangam.example/pune-misal")));
        System.out.println("first attempt     -> " + show(post("k-001", "https://blog.sangam.example/pune-misal")) + "  (the reply is lost; the app retries)");
        System.out.println("retry, same key   -> " + show(post("k-001", "https://blog.sangam.example/pune-misal")) + "  (replayed: no second link)");
        System.out.println("same key, new URL -> " + show(post("k-001", "https://blog.sangam.example/other")));
        var first = CompletableFuture.supplyAsync(() -> { try { return post("k-002", "https://shop.sangam.example/big-sale"); } catch (Exception e) { throw new CompletionException(e); } });
        scanStarted.await();                                  // the first request is inside the slow check now
        var second = post("k-002", "https://shop.sangam.example/big-sale");
        scanRelease.countDown();
        System.out.println("two at once       -> " + show(first.join()) + " and " + show(second));
        System.out.println("links stored: " + links.size());

        for (int i = 3; i <= 9; i++) post("k-00" + i, "https://blog.sangam.example/post-" + i);
        System.out.println();
        System.out.println("== GET /v1/links, newest first, 3 a page ==");
        System.out.println("offset page 1: " + page("limit=3&offset=0"));
        post("k-010", "https://blog.sangam.example/post-10");
        System.out.println("  (a new link L10 arrives)");
        System.out.println("offset page 2: " + page("limit=3&offset=3") + "  <- L7 again: every row moved down a place");
        String p1 = page("limit=3");
        System.out.println("cursor page 1: " + p1);
        post("k-011", "https://blog.sangam.example/post-11");
        System.out.println("  (a new link L11 arrives)");
        System.out.println("cursor page 2: " + page("limit=3&cursor=" + p1.substring(p1.indexOf("next=") + 5)) + "  <- no repeat; L11 shows on the next refresh");
        server.stop(0);
    }
}

// Gateway.java: what an API gateway does at the edge, in one file (lesson 3.2).
// Two upstream services and a gateway in front: route by path, check a signed token,
// limit each user with a token bucket, pass the identity on, and give every request an id.
// Run: java Gateway.java
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

public class Gateway {
    static final byte[] KEY = "demo-signing-key-from-a-vault".getBytes(StandardCharsets.UTF_8);
    static final AtomicLong clockMs = new AtomicLong(1_799_000_000_000L);  // virtual time, moved by the demo
    static final HttpClient http = HttpClient.newHttpClient();
    static final AtomicInteger ids = new AtomicInteger();

    // Token bucket per user: 3 requests of burst, refilled at 1 a second.
    static final class Bucket {
        double tokens = 3; long last = clockMs.get();
        synchronized boolean take() {
            long now = clockMs.get();
            tokens = Math.min(3, tokens + (now - last) / 1000.0);
            last = now;
            if (tokens < 1) return false;
            tokens -= 1;
            return true;
        }
    }
    static final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    public static void main(String[] args) throws Exception {
        int scores = upstream("scores", ex -> "{\"match\":\"t20f-2027-mm-bb\",\"runs\":187,\"wickets\":4,\"overs\":\"18.2\"}");
        int fantasy = upstream("fantasy", ex -> "{\"team\":\"saved\",\"user\":\"" + ex.getRequestHeaders().getFirst("X-User-Id") + "\"}");
        HttpServer gw = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 64);
        gw.createContext("/", ex -> handle(ex, scores, fantasy));
        gw.start();
        String base = "http://127.0.0.1:" + gw.getAddress().getPort();

        long expiry = clockMs.get() / 1000 + 900;                              // valid for 15 minutes
        String arjun = token("u_arjun", expiry), kavya = token("u_kavya", expiry);
        // Kavya edits her own token's payload to claim another user; the old signature no longer matches.
        String forged = enc(("u_admin|" + expiry).getBytes(StandardCharsets.UTF_8)) + kavya.substring(kavya.indexOf('.'));
        call(base, "GET", "/v1/matches/t20f-2027-mm-bb/score", null, "public read, no token");
        call(base, "POST", "/v1/contests/final-mega/teams", null, "no token");
        call(base, "POST", "/v1/contests/final-mega/teams", forged, "payload edited by Kavya");
        for (int i = 1; i <= 5; i++) call(base, "POST", "/v1/contests/final-mega/teams", arjun, "Arjun, save " + i);
        clockMs.addAndGet(1_000);                                               // one second later
        call(base, "POST", "/v1/contests/final-mega/teams", arjun, "Arjun, 1 s later");
        clockMs.addAndGet(901_000);                                             // 15 minutes later
        call(base, "POST", "/v1/contests/final-mega/teams", arjun, "Arjun, token expired");
        System.exit(0);
    }

    static void handle(HttpExchange ex, int scores, int fantasy) throws IOException {
        String path = ex.getRequestURI().getPath(), rid = "req-%04d".formatted(ids.incrementAndGet());
        ex.getResponseHeaders().add("X-Request-Id", rid);
        int port;                                                   // 1. route by path prefix
        String user = null;
        if (path.startsWith("/v1/matches/")) {
            port = scores;                                          // public data: no identity needed
        } else if (path.startsWith("/v1/contests/")) {
            port = fantasy;
            user = verify(ex.getRequestHeaders().getFirst("Authorization"));   // 2. authenticate
            if (user == null) { send(ex, 401, "{\"error\":\"invalid or expired token\"}"); return; }
            if (!buckets.computeIfAbsent(user, u -> new Bucket()).take()) {    // 3. rate limit per user
                ex.getResponseHeaders().add("Retry-After", "1");
                send(ex, 429, "{\"error\":\"too many requests\"}");
                return;
            }
        } else { send(ex, 404, "{\"error\":\"no route\"}"); return; }
        HttpRequest.Builder up = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("X-Request-Id", rid)                        // 4. trace id for every hop
                .method(ex.getRequestMethod(), HttpRequest.BodyPublishers.ofInputStream(ex::getRequestBody));
        if (user != null) up.header("X-User-Id", user);             // identity, never the raw token
        try {
            HttpResponse<String> r = http.send(up.build(), HttpResponse.BodyHandlers.ofString());
            ex.getResponseHeaders().add("X-Upstream", r.headers().firstValue("X-Service").orElse("?"));
            send(ex, r.statusCode(), r.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            send(ex, 502, "{\"error\":\"upstream\"}");
        }
    }

    // A signed token: base64url("user|expiry") + "." + base64url(HMAC-SHA256). A stand-in for a JWT.
    static String token(String user, long expiresAt) throws Exception {
        String payload = enc((user + "|" + expiresAt).getBytes(StandardCharsets.UTF_8));
        return payload + "." + enc(hmac(payload));
    }

    static String verify(String header) {
        try {
            if (header == null || !header.startsWith("Bearer ")) return null;
            String[] parts = header.substring(7).split("\\.");
            if (parts.length != 2 || !MessageDigest.isEqual(hmac(parts[0]), Base64.getUrlDecoder().decode(parts[1])))
                return null;                                        // constant-time comparison of signatures
            String[] claims = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8).split("\\|");
            return Long.parseLong(claims[1]) * 1000 > clockMs.get() ? claims[0] : null;
        } catch (Exception e) {
            return null;
        }
    }

    static byte[] hmac(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(KEY, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    static String enc(byte[] b) { return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
    interface Body { String of(HttpExchange ex); }

    static int upstream(String name, Body body) throws IOException {
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 64);
        s.createContext("/", ex -> {
            ex.getRequestBody().readAllBytes();
            ex.getResponseHeaders().add("X-Service", name);
            send(ex, ex.getRequestMethod().equals("POST") ? 201 : 200, body.of(ex));
        });
        s.start();
        return s.getAddress().getPort();
    }

    static void send(HttpExchange ex, int status, String body) throws IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, b.length);
        try (var out = ex.getResponseBody()) { out.write(b); }
    }

    static void call(String base, String method, String path, String bearer, String label) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(base + path))
                .method(method, method.equals("POST") ? HttpRequest.BodyPublishers.ofString("{\"captain\":\"p_mm_7\"}")
                        : HttpRequest.BodyPublishers.noBody());
        if (bearer != null) b.header("Authorization", "Bearer " + bearer);
        HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
        System.out.printf("%-27s %-4s %-35s -> %d %s %s%s%n", label, method, path, r.statusCode(),
                r.headers().firstValue("X-Request-Id").orElse(""), r.headers().firstValue("X-Upstream").map(u -> "via " + u + " ").orElse(""),
                r.headers().firstValue("Retry-After").map(s -> "Retry-After " + s + " ").orElse("") + r.body());
    }
}

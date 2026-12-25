// LbDemo.java: both halves of the HAProxy example in lesson 3.1 (Java 25, JDK classes only).
//
//   java LbDemo.java backend <name> <workMs>          a small HTTP server with /health and /work
//   java LbDemo.java load <path> <requests> <parallel> requests through the balancer, then a report
//
// The backend has 4 worker threads, like a small pod: a fifth request waits inside the server.
// It binds a free port and writes it to <name>.port so the shell can pass it to HAProxy.
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;

public class LbDemo {

    public static void main(String[] args) throws Exception {
        switch (args[0]) {
            case "backend" -> backend(args[1], Integer.parseInt(args[2]));
            case "load" -> load(args[1], Integer.parseInt(args[2]), Integer.parseInt(args[3]));
            default -> throw new IllegalArgumentException("unknown mode " + args[0]);
        }
    }

    static void backend(String name, int workMs) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 128);
        // Health check: cheap and local. It says "this process can serve", nothing about dependencies.
        server.createContext("/health", ex -> reply(ex, 200, "ok\n"));
        // Everything else is "work": sleep stands in for CPU and I/O time.
        server.createContext("/", ex -> {
            try {
                Thread.sleep(workMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            ex.getResponseHeaders().add("X-Server", name);     // lets the load generator count per server
            reply(ex, 200, name + "\n");
        });
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.start();
        int port = server.getAddress().getPort();
        Path tmp = Path.of(name + ".port.tmp");
        Files.writeString(tmp, port + "\n");
        Files.move(tmp, Path.of(name + ".port"), StandardCopyOption.ATOMIC_MOVE);
        System.out.printf("%s listening on 127.0.0.1:%d, %d ms of work per request, 4 worker threads%n",
                name, port, workMs);
    }

    static void reply(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.sendResponseHeaders(status, bytes.length);
        try (var out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    static void load(String path, int requests, int parallel) throws Exception {
        String port = System.getenv().getOrDefault("LB_PORT", "8080");
        URI uri = URI.create("http://127.0.0.1:" + port + path);
        HttpClient client = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(2))
                .build();
        Map<String, List<Long>> byServer = new ConcurrentSkipListMap<>();
        List<Long> all = Collections.synchronizedList(new ArrayList<>());
        AtomicInteger errors = new AtomicInteger();
        Semaphore slots = new Semaphore(parallel);            // at most `parallel` requests in flight
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < requests; i++) {
                slots.acquire();
                pool.submit(() -> {
                    long t0 = System.nanoTime();
                    try {
                        HttpRequest req = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(5)).build();
                        HttpResponse<String> r = client.send(req, HttpResponse.BodyHandlers.ofString());
                        long ms = (System.nanoTime() - t0) / 1_000_000;
                        if (r.statusCode() == 200) {
                            String server = r.headers().firstValue("X-Server").orElse("unknown");
                            byServer.computeIfAbsent(server, k -> Collections.synchronizedList(new ArrayList<>())).add(ms);
                            all.add(ms);
                        } else {
                            errors.incrementAndGet();                  // 503 from HAProxy and the like
                        }
                    } catch (Exception e) {
                        errors.incrementAndGet();                      // time-out or connection failure
                    } finally {
                        slots.release();
                    }
                });
            }
        }                                                              // close() waits for every request
        System.out.printf("GET %s: %d requests, %d at a time%n", path, requests, parallel);
        byServer.forEach((server, ms) -> System.out.printf("  %s: %d answered, p50 %d ms, p99 %d ms%n",
                server, ms.size(), percentile(ms, 50), percentile(ms, 99)));
        System.out.printf("  total: %d answered, %d errors, p50 %d ms, p99 %d ms%n",
                all.size(), errors.get(), percentile(all, 50), percentile(all, 99));
    }

    static long percentile(List<Long> values, int p) {
        if (values.isEmpty()) return 0;
        List<Long> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int rank = (int) Math.ceil(p / 100.0 * sorted.size());              // nearest-rank percentile
        return sorted.get(Math.max(0, rank - 1));
    }
}

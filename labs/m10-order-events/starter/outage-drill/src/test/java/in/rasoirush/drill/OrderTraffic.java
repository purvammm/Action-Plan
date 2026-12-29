package in.rasoirush.drill;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** Checkout traffic: one order every 250 ms through order-service's real POST /orders. */
final class OrderTraffic implements AutoCloseable {

    record Placed(int n, String orderId, int status, long millis, long atNanos) {}

    private record Customer(String name, String city, String store, String phone) {}

    private static final List<Customer> CUSTOMERS = List.of(
            new Customer("Ananya", "PNQ", "PNQ-BANER", "+919000000123"),
            new Customer("Rohan", "BLR", "BLR-HSR", "+919000000124"),
            new Customer("Meera", "HYD", "HYD-GACHI", "+919000000125"));
    private static final List<String> SKUS = List.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230", "RR-SKU-0311");

    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(2)).build();
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
    private final URI orders;
    private final int base;
    private final AtomicInteger next = new AtomicInteger();
    final List<Placed> placed = new CopyOnWriteArrayList<>();

    OrderTraffic(int port, int base) {
        this.orders = URI.create("http://localhost:" + port + "/orders");
        this.base = base;
    }

    /** The order ID of the n-th order (1-based) of this run. */
    String orderId(int n) {
        return "RR-" + CUSTOMERS.get(n % CUSTOMERS.size()).city() + "-2027-" + String.format("%06d", base + n);
    }

    /** One order outside the count, so the first measured order does not pay for a cold JVM. */
    void warmUp() {
        int n = 998;
        String body = """
                {"orderId":"%s","customer":"Ananya","phone":"+919000000123","store":"PNQ-BANER","sku":"RR-SKU-0042","quantity":1}"""
                .formatted("RR-PNQ-2027-" + String.format("%06d", base + n));
        try {
            http.send(HttpRequest.newBuilder(orders).timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.discarding());
        } catch (Exception e) {
            // only a warm-up
        }
    }

    void start(Duration every) {
        timer.scheduleAtFixedRate(this::placeOne, 0, every.toMillis(), TimeUnit.MILLISECONDS);
    }

    private void placeOne() {
        int n = next.incrementAndGet();
        Customer customer = CUSTOMERS.get(n % CUSTOMERS.size());
        String body = """
                {"orderId":"%s","customer":"%s","phone":"%s","store":"%s","sku":"%s","quantity":%d}"""
                .formatted(orderId(n), customer.name(), customer.phone(), customer.store(), SKUS.get(n % SKUS.size()), 1 + n % 3);
        long start = System.nanoTime();
        int status;
        try {
            status = http.send(HttpRequest.newBuilder(orders).timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            status = -1;
        }
        placed.add(new Placed(n, orderId(n), status, (System.nanoTime() - start) / 1_000_000, start));
    }

    @Override
    public void close() throws InterruptedException {
        timer.shutdown();
        timer.awaitTermination(15, TimeUnit.SECONDS);
    }
}

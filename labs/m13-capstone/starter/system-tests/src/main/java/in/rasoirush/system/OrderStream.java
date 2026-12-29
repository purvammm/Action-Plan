package in.rasoirush.system;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Customers placing orders through the gateway at a steady rate while the chaos test breaks things.
 * Each order has its own Idempotency-Key and is retried with that key until the platform accepts it
 * (201, 202, or 200 for a replay), the way the customer app retries. An order is lost if it is never
 * accepted, or accepted but never finished; it is duplicated if one key produced two orders.
 */
public final class OrderStream implements AutoCloseable {

    public record Placed(String key, String orderId, Instant firstTry, Instant accepted, int attempts) {}

    private static final String[] STORES = {"PNQ-BANER", "PNQ-KOTHRUD", "BLR-HSR", "HYD-GACHI"};
    private static final String[] SKUS = {"RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230", "RR-SKU-0311"};

    private final String run = "chaos-" + UUID.randomUUID().toString().substring(0, 6);
    private final ScheduledExecutorService ticker = Executors.newSingleThreadScheduledExecutor();
    private final ExecutorService customers = Executors.newVirtualThreadPerTaskExecutor();
    private final ConcurrentLinkedQueue<Placed> placed = new ConcurrentLinkedQueue<>();
    private final ConcurrentLinkedQueue<String> refused = new ConcurrentLinkedQueue<>();
    private final AtomicInteger started = new AtomicInteger();
    private final AtomicInteger gaveUp = new AtomicInteger();
    private final AtomicInteger retries = new AtomicInteger();

    private OrderStream() {
    }

    public static OrderStream start(int ordersPerSecond) {
        OrderStream stream = new OrderStream();
        long period = 1_000_000 / ordersPerSecond;
        stream.ticker.scheduleAtFixedRate(() -> {
            int n = stream.started.incrementAndGet();
            stream.customers.submit(() -> stream.place(n));
        }, 0, period, TimeUnit.MICROSECONDS);
        return stream;
    }

    private void place(int n) {
        String key = run + "-" + n;
        String customer = run + "-c" + n;
        Instant first = Instant.now();
        for (int attempt = 1; Duration.between(first, Instant.now()).toSeconds() < 150; attempt++) {
            var response = Http.placeOrder(key, customer, STORES[n % 4], SKUS[(n / 4) % 4], 1, customer + "@upi");
            int status = response.status();
            if (status == 200 || status == 201 || status == 202) {
                placed.add(new Placed(key, response.text("orderId"), first, Instant.now(), attempt));
                return;
            }
            if (status >= 400 && status < 500 && status != 408 && status != 429) {
                refused.add(key + ": " + status + " " + response.body());
                return;
            }
            retries.incrementAndGet();
            Platform.pause(Math.min(250L << Math.min(attempt - 1, 3), 2000));
        }
        gaveUp.incrementAndGet();
    }

    /** Stops placing new orders and waits for the ones in flight to be accepted or given up. */
    @Override
    public void close() {
        ticker.shutdownNow();
        customers.shutdown();
        try {
            customers.awaitTermination(200, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public String run() {
        return run;
    }

    public List<Placed> placed() {
        return List.copyOf(placed);
    }

    public List<String> refused() {
        return List.copyOf(refused);
    }

    public int started() {
        return started.get();
    }

    public int gaveUp() {
        return gaveUp.get();
    }

    public int retries() {
        return retries.get();
    }

    public long acceptedBetween(Instant from, Instant to) {
        return placed.stream().filter(p -> !p.firstTry().isBefore(from) && p.firstTry().isBefore(to)).count();
    }

    /** One order placed now; returns when it is CONFIRMED and its confirmation SMS is recorded. */
    public static String probe(String customer, Duration timeout) {
        String key = "probe-" + UUID.randomUUID();
        Instant until = Instant.now().plus(timeout);
        String orderId = null;
        while (orderId == null && Instant.now().isBefore(until)) {
            var response = Http.placeOrder(key, customer, "PNQ-BANER", "RR-SKU-0042", 1, "probe@upi");
            if (response.status() >= 200 && response.status() < 300) {
                orderId = response.text("orderId");
            } else {
                Platform.pause(250);
            }
        }
        while (orderId != null && Instant.now().isBefore(until)) {
            if (Db.count("notifications", "select count(*) from notification where order_id = ? and event_type = 'OrderConfirmed'",
                    orderId) == 1) {
                return orderId;
            }
            Platform.pause(200);
        }
        throw new IllegalStateException("the probe order " + (orderId == null ? "was never accepted" : orderId + " did not finish")
                + " within " + timeout.toSeconds() + " s");
    }
}

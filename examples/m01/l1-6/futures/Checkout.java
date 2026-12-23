import java.util.concurrent.*;

// Price, stock and slot lookups run in parallel; the slowest one decides the latency.
public class Checkout {
    static String slow(String what, long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return what;
    }

    public static void main(String[] args) {
        try (ExecutorService io = Executors.newFixedThreadPool(8)) {
            long t0 = System.nanoTime();
            CompletableFuture<String> price = CompletableFuture.supplyAsync(() -> slow("price Rs 30.00", 120), io);
            CompletableFuture<String> stock = CompletableFuture.supplyAsync(() -> slow("stock 14", 180), io);
            CompletableFuture<String> slot = CompletableFuture.supplyAsync(() -> slow("slot 19:40", 90), io);
            String summary = price.thenCombine(stock, (p, s) -> p + ", " + s).thenCombine(slot, (ps, sl) -> ps + ", " + sl).join();
            System.out.printf("%s in ~%d ms (sequential would be ~390 ms)%n", summary, Math.round((System.nanoTime() - t0) / 1e6 / 10) * 10);

            // A dependency that hangs must not hang checkout: time out and fall back.
            String eta = CompletableFuture.supplyAsync(() -> slow("eta from rider app", 2_000), io)
                    .completeOnTimeout("eta unavailable", 300, TimeUnit.MILLISECONDS)
                    .join();
            System.out.println("rider ETA: " + eta);

            // Exceptions travel down the chain until something handles them.
            String paid = CompletableFuture.supplyAsync(() -> { throw new IllegalStateException("PaySetu 503"); }, io)
                    .thenApply(r -> "paid: " + r)
                    .exceptionally(e -> "payment pending (" + e.getCause().getMessage() + ")")
                    .join();
            System.out.println(paid);
        }
    }
}

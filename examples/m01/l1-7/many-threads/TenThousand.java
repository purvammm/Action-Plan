import java.time.Duration;
import java.util.concurrent.*;
import java.util.stream.IntStream;

// 10,000 tasks that each wait 200 ms for "I/O" (a stock lookup).
public class TenThousand {
    static int lookup(int i) throws InterruptedException {
        Thread.sleep(Duration.ofMillis(200));   // stands in for a blocking HTTP or JDBC call
        return i;
    }

    static long run(ExecutorService ex) throws Exception {
        long t0 = System.nanoTime();
        try (ex) {
            var futures = IntStream.range(0, 10_000).mapToObj(i -> ex.submit(() -> lookup(i))).toList();
            for (var f : futures) f.get();
        }
        return Math.round((System.nanoTime() - t0) / 1e6);
    }

    public static void main(String[] args) throws Exception {
        System.out.printf("200 platform threads : %,6d ms%n", run(Executors.newFixedThreadPool(200)));
        System.out.printf("virtual threads      : %,6d ms%n", run(Executors.newVirtualThreadPerTaskExecutor()));
        Thread vt = Thread.ofVirtual().name("order-123").unstarted(() -> {});
        System.out.println("isVirtual=" + vt.isVirtual() + ", daemon=" + vt.isDaemon());
    }
}

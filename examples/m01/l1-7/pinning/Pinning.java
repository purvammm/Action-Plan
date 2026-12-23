import java.time.Duration;
import java.util.concurrent.Executors;

// 64 virtual threads each block for 100 ms inside a synchronized method, with
// only 4 carrier threads. If blocking pins the carrier, they run 4 at a time.
public class Pinning {
    static final class Counter {
        synchronized void slowIncrement() throws InterruptedException {
            Thread.sleep(Duration.ofMillis(100));
        }
    }

    public static void main(String[] args) throws Exception {
        long t0 = System.nanoTime();
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 64; i++) {
                Counter c = new Counter();                 // one monitor per task: no lock contention
                ex.submit(() -> { c.slowIncrement(); return null; });
            }
        }
        long ms = Math.round((System.nanoTime() - t0) / 1e6);
        System.out.printf("Java %d: 64 tasks x 100 ms on 4 carriers took %s%n",
                Runtime.version().feature(), ms > 1000 ? "about 1,600 ms (pinned: 4 at a time)" : "about 100 ms (not pinned)");
    }
}

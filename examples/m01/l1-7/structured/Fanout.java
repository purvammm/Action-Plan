import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.StructuredTaskScope;
import java.util.concurrent.StructuredTaskScope.Subtask;

// Preview in JDK 27 (JEP 533, seventh preview). Run with:
//   java --enable-preview --source 27 Fanout.java
// Ask three dark stores for stock at once; if one fails, cancel the others.
public class Fanout {
    record Stock(String store, int units) {}

    static Stock ask(String store, long ms, int units) throws InterruptedException {
        Thread.sleep(Duration.ofMillis(ms));
        if (units < 0) throw new IllegalStateException(store + " is offline");
        return new Stock(store, units);
    }

    static void check(boolean kothrudDown) throws InterruptedException {
        long t0 = System.nanoTime();
        // open() uses the default joiner: every subtask must succeed. In JDK 27
        // join() throws ExecutionException as soon as one subtask fails, and the
        // scope cancels (interrupts) the subtasks that are still running.
        try (var scope = StructuredTaskScope.open()) {
            Subtask<Stock> baner = scope.fork(() -> ask("PNQ-BANER", 120, 14));
            Subtask<Stock> kothrud = scope.fork(() -> ask("PNQ-KOTHRUD", 60, kothrudDown ? -1 : 3));
            Subtask<Stock> slow = scope.fork(() -> ask("PNQ-WAKAD", 900, 8));
            scope.join();                                    // throws if any subtask failed
            System.out.println("all answered: " + baner.get() + " " + kothrud.get() + " " + slow.get());
        } catch (ExecutionException e) {
            System.out.println("failed fast: " + e.getCause().getMessage());
        }
        System.out.printf("  took about %d00 ms%n", Math.round((System.nanoTime() - t0) / 1e8));
    }

    public static void main(String[] args) throws InterruptedException {
        check(false);
        check(true);
    }
}

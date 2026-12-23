import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

// 4 threads each record 250,000 orders. Only two counters survive the race.
public class Race {
    static int plain = 0;
    static volatile int vol = 0;
    static final AtomicInteger atomic = new AtomicInteger();
    static int locked = 0;
    static final Object lock = new Object();

    public static void main(String[] args) throws Exception {
        int threads = 4, perThread = 250_000;
        try (ExecutorService pool = Executors.newFixedThreadPool(threads)) {
            CountDownLatch start = new CountDownLatch(1);
            for (int t = 0; t < threads; t++) {
                pool.submit(() -> {
                    start.await();
                    for (int i = 0; i < perThread; i++) {
                        plain++;                      // read, add, write: three steps
                        vol++;                        // volatile makes it visible, not atomic
                        atomic.incrementAndGet();     // one atomic compare-and-set loop
                        synchronized (lock) { locked++; }
                    }
                    return null;
                });
            }
            start.countDown();
        }   // close() waits for all tasks (ExecutorService is AutoCloseable since JDK 19)
        int expected = threads * perThread;
        System.out.printf("expected      %,d%n", expected);
        System.out.printf("plain int     %,d  %s%n", plain, plain == expected ? "ok" : "LOST UPDATES");
        System.out.printf("volatile int  %,d  %s%n", vol, vol == expected ? "ok" : "LOST UPDATES");
        System.out.printf("AtomicInteger %,d  %s%n", atomic.get(), atomic.get() == expected ? "ok" : "LOST UPDATES");
        System.out.printf("synchronized  %,d  %s%n", locked, locked == expected ? "ok" : "LOST UPDATES");
    }
}

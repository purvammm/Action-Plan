import java.lang.management.ManagementFactory;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.SynchronousQueue;

/**
 * Three costs that decide how many threads a server can afford, measured on this machine:
 *   1. starting a thread (platform: an OS thread with its own stack; virtual: a JDK object);
 *   2. a handoff between two threads, which is where context switches happen;
 *   3. the memory of a parked virtual thread (its stack lives on the Java heap).
 * Run with: java ThreadCosts.java
 */
public class ThreadCosts {

    public static void main(String[] args) throws Exception {
        // One carrier thread for all virtual threads, so each virtual-thread handoff below really unmounts one
        // thread and mounts the other (with 8 carriers, two threads could spin on two cores instead).
        System.setProperty("jdk.virtualThreadScheduler.parallelism", "1");
        System.out.println("1. Start and join an empty thread");
        System.out.printf("   platform thread: %.1f us each%n", startCost(Thread.ofPlatform(), 2_000));
        System.out.printf("   virtual thread:  %.2f us each%n", startCost(Thread.ofVirtual(), 50_000));

        System.out.println("2. Hand a value to another thread and back (SynchronousQueue ping-pong)");
        System.out.printf("   platform threads: %.2f us per round trip (the kernel parks and wakes OS threads)%n", pingPong(Thread.ofPlatform()));
        System.out.printf("   virtual threads:  %.2f us per round trip (the JDK unmounts one and mounts the other)%n", pingPong(Thread.ofVirtual()));

        System.out.println("3. Park 100000 virtual threads at once, as a server waiting on 100000 slow calls would");
        System.out.printf("   %.0f bytes of heap per parked virtual thread; %d OS threads in the process%n",
                parkedBytes(100_000), ManagementFactory.getThreadMXBean().getThreadCount());
        System.out.println("   the same number of platform threads would reserve 100000 x 1 MB of stack (the default -Xss on Linux x64)");
    }

    static double startCost(Thread.Builder builder, int n) throws InterruptedException {
        Thread[] threads = new Thread[n];
        for (int round = 0; round < 2; round++) {                 // the first round warms up the JIT
            long t0 = System.nanoTime();
            for (int i = 0; i < n; i++) threads[i] = builder.start(() -> { });
            for (Thread t : threads) t.join();
            if (round == 1) return (System.nanoTime() - t0) / 1e3 / n;
        }
        return 0;
    }

    static double pingPong(Thread.Builder builder) throws Exception {
        int rounds = 200_000, warmUp = 20_000;
        SynchronousQueue<Integer> ping = new SynchronousQueue<>(), pong = new SynchronousQueue<>();
        double[] result = new double[1];
        Thread echo = builder.start(() -> {
            try { for (int i = 0; i < warmUp + rounds; i++) pong.put(ping.take()); } catch (InterruptedException ignored) { }
        });
        Thread driver = builder.start(() -> {
            try {
                for (int i = 0; i < warmUp; i++) { ping.put(i); pong.take(); }
                long t0 = System.nanoTime();
                for (int i = 0; i < rounds; i++) { ping.put(i); pong.take(); }
                result[0] = (System.nanoTime() - t0) / 1e3 / rounds;
            } catch (InterruptedException ignored) { }
        });
        driver.join();
        echo.join();
        return result[0];
    }

    static double parkedBytes(int n) throws InterruptedException {
        long before = heapAfterGc();
        CountDownLatch parked = new CountDownLatch(n), release = new CountDownLatch(1);
        Thread[] threads = new Thread[n];
        for (int i = 0; i < n; i++) {
            threads[i] = Thread.ofVirtual().start(() -> {
                parked.countDown();
                try { release.await(); } catch (InterruptedException ignored) { }   // unmounts: frees its carrier
            });
        }
        parked.await();
        double perThread = (heapAfterGc() - before) / (double) n;
        release.countDown();
        for (Thread t : threads) t.join();
        return perThread;
    }

    static long heapAfterGc() throws InterruptedException {
        for (int i = 0; i < 3; i++) { System.gc(); Thread.sleep(100); }
        return ManagementFactory.getMemoryMXBean().getHeapMemoryUsage().getUsed();
    }
}

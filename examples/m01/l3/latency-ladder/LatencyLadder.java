import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Arrays;
import java.util.SplittableRandom;

/**
 * Measures two rungs of the latency ladder on the machine it runs on:
 * 1. dependent memory loads ("pointer chasing") over working sets from 32 KB to 512 MB;
 * 2. a TCP round trip over the loopback interface.
 * Numbers differ between machines and runs; the ratios are what to remember.
 * Needs about 600 MB of heap. Run with: java LatencyLadder.java
 */
public class LatencyLadder {

    static final int INTS_PER_LINE = 16;                 // a 64-byte cache line holds 16 ints
    static volatile int sink;                            // keeps the JIT from deleting the loop

    /** Links every cache line of an array of `bytes` into one random cycle; returns the array. */
    static int[] randomCycle(long bytes, long seed) {
        int lines = (int) (bytes / 64);
        int[] order = new int[lines];
        for (int i = 0; i < lines; i++) order[i] = i;
        SplittableRandom rnd = new SplittableRandom(seed);
        for (int i = lines - 1; i > 0; i--) {            // Fisher-Yates shuffle of the line order
            int j = rnd.nextInt(i + 1);
            int t = order[i]; order[i] = order[j]; order[j] = t;
        }
        int[] a = new int[lines * INTS_PER_LINE];
        for (int i = 0; i < lines; i++) {                // line order[i] points at line order[i + 1]
            a[order[i] * INTS_PER_LINE] = order[(i + 1) % lines] * INTS_PER_LINE;
        }
        return a;
    }

    /** Follows the cycle: the next address is only known when the current load finishes. */
    static int chase(int[] a, int steps) {
        int idx = 0;
        for (int i = 0; i < steps; i++) idx = a[idx];
        return idx;
    }

    static double nsPerLoad(long bytes, int steps) {
        int[] a = randomCycle(bytes, 42);
        sink = chase(a, Math.min(steps, 1_000_000));     // warm up: JIT compilation, page faults
        long t0 = System.nanoTime();
        sink = chase(a, steps);
        return (System.nanoTime() - t0) / (double) steps;
    }

    public static void main(String[] args) throws Exception {
        System.out.println("Dependent loads: each address comes from the previous load, so nothing overlaps");
        System.out.println("  working set   fits in (on most machines)    ns per load");
        Object[][] rungs = {
                {32L << 10, "L1 data cache", 20_000_000},
                {1L << 20, "L2 cache", 20_000_000},
                {4L << 20, "L3 cache, shared by all cores", 10_000_000},
                {512L << 20, "main memory (DRAM)", 5_000_000}};
        double first = 0, last = 0;
        for (Object[] r : rungs) {
            long bytes = (Long) r[0];
            double ns = nsPerLoad(bytes, (Integer) r[2]);
            if (first == 0) first = ns;
            last = ns;
            System.out.printf("  %-12s  %-29s %7.1f%n", size(bytes), r[1], ns);
        }
        System.out.printf("  main memory is about %.0f times slower than L1 here%n", last / first);

        System.out.println();
        System.out.println("TCP round trip over loopback (1 byte each way, Nagle off)");
        long[] rtt = loopbackRoundTrips(2_000, 20_000);
        Arrays.sort(rtt);
        System.out.printf("  p50 %6.1f us   p99 %6.1f us   (%,d round trips)%n",
                rtt[rtt.length / 2] / 1e3, rtt[(int) (rtt.length * 0.99)] / 1e3, rtt.length);
    }

    /** An echo server on a free loopback port and a client that times each round trip. */
    static long[] loopbackRoundTrips(int warmUp, int count) throws Exception {
        try (ServerSocket server = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            Thread echo = Thread.ofPlatform().daemon().start(() -> {
                try (Socket s = server.accept(); InputStream in = s.getInputStream(); OutputStream out = s.getOutputStream()) {
                    s.setTcpNoDelay(true);
                    int b;
                    while ((b = in.read()) != -1) out.write(b);
                } catch (Exception ignored) { }
            });
            long[] times = new long[count];
            try (Socket c = new Socket(InetAddress.getLoopbackAddress(), server.getLocalPort())) {
                c.setTcpNoDelay(true);
                InputStream in = c.getInputStream();
                OutputStream out = c.getOutputStream();
                for (int i = 0; i < warmUp + count; i++) {
                    long t0 = System.nanoTime();
                    out.write(1);
                    if (in.read() == -1) throw new IllegalStateException("echo closed");
                    if (i >= warmUp) times[i - warmUp] = System.nanoTime() - t0;
                }
            }
            echo.join(1_000);
            return times;
        }
    }

    static String size(long bytes) {
        return bytes >= 1L << 20 ? (bytes >> 20) + " MB" : (bytes >> 10) + " KB";
    }
}

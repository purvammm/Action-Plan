// Lesson 3.2 · How many simple operations does Java manage per second? A rough measurement on
// your own machine, for the rule of thumb "about 10^8 simple operations per second".
// Four kinds of step: an addition in a tight loop, a comparison in a loop over all pairs, a
// HashMap lookup with boxed keys, and a read at a random place in a 64 MB array. Each one is
// warmed up first (so the JIT has compiled it), then the median of five timed calls is reported.
// The times change from run to run and from machine to machine: compare orders of magnitude.
// Run: java --source 21 OpsPerSecond.java
//
// Recorded on the course machine on 24 December 2026 (your laptop will differ):
//   Java 21.0.13.1 on Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Linux
//   additions in a tight loop                   2.3 ms for 1.0e+07 steps: about 4.4 x 10^9 per second
//   comparisons over all pairs                 46.4 ms for 5.0e+07 steps: about 1.1 x 10^9 per second
//   HashMap lookups, 10^6 boxed keys          329.8 ms for 1.0e+07 steps: about 3.0 x 10^7 per second
//   reads at random places in 64 MB            86.8 ms for 1.0e+07 steps: about 1.2 x 10^8 per second
//   (checksum 40)
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.function.LongSupplier;

public class OpsPerSecond {
    static long sink;

    static long additions(int[] a) {
        long sum = 0;
        for (int x : a) sum += x;
        return sum;
    }

    static long pairComparisons(int[] minute) {
        long same = 0;
        for (int i = 0; i < minute.length; i++)
            for (int j = i + 1; j < minute.length; j++)
                if (minute[i] == minute[j]) same++;
        return same;
    }

    static long mapLookups(Map<Integer, Integer> seats, int[] keys) {
        long sum = 0;
        for (int k : keys) sum += seats.getOrDefault(k, 0);
        return sum;
    }

    static long randomReads(int[] big, int[] where) {
        long sum = 0;
        for (int i : where) sum += big[i];
        return sum;
    }

    /** Median milliseconds of five calls, after three warm-up calls. */
    static double medianMs(LongSupplier call) {
        for (int w = 0; w < 3; w++) sink += call.getAsLong();
        double[] t = new double[5];
        for (int k = 0; k < t.length; k++) {
            long t0 = System.nanoTime();
            sink += call.getAsLong();
            t[k] = (System.nanoTime() - t0) / 1e6;
        }
        Arrays.sort(t);
        return t[t.length / 2];
    }

    static void report(String what, double opsPerCall, LongSupplier call) {
        double ms = medianMs(call);
        double perSecond = opsPerCall / (ms / 1000);
        int e = (int) Math.floor(Math.log10(perSecond));
        System.out.printf(Locale.ROOT, "%-38s %8.1f ms for %.1e steps: about %.1f x 10^%d per second%n",
                what, ms, opsPerCall, perSecond / Math.pow(10, e), e);
    }

    static String cpu() {
        try {
            for (String line : Files.readAllLines(Path.of("/proc/cpuinfo")))
                if (line.startsWith("model name")) return line.substring(line.indexOf(':') + 1).trim();
        } catch (Exception e) { /* not Linux */ }
        String win = System.getenv("PROCESSOR_IDENTIFIER");
        return win != null ? win : "unknown CPU";
    }

    public static void main(String[] args) {
        System.out.println("Java " + System.getProperty("java.version") + " on " + cpu() + ", "
                + Runtime.getRuntime().availableProcessors() + " logical CPUs, " + System.getProperty("os.name"));
        Random rnd = new Random(42);

        int[] passengers = new int[10_000_000];
        for (int i = 0; i < passengers.length; i++) passengers[i] = rnd.nextInt(1000);
        report("additions in a tight loop", passengers.length, () -> additions(passengers));

        int[] minute = new int[10_000];
        for (int i = 0; i < minute.length; i++) minute[i] = rnd.nextInt(1440);
        report("comparisons over all pairs", (double) minute.length * (minute.length - 1) / 2, () -> pairComparisons(minute));

        Map<Integer, Integer> seats = new HashMap<>();
        for (int i = 0; i < 1_000_000; i++) seats.put(i * 7, i);
        int[] keys = new int[10_000_000];
        for (int i = 0; i < keys.length; i++) keys[i] = rnd.nextInt(7_000_000);
        report("HashMap lookups, 10^6 boxed keys", keys.length, () -> mapLookups(seats, keys));

        int[] big = new int[1 << 24];                       // 16 777 216 ints = 64 MB
        for (int i = 0; i < big.length; i++) big[i] = i;
        int[] where = new int[10_000_000];
        for (int i = 0; i < where.length; i++) where[i] = rnd.nextInt(big.length);
        report("reads at random places in 64 MB", where.length, () -> randomReads(big, where));

        System.out.println("(checksum " + sink % 1000 + ")");
    }
}

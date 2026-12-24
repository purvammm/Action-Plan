package dsajava.bench;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.function.LongSupplier;

import dsajava.array.DynamicArray;

/**
 * Simple timings of dsa-java structures against their JDK counterparts, printed as rows of the
 * README's benchmark table. Each operation runs 5 times to warm up the JIT compiler, then 7
 * timed runs alternate between the two structures, and the median is reported. This is not JMH:
 * garbage collection, the CPU's clock speed and other programs all move the numbers, so run it
 * twice on a plugged-in laptop and report the machine with the table.
 *
 * <p>Run it after {@code mvn -q test-compile}:
 * <pre>
 * java -cp target/classes:target/test-classes dsajava.bench.Bench        (WSL, Linux, macOS)
 * java -cp "target/classes;target/test-classes" dsajava.bench.Bench      (Windows PowerShell)
 * </pre>
 * Add a row for each structure you build.
 */
public final class Bench {

    private static final int WARMUP = 5;
    private static final int RUNS = 7;
    private static long sink;   // every result goes here, so the JIT cannot skip the work

    public static void main(String[] args) {
        int n = 1_000_000;
        int[] randomIndex = new Random(42).ints(n, 0, n).toArray();
        DynamicArray<Integer> fullMine = new DynamicArray<>();
        List<Integer> fullJdk = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            fullMine.add(i);
            fullJdk.add(i);
        }

        System.out.println("| Operation | dsa-java | JDK | Ratio | Why the difference |");
        System.out.println("|---|---|---|---|---|");
        row("DynamicArray vs ArrayList: append 1,000,000 Integers",
                () -> { DynamicArray<Integer> a = new DynamicArray<>(); for (int i = 0; i < n; i++) a.add(i); return a.size(); },
                () -> { List<Integer> a = new ArrayList<>(); for (int i = 0; i < n; i++) a.add(i); return a.size(); });
        row("DynamicArray vs ArrayList: 1,000,000 gets at random indices",
                () -> { long s = 0; for (int i : randomIndex) s += fullMine.get(i); return s; },
                () -> { long s = 0; for (int i : randomIndex) s += fullJdk.get(i); return s; });
        row("DynamicArray vs ArrayList: 20,000 inserts at index 0",
                () -> { DynamicArray<Integer> a = new DynamicArray<>(); for (int i = 0; i < 20_000; i++) a.add(0, i); return a.size(); },
                () -> { List<Integer> a = new ArrayList<>(); for (int i = 0; i < 20_000; i++) a.add(0, i); return a.size(); });
        System.out.println();
        System.out.println("Java " + System.getProperty("java.version") + ", " + Runtime.getRuntime().availableProcessors()
                + " processors; median of " + RUNS + " runs after " + WARMUP + " warm-up runs (checksum " + sink + ")");
    }

    private static void row(String operation, LongSupplier mine, LongSupplier jdk) {
        for (int i = 0; i < WARMUP; i++) {
            sink += mine.getAsLong();
            sink += jdk.getAsLong();
        }
        double[] a = new double[RUNS], b = new double[RUNS];
        for (int i = 0; i < RUNS; i++) {
            a[i] = millis(mine);
            b[i] = millis(jdk);
        }
        double ma = median(a), mb = median(b);
        System.out.printf(Locale.ROOT, "| %s | %.2f ms | %.2f ms | %.2f | [why] |%n", operation, ma, mb, ma / mb);
    }

    private static double millis(LongSupplier work) {
        long start = System.nanoTime();
        sink += work.getAsLong();
        return (System.nanoTime() - start) / 1e6;
    }

    private static double median(double[] xs) {
        double[] s = xs.clone();
        Arrays.sort(s);
        return s[s.length / 2];
    }
}

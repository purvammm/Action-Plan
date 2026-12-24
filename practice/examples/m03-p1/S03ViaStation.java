// M3 practice, snippet 3 of 10: shortest travel times between all pairs of n stations, changing anywhere.
// Before you run it, derive the cost: count the basic steps as a function of n, including the
// steps hidden inside library calls, then predict the "x previous" column (how much longer a
// call takes from one n to the next).
// Run: java --source 21 S03ViaStation.java
// Your machine will give other milliseconds than the recorded run in the M3 lab; compare the ratios.
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Locale;
import java.util.Random;
import java.util.function.LongSupplier;

public class S03ViaStation {
    // ---------------------------------------------------------------- the snippet
    static long allPairsTimes(int[][] direct) {
        int n = direct.length;
        int[][] t = new int[n][];
        for (int i = 0; i < n; i++) t[i] = direct[i].clone();
        for (int via = 0; via < n; via++)
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                    if (t[i][via] + t[via][j] < t[i][j]) t[i][j] = t[i][via] + t[via][j];
        return t[0][n - 1];
    }

    public static void main(String[] args) {
        header("S03 shortest travel times between all pairs of n stations");
        Random rnd = new Random(42);
        for (int n = 125; n <= 1_000; n *= 2) {
            int[][] direct = new int[n][n];
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++) direct[i][j] = i == j ? 0 : 1 + rnd.nextInt(1000);
            time(n, () -> allPairsTimes(direct));
        }
    }

    // ---------------------------------------------------------------- timing harness
    // The same in every snippet file. Before the first n it runs the snippet for half a second, so
    // that the JIT has compiled it. For each n it repeats the call until one batch lasts at least
    // 50 ms, then times five more batches (three when one call takes over 200 ms) and prints the
    // median time per call and the ratio to the previous n.
    static long sink;
    static double previous;

    static void header(String title) {
        System.out.println(title);
        System.out.println("Java " + System.getProperty("java.version") + " on " + cpu() + ", "
                + Runtime.getRuntime().availableProcessors() + " logical CPUs, " + System.getProperty("os.name"));
        System.out.printf(Locale.ROOT, "%12s %14s %12s%n", "n", "ms per call", "x previous");
    }

    static void time(long n, LongSupplier call) {
        if (previous == 0) {
            long end = System.nanoTime() + 500_000_000L;
            while (System.nanoTime() < end) sink += call.getAsLong();
        }
        int reps = 1;
        double first;
        while ((first = batch(call, reps)) < 50 && reps < (1 << 20)) reps *= 2;
        double[] ms = new double[first / reps > 200 ? 3 : 5];
        for (int k = 0; k < ms.length; k++) ms[k] = batch(call, reps) / reps;
        Arrays.sort(ms);
        double t = ms[ms.length / 2];
        String ratio = previous > 0 ? String.format(Locale.ROOT, "x%.2f", t / previous) : "";
        System.out.printf(Locale.ROOT, "%,12d %14s %12s%n", n, fmt(t), ratio);
        previous = t;
    }

    static double batch(LongSupplier call, int reps) {
        long t0 = System.nanoTime();
        for (int r = 0; r < reps; r++) sink += call.getAsLong();
        return (System.nanoTime() - t0) / 1e6;
    }

    static String fmt(double ms) {
        return String.format(Locale.ROOT, ms >= 100 ? "%.0f" : ms >= 10 ? "%.1f" : ms >= 1 ? "%.2f" : "%.3f", ms);
    }

    static String cpu() {
        try {
            for (String line : Files.readAllLines(Path.of("/proc/cpuinfo")))
                if (line.startsWith("model name")) return line.substring(line.indexOf(':') + 1).trim();
        } catch (Exception e) { /* not Linux */ }
        String windows = System.getenv("PROCESSOR_IDENTIFIER");
        return windows != null ? windows : "unknown CPU";
    }
}

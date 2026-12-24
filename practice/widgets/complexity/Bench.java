// Bench.java · records the Java timings that the complexity/growth visualiser shows
// (src/app/widgets/complexity.js reads them from practice/widgets/complexity/timings.json).
//
// Three solutions to one problem, the maximum subarray sum (LeetCode 53), on the same random
// arrays: O(n) Kadane's scan, O(n log n) divide and conquer, and O(n^2) "every start, running
// sum". Each solution is warmed up first (so the JIT has compiled it), then timed RUNS times at
// each size; small sizes repeat the call so that one run lasts at least MIN_RUN_MS, and the
// median time per call is saved. All three must agree on every input. The O(n^2) solution is not
// run at n = 1 000 000 (about 5 * 10^11 steps, many minutes); the file says so.
//
// Run with JDK 21 from the repository root:
//   java practice/widgets/complexity/Bench.java practice/widgets/complexity/timings.json
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

public class Bench {
    static final int RUNS = 7;
    static final double MIN_RUN_MS = 20;
    static final int[] SIZES = {10, 100, 1_000, 10_000, 100_000, 1_000_000};
    static final int QUADRATIC_MAX = 100_000;
    static long sink;

    interface Solution { long run(int[] a); }

    // ------------------------------------------------------------ the three solutions
    static long kadane(int[] a) {
        long best = a[0], cur = a[0];
        for (int i = 1; i < a.length; i++) {
            cur = Math.max(a[i], cur + a[i]);
            best = Math.max(best, cur);
        }
        return best;
    }

    static long divideAndConquer(int[] a) {
        return divide(a, 0, a.length - 1);
    }

    static long divide(int[] a, int lo, int hi) {
        if (lo == hi) return a[lo];
        int mid = lo + (hi - lo) / 2;
        long left = divide(a, lo, mid), right = divide(a, mid + 1, hi);
        long sum = 0, bestLeft = Long.MIN_VALUE;
        for (int i = mid; i >= lo; i--) {
            sum += a[i];
            bestLeft = Math.max(bestLeft, sum);
        }
        sum = 0;
        long bestRight = Long.MIN_VALUE;
        for (int i = mid + 1; i <= hi; i++) {
            sum += a[i];
            bestRight = Math.max(bestRight, sum);
        }
        return Math.max(Math.max(left, right), bestLeft + bestRight);
    }

    static long everyStart(int[] a) {
        long best = Long.MIN_VALUE;
        for (int i = 0; i < a.length; i++) {
            long sum = 0;
            for (int j = i; j < a.length; j++) {
                sum += a[j];
                best = Math.max(best, sum);
            }
        }
        return best;
    }

    // ------------------------------------------------------------ timing
    static int[] input(int n, long seed) {
        Random rnd = new Random(seed);
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = rnd.nextInt(201) - 100;
        return a;
    }

    /** Milliseconds per call, averaged over reps calls. */
    static double perCall(Solution s, int[] a, int reps) {
        long t0 = System.nanoTime();
        for (int r = 0; r < reps; r++) sink ^= s.run(a);
        return (System.nanoTime() - t0) / 1e6 / reps;
    }

    static double medianMs(Solution s, int[] a) {
        int reps = 1;
        while (perCall(s, a, reps) * reps < MIN_RUN_MS && reps < (1 << 24)) reps *= 2;
        double[] t = new double[RUNS];
        for (int k = 0; k < RUNS; k++) t[k] = perCall(s, a, reps);
        Arrays.sort(t);
        return t[RUNS / 2];
    }

    static void warmUp(Solution s, int n, double seconds) {
        int[] a = input(n, 7);
        long end = System.nanoTime() + (long) (seconds * 1e9);
        while (System.nanoTime() < end) sink ^= s.run(a);
    }

    static String machine() {
        String cpu = "unknown CPU";
        try {
            for (String line : Files.readAllLines(Path.of("/proc/cpuinfo"))) {
                if (line.startsWith("model name")) { cpu = line.substring(line.indexOf(':') + 1).trim(); break; }
            }
        } catch (Exception e) { /* not Linux: keep the default */ }
        return cpu + ", " + Runtime.getRuntime().availableProcessors() + " logical CPUs, " + System.getProperty("os.name") + " " + System.getProperty("os.version");
    }

    static String json(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }

    static String ms(double v) {
        if (v >= 100) return String.format("%.1f", v);
        if (v >= 1) return String.format("%.3f", v);
        return String.format("%.3g", v);
    }

    public static void main(String[] args) throws Exception {
        String[] names = {"Kadane's scan", "divide and conquer", "every start, running sum"};
        String[] classes = {"O(n)", "O(n log n)", "O(n^2)"};
        Solution[] solutions = {Bench::kadane, Bench::divideAndConquer, Bench::everyStart};
        for (int k = 0; k < 3; k++) warmUp(solutions[k], k == 2 ? 3_000 : 20_000, 1.5);
        List<StringBuilder> rows = new ArrayList<>();
        for (int k = 0; k < 3; k++) rows.add(new StringBuilder());
        for (int n : SIZES) {
            int[] a = input(n, 42);
            long answer = kadane(a);
            if (divideAndConquer(a) != answer || (n <= QUADRATIC_MAX && everyStart(a) != answer)) throw new IllegalStateException("the solutions disagree at n = " + n);
            for (int k = 0; k < 3; k++) {
                StringBuilder sb = rows.get(k);
                if (sb.length() > 0) sb.append(", ");
                if (k == 2 && n > QUADRATIC_MAX) { sb.append("{ \"n\": ").append(n).append(", \"ms\": null, \"skipped\": \"not run: about 5 * 10^11 steps would take many minutes\" }"); continue; }
                double t = medianMs(solutions[k], a);
                sb.append("{ \"n\": ").append(n).append(", \"ms\": ").append(ms(t)).append(" }");
                System.err.printf("%-11s n = %,9d  %12.6f ms%n", classes[k], n, t);
            }
        }
        StringBuilder out = new StringBuilder("{\n");
        out.append("  \"recordedAt\": ").append(json(LocalDate.now().toString())).append(",\n");
        out.append("  \"machine\": ").append(json(machine())).append(",\n");
        out.append("  \"java\": ").append(json(System.getProperty("java.version") + " (" + System.getProperty("java.vm.vendor") + ", " + System.getProperty("java.vm.name") + ")")).append(",\n");
        out.append("  \"task\": \"the maximum subarray sum (LeetCode 53) of random ints from -100 to 100\",\n");
        out.append("  \"method\": \"each solution warmed up for 1.5 s, then the median of ").append(RUNS).append(" timed runs per size; small sizes repeat the call so that a run lasts at least ").append((int) MIN_RUN_MS).append(" ms; times are per call\",\n");
        out.append("  \"bench\": \"practice/widgets/complexity/Bench.java\",\n");
        out.append("  \"solutions\": [\n");
        for (int k = 0; k < 3; k++) {
            out.append("    { \"complexity\": ").append(json(classes[k])).append(", \"name\": ").append(json(names[k])).append(", \"times\": [").append(rows.get(k)).append("] }").append(k < 2 ? ",\n" : "\n");
        }
        out.append("  ]\n}\n");
        if (args.length > 0) Files.writeString(Path.of(args[0]), out.toString());
        System.out.print(out);
        System.err.println("sink " + sink);
    }
}

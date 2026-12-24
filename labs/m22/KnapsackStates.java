import java.util.*;

// KnapsackStates.java · module 22 lab. The same question with two different DP states:
//   by weight (Knapsack 1): best[c] = the most value with total weight at most c, c = 0..W;
//   by value  (Knapsack 2): minWeight[s] = the least weight worth exactly s, s = 0..total value.
// Part 1 checks both against a brute force on small random instances. Part 2 counts the cells and the
// inner steps of both tables as the capacity W grows, with N = 100 items and values up to 1000.
// Run: java --source 21 KnapsackStates.java [seed]          (the default seed is 22)
public class KnapsackStates {
    static long steps;

    static long byWeight(int[] w, int[] v, int cap) {
        long[] best = new long[cap + 1];
        for (int i = 0; i < w.length; i++)
            for (int c = cap; c >= w[i]; c--) {                    // downwards: each item at most once
                steps++;
                best[c] = Math.max(best[c], best[c - w[i]] + v[i]);
            }
        return best[cap];
    }

    static long byValue(int[] w, int[] v, long cap) {
        int total = 0;
        for (int x : v) total += x;
        final long NONE = Long.MAX_VALUE / 2;
        long[] minWeight = new long[total + 1];
        Arrays.fill(minWeight, NONE);
        minWeight[0] = 0;
        for (int i = 0; i < w.length; i++)
            for (int s = total; s >= v[i]; s--) {                  // downwards: each item at most once
                steps++;
                minWeight[s] = Math.min(minWeight[s], minWeight[s - v[i]] + w[i]);
            }
        int best = 0;
        for (int s = 0; s <= total; s++) if (minWeight[s] <= cap) best = s;
        return best;
    }

    static long brute(int[] w, int[] v, long cap) {               // every subset: the obviously correct oracle
        long best = 0;
        for (int mask = 0; mask < (1 << w.length); mask++) {
            long weight = 0, value = 0;
            for (int i = 0; i < w.length; i++) if ((mask >> i & 1) == 1) { weight += w[i]; value += v[i]; }
            if (weight <= cap) best = Math.max(best, value);
        }
        return best;
    }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 22;
        Random rnd = new Random(seed);

        int trials = 2000;
        for (int t = 1; t <= trials; t++) {
            int n = 1 + rnd.nextInt(10), cap = rnd.nextInt(61);
            int[] w = new int[n], v = new int[n];
            for (int i = 0; i < n; i++) { w[i] = 1 + rnd.nextInt(20); v[i] = 1 + rnd.nextInt(50); }
            long a = byWeight(w, v, cap), b = byValue(w, v, cap), c = brute(w, v, cap);
            if (a != c || b != c) {
                System.out.println("Mismatch on trial " + t + ": weights " + Arrays.toString(w) + ", values " + Arrays.toString(v)
                        + ", W = " + cap + ": by weight " + a + ", by value " + b + ", brute force " + c);
                return;
            }
        }
        System.out.println("Part 1: " + trials + " random small instances (N <= 10, W <= 60): both tables match the brute force on all of them");

        int n = 100;
        int[] v = new int[n];
        int total = 0;
        for (int i = 0; i < n; i++) { v[i] = 1 + rnd.nextInt(1000); total += v[i]; }
        double[] fractions = new double[n];
        for (int i = 0; i < n; i++) fractions[i] = 0.002 + rnd.nextDouble() * 0.05;   // each weight is a share of W
        System.out.println("Part 2: N = " + n + " items, values 1 to 1000 (total value " + total + "), seed " + seed);
        System.out.printf("%12s %14s %14s %8s %12s %12s %8s %8s%n", "capacity W", "weight cells", "weight steps", "ms", "value cells", "value steps", "ms", "best");
        for (long cap = 1_000; cap <= 1_000_000_000L; cap *= 10) {
            int[] w = new int[n];
            for (int i = 0; i < n; i++) w[i] = (int) Math.max(1, Math.round(fractions[i] * cap));
            String weightCells = String.valueOf(cap + 1), weightSteps, weightMs;
            long viaWeight = -1;
            if (cap <= 10_000_000L) {
                steps = 0;
                long t0 = System.nanoTime();
                viaWeight = byWeight(w, v, (int) cap);
                weightMs = String.valueOf((System.nanoTime() - t0) / 1_000_000);
                weightSteps = String.valueOf(steps);
            } else {                                               // too big to run: 8 bytes per cell
                long would = 0;
                for (int x : w) would += Math.max(0, cap - x + 1);
                weightSteps = "~" + would;
                weightMs = "skipped";
            }
            steps = 0;
            long t0 = System.nanoTime();
            long viaValue = byValue(w, v, cap);
            long valueMs = (System.nanoTime() - t0) / 1_000_000;
            if (viaWeight >= 0 && viaWeight != viaValue) throw new AssertionError("the two tables disagree at W = " + cap);
            System.out.printf("%12d %14s %14s %8s %12d %12d %8d %8d%n", cap, weightCells, weightSteps, weightMs, total + 1, steps, valueMs, viaValue);
        }
        System.out.println("A weight table for W = 10^9 would need " + (1_000_000_001L * 8 / 1_000_000) + " MB of longs; the value table needs " + ((total + 1L) * 8 / 1000) + " KB.");
    }
}

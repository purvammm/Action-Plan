import java.util.*;

// Module 8 lab, investigation: is the check of Capacity To Ship Packages monotone, and what does
// binary search do with a check that is not? Run: java --source 21 MonotoneP1011.java [seed] [trials]
public class MonotoneP1011 {
    // Days needed when each day takes packages in order until the next one would not fit.
    static int daysNeeded(int[] weights, int capacity) {
        int needed = 1, load = 0;
        for (int w : weights) {
            if (load + w > capacity) {
                needed++;
                load = 0;
            }
            load += w;
        }
        return needed;
    }

    static int checks;

    // The smallest capacity in [max, sum] that passes the test: "at most days" or "exactly days".
    static int search(int[] weights, int days, boolean exactly) {
        int lo = 0, hi = 0;
        for (int w : weights) {
            lo = Math.max(lo, w);
            hi += w;
        }
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            checks++;
            int d = daysNeeded(weights, mid);
            if (exactly ? d == days : d <= days) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // The answer by trying every capacity from the heaviest package upwards.
    static int scan(int[] weights, int days) {
        int cap = Arrays.stream(weights).max().getAsInt();
        while (daysNeeded(weights, cap) > days) cap++;
        return cap;
    }

    static String row(int[] weights, int days, boolean exactly) {
        int max = Arrays.stream(weights).max().getAsInt(), sum = Arrays.stream(weights).sum();
        StringBuilder sb = new StringBuilder();
        for (int cap = max; cap <= sum; cap++) {
            int d = daysNeeded(weights, cap);
            sb.append((exactly ? d == days : d <= days) ? 'T' : 'F');
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 8L;
        int trials = args.length > 1 ? Integer.parseInt(args[1]) : 1000;

        int[][] smalls = {{4, 2, 5, 1, 3}, {5, 8, 8}};
        int[] dayLimits = {2, 3};
        for (int k = 0; k < smalls.length; k++) {
            int[] w = smalls[k];
            int d = dayLimits[k];
            System.out.println("weights " + Arrays.toString(w) + ", " + d + " days, capacities "
                    + Arrays.stream(w).max().getAsInt() + ".." + Arrays.stream(w).sum() + ":");
            System.out.println("  days needed <= " + d + ": " + row(w, d, false));
            System.out.println("  days needed == " + d + ": " + row(w, d, true));
            System.out.println("  search with <=: " + search(w, d, false) + ", with ==: " + search(w, d, true) + ", scan: " + scan(w, d));
        }

        Random rnd = new Random(seed);
        int wrongAtMost = 0, wrongExactly = 0;
        for (int t = 0; t < trials; t++) {
            int n = 1 + rnd.nextInt(8);
            int[] w = new int[n];
            for (int i = 0; i < n; i++) w[i] = 1 + rnd.nextInt(10);
            int days = 1 + rnd.nextInt(n);
            int truth = scan(w, days);
            if (search(w, days, false) != truth) wrongAtMost++;
            if (search(w, days, true) != truth) wrongExactly++;
        }
        System.out.println(trials + " random inputs (seed " + seed + "): <= wrong on " + wrongAtMost + ", == wrong on " + wrongExactly);

        int[] big = new int[50_000];
        Random r2 = new Random(1011);
        for (int i = 0; i < big.length; i++) big[i] = 1 + r2.nextInt(500);
        checks = 0;
        int answer = search(big, 17, false);
        int max = Arrays.stream(big).max().getAsInt();
        System.out.println("n = 50000, 17 days: capacity " + answer + " after " + checks + " checks; a scan upwards from " + max + " would make " + (answer - max + 1));
    }
}

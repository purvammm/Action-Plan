import java.util.Arrays;

// One attempt at a small Rail Saathi problem, worked through the six questions.
// Passenger counts were taken at consecutive stations of one run. Return the length of the
// longest stretch of consecutive stations in which every count is strictly higher than the
// count before it. A single station is a stretch of length 1; no stations give 0.
// Up to 10^5 stations, each count between 0 and 10^6.
public class RisingStretch {

    // Q4 Brute force: try every start and extend while the counts keep rising.
    // Worst case (every count rises): n(n - 1)/2 comparisons, so O(n^2) time and O(1) space.
    static int bruteForce(int[] counts, long[] comparisons) {
        int best = 0;
        for (int start = 0; start < counts.length; start++) {
            int end = start;                               // counts[start..end] is rising
            while (end + 1 < counts.length) {
                comparisons[0]++;
                if (counts[end + 1] > counts[end]) end++;
                else break;
            }
            best = Math.max(best, end - start + 1);
        }
        return best;
    }

    // Q5 Bottleneck: a start inside a rising stretch re-checks pairs that an earlier start
    // already checked. Keep the length of the stretch that ends here instead.
    // Q6 Invariant: after index i is processed, run is the length of the rising stretch that
    // ends at i, and best is the longest stretch inside counts[0..i].
    static int onePass(int[] counts, long[] comparisons) {
        if (counts.length == 0) return 0;
        int best = 1, run = 1;
        for (int i = 1; i < counts.length; i++) {
            comparisons[0]++;
            run = counts[i] > counts[i - 1] ? run + 1 : 1; // strictly higher: an equal count restarts
            best = Math.max(best, run);
        }
        return best;
    }

    // The input that breaks a technique: with >= the equal pair 150, 150 counts as a rise.
    static int onePassWithGreaterOrEqual(int[] counts) {
        if (counts.length == 0) return 0;
        int best = 1, run = 1;
        for (int i = 1; i < counts.length; i++) {
            run = counts[i] >= counts[i - 1] ? run + 1 : 1;
            best = Math.max(best, run);
        }
        return best;
    }

    public static void main(String[] args) {
        // Q3 Solved by hand before any code was written: 150, 160, 180, 195 (stations 3..6), so 4.
        int[] counts = {120, 135, 150, 150, 160, 180, 195, 175};
        long[] c = new long[1];
        System.out.println("counts      = " + Arrays.toString(counts));
        System.out.println("brute force = " + bruteForce(counts, c));
        System.out.println("one pass    = " + onePass(counts, c));
        System.out.println("with >=     = " + onePassWithGreaterOrEqual(counts) + "  (wrong: 150 to 150 is not a rise)");

        // Q1 Edge cases from the contract: no stations, one station, two equal counts.
        int[][] edges = {{}, {90}, {50, 50}};
        for (int[] e : edges)
            System.out.println("edge " + Arrays.toString(e) + " -> brute " + bruteForce(e, c) + ", one pass " + onePass(e, c));

        // Q2 Constraints: with 10^5 stations the brute force's n(n - 1)/2 comparisons would be
        // about 5 * 10^9, so aim for O(n). Its worst case is a run whose counts only rise.
        int n = 2000;
        int[] rising = new int[n];
        for (int i = 0; i < n; i++) rising[i] = 100 + i;
        long[] b = new long[1], o = new long[1];
        int r1 = bruteForce(rising, b), r2 = onePass(rising, o);
        System.out.println("n = " + n + " rising counts: answer " + r1 + " and " + r2);
        System.out.println("  brute force comparisons: " + b[0]);
        System.out.println("  one pass comparisons:    " + o[0]);
    }
}

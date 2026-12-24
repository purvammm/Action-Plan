import java.util.*;

public class LineDp {
    // Shape 2, take or skip: a Rail Saathi track gang can work night i for revenue[i] (in thousands of
    // rupees), but after a working night it must rest for the next k nights.
    // State: best[i] = the most revenue from the first i nights (nights 0..i-1).
    // Transition: night i - 1 is either skipped (best[i - 1]) or worked, which forces nights i - 1 - k .. i - 2
    // to be rest nights (revenue[i - 1] + best[max(0, i - 1 - k)]).
    static long[] gangTable(int[] revenue, int k) {
        int n = revenue.length;
        long[] best = new long[n + 1];                    // best[0] = 0: no nights, no revenue
        for (int i = 1; i <= n; i++) {
            long skip = best[i - 1];
            long take = revenue[i - 1] + best[Math.max(0, i - 1 - k)];
            best[i] = Math.max(skip, take);
        }
        return best;
    }

    static List<Integer> nightsWorked(int[] revenue, int k, long[] best) {
        List<Integer> nights = new ArrayList<>();
        int i = revenue.length;
        while (i > 0) {
            if (best[i] == best[i - 1]) i--;              // skipping night i - 1 is a best choice
            else {
                nights.add(i - 1);                        // night i - 1 was worked
                i = Math.max(0, i - 1 - k);
            }
        }
        Collections.reverse(nights);
        return nights;
    }

    // Shape 3, the last piece: a list of platform numbers 1..12 was printed without separators.
    // State: ways[i] = the number of ways to read the first i digits as platform numbers.
    static long readings(String s) {
        int n = s.length();
        long[] ways = new long[n + 1];
        ways[0] = 1;                                      // the empty prefix has exactly one reading
        for (int i = 1; i <= n; i++) {
            if (s.charAt(i - 1) != '0') ways[i] += ways[i - 1];                            // last piece: 1..9
            if (i >= 2 && s.charAt(i - 2) == '1' && s.charAt(i - 1) <= '2') ways[i] += ways[i - 2];   // 10, 11, 12
        }
        return ways[n];
    }

    // Shape 4, the last unit of an amount: the fewest perfect squares that add up to v.
    static int[] fewestSquares(int limit) {
        int[] dp = new int[limit + 1];
        for (int v = 1; v <= limit; v++) {
            dp[v] = Integer.MAX_VALUE;
            for (int q = 1; q * q <= v; q++) dp[v] = Math.min(dp[v], dp[v - q * q] + 1);   // dp[v - q*q] is final
        }
        return dp;
    }

    static int greedySquares(int v) {                     // always the largest square that fits
        int count = 0;
        while (v > 0) {
            int q = (int) Math.sqrt(v);
            while (q * q > v) q--;
            v -= q * q;
            count++;
        }
        return count;
    }

    public static void main(String[] args) {
        int[] revenue = {5, 1, 8, 6, 2, 9, 3, 7};
        System.out.println("revenue = " + Arrays.toString(revenue));
        for (int k : new int[] {0, 2}) {
            long[] best = gangTable(revenue, k);
            System.out.println("rest " + k + " nights: best = " + Arrays.toString(best) + ", worked " + nightsWorked(revenue, k, best));
        }
        for (String s : new String[] {"1121", "1012", "1001", "12121"})
            System.out.println("readings of " + s + ": " + readings(s));
        int[] dp = fewestSquares(30);
        System.out.println("fewest squares 1..13: " + Arrays.toString(Arrays.copyOfRange(dp, 1, 14)));
        int first = 1;
        while (greedySquares(first) == dp[first]) first++;
        System.out.println("largest square first is first wrong at " + first + ": greedy " + greedySquares(first) + ", best " + dp[first]);
    }
}

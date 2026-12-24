import java.util.Arrays;

// The code from a mock interview, with the spoken steps as comments. The problem: a Rail Saathi
// ticket counter records sales[i], the tickets sold in hour i. Return the largest total sold in
// any k consecutive hours (1 <= k <= n <= 10^5, 0 <= sales[i] <= 10^9).
public class BusiestWindow {

    // "The simplest correct approach adds up every window of k hours: n - k + 1 windows of
    //  k additions each, so O(n * k) time and O(1) space. With n = 10^5 and k = n / 2 that is
    //  about 2.5 * 10^9 additions, too slow, but it is my oracle for testing."
    static long brute(int[] sales, int k) {
        long best = Long.MIN_VALUE;
        for (int start = 0; start + k <= sales.length; start++) {
            long sum = 0;
            for (int i = start; i < start + k; i++) sum += sales[i];
            best = Math.max(best, sum);
        }
        return best;
    }

    // "Two neighbouring windows share k - 1 hours, so I keep the current sum, add the hour
    //  that enters and subtract the hour that leaves. One pass: O(n) time, O(1) space. The
    //  sum needs a long: 10^5 hours of 10^9 tickets is far beyond 2^31 - 1."
    static long busiest(int[] sales, int k) {
        long window = 0;
        for (int i = 0; i < k; i++) window += sales[i];   // the first window, hours 0..k-1
        long best = window;
        // Invariant: before hour i is added, window = sales[i-k] + ... + sales[i-1].
        for (int i = k; i < sales.length; i++) {
            window += sales[i] - sales[i - k];            // hour i enters, hour i - k leaves
            best = Math.max(best, window);
        }
        return best;
    }

    // The first draft, before testing aloud found the loop bound.
    static long firstDraft(int[] sales, int k) {
        long window = 0;
        for (int i = 0; i < k; i++) window += sales[i];
        long best = window;
        for (int i = k; i <= sales.length; i++) {
            window += sales[i] - sales[i - k];
            best = Math.max(best, window);
        }
        return best;
    }

    public static void main(String[] args) {
        int[] sales = {120, 340, 560, 410, 90, 700, 650};
        int k = 3;
        System.out.println("sales = " + Arrays.toString(sales) + ", k = " + k);
        StringBuilder sums = new StringBuilder();
        long window = sales[0] + sales[1] + sales[2];
        sums.append(window);
        for (int i = k; i < sales.length; i++) {
            window += sales[i] - sales[i - k];
            sums.append(' ').append(window);
        }
        System.out.println("window sums, traced aloud: " + sums);

        // "Before I run anything, here are the tests I want and what I expect from each."
        Object[][] tests = {
            {"the example", sales, 3, 1440L},
            {"k equal to n", sales, 7, 2870L},
            {"k = 1", sales, 1, 700L},
            {"every hour the same", new int[]{200, 200, 200, 200}, 3, 600L},
            {"large counts, beyond int", new int[]{1_000_000_000, 1_000_000_000, 1_000_000_000}, 3, 3_000_000_000L}
        };
        boolean agree = true;
        for (Object[] t : tests) {
            int[] s = (int[]) t[1];
            int kk = (int) t[2];
            long expect = (long) t[3], got = busiest(s, kk);
            agree &= brute(s, kk) == got;
            System.out.println("Test, " + t[0] + ": expect " + expect + ", got " + got);
        }
        System.out.println("brute force agrees on every test: " + agree);
        try {
            firstDraft(sales, k);
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("first draft: " + e.getMessage());
        }
    }
}

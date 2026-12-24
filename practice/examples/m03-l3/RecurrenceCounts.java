// Lesson 3.3 · Recurrences checked by counting. Four recursive methods count their own work, and
// each count is printed next to the closed form that the recursion tree predicts.
//   merge sort        T(n) = 2T(n/2) + n      element moves = n log2 n for n a power of two
//   peel the largest  T(n) = T(n - 1) + n     steps = n(n + 1)/2 - 1 (the call for n = 1 scans nothing)
//   subsets           T(n) = 2T(n - 1) + 1    calls = 2^(n+1) - 1
//   ticket sequences  plain recursion against memoised recursion (states x transitions)
// Run: java --source 21 RecurrenceCounts.java
import java.util.Arrays;

public class RecurrenceCounts {
    static long work;

    // Merge sort: two halves, then a merge that writes every element of the range once.
    static void mergeSort(int[] a, int[] tmp, int lo, int hi) {          // sorts a[lo..hi)
        if (hi - lo <= 1) return;
        int mid = lo + (hi - lo) / 2;
        mergeSort(a, tmp, lo, mid);
        mergeSort(a, tmp, mid, hi);
        int i = lo, j = mid, k = lo;
        while (k < hi) {
            tmp[k++] = (j >= hi || (i < mid && a[i] <= a[j])) ? a[i++] : a[j++];
            work++;                                                     // one element moved
        }
        System.arraycopy(tmp, lo, a, lo, hi - lo);
    }

    // Peel the largest fare off the end: scan n, then recurse on n - 1.
    static void peel(int[] fares, int n) {
        if (n <= 1) return;
        int big = 0;
        for (int i = 0; i < n; i++) { work++; if (fares[i] > fares[big]) big = i; }
        int t = fares[big]; fares[big] = fares[n - 1]; fares[n - 1] = t;
        peel(fares, n - 1);
    }

    // Every subset of the stations i..n-1: leave station i out, or take it.
    static void subsets(int i, int n) {
        work++;                                                         // one call
        if (i == n) return;
        subsets(i + 1, n);
        subsets(i + 1, n);
    }

    // Ways to cover a journey of n stops with tickets for 1, 2 or 3 stops.
    static long plainCalls, memoCalls;
    static long ways(int n) {
        plainCalls++;
        if (n == 0) return 1;
        if (n < 0) return 0;
        return ways(n - 1) + ways(n - 2) + ways(n - 3);
    }
    static long waysMemo(int n, long[] memo) {                         // memo[n] == -1: not known yet
        memoCalls++;
        if (n == 0) return 1;
        if (n < 0) return 0;
        if (memo[n] != -1) return memo[n];
        return memo[n] = waysMemo(n - 1, memo) + waysMemo(n - 2, memo) + waysMemo(n - 3, memo);
    }

    public static void main(String[] args) {
        System.out.println("merge sort, T(n) = 2T(n/2) + n");
        for (int n : new int[]{1024, 2048, 4096, 8192}) {
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = (int) ((i * 7919L) % n);
            work = 0;
            mergeSort(a, new int[n], 0, n);
            int log = Integer.numberOfTrailingZeros(n);
            System.out.printf(java.util.Locale.ROOT, "  n = %4d: %6d moves, n log2 n = %d * %d = %d%n", n, work, n, log, (long) n * log);
        }
        System.out.println("peel the largest, T(n) = T(n-1) + n");
        for (int n : new int[]{1000, 2000, 4000}) {
            int[] fares = new int[n];
            for (int i = 0; i < n; i++) fares[i] = (int) ((i * 7919L) % 10007);
            work = 0;
            peel(fares, n);
            System.out.printf(java.util.Locale.ROOT, "  n = %4d: %8d steps, n(n+1)/2 - 1 = %d%n", n, work, (long) n * (n + 1) / 2 - 1);
        }
        System.out.println("subsets, T(n) = 2T(n-1) + 1");
        for (int n : new int[]{10, 15, 20}) {
            work = 0;
            subsets(0, n);
            System.out.printf(java.util.Locale.ROOT, "  n = %2d: %7d calls, 2^(n+1) - 1 = %d%n", n, work, (1L << (n + 1)) - 1);
        }
        System.out.println("ticket sequences: plain recursion against memoised");
        for (int n : new int[]{10, 15, 20, 25}) {
            plainCalls = 0;
            long w = ways(n);
            long[] memo = new long[n + 1];
            Arrays.fill(memo, -1);
            memoCalls = 0;
            long wm = waysMemo(n, memo);
            System.out.printf(java.util.Locale.ROOT, "  n = %2d: %7d ways, plain %8d calls, memoised %3d calls (1 + 3n = %d)%n",
                    n, w, plainCalls, memoCalls, 1 + 3 * n);
            if (w != wm) throw new AssertionError("the two versions disagree");
        }
    }
}

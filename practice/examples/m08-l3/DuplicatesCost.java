import java.util.Arrays;

public class DuplicatesCost {
    static long probes;

    // Distinct values: the first index with a[i] <= a[n - 1] is the minimum.
    static int minIndexDistinct(int[] a) {
        int last = a[a.length - 1], lo = 0, hi = a.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            probes++;
            if (a[mid] <= last) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // Duplicates allowed (LeetCode 154): when a[mid] == a[hi] the drop could be on either side,
    // so only hi itself can be discarded (a[mid] has the same value and stays in range).
    static int minValueWithDuplicates(int[] a) {
        int lo = 0, hi = a.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            probes++;
            if (a[mid] < a[hi]) hi = mid;
            else if (a[mid] > a[hi]) lo = mid + 1;
            else hi--;
        }
        return a[lo];
    }

    // n - 1 ones and a single 0 at index p: a sorted array [0, 1, ..., 1] rotated so that 0 lands at p.
    static int[] onesWithZeroAt(int n, int p) {
        int[] a = new int[n];
        Arrays.fill(a, 1);
        a[p] = 0;
        return a;
    }

    public static void main(String[] args) {
        int n = 1_000_000;
        int[] distinct = new int[n];
        for (int i = 0; i < n; i++) distinct[i] = (i + 400_000) % n;      // 400000, ..., 999999, 0, ..., 399999
        probes = 0;
        int at = minIndexDistinct(distinct);
        System.out.println("distinct values, n = 1,000,000: minimum at index " + at + " after " + probes + " probes");

        for (int p : new int[]{1, 500_000, 999_998}) {
            probes = 0;
            int min = minValueWithDuplicates(onesWithZeroAt(n, p));
            System.out.println("ones with a 0 at index " + p + ": minimum " + min + " after " + probes + " probes");
        }

        int small = 1000;
        long worst = 0;
        int worstP = -1;
        for (int p = 0; p < small; p++) {
            probes = 0;
            if (minValueWithDuplicates(onesWithZeroAt(small, p)) != 0) throw new AssertionError();
            if (probes > worst) { worst = probes; worstP = p; }
        }
        System.out.println("n = 1000, every position of the 0: worst case " + worst + " probes (0 at index " + worstP + ")");
    }
}

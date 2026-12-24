import java.util.Arrays;
import java.util.Random;

public class Overtakes {
    // Trains leave Mumbai in the order 0, 1, 2, ... and arrive at Surat in the order given by
    // arrival. Train b overtook train a when a left first (a < b) but b arrived first, that is, when
    // b stands before a in arrival: an inversion, a pair i < j with arrival[i] > arrival[j].

    static long bruteForce(int[] arrival) {                // every pair: O(n^2)
        long count = 0;
        for (int i = 0; i < arrival.length; i++)
            for (int j = i + 1; j < arrival.length; j++)
                if (arrival[i] > arrival[j]) count++;
        return count;
    }

    // sortCount(a, buf, lo, hi) sorts a[lo..hi) and returns the number of inversions inside it.
    static long sortCount(int[] a, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return 0;
        int mid = lo + (hi - lo) / 2;
        long count = sortCount(a, buf, lo, mid) + sortCount(a, buf, mid, hi);
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) {
            if (a[i] <= a[j]) buf[k++] = a[i++];
            else {
                count += mid - i;                          // a[j] is smaller than all of a[i..mid)
                buf[k++] = a[j++];
            }
        }
        while (i < mid) buf[k++] = a[i++];
        while (j < hi) buf[k++] = a[j++];
        System.arraycopy(buf, lo, a, lo, hi - lo);
        return count;
    }

    static long mergeCount(int[] arrival) {
        int[] a = arrival.clone();                         // sort a copy: the caller's order is kept
        return sortCount(a, new int[a.length], 0, a.length);
    }

    static int[] shuffledTrains(int n, long seed) {        // a random arrival order of trains 0..n-1
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = i;
        Random rnd = new Random(seed);
        for (int i = n - 1; i > 0; i--) {
            int j = rnd.nextInt(i + 1);
            int t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    public static void main(String[] args) {
        int[] arrival = {2, 0, 3, 1, 4};
        System.out.println("arrival order " + Arrays.toString(arrival));
        System.out.println("  brute force: " + bruteForce(arrival) + " overtakes");
        System.out.println("  merge sort:  " + mergeCount(arrival) + " overtakes");
        int[] day = shuffledTrains(20_000, 7);
        System.out.println("20000 trains: both methods agree: " + (bruteForce(day) == mergeCount(day)));
        int[] week = shuffledTrains(100_000, 7);
        long big = mergeCount(week);
        System.out.println("100000 trains: " + big + " overtakes, more than an int holds: " + (big > Integer.MAX_VALUE));
    }
}

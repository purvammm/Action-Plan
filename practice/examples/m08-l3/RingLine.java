import java.util.Arrays;

public class RingLine {
    // The first index with km[i] <= km[n - 1]: the start of the second sorted run, which holds
    // the smallest value. Invariant: km[i] > last for i < lo, and km[i] <= last for i >= hi.
    static int depotIndex(int[] km) {
        int last = km[km.length - 1], lo = 0, hi = km.length - 1;   // index n - 1 always qualifies
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (km[mid] <= last) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // Exact search in the sorted range km[from..to).
    static int find(int[] km, int from, int to, int x) {
        int lo = from, hi = to;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (km[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo < to && km[lo] == x ? lo : -1;
    }

    // Two steps: find where the runs meet, then search the one run that can hold x.
    static int searchTwoStep(int[] km, int x) {
        int start = depotIndex(km), n = km.length;
        return x <= km[n - 1] ? find(km, start, n, x) : find(km, 0, start, x);
    }

    // One pass: one half of [lo, hi] is always sorted; keep the half whose range can hold x.
    static int searchOnePass(int[] km, int x) {
        int lo = 0, hi = km.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (km[mid] == x) return mid;
            if (km[lo] <= km[mid]) {                         // km[lo..mid] is sorted
                if (km[lo] <= x && x < km[mid]) hi = mid - 1;
                else lo = mid + 1;
            } else {                                         // km[mid..hi] is sorted
                if (km[mid] < x && x <= km[hi]) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return -1;
    }

    // A peak of a load profile: the first i with load[i] > load[i + 1] (or the last index).
    static int peakIndex(int[] load) {
        int lo = 0, hi = load.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;                    // mid < hi, so mid + 1 is a valid index
            if (load[mid] > load[mid + 1]) hi = mid;         // falling: a peak is at mid or to its left
            else lo = mid + 1;                               // rising: a peak is to the right of mid
        }
        return lo;
    }

    public static void main(String[] args) {
        // Km posts of the stations on a 120 km ring line, listed from the train's current station.
        int[] km = {63, 71, 84, 97, 105, 112, 0, 9, 17, 26, 34, 48, 55};
        System.out.println("board = " + Arrays.toString(km));
        System.out.println("depot (km 0) at index " + depotIndex(km));
        for (int x : new int[]{17, 97, 55, 63, 50}) {
            System.out.println("km " + x + ": two-step " + searchTwoStep(km, x) + ", one-pass " + searchOnePass(km, x));
        }
        int[] straight = {0, 9, 17, 26, 34};
        System.out.println("not rotated " + Arrays.toString(straight) + ": depot at index " + depotIndex(straight) + ", km 26 at " + searchTwoStep(straight, 26));

        // Passengers on board per segment of one run: they rise, then fall.
        int[] load = {120, 340, 510, 760, 905, 880, 610, 300, 90};
        System.out.println("load = " + Arrays.toString(load) + ": busiest segment " + peakIndex(load));
        int[] bumpy = {1, 3, 2, 5, 4};
        System.out.println("bumpy = " + Arrays.toString(bumpy) + ": a peak at " + peakIndex(bumpy) + " (index 1 is a peak too)");
    }
}

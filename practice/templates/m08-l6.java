import java.util.*;

class OrderedSearchTemplates {
    // TreeMap and TreeSet are red-black trees: every query below is O(log n) and returns null when
    // no key qualifies. floor <= x, ceiling >= x, lower < x, higher > x.

    // The value in force at time t: the entry with the largest key <= t (a "version" or "as of" lookup).
    // Invariant of the history: each key is the time from which its value holds.
    static <V> V valueAt(TreeMap<Integer, V> history, int t, V none) {
        Map.Entry<Integer, V> e = history.floorEntry(t);
        return e == null ? none : e.getValue();          // null means "nothing at or before t"
    }

    // The element of a set nearest to x (ties to the smaller one), or null for an empty set.
    static Integer nearest(TreeSet<Integer> set, int x) {
        Integer below = set.floor(x), above = set.ceiling(x);     // keep them boxed: either may be null
        if (below == null) return above;
        if (above == null) return below;
        return (long) x - below <= (long) above - x ? below : above;
    }

    // A window of the last k values kept in a TreeSet: is some earlier value within t of x?
    // Invariant: before index i the set holds exactly nums[i - k .. i - 1] (as longs, so x - t cannot overflow).
    static boolean nearbyPair(int[] nums, int k, long t) {
        TreeSet<Long> window = new TreeSet<>();
        for (int i = 0; i < nums.length; i++) {
            long x = nums[i];
            Long c = window.ceiling(x - t);                       // the smallest value >= x - t
            if (c != null && c <= x + t) return true;
            window.add(x);
            if (i >= k) window.remove((long) nums[i - k]);
        }
        return false;
    }

    // When the keys never change after loading (or only ever arrive in increasing order), a sorted
    // int[] or ArrayList plus your own binary search does the same job with no boxing and less memory.
    // floor as "upper bound minus one": returns the index of the largest key <= x, or -1.
    static int floorIndex(int[] sorted, int x) {
        int lo = 0, hi = sorted.length;
        // Invariant: sorted[i] <= x for i < lo, and sorted[i] > x for i >= hi.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (sorted[mid] > x) hi = mid;
            else lo = mid + 1;
        }
        return lo - 1;
    }
}

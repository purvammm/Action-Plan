// BinarySearchLoops.java · when a binary search loops forever: a "last true" search with the lower
// midpoint, the same search with the upper midpoint, a "first true" search, a closed-interval loop
// that forgets the + 1, and the midpoint overflow, each run with an iteration cap.
// Questions: java-midpoint.
// Run: java --source 21 BinarySearchLoops.java
public class BinarySearchLoops {
    static final int CAP = 100;

    // Last index i with a[i] <= x, on [lo, hi] with the answer known to be in range.
    static String lastAtMostLowerMid(int[] a, int x) {
        int lo = 0, hi = a.length - 1, steps = 0;
        while (lo < hi) {
            if (++steps > CAP) return "stuck at lo = " + lo + ", hi = " + hi;
            int mid = lo + (hi - lo) / 2;
            if (a[mid] <= x) lo = mid; else hi = mid - 1;
        }
        return "index " + lo + " after " + steps + " steps";
    }
    static String lastAtMostUpperMid(int[] a, int x) {
        int lo = 0, hi = a.length - 1, steps = 0;
        while (lo < hi) {
            if (++steps > CAP) return "stuck at lo = " + lo + ", hi = " + hi;
            int mid = lo + (hi - lo + 1) / 2;
            if (a[mid] <= x) lo = mid; else hi = mid - 1;
        }
        return "index " + lo + " after " + steps + " steps";
    }
    // First index i with a[i] >= x in [0, n]: half-open, lower midpoint, hi = mid.
    static String firstAtLeast(int[] a, int x) {
        int lo = 0, hi = a.length, steps = 0;
        while (lo < hi) {
            if (++steps > CAP) return "stuck";
            int mid = lo + (hi - lo) / 2;
            if (a[mid] >= x) hi = mid; else lo = mid + 1;
        }
        return "index " + lo + " after " + steps + " steps";
    }
    // Closed interval [lo, hi] with lo = mid instead of mid + 1.
    static String closedNoPlusOne(int[] a, int x) {
        int lo = 0, hi = a.length - 1, steps = 0;
        while (lo <= hi) {
            if (++steps > CAP) return "stuck at lo = " + lo + ", hi = " + hi;
            int mid = lo + (hi - lo) / 2;
            if (a[mid] == x) return "found at " + mid;
            if (a[mid] < x) lo = mid; else hi = mid - 1;
        }
        return "not found";
    }

    public static void main(String[] args) {
        int[] fares = {120, 250, 250, 480, 900};
        System.out.println("last fare <= 480, lower midpoint and lo = mid: " + lastAtMostLowerMid(fares, 480));
        System.out.println("last fare <= 480, upper midpoint and lo = mid: " + lastAtMostUpperMid(fares, 480));
        System.out.println("first fare >= 250, lower midpoint and hi = mid: " + firstAtLeast(fares, 250));
        System.out.println("closed interval, lo = mid when a[mid] < x, searching 900: " + closedNoPlusOne(fares, 900));
        int lo = 1_000_000_000, hi = 2_000_000_000;
        System.out.println("lo = 10^9, hi = 2 * 10^9: (lo + hi) / 2 = " + (lo + hi) / 2 + ", lo + (hi - lo) / 2 = " + (lo + (hi - lo) / 2));
    }
}

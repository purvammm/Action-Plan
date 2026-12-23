// Wrong version w2 of P1011: Counting days from zero (generated from the reference by tools/run-java.mjs)
class Solution {
    public int shipWithinDays(int[] weights, int days) {
        int lo = 0, hi = 0;
        for (int w : weights) {
            lo = Math.max(lo, w);                      // the ship must carry the heaviest package
            hi += w;                                   // capacity = total weight ships everything in one day
        }
        // Invariant: every capacity below lo needs more than `days` days, and capacity hi is enough.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (daysNeeded(weights, mid) <= days) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // Days needed when each day takes packages in order until the next one would exceed the capacity.
    private int daysNeeded(int[] weights, int capacity) {
        int needed = 0, load = 0;
        for (int w : weights) {
            if (load + w > capacity) {                 // w does not fit today: it starts the next day
                needed++;
                load = 0;
            }
            load += w;
        }
        return needed;
    }
}

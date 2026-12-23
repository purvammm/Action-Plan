// Wrong version w3 of RS07: Strictly after instead of at or after (generated from the reference by tools/run-java.mjs)
class Solution {
    public int nextDeparture(int[] departures, int t) {
        int n = departures.length;

        // 1. Find the earliest departure of the day: the point where the list drops.
        int lo = 0, hi = n - 1;
        // Invariant: the index of the earliest departure lies in [lo, hi].
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (departures[mid] > departures[hi]) lo = mid + 1;   // the drop is after mid
            else hi = mid;                                        // mid..hi increases: earliest is mid or before
        }
        int start = lo;

        // 2. Position i of the day in time order is index (start + i) % n. Find the first
        //    position whose departure is at or after t.
        lo = 0;
        hi = n;
        // Invariant: positions before lo leave before t; positions from hi on leave at or after t.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (departures[(start + mid) % n] <= t) lo = mid + 1;
            else hi = mid;
        }

        // 3. Every departure today is before t: the next train is tomorrow's earliest.
        return lo == n ? start : (start + lo) % n;
    }
}

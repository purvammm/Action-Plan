class Solution {
    public int splitArray(int[] nums, int k) {
        int lo = 0, hi = 0;
        for (int x : nums) {
            lo = Math.max(lo, x);                      // some piece contains the largest value
            hi += x;                                   // one piece holds everything (at most 10^9: fits in an int)
        }
        // Invariant: no split into k pieces has a largest sum below lo, and some split has a largest sum <= hi.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Trace.row("lo", lo, "hi", hi, "mid", mid, "pieces needed", piecesNeeded(nums, mid), "possible", piecesNeeded(nums, mid) <= k); // @trace
            if (piecesNeeded(nums, mid) <= k) hi = mid;   // fewer pieces can always be split further
            else lo = mid + 1;
        }
        return lo;
    }

    // The fewest pieces with every piece sum at most cap, cutting greedily from the left.
    private int piecesNeeded(int[] nums, int cap) {
        int pieces = 1, sum = 0;
        for (int x : nums) {
            if (sum + x > cap) {                       // x does not fit in this piece: it starts the next one
                pieces++;
                sum = 0;
            }
            sum += x;
        }
        return pieces;
    }
}

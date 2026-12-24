class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;                     // at most 200 * 100 = 20 000
        if (total % 2 != 0) return false;                  // an odd total has no equal halves
        int target = total / 2;
        boolean[] can = new boolean[target + 1];           // can[s]: some subset of the items so far sums to s
        can[0] = true;                                     // the empty subset
        // Invariant: after item x is processed, can[s] is true exactly when some subset of the items
        // processed so far sums to s (each item used at most once).
        for (int x : nums) {
            for (int s = target; s >= x; s--)              // downwards, so can[s - x] still excludes this item
                if (can[s - x]) can[s] = true;
            java.util.List<Integer> sums = new java.util.ArrayList<>(); for (int s = 0; s <= target; s++) if (can[s]) sums.add(s); // @trace
            Trace.row("item", x, "reachable sums", sums, "can[target]", can[target]); // @trace
            if (can[target]) return true;                  // one half found; the rest is the other half
        }
        return false;
    }
}

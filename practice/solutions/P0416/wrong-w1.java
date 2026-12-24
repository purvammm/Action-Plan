// Wrong version w1 of P0416: Looping the sums upwards (generated from the reference by tools/run-java.mjs)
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
            for (int s = x; s <= target; s++)              // upwards: can[s - x] may already use this item
                if (can[s - x]) can[s] = true;
            if (can[target]) return true;                  // one half found; the rest is the other half
        }
        return false;
    }
}

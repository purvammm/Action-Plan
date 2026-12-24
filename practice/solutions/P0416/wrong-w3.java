// Wrong version w3 of P0416: Forgetting that an odd total cannot be halved (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;                     // at most 200 * 100 = 20 000
        int target = total / 2;
        boolean[] can = new boolean[target + 1];           // can[s]: some subset of the items so far sums to s
        can[0] = true;                                     // the empty subset
        // Invariant: after item x is processed, can[s] is true exactly when some subset of the items
        // processed so far sums to s (each item used at most once).
        for (int x : nums) {
            for (int s = target; s >= x; s--)              // downwards, so can[s - x] still excludes this item
                if (can[s - x]) can[s] = true;
            if (can[target]) return true;                  // one half found; the rest is the other half
        }
        return false;
    }
}

// Wrong version w2 of P0055: Extending the reach from indices that cannot be reached (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean canJump(int[] nums) {
        int farthest = 0;                                  // the farthest index known to be reachable
        // Invariant: every index in 0..farthest is reachable, and no jump from an index before i
        // lands beyond farthest. The loop only visits indices it has proved reachable.
        for (int i = 0; i < nums.length; i++) {
            farthest = Math.max(farthest, i + nums[i]);    // i is reachable, so it can extend the reach
            if (farthest >= nums.length - 1) return true;  // the last index is within reach
        }
        return false;                                      // i passed farthest: nothing beyond is reachable
    }
}

class Solution {
    public boolean canJump(int[] nums) {
        int farthest = 0;                                  // the farthest index known to be reachable
        // Invariant: every index in 0..farthest is reachable, and no jump from an index before i
        // lands beyond farthest. The loop only visits indices it has proved reachable.
        for (int i = 0; i <= farthest; i++) {
            farthest = Math.max(farthest, i + nums[i]);    // i is reachable, so it can extend the reach
            Trace.row("i", i, "nums[i]", nums[i], "i + nums[i]", i + nums[i], "farthest", farthest); // @trace
            if (farthest >= nums.length - 1) return true;  // the last index is within reach
        }
        return false;                                      // i passed farthest: nothing beyond is reachable
    }
}

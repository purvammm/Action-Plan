class Solution {
    public int minSubArrayLen(int target, int[] nums) {
        int left = 0, sum = 0, best = Integer.MAX_VALUE;     // MAX_VALUE: no valid window yet
        // Invariant: sum = nums[left] + ... + nums[right], and every start before left has already
        // had its shortest window with sum >= target recorded.
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];                                   // expand
            while (sum >= target) {
                best = Math.min(best, right - left + 1);          // valid: record its length,
                sum -= nums[left++];                              // then try a shorter window
            }
            Trace.row("right", right, "nums[right]", nums[right], "left", left, "window after shrinking", java.util.Arrays.copyOfRange(nums, left, right + 1), "sum", sum, "best", best == Integer.MAX_VALUE ? (Object) "none yet" : best); // @trace
        }
        return best == Integer.MAX_VALUE ? 0 : best;              // no window reaches the target
    }
}

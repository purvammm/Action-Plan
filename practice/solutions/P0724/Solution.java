class Solution {
    public int pivotIndex(int[] nums) {
        int total = 0;                               // |total| <= 10^4 * 1000 = 10^7: an int is enough
        for (int x : nums) total += x;
        // Invariant: at the top of iteration i, left == nums[0] + ... + nums[i - 1].
        int left = 0;
        for (int i = 0; i < nums.length; i++) {
            int right = total - left - nums[i];      // everything strictly after i
            Trace.row("i", i, "nums[i]", nums[i], "left", left, "right", right, "pivot", left == right); // @trace
            if (left == right) return i;             // the first match is the leftmost pivot
            left += nums[i];                         // only now does nums[i] join the left side
        }
        return -1;
    }
}

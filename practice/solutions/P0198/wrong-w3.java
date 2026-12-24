// Wrong version w3 of P0198: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int rob(int[] nums) {
        return from(nums, 0);
    }

    private int from(int[] nums, int i) {                 // the most money from houses i..n-1
        if (i >= nums.length) return 0;
        return Math.max(from(nums, i + 1), nums[i] + from(nums, i + 2));
    }
}

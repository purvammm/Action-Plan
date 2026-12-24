// Wrong version w4 of P0300: Plain recursion: take or skip with the last value (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLIS(int[] nums) {
        return longestFrom(nums, 0, Integer.MIN_VALUE);
    }

    private int longestFrom(int[] nums, int i, int last) {   // the longest increasing subsequence of nums[i..] above last
        if (i == nums.length) return 0;
        int skip = longestFrom(nums, i + 1, last);
        int take = nums[i] > last ? 1 + longestFrom(nums, i + 1, nums[i]) : 0;
        return Math.max(skip, take);
    }
}

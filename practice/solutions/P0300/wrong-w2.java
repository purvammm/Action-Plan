// Wrong version w2 of P0300: The longest increasing run instead of a subsequence (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLIS(int[] nums) {
        int best = 1, run = 1;
        for (int i = 1; i < nums.length; i++) {
            run = nums[i] > nums[i - 1] ? run + 1 : 1;    // the increasing run that ends at i
            best = Math.max(best, run);
        }
        return best;
    }
}

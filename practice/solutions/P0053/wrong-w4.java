// Wrong version w4 of P0053: Trying every start and end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxSubArray(int[] nums) {
        int best = Integer.MIN_VALUE;
        for (int i = 0; i < nums.length; i++) {
            int sum = 0;
            for (int j = i; j < nums.length; j++) {        // every subarray starting at i
                sum += nums[j];
                best = Math.max(best, sum);
            }
        }
        return best;
    }
}

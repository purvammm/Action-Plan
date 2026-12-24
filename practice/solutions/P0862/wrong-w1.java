// Wrong version w1 of P0862: A sliding window (generated from the reference by tools/run-java.mjs)
class Solution {
    public int shortestSubarray(int[] nums, int k) {
        int left = 0, best = Integer.MAX_VALUE;
        long sum = 0;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum >= k) {                          // shrink while the window still qualifies
                best = Math.min(best, right - left + 1);
                sum -= nums[left++];
            }
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }
}

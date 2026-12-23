// Wrong version w2 of P0930: A window that keeps the sum exactly at goal (generated from the reference by tools/run-java.mjs)
class Solution {
    public int numSubarraysWithSum(int[] nums, int goal) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (left <= right && sum > goal) sum -= nums[left++];
            if (left <= right && sum == goal) count++;        // one subarray per end
        }
        return count;
    }
}

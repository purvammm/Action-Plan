// Wrong version w3 of P0560: A sliding window (generated from the reference by tools/run-java.mjs)
class Solution {
    public int subarraySum(int[] nums, int k) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum > k && left <= right) sum -= nums[left++];
            if (sum == k) count++;
        }
        return count;
    }
}

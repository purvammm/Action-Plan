class Brute {
    // Every subarray with a running sum: O(n^2) time, O(1) space.
    public int numSubarraysWithSum(int[] nums, int goal) {
        int count = 0;
        for (int i = 0; i < nums.length; i++) {
            int sum = 0;
            for (int j = i; j < nums.length; j++) {
                sum += nums[j];
                if (sum == goal) count++;
            }
        }
        return count;
    }
}

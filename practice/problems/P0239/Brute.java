class Brute {
    // Scan every window: O((n - k + 1) * k) time, O(1) extra space.
    public int[] maxSlidingWindow(int[] nums, int k) {
        int[] result = new int[nums.length - k + 1];
        for (int start = 0; start + k <= nums.length; start++) {
            int max = Integer.MIN_VALUE;
            for (int j = start; j < start + k; j++) max = Math.max(max, nums[j]);
            result[start] = max;
        }
        return result;
    }
}

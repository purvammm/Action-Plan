class Brute {
    // From every start, add elements until the sum reaches the target: O(n^2) time, O(1) space.
    public int minSubArrayLen(int target, int[] nums) {
        int best = 0;
        for (int i = 0; i < nums.length; i++) {
            int sum = 0;
            for (int j = i; j < nums.length; j++) {
                sum += nums[j];
                if (sum >= target) {
                    if (best == 0 || j - i + 1 < best) best = j - i + 1;
                    break;
                }
            }
        }
        return best;
    }
}

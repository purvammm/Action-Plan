class Brute {
    // Every start, extended until the sum first reaches k (a longer subarray from the same start
    // cannot be shorter): O(n^2) time in the worst case, O(1) extra space.
    public int shortestSubarray(int[] nums, int k) {
        int best = Integer.MAX_VALUE;
        for (int i = 0; i < nums.length; i++) {
            long sum = 0;
            for (int j = i; j < nums.length; j++) {
                sum += nums[j];
                if (sum >= k) { best = Math.min(best, j - i + 1); break; }
            }
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }
}

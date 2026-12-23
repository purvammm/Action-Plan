class Brute {
    // Try every count a of left removals and b of right removals: O(n^2) time, O(1) space.
    public int minOperations(int[] nums, int x) {
        int n = nums.length, best = -1;
        long prefix = 0;
        for (int a = 0; a <= n; a++) {
            if (a > 0) prefix += nums[a - 1];
            long suffix = 0;
            for (int b = 0; a + b <= n; b++) {
                if (b > 0) suffix += nums[n - b];
                if (prefix + suffix == x && (best == -1 || a + b < best)) best = a + b;
            }
        }
        return best;
    }
}

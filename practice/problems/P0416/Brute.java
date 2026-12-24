class Brute {
    // Tries every subset (a bit mask) and checks whether it holds exactly half of the total.
    // 2^n subsets: fine for the stress test and the small hidden tests.
    public boolean canPartition(int[] nums) {
        int n = nums.length, total = 0;
        for (int x : nums) total += x;
        for (int mask = 0; mask < (1 << n); mask++) {
            int sum = 0;
            for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) sum += nums[i];
            if (2 * sum == total) return true;
        }
        return false;
    }
}

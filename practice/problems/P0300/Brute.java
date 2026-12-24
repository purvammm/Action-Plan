class Brute {
    // Tries every subset of positions (a bit mask) and keeps the longest one whose values strictly
    // increase from left to right. 2^n subsets: fine for the stress test and the small hidden tests.
    public int lengthOfLIS(int[] nums) {
        int n = nums.length, best = 0;
        for (int mask = 1; mask < (1 << n); mask++) {
            long last = Long.MIN_VALUE;
            int length = 0;
            boolean increasing = true;
            for (int i = 0; i < n && increasing; i++) {
                if ((mask >> i & 1) == 0) continue;
                if (nums[i] <= last) increasing = false;
                last = nums[i];
                length++;
            }
            if (increasing) best = Math.max(best, length);
        }
        return best;
    }
}

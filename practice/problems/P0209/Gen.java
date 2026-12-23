class Gen {
    // n = 10^5 values in [1, 10^4] and target 10^9, which no window reaches (the total is near 5 * 10^8).
    static Object[] perfInput0(Random rnd) {
        return new Object[]{1_000_000_000, minLenValues(rnd, 100_000)};
    }

    // n = 10^5 values in [1, 10^4] and a target of about a thousand average values.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{5_000_000, minLenValues(rnd, 100_000)};
    }

    // n = 10^5 ones and target 10^5: only the whole array is long enough.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[100_000];
        java.util.Arrays.fill(nums, 1);
        return new Object[]{100_000, nums};
    }

    // Small inputs: n from 1 to 10, values in [1, 5], target in [1, 20].
    static Object[] stressInput(Random rnd, int t) {
        int[] nums = new int[1 + rnd.nextInt(10)];
        for (int i = 0; i < nums.length; i++) nums[i] = 1 + rnd.nextInt(5);
        return new Object[]{1 + rnd.nextInt(20), nums};
    }

    static int[] minLenValues(Random rnd, int n) {
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = 1 + rnd.nextInt(10_000);
        return nums;
    }
}

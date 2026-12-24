class Gen {
    // 20 random values from 0 to 50 (sum at most 1000) and a random target in [-60, 60].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[20];
        for (int i = 0; i < 20; i++) nums[i] = rnd.nextInt(51);
        return new Object[]{nums, rnd.nextInt(121) - 60};
    }

    // 20 zeros and target 0: all 2^20 = 1 048 576 sign choices count.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[20], 0};
    }

    // 20 copies of 50 (sum 1000, the maximum) and target 0: C(20, 10) = 184 756 ways.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[20];
        Arrays.fill(nums, 50);
        return new Object[]{nums, 0};
    }

    // Small inputs for the stress test: 1 to 10 values from 0 to 4 (zeros are common) and a
    // target close to the reachable range.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 30));
        int[] nums = new int[n];
        int sum = 0;
        for (int i = 0; i < n; i++) { nums[i] = rnd.nextInt(5); sum += nums[i]; }
        return new Object[]{nums, rnd.nextInt(2 * sum + 3) - sum - 1};
    }
}

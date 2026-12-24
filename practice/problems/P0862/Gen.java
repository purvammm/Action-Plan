class Gen {
    // n = 10^5 (the maximum) random values in [-10^5, 10^5] with k = 10^6.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(200_001) - 100_000;
        return new Object[]{ nums, 1_000_000 };
    }

    // The same kind of values with k = 10^9: no subarray reaches k, so the answer is -1 and trying
    // every start costs about n^2 / 2 = 5 * 10^9 additions.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(200_001) - 100_000;
        return new Object[]{ nums, 1_000_000_000 };
    }

    // n = 10^5 copies of 10^5 with k = 10^9: the answer is 10^4, and the prefix sums reach 10^10,
    // beyond an int.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[100_000];
        Arrays.fill(nums, 100_000);
        return new Object[]{ nums, 1_000_000_000 };
    }

    // Small inputs for the stress test: up to 8 values in [-5, 5] and k in [1, 10].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(11) - 5;
        return new Object[]{ nums, 1 + rnd.nextInt(10) };
    }
}

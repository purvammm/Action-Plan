class Gen {
    // Largest allowed input: n = 20 000 values in [-1000, 1000].
    static Object[] perfInput0(Random rnd) {
        int n = 20_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(2001) - 1000;
        return new Object[]{nums, rnd.nextInt(2001) - 1000};
    }

    // All zeros with k = 0: every one of the n(n+1)/2 subarrays counts.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[20_000], 0};
    }

    // Small inputs for the stress test: n from 1 to 8, values in [-3, 3].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums, rnd.nextInt(9) - 4};
    }
}

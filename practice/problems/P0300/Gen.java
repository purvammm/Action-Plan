class Gen {
    // The largest input: 2500 random values from -10^4 to 10^4.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[2500];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{nums};
    }

    // 2500 strictly increasing values: every element extends the longest subsequence.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[2500];
        for (int i = 0; i < nums.length; i++) nums[i] = -10_000 + 8 * i;
        return new Object[]{nums};
    }

    // 2500 values with many repeats (only 50 different ones): equal values must not extend a subsequence.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[2500];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(50);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: 1 to 12 values from -3 to 3, so repeats are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 2 + t / 25));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums};
    }
}

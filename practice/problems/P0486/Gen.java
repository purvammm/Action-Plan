class Gen {
    // The largest input: 19 random values up to 10^7 (an odd count, so the answer is not forced).
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[19];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(10_000_001);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: 1 to 9 values from 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(9);
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(10);
        return new Object[]{nums};
    }
}

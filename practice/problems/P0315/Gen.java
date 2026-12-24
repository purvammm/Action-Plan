class Gen {
    // The largest input: n = 10^5 random values in [-10^4, 10^4].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{nums};
    }

    // n = 10^5 random values in [-5, 5]: about 9 000 copies of each value, so equal values
    // (which do not count as smaller) are everywhere.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[100_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(11) - 5;
        return new Object[]{nums};
    }

    // Small inputs for the stress test: n from 1 to 8, values in [-3, 3], so duplicates are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums};
    }
}

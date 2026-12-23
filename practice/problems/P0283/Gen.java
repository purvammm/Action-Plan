class Gen {
    // n = 10 000, about half zeros, values over the whole int range.
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextBoolean() ? 0 : rnd.nextInt();
        return new Object[]{nums};
    }

    // n = 10 000: 5000 zeros first, then 5000 non-zeros, so every non-zero has to move.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10_000];
        for (int i = 5_000; i < nums.length; i++) nums[i] = 1 + rnd.nextInt(1_000_000);
        return new Object[]{nums};
    }

    // Stress inputs: 1 to 10 values from -2 to 2, so zeros are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(5) - 2;
        return new Object[]{nums};
    }
}

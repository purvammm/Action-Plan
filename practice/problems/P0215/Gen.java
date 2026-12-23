class Gen {
    // n = 10^5 random values in [-10^4, 10^4] and a random k.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(20_001) - 10_000;
        return new Object[]{nums, 1 + rnd.nextInt(n)};
    }

    // Ascending order (each value about five times) and k = n: the worst case for a fixed last pivot.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = -10_000 + (int) ((long) i * 20_001 / n);
        return new Object[]{nums, n};
    }

    // Every value equal: the worst case for a two-way partition, even with a random pivot.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] nums = new int[n];
        Arrays.fill(nums, 7);
        return new Object[]{nums, n / 2};
    }

    // Small inputs: up to 10 values in [-3, 3] (many duplicates) and any k.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(7) - 3;
        return new Object[]{nums, 1 + rnd.nextInt(n)};
    }
}

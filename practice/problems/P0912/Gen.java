class Gen {
    // n = 50 000 random values in [-50 000, 50 000].
    static Object[] perfInput0(Random rnd) {
        int[] nums = new int[50_000];
        for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(100_001) - 50_000;
        return new Object[]{nums};
    }

    // Already in order: the worst case for a quicksort that always takes the last value as pivot.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[50_000];
        for (int i = 0; i < nums.length; i++) nums[i] = i - 25_000;
        return new Object[]{nums};
    }

    // All values equal: the worst case for a two-way partition, even with a random pivot.
    static Object[] perfInput2(Random rnd) {
        int[] nums = new int[50_000];
        Arrays.fill(nums, 7);
        return new Object[]{nums};
    }

    // Small inputs for the stress test: n from 1 to 10, values in [-5, 5] (many duplicates).
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 20));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(11) - 5;
        return new Object[]{nums};
    }
}

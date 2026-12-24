class Gen {
    // The largest input without repeats: 10 distinct values, so 1024 subsets.
    static Object[] perfInput0(Random rnd) {
        List<Integer> pool = new ArrayList<>();
        for (int v = -10; v <= 10; v++) pool.add(v);
        Collections.shuffle(pool, rnd);
        int[] nums = new int[10];
        for (int i = 0; i < 10; i++) nums[i] = pool.get(i);
        return new Object[]{nums};
    }

    // 10 values with many repeats, drawn from five values and shuffled.
    static Object[] perfInput1(Random rnd) {
        int[] nums = new int[10];
        for (int i = 0; i < 10; i++) nums[i] = rnd.nextInt(5) * 5 - 10;
        return new Object[]{nums};
    }

    // Small inputs for the stress test: 1 to 8 values from [-2, 2], so repeats are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(5) - 2;
        return new Object[]{nums};
    }
}

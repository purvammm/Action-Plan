class Gen {
    // n distinct values from [-10, 10] in random order.
    static int[] distinct(Random rnd, int n) {
        List<Integer> pool = new ArrayList<>();
        for (int v = -10; v <= 10; v++) pool.add(v);
        Collections.shuffle(pool, rnd);
        int[] out = new int[n];
        for (int i = 0; i < n; i++) out[i] = pool.get(i);
        return out;
    }

    // The largest input: 6 distinct values, 720 permutations.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{distinct(rnd, 6)};
    }

    // 6 values in decreasing order, including both extremes.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[]{10, 6, 2, -2, -6, -10}};
    }

    // Small inputs for the stress test: 1 to 6 distinct values from [-10, 10].
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{distinct(rnd, 1 + rnd.nextInt(Math.min(6, 1 + t / 40)))};
    }
}

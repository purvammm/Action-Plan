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

    // The largest input: 10 distinct values, so 1024 subsets.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{distinct(rnd, 10)};
    }

    // 10 values in decreasing order, from 10 down to 1.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new int[]{10, 9, 8, 7, 6, 5, 4, 3, 2, 1}};
    }

    // Small inputs for the stress test: 1 to 8 distinct values from [-10, 10].
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{distinct(rnd, 1 + rnd.nextInt(Math.min(8, 1 + t / 30)))};
    }
}

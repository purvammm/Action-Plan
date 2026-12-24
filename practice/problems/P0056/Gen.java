class Gen {
    static void shuffle(int[][] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = a[i]; a[i] = a[j]; a[j] = t; }
    }

    // 10^4 random intervals in [0, 10^4] with lengths up to 3: many small groups.
    static Object[] perfInput0(Random rnd) {
        int n = 10_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int s = rnd.nextInt(10_001); iv[i] = new int[]{s, Math.min(10_000, s + rnd.nextInt(4))}; }
        return new Object[]{iv};
    }

    // 5001 single points 0, 2, 4, ..., 10^4 in shuffled order: nothing merges, 5001 results.
    static Object[] perfInput1(Random rnd) {
        int n = 5_001;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = new int[]{2 * i, 2 * i};
        shuffle(iv, rnd);
        return new Object[]{iv};
    }

    // 10^4 nested and touching intervals in shuffled order: everything merges into [0, 10^4].
    static Object[] perfInput2(Random rnd) {
        int n = 10_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = i % 2 == 0 ? new int[]{i / 2, 10_000 - i / 2} : new int[]{i, i + 1};
        shuffle(iv, rnd);
        return new Object[]{iv};
    }

    // Small inputs for the stress test: up to 8 intervals with starts in [0, 10], lengths 0 to 4.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int s = rnd.nextInt(11); iv[i] = new int[]{s, s + rnd.nextInt(5)}; }
        return new Object[]{iv};
    }
}

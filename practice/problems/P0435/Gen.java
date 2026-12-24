class Gen {
    static void shuffle(int[][] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = a[i]; a[i] = a[j]; a[j] = t; }
    }

    // 10^5 random intervals with starts in [-5*10^4, 5*10^4) and lengths 1 to 100.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) {
            int s = rnd.nextInt(100_000) - 50_000;
            iv[i] = new int[]{s, Math.min(50_000, s + 1 + rnd.nextInt(100))};
        }
        return new Object[]{iv};
    }

    // 10^5 touching unit intervals [i, i + 1] covering [-5*10^4, 5*10^4], shuffled: nothing is removed.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = new int[]{i - 50_000, i - 49_999};
        shuffle(iv, rnd);
        return new Object[]{iv};
    }

    // 10^5 nested intervals [-k, k] (each twice), shuffled: only one interval can stay.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int k = 1 + i / 2; iv[i] = new int[]{-k, k}; }
        shuffle(iv, rnd);
        return new Object[]{iv};
    }

    // Small inputs for the stress test: up to 10 intervals with starts in [-5, 5] and lengths 1 to 4.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 25));
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int s = rnd.nextInt(11) - 5; iv[i] = new int[]{s, s + 1 + rnd.nextInt(4)}; }
        return new Object[]{iv};
    }
}

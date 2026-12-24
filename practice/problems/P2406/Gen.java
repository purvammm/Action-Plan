class Gen {
    // 10^5 random intervals with left in [1, 10^6] and length up to 10^4.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int l = 1 + rnd.nextInt(1_000_000); iv[i] = new int[]{l, Math.min(1_000_000, l + rnd.nextInt(10_001))}; }
        return new Object[]{iv};
    }

    // 10^5 copies of [1, 10^6]: every interval needs its own group.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = new int[]{1, 1_000_000};
        return new Object[]{iv};
    }

    // 10^5 intervals [i, i + 1] in shuffled order: neighbours share one number, so two groups.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = new int[]{i + 1, i + 2};
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = iv[i]; iv[i] = iv[j]; iv[j] = t; }
        return new Object[]{iv};
    }

    // Small inputs for the stress test: up to 8 intervals inside [1, 12].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) { int l = 1 + rnd.nextInt(12); iv[i] = new int[]{l, Math.min(12, l + rnd.nextInt(5))}; }
        return new Object[]{iv};
    }
}

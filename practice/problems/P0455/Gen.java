class Gen {
    // The largest input: 3 * 10^4 children and 3 * 10^4 cookies with values up to 2^31 - 1.
    static Object[] perfInput0(Random rnd) {
        int[] g = new int[30_000], s = new int[30_000];
        for (int i = 0; i < g.length; i++) g[i] = 1 + rnd.nextInt(Integer.MAX_VALUE);
        for (int i = 0; i < s.length; i++) s[i] = 1 + rnd.nextInt(Integer.MAX_VALUE);
        return new Object[]{g, s};
    }

    // Small greed factors and sizes, so that many cookies fit many children and the choice matters.
    static Object[] perfInput1(Random rnd) {
        int[] g = new int[30_000], s = new int[30_000];
        for (int i = 0; i < g.length; i++) g[i] = 1 + rnd.nextInt(100);
        for (int i = 0; i < s.length; i++) s[i] = 1 + rnd.nextInt(100);
        return new Object[]{g, s};
    }

    // Tiny inputs for the stress test: up to 6 children and 6 cookies, values 1 to 6.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40)), m = rnd.nextInt(Math.min(7, 2 + t / 40));
        int[] g = new int[n], s = new int[m];
        for (int i = 0; i < n; i++) g[i] = 1 + rnd.nextInt(6);
        for (int i = 0; i < m; i++) s[i] = 1 + rnd.nextInt(6);
        return new Object[]{g, s};
    }
}

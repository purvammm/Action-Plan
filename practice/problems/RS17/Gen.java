class Gen {
    // n = 10^5 stations, 2*10^5 random segments, every segment closes, in random order.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000, m = 200_000;
        return new Object[]{n, randomSegments(n, m, rnd), shuffled(m, m, rnd)};
    }

    // The same size, but only a random half of the segments closes.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000, m = 200_000;
        return new Object[]{n, randomSegments(n, m, rnd), shuffled(m, m / 2, rnd)};
    }

    // A chain 0-1-2-...-(n-1), then 10^5 random extra segments that never close; the n - 1
    // chain segments close in random order.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000, extra = 100_000;
        int[][] seg = new int[n - 1 + extra][];
        for (int i = 0; i + 1 < n; i++) seg[i] = new int[]{i, i + 1};
        int[][] more = randomSegments(n, extra, rnd);
        for (int i = 0; i < extra; i++) seg[n - 1 + i] = more[i];
        return new Object[]{n, seg, shuffled(n - 1, n - 1, rnd)};
    }

    static int[][] randomSegments(int n, int m, Random rnd) {
        int[][] seg = new int[m][];
        for (int i = 0; i < m; i++) {
            int u = rnd.nextInt(n), v = rnd.nextInt(n - 1);
            if (v >= u) v++;                                  // u != v
            seg[i] = new int[]{u, v};
        }
        return seg;
    }

    // The first k values of a random permutation of 0..m-1.
    static int[] shuffled(int m, int k, Random rnd) {
        int[] p = new int[m];
        for (int i = 0; i < m; i++) p[i] = i;
        for (int i = m - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = p[i]; p[i] = p[j]; p[j] = t; }
        return Arrays.copyOf(p, k);
    }

    // Small inputs for the stress test: 2 to 6 stations, 1 to 8 segments (parallel segments
    // allowed), and a random non-empty subset of them closing in random order.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(5);
        int m = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[][] seg = randomSegments(n, m, rnd);
        int q = 1 + rnd.nextInt(m);
        return new Object[]{n, seg, shuffled(m, q, rnd)};
    }
}

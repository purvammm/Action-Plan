class Gen {
    static int[][] grid(Random rnd, int m, int n, int lo, int hi) {
        int[][] g = new int[m][n];
        for (int[] row : g) for (int c = 0; c < n; c++) row[c] = lo + rnd.nextInt(hi - lo + 1);
        return g;
    }

    // The largest grid: 200 x 200 random values from -1000 to 1000.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{grid(rnd, 200, 200, -1000, 1000)};
    }

    // 200 x 200 rooms of -1000: every path loses 399 000, so the answer is 399 001, the largest possible.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{grid(rnd, 200, 200, -1000, -1000)};
    }

    // 200 x 200 with mostly small losses and some large potions: the clamp at 1 matters on many cells.
    static Object[] perfInput2(Random rnd) {
        int[][] g = grid(rnd, 200, 200, -30, 5);
        for (int k = 0; k < 400; k++) g[rnd.nextInt(200)][rnd.nextInt(200)] = 1000;
        return new Object[]{g};
    }

    // Small inputs for the stress test: grids of 1 to 5 rows and 1 to 5 columns, values -5 to 3.
    // Losses outnumber gains, so the lowest point of a path matters often (about 1 grid in 100
    // separates a forward DP from the true answer).
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(5), n = 1 + rnd.nextInt(5);
        return new Object[]{grid(rnd, m, n, -5, 3)};
    }
}

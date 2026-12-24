class Gen {
    // 316 x 316 (99 856 cells) with about 30% obstacles; the two corners are free.
    static Object[] perfInput0(Random rnd) {
        int m = 316, n = 316;
        int[][] g = new int[m][n];
        for (int[] row : g) for (int j = 0; j < n; j++) row[j] = rnd.nextInt(10) < 3 ? 1 : 0;
        g[0][0] = 0; g[m - 1][n - 1] = 0;
        return new Object[]{g};
    }

    // One row of 100 000 cells, obstacles in every odd position except the last cell.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[][] g = new int[1][n];
        for (int j = 1; j < n - 1; j += 2) g[0][j] = 1;
        return new Object[]{g};
    }

    // Free rows 0, 2, 4, ... separated by rows of obstacles with one gap at alternating ends, so
    // the free route snakes through the whole grid; breaking a wall costs 1 per wall.
    static Object[] perfInput2(Random rnd) {
        int m = 316, n = 316;
        int[][] g = new int[m][n];
        for (int r = 1; r < m; r += 2) {
            Arrays.fill(g[r], 1);
            g[r][(r / 2) % 2 == 0 ? n - 1 : 0] = 0;
        }
        g[m - 1][n - 1] = 0;
        return new Object[]{g};
    }

    // Small inputs for the stress test: up to 5 x 5 with at least two cells, corners free.
    static Object[] stressInput(Random rnd, int t) {
        int m, n;
        do { m = 1 + rnd.nextInt(5); n = 1 + rnd.nextInt(5); } while (m * n < 2);
        int[][] g = new int[m][n];
        for (int[] row : g) for (int j = 0; j < n; j++) row[j] = rnd.nextInt(2);
        g[0][0] = 0; g[m - 1][n - 1] = 0;
        return new Object[]{g};
    }
}

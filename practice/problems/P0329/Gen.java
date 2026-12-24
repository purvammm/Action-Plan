class Gen {
    // 200 x 200 with matrix[i][j] = i + j: every right-or-down path is increasing, so a search
    // without memoisation follows more than C(398, 199) paths from the corner. The answer is 399.
    static Object[] perfInput0(Random rnd) {
        int n = 200;
        int[][] g = new int[n][n];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) g[i][j] = i + j;
        return new Object[]{g};
    }

    // A comb maze: rows 0, 2, 4, ... carry one increasing path that snakes back and forth, joined
    // by a single cell in the odd row between them; every other cell is 0. The path has 20 100
    // cells, so a recursive search goes about 20 100 calls deep.
    static Object[] perfInput1(Random rnd) {
        int n = 200;
        int[][] g = new int[n][n];
        int v = 1;
        for (int r = 0; r < n; r += 2) {
            boolean leftToRight = (r / 2) % 2 == 0;
            for (int k = 0; k < n; k++) g[r][leftToRight ? k : n - 1 - k] = v++;
            if (r + 2 < n) g[r + 1][leftToRight ? n - 1 : 0] = v++;
        }
        return new Object[]{g};
    }

    // 200 x 200 random values in [0, 2^31 - 1].
    static Object[] perfInput2(Random rnd) {
        int n = 200;
        int[][] g = new int[n][n];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) g[i][j] = rnd.nextInt(Integer.MAX_VALUE) + rnd.nextInt(2);
        return new Object[]{g};
    }

    // Small inputs for the stress test: 1 to 4 rows and columns, values 0..4 so that equal
    // neighbours are common.
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(Math.min(4, 1 + t / 40)), cols = 1 + rnd.nextInt(4);
        int[][] g = new int[rows][cols];
        for (int i = 0; i < rows; i++) for (int j = 0; j < cols; j++) g[i][j] = rnd.nextInt(5);
        return new Object[]{g};
    }
}

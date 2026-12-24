class Gen {
    // 100 x 100 random heights in [1, 10^6].
    static Object[] perfInput0(Random rnd) {
        int n = 100;
        int[][] h = new int[n][n];
        for (int[] row : h) for (int j = 0; j < n; j++) row[j] = 1 + rnd.nextInt(1_000_000);
        return new Object[]{h};
    }

    // A serpentine corridor of height 1 (rows 0, 2, 4, ... joined at alternating ends) inside
    // walls of random height near 10^6. The answer is 0, but only along the whole corridor.
    static Object[] perfInput1(Random rnd) {
        int n = 100;
        int[][] h = new int[n][n];
        for (int r = 0; r < n; r++) for (int c = 0; c < n; c++) h[r][c] = 900_000 + rnd.nextInt(100_001);
        for (int r = 0; r < n; r += 2) {
            for (int c = 0; c < n; c++) h[r][c] = 1;
            if (r + 1 < n) h[r + 1][(r / 2) % 2 == 0 ? n - 1 : 0] = 1;
        }
        h[n - 1][n - 1] = 1;                                   // the last row is a wall row: open its corner
        h[n - 2][n - 1] = 1;
        return new Object[]{h};
    }

    // 100 x 100, all heights equal: every route has effort 0.
    static Object[] perfInput2(Random rnd) {
        int n = 100;
        int[][] h = new int[n][n];
        for (int[] row : h) Arrays.fill(row, 777);
        return new Object[]{h};
    }

    // Small inputs for the stress test: 1 to 4 rows and columns, heights 1..6.
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(Math.min(4, 1 + t / 40)), cols = 1 + rnd.nextInt(4);
        int[][] h = new int[rows][cols];
        for (int[] row : h) for (int j = 0; j < cols; j++) row[j] = 1 + rnd.nextInt(6);
        return new Object[]{h};
    }
}

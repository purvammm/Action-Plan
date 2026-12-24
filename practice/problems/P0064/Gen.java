class Gen {
    // The largest grid: 200 x 200 random values from 0 to 200.
    static Object[] perfInput0(Random rnd) {
        int[][] grid = new int[200][200];
        for (int[] row : grid) for (int c = 0; c < row.length; c++) row[c] = rnd.nextInt(201);
        return new Object[]{grid};
    }

    // 200 x 200 cells of 200: every path has 399 cells, so the answer is 79 800.
    static Object[] perfInput1(Random rnd) {
        int[][] grid = new int[200][200];
        for (int[] row : grid) Arrays.fill(row, 200);
        return new Object[]{grid};
    }

    // One row of 200 cells: a single path, the one-row edge case at full size.
    static Object[] perfInput2(Random rnd) {
        int[][] grid = new int[1][200];
        for (int c = 0; c < 200; c++) grid[0][c] = rnd.nextInt(201);
        return new Object[]{grid};
    }

    // Small inputs for the stress test: grids of 1 to 5 rows and 1 to 5 columns, values 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(Math.min(5, 1 + t / 40)), n = 1 + rnd.nextInt(5);
        int[][] grid = new int[m][n];
        for (int[] row : grid) for (int c = 0; c < n; c++) row[c] = rnd.nextInt(10);
        return new Object[]{grid};
    }
}

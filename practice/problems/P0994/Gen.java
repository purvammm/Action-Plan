class Gen {
    // 10 x 10 (the largest grid), all fresh except the rotten top-left corner: the far corner
    // rots last, after 18 minutes.
    static Object[] perfInput0(Random rnd) {
        int[][] g = new int[10][10];
        for (int[] row : g) Arrays.fill(row, 1);
        g[0][0] = 2;
        return new Object[]{g};
    }

    // 10 x 10 winding line of fresh oranges: the odd rows are empty except for one cell at
    // alternating ends, and the line starts with a rotten orange at the top left. The rot has to
    // follow all 55 cells of the line, so the last orange rots after 54 minutes.
    static Object[] perfInput1(Random rnd) {
        int[][] g = new int[10][10];
        for (int[] row : g) Arrays.fill(row, 1);
        for (int r = 1; r < 10; r += 2) { Arrays.fill(g[r], 0); g[r][(r / 2) % 2 == 0 ? 9 : 0] = 1; }
        g[0][0] = 2;
        return new Object[]{g};
    }

    // 10 x 10, random cells: empty, fresh or rotten.
    static Object[] perfInput2(Random rnd) {
        int[][] g = new int[10][10];
        for (int[] row : g) for (int c = 0; c < 10; c++) { int x = rnd.nextInt(10); row[c] = x < 2 ? 0 : x < 9 ? 1 : 2; }
        return new Object[]{g};
    }

    // Small grids for the stress test: 1 to 5 rows and columns; often several rotten oranges.
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(5), cols = 1 + rnd.nextInt(5);
        int empty = rnd.nextInt(40), rotten = 5 + rnd.nextInt(25);
        int[][] g = new int[rows][cols];
        for (int[] row : g) for (int c = 0; c < cols; c++) { int x = rnd.nextInt(100); row[c] = x < empty ? 0 : x < empty + rotten ? 2 : 1; }
        return new Object[]{g};
    }
}

class Gen {
    static char[][] fill(int rows, int cols, char ch) {
        char[][] g = new char[rows][cols];
        for (char[] row : g) Arrays.fill(row, ch);
        return g;
    }

    // 300 x 300, all land: one island of 90 000 cells (a recursive search goes 90 000 calls deep).
    static Object[] perfInput0(Random rnd) { return new Object[]{fill(300, 300, '1')}; }

    // 300 x 300 checkerboard: 45 000 islands of one cell each.
    static Object[] perfInput1(Random rnd) {
        char[][] g = fill(300, 300, '0');
        for (int r = 0; r < 300; r++) for (int c = 0; c < 300; c++) if ((r + c) % 2 == 0) g[r][c] = '1';
        return new Object[]{g};
    }

    // 300 x 300, each cell land with probability 1/2.
    static Object[] perfInput2(Random rnd) {
        char[][] g = fill(300, 300, '0');
        for (int r = 0; r < 300; r++) for (int c = 0; c < 300; c++) if (rnd.nextBoolean()) g[r][c] = '1';
        return new Object[]{g};
    }

    // Small grids for the stress test: 1 to 6 rows and columns, random land density.
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(Math.min(6, 1 + t / 30)), cols = 1 + rnd.nextInt(6);
        int density = 20 + rnd.nextInt(61);
        char[][] g = fill(rows, cols, '0');
        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) if (rnd.nextInt(100) < density) g[r][c] = '1';
        return new Object[]{g};
    }
}

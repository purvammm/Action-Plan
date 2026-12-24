class Gen {
    // 200 x 200 (the largest grid), every height 5: water flows everywhere, so all 40 000 cells
    // are in the answer.
    static Object[] perfInput0(Random rnd) {
        int[][] h = new int[200][200];
        for (int[] row : h) Arrays.fill(row, 5);
        return new Object[]{h};
    }

    // 200 x 200 slope rising towards the bottom-right corner (height r + c): every cell drains
    // into the Pacific, but only the bottom row and the right column reach the Atlantic. A search
    // from each cell explores its whole upper-left area without ever finding the Atlantic.
    static Object[] perfInput1(Random rnd) {
        int[][] h = new int[200][200];
        for (int r = 0; r < 200; r++) for (int c = 0; c < 200; c++) h[r][c] = r + c;
        return new Object[]{h};
    }

    // 200 x 200 random heights in [0, 10^5].
    static Object[] perfInput2(Random rnd) {
        int[][] h = new int[200][200];
        for (int[] row : h) for (int c = 0; c < 200; c++) row[c] = rnd.nextInt(100_001);
        return new Object[]{h};
    }

    // Small grids for the stress test: 1 to 6 rows and columns, heights 0 to 4 (many ties).
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(Math.min(6, 1 + t / 30)), cols = 1 + rnd.nextInt(6);
        int[][] h = new int[rows][cols];
        for (int[] row : h) for (int c = 0; c < cols; c++) row[c] = rnd.nextInt(5);
        return new Object[]{h};
    }
}

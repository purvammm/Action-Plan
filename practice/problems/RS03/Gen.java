class Gen {
    // 10^5 blocks that each cover almost the whole coach: the worst case for scanning every block.
    static Object[] perfInput0(Random rnd) {
        int[][] seats = seatGrid(rnd, 500, 500);
        int[][] queries = new int[100_000][];
        for (int k = 0; k < queries.length; k++)
            queries[k] = new int[]{rnd.nextInt(20), rnd.nextInt(20), 480 + rnd.nextInt(20), 480 + rnd.nextInt(20)};
        return new Object[]{seats, queries};
    }

    // A 500 × 500 coach, about half the seats taken, and 10^5 blocks with random corners.
    static Object[] perfInput1(Random rnd) {
        int[][] seats = seatGrid(rnd, 500, 500);
        int[][] queries = new int[100_000][];
        for (int k = 0; k < queries.length; k++) queries[k] = seatBlock(rnd, 500, 500);
        return new Object[]{seats, queries};
    }

    // Small coaches (1 to 5 rows and columns) with 1 to 6 random blocks.
    static Object[] stressInput(Random rnd, int t) {
        int r = 1 + rnd.nextInt(5), c = 1 + rnd.nextInt(5);
        int[][] seats = seatGrid(rnd, r, c);
        int[][] queries = new int[1 + rnd.nextInt(6)][];
        for (int k = 0; k < queries.length; k++) queries[k] = seatBlock(rnd, r, c);
        return new Object[]{seats, queries};
    }

    static int[][] seatGrid(Random rnd, int r, int c) {
        int[][] g = new int[r][c];
        for (int[] row : g) for (int j = 0; j < c; j++) row[j] = rnd.nextInt(2);
        return g;
    }

    static int[] seatBlock(Random rnd, int r, int c) {
        int a = rnd.nextInt(r), b = rnd.nextInt(r), x = rnd.nextInt(c), y = rnd.nextInt(c);
        return new int[]{Math.min(a, b), Math.min(x, y), Math.max(a, b), Math.max(x, y)};
    }
}

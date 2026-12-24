class Gen {
    // n = 50 with the values 0..2499 in random cells.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{shuffledGrid(50, rnd)};
    }

    // n = 50, values increasing along a snake: row 0 left to right, row 1 right to left, and so on.
    static Object[] perfInput1(Random rnd) {
        int n = 50;
        int[][] g = new int[n][n];
        for (int r = 0; r < n; r++)
            for (int c = 0; c < n; c++) g[r][c] = r * n + (r % 2 == 0 ? c : n - 1 - c);
        return new Object[]{g};
    }

    // n = 50, random, but the start cell holds 2499: every cell is wet before the swim can begin.
    static Object[] perfInput2(Random rnd) {
        int n = 50;
        int[][] g = shuffledGrid(n, rnd);
        for (int r = 0; r < n; r++)
            for (int c = 0; c < n; c++)
                if (g[r][c] == n * n - 1) { g[r][c] = g[0][0]; g[0][0] = n * n - 1; }
        return new Object[]{g};
    }

    static int[][] shuffledGrid(int n, Random rnd) {
        int[] v = new int[n * n];
        for (int i = 0; i < v.length; i++) v[i] = i;
        for (int i = v.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = v[i]; v[i] = v[j]; v[j] = t; }
        int[][] g = new int[n][n];
        for (int i = 0; i < v.length; i++) g[i / n][i % n] = v[i];
        return g;
    }

    // Small inputs for the stress test: n from 1 to 5, a random arrangement of 0..n*n-1.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(5, 1 + t / 40));
        return new Object[]{shuffledGrid(n, rnd)};
    }
}

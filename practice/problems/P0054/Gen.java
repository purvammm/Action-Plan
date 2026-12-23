class Gen {
    // The largest matrix, 10 x 10, with values in [-100, 100].
    static Object[] perfInput0(Random rnd) {
        return new Object[]{randomMatrix(rnd, 10, 10)};
    }

    // 1 x 10 and 10 x 1 are covered by the hidden tests; this one is a thin 2 x 10.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{randomMatrix(rnd, 2, 10)};
    }

    static int[][] randomMatrix(Random rnd, int m, int n) {
        int[][] a = new int[m][n];
        for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) a[i][j] = rnd.nextInt(201) - 100;
        return a;
    }

    // Stress inputs: every shape from 1 x 1 to 6 x 6, with distinct values so repeats show up.
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(6), n = 1 + rnd.nextInt(6);
        int[][] a = new int[m][n];
        int v = rnd.nextInt(50) - 100;
        for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) a[i][j] = v++;
        return new Object[]{a};
    }
}

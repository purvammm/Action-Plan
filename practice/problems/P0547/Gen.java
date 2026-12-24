class Gen {
    static int[][] ones(int n) {
        int[][] m = new int[n][n];
        for (int[] row : m) Arrays.fill(row, 1);
        return m;
    }

    // n = 200 (LeetCode's largest), every pair connected: one province.
    static Object[] perfInput0(Random rnd) { return new Object[]{ones(200)}; }

    // n = 200 split into 25 hidden groups; inside a group each pair is connected with probability
    // 1/4, so some groups fall apart into several provinces.
    static Object[] perfInput1(Random rnd) {
        int n = 200;
        int[] group = new int[n];
        for (int i = 0; i < n; i++) group[i] = rnd.nextInt(25);
        int[][] m = new int[n][n];
        for (int i = 0; i < n; i++) {
            m[i][i] = 1;
            for (int j = i + 1; j < n; j++) if (group[i] == group[j] && rnd.nextInt(4) == 0) m[i][j] = m[j][i] = 1;
        }
        return new Object[]{m};
    }

    // n = 2000, beyond LeetCode's limit of 200, every pair connected. Here naive linking builds
    // a chain of 2000 cities, and every later find walks it.
    static Object[] perfInput2(Random rnd) { return new Object[]{ones(2000)}; }

    // Small symmetric matrices for the stress test: 1 to 8 cities, ones on the diagonal.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(8);
        int density = rnd.nextInt(70);
        int[][] m = new int[n][n];
        for (int i = 0; i < n; i++) {
            m[i][i] = 1;
            for (int j = i + 1; j < n; j++) if (rnd.nextInt(100) < density) m[i][j] = m[j][i] = 1;
        }
        return new Object[]{m};
    }
}

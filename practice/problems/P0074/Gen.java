class Gen {
    // rows x cols cells holding -10^4, -10^4 + 2, -10^4 + 4, ... row by row (even values only).
    static int[][] genEven(int rows, int cols) {
        int[][] m = new int[rows][cols];
        for (int i = 0; i < rows * cols; i++) m[i / cols][i % cols] = -10_000 + 2 * i;
        return m;
    }

    // A 100 x 100 matrix; the target is one of its values.
    static Object[] perfInput0(Random rnd) {
        int[][] m = genEven(100, 100);
        return new Object[]{m, m[rnd.nextInt(100)][rnd.nextInt(100)]};
    }

    // The same matrix with an odd target, so it is absent.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genEven(100, 100), -9_999 + 2 * rnd.nextInt(9_999)};
    }

    // Small inputs: up to 4 x 4, rows non-decreasing, each row starting above the previous row's end;
    // the target lies anywhere from one below the smallest value to one above the largest.
    static Object[] stressInput(Random rnd, int t) {
        int rows = 1 + rnd.nextInt(4), cols = 1 + rnd.nextInt(4);
        int[][] m = new int[rows][cols];
        int v = -5 + rnd.nextInt(6);
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (r > 0 && c == 0) v += 1 + rnd.nextInt(2);
                else if (r > 0 || c > 0) v += rnd.nextInt(3);
                m[r][c] = v;
            }
        int target = m[0][0] - 1 + rnd.nextInt(v - m[0][0] + 3);
        return new Object[]{m, target};
    }
}

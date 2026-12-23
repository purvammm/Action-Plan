class Solution {
    private int[][] memo;                              // memo[r][c] = paths(r, c) once computed; 0 = not yet

    public int uniquePaths(int m, int n) {
        memo = new int[m][n];
        return paths(m - 1, n - 1);
    }

    // paths(r, c) = the number of right/down paths from (0, 0) to cell (r, c).
    // The last move into (r, c) came from above, (r - 1, c), or from the left, (r, c - 1).
    private int paths(int r, int c) {
        if (r == 0 || c == 0) Trace.row("cell", "(" + r + ", " + c + ")", "how", "edge: one path", "returns", 1, "memo", copy(memo)); // @trace
        if (r == 0 || c == 0) return 1;                // along the top row or the left column: one path
        if (memo[r][c] != 0) Trace.row("cell", "(" + r + ", " + c + ")", "how", "memo", "returns", memo[r][c], "memo", copy(memo)); // @trace
        if (memo[r][c] != 0) return memo[r][c];
        memo[r][c] = paths(r - 1, c) + paths(r, c - 1);
        Trace.row("cell", "(" + r + ", " + c + ")", "how", "above + left", "returns", memo[r][c], "memo", copy(memo)); // @trace
        return memo[r][c];
    }
    private static int[][] copy(int[][] a) { int[][] b = new int[a.length][]; for (int i = 0; i < a.length; i++) b[i] = a[i].clone(); return b; } // @trace
}

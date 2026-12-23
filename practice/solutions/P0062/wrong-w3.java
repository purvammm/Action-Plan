// Wrong version w3 of P0062: Treating the sizes as the last indices (generated from the reference by tools/run-java.mjs)
class Solution {
    private int[][] memo;                              // memo[r][c] = paths(r, c) once computed; 0 = not yet

    public int uniquePaths(int m, int n) {
        memo = new int[m + 1][n + 1];
        return paths(m, n);                            // m and n are cell counts, not last indices
    }

    // paths(r, c) = the number of right/down paths from (0, 0) to cell (r, c).
    // The last move into (r, c) came from above, (r - 1, c), or from the left, (r, c - 1).
    private int paths(int r, int c) {
        if (r == 0 || c == 0) return 1;                // along the top row or the left column: one path
        if (memo[r][c] != 0) return memo[r][c];
        memo[r][c] = paths(r - 1, c) + paths(r, c - 1);
        return memo[r][c];
    }
}

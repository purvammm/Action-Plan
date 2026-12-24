// Wrong version w2 of P0329: Allowing a step to an equal value (generated from the reference by tools/run-java.mjs)
class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    private int[][] matrix, memo;
    private int rows, cols;

    public int longestIncreasingPath(int[][] matrix) {
        this.matrix = matrix;
        rows = matrix.length;
        cols = matrix[0].length;
        memo = new int[rows][cols];                       // 0 means "not computed yet"; real lengths are >= 1
        // Invariant: every non-zero memo[r][c] is the length of the longest strictly increasing
        // path that starts at (r, c). Steps only go to larger values, so no path can loop.
        int best = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) best = Math.max(best, longestFrom(r, c));
        return best;
    }

    // The number of cells on the longest strictly increasing path that starts at (r, c).
    private int longestFrom(int r, int c) {
        if (memo[r][c] != 0) return memo[r][c];
        int best = 1;                                     // the path made of this cell alone
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && matrix[nr][nc] >= matrix[r][c])
                best = Math.max(best, 1 + longestFrom(nr, nc));
        }
        memo[r][c] = best;
        return best;
    }
}

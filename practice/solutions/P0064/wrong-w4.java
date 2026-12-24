// Wrong version w4 of P0064: Filling each row from right to left (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minPathSum(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[] best = new int[n];                          // best[c]: the cheapest path sum from (0, 0) to (r, c)
        // Invariant: when cell (r, c) is computed, best[0..c) already holds row r and best[c..n) still
        // holds row r - 1.
        for (int r = 0; r < m; r++) {
            for (int c = n - 1; c >= 0; c--) {                // right to left, as in the 0/1 knapsack
                if (r == 0 && c == 0) best[c] = grid[0][0];                      // the start
                else if (r == 0) best[c] = best[c - 1] + grid[r][c];               // top row: only from the left
                else if (c == 0) best[c] += grid[r][c];                            // left column: only from above
                else best[c] = Math.min(best[c], best[c - 1]) + grid[r][c];        // from above or from the left
            }
        }
        return best[n - 1];
    }
}

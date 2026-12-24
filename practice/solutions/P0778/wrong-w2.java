// Wrong version w2 of P0778: A DP that only moves right and down (generated from the reference by tools/run-java.mjs)
class Solution {
    public int swimInWater(int[][] grid) {
        int n = grid.length;
        int[][] best = new int[n][n];      // best[r][c] = lowest time to reach (r, c), moving right or down
        for (int r = 0; r < n; r++)
            for (int c = 0; c < n; c++) {
                int before = r == 0 && c == 0 ? 0 : Integer.MAX_VALUE;
                if (r > 0) before = Math.min(before, best[r - 1][c]);
                if (c > 0) before = Math.min(before, best[r][c - 1]);
                best[r][c] = Math.max(before, grid[r][c]);
            }
        return best[n - 1][n - 1];
    }
}

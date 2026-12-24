// Wrong version w3 of P2290: A DP that only moves right and down (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minimumObstacles(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[][] best = new int[m][n];          // fewest obstacles to reach (r, c) moving right or down
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) continue;
                int before = Integer.MAX_VALUE;
                if (r > 0) before = Math.min(before, best[r - 1][c]);
                if (c > 0) before = Math.min(before, best[r][c - 1]);
                best[r][c] = before + grid[r][c];
            }
        return best[m - 1][n - 1];
    }
}

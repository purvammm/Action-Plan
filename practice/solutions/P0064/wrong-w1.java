// Wrong version w1 of P0064: Stepping onto the cheaper neighbour (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minPathSum(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int r = 0, c = 0, sum = grid[0][0];
        while (r < m - 1 || c < n - 1) {
            if (r == m - 1) c++;                                  // bottom row: only right
            else if (c == n - 1) r++;                             // right column: only down
            else if (grid[r + 1][c] < grid[r][c + 1]) r++;        // the cheaper next cell
            else c++;
            sum += grid[r][c];
        }
        return sum;
    }
}

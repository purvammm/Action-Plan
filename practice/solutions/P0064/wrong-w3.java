// Wrong version w3 of P0064: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minPathSum(int[][] grid) {
        return cheapestFrom(grid, 0, 0);
    }

    private int cheapestFrom(int[][] grid, int r, int c) {       // the cheapest path sum from (r, c) to the corner
        int m = grid.length, n = grid[0].length;
        if (r == m - 1 && c == n - 1) return grid[r][c];
        if (r == m - 1) return grid[r][c] + cheapestFrom(grid, r, c + 1);
        if (c == n - 1) return grid[r][c] + cheapestFrom(grid, r + 1, c);
        return grid[r][c] + Math.min(cheapestFrom(grid, r + 1, c), cheapestFrom(grid, r, c + 1));
    }
}

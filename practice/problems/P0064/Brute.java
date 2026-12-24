class Brute {
    // Follows every path from (r, c) to the bottom-right corner by recursion, with no memo:
    // C(m + n - 2, m - 1) paths, fine for the small tests and the stress test.
    public int minPathSum(int[][] grid) {
        return cheapestFrom(grid, 0, 0);
    }

    private int cheapestFrom(int[][] grid, int r, int c) {
        int m = grid.length, n = grid[0].length;
        if (r == m - 1 && c == n - 1) return grid[r][c];
        int best = Integer.MAX_VALUE;
        if (r + 1 < m) best = Math.min(best, cheapestFrom(grid, r + 1, c));
        if (c + 1 < n) best = Math.min(best, cheapestFrom(grid, r, c + 1));
        return grid[r][c] + best;
    }
}

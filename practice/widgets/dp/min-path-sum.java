// Mirror of the dp/min-path-sum engine (src/app/widgets/dp.js): minimum path sum (LeetCode 64).
// dp[r][c] is the cheapest sum of a right/down path from (0, 0) to (r, c), including both ends.
// Then the walk back along the cheapest path (up on a tie), and the space-reduced version with one
// row, which is the reference solution of P0064. main checks that both methods agree.
// Check: node tools/verify-widgets.mjs --only dp/min-path-sum
class MinPathSum {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[][] grid = in.intRows("grid");
            int table = minPathSum(grid);
            int row = minPathSumOneRow(grid);
            if (table != row) throw new IllegalStateException("one row gives " + row + ", the table " + table);
        });
    }

    // @code-start
    static int minPathSum(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        Steps.after("Read the input", "m", m, "n", n); // @step
        int[][] dp = new int[m][n];
        Steps.after("Name the state", "m", m, "n", n, "dp", dp); // @step
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) {
                    dp[r][c] = grid[0][0];
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                } else if (r == 0) {
                    dp[r][c] = dp[r][c - 1] + grid[r][c];
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                } else if (c == 0) {
                    dp[r][c] = dp[r - 1][c] + grid[r][c];
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                } else {
                    dp[r][c] = Math.min(dp[r - 1][c], dp[r][c - 1]) + grid[r][c];
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                }
            }
        }
        int r = m - 1, c = n - 1;
        Steps.after("Walk back along the cheapest path", "r", r, "c", c, "dp", dp); // @step
        while (r > 0 || c > 0) {
            if (c == 0 || (r > 0 && dp[r - 1][c] <= dp[r][c - 1])) {
                r--;
                Steps.after("Walk back along the cheapest path", "r", r, "c", c, "dp", dp); // @step
            } else {
                c--;
                Steps.after("Walk back along the cheapest path", "r", r, "c", c, "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "r", r, "c", c, "dp", dp); // @step
        return dp[m - 1][n - 1];
    }

    static int minPathSumOneRow(int[][] grid) {
        int n = grid[0].length;
        int[] best = new int[n];
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) {
                    best[c] = grid[0][0];
                } else if (r == 0) {
                    best[c] = best[c - 1] + grid[r][c];
                } else if (c == 0) {
                    best[c] = best[c] + grid[r][c];
                } else {
                    best[c] = Math.min(best[c], best[c - 1]) + grid[r][c];
                }
            }
        }
        Steps.before("Keep only one row", "best", best); // @step
        return best[n - 1];
    }
    // @code-end
}

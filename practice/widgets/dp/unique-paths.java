// Mirror of the dp/unique-paths engine (src/app/widgets/dp.js): paths in a grid with obstacles
// (LeetCode 62, 63). dp[r][c] counts the right/down paths from (0, 0) to (r, c); a blocked cell
// has none, and every other cell adds the paths from above and from the left. Then a walk back
// along one of the paths (up when that cell has paths, else left), and the space-reduced version
// with one row. main checks that both methods return the same number.
// Check: node tools/verify-widgets.mjs --only dp/unique-paths
class UniquePaths {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[][] grid = in.intRows("grid");
            int table = uniquePaths(grid);
            int row = uniquePathsOneRow(grid);
            if (table != row) throw new IllegalStateException("one row gives " + row + ", the table " + table);
        });
    }

    // @code-start
    static int uniquePaths(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        Steps.after("Read the input", "m", m, "n", n); // @step
        int[][] dp = new int[m][n];
        Steps.after("Name the state", "m", m, "n", n, "dp", dp); // @step
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (grid[r][c] == 1) {
                    dp[r][c] = 0;
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                } else if (r == 0 && c == 0) {
                    dp[r][c] = 1;
                    Steps.after("Fill the table", "r", r, "c", c, "dp", dp); // @step
                } else {
                    int up = r > 0 ? dp[r - 1][c] : 0;
                    int left = c > 0 ? dp[r][c - 1] : 0;
                    dp[r][c] = up + left;
                    Steps.after("Fill the table", "r", r, "c", c, "up", up, "left", left, "dp", dp); // @step
                }
            }
        }
        int r = m - 1, c = n - 1;
        Steps.after("Walk back along one path", "r", r, "c", c, "dp", dp); // @step
        while (dp[r][c] > 0 && (r > 0 || c > 0)) {
            if (r > 0 && dp[r - 1][c] > 0) {
                r--;
                Steps.after("Walk back along one path", "r", r, "c", c, "dp", dp); // @step
            } else {
                c--;
                Steps.after("Walk back along one path", "r", r, "c", c, "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "r", r, "c", c, "dp", dp); // @step
        return dp[m - 1][n - 1];
    }

    static int uniquePathsOneRow(int[][] grid) {
        int n = grid[0].length;
        int[] row = new int[n];
        row[0] = 1;
        for (int[] cells : grid) {
            for (int c = 0; c < n; c++) {
                if (cells[c] == 1) {
                    row[c] = 0;
                } else if (c > 0) {
                    row[c] += row[c - 1];
                }
            }
        }
        Steps.before("Keep only one row", "row", row); // @step
        return row[n - 1];
    }
    // @code-end
}

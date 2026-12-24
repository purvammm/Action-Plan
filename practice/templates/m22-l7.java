import java.util.*;

// Grid DP with moves right and down: a cell reads the cells its moves come from (forward states)
// or the cells its moves go to (backward states, for "what is needed from here").
class GridDpTemplates {
    // Count paths, 1 = blocked. One row, left to right.
    // Invariant: when row[c] is updated in row r, row[0..c) holds row r and row[c..n) still holds row r - 1.
    static long countPaths(int[][] blocked) {
        int n = blocked[0].length;
        long[] row = new long[n];
        row[0] = 1;                                              // one way to stand on the start
        for (int[] cells : blocked)
            for (int c = 0; c < n; c++) {
                if (cells[c] == 1) row[c] = 0;                   // no path through a blocked cell
                else if (c > 0) row[c] += row[c - 1];            // above (old row[c]) + left (new row[c - 1])
            }
        return row[n - 1];
    }

    // The cheapest path sum; the first row and column have only one neighbour to come from.
    static int minPathSum(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[] best = new int[n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) best[c] = grid[0][0];
                else if (r == 0) best[c] = best[c - 1] + grid[r][c];
                else if (c == 0) best[c] = best[c] + grid[r][c];
                else best[c] = Math.min(best[c], best[c - 1]) + grid[r][c];   // what varies: min, max or +
            }
        return best[n - 1];
    }

    // The largest square of 1s: side = 1 + min(above, left, diagonal); keep the diagonal before overwriting.
    static int maximalSquareArea(char[][] g) {
        int n = g[0].length, best = 0;
        int[] side = new int[n + 1];                            // side[c + 1] for column c; side[0] = 0
        for (char[] row : g) {
            int diag = 0;                                       // side[r - 1][c - 1]
            for (int c = 0; c < n; c++) {
                int above = side[c + 1];
                side[c + 1] = row[c] == '1' ? 1 + Math.min(above, Math.min(side[c], diag)) : 0;
                diag = above;
                best = Math.max(best, side[c + 1]);
            }
        }
        return best * best;
    }

    // Backwards: the least starting value so that a running total never drops below 1 (dungeon game).
    // need[c] = the least value on entering (r, c) that suffices for the rest of the path.
    static int minStart(int[][] d) {
        int m = d.length, n = d[0].length;
        int[] need = new int[n + 1];
        Arrays.fill(need, Integer.MAX_VALUE);                   // outside the grid: never the minimum
        need[n - 1] = 1;                                        // below the goal: leave it with at least 1
        for (int r = m - 1; r >= 0; r--)
            for (int c = n - 1; c >= 0; c--)                    // right to left: need[c + 1] is this row
                need[c] = Math.max(1, Math.min(need[c], need[c + 1]) - d[r][c]);   // clamp at every cell
        return need[0];
    }

    // Falling paths: any start in the top row, moves down-left, down or down-right; answer = best of last row.
    static int minFallingPath(int[][] a) {
        int n = a.length;
        int[] prev = a[0].clone();
        for (int r = 1; r < n; r++) {
            int[] cur = new int[n];
            for (int c = 0; c < n; c++) {
                int best = prev[c];
                if (c > 0) best = Math.min(best, prev[c - 1]);
                if (c < n - 1) best = Math.min(best, prev[c + 1]);
                cur[c] = a[r][c] + best;
            }
            prev = cur;                                         // a fresh row: three readers per cell
        }
        return Arrays.stream(prev).min().getAsInt();
    }
}

import java.util.*;

class Brute {
    // Bellman-Ford on the grid: keep relaxing every cell from its four neighbours until nothing
    // changes. Entering a cell costs its value. O((m n)^2) in the worst case, fine for tiny grids.
    public int minimumObstacles(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int inf = Integer.MAX_VALUE / 2;
        int[][] best = new int[m][n];
        for (int[] row : best) Arrays.fill(row, inf);
        best[0][0] = 0;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int r = 0; r < m; r++)
                for (int c = 0; c < n; c++)
                    for (int[] d : dirs) {
                        int pr = r + d[0], pc = c + d[1];
                        if (pr < 0 || pr >= m || pc < 0 || pc >= n) continue;
                        if (best[pr][pc] + grid[r][c] < best[r][c]) { best[r][c] = best[pr][pc] + grid[r][c]; changed = true; }
                    }
        }
        return best[m - 1][n - 1];
    }
}

import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left

    public int orangesRotting(int[][] grid) {
        int rows = grid.length, cols = grid[0].length, fresh = 0;
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] == 2) queue.add(new int[]{r, c});      // every rotten orange starts at minute 0
                else if (grid[r][c] == 1) fresh++;
            }
        }
        int minutes = 0;
        // Invariant: at the top of the loop the queue holds exactly the oranges that rotted in
        // minute `minutes` (the rotten ones from the start when minutes = 0), and every orange that
        // has rotted so far is already marked 2.
        while (!queue.isEmpty() && fresh > 0) {
            for (int k = queue.size(); k > 0; k--) {                 // one minute: this layer only
                int[] cell = queue.poll();
                for (int[] d : DIRS) {
                    int nr = cell[0] + d[0], nc = cell[1] + d[1];
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {
                        grid[nr][nc] = 2;                             // rots now: marked when queued
                        fresh--;
                        queue.add(new int[]{nr, nc});
                    }
                }
            }
            minutes++;
            Trace.row("minute", minutes, "rotted this minute", queue.stream().map(int[]::clone).toList(), "fresh left", fresh, "grid", Arrays.stream(grid).map(int[]::clone).toList()); // @trace
        }
        return fresh == 0 ? minutes : -1;                             // a fresh orange no rot can reach
    }
}

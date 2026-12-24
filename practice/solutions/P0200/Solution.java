import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left

    public int numIslands(char[][] grid) {
        int rows = grid.length, cols = grid[0].length, islands = 0;
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] != '1') continue;          // water, or land of an island already counted
                islands++;                                 // unvisited land: a new island starts here
                grid[r][c] = '0';                          // mark when queued
                queue.add(new int[]{r, c});
                // Invariant: every cell in the queue is land of the current island and has already
                // been turned to '0', so no cell is ever queued twice.
                while (!queue.isEmpty()) {
                    int[] cell = queue.poll();
                    for (int[] d : DIRS) {
                        int nr = cell[0] + d[0], nc = cell[1] + d[1];
                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == '1') {
                            grid[nr][nc] = '0';            // mark now, before another neighbour queues it
                            queue.add(new int[]{nr, nc});
                        }
                    }
                    Trace.row("island", islands, "polled", cell.clone(), "queue", queue.stream().map(int[]::clone).toList(), "grid", Arrays.stream(grid).map(String::new).toList()); // @trace
                }
            }
        }
        return islands;
    }
}

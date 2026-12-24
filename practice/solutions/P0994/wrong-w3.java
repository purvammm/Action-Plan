// Wrong version w3 of P0994: Spreading from one rotten orange at a time (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public int orangesRotting(int[][] grid) {
        int rows = grid.length, cols = grid[0].length, worst = 0;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] != 2) continue;
                ArrayDeque<int[]> queue = new ArrayDeque<>();   // a whole search from this orange alone
                queue.add(new int[]{r, c, 0});
                while (!queue.isEmpty()) {
                    int[] cur = queue.poll();
                    worst = Math.max(worst, cur[2]);
                    for (int[] d : DIRS) {
                        int nr = cur[0] + d[0], nc = cur[1] + d[1];
                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {
                            grid[nr][nc] = 2;
                            queue.add(new int[]{nr, nc, cur[2] + 1});
                        }
                    }
                }
            }
        }
        for (int[] row : grid) for (int x : row) if (x == 1) return -1;
        return worst;
    }
}

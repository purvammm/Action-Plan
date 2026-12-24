// Wrong version w1 of P2290: A plain BFS that counts the obstacles on the first route found (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minimumObstacles(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[][] removed = new int[m][n];
        boolean[][] seen = new boolean[m][n];
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        queue.add(new int[]{0, 0});
        seen[0][0] = true;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!queue.isEmpty()) {
            int[] p = queue.poll();
            for (int[] d : dirs) {
                int r = p[0] + d[0], c = p[1] + d[1];
                if (r < 0 || r >= m || c < 0 || c >= n || seen[r][c]) continue;
                seen[r][c] = true;                              // the first visit decides
                removed[r][c] = removed[p[0]][p[1]] + grid[r][c];
                queue.add(new int[]{r, c});
            }
        }
        return removed[m - 1][n - 1];
    }
}

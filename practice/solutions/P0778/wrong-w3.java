// Wrong version w3 of P0778: Binary search with a BFS that never checks the start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int swimInWater(int[][] grid) {
        int n = grid.length, lo = 0, hi = n * n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (canReach(grid, mid)) hi = mid; else lo = mid + 1;
        }
        return lo;
    }

    private boolean canReach(int[][] grid, int t) {
        int n = grid.length;
        boolean[][] seen = new boolean[n][n];
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        queue.add(new int[]{0, 0});            // the start is never compared with t
        seen[0][0] = true;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!queue.isEmpty()) {
            int[] p = queue.poll();
            if (p[0] == n - 1 && p[1] == n - 1) return true;
            for (int[] d : dirs) {
                int r = p[0] + d[0], c = p[1] + d[1];
                if (r >= 0 && r < n && c >= 0 && c < n && !seen[r][c] && grid[r][c] <= t) {
                    seen[r][c] = true;
                    queue.add(new int[]{r, c});
                }
            }
        }
        return false;
    }
}

import java.util.*;

class Brute {
    // Try every time t from 0 upwards. At time t, run a BFS from the start over the cells whose
    // elevation is at most t; the first t at which it reaches the far corner is the answer.
    // O(n^4) for an n x n grid, fine for the small stress inputs.
    public int swimInWater(int[][] grid) {
        int n = grid.length;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int t = 0; ; t++) {
            if (grid[0][0] > t) continue;
            boolean[][] seen = new boolean[n][n];
            ArrayDeque<int[]> queue = new ArrayDeque<>();
            queue.add(new int[]{0, 0});
            seen[0][0] = true;
            while (!queue.isEmpty()) {
                int[] p = queue.poll();
                if (p[0] == n - 1 && p[1] == n - 1) return t;
                for (int[] d : dirs) {
                    int r = p[0] + d[0], c = p[1] + d[1];
                    if (r >= 0 && r < n && c >= 0 && c < n && !seen[r][c] && grid[r][c] <= t) {
                        seen[r][c] = true;
                        queue.add(new int[]{r, c});
                    }
                }
            }
        }
    }
}

import java.util.*;

class Brute {
    // Try every possible answer T in increasing order (0 and every height difference between
    // neighbours); for each, run a BFS that only takes steps of at most T. The first T that reaches
    // the corner is the answer. O(E * (number of distinct differences)).
    public int minimumEffortPath(int[][] heights) {
        int rows = heights.length, cols = heights[0].length;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        TreeSet<Integer> candidates = new TreeSet<>();
        candidates.add(0);
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                for (int[] d : dirs) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) candidates.add(Math.abs(heights[r][c] - heights[nr][nc]));
                }
        for (int t : candidates) {
            boolean[][] seen = new boolean[rows][cols];
            ArrayDeque<int[]> queue = new ArrayDeque<>();
            queue.add(new int[]{0, 0});
            seen[0][0] = true;
            while (!queue.isEmpty()) {
                int[] p = queue.poll();
                if (p[0] == rows - 1 && p[1] == cols - 1) return t;
                for (int[] d : dirs) {
                    int nr = p[0] + d[0], nc = p[1] + d[1];
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr][nc]
                            && Math.abs(heights[nr][nc] - heights[p[0]][p[1]]) <= t) {
                        seen[nr][nc] = true;
                        queue.add(new int[]{nr, nc});
                    }
                }
            }
        }
        return -1;
    }
}

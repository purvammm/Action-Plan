import java.util.*;

class Brute {
    // From every cell, follow the water downhill (to side neighbours that are not higher) with a
    // fresh search, and record which edges it touches: O((rows * cols)^2) time.
    public List<List<Integer>> pacificAtlantic(int[][] heights) {
        int rows = heights.length, cols = heights[0].length;
        List<List<Integer>> both = new ArrayList<>();
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (drainsToBoth(heights, r, c)) both.add(List.of(r, c));
        return both;
    }

    private boolean drainsToBoth(int[][] heights, int sr, int sc) {
        int rows = heights.length, cols = heights[0].length;
        boolean[][] seen = new boolean[rows][cols];
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        seen[sr][sc] = true;
        queue.add(new int[]{sr, sc});
        boolean pacific = false, atlantic = false;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!queue.isEmpty()) {
            int[] cell = queue.poll();
            int r = cell[0], c = cell[1];
            if (r == 0 || c == 0) pacific = true;
            if (r == rows - 1 || c == cols - 1) atlantic = true;
            for (int[] d : dirs) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr][nc] && heights[nr][nc] <= heights[r][c]) {
                    seen[nr][nc] = true;
                    queue.add(new int[]{nr, nc});
                }
            }
        }
        return pacific && atlantic;
    }
}

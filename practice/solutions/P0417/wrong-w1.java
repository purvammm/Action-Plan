// Wrong version w1 of P0417: A separate search from every cell (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public List<List<Integer>> pacificAtlantic(int[][] heights) {
        List<List<Integer>> both = new ArrayList<>();
        for (int r = 0; r < heights.length; r++)
            for (int c = 0; c < heights[0].length; c++)
                if (drainsToBoth(heights, r, c)) both.add(List.of(r, c));
        return both;
    }

    // Follows the water downhill from one cell; stops as soon as both coasts were touched.
    private boolean drainsToBoth(int[][] heights, int sr, int sc) {
        int rows = heights.length, cols = heights[0].length;
        boolean[][] seen = new boolean[rows][cols];
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        seen[sr][sc] = true;
        queue.add(new int[]{sr, sc});
        boolean pacific = false, atlantic = false;
        while (!queue.isEmpty()) {
            int[] cell = queue.poll();
            int r = cell[0], c = cell[1];
            if (r == 0 || c == 0) pacific = true;
            if (r == rows - 1 || c == cols - 1) atlantic = true;
            if (pacific && atlantic) return true;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr][nc] && heights[nr][nc] <= heights[r][c]) {
                    seen[nr][nc] = true;
                    queue.add(new int[]{nr, nc});
                }
            }
        }
        return false;
    }
}

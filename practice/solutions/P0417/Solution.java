import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left

    public List<List<Integer>> pacificAtlantic(int[][] heights) {
        int rows = heights.length, cols = heights[0].length;
        boolean[][] pacific = new boolean[rows][cols], atlantic = new boolean[rows][cols];
        ArrayDeque<int[]> toPacific = new ArrayDeque<>(), toAtlantic = new ArrayDeque<>();
        for (int r = 0; r < rows; r++) {                     // left edge: Pacific; right edge: Atlantic
            mark(r, 0, pacific, toPacific);
            mark(r, cols - 1, atlantic, toAtlantic);
        }
        for (int c = 0; c < cols; c++) {                     // top edge: Pacific; bottom edge: Atlantic
            mark(0, c, pacific, toPacific);
            mark(rows - 1, c, atlantic, toAtlantic);
        }
        climb(heights, pacific, toPacific);
        climb(heights, atlantic, toAtlantic);
        List<List<Integer>> both = new ArrayList<>();
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (pacific[r][c] && atlantic[r][c]) both.add(List.of(r, c));
        return both;
    }

    private void mark(int r, int c, boolean[][] reach, ArrayDeque<int[]> queue) {
        if (reach[r][c]) return;                             // a corner lies on two edges
        reach[r][c] = true;
        queue.add(new int[]{r, c});
    }

    // Invariant: reach[r][c] is true exactly for the cells found so far whose water can flow to
    // this ocean. The search walks upstream: to neighbours at least as high as the current cell.
    private void climb(int[][] heights, boolean[][] reach, ArrayDeque<int[]> queue) {
        int rows = heights.length, cols = heights[0].length;
        while (!queue.isEmpty()) {
            int[] cell = queue.poll();
            int r = cell[0], c = cell[1];
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !reach[nr][nc]
                        && heights[nr][nc] >= heights[r][c]) {   // water could run from (nr, nc) down to (r, c)
                    reach[nr][nc] = true;                    // mark when queued
                    queue.add(new int[]{nr, nc});
                }
            }
            Trace.row("polled", cell.clone(), "height", heights[r][c], "queue", queue.stream().map(int[]::clone).toList(), "reached", Arrays.stream(reach).map(row -> { StringBuilder b = new StringBuilder(); for (boolean x : row) b.append(x ? '#' : '.'); return b.toString(); }).toList()); // @trace
        }
    }
}

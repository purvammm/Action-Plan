import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public int minimumEffortPath(int[][] heights) {
        int rows = heights.length, cols = heights[0].length;
        int[][] effort = new int[rows][cols];                     // best known largest step to each cell
        for (int[] row : effort) Arrays.fill(row, Integer.MAX_VALUE);
        effort[0][0] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {effort, row, col}
        pq.add(new int[]{0, 0, 0});
        // Invariant: a cell polled with e == effort[r][c] has its final effort. A route's effort is its
        // largest step, and extending a route can only keep or raise it, so nothing polled later is smaller.
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int e = top[0], r = top[1], c = top[2];
            Trace.row("polled", "(" + r + ", " + c + ")", "effort", e, "stale", e > effort[r][c], "effort map when polled", String.join(" / ", Arrays.stream(effort).map(row -> String.join(" ", Arrays.stream(row).mapToObj(x -> x == Integer.MAX_VALUE ? "∞" : String.valueOf(x)).toList())).toList())); // @trace
            if (e > effort[r][c]) continue;                       // stale: a smaller effort was found
            if (r == rows - 1 && c == cols - 1) return e;         // the corner is settled when polled
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                int ne = Math.max(e, Math.abs(heights[nr][nc] - heights[r][c]));
                if (ne < effort[nr][nc]) { effort[nr][nc] = ne; pq.add(new int[]{ne, nr, nc}); }
            }
        }
        return 0;                                                 // not reached: the corner is always reachable
    }
}

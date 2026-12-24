import java.util.*;

class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public int minimumObstacles(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[] dist = new int[m * n];                                      // cell r * n + c
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[0] = 0;
        ArrayDeque<Integer> deque = new ArrayDeque<>();
        deque.add(0);
        // Invariant: the distances of the cells in the deque never decrease from front to back and
        // differ by at most 1, so the front cell always has the smallest distance still waiting.
        while (!deque.isEmpty()) {
            int cell = deque.pollFirst(), r = cell / n, c = cell % n;
            Trace.row("polled", "(" + r + ", " + c + ")", "distance", dist[cell], "rest of the deque, front first", deque.stream().map(x -> "(" + x / n + "," + x % n + ")@" + dist[x]).toList()); // @trace
            if (cell == m * n - 1) return dist[cell];                     // the corner leaves the deque: final
            for (int[] dir : DIRS) {
                int nr = r + dir[0], nc = c + dir[1];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n) continue;
                int next = nr * n + nc, nd = dist[cell] + grid[nr][nc];   // entering an obstacle costs 1
                if (nd < dist[next]) {
                    dist[next] = nd;
                    if (grid[nr][nc] == 0) deque.addFirst(next);          // same distance: the front
                    else deque.addLast(next);                             // one more: the back
                }
            }
        }
        return -1;                                                        // not reached: the corner is always reachable
    }
}

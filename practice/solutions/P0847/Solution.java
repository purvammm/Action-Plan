import java.util.*;

class Solution {
    public int shortestPathLength(int[][] graph) {
        int n = graph.length, full = (1 << n) - 1;
        // A state (v, mask): a walk that ends at node v and has visited exactly the nodes in mask.
        // seen[mask][v] is set when that state is first reached, which in BFS is at its fewest edges.
        boolean[][] seen = new boolean[1 << n][n];
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) {                            // a walk may start at any node
            seen[1 << v][v] = true;
            queue.add(new int[]{v, 1 << v});
        }
        // Invariant: at the top of the loop the queue holds exactly the states whose fewest edges is
        // steps, and every state with fewer edges has already been taken out.
        int steps = 0;
        while (!queue.isEmpty()) {
            int most = 0; String example = ""; for (int[] s : queue) if (Integer.bitCount(s[1]) > most) { most = Integer.bitCount(s[1]); example = "at " + s[0] + ", visited " + Integer.toBinaryString(s[1] | 1 << n).substring(1); } // @trace
            Trace.row("steps", steps, "states at this distance", queue.size(), "most nodes visited", most, "such a state", example); // @trace
            for (int size = queue.size(); size > 0; size--) {
                int[] state = queue.poll();
                int v = state[0], mask = state[1];
                if (mask == full) return steps;                  // the first full state is the shortest
                for (int u : graph[v]) {
                    int next = mask | (1 << u);
                    if (!seen[next][u]) {                        // mark when enqueued, so each state enters once
                        seen[next][u] = true;
                        queue.add(new int[]{u, next});
                    }
                }
            }
            steps++;
        }
        return -1;                                               // not reached: the graph is connected
    }
}

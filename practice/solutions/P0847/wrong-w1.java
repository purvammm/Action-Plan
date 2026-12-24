// Wrong version w1 of P0847: Marking nodes as visited instead of states (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int shortestPathLength(int[][] graph) {
        int n = graph.length, full = (1 << n) - 1, best = Integer.MAX_VALUE;
        for (int start = 0; start < n; start++) {           // a BFS from every start
            boolean[] seen = new boolean[n];                // one visit per node
            ArrayDeque<int[]> queue = new ArrayDeque<>();
            queue.add(new int[]{start, 1 << start, 0});
            seen[start] = true;
            while (!queue.isEmpty()) {
                int[] s = queue.poll();
                if (s[1] == full) { best = Math.min(best, s[2]); break; }
                for (int u : graph[s[0]])
                    if (!seen[u]) { seen[u] = true; queue.add(new int[]{u, s[1] | 1 << u, s[2] + 1}); }
            }
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }
}

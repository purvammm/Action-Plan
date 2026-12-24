// Wrong version w1 of P1971: Scanning every edge to find the neighbours (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean validPath(int n, int[][] edges, int source, int destination) {
        boolean[] visited = new boolean[n];
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        visited[source] = true;
        queue.add(source);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            if (u == destination) return true;
            for (int[] e : edges) {                        // every edge, for every vertex
                int v = e[0] == u ? e[1] : e[1] == u ? e[0] : -1;
                if (v >= 0 && !visited[v]) {
                    visited[v] = true;
                    queue.add(v);
                }
            }
        }
        return false;
    }
}

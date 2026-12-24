import java.util.*;

class Solution {
    public boolean validPath(int n, int[][] edges, int source, int destination) {
        List<List<Integer>> adj = new ArrayList<>(n);
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) {                          // undirected: store both directions
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        boolean[] visited = new boolean[n];
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        visited[source] = true;
        queue.add(source);
        // Invariant: every vertex that is queued or already polled is reachable from source and
        // marked visited, and no vertex is queued twice.
        while (!queue.isEmpty()) {
            int u = queue.poll();
            if (u == destination) return true;
            for (int v : adj.get(u)) {
                if (!visited[v]) {
                    visited[v] = true;                   // mark when queued, so v is queued once
                    queue.add(v);
                }
            }
            Trace.row("polled", u, "queue", new ArrayList<>(queue), "visited", java.util.stream.IntStream.range(0, n).filter(i -> visited[i]).boxed().toList()); // @trace
        }
        return false;                                    // source's whole component, no destination
    }
}

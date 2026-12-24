import java.util.*;

class ShortestPathTools {
    static final long INF = Long.MAX_VALUE / 4;                 // INF + INF stays positive

    // 0-1 BFS: every weight is 0 or 1; adj.get(u) holds {v, w}.
    // Invariant: the distances of the vertices in the deque never decrease from front to back and
    // take at most two values, d and d + 1, so the front vertex has the smallest distance waiting.
    static int[] zeroOneBfs(List<List<int[]>> adj, int source) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[source] = 0;
        Deque<Integer> deque = new ArrayDeque<>();
        deque.offerFirst(source);
        while (!deque.isEmpty()) {
            int u = deque.pollFirst();                          // what varies: return dist[u] if u is the target
            for (int[] e : adj.get(u)) {
                int v = e[0], w = e[1];
                if (dist[u] + w < dist[v]) {
                    dist[v] = dist[u] + w;
                    if (w == 0) deque.offerFirst(v);            // same distance: the front
                    else deque.offerLast(v);                    // one more: the back
                }
            }
        }
        return dist;
    }

    // Bellman-Ford limited to k edges; edges {u, v, w}, w may be negative.
    // Invariant: after round r, dist[v] is the cheapest walk from source to v with at most r edges,
    // because round r reads only round r - 1's values (the copy) and writes into next.
    static long[] withinEdges(int n, int[][] edges, int source, int k) {
        long[] dist = new long[n];
        Arrays.fill(dist, INF);
        dist[source] = 0;
        for (int round = 1; round <= k; round++) {              // what varies: "at most k stops" is k + 1 edges
            long[] next = dist.clone();
            for (int[] e : edges) {
                if (dist[e[0]] != INF && dist[e[0]] + e[2] < next[e[1]]) next[e[1]] = dist[e[0]] + e[2];
            }
            dist = next;
        }
        return dist;
    }

    // Plain Bellman-Ford with a negative-cycle check. Without a negative cycle reachable from the
    // source, n - 1 rounds suffice (a shortest path has at most n - 1 edges), so a change in
    // round n proves a reachable negative cycle. Returns null in that case.
    static long[] bellmanFord(int n, int[][] edges, int source) {
        long[] dist = new long[n];
        Arrays.fill(dist, INF);
        dist[source] = 0;
        for (int round = 1; round <= n; round++) {
            boolean changed = false;
            for (int[] e : edges) {
                if (dist[e[0]] != INF && dist[e[0]] + e[2] < dist[e[1]]) { dist[e[1]] = dist[e[0]] + e[2]; changed = true; }
            }
            if (!changed) return dist;                          // early exit: nothing can change any more
            if (round == n) return null;                        // still changing in round n
        }
        return dist;
    }

    // Floyd-Warshall, all pairs, O(n^3). d starts as the edge weights, 0 on the diagonal, INF elsewhere.
    // Invariant: after the pass for k, d[i][j] is the shortest path whose intermediate vertices are
    // all in {0..k}. k must be the outermost loop. d[i][i] < 0 afterwards means a negative cycle.
    static void floydWarshall(long[][] d) {
        int n = d.length;
        for (int k = 0; k < n; k++)
            for (int i = 0; i < n; i++) {
                if (d[i][k] == INF) continue;
                for (int j = 0; j < n; j++)
                    if (d[k][j] != INF && d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
            }
    }
}

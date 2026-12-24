import java.util.*;

class DijkstraTemplates {
    // adj.get(u) holds {v, w} with w >= 0. Returns dist[] (Long.MAX_VALUE = unreachable) and
    // fills parent[] for rebuilding routes (pass null if routes are not needed).
    // Invariant: when an entry {d, u} is polled with d == dist[u], dist[u] is the true shortest
    // distance (u is settled); for every other vertex v, dist[v] is the shortest distance using
    // settled vertices only, and the queue holds an entry {dist[v], v} for it. Entries with
    // d > dist[u] are stale: a shorter path to u was found after they were offered.
    static long[] dijkstra(List<List<int[]>> adj, int source, int[] parent) {
        int n = adj.size();
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        if (parent != null) Arrays.fill(parent, -1);
        dist[source] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));   // never (a, b) -> a[0] - b[0]
        pq.offer(new long[]{0, source});
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) continue;                          // lazy deletion: skip stale entries
            // what varies: return d here if u is the only target you need (u is final now)
            for (int[] e : adj.get(u)) {
                int v = e[0];
                long nd = d + e[1];                             // what varies: Math.max(d, e[1]) for a
                if (nd < dist[v]) {                             // bottleneck, a product for probabilities
                    dist[v] = nd;
                    if (parent != null) parent[v] = u;
                    pq.offer(new long[]{nd, v});                // offer a new entry; the old one goes stale
                }
            }
        }
        return dist;
    }

    // Undirected or directed graph from edges {u, v, w}.
    static List<List<int[]>> graph(int n, int[][] edges, boolean directed) {
        List<List<int[]>> adj = new ArrayList<>(n);
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            if (!directed) adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
        return adj;
    }

    // The route source -> ... -> target from the parent array (empty if target is unreachable).
    static List<Integer> route(int[] parent, long[] dist, int target) {
        List<Integer> path = new ArrayList<>();
        if (dist[target] == Long.MAX_VALUE) return path;
        for (int v = target; v != -1; v = parent[v]) path.add(v);
        Collections.reverse(path);
        return path;
    }
}

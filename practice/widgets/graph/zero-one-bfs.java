// Mirror of the graph/zero-one-bfs engine (src/app/widgets/graph.js): shortest paths when every
// weight is 0 or 1, with an ArrayDeque instead of a priority queue. A 0-edge keeps the
// distance, so its vertex goes to the front; a 1-edge adds one, so its vertex goes to the back.
// The deque then always holds at most two distances, d at the front and d + 1 at the back.
// A vertex can be offered twice (a later 0-edge improves it); the extra copy finds nothing to
// improve when it is polled. The deque is recorded front first.
// Check: node tools/verify-widgets.mjs --only graph/zero-one-bfs
import java.util.*;

class ZeroOneBfs {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> zeroOneBfs(in.integer("n"), in.intRows("edges"), in.bool("directed"), in.integer("source")));
    }

    // @code-start
    static int[] zeroOneBfs(int n, int[][] edges, boolean directed, int source) {
        List<List<int[]>> adj = adjacency(n, edges, directed);
        int[] dist = new int[n];
        Arrays.fill(dist, Integer.MAX_VALUE);
        Deque<Integer> deque = new ArrayDeque<>();
        dist[source] = 0;
        deque.offerFirst(source);
        Steps.after("Start at the source", "deque", deque, "dist", dist); // @step
        while (!deque.isEmpty()) {
            int u = deque.pollFirst();
            Steps.after("Take the vertex at the front", "u", u, "deque", deque, "dist", dist); // @step
            for (int[] edge : adj.get(u)) {
                int v = edge[0], w = edge[1];
                if (!(dist[u] + w < dist[v])) Steps.before("Relax each edge: 0 to the front, 1 to the back", "u", u, "v", v, "w", w, "deque", deque, "dist", dist); // @step
                if (dist[u] + w < dist[v]) {
                    dist[v] = dist[u] + w;
                    if (w == 0) {
                        deque.offerFirst(v);
                        Steps.after("Relax each edge: 0 to the front, 1 to the back", "u", u, "v", v, "w", w, "deque", deque, "dist", dist); // @step
                    } else {
                        deque.offerLast(v);
                        Steps.after("Relax each edge: 0 to the front, 1 to the back", "u", u, "v", v, "w", w, "deque", deque, "dist", dist); // @step
                    }
                }
            }
        }
        Steps.before("Return the distances", "dist", dist); // @step
        return dist;
    }

    static List<List<int[]>> adjacency(int n, int[][] edges, boolean directed) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            if (!directed) {
                adj.get(e[1]).add(new int[]{e[0], e[2]});
            }
        }
        return adj;
    }
    // @code-end
}

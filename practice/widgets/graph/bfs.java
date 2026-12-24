// Mirror of the graph/bfs engine (src/app/widgets/graph.js): breadth-first search from one
// source with an ArrayDeque. One step per poll and one per neighbour check; dist[v] is the
// number of edges on a shortest path from the source (-1 while v is undiscovered), and the
// vertices with the same dist form one BFS layer. Neighbours are tried in the order of adj,
// which follows the order of the input edges.
// Check: node tools/verify-widgets.mjs --only graph/bfs
import java.util.*;

class Bfs {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> bfs(in.integer("n"), in.intRows("edges"), in.bool("directed"), in.integer("source")));
    }

    // @code-start
    static int[] bfs(int n, int[][] edges, boolean directed, int source) {
        List<List<Integer>> adj = adjacency(n, edges, directed);
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        dist[source] = 0;
        queue.offer(source);
        Steps.after("Start at the source", "queue", queue, "dist", dist); // @step
        while (!queue.isEmpty()) {
            int u = queue.poll();
            Steps.after("Take the next vertex from the queue", "u", u, "queue", queue, "dist", dist); // @step
            for (int v : adj.get(u)) {
                if (dist[v] != -1) Steps.before("Check each neighbour", "u", u, "v", v, "queue", queue, "dist", dist); // @step
                if (dist[v] == -1) {
                    dist[v] = dist[u] + 1;
                    queue.offer(v);
                    Steps.after("Check each neighbour", "u", u, "v", v, "queue", queue, "dist", dist); // @step
                }
            }
        }
        Steps.before("Return the distances", "dist", dist); // @step
        return dist;
    }

    static List<List<Integer>> adjacency(int n, int[][] edges, boolean directed) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            if (!directed) {
                adj.get(e[1]).add(e[0]);
            }
        }
        return adj;
    }
    // @code-end
}

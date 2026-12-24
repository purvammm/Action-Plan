// Mirror of the graph/kahn engine (src/app/widgets/graph.js): Kahn's topological sort of a
// directed graph with in-degrees and an ArrayDeque. A vertex joins the queue when its last
// incoming edge is removed; if a cycle exists, its vertices never reach in-degree 0 and the
// method returns an empty list.
// Check: node tools/verify-widgets.mjs --only graph/kahn
import java.util.*;

class Kahn {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> topoOrder(in.integer("n"), in.intRows("edges")));
    }

    // @code-start
    static List<Integer> topoOrder(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        int[] indegree = new int[n];
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            indegree[e[1]]++;
        }
        Steps.before("Count the in-degrees", "indegree", indegree); // @step
        Deque<Integer> queue = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            if (indegree[i] == 0) {
                queue.offer(i);
            }
        }
        Steps.before("Queue every vertex with in-degree 0", "indegree", indegree, "queue", queue); // @step
        List<Integer> order = new ArrayList<>();
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order.add(u);
            Steps.after("Output the next vertex", "u", u, "indegree", indegree, "queue", queue, "order", order); // @step
            for (int v : adj.get(u)) {
                indegree[v]--;
                if (indegree[v] != 0) Steps.after("Remove the edges of u", "u", u, "v", v, "indegree", indegree, "queue", queue, "order", order); // @step
                if (indegree[v] == 0) {
                    queue.offer(v);
                    Steps.after("Remove the edges of u", "u", u, "v", v, "indegree", indegree, "queue", queue, "order", order); // @step
                }
            }
        }
        if (order.size() < n) {
            Steps.before("Check that every vertex was output", "indegree", indegree, "order", order); // @step
            return List.of();
        }
        Steps.before("Check that every vertex was output", "indegree", indegree, "order", order); // @step
        return order;
    }
    // @code-end
}

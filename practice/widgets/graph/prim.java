// Mirror of the graph/prim engine (src/app/widgets/graph.js): Prim's minimum spanning tree with a
// PriorityQueue of int[]{weight, vertex, from} and lazy deletion: every edge from the tree to an
// outside vertex is offered, and an entry whose vertex is already in the tree is skipped when it
// reaches the top. Arrays::compare orders entries by weight, then vertex, then the tree end, so
// ties are predictable. The queue is recorded as its entries in poll order (sorted).
// Check: node tools/verify-widgets.mjs --only graph/prim
import java.util.*;

class Prim {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> prim(in.integer("n"), in.intRows("edges"), in.integer("source")));
    }

    static List<int[]> sorted(PriorityQueue<int[]> pq) {
        List<int[]> out = new ArrayList<>(pq);
        out.sort(Arrays::compare);
        return out;
    }

    // @code-start
    static long prim(int n, int[][] edges, int source) {
        List<List<int[]>> adj = adjacency(n, edges);
        boolean[] inTree = new boolean[n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Arrays::compare);
        pq.offer(new int[]{0, source, -1});
        long total = 0;
        Steps.after("Start from the source", "pq", sorted(pq), "inTree", inTree, "total", total); // @step
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int w = top[0], u = top[1];
            Steps.after("Poll the lightest entry", "u", u, "w", w, "pq", sorted(pq), "inTree", inTree, "total", total); // @step
            if (inTree[u]) {
                Steps.before("Skip it if u is in the tree, else add u", "u", u, "w", w, "pq", sorted(pq), "inTree", inTree, "total", total); // @step
                continue;
            }
            inTree[u] = true;
            total += w;
            Steps.after("Skip it if u is in the tree, else add u", "u", u, "w", w, "pq", sorted(pq), "inTree", inTree, "total", total); // @step
            for (int[] edge : adj.get(u)) {
                int v = edge[0];
                if (!inTree[v]) {
                    pq.offer(new int[]{edge[1], v, u});
                    Steps.after("Offer the edges to outside vertices", "u", u, "w", w, "v", v, "edge[1]", edge[1], "pq", sorted(pq), "inTree", inTree, "total", total); // @step
                }
            }
        }
        Steps.before("Return the total weight", "inTree", inTree, "total", total); // @step
        return total;
    }

    static List<List<int[]>> adjacency(int n, int[][] edges) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
        return adj;
    }
    // @code-end
}

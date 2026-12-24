// Mirror of the graph/kruskal engine (src/app/widgets/graph.js): Kruskal's minimum spanning tree
// with union-find (union by size, path compression). Edges are tried from the lightest; an edge
// whose ends already share a root would close a cycle and is skipped. Arrays.sort is stable for
// objects, so edges of equal weight keep their input order (the JavaScript sort is stable too).
// "taken" is recorded as the list of chosen edges [u, v, w].
// Check: node tools/verify-widgets.mjs --only graph/kruskal
import java.util.*;

class Kruskal {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> kruskal(in.integer("n"), in.intRows("edges")));
    }

    // @code-start
    static long kruskal(int n, int[][] edges) {
        int[][] sorted = edges.clone();
        Arrays.sort(sorted, (a, b) -> Integer.compare(a[2], b[2]));
        int[] parent = new int[n], size = new int[n];
        for (int i = 0; i < n; i++) {
            parent[i] = i;
            size[i] = 1;
        }
        long total = 0;
        List<int[]> taken = new ArrayList<>();
        Steps.after("Sort the edges by weight", "parent", parent, "size", size, "taken", taken, "total", total); // @step
        for (int[] e : sorted) {
            int u = e[0], v = e[1], w = e[2];
            int rootU = find(parent, u), rootV = find(parent, v);
            if (rootU == rootV) {
                Steps.before("Take the edge unless it closes a cycle", "u", u, "v", v, "w", w, "rootU", rootU, "rootV", rootV, "parent", parent, "size", size, "taken", taken, "total", total); // @step
                continue;
            }
            if (size[rootU] < size[rootV]) {
                int t = rootU;
                rootU = rootV;
                rootV = t;
            }
            parent[rootV] = rootU;
            size[rootU] += size[rootV];
            total += w;
            taken.add(e);
            Steps.after("Take the edge unless it closes a cycle", "u", u, "v", v, "w", w, "rootU", rootU, "rootV", rootV, "parent", parent, "size", size, "taken", taken, "total", total); // @step
        }
        Steps.before("Return the total weight", "taken", taken, "total", total); // @step
        return total;
    }

    static int find(int[] parent, int x) {
        if (parent[x] != x) {
            parent[x] = find(parent, parent[x]);
        }
        return parent[x];
    }
    // @code-end
}

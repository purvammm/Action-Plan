import java.util.*;

// Tree DP on a tree given as an edge list: root it with an explicit stack, keep a few numbers per
// vertex (one per state of the vertex that its parent cares about), and fill them children first.
class TreeDpTemplates {
    // order lists every vertex after its parent; parent[root] = -1. No recursion, so a line of 10^5 is fine.
    static int[] rootOrder(int n, int root, List<List<Integer>> adj, int[] parent) {
        Arrays.fill(parent, -1);
        int[] order = new int[n];
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(root);
        seen[root] = true;
        int k = 0;
        while (!stack.isEmpty()) {
            int v = stack.pop();
            order[k++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        return order;
    }

    // Two states (House Robber III on any tree): take[v] = best in v's subtree with v chosen,
    // skip[v] = best with v not chosen. Invariant: when v is reached in reverse order, its children
    // have already pushed their pairs into take[v] and skip[v].
    static long maxIndependentSet(int n, List<List<Integer>> adj, long[] value) {
        int[] parent = new int[n];
        int[] order = rootOrder(n, 0, adj, parent);
        long[] take = value.clone(), skip = new long[n];
        for (int idx = n - 1; idx >= 0; idx--) {                 // children before parents
            int v = order[idx], p = parent[v];
            if (p < 0) continue;
            take[p] += skip[v];                                  // what varies: the combine (+, max, *, mod)
            skip[p] += Math.max(take[v], skip[v]);
        }
        return Math.max(take[0], skip[0]);
    }

    // Three states with costs (Binary Tree Cameras with weights, on any tree):
    // has[v]: guard at v; covered[v]: no guard, a child has one; needs[v]: no guard at v or its children.
    static final long INF = Long.MAX_VALUE / 4;
    static long minGuards(int n, List<List<Integer>> adj, long[] cost) {
        int[] parent = new int[n];
        int[] order = rootOrder(n, 0, adj, parent);
        long[] has = new long[n], covered = new long[n], needs = new long[n];
        for (int idx = n - 1; idx >= 0; idx--) {
            int v = order[idx];
            long h = cost[v], need = 0, cov = 0, extra = INF;
            for (int c : adj.get(v)) {
                if (c == parent[v]) continue;
                h += Math.min(has[c], Math.min(covered[c], needs[c]));
                need = Math.min(INF, need + covered[c]);
                long free = Math.min(has[c], covered[c]);
                cov += free;
                extra = Math.min(extra, has[c] - free);          // force one child to take a guard
            }
            has[v] = h;
            needs[v] = need;
            covered[v] = extra >= INF ? INF : cov + extra;       // a leaf cannot be covered from below
        }
        return Math.min(has[0], covered[0]);
    }

    // Rerooting: the answer for every root in O(n). Pass 1 (children first): subtree sizes and the
    // distances down from each vertex. Pass 2 (parents first): move the root across one edge at a time.
    static long[] sumOfDistances(int n, List<List<Integer>> adj) {
        int[] parent = new int[n];
        int[] order = rootOrder(n, 0, adj, parent);
        long[] size = new long[n], down = new long[n], total = new long[n];
        for (int idx = n - 1; idx >= 0; idx--) {
            int v = order[idx];
            size[v] += 1;
            if (parent[v] >= 0) { size[parent[v]] += size[v]; down[parent[v]] += down[v] + size[v]; }
        }
        total[order[0]] = down[order[0]];
        for (int idx = 1; idx < n; idx++) {
            int c = order[idx], p = parent[c];
            total[c] = total[p] - size[c] + (n - size[c]);       // size[c] vertices get closer, n - size[c] farther
        }
        return total;
    }
}

class Solution {
    public int[] findRedundantConnection(int[][] edges) {
        int n = edges.length;                             // n vertices, labelled 1 to n
        int[] parent = new int[n + 1], size = new int[n + 1];
        for (int v = 1; v <= n; v++) {
            parent[v] = v;
            size[v] = 1;
        }
        // Invariant: before an edge is read, the edges before it form a forest, and two vertices
        // share a root exactly when those edges connect them.
        for (int[] e : edges) {
            int ra = find(parent, e[0]), rb = find(parent, e[1]);
            Trace.row("edge", e.clone(), "root of a", ra, "root of b", rb, "action", ra == rb ? "same root: return it" : "union", "parent", java.util.Arrays.copyOfRange(parent, 1, n + 1)); // @trace
            if (ra == rb) return e;                       // already connected: this edge closes the cycle
            if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
            parent[rb] = ra;                              // union by size: the smaller tree goes under
            size[ra] += size[rb];
        }
        return new int[0];                                // never reached: n edges on n vertices close a cycle
    }

    private int find(int[] parent, int x) {
        if (parent[x] != x) parent[x] = find(parent, parent[x]);   // path compression
        return parent[x];
    }
}

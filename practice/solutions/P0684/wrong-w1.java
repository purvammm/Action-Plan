// Wrong version w1 of P0684: Returning the first removable edge (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] findRedundantConnection(int[][] edges) {
        int n = edges.length;
        for (int skip = 0; skip < n; skip++) {                 // from the front: the first one that works
            int[] parent = new int[n + 1];
            for (int v = 1; v <= n; v++) parent[v] = v;
            int unions = 0;
            for (int i = 0; i < n; i++) {
                if (i == skip) continue;
                int ra = find(parent, edges[i][0]), rb = find(parent, edges[i][1]);
                if (ra != rb) { parent[ra] = rb; unions++; }
            }
            if (unions == n - 1) return edges[skip];         // the other edges connect every vertex
        }
        return new int[0];
    }

    private int find(int[] parent, int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }
}

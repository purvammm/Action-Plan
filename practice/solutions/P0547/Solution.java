class Solution {
    public int findCircleNum(int[][] isConnected) {
        int n = isConnected.length;
        int[] parent = new int[n], size = new int[n];
        for (int i = 0; i < n; i++) {
            parent[i] = i;                                   // every city starts as its own province
            size[i] = 1;
        }
        int provinces = n;
        // Invariant: the parent links form one tree per province found so far; two cities share
        // a root exactly when the pairs read so far connect them; provinces = the number of roots.
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {                // symmetric: the upper half is enough
                if (isConnected[i][j] == 0) continue;
                boolean merged = union(parent, size, i, j);
                if (merged) provinces--;                     // only a join of two roots is a merge
                Trace.row("pair", i + "-" + j, "merged", merged, "parent", parent.clone(), "size", size.clone(), "provinces", provinces); // @trace
            }
        }
        return provinces;
    }

    // Returns the root of x's tree and points every city on the way straight at it.
    private int find(int[] parent, int x) {
        if (parent[x] != x) parent[x] = find(parent, parent[x]);   // path compression
        return parent[x];
    }

    private boolean union(int[] parent, int[] size, int a, int b) {
        int ra = find(parent, a), rb = find(parent, b);
        if (ra == rb) return false;                          // already one province
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;                                     // union by size: the smaller tree goes under
        size[ra] += size[rb];
        return true;
    }
}

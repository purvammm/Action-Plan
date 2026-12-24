// Wrong version w1 of P0778: Joining neighbours that are still dry (generated from the reference by tools/run-java.mjs)
class Solution {
    private static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    private int[] parent, size;

    public int swimInWater(int[][] grid) {
        int n = grid.length, cells = n * n;
        parent = new int[cells];
        size = new int[cells];
        int[] cellAt = new int[cells];                     // cellAt[t] = the cell whose elevation is t
        for (int i = 0; i < cells; i++) {
            parent[i] = i;
            size[i] = 1;
            cellAt[grid[i / n][i % n]] = i;
        }
        boolean[] wet = new boolean[cells];
        // Invariant: after time t, wet marks exactly the cells with elevation <= t, and two wet
        // cells have the same root exactly when a path of wet cells joins them.
        for (int t = 0; t < cells; t++) {
            int cell = cellAt[t], r = cell / n, c = cell % n;
            wet[cell] = true;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < n && nc >= 0 && nc < n) union(cell, nr * n + nc);                     // dry neighbours too
            }
            if (find(0) == find(cells - 1)) return t;      // the two corners are joined at time t
        }
        return cells - 1;                                  // not reached: at time n*n - 1 every cell is wet
    }

    private int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                 // path halving
            x = parent[x];
        }
        return x;
    }

    private void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
    }
}

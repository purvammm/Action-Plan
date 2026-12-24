class Brute {
    // A shortest walk, cut at the first visit of each node, is a sequence of shortest paths between
    // consecutive first visits. So the answer is the best order of the nodes, with Floyd–Warshall
    // distances between neighbours in the order. n! orders: small graphs only.
    public int shortestPathLength(int[][] graph) {
        int n = graph.length;
        int[][] d = new int[n][n];
        for (int[] row : d) Arrays.fill(row, 1 << 20);
        for (int v = 0; v < n; v++) {
            d[v][v] = 0;
            for (int u : graph[v]) d[v][u] = 1;
        }
        for (int k = 0; k < n; k++)
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
        int[] order = new int[n];
        for (int i = 0; i < n; i++) order[i] = i;
        int best = Integer.MAX_VALUE;
        do {
            int length = 0;
            for (int i = 0; i + 1 < n; i++) length += d[order[i]][order[i + 1]];
            best = Math.min(best, length);
        } while (nextPermutation(order));
        return best;
    }

    private static boolean nextPermutation(int[] a) {
        int i = a.length - 2;
        while (i >= 0 && a[i] >= a[i + 1]) i--;
        if (i < 0) return false;
        int j = a.length - 1;
        while (a[j] <= a[i]) j--;
        int t = a[i]; a[i] = a[j]; a[j] = t;
        for (int l = i + 1, r = a.length - 1; l < r; l++, r--) { t = a[l]; a[l] = a[r]; a[r] = t; }
        return true;
    }
}

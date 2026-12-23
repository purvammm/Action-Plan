class Gen {
    // 2000 courses and 5000 prerequisites that respect a hidden random order (so an order exists).
    static Object[] perfInput0(Random rnd) {
        int n = 2000, m = 5000;
        int[] rank = new int[n];
        for (int i = 0; i < n; i++) rank[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = rank[i]; rank[i] = rank[j]; rank[j] = t; }
        int[][] pre = new int[m][];
        for (int k = 0; k < m; k++) {
            int x = rnd.nextInt(n), y = rnd.nextInt(n);
            while (y == x) y = rnd.nextInt(n);
            int a = Math.max(x, y), b = Math.min(x, y);       // course rank[b] comes before rank[a]
            pre[k] = new int[]{rank[a], rank[b]};
        }
        return new Object[]{n, pre};
    }
}

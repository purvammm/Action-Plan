class Gen {
    // The complete graph on 100 nodes (the maximum): 4950 edges, 9900 neighbour entries.
    static Object[] perfInput0(Random rnd) {
        int n = 100;
        int[][] adj = new int[n][];
        for (int i = 0; i < n; i++) {
            adj[i] = new int[n - 1];
            int k = 0;
            for (int j = 0; j < n; j++) if (j != i) adj[i][k++] = j + 1;
        }
        return new Object[]{adj};
    }

    // A path 1 - 2 - ... - 100: a recursive copy goes 100 calls deep.
    static Object[] perfInput1(Random rnd) {
        int n = 100;
        int[][] adj = new int[n][];
        for (int i = 0; i < n; i++) {
            if (i == 0) adj[i] = new int[]{2};
            else if (i == n - 1) adj[i] = new int[]{n - 1};
            else adj[i] = new int[]{i, i + 2};
        }
        return new Object[]{adj};
    }

    // 100 nodes: a random spanning tree plus random extra edges, neighbour lists in random order.
    static Object[] perfInput2(Random rnd) {
        int n = 100;
        boolean[][] edge = new boolean[n][n];
        for (int v = 1; v < n; v++) { int u = rnd.nextInt(v); edge[u][v] = edge[v][u] = true; }
        for (int k = 0; k < 600; k++) { int u = rnd.nextInt(n), v = rnd.nextInt(n); if (u != v) edge[u][v] = edge[v][u] = true; }
        int[][] adj = new int[n][];
        for (int i = 0; i < n; i++) {
            List<Integer> row = new ArrayList<>();
            for (int j = 0; j < n; j++) if (edge[i][j]) row.add(j + 1);
            Collections.shuffle(row, rnd);
            adj[i] = row.stream().mapToInt(Integer::intValue).toArray();
        }
        return new Object[]{adj};
    }
}

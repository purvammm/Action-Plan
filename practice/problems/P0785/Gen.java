class Gen {
    static int[][] fromEdges(int n, boolean[][] edge) {
        int[][] graph = new int[n][];
        for (int u = 0; u < n; u++) {
            List<Integer> row = new ArrayList<>();
            for (int v = 0; v < n; v++) if (edge[u][v]) row.add(v);
            graph[u] = row.stream().mapToInt(Integer::intValue).toArray();
        }
        return graph;
    }

    // 100 vertices: every even vertex joined to every odd one (2500 edges), so the answer is true.
    static Object[] perfInput0(Random rnd) {
        int n = 100;
        boolean[][] edge = new boolean[n][n];
        for (int u = 0; u < n; u++) for (int v = 0; v < n; v++) if ((u + v) % 2 == 1) edge[u][v] = true;
        return new Object[]{fromEdges(n, edge)};
    }

    // 100 vertices, every pair joined (4950 edges): a triangle at once, so the answer is false.
    static Object[] perfInput1(Random rnd) {
        int n = 100;
        boolean[][] edge = new boolean[n][n];
        for (int u = 0; u < n; u++) for (int v = 0; v < n; v++) if (u != v) edge[u][v] = true;
        return new Object[]{fromEdges(n, edge)};
    }

    // 100 vertices in many pieces: 48 separate edges, one isolated vertex, and a triangle on the
    // last three vertices, so only the last search finds the odd cycle.
    static Object[] perfInput2(Random rnd) {
        int n = 100;
        boolean[][] edge = new boolean[n][n];
        for (int u = 0; u + 1 < 96; u += 2) edge[u][u + 1] = edge[u + 1][u] = true;
        edge[97][98] = edge[98][97] = edge[98][99] = edge[99][98] = edge[97][99] = edge[99][97] = true;
        return new Object[]{fromEdges(n, edge)};
    }

    // Small graphs for the stress test: 1 to 9 vertices, symmetric, often in several pieces.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(9);
        int density = rnd.nextInt(60);
        boolean[][] edge = new boolean[n][n];
        for (int u = 0; u < n; u++) for (int v = u + 1; v < n; v++) if (rnd.nextInt(100) < density) edge[u][v] = edge[v][u] = true;
        return new Object[]{fromEdges(n, edge)};
    }
}

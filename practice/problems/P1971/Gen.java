class Gen {
    // Shuffles the edge list and flips each edge with probability 1/2, so the input order says
    // nothing about the structure.
    static int[][] scramble(int[][] edges, Random rnd) {
        for (int i = edges.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = edges[i]; edges[i] = edges[j]; edges[j] = t; }
        for (int[] e : edges) if (rnd.nextBoolean()) { int t = e[0]; e[0] = e[1]; e[1] = t; }
        return edges;
    }

    // The path 0 - 1 - ... - (n - 1) with n = 2 * 10^5, from one end to the other: every vertex
    // is visited before the destination is found.
    static Object[] perfInput0(Random rnd) {
        int n = 200_000;
        int[][] edges = new int[n - 1][];
        for (int i = 0; i + 1 < n; i++) edges[i] = new int[]{i, i + 1};
        return new Object[]{n, scramble(edges, rnd), 0, n - 1};
    }

    // 2 * 10^5 vertices and 2 * 10^5 distinct random edges; random source and destination.
    static Object[] perfInput1(Random rnd) {
        int n = 200_000, m = 200_000;
        Set<Long> used = new HashSet<>();
        int[][] edges = new int[m][];
        int k = 0;
        while (k < m) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b || !used.add((long) Math.min(a, b) * n + Math.max(a, b))) continue;
            edges[k++] = new int[]{a, b};
        }
        return new Object[]{n, edges, rnd.nextInt(n), rnd.nextInt(n)};
    }

    // Two separate paths of 10^5 vertices each; source and destination at the far ends of
    // different paths, so the search covers a whole path and answers false.
    static Object[] perfInput2(Random rnd) {
        int n = 200_000, half = n / 2;
        int[][] edges = new int[n - 2][];
        int k = 0;
        for (int i = 0; i + 1 < half; i++) edges[k++] = new int[]{i, i + 1};
        for (int i = half; i + 1 < n; i++) edges[k++] = new int[]{i, i + 1};
        return new Object[]{n, scramble(edges, rnd), half - 1, n - 1};
    }

    // Small graphs for the stress test: 1 to 8 vertices, distinct edges without self-loops,
    // sometimes source = destination.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 20));
        List<int[]> edges = new ArrayList<>();
        boolean[][] used = new boolean[n][n];
        int tries = rnd.nextInt(n * 2 + 1);
        for (int k = 0; k < tries; k++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b || used[a][b]) continue;
            used[a][b] = used[b][a] = true;
            edges.add(new int[]{a, b});
        }
        int source = rnd.nextInt(n), destination = rnd.nextInt(5) == 0 ? source : rnd.nextInt(n);
        return new Object[]{n, edges.toArray(new int[0][]), source, destination};
    }
}

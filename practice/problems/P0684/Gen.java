class Gen {
    // A random tree on n vertices (each vertex joins a random earlier one), with the labels
    // shuffled, plus one extra edge between two vertices that are not yet joined directly.
    // Edges are written [smaller, larger] and the list is shuffled.
    static int[][] treePlusOne(Random rnd, int n) {
        int[] label = new int[n + 1];
        List<Integer> perm = new ArrayList<>();
        for (int v = 1; v <= n; v++) perm.add(v);
        Collections.shuffle(perm, rnd);
        for (int v = 1; v <= n; v++) label[v] = perm.get(v - 1);
        Set<Long> used = new HashSet<>();
        List<int[]> edges = new ArrayList<>();
        for (int v = 2; v <= n; v++) add(edges, used, label[v], label[1 + rnd.nextInt(v - 1)], n);
        while (true) {
            int a = 1 + rnd.nextInt(n), b = 1 + rnd.nextInt(n);
            if (a == b || used.contains(key(a, b, n))) continue;
            add(edges, used, a, b, n);
            break;
        }
        Collections.shuffle(edges, rnd);
        return edges.toArray(new int[0][]);
    }

    static void add(List<int[]> edges, Set<Long> used, int a, int b, int n) {
        edges.add(new int[]{Math.min(a, b), Math.max(a, b)});
        used.add(key(a, b, n));
    }

    static long key(int a, int b, int n) { return (long) Math.min(a, b) * (n + 1) + Math.max(a, b); }

    // n = 1000: the path 1 - 2 - ... - 1000 in order, then [1, 1000], which closes a cycle
    // through every vertex: every edge is removable, and the answer is the last one.
    static Object[] perfInput0(Random rnd) {
        int n = 1000;
        int[][] edges = new int[n][];
        for (int v = 1; v < n; v++) edges[v - 1] = new int[]{v, v + 1};
        edges[n - 1] = new int[]{1, n};
        return new Object[]{edges};
    }

    // n = 1000, a random tree plus one random extra edge, shuffled.
    static Object[] perfInput1(Random rnd) { return new Object[]{treePlusOne(rnd, 1000)}; }

    // n = 1000: a star around vertex 1 plus the edge [999, 1000], placed first in the list.
    static Object[] perfInput2(Random rnd) {
        int n = 1000;
        int[][] edges = new int[n][];
        edges[0] = new int[]{n - 1, n};
        for (int v = 2; v <= n; v++) edges[v - 1] = new int[]{1, v};
        return new Object[]{edges};
    }

    // Small inputs for the stress test: 3 to 9 vertices.
    static Object[] stressInput(Random rnd, int t) { return new Object[]{treePlusOne(rnd, 3 + rnd.nextInt(7))}; }
}

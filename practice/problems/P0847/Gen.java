class Gen {
    // A connected graph on n nodes: a random tree (node i joins a random earlier node), plus extra
    // random edges, with the labels shuffled. Returned as LeetCode's adjacency lists.
    static int[][] genGraph(Random rnd, int n, int extra, boolean path, boolean star) {
        int[] label = new int[n];
        for (int i = 0; i < n; i++) label[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = label[i]; label[i] = label[j]; label[j] = t; }
        List<Set<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new TreeSet<>());
        for (int i = 1; i < n; i++) {
            int p = path ? i - 1 : star ? 0 : rnd.nextInt(i);
            adj.get(label[i]).add(label[p]);
            adj.get(label[p]).add(label[i]);
        }
        for (int e = 0; e < extra; e++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a != b) { adj.get(a).add(b); adj.get(b).add(a); }
        }
        int[][] graph = new int[n][];
        for (int i = 0; i < n; i++) graph[i] = adj.get(i).stream().mapToInt(Integer::intValue).toArray();
        return graph;
    }

    // The largest graph: 12 nodes, a random tree plus three extra edges.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genGraph(rnd, 12, 3, false, false)};
    }

    // A star of 12 nodes: every leaf needs a return trip to the centre, 20 edges in all.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genGraph(rnd, 12, 0, false, true)};
    }

    // A path of 12 nodes with shuffled labels: 11 edges, from one end to the other.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{genGraph(rnd, 12, 0, true, false)};
    }

    // Small graphs for the stress test: 1 to 7 nodes, a random tree plus up to three extra edges.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(7);
        return new Object[]{genGraph(rnd, n, rnd.nextInt(4), false, false)};
    }
}

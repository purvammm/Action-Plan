class Gen {
    // n = 10^5 servers in a line: all 99 999 connections are critical, and the DFS is 10^5 deep.
    // Connections are shuffled and each is written with its two ends in random order.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] label = shuffled(n, rnd);
        List<List<Integer>> edges = new ArrayList<>();
        for (int i = 0; i + 1 < n; i++) edges.add(pair(label[i], label[i + 1], rnd));
        Collections.shuffle(edges, rnd);
        return new Object[]{n, edges};
    }

    // n = 6 * 10^4 servers, 10^5 connections: a random tree plus 40 001 random extra connections
    // (no repeats), so some connections are critical and many are not.
    static Object[] perfInput1(Random rnd) {
        int n = 60_000, m = 100_000;
        Set<Long> used = new HashSet<>();
        List<List<Integer>> edges = new ArrayList<>();
        for (int v = 1; v < n; v++) {
            int p = rnd.nextInt(v);
            used.add(key(p, v));
            edges.add(pair(p, v, rnd));
        }
        while (edges.size() < m) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b || !used.add(key(Math.min(a, b), Math.max(a, b)))) continue;
            edges.add(pair(a, b, rnd));
        }
        Collections.shuffle(edges, rnd);
        return new Object[]{n, edges};
    }

    // n = 10^5 servers in one ring: no connection is critical, and the DFS is 10^5 deep.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] label = shuffled(n, rnd);
        List<List<Integer>> edges = new ArrayList<>();
        for (int i = 0; i < n; i++) edges.add(pair(label[i], label[(i + 1) % n], rnd));
        Collections.shuffle(edges, rnd);
        return new Object[]{n, edges};
    }

    // Small connected networks for the stress test: a random tree plus a few extra connections.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(Math.min(7, 1 + t / 40));
        Set<Long> used = new HashSet<>();
        List<List<Integer>> edges = new ArrayList<>();
        for (int v = 1; v < n; v++) {
            int p = rnd.nextInt(v);
            used.add(key(p, v));
            edges.add(pair(p, v, rnd));
        }
        int extra = rnd.nextInt(n);
        for (int k = 0; k < extra; k++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b || !used.add(key(Math.min(a, b), Math.max(a, b)))) continue;
            edges.add(pair(a, b, rnd));
        }
        Collections.shuffle(edges, rnd);
        return new Object[]{n, edges};
    }

    static int[] shuffled(int n, Random rnd) {
        int[] label = new int[n];
        for (int i = 0; i < n; i++) label[i] = i;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1), t = label[i]; label[i] = label[j]; label[j] = t; }
        return label;
    }

    static List<Integer> pair(int a, int b, Random rnd) {
        return rnd.nextBoolean() ? new ArrayList<>(List.of(a, b)) : new ArrayList<>(List.of(b, a));
    }

    static long key(int a, int b) { return (long) a * 1_000_003L + b; }
}

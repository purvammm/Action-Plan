class Gen {
    // 100 nodes and 6000 distinct random links with delays 0..100, starting at node 1.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{links(100, 6000, rnd, -1), 100, 1};
    }

    // All 4950 links i -> j with i < j. Long jumps are cheap and short hops are dear, so most
    // nodes receive several better tentative times before they are settled.
    static Object[] perfInput1(Random rnd) {
        int n = 100;
        List<int[]> list = new ArrayList<>();
        for (int i = 1; i <= n && list.size() < 6000; i++)
            for (int j = i + 1; j <= n && list.size() < 6000; j++)
                list.add(new int[]{i, j, Math.max(0, 100 - 2 * (j - i)) + (j - i == 1 ? 0 : rnd.nextInt(3))});
        Collections.shuffle(list, rnd);
        return new Object[]{list.toArray(new int[0][]), n, 1};
    }

    // 6000 random links, none of them into node 100: the answer is -1.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{links(100, 6000, rnd, 100), 100, 1};
    }

    // m distinct links u -> v (u != v) with delays 0..100; no link enters node `avoid`.
    static int[][] links(int n, int m, Random rnd, int avoid) {
        Set<Integer> used = new HashSet<>();
        int[][] out = new int[m][];
        int k = 0;
        while (k < m) {
            int u = 1 + rnd.nextInt(n), v = 1 + rnd.nextInt(n);
            if (u == v || v == avoid || !used.add(u * 1000 + v)) continue;
            out[k++] = new int[]{u, v, rnd.nextInt(101)};
        }
        return out;
    }

    // Small inputs for the stress test: 2 to 6 nodes, distinct links with delays 0..9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(5);
        int m = 1 + rnd.nextInt(n * (n - 1));
        Set<Integer> used = new HashSet<>();
        List<int[]> list = new ArrayList<>();
        for (int tries = 0; tries < 4 * m && list.size() < m; tries++) {
            int u = 1 + rnd.nextInt(n), v = 1 + rnd.nextInt(n);
            if (u == v || !used.add(u * 10 + v)) continue;
            list.add(new int[]{u, v, rnd.nextInt(10)});
        }
        if (list.isEmpty()) list.add(new int[]{1, 2, rnd.nextInt(10)});
        return new Object[]{list.toArray(new int[0][]), n, 1 + rnd.nextInt(n)};
    }
}

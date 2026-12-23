class Hooks {
    // Any valid order is accepted. expected is the reference answer (null for performance
    // tests): an empty array means "no order exists", which the checker also verifies.
    static boolean check(Object[] args, Object actual, Object expected) throws Exception {
        int n = asInt(args[0]);
        int[][] pre = ints2(args[1]);
        int[] got = (int[]) actual;
        boolean possible = expected == null ? hasOrder(n, pre) : !((java.util.List<?>) expected).isEmpty();
        if (!possible) return got.length == 0;
        if (got.length != n) return false;
        int[] at = new int[n];
        java.util.Arrays.fill(at, -1);
        for (int i = 0; i < n; i++) { if (got[i] < 0 || got[i] >= n || at[got[i]] != -1) return false; at[got[i]] = i; }
        for (int[] p : pre) if (at[p[1]] > at[p[0]]) return false;
        return true;
    }

    static boolean hasOrder(int n, int[][] pre) {
        int[] indeg = new int[n];
        java.util.List<java.util.List<Integer>> g = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new java.util.ArrayList<>());
        for (int[] p : pre) { g.get(p[1]).add(p[0]); indeg[p[0]]++; }
        java.util.ArrayDeque<Integer> q = new java.util.ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) q.add(i);
        int seen = 0;
        while (!q.isEmpty()) { int u = q.poll(); seen++; for (int v : g.get(u)) if (--indeg[v] == 0) q.add(v); }
        return seen == n;
    }
}

class Gen {
    // 500 nodes (the maximum), the whole list reversed.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{values(rnd, 500), 1, 500};
    }

    // 500 nodes, everything except the two ends reversed.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{values(rnd, 500), 2, 499};
    }

    static List<Integer> values(Random rnd, int n) {
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < n; i++) vals.add(rnd.nextInt(1001) - 500);
        return vals;
    }

    // Small lists with 1 <= left <= right <= n.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(8);
        int left = 1 + rnd.nextInt(n);
        int right = left + rnd.nextInt(n - left + 1);
        List<Integer> vals = new ArrayList<>();
        for (int i = 0; i < n; i++) vals.add(i + 1);     // distinct values show every misplaced node
        return new Object[]{vals, left, right};
    }
}

class Brute {
    // Every triangulation of a convex polygon can be built by cutting off ears one at a time (an ear
    // is a vertex with its two current neighbours), so trying every ear at every step reaches every
    // triangulation, many of them more than once. About n!/6 orders: small polygons only.
    public int minScoreTriangulation(int[] values) {
        List<Integer> polygon = new ArrayList<>();
        for (int v : values) polygon.add(v);
        return cut(polygon);
    }

    private int cut(List<Integer> p) {
        int m = p.size();
        if (m == 3) return p.get(0) * p.get(1) * p.get(2);
        int best = Integer.MAX_VALUE;
        for (int k = 0; k < m; k++) {
            int ear = p.get((k + m - 1) % m) * p.get(k) * p.get((k + 1) % m);
            List<Integer> rest = new ArrayList<>(p);
            rest.remove(k);                                   // remove(int index), not remove(Object)
            best = Math.min(best, ear + cut(rest));
        }
        return best;
    }
}

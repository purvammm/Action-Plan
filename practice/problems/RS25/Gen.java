class Gen {
    // A pool of distinct station codes of two to four upper-case letters.
    static String[] genPool(Random rnd, int size) {
        Set<String> pool = new LinkedHashSet<>();
        while (pool.size() < size) {
            StringBuilder code = new StringBuilder();
            for (int len = 2 + rnd.nextInt(3); len > 0; len--) code.append((char) ('A' + rnd.nextInt(26)));
            pool.add(code.toString());
        }
        return pool.toArray(new String[0]);
    }

    static String[] genStops(Random rnd, String[] pool, int n) {
        String[] stops = new String[n];
        for (int i = 0; i < n; i++) stops[i] = new String(pool[rnd.nextInt(pool.length)]);   // fresh objects, as when parsed
        return stops;
    }

    // The largest input: two lists of 2000 stops drawn from 30 codes.
    static Object[] perfInput0(Random rnd) {
        String[] pool = genPool(rnd, 30);
        return new Object[]{genStops(rnd, pool, 2000), genStops(rnd, pool, 2000)};
    }

    // The same 2000 stops in both lists: nothing to change.
    static Object[] perfInput1(Random rnd) {
        String[] stops = genStops(rnd, genPool(rnd, 200), 2000);
        String[] copy = new String[stops.length];
        for (int i = 0; i < stops.length; i++) copy[i] = new String(stops[i]);
        return new Object[]{stops, copy};
    }

    // Two lists of 2000 stops with no code in common: every stop is deleted or inserted (4000).
    static Object[] perfInput2(Random rnd) {
        String[] pool = genPool(rnd, 60);
        String[] first = Arrays.copyOfRange(pool, 0, 30), second = Arrays.copyOfRange(pool, 30, 60);
        return new Object[]{genStops(rnd, first, 2000), genStops(rnd, second, 2000)};
    }

    // Small inputs for the stress test: 1 to 8 stops each, from 4 codes.
    static Object[] stressInput(Random rnd, int t) {
        String[] pool = {"NDLS", "AGC", "GWL", "BPL"};
        return new Object[]{genStops(rnd, pool, 1 + rnd.nextInt(8)), genStops(rnd, pool, 1 + rnd.nextInt(8))};
    }
}

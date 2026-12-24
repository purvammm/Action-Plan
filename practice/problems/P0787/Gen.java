class Gen {
    // 100 cities and a flight from every city to every higher-numbered one (4950 flights, the
    // most allowed), random prices, k = 99, from city 0 to city 99: 2^98 different routes.
    static Object[] perfInput0(Random rnd) {
        int n = 100;
        List<int[]> flights = new ArrayList<>();
        for (int a = 0; a < n; a++) for (int b = a + 1; b < n; b++) flights.add(new int[]{a, b, 1 + rnd.nextInt(10_000)});
        Collections.shuffle(flights, rnd);
        return new Object[]{n, flights.toArray(new int[0][]), 0, n - 1, n - 1};
    }

    // 100 cities, 4950 flights in random directions between random pairs, k = 50.
    static Object[] perfInput1(Random rnd) {
        int n = 100;
        List<int[]> flights = new ArrayList<>();
        for (int a = 0; a < n; a++) for (int b = a + 1; b < n; b++) {
            if (rnd.nextBoolean()) flights.add(new int[]{a, b, 1 + rnd.nextInt(10_000)});
            else flights.add(new int[]{b, a, 1 + rnd.nextInt(10_000)});
        }
        Collections.shuffle(flights, rnd);
        return new Object[]{n, flights.toArray(new int[0][]), rnd.nextInt(50), 50 + rnd.nextInt(50), 50};
    }

    // A chain 0 -> 1 -> ... -> 99 of cheap flights plus expensive direct flights from city 0 to
    // every city, with k = 98: the cheapest route to city 99 uses all 99 flights of the chain.
    static Object[] perfInput2(Random rnd) {
        int n = 100;
        List<int[]> flights = new ArrayList<>();
        for (int a = 0; a + 1 < n; a++) flights.add(new int[]{a, a + 1, 1 + rnd.nextInt(10)});
        for (int b = 2; b < n; b++) flights.add(new int[]{0, b, 10_000});
        Collections.shuffle(flights, rnd);
        return new Object[]{n, flights.toArray(new int[0][]), 0, n - 1, n - 2};
    }

    // Small inputs for the stress test: 2 to 7 cities, distinct flights, prices 1 to 20. Most
    // trials are dense with a small k, where cheap routes with too many flights compete with
    // dearer routes that have fewer.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(6);
        boolean dense = rnd.nextInt(4) > 0;
        boolean[][] used = new boolean[n][n];
        List<int[]> flights = new ArrayList<>();
        int tries = dense ? n * n : rnd.nextInt(n * n);
        for (int i = 0; i < tries; i++) {
            int a = rnd.nextInt(n), b = rnd.nextInt(n);
            if (a == b || used[a][b]) continue;
            used[a][b] = true;
            flights.add(new int[]{a, b, 1 + rnd.nextInt(20)});
        }
        int src = rnd.nextInt(n), dst = rnd.nextInt(n);
        while (dst == src) dst = rnd.nextInt(n);
        int k = dense ? rnd.nextInt(Math.min(3, n)) : rnd.nextInt(n);
        return new Object[]{n, flights.toArray(new int[0][]), src, dst, k};
    }
}

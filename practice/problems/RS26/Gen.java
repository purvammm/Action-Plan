class Gen {
    static int[] genDemand(Random rnd, int n, int max) {
        int[] demand = new int[n];
        for (int i = 0; i < n; i++) demand[i] = rnd.nextInt(max + 1);
        return demand;
    }

    // The largest line: 300 stations, at most 150 stops, gaps of up to 300 stations.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genDemand(rnd, 300, 1_000_000), 150, 300};
    }

    // 300 stations, a stop at every station allowed, gaps of at most 7.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genDemand(rnd, 300, 1_000_000), 300, 7};
    }

    // 300 stations, gaps of at most 3 and only 100 stops: covering 299 stations needs 101 stops,
    // so no plan exists and the answer is -1.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{genDemand(rnd, 300, 1_000_000), 100, 3};
    }

    // Small inputs for the stress test: 1 to 11 stations, demand 0 to 9, any m and d.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(11);
        return new Object[]{genDemand(rnd, n, 9), 1 + rnd.nextInt(n), 1 + rnd.nextInt(n)};
    }
}

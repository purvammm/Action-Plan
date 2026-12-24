class Gen {
    // 30 candidates (the most allowed), 11 to 40 in random order, and target 40: 19 combinations.
    static Object[] perfInput0(Random rnd) {
        List<Integer> list = new ArrayList<>();
        for (int v = 11; v <= 40; v++) list.add(v);
        Collections.shuffle(list, rnd);
        int[] c = new int[30];
        for (int i = 0; i < 30; i++) c[i] = list.get(i);
        return new Object[]{c, 40};
    }

    // 30 candidates, 2 to 31 in random order, and target 20: 137 combinations (under the limit of
    // 150), and the search visits all 627 multisets of candidates whose sum is at most 20.
    static Object[] perfInput1(Random rnd) {
        List<Integer> list = new ArrayList<>();
        for (int v = 2; v <= 31; v++) list.add(v);
        Collections.shuffle(list, rnd);
        int[] c = new int[30];
        for (int i = 0; i < 30; i++) c[i] = list.get(i);
        return new Object[]{c, 20};
    }

    // Small inputs for the stress test: 1 to 5 distinct candidates from [2, 12] and a target from
    // 1 to 20 (any target up to 20 has fewer than 150 combinations).
    static Object[] stressInput(Random rnd, int t) {
        List<Integer> pool = new ArrayList<>();
        for (int v = 2; v <= 12; v++) pool.add(v);
        Collections.shuffle(pool, rnd);
        int n = 1 + rnd.nextInt(5);
        int[] c = new int[n];
        for (int i = 0; i < n; i++) c[i] = pool.get(i);
        return new Object[]{c, 1 + rnd.nextInt(20)};
    }
}

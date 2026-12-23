class Gen {
    // track(...) is defined in Hooks.java (both files are inlined into the harness), so the
    // performance tests also check that the original nodes are reused with their own codes.

    // 2 * 10^5 coaches alternating non-AC and AC: an approach that walks from the front to the end
    // of the AC group for every AC coach does about (n/2)^2 / 2 = 5 * 10^9 steps.
    static Object[] perfInput0(Random rnd) {
        int n = 200_000;
        int[] codes = new int[n];
        for (int i = 0; i < n; i++) codes[i] = (1 + rnd.nextInt(1_000_000_000)) * (i % 2 == 0 ? -1 : 1);
        return new Object[]{ track(codes) };
    }

    // 2 * 10^5 coaches with random codes in [-10^9, 10^9] other than 0.
    static Object[] perfInput1(Random rnd) {
        int n = 200_000;
        int[] codes = new int[n];
        for (int i = 0; i < n; i++) codes[i] = (1 + rnd.nextInt(1_000_000_000)) * (rnd.nextBoolean() ? 1 : -1);
        return new Object[]{ track(codes) };
    }

    // Small trains for the stress test: up to 8 coaches with codes in [-3, 3] other than 0.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(9, 2 + t / 30));
        List<Integer> codes = new ArrayList<>();
        for (int i = 0; i < n; i++) codes.add((1 + rnd.nextInt(3)) * (rnd.nextBoolean() ? 1 : -1));
        return new Object[]{ codes };
    }
}

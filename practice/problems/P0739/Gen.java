class Gen {
    // n = 10^5 (the maximum) random temperatures in [30, 100].
    static Object[] perfInput0(Random rnd) {
        int[] t = new int[100_000];
        for (int i = 0; i < t.length; i++) t[i] = 30 + rnd.nextInt(71);
        return new Object[]{ t };
    }

    // n = 10^5: a cold spell of 99 999 days at 30, then one day at 100. Every day waits until the
    // end, so walking forward from each day costs about n^2 / 2 = 5 * 10^9 steps.
    static Object[] perfInput1(Random rnd) {
        int[] t = new int[100_000];
        Arrays.fill(t, 30);
        t[t.length - 1] = 100;
        return new Object[]{ t };
    }

    // Small inputs for the stress test: up to 8 days in a narrow range, so equal days are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] temps = new int[n];
        for (int i = 0; i < n; i++) temps[i] = 30 + rnd.nextInt(4);
        return new Object[]{ temps };
    }
}

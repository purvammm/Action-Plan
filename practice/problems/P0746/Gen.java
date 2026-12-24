class Gen {
    // The longest staircase, n = 1000, random costs from 0 to 999.
    static Object[] perfInput0(Random rnd) {
        int[] cost = new int[1000];
        for (int i = 0; i < cost.length; i++) cost[i] = rnd.nextInt(1000);
        return new Object[]{cost};
    }

    // n = 1000 with the costs 0 and 999 alternating: the best route skips every 999.
    static Object[] perfInput1(Random rnd) {
        int[] cost = new int[1000];
        for (int i = 0; i < cost.length; i++) cost[i] = i % 2 == 0 ? 0 : 999;
        return new Object[]{cost};
    }

    // Small inputs for the stress test: 2 to 12 steps, costs from 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(Math.min(11, 1 + t / 30));
        int[] cost = new int[n];
        for (int i = 0; i < n; i++) cost[i] = rnd.nextInt(10);
        return new Object[]{cost};
    }
}

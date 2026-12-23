class Gen {
    // n = 5 * 10^4 weights in [1, 500] and any number of days from 1 to n.
    static Object[] perfInput0(Random rnd) {
        int n = 50_000;
        int[] weights = new int[n];
        for (int i = 0; i < n; i++) weights[i] = 1 + rnd.nextInt(500);
        return new Object[]{weights, 1 + rnd.nextInt(n)};
    }

    // n = 5 * 10^4 packages of 500 and one day: the answer is the total, 2.5 * 10^7.
    static Object[] perfInput1(Random rnd) {
        int[] weights = new int[50_000];
        Arrays.fill(weights, 500);
        return new Object[]{weights, 1};
    }

    // Small inputs: up to 8 packages of 1 to 10, and 1 to n days.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] weights = new int[n];
        for (int i = 0; i < n; i++) weights[i] = 1 + rnd.nextInt(10);
        return new Object[]{weights, 1 + rnd.nextInt(n)};
    }
}

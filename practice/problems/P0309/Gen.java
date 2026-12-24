class Gen {
    // The longest input, n = 5000, random prices from 0 to 1000.
    static Object[] perfInput0(Random rnd) {
        int[] prices = new int[5000];
        for (int i = 0; i < prices.length; i++) prices[i] = rnd.nextInt(1001);
        return new Object[]{prices};
    }

    // n = 5000 prices that swing 0, 1000, 500, 0, 1000, 500, ...: the cooldown decides which swings to take.
    static Object[] perfInput1(Random rnd) {
        int[] prices = new int[5000];
        int[] pattern = {0, 1000, 500};
        for (int i = 0; i < prices.length; i++) prices[i] = pattern[i % 3];
        return new Object[]{prices};
    }

    // Small inputs for the stress test: 1 to 10 days, prices from 0 to 9.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 30));
        int[] prices = new int[n];
        for (int i = 0; i < n; i++) prices[i] = rnd.nextInt(10);
        return new Object[]{prices};
    }
}

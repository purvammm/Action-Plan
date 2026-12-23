class Gen {
    // n = 10^4 piles of 1 to 10^9 bananas and h anywhere in [n, 10^9].
    static Object[] perfInput0(Random rnd) {
        int n = 10_000;
        int[] piles = new int[n];
        for (int i = 0; i < n; i++) piles[i] = 1 + rnd.nextInt(1_000_000_000);
        return new Object[]{piles, n + rnd.nextInt(1_000_000_000 - n + 1)};
    }

    // n = 10^4 piles of 10^9 and h = n: one hour per pile, so the answer is 10^9.
    static Object[] perfInput1(Random rnd) {
        int[] piles = new int[10_000];
        Arrays.fill(piles, 1_000_000_000);
        return new Object[]{piles, 10_000};
    }

    // Small inputs: up to 6 piles of 1 to 20 bananas, and h from n to n + 30.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 30));
        int[] piles = new int[n];
        for (int i = 0; i < n; i++) piles[i] = 1 + rnd.nextInt(20);
        return new Object[]{piles, n + rnd.nextInt(31)};
    }
}

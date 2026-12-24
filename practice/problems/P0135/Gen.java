class Gen {
    // n = 2 * 10^4 random ratings from 0 to 2 * 10^4.
    static Object[] perfInput0(Random rnd) {
        int[] r = new int[20_000];
        for (int i = 0; i < r.length; i++) r[i] = rnd.nextInt(20_001);
        return new Object[]{r};
    }

    // n = 2 * 10^4: a rise to a peak in the middle, then a fall (about 10^8 candies in all).
    static Object[] perfInput1(Random rnd) {
        int n = 20_000;
        int[] r = new int[n];
        for (int i = 0; i < n; i++) r[i] = i < n / 2 ? i : n - 1 - i;
        return new Object[]{r};
    }

    // n = 2 * 10^4 strictly falling ratings: the answer n(n + 1)/2 = 200 010 000.
    static Object[] perfInput2(Random rnd) {
        int n = 20_000;
        int[] r = new int[n];
        for (int i = 0; i < n; i++) r[i] = n - i;
        return new Object[]{r};
    }

    // Small inputs for the stress test: n from 1 to 6, ratings from 0 to 3.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40));
        int[] r = new int[n];
        for (int i = 0; i < n; i++) r[i] = rnd.nextInt(4);
        return new Object[]{r};
    }
}

class Gen {
    // n = 10^5 (the maximum) random heights in [0, 10^4].
    static Object[] perfInput0(Random rnd) {
        int[] h = new int[100_000];
        for (int i = 0; i < h.length; i++) h[i] = rnd.nextInt(10_001);
        return new Object[]{ h };
    }

    // n = 10^5 bars all of height 10^4: the answer is 10^9, the largest possible, and expanding
    // left and right from every bar walks the whole histogram each time.
    static Object[] perfInput1(Random rnd) {
        int[] h = new int[100_000];
        Arrays.fill(h, 10_000);
        return new Object[]{ h };
    }

    // n = 10^5 bars whose heights never fall (i / 10): nothing is popped until the end.
    static Object[] perfInput2(Random rnd) {
        int[] h = new int[100_000];
        for (int i = 0; i < h.length; i++) h[i] = i / 10;
        return new Object[]{ h };
    }

    // Small histograms for the stress test: up to 8 bars with heights in [0, 4].
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] h = new int[n];
        for (int i = 0; i < n; i++) h[i] = rnd.nextInt(5);
        return new Object[]{ h };
    }
}

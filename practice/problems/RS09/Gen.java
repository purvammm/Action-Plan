class Gen {
    // n = 10^5 (the maximum) random arrival times in [0, 10^9].
    static Object[] perfInput0(Random rnd) {
        int[] a = new int[100_000];
        for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(1_000_000_001);
        return new Object[]{ a };
    }

    // n = 10^5 trains that arrive in departure order (10 minutes apart): nobody is overtaken, every
    // train waits on the stack until the end, and checking all later trains costs n^2 / 2 = 5 * 10^9.
    static Object[] perfInput1(Random rnd) {
        int[] a = new int[100_000];
        for (int i = 0; i < a.length; i++) a[i] = 300 + 10 * i;
        return new Object[]{ a };
    }

    // n = 10^5 trains that all arrive at minute 720: equal times never overtake, so the answer is all -1.
    static Object[] perfInput2(Random rnd) {
        int[] a = new int[100_000];
        Arrays.fill(a, 720);
        return new Object[]{ a };
    }

    // Small inputs for the stress test: up to 8 trains with arrival times in [0, 4], so ties are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = rnd.nextInt(5);
        return new Object[]{ a };
    }
}

class Gen {
    // 10^5 trains, arrivals anywhere in [0, 10^9), stays of 1 to 10^5 minutes.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        int[] arrival = new int[n], departure = new int[n];
        for (int i = 0; i < n; i++) {
            arrival[i] = rnd.nextInt(999_900_000);
            departure[i] = arrival[i] + 1 + rnd.nextInt(100_000);
        }
        return new Object[]{arrival, departure};
    }

    // 10^5 trains that are all in the station at minute 10^5: every train needs its own platform.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[] arrival = new int[n], departure = new int[n];
        for (int i = 0; i < n; i++) { arrival[i] = rnd.nextInt(100_000); departure[i] = 100_000 + 1 + rnd.nextInt(1_000_000); }
        return new Object[]{arrival, departure};
    }

    // 10^5 trains in shuffled order, each arriving exactly when the previous one departs: 1 platform.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] arrival = new int[n], departure = new int[n];
        int[] order = new int[n];
        for (int i = 0; i < n; i++) order[i] = i;
        for (int i = n - 1; i > 0; i--) { int k = rnd.nextInt(i + 1); int t = order[i]; order[i] = order[k]; order[k] = t; }
        for (int i = 0; i < n; i++) { arrival[i] = 10 * order[i]; departure[i] = 10 * order[i] + 10; }
        return new Object[]{arrival, departure};
    }

    // Small inputs for the stress test: up to 8 trains arriving in [0, 10] and staying 1 to 5 minutes.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int[] arrival = new int[n], departure = new int[n];
        for (int i = 0; i < n; i++) { arrival[i] = rnd.nextInt(11); departure[i] = arrival[i] + 1 + rnd.nextInt(5); }
        return new Object[]{arrival, departure};
    }
}

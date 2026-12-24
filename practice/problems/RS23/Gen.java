class Gen {
    static int[] sortedDays(Random rnd, int count, int maxDay) {
        int[] d = new int[count];
        for (int i = 0; i < count; i++) d[i] = 1 + rnd.nextInt(maxDay);
        Arrays.sort(d);                                     // repeats are allowed: two journeys on one day
        return d;
    }

    static Object[] passes(Random rnd, int k, int maxDuration, int maxCost) {
        int[] dur = new int[k], cost = new int[k];
        for (int j = 0; j < k; j++) { dur[j] = 1 + rnd.nextInt(maxDuration); cost[j] = 1 + rnd.nextInt(maxCost); }
        return new Object[]{dur, cost};
    }

    // Every day of the year is a travel day, with 50 random pass types.
    static Object[] perfInput0(Random rnd) {
        int[] days = new int[365];
        for (int i = 0; i < 365; i++) days[i] = i + 1;
        Object[] p = passes(rnd, 50, 365, 1_000_000);
        return new Object[]{days, p[0], p[1]};
    }

    // Every day of the year with day, week and month passes: a search over purchase sequences
    // branches three ways at every purchase.
    static Object[] perfInput1(Random rnd) {
        int[] days = new int[365];
        for (int i = 0; i < 365; i++) days[i] = i + 1;
        return new Object[]{days, new int[]{1, 7, 30}, new int[]{2, 7, 15}};
    }

    // 365 journeys on random days (many days repeat), 50 random pass types with costs up to 10^6.
    static Object[] perfInput2(Random rnd) {
        Object[] p = passes(rnd, 50, 365, 1_000_000);
        return new Object[]{sortedDays(rnd, 365, 365), p[0], p[1]};
    }

    // Small inputs for the stress test: 1 to 8 journeys within 30 days, 1 to 3 pass types of
    // 1 to 10 days costing 1 to 20.
    static Object[] stressInput(Random rnd, int t) {
        Object[] p = passes(rnd, 1 + rnd.nextInt(3), 10, 20);
        return new Object[]{sortedDays(rnd, 1 + rnd.nextInt(8), 30), p[0], p[1]};
    }
}

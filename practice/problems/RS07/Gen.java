class Gen {
    // A train every minute of the day (n = 1440), listed from minute 700: t = 699 is the last entry.
    static Object[] perfInput0(Random rnd) {
        int[] d = new int[1440];
        for (int i = 0; i < d.length; i++) d[i] = (700 + i) % 1440;
        return new Object[]{d, 699};
    }

    // n = 1440, listed from minute 1 (the earliest, 0, is the last entry), t = 0.
    static Object[] perfInput1(Random rnd) {
        int[] d = new int[1440];
        for (int i = 0; i < d.length; i++) d[i] = (1 + i) % 1440;
        return new Object[]{d, 0};
    }

    // Small timetables: distinct minutes, sorted, then rotated by a random amount (often 0).
    // t is often a departure time itself, or one minute either side of one.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(8);
        int range = rnd.nextBoolean() ? 1440 : 3 * n + 2;
        TreeSet<Integer> set = new TreeSet<>();
        while (set.size() < n) set.add(rnd.nextInt(range));
        Integer[] sorted = set.toArray(new Integer[0]);
        int shift = rnd.nextInt(3) == 0 ? 0 : rnd.nextInt(n);
        int[] d = new int[n];
        for (int i = 0; i < n; i++) d[i] = sorted[(shift + i) % n];
        int query;
        int kind = rnd.nextInt(3);
        if (kind == 0) query = d[rnd.nextInt(n)];
        else if (kind == 1) query = Math.floorMod(d[rnd.nextInt(n)] + (rnd.nextBoolean() ? 1 : -1), 1440);
        else query = rnd.nextInt(1440);
        return new Object[]{d, query};
    }
}

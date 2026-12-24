class Gen {
    // n distinct ids up to about 10^9, in shuffled order.
    static int[] ids(Random rnd, int n) {
        int[] id = new int[n];
        for (int i = 0; i < n; i++) id[i] = i * 9_999 + 1 + rnd.nextInt(9_999);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = id[i]; id[i] = id[j]; id[j] = t; }
        return id;
    }

    // 10^5 passengers and 10^5 seats, all times random in [0, 10^9], about 30% seniors.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000, m = 100_000;
        int[] id = ids(rnd, n);
        int[][] passengers = new int[n][];
        for (int i = 0; i < n; i++) passengers[i] = new int[]{id[i], rnd.nextInt(10) < 3 ? 1 : 0, rnd.nextInt(1_000_000_001)};
        int[] seats = new int[m];
        for (int j = 0; j < m; j++) seats[j] = rnd.nextInt(1_000_000_001);
        return new Object[]{passengers, seats};
    }

    // Every passenger books at minute 0 and seats free up at minutes 1 .. 10^5 in shuffled order:
    // the waitlist starts with 10^5 people, so scanning it for every seat costs about 10^10 steps.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000, m = 100_000;
        int[] id = ids(rnd, n);
        int[][] passengers = new int[n][];
        for (int i = 0; i < n; i++) passengers[i] = new int[]{id[i], rnd.nextInt(2), 0};
        int[] seats = new int[m];
        for (int j = 0; j < m; j++) seats[j] = j + 1;
        for (int j = m - 1; j > 0; j--) { int k = rnd.nextInt(j + 1); int t = seats[j]; seats[j] = seats[k]; seats[k] = t; }
        return new Object[]{passengers, seats};
    }

    // 10^5 passengers booking over [0, 10^6] and 10^5 seats freed in only 100 distinct minutes.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000, m = 100_000;
        int[] id = ids(rnd, n);
        int[][] passengers = new int[n][];
        for (int i = 0; i < n; i++) passengers[i] = new int[]{id[i], rnd.nextInt(5) == 0 ? 1 : 0, rnd.nextInt(1_000_001)};
        int[] seats = new int[m];
        for (int j = 0; j < m; j++) seats[j] = 10_000 * (1 + rnd.nextInt(100));
        return new Object[]{passengers, seats};
    }

    // Small inputs for the stress test: up to 8 passengers with ids 1..20, booking minutes in
    // [0, 6], up to 8 seats freed in [0, 7]; ties on minutes are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        int m = 1 + rnd.nextInt(8);
        List<Integer> pool = new ArrayList<>();
        for (int v = 1; v <= 20; v++) pool.add(v);
        Collections.shuffle(pool, rnd);
        int[][] passengers = new int[n][];
        for (int i = 0; i < n; i++) passengers[i] = new int[]{pool.get(i), rnd.nextInt(2), rnd.nextInt(7)};
        int[] seats = new int[m];
        for (int j = 0; j < m; j++) seats[j] = rnd.nextInt(8);
        return new Object[]{passengers, seats};
    }
}

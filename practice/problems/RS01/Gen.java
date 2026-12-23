class Gen {
    // n = 10^5 distinct coach numbers up to 10^9: every coach has one passenger, so the answer
    // is the smallest number, and a recount touches every booking for every booking.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000;
        Set<Integer> used = new HashSet<>();
        int[] coaches = new int[n];
        for (int i = 0; i < n; i++) {
            int c;
            do { c = 1 + rnd.nextInt(1_000_000_000); } while (!used.add(c));
            coaches[i] = c;
        }
        return new Object[]{coaches};
    }

    // n = 10^5 bookings spread over 50 large coach numbers.
    static Object[] perfInput1(Random rnd) {
        int[] pool = new int[50];
        for (int i = 0; i < pool.length; i++) pool[i] = 1_000_000_000 - rnd.nextInt(10_000_000);
        int[] coaches = new int[100_000];
        for (int i = 0; i < coaches.length; i++) coaches[i] = pool[rnd.nextInt(pool.length)];
        return new Object[]{coaches};
    }

    // Small inputs with frequent ties. The pool mixes numbers that share a HashMap bucket
    // (1, 17, 33 all land in bucket 1 of a 16-bucket table) with large numbers.
    static Object[] stressInput(Random rnd, int t) {
        int[] pool = {1, 17, 33, 2, 18, 65537, 999_999_999, 1_000_000_000};
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25));
        int[] coaches = new int[n];
        for (int i = 0; i < n; i++) coaches[i] = pool[rnd.nextInt(pool.length)];
        return new Object[]{coaches};
    }
}

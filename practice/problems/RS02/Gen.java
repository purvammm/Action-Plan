class Gen {
    // n = 100 000 distinct ten-digit PNRs: nothing repeats, every method must read the whole list.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{distinctPnrs(rnd, 100_000)};
    }

    // n = 100 000 bookings whose only repeat is the last one, a copy of the first booking.
    static Object[] perfInput1(Random rnd) {
        List<Long> pnrs = distinctPnrs(rnd, 99_999);
        pnrs.add(pnrs.get(0).longValue());            // a new Long object with the same value
        return new Object[]{pnrs};
    }

    static List<Long> distinctPnrs(Random rnd, int n) {
        Set<Long> used = new HashSet<>();
        List<Long> pnrs = new ArrayList<>();
        while (pnrs.size() < n) {
            long pnr = 1_000_000_000L + (long) (rnd.nextDouble() * 9_000_000_000L);   // ten digits
            if (used.add(pnr)) pnrs.add(pnr);
        }
        return pnrs;
    }

    // Stress inputs: 0 to 10 bookings drawn from a small pool, so repeats are common. The pool mixes
    // values the Long cache covers (3, 7, 127) with values it does not (128 and ten-digit PNRs), and
    // two PNRs that agree in their low 32 bits (5000000000 and 9294967296).
    static final long[] POOL = {3, 7, 127, 128, 4521876390L, 8807613245L, 5000000000L, 9294967296L};

    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(11, 2 + t / 20));
        List<Long> pnrs = new ArrayList<>();
        for (int i = 0; i < n; i++) pnrs.add(POOL[rnd.nextInt(POOL.length)]);
        return new Object[]{pnrs};
    }
}

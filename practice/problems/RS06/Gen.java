class Gen {
    // n = 10^5 announcements of one type, k = 1: the whole log is calm, so a method that restarts
    // from every start walks to the end each time (about 5 * 10^9 steps).
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"R".repeat(100_000), 1};
    }

    // n = 10^5 random types from all 26 letters, k = 3.
    static Object[] perfInput1(Random rnd) {
        char[] c = new char[100_000];
        for (int i = 0; i < c.length; i++) c[i] = (char) ('A' + rnd.nextInt(26));
        return new Object[]{new String(c), 3};
    }

    // n = 10^5 in long runs of 5 types, k = 2: stretches of a few thousand, many shrinks.
    static Object[] perfInput2(Random rnd) {
        StringBuilder b = new StringBuilder(100_000);
        while (b.length() < 100_000) {
            char c = (char) ('A' + rnd.nextInt(5));
            int run = 1 + rnd.nextInt(2_000);
            for (int i = 0; i < run && b.length() < 100_000; i++) b.append(c);
        }
        return new Object[]{b.toString(), 2};
    }

    // Small logs over A to D, k from 0 to 4.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(10);
        int types = 1 + rnd.nextInt(4);
        char[] c = new char[n];
        for (int i = 0; i < n; i++) c[i] = (char) ('A' + rnd.nextInt(types));
        return new Object[]{new String(c), rnd.nextInt(5)};
    }
}

class Gen {
    // 10^5 bookings between 300 random station codes of 1 to 4 letters.
    static Object[] perfInput0(Random rnd) {
        String[] codes = new String[300];
        for (int k = 0; k < codes.length; k++) codes[k] = journeyCode(rnd, 1 + rnd.nextInt(4));
        String[][] journeys = new String[100_000][];
        for (int i = 0; i < journeys.length; i++)
            journeys[i] = new String[]{codes[rnd.nextInt(codes.length)], codes[rnd.nextInt(codes.length)]};
        return new Object[]{journeys};
    }

    // 10^5 loop bookings at one station: every pair counts, 4 999 950 000 in total.
    static Object[] perfInput1(Random rnd) {
        String[][] journeys = new String[100_000][];
        for (int i = 0; i < journeys.length; i++) journeys[i] = new String[]{"SML", "SML"};
        return new Object[]{journeys};
    }

    // 50 000 outward trips, then 50 000 returns: 2.5 * 10^9 pairs.
    static Object[] perfInput2(Random rnd) {
        String[][] journeys = new String[100_000][];
        for (int i = 0; i < journeys.length; i++)
            journeys[i] = i < 50_000 ? new String[]{"AHM", "VAD"} : new String[]{"VAD", "AHM"};
        return new Object[]{journeys};
    }

    // Small inputs: 1 to 8 bookings over codes chosen so that loops and joined-text clashes happen.
    static Object[] stressInput(Random rnd, int t) {
        String[] codes = {"A", "B", "AB", "BA", "C"};
        String[][] journeys = new String[1 + rnd.nextInt(8)][];
        for (int i = 0; i < journeys.length; i++)
            journeys[i] = new String[]{codes[rnd.nextInt(codes.length)], codes[rnd.nextInt(codes.length)]};
        return new Object[]{journeys};
    }

    static String journeyCode(Random rnd, int len) {
        StringBuilder b = new StringBuilder();
        for (int k = 0; k < len; k++) b.append((char) ('A' + rnd.nextInt(26)));
        return b.toString();
    }
}

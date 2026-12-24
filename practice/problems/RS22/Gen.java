class Gen {
    // n = 10^5 random distinct positions below 10^9, with a tank twice the widest gap.
    static Object[] perfInput0(Random rnd) {
        int distance = 1_000_000_000, n = 100_000;
        TreeSet<Integer> set = new TreeSet<>();
        while (set.size() < n) set.add(1 + rnd.nextInt(distance - 1));
        int[] stations = new int[n];
        int k = 0, prev = 0, gap = 0;
        for (int x : set) { stations[k++] = x; gap = Math.max(gap, x - prev); prev = x; }
        gap = Math.max(gap, distance - prev);
        return new Object[]{distance, 2 * gap, stations};
    }

    // Stations at km 1, 2, ..., 10^5, a tank for 5 * 10^4 km and the end at km 140 000: two stops,
    // but a DP over stations finds about 5 * 10^4 earlier stations in range of each one.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[] stations = new int[n];
        for (int i = 0; i < n; i++) stations[i] = i + 1;
        return new Object[]{140_000, 50_000, stations};
    }

    // A station every 10^4 km and a tank for exactly 10^4 km: all 99 999 stations are needed.
    static Object[] perfInput2(Random rnd) {
        int n = 99_999;
        int[] stations = new int[n];
        for (int i = 0; i < n; i++) stations[i] = 10_000 * (i + 1);
        return new Object[]{1_000_000_000, 10_000, stations};
    }

    // Small inputs for the stress test: the end within 30 km, a tank for 1 to 12 km, random stations.
    static Object[] stressInput(Random rnd, int t) {
        int distance = 1 + rnd.nextInt(Math.min(30, 2 + t / 10)), range = 1 + rnd.nextInt(12);
        List<Integer> list = new ArrayList<>();
        for (int x = 1; x < distance; x++) if (rnd.nextInt(3) == 0) list.add(x);
        int[] stations = new int[list.size()];
        for (int k = 0; k < stations.length; k++) stations[k] = list.get(k);
        return new Object[]{distance, range, stations};
    }
}

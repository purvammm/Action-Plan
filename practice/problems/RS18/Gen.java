class Gen {
    // 10^5 stations, 20 000 lines of 10 distinct random stations, fares 1..1000, fee 500.
    static Object[] perfInput0(Random rnd) {
        int n = 100_000, count = 20_000, len = 10;
        int[][] lines = new int[count][], fares = new int[count][];
        for (int i = 0; i < count; i++) {
            lines[i] = distinctStations(n, len, rnd);
            fares[i] = randomFares(len - 1, 1, 1000, rnd);
        }
        return new Object[]{n, lines, fares, 500, rnd.nextInt(n), rnd.nextInt(n)};
    }

    // 99 999 lines [0, i]: station 0 is on every line. A model with one transfer edge per pair of
    // lines at a station would need about 5 * 10^9 edges here.
    static Object[] perfInput1(Random rnd) {
        int n = 100_000;
        int[][] lines = new int[n - 1][], fares = new int[n - 1][];
        for (int i = 1; i < n; i++) {
            lines[i - 1] = rnd.nextBoolean() ? new int[]{0, i} : new int[]{i, 0};
            fares[i - 1] = new int[]{1 + rnd.nextInt(1000)};
        }
        return new Object[]{n, lines, fares, 7, 1, 2};
    }

    // One line through all 10^5 stations (fares 500..1000) and 50 000 two-stop lines between
    // random stations with fares 1..1000; fee 100; from one end of the long line to the other.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000, shortLines = 50_000;
        int[][] lines = new int[1 + shortLines][], fares = new int[1 + shortLines][];
        lines[0] = new int[n];
        for (int s = 0; s < n; s++) lines[0][s] = s;
        fares[0] = randomFares(n - 1, 500, 1000, rnd);
        for (int i = 1; i <= shortLines; i++) {
            lines[i] = distinctStations(n, 2, rnd);
            fares[i] = randomFares(1, 1, 1000, rnd);
        }
        return new Object[]{n, lines, fares, 100, 0, n - 1};
    }

    static int[] distinctStations(int n, int len, Random rnd) {
        int[] out = new int[len];
        Set<Integer> used = new HashSet<>();
        for (int k = 0; k < len; ) {
            int s = rnd.nextInt(n);
            if (used.add(s)) out[k++] = s;
        }
        return out;
    }

    static int[] randomFares(int count, int lo, int hi, Random rnd) {
        int[] f = new int[count];
        for (int k = 0; k < count; k++) f[k] = lo + rnd.nextInt(hi - lo + 1);
        return f;
    }

    // Small inputs for the stress test: 2 to 6 stations, 1 to 4 lines of 2 to 4 stops, fares 1..9,
    // fee 0..9, any source and target (they may be equal or on no line).
    static Object[] stressInput(Random rnd, int t) {
        int n = 2 + rnd.nextInt(5);
        int count = 1 + rnd.nextInt(Math.min(4, 1 + t / 40));
        int[][] lines = new int[count][], fares = new int[count][];
        for (int i = 0; i < count; i++) {
            int len = 2 + rnd.nextInt(Math.min(n, 4) - 1);
            lines[i] = distinctStations(n, len, rnd);
            fares[i] = randomFares(len - 1, 1, 9, rnd);
        }
        return new Object[]{n, lines, fares, rnd.nextInt(10), rnd.nextInt(n), rnd.nextInt(n)};
    }
}

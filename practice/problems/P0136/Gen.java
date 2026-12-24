class Gen {
    // The largest input: 14 999 pairs of distinct values in [-3 * 10^4, 3 * 10^4] and one single
    // value, n = 29 999, shuffled.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{array(rnd, 14_999, 30_000, true)};
    }

    // n = 29 999 with every pair next to each other and the single value last.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{array(rnd, 14_999, 30_000, false)};
    }

    // Small inputs for the stress test: 0 to 4 pairs and one single, distinct values in [-6, 6].
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{array(rnd, rnd.nextInt(Math.min(5, 1 + t / 40)), 6, true)};
    }

    // pairs distinct values twice each plus one more distinct value, all within [-limit, limit].
    static int[] array(Random rnd, int pairs, int limit, boolean shuffle) {
        Set<Integer> used = new HashSet<>();
        int[] a = new int[2 * pairs + 1];
        for (int p = 0; p <= pairs; p++) {
            int v;
            do { v = rnd.nextInt(2 * limit + 1) - limit; } while (!used.add(v));
            if (p < pairs) { a[2 * p] = v; a[2 * p + 1] = v; } else a[2 * pairs] = v;
        }
        if (shuffle) for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1), x = a[i]; a[i] = a[j]; a[j] = x; }
        return a;
    }
}

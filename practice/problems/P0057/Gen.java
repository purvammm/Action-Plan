class Gen {
    // 10^4 sorted, disjoint intervals [10i, 10i + up to 8] inside [0, 10^5].
    static int[][] base(Random rnd) {
        int n = 10_000;
        int[][] iv = new int[n][];
        for (int i = 0; i < n; i++) iv[i] = new int[]{10 * i, 10 * i + rnd.nextInt(9)};
        return iv;
    }

    // A random new interval of length up to 2 * 10^4 somewhere in the range.
    static Object[] perfInput0(Random rnd) {
        int s = rnd.nextInt(80_001);
        return new Object[]{base(rnd), new int[]{s, s + rnd.nextInt(20_001)}};
    }

    // The new interval covers everything: the answer is one interval.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{base(rnd), new int[]{0, 100_000}};
    }

    // The new interval goes after every existing one.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{base(rnd), new int[]{99_999, 100_000}};
    }

    // Small inputs for the stress test: up to 7 sorted, disjoint intervals in [0, 30] and a random
    // new interval.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(8, 1 + t / 30));
        List<int[]> list = new ArrayList<>();
        int pos = rnd.nextInt(3);
        for (int i = 0; i < n; i++) {
            int s = pos, e = s + rnd.nextInt(3);
            list.add(new int[]{s, e});
            pos = e + 1 + rnd.nextInt(3);                    // at least one point of gap
        }
        int a = rnd.nextInt(26), b = a + rnd.nextInt(6);
        return new Object[]{list.toArray(new int[0][]), new int[]{a, b}};
    }
}

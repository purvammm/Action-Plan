class Gen {
    // n = 1000 (the maximum) distinct values in [1, 10^6], shuffled.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{ distinct(1000, 1_000_000, rnd) };
    }

    // Small decks for the stress test: up to 7 distinct values in [1, 30], in random order.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{ distinct(1 + rnd.nextInt(Math.min(7, 1 + t / 40)), 30, rnd) };
    }

    static int[] distinct(int n, int max, Random rnd) {
        LinkedHashSet<Integer> seen = new LinkedHashSet<>();
        while (seen.size() < n) seen.add(1 + rnd.nextInt(max));
        int[] a = new int[n];
        int i = 0;
        for (int v : seen) a[i++] = v;
        return a;
    }
}

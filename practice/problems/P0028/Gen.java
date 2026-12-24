class Gen {
    // The naive scan's worst case at these limits: haystack = 10^4 copies of 'a' and needle =
    // 4 999 copies of 'a' then 'b', so every start matches 4 999 characters before failing.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"a".repeat(10_000), "a".repeat(4_999) + "b"};
    }

    // A random haystack of 10^4 letters from {a, b} and a needle copied from its second half,
    // so the answer is at most 5 000.
    static Object[] perfInput1(Random rnd) {
        StringBuilder h = new StringBuilder();
        for (int i = 0; i < 10_000; i++) h.append(rnd.nextBoolean() ? 'a' : 'b');
        return new Object[]{h.toString(), h.substring(5_000, 10_000)};
    }

    // Small inputs for the stress test: strings over {a, b}, the haystack 1 to 10 letters long and
    // the needle 1 to 4, so repeated letters and partial matches are common.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{word(rnd, 1 + rnd.nextInt(10)), word(rnd, 1 + rnd.nextInt(4))};
    }

    static String word(Random rnd, int len) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < len; i++) b.append(rnd.nextInt(3) == 0 ? 'b' : 'a');
        return b.toString();
    }
}

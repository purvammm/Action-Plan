class Gen {
    static String genWord(Random rnd, int n, int alphabet) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(alphabet)));
        return sb.toString();
    }

    // The largest input: two random words of 500 letters.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genWord(rnd, 500, 26), genWord(rnd, 500, 26)};
    }

    // 500 a's against 500 b's: every pair of letters differs, so a plain recursion makes three calls
    // at every step.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"a".repeat(500), "b".repeat(500)};
    }

    // A random word of 500 letters against its reverse.
    static Object[] perfInput2(Random rnd) {
        String s = genWord(rnd, 500, 5);
        return new Object[]{s, new StringBuilder(s).reverse().toString()};
    }

    // Small inputs for the stress test: 0 to 5 letters each, from a 3-letter alphabet.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{genWord(rnd, rnd.nextInt(6), 3), genWord(rnd, rnd.nextInt(6), 3)};
    }
}

class Gen {
    static String genWord(Random rnd, int n, int alphabet) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(alphabet)));
        return sb.toString();
    }

    // The largest input: two random strings of 1000 lowercase letters.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genWord(rnd, 1000, 26), genWord(rnd, 1000, 26)};
    }

    // 1000 a's against 1000 b's: no letter in common, so a plain recursion branches at every step.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"a".repeat(1000), "b".repeat(1000)};
    }

    // Two equal strings of 1000 letters over a 4-letter alphabet: the answer is 1000.
    static Object[] perfInput2(Random rnd) {
        String s = genWord(rnd, 1000, 4);
        return new Object[]{s, new String(s)};
    }

    // Small inputs for the stress test: 1 to 8 letters each, from a 3-letter alphabet.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(8, 1 + t / 25)), m = 1 + rnd.nextInt(8);
        return new Object[]{genWord(rnd, n, 3), genWord(rnd, m, 3)};
    }
}

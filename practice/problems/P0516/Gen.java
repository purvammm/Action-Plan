class Gen {
    static String genWord(Random rnd, int n, int alphabet) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(alphabet)));
        return sb.toString();
    }

    // The largest input: 1000 random lowercase letters.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{genWord(rnd, 1000, 26)};
    }

    // 1000 equal letters: the whole string is the answer.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"q".repeat(1000)};
    }

    // "ab" repeated 500 times: the two ends differ, and the answer is 999 (drop the last b).
    static Object[] perfInput2(Random rnd) {
        return new Object[]{"ab".repeat(500)};
    }

    // Small inputs for the stress test: 1 to 12 letters from a 3-letter alphabet.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{genWord(rnd, 1 + rnd.nextInt(Math.min(12, 1 + t / 20)), 3)};
    }
}

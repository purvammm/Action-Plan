class Gen {
    // A random valid pattern of at most maxLen characters: each element is a letter or '.',
    // optionally followed by '*', so every '*' has a character before it.
    static String genPattern(Random rnd, int maxLen, int alphabet) {
        StringBuilder p = new StringBuilder();
        while (p.length() == 0 || (p.length() < maxLen && rnd.nextInt(4) > 0)) {
            p.append(rnd.nextInt(5) == 0 ? '.' : (char) ('a' + rnd.nextInt(alphabet)));
            if (p.length() < maxLen && rnd.nextInt(3) == 0) p.append('*');
        }
        return p.toString();
    }

    static String genWord(Random rnd, int n, int alphabet) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(alphabet)));
        return sb.toString();
    }

    // Twenty a's against nine a* and a b that never comes: a backtracking matcher tries every way
    // of sharing the a's between the stars before it gives up.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"a".repeat(20), "a*".repeat(9) + "b"};
    }

    // Twenty letters against ".*" repeated ten times: every split matches, the answer is true.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{genWord(rnd, 20, 3), ".*".repeat(10)};
    }

    // Small inputs for the stress test: 1 to 6 letters and a pattern of up to 8 characters over {a, b}.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{genWord(rnd, 1 + rnd.nextInt(6), 2), genPattern(rnd, 8, 2)};
    }
}

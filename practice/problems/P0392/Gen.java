class Gen {
    // |s| = 100, |t| = 10^4 random letters, with s planted in order near the end of t.
    static Object[] perfInput0(Random rnd) {
        StringBuilder s = new StringBuilder(), t = new StringBuilder();
        for (int k = 0; k < 100; k++) s.append((char) ('a' + rnd.nextInt(26)));
        for (int k = 0; k < 9_800; k++) t.append((char) ('a' + rnd.nextInt(25)));   // no 'z' here
        for (int k = 0; k < 100; k++) t.append('z').append(s.charAt(k));
        return new Object[]{s.toString(), t.toString()};
    }

    // |s| = 99 copies of 'a' plus one 'b', |t| = 10^4 copies of 'a': false only at the very end.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"a".repeat(99) + "b", "a".repeat(10_000)};
    }

    // Small inputs over the letters a, b, c, so that subsequence relations are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = rnd.nextInt(Math.min(5, 1 + t / 40) + 1);
        int m = rnd.nextInt(Math.min(9, 1 + t / 20) + 1);
        StringBuilder s = new StringBuilder(), u = new StringBuilder();
        for (int k = 0; k < n; k++) s.append((char) ('a' + rnd.nextInt(3)));
        for (int k = 0; k < m; k++) u.append((char) ('a' + rnd.nextInt(3)));
        return new Object[]{s.toString(), u.toString()};
    }
}

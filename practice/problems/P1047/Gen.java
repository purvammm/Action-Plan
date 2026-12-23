class Gen {
    // n = 100 000: a word with no equal neighbours followed by its reverse. Everything cancels,
    // innermost pair first, so replaying the removals needs n/2 rounds.
    static Object[] perfInput0(Random rnd) {
        int half = 50_000;
        char[] w = lettersWithoutEqualNeighbours(rnd, half);
        StringBuilder sb = new StringBuilder(new String(w));
        for (int i = half - 1; i >= 0; i--) sb.append(w[i]);
        return new Object[]{sb.toString()};
    }

    // n = 100 000 random letters with no equal neighbours: nothing cancels, the answer is the input.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{new String(lettersWithoutEqualNeighbours(rnd, 100_000))};
    }

    // n = 100 000 random letters from {a, b, c}: many short cascades.
    static Object[] perfInput2(Random rnd) {
        char[] c = new char[100_000];
        for (int i = 0; i < c.length; i++) c[i] = (char) ('a' + rnd.nextInt(3));
        return new Object[]{new String(c)};
    }

    static char[] lettersWithoutEqualNeighbours(Random rnd, int n) {
        char[] w = new char[n];
        for (int i = 0; i < n; i++) {
            char c;
            do { c = (char) ('a' + rnd.nextInt(26)); } while (i > 0 && c == w[i - 1]);
            w[i] = c;
        }
        return w;
    }

    // Small inputs for the stress test: 1 to 12 letters from {a, b, c}, so cascades are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(12, 1 + t / 25));
        char[] c = new char[n];
        for (int i = 0; i < n; i++) c[i] = (char) ('a' + rnd.nextInt(3));
        return new Object[]{new String(c)};
    }
}

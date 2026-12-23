class Gen {
    // s: 3 * 10^4 letters from "abc"; p: the first 1.5 * 10^4 letters of s. The worst case for
    // recounting every window, since (n - m + 1) * m is largest when m = n / 2.
    static Object[] perfInput0(Random rnd) {
        String s = anagramText(rnd, 30_000, 3);
        return new Object[]{s, s.substring(0, 15_000)};
    }

    // s = 3 * 10^4 copies of 'a', p = 10^4 copies: every one of the 20 001 windows matches.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"a".repeat(30_000), "a".repeat(10_000)};
    }

    // s: 3 * 10^4 random letters from the whole alphabet; p: 3 random letters.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{anagramText(rnd, 30_000, 26), anagramText(rnd, 3, 26)};
    }

    // Small inputs over "abc": s of length 1 to 10, p of length 1 to 4.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{anagramText(rnd, 1 + rnd.nextInt(10), 3), anagramText(rnd, 1 + rnd.nextInt(4), 3)};
    }

    static String anagramText(Random rnd, int len, int letters) {
        StringBuilder b = new StringBuilder(len);
        for (int i = 0; i < len; i++) b.append((char) ('a' + rnd.nextInt(letters)));
        return b.toString();
    }
}

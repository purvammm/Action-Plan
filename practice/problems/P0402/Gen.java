class Gen {
    // n = 10^5 non-decreasing digits (blocks of 1s, 2s, ..., 9s), k = 5 * 10^4: nothing is ever
    // popped, so every removal comes off the end. A scan that restarts from the front for each
    // removal walks almost the whole string every time.
    static Object[] perfInput0(Random rnd) {
        StringBuilder b = new StringBuilder(100_000);
        for (int d = 1; d <= 9; d++) b.append(String.valueOf((char) ('0' + d)).repeat(d < 9 ? 11_111 : 100_000 - 8 * 11_111));
        return new Object[]{b.toString(), 50_000};
    }

    // n = 10^5 random digits (no leading zero), k = 5 * 10^4.
    static Object[] perfInput1(Random rnd) {
        char[] c = new char[100_000];
        c[0] = (char) ('1' + rnd.nextInt(9));
        for (int i = 1; i < c.length; i++) c[i] = (char) ('0' + rnd.nextInt(10));
        return new Object[]{new String(c), 50_000};
    }

    // "1" followed by 99 999 zeros, k = 1: the answer is "0" after stripping 99 999 leading zeros.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{"1" + "0".repeat(99_999), 1};
    }

    // Small inputs for the brute force: n from 1 to 9, no leading zero unless num is "0".
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(9);
        char[] c = new char[n];
        int top = 3 + rnd.nextInt(8);                      // a small digit range gives many ties
        for (int i = 0; i < n; i++) c[i] = (char) ('0' + rnd.nextInt(top));
        if (n > 1 && c[0] == '0') c[0] = '1';
        return new Object[]{new String(c), 1 + rnd.nextInt(n)};
    }
}

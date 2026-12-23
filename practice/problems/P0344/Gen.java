class Gen {
    // n = 10^5 random printable ASCII characters (codes 32 to 126).
    static Object[] perfInput0(Random rnd) {
        char[] s = new char[100_000];
        for (int i = 0; i < s.length; i++) s[i] = (char) (32 + rnd.nextInt(95));
        return new Object[]{s};
    }

    // Small inputs: n from 1 to 9 over a few letters, so odd and even lengths both appear.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(9, 1 + t / 20));
        char[] s = new char[n];
        for (int i = 0; i < n; i++) s[i] = (char) ('a' + rnd.nextInt(4));
        return new Object[]{s};
    }
}

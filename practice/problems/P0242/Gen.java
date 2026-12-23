class Gen {
    // n = 50 000 random letters and a shuffled copy: the answer is true, so nothing exits early.
    static Object[] perfInput0(Random rnd) {
        char[] a = new char[50_000];
        for (int i = 0; i < a.length; i++) a[i] = (char) ('a' + rnd.nextInt(26));
        char[] b = a.clone();
        for (int i = b.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); char x = b[i]; b[i] = b[j]; b[j] = x; }
        return new Object[]{new String(a), new String(b)};
    }

    // n = 50 000: a shuffled copy with one letter changed at the very end, so the answer is false.
    static Object[] perfInput1(Random rnd) {
        Object[] base = perfInput0(rnd);
        char[] b = ((String) base[1]).toCharArray();
        b[b.length - 1] = b[b.length - 1] == 'z' ? 'a' : (char) (b[b.length - 1] + 1);
        return new Object[]{base[0], new String(b)};
    }

    // Small strings over a, b, c: half the time t is a shuffle of s (true), otherwise a random
    // string of the same or a nearby length (usually false).
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(6);
        char[] a = new char[n];
        for (int i = 0; i < n; i++) a[i] = (char) ('a' + rnd.nextInt(3));
        char[] b;
        if (rnd.nextBoolean()) {
            b = a.clone();
            for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); char x = b[i]; b[i] = b[j]; b[j] = x; }
            if (rnd.nextInt(3) == 0) b = (new String(b) + (char) ('a' + rnd.nextInt(3))).toCharArray();   // one extra letter
        } else {
            int m = Math.max(1, n + rnd.nextInt(3) - 1);
            b = new char[m];
            for (int i = 0; i < m; i++) b[i] = (char) ('a' + rnd.nextInt(3));
        }
        return new Object[]{new String(a), new String(b)};
    }
}

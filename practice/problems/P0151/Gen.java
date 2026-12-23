class Gen {
    // n = 10 000 characters: words of 1 to 6 letters and digits separated by runs of 1 to 3 spaces,
    // with spaces at both ends.
    static Object[] perfInput0(Random rnd) {
        String alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        StringBuilder b = new StringBuilder("   ");
        while (b.length() < 9_990) {
            for (int k = 1 + rnd.nextInt(6); k > 0; k--) b.append(alphabet.charAt(rnd.nextInt(alphabet.length())));
            b.append(" ".repeat(1 + rnd.nextInt(3)));
        }
        while (b.length() < 10_000) b.append(' ');
        return new Object[]{b.toString()};
    }

    // n = 10 000 characters: 5000 one-letter words, the most words the length allows.
    static Object[] perfInput1(Random rnd) {
        StringBuilder b = new StringBuilder();
        while (b.length() < 10_000) b.append((char) ('a' + rnd.nextInt(26))).append(' ');
        return new Object[]{b.toString()};
    }

    // Small strings over {space, a, b} with at least one letter.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(10);
        char[] c = new char[n];
        for (int i = 0; i < n; i++) c[i] = " ab".charAt(rnd.nextInt(3));
        c[rnd.nextInt(n)] = rnd.nextBoolean() ? 'a' : 'b';
        return new Object[]{new String(c)};
    }
}

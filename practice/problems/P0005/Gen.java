class Gen {
    // n = 1000 copies of one letter: every expansion runs to an end of the string (the worst case).
    static Object[] perfInput0(Random rnd) {
        return new Object[]{"a".repeat(1000)};
    }

    // n = 1000 random letters from {a, b}: many short palindromes, several of similar length.
    static Object[] perfInput1(Random rnd) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 1000; i++) b.append(rnd.nextBoolean() ? 'a' : 'b');
        return new Object[]{b.toString()};
    }

    // n = 1000 digits and letters with a palindrome of length 301 hidden in the middle.
    static Object[] perfInput2(Random rnd) {
        String alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        char[] half = new char[150];
        for (int i = 0; i < half.length; i++) half[i] = alphabet.charAt(rnd.nextInt(alphabet.length()));
        String left = new String(half);
        String pal = left + alphabet.charAt(rnd.nextInt(alphabet.length())) + new StringBuilder(left).reverse();
        StringBuilder b = new StringBuilder();
        while (b.length() < 349) b.append(alphabet.charAt(rnd.nextInt(alphabet.length())));
        b.append(pal);
        while (b.length() < 1000) b.append(alphabet.charAt(rnd.nextInt(alphabet.length())));
        return new Object[]{b.toString()};
    }

    // Small strings over a tiny alphabet, so that palindromes of both parities are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(9, 2 + t / 25));
        int letters = 2 + rnd.nextInt(2);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append((char) ('a' + rnd.nextInt(letters)));
        return new Object[]{b.toString()};
    }
}

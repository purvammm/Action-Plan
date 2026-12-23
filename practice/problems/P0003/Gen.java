class Gen {
    // n = 5 * 10^4 random printable ASCII characters (codes 32 to 126, space included).
    static Object[] perfInput0(Random rnd) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 50_000; i++) b.append((char) (32 + rnd.nextInt(95)));
        return new Object[]{b.toString()};
    }

    // n = 5 * 10^4 characters cycling through all 95 printable characters: the answer is 95.
    static Object[] perfInput1(Random rnd) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 50_000; i++) b.append((char) (32 + i % 95));
        return new Object[]{b.toString()};
    }

    // n = 5 * 10^4 copies of one character: the window shrinks at every step.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{"z".repeat(50_000)};
    }

    // Small inputs: length 0 to 12 over 'a', 'b', 'c' and a space.
    static Object[] stressInput(Random rnd, int t) {
        String alphabet = "abc ";
        StringBuilder b = new StringBuilder();
        int n = rnd.nextInt(13);
        for (int i = 0; i < n; i++) b.append(alphabet.charAt(rnd.nextInt(alphabet.length())));
        return new Object[]{b.toString()};
    }
}

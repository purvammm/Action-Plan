class Gen {
    static String shuffled(char[] letters, Random rnd) {
        for (int i = letters.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); char t = letters[i]; letters[i] = letters[j]; letters[j] = t; }
        return new String(letters);
    }

    // The longest input: 500 random lowercase letters.
    static Object[] perfInput0(Random rnd) {
        char[] letters = new char[500];
        for (int i = 0; i < letters.length; i++) letters[i] = (char) ('a' + rnd.nextInt(26));
        return new Object[]{shuffled(letters, rnd)};
    }

    // 499 letters, 250 of them 'q': exactly (n + 1) / 2 copies, so 'q' must take every even slot.
    static Object[] perfInput1(Random rnd) {
        char[] letters = new char[499];
        for (int i = 0; i < letters.length; i++) letters[i] = i < 250 ? 'q' : (char) ('a' + rnd.nextInt(16));
        return new Object[]{shuffled(letters, rnd)};
    }

    // 500 letters, 251 of them 'z': one copy too many, so the answer is "".
    static Object[] perfInput2(Random rnd) {
        char[] letters = new char[500];
        for (int i = 0; i < letters.length; i++) letters[i] = i < 251 ? 'z' : (char) ('a' + rnd.nextInt(25));
        return new Object[]{shuffled(letters, rnd)};
    }

    // Small inputs for the stress test: 1 to 10 letters from a, b, c (and sometimes d), so that
    // tight and impossible cases are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(10, 1 + t / 25));
        int alphabet = 2 + rnd.nextInt(3);
        char[] letters = new char[n];
        for (int i = 0; i < n; i++) letters[i] = (char) ('a' + rnd.nextInt(alphabet));
        return new Object[]{new String(letters)};
    }
}

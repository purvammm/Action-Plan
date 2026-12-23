class Gen {
    // n = 10 000 random words of 100 letters: almost surely 10 000 different groups, the worst
    // case for comparing each word with every group.
    static Object[] perfInput0(Random rnd) {
        String[] strs = new String[10_000];
        for (int i = 0; i < strs.length; i++) strs[i] = randomWord(rnd, 100, 26);
        return new Object[]{strs};
    }

    // n = 10 000 words that are shuffles of 50 base words of 1 to 100 letters: 50 large groups.
    static Object[] perfInput1(Random rnd) {
        String[] base = new String[50];
        for (int b = 0; b < base.length; b++) base[b] = randomWord(rnd, 1 + rnd.nextInt(100), 26);
        String[] strs = new String[10_000];
        for (int i = 0; i < strs.length; i++) {
            char[] c = base[rnd.nextInt(base.length)].toCharArray();
            for (int j = c.length - 1; j > 0; j--) { int k = rnd.nextInt(j + 1); char t = c[j]; c[j] = c[k]; c[k] = t; }
            strs[i] = new String(c);
        }
        return new Object[]{strs};
    }

    static String randomWord(Random rnd, int length, int letters) {
        char[] c = new char[length];
        for (int j = 0; j < length; j++) c[j] = (char) ('a' + rnd.nextInt(letters));
        return new String(c);
    }

    // Stress inputs: 1 to 8 words of 0 to 4 letters from {a, b, c}, so anagrams, empty words and
    // letter-sum collisions such as "ac" and "bb" are common.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(8);
        String[] strs = new String[n];
        for (int i = 0; i < n; i++) strs[i] = randomWord(rnd, rnd.nextInt(5), 3);
        return new Object[]{strs};
    }
}

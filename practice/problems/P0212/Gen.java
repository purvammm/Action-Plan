class Gen {
    static char[][] randomBoard(Random rnd, int m, int n, int letters) {
        char[][] b = new char[m][n];
        for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) b[r][c] = (char) ('a' + rnd.nextInt(letters));
        return b;
    }

    static String randomWord(Random rnd, int len, int letters) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append((char) ('a' + rnd.nextInt(letters)));
        return sb.toString();
    }

    static String[] distinctWords(Random rnd, int count, int maxLen, int letters) {
        Set<String> set = new LinkedHashSet<>();
        while (set.size() < count) set.add(randomWord(rnd, 1 + rnd.nextInt(maxLen), letters));
        return set.toArray(new String[0]);
    }

    // A random 12 x 12 board over 26 letters and 3 * 10^4 distinct random words of 1 to 10 letters.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{randomBoard(rnd, 12, 12, 26), distinctWords(rnd, 30_000, 10, 26)};
    }

    // A 12 x 12 board of a's. The words are a, aa, ..., a^10 (all on the board), every a^8 + x + y
    // and every a^7 + x + y + z with x, y, z from b to z (16 250 words that are not on the board).
    // Every path of a's matches the start of thousands of words, and those words are never found.
    static Object[] perfInput1(Random rnd) {
        char[][] b = new char[12][12];
        for (char[] row : b) Arrays.fill(row, 'a');
        List<String> words = new ArrayList<>();
        for (int k = 1; k <= 10; k++) words.add("a".repeat(k));
        for (char x = 'b'; x <= 'z'; x++)
            for (char y = 'b'; y <= 'z'; y++) {
                words.add("a".repeat(8) + x + y);
                for (char z = 'b'; z <= 'z'; z++) words.add("a".repeat(7) + x + y + z);
            }
        Collections.shuffle(words, rnd);
        return new Object[]{b, words.toArray(new String[0])};
    }

    // A random 12 x 12 board over the letters a to d and 3 * 10^4 distinct words of 1 to 10 letters
    // over the same letters: thousands of them are on the board.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{randomBoard(rnd, 12, 12, 4), distinctWords(rnd, 30_000, 10, 4)};
    }

    // Small inputs for the stress test: boards of 1 to 3 rows and columns over a, b, c, and 1 to 8
    // distinct words of 1 to 4 letters over the same letters.
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(3), n = 1 + rnd.nextInt(3);
        int count = 1 + rnd.nextInt(Math.min(8, 1 + t / 30));
        Set<String> set = new LinkedHashSet<>();
        int tries = 0;
        while (set.size() < count && tries++ < 100) set.add(randomWord(rnd, 1 + rnd.nextInt(4), 3));
        return new Object[]{randomBoard(rnd, m, n, 3), set.toArray(new String[0])};
    }
}

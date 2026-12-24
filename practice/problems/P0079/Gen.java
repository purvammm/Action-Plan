class Gen {
    static char[][] filled(int m, int n, char ch) {
        char[][] b = new char[m][n];
        for (char[] row : b) Arrays.fill(row, ch);
        return b;
    }

    // A 6 x 6 board of a's and the word a^14 b: the board has no b at all.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{filled(6, 6, 'a'), "a".repeat(14) + "b"};
    }

    // A 6 x 6 board of a's with b in cells (0, 0) and (5, 4), and the word b a^13 b of 15 letters.
    // Every letter is available, but a path of 14 steps cannot join two cells at distance 9 (the
    // parities differ), so the search must try every path of a's from both b's and fail.
    static Object[] perfInput1(Random rnd) {
        char[][] b = filled(6, 6, 'a');
        b[0][0] = 'b';
        b[5][4] = 'b';
        return new Object[]{b, "b" + "a".repeat(13) + "b"};
    }

    // A random 6 x 6 board over the letters a and b, and a random 15-letter word over a and b.
    static Object[] perfInput2(Random rnd) {
        char[][] b = new char[6][6];
        for (char[] row : b) for (int c = 0; c < 6; c++) row[c] = rnd.nextBoolean() ? 'a' : 'b';
        StringBuilder w = new StringBuilder();
        for (int i = 0; i < 15; i++) w.append(rnd.nextBoolean() ? 'a' : 'b');
        return new Object[]{b, w.toString()};
    }

    // Small inputs for the stress test: boards of 1 to 3 rows and columns over a and b, and words
    // of 1 to 5 letters over a and b.
    static Object[] stressInput(Random rnd, int t) {
        int m = 1 + rnd.nextInt(3), n = 1 + rnd.nextInt(3);
        char[][] b = new char[m][n];
        for (char[] row : b) for (int c = 0; c < n; c++) row[c] = rnd.nextBoolean() ? 'a' : 'b';
        StringBuilder w = new StringBuilder();
        int len = 1 + rnd.nextInt(5);
        for (int i = 0; i < len; i++) w.append(rnd.nextBoolean() ? 'a' : 'b');
        return new Object[]{b, w.toString()};
    }
}

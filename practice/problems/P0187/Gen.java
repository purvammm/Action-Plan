class Gen {
    // The largest input: 10^5 random letters. About 5 000 windows repeat by chance.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{dna(rnd, 100_000, "ACGT")};
    }

    // 10^5 copies of A: one window, seen 99 991 times, reported once.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{"A".repeat(100_000)};
    }

    // A block of 11 random letters repeated to length 10^5: 11 different windows, each seen about
    // 9 000 times.
    static Object[] perfInput2(Random rnd) {
        String block = dna(rnd, 11, "ACGT");
        StringBuilder b = new StringBuilder();
        while (b.length() < 100_000) b.append(block);
        return new Object[]{b.substring(0, 100_000)};
    }

    // Small inputs for the stress test: 1 to 30 letters, mostly from {A, C} so windows repeat.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{dna(rnd, 1 + rnd.nextInt(30), rnd.nextInt(4) == 0 ? "ACGT" : "AC")};
    }

    static String dna(Random rnd, int len, String letters) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < len; i++) b.append(letters.charAt(rnd.nextInt(letters.length())));
        return b.toString();
    }
}

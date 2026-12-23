class Gen {
    // n = 10^5 random letters from "ABCDE", k = 1000.
    static Object[] perfInput0(Random rnd) {
        return new Object[]{replacementText(rnd, 100_000, 5), 1000};
    }

    // n = 10^5 random letters from the whole alphabet, k = 0.
    static Object[] perfInput1(Random rnd) {
        return new Object[]{replacementText(rnd, 100_000, 26), 0};
    }

    // n = 10^5 copies of 'A', k = 0: every window is valid, the answer is n.
    static Object[] perfInput2(Random rnd) {
        return new Object[]{"A".repeat(100_000), 0};
    }

    // Small inputs: length 1 to 10 over "ABC", k from 0 to 3.
    static Object[] stressInput(Random rnd, int t) {
        return new Object[]{replacementText(rnd, 1 + rnd.nextInt(10), 3), rnd.nextInt(4)};
    }

    static String replacementText(Random rnd, int len, int letters) {
        StringBuilder b = new StringBuilder(len);
        for (int i = 0; i < len; i++) b.append((char) ('A' + rnd.nextInt(letters)));
        return b.toString();
    }
}

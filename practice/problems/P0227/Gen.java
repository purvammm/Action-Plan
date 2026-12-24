class Gen {
    // About 3 * 10^5 characters (the maximum): terms of one to three factors in [1, 9] joined by
    // + and -, with * and / inside terms and random single spaces. Every intermediate result fits
    // in an int, as LeetCode guarantees: fewer than 1.5 * 10^5 terms of at most 9 * 9 * 9 = 729.
    static Object[] perfInput0(Random rnd) {
        StringBuilder b = new StringBuilder();
        while (b.length() < 299_970) {
            if (b.length() > 0) b.append(rnd.nextBoolean() ? '+' : '-');
            int factors = 1 + rnd.nextInt(3);
            for (int f = 0; f < factors; f++) {
                if (f > 0) b.append(rnd.nextBoolean() ? '*' : '/');
                if (rnd.nextInt(4) == 0) b.append(' ');
                b.append(1 + rnd.nextInt(9));
                if (rnd.nextInt(4) == 0) b.append(' ');
            }
        }
        return new Object[]{ b.toString() };
    }

    // 1*1*...*1 with 149 999 multiplications (299 999 characters): every operator binds tighter
    // than + and -, so an approach that rewrites a list for each * pays for every one of them.
    static Object[] perfInput1(Random rnd) {
        StringBuilder b = new StringBuilder("1");
        for (int i = 0; i < 149_999; i++) b.append("*1");
        return new Object[]{ b.toString() };
    }

    // Small expressions for the stress test: up to 6 numbers in [0, 20] (divisors in [1, 9]) and
    // up to two spaces around each token.
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(6, 1 + t / 40));
        StringBuilder b = new StringBuilder();
        char op = '+';
        for (int k = 0; k < n; k++) {
            if (k > 0) { op = "+-*/".charAt(rnd.nextInt(4)); b.append(op); }
            b.append(" ".repeat(rnd.nextInt(3)));
            b.append(op == '/' ? 1 + rnd.nextInt(9) : rnd.nextInt(21));
            b.append(" ".repeat(rnd.nextInt(3)));
        }
        return new Object[]{ b.toString() };
    }
}

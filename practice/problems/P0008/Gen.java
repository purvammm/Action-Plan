class Gen {
    // The longest allowed input: 200 characters (50 spaces, a sign, 149 digits, no leading zero).
    static Object[] perfInput0(Random rnd) {
        StringBuilder b = new StringBuilder(" ".repeat(50)).append('+');
        b.append((char) ('1' + rnd.nextInt(9)));
        while (b.length() < 200) b.append((char) ('0' + rnd.nextInt(10)));
        return new Object[]{b.toString()};
    }

    // Small inputs: spaces, zero to two signs, digit runs long enough to overflow an int (and
    // sometimes a long), values right next to the int limits, and random tails.
    static Object[] stressInput(Random rnd, int t) {
        String chars = " +-0123456789.a";
        StringBuilder b = new StringBuilder();
        int shape = rnd.nextInt(6);
        if (shape == 0) {                                          // a random jumble
            for (int i = rnd.nextInt(8); i > 0; i--) b.append(chars.charAt(rnd.nextInt(chars.length())));
        } else if (shape == 1) {                                   // within 10 of an int limit
            long v = 2_147_483_638L + rnd.nextInt(20);
            b.append(rnd.nextBoolean() ? "-" : rnd.nextBoolean() ? "+" : "").append(v);
        } else {                                                   // spaces, signs, digits, tail
            for (int i = rnd.nextInt(3); i > 0; i--) b.append(' ');
            int signs = rnd.nextInt(6) == 0 ? 2 : rnd.nextInt(2);
            for (int i = 0; i < signs; i++) b.append(rnd.nextBoolean() ? '+' : '-');
            int digits = rnd.nextInt(3) == 0 ? 9 + rnd.nextInt(14) : rnd.nextInt(7);
            for (int i = 0; i < digits; i++) b.append((char) ('0' + (rnd.nextInt(5) == 0 ? 0 : rnd.nextInt(10))));
            if (rnd.nextBoolean()) b.append(chars.charAt(rnd.nextInt(chars.length()))).append(rnd.nextInt(10));
        }
        return new Object[]{b.toString()};
    }
}
